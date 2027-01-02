Part of the [owning contract](../../contracts/review-architect.md). Read this rule file to EOF and verify `REVIEW-ARCH-CLASSIFICATION-EOF` as the final marker.

<a name="review-arch-002"></a>

### REVIEW-ARCH-002: Observation is the default classification
- Rule: Default design preferences to Observations. For a specific engineering risk meeting [REVIEW-CLASS-002C], emit a Concern with its recommended investigation instead.
- Rule: Use [REVIEW-HANDOFF-002] with `visible=true` unless later merged as a duplicate.
- Rule: The architect escalates a concern to an Issue only when a current workspace contributor document, instruction file, skill, or contract makes that design rule mandatory for the reviewed change.
- Rule: When escalating to an Issue, the architect must cite the exact governing rule or guidance source.

<a name="review-arch-004"></a>

### REVIEW-ARCH-004: Mandatory-source requirement for architectural Issues
- Rule: An architectural Issue is valid only when it cites a mandatory source that the reviewed change violates.
- Rule: A design preference, stylistic improvement, or "a different shape might be better" concern without a mandatory source stays an Observation, per [REVIEW-OBS-001] and [REVIEW-OBS-002].
- Rule: Do not use invented policy language such as "must" or "required" when the source only supports a preference.

<!-- Contract Rule References -->

[REVIEW-CLASS-002C]: ../code-review/REVIEW-CLASS-GENERAL.md#review-class-002c
[REVIEW-HANDOFF-002]: ../code-review/REVIEW-HANDOFF-002.md#review-handoff-002
[REVIEW-OBS-001]: ../code-review/REVIEW-OBS-001.md#review-obs-001
[REVIEW-OBS-002]: ../code-review/REVIEW-OBS-002.md#review-obs-002

<!-- REVIEW-ARCH-CLASSIFICATION-EOF -->
