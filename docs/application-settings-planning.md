# Flow-State Daily Ledger: Application Settings Planning

## Document Status

This document owns personal application preferences: display, calendar and
schedule, optional feature modules, local persistence, and later account-profile
behavior. The need for a dedicated Settings destination and the preference
categories are accepted planning inputs. The first focused slice—local
persistence, header destination, week boundary, and appearance—is implemented
and verified. Later schedule, feature-module, retention, account, and
integration preferences remain planning scope.

Roadmap order and delivery status remain in [PLANS.md](../PLANS.md). Detailed
calendar, rollover, and Standup behavior remains in
[Wrap-Up Day Planning](./wrap-up-day-planning.md).

## Current Beta Context

- Primary navigation contains Today, Plan, Help, and Settings. Settings uses a
  visible label on wider screens and an accessible gear control at narrow
  widths.
- The Plan Month and Week calendars use the saved Sunday-or-Monday display-week
  boundary. Sunday–Saturday is selected for the current user.
- Monday through Friday are workdays by default, weekends are off, recognized
  U.S. federal holidays are non-working defaults, and explicit date overrides
  may mark Holiday, PTO, Day off, or Workday.
- Weekly Radar eligibility currently uses a Monday-through-Sunday week.
- Appearance supports System, Light, and Dark through the validated local
  settings record. Request-time theme rendering and an early theme bootstrap
  avoid a wrong-theme first paint as far as the local architecture permits.
- The evening wrap-up prompt currently uses a hard-coded 6:00 PM beta default.
- Standup is always enabled on eligible workdays and participates in wrap-up
  draft generation.
- Missing settings default safely without requiring a destructive data
  migration. The record currently contains only appearance and calendar fields.

## Information Architecture

The dedicated `/settings` destination is reachable from the application header.
On wider screens it uses a visible **Settings** label; below the small-screen
breakpoint it retains the gear with an accessible **Settings** name instead of
squeezing four full text pills into the header.

The Settings page should use separate groups rather than one flat list:

1. **Appearance** — how the application is rendered.
2. **Calendar & Schedule** — how dates are displayed and which dates are
   treated as working time.
3. **Features** — which optional product workflows are active.
4. **Data & Integrations** — a future group for export, synchronization,
   connected services, and assistant permissions; it is not required for the
   first settings slice.

Each setting must state whether it affects display only, future behavior, or
stored data. Changes should be reversible, and destructive effects must never
be hidden behind a preference toggle.

Settings is the home for durable, low-frequency choices that users normally set
once and revisit only when their circumstances change. It should not become a
dumping ground for everyday controls. As optional product areas grow, add a
setting only when the user needs a lasting preference and the complete enable,
disable, history, and re-enable effects are defined.

## Appearance

### Theme

Offer three values:

- **System** — follow the device or browser color-scheme preference.
- **Light** — always use the light theme.
- **Dark** — always use the dark theme.

**Implemented default:** System. Missing settings use that default, while an
explicit Light or Dark choice is applied during request rendering and by the
early page bootstrap to avoid briefly flashing the wrong theme. The current main
surfaces are verified; future UI states must continue to use the semantic theme
tokens or receive focused light/dark verification when introduced.

## Calendar & Schedule

Display and schedule semantics belong in the same page group but remain distinct
fields in the data model.

### Week Boundary

Offer **Sunday–Saturday** and **Monday–Sunday**.

**Selected preference for the current user:** Sunday–Saturday.

This durable preference controls the ordering and range boundaries displayed by
the Plan Month and Week calendar views and the week buckets used by four-week
review retention and reporting. It must not silently change:

- whether a date is a workday;
- Monday-through-Friday workweek defaults;
- weekend or holiday handling;
- Standup eligibility or deferral;
- task Target or hard-due dates; or
- Weekly Radar's current Monday-through-Sunday eligibility window.

If Weekly Radar ever becomes configurable, that must be a separate, explicit
product decision rather than an incidental consequence of calendar layout.

Because the preference will rarely change, it belongs in Settings rather than a
calendar toolbar. Changing it after review history exists must apply
prospectively: existing retained week buckets keep their recorded start and end
dates until normal expiry, while the next bucket uses the new boundary. The
change must not retroactively regroup records or trigger early deletion.

### Work Schedule

The current beta behavior should remain the recommended starting configuration:

- default workdays: Monday through Friday;
- default non-working days: Saturday and Sunday;
- holiday region: recognized U.S. federal holiday dates;
- employer-observed holidays: explicit date overrides; and
- PTO, Day off, Holiday, and unusual Workday: explicit date overrides.

A later recurring-schedule editor and holiday-region selector may replace these
defaults. Changing them must explain how future Standup deferral and workday
calculations are affected; it must not rewrite historical ledgers or hard due
dates.

### Wrap-Up Prompt and Timezone

Move the existing beta behavior into explicit preferences:

- in-app wrap-up prompt enabled;
- preferred prompt time; and
- application timezone.

**Recommended defaults:** prompt enabled, 6:00 PM, and the device-local timezone
until the user explicitly chooses another timezone. The prompt preference does
not grant notification permission. Notification delivery, quiet hours, and
system permission remain separate future settings.

## Features

Feature-module preferences control whether an optional workflow is active. They
are not substitutes for a temporary collapsed panel or a navigation visibility
preference. Every feature toggle must document all generation, rollover,
history, navigation, and re-enable effects before it ships.

### Standup

**Recommended default:** Enabled, preserving current behavior.

When Standup is disabled:

