# Flow-State Daily Ledger: Project Management Planning

## Document Status

This document owns the proposed personal epic and story-management experience.
The user need and product boundary are accepted planning inputs. Exact workflow
columns, data-model changes, and Jira ingestion are open decisions; no
implementation is implied by this document.

Roadmap order and delivery status remain in [PLANS.md](../PLANS.md). Daily
placement and morning-ledger behavior remain in
[Wrap-Up Day Planning](./wrap-up-day-planning.md).

## User Need

The user's work increasingly centers on Jira epics containing roughly ten to
twelve stories. More than one story may be active at the same time. The current
FSDL project screen is a task container and sorted list; it does not answer the
morning questions:

- Which epics am I actively responsible for?
- Where am I personally with every story in each epic?
- What is in progress, blocked, waiting, under review, or ready for validation?
- What is the next action, and which story deserves attention today?

FSDL should provide a mobile-first, at-a-glance project manager that feels like
a small personal Kanban board without becoming a second Jira backlog.

## Product Boundary

The board is a personal execution view. It complements Jira rather than
claiming to replace the team's source of truth.

- An FSDL project may represent or link to a Jira epic.
- A Jira story should map to one canonical FSDL task or external-work-item link;
  Today, Weekly Radar, the project board, and history remain views of that same
  work rather than copies.
- Jira's workflow status and the user's personal execution state are separate
  facts. For example, a story may still be externally `In Progress` while the
  user is personally waiting for review or validation.
- The initial slice is local and manually maintained. It does not require a
  Jira account connection and does not write to Jira.
- Later Jira observation must identify the source, observation time, and any
  mismatch with personal state. A future Jira mutation requires explicit
  confirmation and an auditable result.

## At-a-Glance Experience

### Morning Project Review

The morning view should summarize all active epics without requiring the user
to open each one. It should emphasize:

- stories currently in progress;
- blocked or waiting stories and what they are waiting on;
- stories in review, QA, or validation;
- stories with no recorded next action;
- hard due dates and near-term Target dates;
- existing Today and Weekly Radar placement; and
- a visible work-in-progress count across epics.

This view informs daily planning. It must not automatically place a story on
Today, change its personal state, or update Jira.

### Epic Board

Opening an epic should show its stories as compact cards grouped into personal
workflow columns. A starting hypothesis is:

1. Ready / Not started
2. In progress
3. Blocked / Waiting
4. Review / Validate
5. Done

The exact labels and whether Blocked is a column or a flag remain open. The
board must support more than one in-progress story. A soft WIP signal may help
the user notice overload, but the application must not impose a hard limit.

Each story card should be able to show, when available:

- Jira key and short title;
- personal workflow state;
- externally observed Jira status, visibly labeled as external;
- next action;
- blocker or waiting reason;
- owner or dependency context;
- hard due and Target dates;
- Today and Weekly Radar indicators; and
- links to relevant Jira, pull request, or working context.

Expanded story details may contain implementation steps or notes. Those details
must not make the compact board unreadable or force every story to maintain a
separate checklist.

## Relationship to Existing FSDL Concepts

- **Project:** the container and review boundary for an epic or other coherent
  outcome.
- **Task:** the canonical unit of actionable work. A Jira story may be
  represented by a task; smaller implementation steps may use child tasks when
  they are independently actionable.
- **Daily Ledger:** a deliberate selection of work for today, not a copy of the
  epic board.
- **Weekly Radar:** a near-term attention view that may surface story tasks
  independently of their project workflow state.
- **Standup:** a presentation of progress and intended work, not the project
  board's history or source of truth.
- **History:** completed and canceled outcomes remain distinguishable; moving a
  card between personal workflow states does not fabricate completion.

## Delivery Slices

### Slice 1: Manual Personal Epic Board

- Extend the local project experience with story cards and personal workflow
  state.
- Record a next action and optional blocker or waiting context.
- Show Today, Weekly Radar, Target, and hard-due signals on the same canonical
  work.
- Provide the cross-epic morning summary.
- Preserve completed story history without crowding the active board.

### Slice 2: Lightweight Jira Referencing

- Add stable Jira epic and story keys plus links without requiring a connector.
- Support a reviewed paste or import flow if it materially reduces manual setup.
- Detect duplicate Jira keys before creating another local representation.

### Slice 3: Read-Only Jira Observation

- Read selected epic and story metadata only after the user connects and
  approves the relevant account and scope.
- Keep observed Jira status, source, and observation time distinct from personal
  state.
- Present discrepancies for review rather than silently reconciling them.

### Slice 4: Confirmed External Actions

- Consider Jira updates only after the read-only workflow proves useful.
- Preview the exact target, fields, and values before applying a mutation.
- Record authorization, returned Jira identifier, result, and later
  verification when available.

## Acceptance Direction for the First Slice

The first slice is useful when the user can:

- open an active epic and understand the personal state of every story at a
  glance;
- see multiple concurrent stories without losing blockers or next actions;
- review all active epics quickly at the start of the day;
- pull an existing story task into Today or Weekly Radar without duplication;
- distinguish an unfinished, blocked, completed, and canceled story; and
- use the feature without connecting to or changing Jira.

## Open Decisions

- Confirm the initial personal workflow columns and terminology.
- Decide whether Blocked / Waiting is a column, an overlay flag, or both.
- Decide whether a Jira story is always a canonical task or whether FSDL needs a
  separate external-work-item entity linked to one or more tasks.
- Decide the smallest useful story card and expanded-detail fields.
- Decide where the cross-epic morning summary appears: Today, Plan, or both with
  different levels of detail.
- Decide whether initial Jira setup is fully manual or includes a reviewed paste
  or import path before a connector exists.
- Define how locally completed work is reconciled when Jira remains open, and
  vice versa, without silently overwriting either fact.
