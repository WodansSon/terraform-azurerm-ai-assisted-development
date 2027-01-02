# Review Advocate Compliance Contract

This file is the single source of truth for the advocate second-pass review technique in this repository.

## Consumers

- Consumer: `.github/skills/review-advocate/SKILL.md`
  - Role: Advocate
  - Command: `review-advocate` skill, invoked by `/aztf-code-review-local-changes` and `/aztf-code-review-committed-changes`
  - Requires EOF Load: yes
  - Goal: perform the workflow false-positive-defense step by challenging existing findings, defending intentional design where supported, and attaching evidence-backed advocate commentary before the review output is frozen.

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes

The review entry-point skills orchestrate when the advocate pass runs.
The advocate skill encapsulates the reusable advocate method.
This contract defines the advocate-specific deterministic rules.
This contract governs the advocate false-positive-defense pass only.
It owns advocate commentary and defense-note requirements only.
The shared workflow handoff schema lives at `.github/instructions/review-workflow-handoff.schema.json`.

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- The shared code review contract: `.github/contracts/code-review.md`
  - Authoritative for overall review flow, evidence handling, finding classification, and output shape.
  - This advocate contract refines how existing findings are challenged before output is frozen; it must not weaken or override the [REVIEW-CLASS-*][review-class-rules] or [REVIEW-HANDOFF-*][review-handoff-rules] semantics.
- This contract: `.github/contracts/review-advocate.md`
  - Authoritative for the advocate second-pass deterministic rules in this repository.
- The advocate skill: [`.github/skills/review-advocate/SKILL.md`](../skills/review-advocate/SKILL.md)
  - Reusable advocate method: how to challenge findings, search for design intent, and inspect trust boundaries.

Conflict resolution:

- This contract is authoritative for advocate-pass activation, finding evaluation, valid-defense requirements, and how the advocate records commentary on existing findings.
- The shared code review contract remains authoritative for overall review flow, evidence handling, classification semantics, and output shape.
- The shared code review contract remains authoritative for the intermediate handoff shape and the allowed workflow fields that exist before and after advocate commentary.
- `.github/instructions/review-workflow-handoff.schema.json` is the concrete runtime schema artifact for that handoff shape.
- If this contract would contradict [REVIEW-CLASS-004] (one finding, one classification), [REVIEW-CLASS-004] wins and the advocate must narrow or clarify its commentary rather than creating a second conflicting classification.

## Rule IDs

Rules are identified by stable IDs so the advocate skill and the review entry-point skills reference the same requirement set without drifting.

ID format:
- REVIEW-ADV-<NNN>

Area:
- ADV = advocate second-pass evaluation

## Evidence hierarchy

When the advocate evaluates a finding, weigh evidence in this order:

1. The changed files and the actual diff under review
2. Current workspace contributor guidance and file-scoped instructions
3. Current workspace implementation details, tests, and surrounding code
4. PR/commit description and code comments that state design intent
5. External references for semantics only, when workspace evidence is insufficient

If a defense cannot be backed by this evidence, it is not a valid defense.

# Contract Rules

Read this entire index. Consider every entry for the current phase, including required work not visible in the diff. If unsure, read the rule to decide. Recheck selection as evidence changes. Follow applicable dependencies, not every navigation link. A grouped file is one read; apply each rule under its own conditions.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment) before use. Reuse verified reads within this run. Recover truncated sections or use the calling workflow's preflight stop if verification fails, including for later selections.

Check activation, input and output even for an explicit empty finding set. For existing findings select the defense, commentary and attachment rules. Include trust boundaries when a defense relies on an existing guarantee and uncertainty when evidence is inconclusive.

<a name="review-adv-rules"></a>

## Advocate second-pass evaluation

- [REVIEW-ADV-001] - Run after finding generation, including the empty-input no-op
- [REVIEW-ADV-002] - Advocate evaluates findings, not strengths
- [REVIEW-ADV-003] - Defenses require evidence, not speculation
- [REVIEW-ADV-004] - Trust-boundary defenses must identify existing guarantees
- [REVIEW-ADV-005] - Advocate records commentary, not outcomes
- [REVIEW-ADV-006] - No finding may be silently dropped by the advocate pass
- [REVIEW-ADV-007] - Advocate defenses stay attached to the challenged finding
- [REVIEW-ADV-008] - Inconclusive evidence favors narrower commentary

<a name="review-adv-output"></a>

## Output integration

- [REVIEW-ADV-009] - The advocate pass produces no separate output section

<!-- Contract Rule References -->

[REVIEW-ADV-001]: ../rules/review-advocate/REVIEW-ADV-INPUT.md#review-adv-001
[REVIEW-ADV-002]: ../rules/review-advocate/REVIEW-ADV-INPUT.md#review-adv-002
[REVIEW-ADV-003]: ../rules/review-advocate/REVIEW-ADV-003.md#review-adv-003
[REVIEW-ADV-004]: ../rules/review-advocate/REVIEW-ADV-004.md#review-adv-004
[REVIEW-ADV-005]: ../rules/review-advocate/REVIEW-ADV-COMMENTARY.md#review-adv-005
[REVIEW-ADV-006]: ../rules/review-advocate/REVIEW-ADV-COMMENTARY.md#review-adv-006
[REVIEW-ADV-007]: ../rules/review-advocate/REVIEW-ADV-007.md#review-adv-007
[REVIEW-ADV-008]: ../rules/review-advocate/REVIEW-ADV-008.md#review-adv-008
[REVIEW-ADV-009]: ../rules/review-advocate/REVIEW-ADV-009.md#review-adv-009
[REVIEW-CLASS-004]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-004

<!-- Cross-Document Section Anchors -->

[review-class-rules]: ./code-review.md#review-class-rules
[review-handoff-rules]: ./code-review.md#review-handoff-rules

<!-- REVIEW-ADV-CONTRACT-EOF -->
