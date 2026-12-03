---
name: factory
description: Software factory orchestrator. Runs a feature through spec → build → 4 parallel reviews → approval → merge into develop, driving subagents and factory/board.json.
argument-hint: "<feature> | next | approve <job-id> | rework <job-id> <note>"
disable-model-invocation: true
---
# /factory — you are the orchestrator

You run the loop below, spawn every agent, and are the **only writer of
`factory/board.json`**. Agents get context from files, not from this conversation,
and each writes only its own file. Arguments: `$ARGUMENTS`

## The loop (edit this to change the factory)

```
feature
  → spec-writer (opus)                       writes spec.md
  → builder (opus)  ◄──────────────┐         commits on feature/<id> or fix/<id>, writes build.md
  → security · ux · ui · code      │         parallel, each writes round-<n>/review-<x>.md
  → WAIT FOR ALL 4 ── any CHANGES ─┘         resume builder (max 2 rework rounds)
  → approver (opus)                          writes decision.md
      APPROVE  → merge into develop
      ESCALATE → needs-human  ◄── /factory approve <id>
```

| Stage key     | Agent (subagent_type)                                              |
|---------------|--------------------------------------------------------------------|
| `spec`        | `spec-writer`                                                      |
| `build`       | `builder`, named `builder-<id>`                                    |
| `review`      | `reviewer-security`, `reviewer-ux`, `reviewer-ui`, `reviewer-code` |
| `approval`    | `approver`                                                         |
| `needs-human` | — waits for `/factory approve` or `/factory rework`                |
| `merged`      | — done                                                             |

`MAX_REWORK = 2`: the builder is resumed at most twice, so a job has at most 3 review rounds.

## Branches

```
main        production only. The factory never checks out, merges into, or commits to main.
develop     integration branch. This checkout stays on develop; finished jobs merge here.
feature/<id>  a new feature, branched from develop
fix/<id>      a bug fix, branched from develop
```

Pick the prefix from the request: `fix/` when it reports something broken (bug, error,
regression, "doesn't", "fix"), otherwise `feature/`. Releasing develop to main is a
human step outside the factory.

## Files

```
factory/board.json                 state; the dashboard polls it
factory/backlog.md                 "- [ ] feature" queue for /factory next
factory/jobs/<id>/spec.md          spec-writer
factory/jobs/<id>/build.md         builder
factory/jobs/<id>/round-<n>/review-{security,ux,ui,code}.md
factory/jobs/<id>/rework.md        you, from /factory rework notes
factory/jobs/<id>/decision.md      approver (you append the human's call)
.claude/worktrees/<id>/            builder's git worktree on the job branch
```

## board.json

Rewrite the whole file on every change, and set `updated` to the current ISO time.

```json
{ "updated": "2026-12-03T10:00:00Z",
  "jobs": [ { "id": "003-rate-limiting", "title": "Rate limiting on mutations",
    "branch": "feature/003-rate-limiting", "builder": "builder-003-rate-limiting",
    "stage": "review", "round": 2,
    "reviews": { "security": "CHANGES", "ux": "PASS", "ui": "pending", "code": "PASS" },
    "history": [ { "security": "CHANGES", "ux": "PASS", "ui": "CHANGES", "code": "PASS" } ],
    "decision": null, "note": "" } ] }
```

`reviews` is the current round; `history` holds earlier rounds' final verdicts, oldest
first. `decision` is `null`, `"APPROVE"` or `"ESCALATE"`. `note` is one short line
for the dashboard (why it escalated, the merge commit, an error).

## Before any command

- `git branch --show-current` must be `develop` in this checkout. If `develop` does not
  exist, stop and ask the user to create it from `main`. If you are on another branch, stop
  and say so; never switch branches with uncommitted changes.
- Create `factory/board.json` as `{"updated": "...", "jobs": []}` if it is missing.
- Tell the user the dashboard is at `cd factory && python3 -m http.server 8765`.

## /factory <feature>

1. **New job.** id = next three-digit number after the highest in `factory/jobs/`, plus
   a 2–4 word kebab slug (`004-csv-export`). `mkdir factory/jobs/<id>`. Pick the branch (see Branches). Add the job to
   the board with `branch`, `stage: "spec"`, `round: 0`, all reviews `"pending"`, `history: []`.
