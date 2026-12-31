# Review Architect Compliance Contract

This file is the single source of truth for the architect direction review technique in this repository.

## Consumers

- Consumer: `.github/skills/review-architect/SKILL.md`
  - Role: Architect
  - Command: `review-architect` skill, invocable as a governed workflow pass during `/aztf-code-review-local-changes` and `/aztf-code-review-committed-changes`, not as an independent final-output review stage
  - Requires EOF Load: yes
  - Goal: evaluate design fit, schema, naming and maintainability, distinguishing preferences, risks requiring investigation and mandatory-source-backed Issues.

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes

The review entry-point skills orchestrate when the architect pass runs.
The architect skill encapsulates the reusable direction method.
This contract defines the architect-specific deterministic rules.
Direct invocation does not grant the architect pass authority to freeze review output or emit a standalone final review section.
The shared workflow handoff schema lives at `.github/instructions/review-workflow-handoff.schema.json`.

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- The shared code review contract: `.github/contracts/code-review.md`
  - Authoritative for overall review flow, evidence handling, finding classification, and output shape.
  - This architect contract refines how design-direction findings are proposed before output is frozen; it must not weaken or override the [REVIEW-CLASS-*][review-class-rules], [REVIEW-EVID-*][review-evid-rules], [REVIEW-OBS-*][review-obs-rules], or [REVIEW-HANDOFF-*][review-handoff-rules] semantics.
- The workflow handoff schema: `.github/instructions/review-workflow-handoff.schema.json`
  - Authoritative for the concrete runtime JSON shape the architect consumes and emits in workflow scope.
- This contract: `.github/contracts/review-architect.md`
  - Authoritative for the architect direction-pass deterministic rules in this repository.
- The architect skill: [`.github/skills/review-architect/SKILL.md`](../skills/review-architect/SKILL.md)
  - Reusable direction method: how to assess structural fit and design alignment with evidence.

Conflict resolution:

- This contract is authoritative for architect-pass activation, direction-coverage scope and the mandatory-source requirement for design Issues.
- The shared code review contract remains authoritative for overall review flow, evidence handling, classification semantics, and output shape.
- The shared code review contract remains authoritative for the intermediate handoff shape used to carry architect output to later passes.
- `.github/instructions/review-workflow-handoff.schema.json` is the concrete runtime schema artifact for that handoff shape.
- If this contract would contradict [REVIEW-OBS-001] (design preference is observation-only by default) or [REVIEW-CLASS-004] (one finding, one classification), those shared rules win and each architect concern must still resolve to exactly one classification.

## Rule IDs

Rules are identified by stable IDs so the architect skill and the review entry-point skills reference the same requirement set without drifting.

ID format:
- REVIEW-ARCH-<NNN>

Area:
- ARCH = architect direction-pass evaluation

## Evidence hierarchy

When the architect proposes a finding, weigh evidence in this order:

1. The changed files and the actual diff under review
2. Current workspace contributor guidance and file-scoped instructions
3. Current workspace implementation details, tests, and surrounding code
4. PR/commit description and code comments that state design intent
5. External references for semantics only, when workspace evidence is insufficient

Omit unsupported speculation. Do not treat an inferred preference as policy.

# Contract Rules

<a name="review-arch-rules"></a>

## Architect direction-pass evaluation

<a name="review-arch-001"></a>

### REVIEW-ARCH-001: Architect evaluates direction, not line-level defects
- Rule: The architect pass evaluates structural fit, design direction, and maintainability across the change-set, not line-level correctness defects already owned by earlier audit passes.
- Rule: The architect pass is governed workflow machinery, not an independent review stage with its own frozen output behavior.
- Rule: The architect pass runs before the review output is frozen, never after.
- Rule: If the change-set is empty or out of scope under the shared contract, the architect pass does not run and changes nothing.

<a name="review-arch-002"></a>

