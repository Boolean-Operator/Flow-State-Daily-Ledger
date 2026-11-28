# Flow-State Daily Ledger: History and Weekly Review Planning

## Document Status

This document owns previous Standup access, closed-ledger review, recovery of
recent presentation material, four-week review retention, and on-demand
reporting. These are accepted product needs. The week boundary and some removal
details remain open decisions; no implementation is implied by this document.

Roadmap order and delivery status remain in [PLANS.md](../PLANS.md). Wrap-up,
rollover, and Standup-generation rules remain in
[Wrap-Up Day Planning](./wrap-up-day-planning.md).

## User Need

The user needs to recover context after clearing a Standup board and to review
roughly one workweek of Standup material before discussing progress with a
supervisor. The current data model creates Standup presentation records, but the
interface only exposes the active presentation. Once an item is removed and its
short Undo period expires, its presentation wording is physically deleted even
though related canonical tasks and ledger outcomes may remain.

The user also wants reporting that identifies tasks that were repeatedly pushed,
carried, or described as nearly complete. Pushed-back work may be more
informative than completed work because it can reveal an unclear next action,
an unresolved blocker, overcommitting the Daily Ledger, misusing the Standup
presentation, or genuine procrastination. The application should surface the
evidence without deciding the cause for the user.

FSDL should make prior Standups and closed Daily Ledgers reviewable without
reopening historical records or treating a presentation as task history.

## Retention Direction

- Retain four week-buckets of detailed Yesterday / Standup review material.
- When a new review week begins, delete the oldest retained review week so no
  more than four review weeks remain.
- Apply expiry to exact Standup presentation wording and derived review detail,
  not to canonical tasks, current task state, project membership, or Daily
  Ledger outcomes.
- Make the automatic deletion visible in the review interface and describe the
  next expiry date. The operation must be atomic and idempotent so retries do
  not remove an additional week.
- Permit the user to generate or copy a report before expiry. Generating a
  report does not automatically create an indefinitely retained duplicate.
- Keep presentation wording and canonical task outcomes distinct. A Standup
  line may describe progress on a task that is still open; it is not evidence
  that the task was completed.
- Removing or omitting a presentation line must never change the linked task or
  its Daily Ledger outcome.

The retention boundary uses stable week buckets rather than a moving 28-day
cutoff. It follows the durable week-boundary preference in Settings;
Sunday–Saturday is selected for the current user. If that preference changes,
existing retained buckets keep their recorded start and end dates until normal
expiry, and the next bucket uses the new boundary. A settings change must not
silently regroup records or trigger early deletion. The exact purge trigger
remains open until implementation planning.

Whether active-board removal should permanently delete the presentation record
or mark it omitted while retaining recoverable history is an open decision. A
recoverable omitted state is the preferred direction because it supports
mistake recovery and honest historical review without forcing the line into the
visible Standup or weekly summary.

## Previous Standups

The Today experience should provide a compact route to **Previous Standups**.
The initial view should open the most recent eligible prior Standup date and
allow date-by-date navigation.

A previous Standup is read-only by default and shows:

- the date on which the presentation was eligible to appear;
- its exact retained summary and detail wording;
- links to its source task or tasks when those records still exist;
- the source ledger date when it differs because of a weekend, holiday, PTO,
  or day-off deferral; and
- the canonical outcome separately from the presentation wording.

The user may copy a previous presentation line into the current Standup. This
creates a new presentation record linked to the prior presentation and the same
source task records when available. It must not reopen the previous ledger,
change historical wording, or duplicate a canonical task.

If the source task is still active, the interface may separately offer to place
that existing task on Today or Weekly Radar. Reusing presentation wording and
planning the underlying task are different actions.

## Review Reporting

Reporting supports a conversation with a supervisor and personal workflow
reflection. It is generated only when requested and should emphasize pushed-back
work before completed work.

The default report covers one selected retained week, with an option to cover
the full four-week review window. Its sections are:

1. **Pushed Back** — Work tasks that received `MOVED` or `DEFERRED` outcomes,
   grouped by canonical task and ordered by the strongest repetition signal.
2. **Completed** — Work tasks with an explicit completed outcome during the
   selected range.

Within Pushed Back, retain the semantic difference:

- **Carried forward (`MOVED`)** means the unfinished task was intentionally
  placed on the next ledger.
- **Deferred (`DEFERRED`)** means the unfinished task returned to its project or
  Back Burner rather than appearing on the next ledger.

The same canonical task should appear once with counts and a short timeline,
not as a misleading series of duplicate tasks. Useful evidence includes its
first and most recent ledger dates, number of carries, number of deferrals,
consecutive workdays on Today, current state, project or epic, and repeated
Standup appearances while it remained open.

The Completed section must also avoid counting the same canonical task more
than once. Archival, cancellation, Standup appearance, an `In progress` label,
or carry-forward action must not be counted as completion.

