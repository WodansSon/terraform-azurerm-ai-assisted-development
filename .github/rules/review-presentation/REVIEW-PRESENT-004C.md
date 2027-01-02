Part of the [owning contract](../../contracts/review-presentation.md). Read this rule to EOF and verify `REVIEW-PRESENT-004C-EOF` as the final marker.

<a name="review-present-004c"></a>

### REVIEW-PRESENT-004C: Presentation priority and review-type mappings remain active
- Rule: Structured finding `priority` is a presentation-layer display value. It should stay aligned with workflow severity language when the finding came from routed review roles.
- Rule: For structured findings rendered in `ISSUES` and `IMMEDIATE`, `priority` should be one of `critical`, `high`, `medium`, or `low`.
- Rule: For structured findings rendered in `OBSERVATIONS` or `FUTURE CONSIDERATIONS`, the aligned workflow-derived value is `observation`.
- Rule: `CONCERNS` uses `priority=concern` and `reviewType=thought-or-concern`. The review type alone never selects a section.
- Rule: `notable` is reserved for stronger positive-feedback rendering, for example when a developer made a non-obvious but correct design or implementation choice that aligns with contributor guidance, provider patterns, or service constraints.
- Rule: `good` is reserved for ordinary positive-feedback rendering in `STRENGTHS`, for example when a developer followed contributor guidance or provider patterns correctly and delivered the expected baseline implementation without any unusual workaround or extra validation machinery.
- Rule: `notable` and `good` must not be used for `ISSUES`.
- Rule: Structured finding `priority` values map as follows:
  - `critical` -> `🔥`
  - `high` -> `🔴`
  - `medium` -> `🟡`
  - `low` -> `🔵`
  - `concern` -> `⚠️`
  - `observation` -> `ℹ️ Observation`
  - `notable` -> `⭐ Notable`
  - `good` -> `✅ Good`
- Rule: Structured finding `reviewType` values map as follows:
  - `change-request` -> `🔧 Change request`
  - `nitpick` -> `⛏️ Nitpick`
  - `refactor-suggestion` -> `♻️ Refactor suggestion`
  - `thought-or-concern` -> `🤔 Thought or concern`
  - `positive-feedback` -> `🚀 Positive feedback`
  - `future-consideration` -> `📌 Future consideration`
- Rule: Review-type intent remains stable even in the multi-skill workflow:
  - `change-request`: a concrete problem or required correction.
  - `nitpick`: the code is acceptable and not expected to break behavior, but there is a small better way to express it.
  - `refactor-suggestion`: the behavior is acceptable, but the code could be made cleaner, smaller, or easier to understand through a more substantial simplification than a nitpick.
  - `thought-or-concern`: the code appears to follow the documented rules, but there is still a reviewer concern that may warrant closer inspection by the developer.
  - `positive-feedback`: an explicit positive callout. Pair with `good` for baseline standards-compliant work and `notable` for above-and-beyond or non-obvious correct implementation work.
  - `future-consideration`: non-blocking follow-up work or a worthwhile future improvement that should not be treated as a present defect.

<!-- REVIEW-PRESENT-004C-EOF -->