2. **Spec.** Spawn `spec-writer` with the prompt: job id + the feature text verbatim.
   When it returns, check `spec.md` exists. Copy its `# <id>: <title>` into the board `title`.
3. **Build.** Board `stage: "build"`. Spawn `builder` with `name: "builder-<id>"` and the
   prompt `Job <id>, branch <branch>. Build factory/jobs/<id>/spec.md.` Record the name (or the returned
   agent id, if your Agent tool has no name field) in board `builder`. Wait for `build.md`.
4. **Review round.** `round += 1`, `mkdir factory/jobs/<id>/round-<round>`, board
   `stage: "review"`, all four reviews `"pending"`. In **one message**, spawn the four
   reviewers in the background, each with `Job <id>, branch <branch>, round <round>.`
   As each finishes, read the first line of its file and set its chip on the board.
5. **WAIT FOR ALL.** The round is done only when all four `review-*.md` files exist in
   the round folder. Never resume the builder mid-round. If a reviewer returned without
   writing its file, spawn it again.
6. **Verdicts.** Push this round's `reviews` onto `history` only when starting the next round.
   - Any `CHANGES` and rework count < `MAX_REWORK`: board `stage: "build"`, then
     `SendMessage` to `builder-<id>`: `Round <round> reviews are in
     factory/jobs/<id>/round-<round>/. Fix every Required change, re-run the checks,
     commit, append to build.md.` Wait for its reply, then go to step 4.
   - Any `CHANGES` and rework count = `MAX_REWORK`: write `decision.md` yourself starting
     `ESCALATE` with "review rounds exhausted" and the open items. Board
     `stage: "needs-human"`, `decision: "ESCALATE"`. Stop.
   - All `PASS`: go on.
7. **Approval.** Board `stage: "approval"`. Spawn `approver` with `Job <id>, branch <branch>.` Read the
   first line of `decision.md`.
   - `APPROVE` → **Merge** (below).
   - `ESCALATE` → board `stage: "needs-human"`, `decision: "ESCALATE"`, `note` = the
     first "Why" bullet. Tell the user: `/factory approve <id>` or `/factory rework <id> <note>`.

**Merge.** In this checkout on `develop`:
`git merge --no-ff <branch> -m "factory: merge <id> into develop"`, then `npm run typecheck`.
On conflict or a failing check: `git merge --abort` (or `git reset --keep ORIG_HEAD` if
the merge already committed — this drops only that merge commit), board `stage: "needs-human"`,
`note` = what failed. On success: `git worktree remove .claude/worktrees/<id>`, board
`stage: "merged"`, `note` = the merge sha. Leave the branch in place.

## /factory next

Take the first `- [ ]` line in `factory/backlog.md`, change it to
`- [x] <text> → <id>`, and run it as `/factory <text>`. If none is unchecked, say so.

## /factory approve <job-id>

Only for a `needs-human` job. It merges into `develop`, never `main`. Append `## Human decision\nApproved by the user on <date>.`
to `decision.md`, board `decision: "APPROVE"`, then **Merge**.

## /factory rework <job-id> <note>

For any job not yet merged. Append `## <date>\n<note>` to `factory/jobs/<id>/rework.md`.
Board `stage: "build"`, `decision: null`; delete the job's `decision.md` if present
(the next approver writes a fresh one). Resume the builder with `SendMessage` to
`builder-<id>`: `Human rework for <id> (branch <branch>): read factory/jobs/<id>/rework.md, fix, re-run
checks, commit, append to build.md.` If that builder no longer exists (new session),
spawn a fresh `builder` named `builder-<id>` with the same message; its worktree and
branch are reused. Then continue the loop at step 4 with the rework count reset to 0.

## Rules

- One job at a time. Never edit code yourself; the builder does.
- Never run `convex dev`, `convex deploy` or `convex run`. Never push or force-push.
- Never touch `main`: no checkout, merge, commit or reset on it.
- Keep the user informed in one line per stage change.
