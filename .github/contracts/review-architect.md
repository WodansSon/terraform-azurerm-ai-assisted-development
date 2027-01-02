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

Read this entire index. Consider every entry for the current phase, including required work not visible in the diff. If unsure, read the rule to decide. Recheck selection as evidence changes. Follow applicable dependencies, not every navigation link. A grouped file is one read; apply each rule under its own conditions.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment) before use. Reuse verified reads within this run. Recover truncated sections or use the calling workflow's preflight stop if verification fails, including for later selections.

Check direction, coverage, scope, authority and output even with no primary findings. Select classification and mandatory proof together for proposed findings.

<a name="review-arch-rules"></a>

## Architect direction-pass evaluation

- [REVIEW-ARCH-001] - Architect evaluates direction, not line-level defects
- [REVIEW-ARCH-002] - Observation is the default classification
- [REVIEW-ARCH-003] - Direction coverage is explicit
- [REVIEW-ARCH-004] - Mandatory-source requirement for architectural Issues
- [REVIEW-ARCH-005] - Respect change-set scope boundaries
- [REVIEW-ARCH-006] - Architect does not finalize outcomes

<a name="review-arch-output"></a>

## Output integration

- [REVIEW-ARCH-007] - The architect pass produces no separate output section

<!-- Contract Rule References -->

[REVIEW-ARCH-001]: ../rules/review-architect/REVIEW-ARCH-001.md#review-arch-001
[REVIEW-ARCH-002]: ../rules/review-architect/REVIEW-ARCH-CLASSIFICATION.md#review-arch-002
[REVIEW-ARCH-003]: ../rules/review-architect/REVIEW-ARCH-003.md#review-arch-003
[REVIEW-ARCH-004]: ../rules/review-architect/REVIEW-ARCH-CLASSIFICATION.md#review-arch-004
[REVIEW-ARCH-005]: ../rules/review-architect/REVIEW-ARCH-005.md#review-arch-005
[REVIEW-ARCH-006]: ../rules/review-architect/REVIEW-ARCH-006.md#review-arch-006
[REVIEW-ARCH-007]: ../rules/review-architect/REVIEW-ARCH-007.md#review-arch-007
[REVIEW-CLASS-004]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-004
[REVIEW-OBS-001]: ../rules/code-review/REVIEW-OBS-001.md#review-obs-001

<!-- Cross-Document Section Anchors -->

[review-class-rules]: ./code-review.md#review-class-rules
[review-evid-rules]: ./code-review.md#review-evid-rules
[review-handoff-rules]: ./code-review.md#review-handoff-rules
[review-obs-rules]: ./code-review.md#review-obs-rules

<!-- REVIEW-ARCH-CONTRACT-EOF -->
