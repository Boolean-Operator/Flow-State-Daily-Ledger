# Flow-State Daily Ledger roadmap

## Purpose

This file is the concise source of truth for current project status, ordered
delivery phases, and unresolved decisions. Detailed product behavior remains in
the documents linked below.

## Planning sources

- [Initial build plan](docs/initial-build-planning-doc.md): product vision,
  principles, initial domain, and technical direction.
- [Wrap-up day planning](docs/wrap-up-day-planning.md): active-ledger lifecycle,
  hard-stop wrap-up, rollover, standup draft, recovery, Weekly Radar integration,
  and aged-item review.
- [Project management planning](docs/project-management-planning.md): personal
  epic and story tracking, an at-a-glance morning project view, and governed
  future Jira integration.
- [History and weekly review planning](docs/history-and-weekly-review-planning.md):
  previous Standup access, closed-ledger review, recovery, and a week-in-review
  view.
- [Application settings planning](docs/application-settings-planning.md):
  display, calendar and schedule, optional feature modules, local persistence,
  and future account-profile preferences.
- [Stage Two notes](docs/stage-two-notes.md): beta validation, known
  deficiencies, later planning capabilities, assistance, and infrastructure.
- [Starter data review](docs/starter-data-review.md): historical import context
  and unresolved transcription questions.

## Current state — November 27, 2026

The repository contains a local-first Next.js beta with a normalized,
runtime-validated JSON store. Implemented foundations include canonical tasks,
projects and system planning collections, Work and Personal Daily Ledger
placements, standup presentation records, and task-management actions.

The reconciled beta baseline is checkpointed in Git and passes lint, TypeScript,
production build, and diff checks. Weekly Radar v1 implementation is now in
progress on top of that baseline, including persistent manual membership, an
explainable current-week Target-date rule, its embedded Plan-page interface,
Today placement, and planning-list entry points.

Plan also exposes retained archived tasks in a collapsed recovery panel with
Restore and explicitly confirmed permanent Delete actions. Archival remains
distinct from completion so future progress reporting is based on outcomes.

Local data isolation is now established: `dummy-data.json` is the ignored active
store, `data/example-ledger.json` is the sanitized committed fixture, and the
README owns the JSON beta initialization, backup, and restore procedure.

Calendar and scheduling foundation work has started as an explicitly approved
slice alongside Weekly Radar verification. The first slice adds persisted
per-date workday exceptions, reusable workday arithmetic, and Standup
presentation deferral to the next eligible workday while calendar-day Work and
Personal ledgers remain available. Plan now provides weekly and monthly calendar
views for recording those date exceptions in advance.

Application Settings foundation is implemented and verified. The header now
links to a dedicated Settings page; one runtime-validated local record stores
System / Light / Dark appearance and a Sunday-or-Monday display-week boundary,
with safe defaults when older data has no record. Plan Month and Week calendars
use the selected boundary, while workday, Standup, due-date, and Weekly Radar
semantics remain unchanged. Standup toggles, schedule editing, wrap-up time,
timezone, retention, and account preferences remain future scope.

## Ordered roadmap

### Phase 0 — Reconcile and checkpoint the beta

**Status:** Complete

**Objective:** Establish one trustworthy repository baseline before adding a new
planning surface.

**In scope:**

- Review the existing uncommitted code and planning changes as one coherent beta
  checkpoint.
- Verify wrap-up, rollover, standup, weekend, Today / Plan / Help navigation, and
  local persistence behavior.
- Reconcile implementation claims in the planning documents with observed
  behavior.
- Preserve the established separation between the ignored local ledger and the
  committed sanitized fixture.
- Use the Codex project rooted at this repository for future application work.

**Acceptance criteria:**

- `npm run lint`, `npx tsc --noEmit`, and `git diff --check` pass.
- Integration-sensitive behavior receives a successful build and an appropriate
  manual smoke test.
- Local user data is preserved and its Git policy is explicit.
- Code and owning planning documents agree about the beta behavior.
- The reviewed checkpoint is ready for an explicitly authorized commit and push.

### Phase 1 — Weekly Radar v1

**Status:** In progress

**Objective:** Deliver a persistent, explainable near-term shortlist without
duplicating tasks.

**In scope:**

- Read active Weekly Radar placements from canonical tasks.
- Add and remove Radar membership without moving, copying, completing, or
  canceling the task.
- Automatically surface active tasks targeted within the current
  Monday-through-Sunday week, and remove that rule-based placement when the
  date leaves the window unless the task is also manually pinned.
- Allow Radar tasks to be added to the active ledger as Work or Personal while
  preserving their independent manual or rule-based Radar membership.