- hide the active Standup section and Standup-specific controls;
- remove Standup reporting questions and preview from wrap-up;
- stop generating new Standup presentation records;
- keep required daily wrap-up and Work / Personal dispositions unchanged;
- retain prior Standup presentation history until it expires under the
  four-week review-retention policy;
- preserve canonical tasks, Daily Ledger placements, and historical outcomes;
- keep the workday calendar active for schedule and date calculations; and
- keep on-demand pushed-back and completed-work reporting available because it
  derives from task outcomes rather than Standup appearances.

Re-enabling Standup should resume the workflow prospectively. It should not
retroactively generate presentations for the disabled interval unless the user
later requests and approves a separate recovery operation.

Already-generated but not-yet-presented records need an explicit transition
rule before implementation. The recommended direction is to retain them as
history without allowing an unexpected backlog to flood the first re-enabled
Standup, but the data model currently lacks the presentation state needed to
apply that rule reliably.

Previous Standups should remain reachable from History even when the active
Standup module is off, subject to the same four-week retention window.
Disabling the module does not itself delete history or accelerate expiry.

### Later Optional Modules

Weekly Radar, project management, assistant recommendations, and other future
areas may eventually become optional. Do not add generic toggles until each
module has defined effects on navigation, deterministic generation, stored
placements, history, and re-enable behavior.

## Persistence Model

Store one runtime-validated local settings record rather than scattering
preferences across components or unrelated browser keys. The conceptual model
should keep categories explicit, for example:

- `appearance.theme`
- `calendar.weekStartsOn`
- `schedule.defaultWorkdays`
- `schedule.holidayRegion`
- `schedule.wrapUpPromptEnabled`
- `schedule.wrapUpTime`
- `schedule.timezone`
- `features.standupEnabled`

Missing settings must receive validated defaults without resetting or migrating
unrelated local ledger data. Mutations belong in the data/action layer and
should be atomic. A client-readable mirror may be needed for theme rendering,
but it must not become a competing canonical settings store.

When accounts arrive, the same meanings may migrate into a profile. The product
must decide which fields are account-wide and which remain device-specific
before synchronization. A login must not silently overwrite newer local
preferences.

## Delivery Slices

### Slice 1: Local Settings Foundation

**Status:** Complete

- Add the validated local settings record and defaulting behavior.
- Add the Settings route and responsive header destination.
- Show the implemented Appearance and Calendar groups with explanatory effect
  text; later groups remain deferred until they contain approved settings.
- Preserve local ledger data while initializing missing settings.

### Slice 2: Week-Boundary Preference

**Status:** Complete for current calendar views and the shared future review-week range primitive

- Apply Sunday or Monday week start consistently to Plan Month and Week views
  and newly created review-retention buckets.
- Keep workday calculation and Weekly Radar eligibility unchanged.
- Preserve existing retained bucket boundaries when the preference changes.
- Add focused date-range and visual tests for both values.

### Slice 3: Appearance

**Status:** Complete for current main surfaces

- Complete and verify theme tokens.
- Apply System, Light, and Dark without a first-paint flash.
- Verify desktop Settings, Today, Plan, calendar, ledger rows, and Weekly Radar
  in explicit Dark and restored System appearance. The available browser did
  not expose a narrow viewport override, so a true mobile screenshot remains a
  manual verification item even though the responsive header treatment is in
  place.

### Slice 4: Standup Module Preference

- Hide active Standup UI and remove its wrap-up generation path when disabled.
- Retain history and canonical task and ledger outcomes.
- Define and test the pending-presentation transition before enabling the toggle.
- Re-enable prospectively without duplicates or retroactive generation.

### Slice 5: Schedule Preferences

- Replace the hard-coded wrap-up prompt time with validated settings.
- Add timezone selection when device-local behavior is no longer sufficient.
- Later add recurring workweek and holiday-region choices without rewriting
  history or hard due dates.

## Acceptance Direction

The settings foundation is useful when the user can:

- reach Settings from the header on mobile and desktop;
- understand which preferences affect only display and which affect workflow;
- use Sunday–Saturday or Monday–Sunday consistently across Month and Week
  calendars and new review buckets without changing workdays or Weekly Radar
  membership;
- select System, Light, or Dark with readable and accessible results;
- disable Standup without deleting history or changing task outcomes;
- complete normal wrap-up with Standup disabled and receive no new presentation
  records;
- re-enable Standup without duplicate or retroactive records; and
- restart the application with validated preferences intact.

## Recommended Defaults

| Category | Setting | Recommended default |
| --- | --- | --- |
| Appearance | Theme | System |
| Calendar and review | Week boundary | Sunday–Saturday |
| Schedule | Default workdays | Monday–Friday |
| Schedule | Holiday region | U.S. federal dates |
| Schedule | Wrap-up prompt | Enabled at 6:00 PM |
| Schedule | Timezone | Device local |
| Features | Standup | Enabled |

## Open Decisions

- Confirm the remaining recommended defaults for later schedule and feature
  preferences; the implemented defaults are System and Sunday–Saturday.
- Decide the exact state assigned to already-generated, not-yet-presented
  Standup records when the module is disabled.
- Decide whether Appearance and calendar display preferences eventually sync
  across devices or remain device-specific.
- Decide whether a timezone change affects only future prompts and calculations
  or also the interpretation of any existing timestamped records.
- Decide when recurring work schedules and holiday-region selection are mature
  enough to replace the beta defaults.
- Decide which additional feature areas are optional and define their complete
  disable and re-enable semantics before adding toggles.