### REVIEW-ARCH-002: Observation is the default classification
- Rule: Default design preferences to Observations. For a specific engineering risk meeting [REVIEW-CLASS-002C], emit a Concern with its recommended investigation instead.
- Rule: Use [REVIEW-HANDOFF-002] with `visible=true` unless later merged as a duplicate.
- Rule: The architect escalates a concern to an Issue only when a current workspace contributor document, instruction file, skill, or contract makes that design rule mandatory for the reviewed change.
- Rule: When escalating to an Issue, the architect must cite the exact governing rule or guidance source.

<a name="review-arch-003"></a>

### REVIEW-ARCH-003: Direction coverage is explicit
- Rule: The architect must consider, where in scope, these direction areas: schema shape and field naming, argument grouping and singular-versus-plural naming, resource decomposition and singleton modeling, typed-versus-untyped implementation approach, cross-resource and cross-platform consistency, required companion artifacts such as Resource Identity, list resources, and ephemeral resources, and overall maintainability and diff readability.
- Rule: For provider Go changes under `internal/**`, apply the workspace-scoped guidance loaded per [REVIEW-SCOPE-005] rather than restating provider design rules from memory.
- Rule: Include new or materially redesigned inline relationships in resource decomposition. Apply the association decision in [REVIEW-SCOPE-005] using [IMPL-WF-009]. Enrich the primary finding when it already covers that decision rather than adding a second recommendation.
- Rule: The architect must not invent design policy that no contributor document, instruction file, skill, or contract supports, per [REVIEW-EVID-003].

<a name="review-arch-004"></a>

### REVIEW-ARCH-004: Mandatory-source requirement for architectural Issues
- Rule: An architectural Issue is valid only when it cites a mandatory source that the reviewed change violates.
- Rule: A design preference, stylistic improvement, or "a different shape might be better" concern without a mandatory source stays an Observation, per [REVIEW-OBS-001] and [REVIEW-OBS-002].
- Rule: Do not use invented policy language such as "must" or "required" when the source only supports a preference.

<a name="review-arch-005"></a>

### REVIEW-ARCH-005: Respect change-set scope boundaries
- Rule: The architect must not demand broad refactors that extend beyond the reviewed change-set.
- Rule: Larger structural direction that is out of scope for the current change is recorded as a follow-up Observation, not an Issue.
- Rule: The architect does not block a self-consistent, evidence-acceptable change merely because another architecture might be preferable, per [REVIEW-CLASS-002].

<a name="review-arch-006"></a>

### REVIEW-ARCH-006: Architect does not finalize outcomes
- Rule: The architect does not freeze visibility or wording. Every architect finding is subject to moderation.
- Rule: A concern that is uncertain in severity follows [REVIEW-CLASS-004] and resolves to exactly one classification.

<a name="review-arch-output"></a>

## Output integration

<a name="review-arch-007"></a>

### REVIEW-ARCH-007: The architect pass produces no separate output section
- Rule: The architect pass is invisible machinery; it must not emit its own heading or section in the review body.
- Rule: Surviving findings appear in their moderated sections without architect-specific labeling.
- Rule: The architect pass must not narrate its evaluation process in the review output.

<!-- Contract Rule References -->

[IMPL-WF-009]: ../rules/implementation/IMPL-WF-009.md#impl-wf-009
[REVIEW-CLASS-002]: ./code-review.md#review-class-002
[REVIEW-CLASS-002C]: ./code-review.md#review-class-002c
[REVIEW-CLASS-004]: ./code-review.md#review-class-004
[REVIEW-EVID-003]: ./code-review.md#review-evid-003
[REVIEW-HANDOFF-002]: ./code-review.md#review-handoff-002
[REVIEW-OBS-001]: ./code-review.md#review-obs-001
[REVIEW-OBS-002]: ./code-review.md#review-obs-002
[REVIEW-SCOPE-005]: ./code-review.md#review-scope-005

<!-- Cross-Document Section Anchors -->

[review-class-rules]: ./code-review.md#review-class-rules
[review-evid-rules]: ./code-review.md#review-evid-rules
[review-handoff-rules]: ./code-review.md#review-handoff-rules
[review-obs-rules]: ./code-review.md#review-obs-rules

<!-- REVIEW-ARCH-CONTRACT-EOF -->