- Hide tasks already placed on the active Daily Ledger from the active Radar
  view so the shortlist represents work not yet pulled into Today.
- Remove completed and canceled tasks from the active Radar view while preserving
  history.
- Order dated Radar items by earliest planning date, using priority and existing
  Radar order as tie-breakers; retain manual ordering for undated manual items.
- Add entry points from Back Burner and project task actions.
- Document behavior in Help and add focused verification coverage.

**Non-goals:**

- Automatic promotion based on age or assistant recommendations.
- Assistant recommendations.
- Rolling 30-Day Radar.
- Aged-item review.

**Acceptance criteria:**

- A task has one canonical record regardless of how many views contain it.
- Radar membership and Daily Ledger placement can change independently.
- Add, remove, reorder, due-this-week surfacing and expiry, manual pinning,
  Today state, completion, cancellation, refresh, and retry behavior are
  verified without duplicate tasks.
- Mobile and desktop layouts remain usable.

### Phase 1A — Calendar and scheduling foundation

**Status:** In progress

**Objective:** Establish one explainable workday calendar shared by Standup,
rollover guidance, and later task-date interactions.

**First slice:**

- Keep Monday through Friday as the default workweek and weekends non-working.
- Mark recognized U.S. federal holiday dates as non-working defaults while
  allowing explicit per-date overrides and manually entered observed days.
- Support per-date Holiday, PTO, Day off, and Workday overrides.
- Keep Work and Personal planning available on non-working dates.
- Defer unpresented Standup records to the next eligible workday rather than
  hiding or discarding them.
- Add reusable next-workday and workday-addition calculations for future Target,
  review, and due-date experiences.
- Provide collapsible weekly and monthly Plan calendar views for entering date
  exceptions in advance.

**Non-goals for this slice:**

- Automatic regional or company holiday imports.
- Automatically moving hard due dates.
- Account-level recurring schedule editing or external calendar integration.

### Phase 1B — Application settings foundation

**Status:** First focused slice complete; awaiting commit approval

**Objective:** Give personal preferences one validated local-first home without
mixing display choices, work-schedule rules, and optional feature behavior.

**Completed first slice:**

- Add an explicit Settings destination to the top navigation with a compact,
  accessible mobile treatment.
- Add Appearance settings for Light, Dark, or System theme.
- Add a Sunday-or-Monday week-boundary preference for Month and Week calendar
  views and four-week review buckets without changing workday status or Weekly
  Radar eligibility; use Sunday–Saturday for the current user.
- Persist one runtime-validated local settings record that can later migrate to
  an account profile without redefining each preference.

**Deferred:**

- Standup feature toggles and their pending-presentation transition.
- Recurring work schedules, holiday-region selection, wrap-up time, timezone,
  reporting retention, accounts, and integrations.

Detailed behavior, recommended defaults, and unresolved transition rules are
maintained in
[Application settings planning](docs/application-settings-planning.md).

### Phase 2 — Daily planning and aged-item review

**Status:** Not started

**Objective:** Make morning and post-wrap-up planning efficient without turning
optional preparation into a closure requirement.

**Candidate scope:**

- Replace the long task dropdown with searchable, project-grouped selection.
- Offer direct placement into Work, Personal, or Weekly Radar.
- Distinguish recent carryover candidates from ordinary Back Burner tasks.
- Add explicit `lastReviewedAt` and `lastActivityAt` semantics.
- Test an optional review of no more than five stale tasks with explicit
  outcomes.

### Phase 3 — History and rollover hardening

**Status:** Not started

**Objective:** Strengthen recovery and historical integrity after beta use
reveals the real workflow.

**Candidate scope:**

- Add a usable closed-ledger and previous-Standup history view.
- Retain four week-buckets of detailed Yesterday / Standup review material and
  automatically delete the oldest review week when a new week begins, without
  deleting canonical tasks or ledger outcomes.
- Generate an optional review report that leads with pushed-back work and keeps
  carried-forward, deliberately deferred, and completed outcomes visibly
  distinct.
- Allow a prior Standup item to be reused in the current presentation without
  reopening its ledger or duplicating its canonical task.
- Make repeated carryover an explainable reporting signal that identifies tasks
  moved or deferred across multiple ledgers without automatically labeling the
  user as procrastinating.
- Define progress and project-velocity reporting from completed outcomes and
  history without counting archival as completion.
- Define a narrowly governed reopen policy, if one is needed.
- Specify interrupted or partially failed rollover recovery.
- Evaluate whether Work carry-forward needs additional next-workday behavior;
  calendar-day ledgers remain available for Personal planning and optional Work.
- Refine reportable in-progress work and carry-forward placement changes.

Detailed behavior and unresolved retention decisions are maintained in
[History and weekly review planning](docs/history-and-weekly-review-planning.md).