Previous Standups remain available as a separate chronological history. The
report may link a task to its retained presentation wording while that wording
is still inside the four-week window. Pushed-back and completed work remain
separate sections so neither is mistaken for the other.

An editable talking-points draft may later be built from selected review items,
but it must remain local until the user explicitly copies, exports, or approves
an external action. Generating the first review does not require an AI service.

## Repeated Carry-Forward Interpretation

Repeated carry-forward is a primary signal inside the Pushed Back report. It
helps the user notice work that repeatedly occupies Today or Standup without
reaching a completed outcome.

The review may derive transparent signals from the canonical history, including:

- how many ledgers contained the task;
- how many times it received a `MOVED` or `DEFERRED` outcome;
- consecutive eligible workdays on Today;
- the first and most recent Daily Ledger dates;
- repeated inclusion in Standup while the task remained open; and
- recorded blocker, waiting, next-action, or progress context when those fields
  become available.

The signal is evidence, not a diagnosis. FSDL should say, for example, “Carried
forward four times across six workdays,” rather than “You procrastinated.” The
user decides whether the pattern represents:

- normal multi-day work;
- an item that is almost complete but needs a precise final step;
- an unresolved blocker or dependency;
- a task that is too large and should be broken down;
- overloading Today or repeatedly promising the same work in Standup;
- work that belongs on Weekly Radar, in its project, or in Back Burner instead
  of Today; or
- work that should be canceled or deliberately deprioritized.

A review should offer explicit responses such as **Keep deliberately**, **Set
next action**, **Record blocker**, **Break down**, **Move out of Today**,
**Schedule**, or **Cancel**. Reviewing the signal must not silently change the
task, its placement, or its history.

Repeated Standup inclusion and repeated Daily Ledger carryover are related but
different signals. A task may be validly discussed over several days without
being placed on Today each day, and a carried task may be intentionally excluded
from Standup. The interface must not collapse those histories into one count.

## Relationship to Project Management

Week in Review should be groupable by project or epic so the user can describe
progress across several Jira stories. Project grouping is a view over the same
canonical tasks and outcomes; it does not create a second project history.

The personal epic board may link into the relevant historical range for one
epic. Conversely, Week in Review may link back to the current project board for
work that remains active.

## Delivery Slices

### Slice 1: Recent Standup Access

- Add Previous Standups navigation from Today.
- Show the most recent prior eligible Standup and date navigation.
- Preserve read-only historical presentation wording and source links.
- Allow an explicitly selected line to be copied to the current Standup.

### Slice 2: Closed-Ledger History

- Browse closed Daily Ledgers by date.
- Show Work and Personal placements with their historical outcomes.
- Link between a closed ledger and the Standup presentation generated from it.
- Keep ordinary historical records read-only unless a narrowly governed reopen
  policy is separately approved.

### Slice 3: Four-Week Retention

- Group detailed review material into stable week buckets.
- Retain four buckets and atomically expire the oldest when a new week begins.
- Show the user which week will expire next.
- Purge review detail without deleting canonical tasks or ledger outcomes.

### Slice 4: On-Demand Reporting

- Lead with Pushed Back and show Completed as a separate second section.
- Calculate explainable carryover, deferral, and repeated-Standup signals.
- Keep Daily Ledger carryover and Standup repetition as separate measurements.
- Consolidate repeated appearances of one canonical task into counts and a
  timeline rather than duplicate rows.
- Let the user classify the cause and choose an explicit response.
- Preserve intentional multi-day work without shaming language or automatic
  task changes.
- Support copying or exporting a report only through an explicit user action.

## Acceptance Direction

The history and review experience is useful when the user can:

- recover yesterday's retained Standup wording after navigating away or
  clearing the visible board;
- understand which prior presentation line came from which ledger and task;
- reuse a prior line without rewriting history or duplicating a task;
- retain exactly four review weeks and understand when the oldest will expire;
- generate a report in which repeatedly pushed work is more prominent than
  completed work while the outcome categories remain distinct;
- identify repeatedly pushed work from visible evidence without treating the
  signal as an automatic judgment; and
- expire old review detail without deleting canonical tasks or ledger outcomes.

## Open Decisions

- Confirm whether active Standup removal becomes recoverable omission, moves to
  a presentation archive, or remains permanent deletion after Undo.
- Decide whether expiry runs at the first application open in a new week, during
  wrap-up, or through another deterministic maintenance boundary.
- Decide when a Standup presentation is considered final for historical display
  and whether later wording edits create revisions.
- Decide the smallest useful filters: date, project or epic, task outcome, and
  presentation status.
- Decide whether talking points are only selected exact lines or may also use a
  deterministic generated summary before optional assistant rewriting.
- Decide whether all pushed-back work appears or whether the default emphasizes
  a threshold such as multiple moves, deferrals, consecutive workdays, or a
  combination.
- Decide how the user marks intentional multi-day work so it does not create
  unwanted friction prompts while its history remains accurate.
- Decide whether short progress checkpoints are stored during wrap-up or only
  inferred from retained Standup wording and placement outcomes.
