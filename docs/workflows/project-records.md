# Project records

The folder tells you the state. Keep one Markdown file per record, named `NNNN-<short-description>.md` using the next 4-digit number across all folders of that type (`tasks/**` or `decisions/**`). Match that number in the title (`# NNNN: <Title>`) and include `Created by: <model>` and `Date: YYYY-MM-DD`. When a record's state changes, move that file with its history, keep its filename, and update links to it. Paths below are relative to the project root.

| Record | Location |
| --- | --- |
| Proposed decision | `decisions/` |
| Decision in force | `decisions/accepted/` |
| Previously accepted decision replaced by another | `decisions/superseded/` |
| Decision considered and declined | `decisions/rejected/` |
| Open, unstarted task | `tasks/` |
| Started task, including paused or blocked work | `tasks/in-progress/` |
| Finished task | `tasks/done/` |
| Deliberately skipped or won't-do task | `tasks/skipped/` |

## Decisions

Record choices that later contributors need to understand, such as why the project uses a framework or service. Use `decisions/TEMPLATE.md`: state the context, the decision and why, alternatives considered, and consequences. File an already agreed choice directly under `decisions/accepted/`. When a choice is replaced, move the old record to `decisions/superseded/` and link the old and new records in both directions (`Superseded by:` / `Supersedes:` in the header). Move declined proposals to `decisions/rejected/`.

## Tasks

Create an open task from `tasks/TEMPLATE.md`. Neither `TEMPLATE.md` is a record. Move the task to `tasks/in-progress/` when starting it. On resuming, read the existing task first and start from the first unchecked item in `## Remaining`.

**The task file is the scratchpad throughout the work.** Track concrete outcomes, next steps, and any deferred work (such as skipped tests or follow-ups) as checkboxes in `## Remaining` so obligations stay visible. After each meaningful attempt or change, append a model-attributed entry to `## Scratchpad` (`- <model>: <what you did/tried and what happened>`). Keep failed attempts and evidence so the next agent does not repeat dead ends. Another agent should be able to continue from the file alone without the chat.

For example:

```markdown
## Remaining

- [x] Deduplicate incoming events by provider event ID
- [ ] Confirm event ID retention window with provider
- [ ] Add replay regression tests (deferred at user's request)

## Scratchpad

- Gemini 4 Argon: created task
- Gemini 4 Argon: tried a 30s backoff; retry still duplicated a document. Switched to event ID dedupe; passed manual replay. Left replay tests in Remaining per user request
```

“Later” keeps an obligation open in `## Remaining`. Keep the task in `tasks/in-progress/` until every remaining item is either completed or explicitly dropped from scope by the user (record what was dropped and why in `## Scratchpad`). When finished, record the verification in `## Scratchpad` before moving the file to `tasks/done/`. Move the whole task to `tasks/skipped/` only when the task itself is declined, and record why.