### Phase 3A — Personal epic project manager

**Status:** Planned; interaction details remain open

**Objective:** Provide an at-a-glance personal execution board for active Jira
epics and their stories, especially during morning planning and while several
stories are moving at once.

**Candidate scope:**

- Treat an FSDL project as the local planning view of an epic without creating
  duplicate canonical tasks.
- Show story-level personal workflow state, blocker or waiting context, next
  action, and existing Today / Weekly Radar placement.
- Provide a compact morning view across active epics, with focused attention on
  work in progress, blocked work, review or validation work, and stories that
  lack a next action.
- Support several concurrent in-progress stories while making work-in-progress
  load visible rather than enforcing a hard limit.
- Start with manual local data; defer live Jira reads, synchronization, and any
  Jira mutation until the integration and permission model is approved.

Detailed behavior and unresolved product decisions are maintained in
[Project management planning](docs/project-management-planning.md).

### Phase 4 — Later planning and hosted synchronization

**Status:** Deferred until the local workflow is validated

**Candidate scope:**

- Rolling 30-Day Radar and attention-window review.
- Explainable deterministic surfacing and opt-in assistant recommendations.
- Authentication and hosted PostgreSQL persistence.
- Evaluate the isolated Kinde application and Neon PostgreSQL project described
  in the durable product plan as the leading hosted-beta path; preserve
  Resource Locator data and credentials until its retention decision is made.
- Multi-device synchronization and deployment.
- Carefully governed voice and assistant capabilities.
- Read-only Jira observation followed, if separately approved, by confirmed and
  auditable Jira mutations.

## Decisions already established

- Tasks are canonical records; lists, ledgers, Radar, and history are views or
  placements.
- Weekly Radar supports persistent manual membership plus a deterministic,
  visibly labeled current-week Target-date rule.
- Active items inside projects use deterministic hybrid ordering: overdue or
  today first, then user priority, then upcoming Target date; system planning
  lists remain manually ordered.
- Daily Ledger placement and Weekly Radar membership are independent.
- A Radar task placed on Today is hidden from the active Radar view while its
  independent manual or rule-based membership is preserved.
- Completing or canceling a task removes it from the active Radar view.
- The first Radar version does not automatically promote aged tasks or assistant
  recommendations.
- Archived tasks remain recoverable from Plan; archival is not a completed-work
  outcome and is excluded from future progress or velocity measures by default.
- Weekly Radar appears as the first panel on **Plan**, between the page heading
  and **Planning lists**; v1 does not add a separate top-level route.
- Required daily closure stays separate from optional next-day preparation.
- A prepared future ledger remains editable for optional planning but cannot be wrapped before its calendar date.
- Weekend ledgers retain Work and Personal while hiding Standup presentation.
- Holiday, PTO, and Day off exceptions follow the same presentation rule, while
  unpresented Standup records move to the next eligible workday.
- Hard due dates remain external facts; future workday-aware suggestions may
  assist Target and review dates but must not silently move deadlines.
- Personal project workflow state and an externally observed Jira status are
  different facts and must not silently overwrite one another.
- Week-start preference organizes calendar views and four-week review buckets;
  it does not silently redefine workdays or Weekly Radar's
  Monday-through-Sunday eligibility rule.
- Disabling an optional feature must not delete its history or mutate canonical
  task and ledger outcomes.
- Detailed Yesterday / Standup review material uses a four-week rolling
  retention window; automatic expiry does not delete canonical tasks or Daily
  Ledger outcomes.

## Open decisions

- Confirm whether v1 should show a soft focus/capacity warning.
- Decide how Radar removal history is exposed, if at all, in the beta UI.
- Decide which day offers aged-item review and whether it can be deferred.
- Decide when the beta is stable enough to replace JSON persistence with a hosted
  data store.
- Decide the initial personal story workflow columns and whether Jira story
  details begin as manual entry, paste/import, or a later read-only connector.
- Decide whether removing a Standup line permanently deletes its presentation
  record or omits it from the active board while retaining recoverable history.
- Decide when repeated carryover becomes review-worthy and how intentional
  multi-day work is distinguished from planning friction or avoidant drift.
- Decide the exact purge trigger for the four-week review-retention window.
- Confirm defaults for later schedule and feature settings. The first slice uses
  System appearance, Sunday–Saturday for the current user, and a compact
  accessible gear control at narrow widths.
- Decide how already-generated but not-yet-presented Standup records are handled
  when the Standup module is disabled.

## Next approved planning target

Verify the first Calendar and Scheduling foundation slice without disturbing
the in-progress Weekly Radar work, then finish Weekly Radar v1 verification
before starting the remaining Phase 2 scope.
