# Review Skeptic Compliance Contract

This file is the single source of truth for the skeptic adversarial review technique in this repository.

## Consumers

- Consumer: `.github/skills/review-skeptic/SKILL.md`
  - Role: Skeptic
  - Command: `review-skeptic` skill, invocable as a governed workflow pass during `/aztf-code-review-local-changes` and `/aztf-code-review-committed-changes`, not as an independent final-output review stage
  - Requires EOF Load: yes
  - Goal: surface additional evidence-backed findings the primary audit may have missed, then pass them into the workflow's moderation path before output is frozen.

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes

The review entry-point skills orchestrate when the skeptic pass runs.
The skeptic skill encapsulates the reusable adversarial method.
This contract defines the skeptic-specific deterministic rules.
Direct invocation does not grant the skeptic pass authority to freeze review output or emit a standalone final review section.
The shared workflow handoff schema lives at `.github/instructions/review-workflow-handoff.schema.json`.

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- The shared code review contract: `.github/contracts/code-review.md`
  - Authoritative for overall review flow, evidence handling, finding classification, and output shape.
  - This skeptic contract refines how additional findings are proposed before output is frozen; it must not weaken or override the [REVIEW-CLASS-*][review-class-rules], [REVIEW-EVID-*][review-evid-rules], or [REVIEW-HANDOFF-*][review-handoff-rules] semantics.
- The workflow handoff schema: `.github/instructions/review-workflow-handoff.schema.json`
  - Authoritative for the concrete runtime JSON shape the skeptic consumes and emits in workflow scope.
- This contract: `.github/contracts/review-skeptic.md`
  - Authoritative for the skeptic adversarial-pass deterministic rules in this repository.
- The skeptic skill: [`.github/skills/review-skeptic/SKILL.md`](../skills/review-skeptic/SKILL.md)
  - Reusable adversarial method: how to attack the change-set for missed defects with evidence.

Conflict resolution:

- This contract is authoritative for skeptic-pass activation, attack-surface coverage, and the evidence bar a skeptic-proposed issue must clear before it joins the workflow findings set.
- The shared code review contract remains authoritative for overall review flow, evidence handling, classification semantics, and output shape.
- The shared code review contract remains authoritative for the intermediate handoff shape used to carry skeptic output to later passes.
- `.github/instructions/review-workflow-handoff.schema.json` is the concrete runtime schema artifact for that handoff shape.
- If this contract would contradict [REVIEW-CLASS-004] (one finding, one classification), [REVIEW-CLASS-004] wins and each skeptic-proposed concern must still resolve to exactly one classification.

## Rule IDs

Rules are identified by stable IDs so the skeptic skill and the review entry-point skills reference the same requirement set without drifting.

ID format:
- REVIEW-SKEP-<NNN>

Area:
- SKEP = skeptic adversarial-pass evaluation

## Evidence hierarchy

When the skeptic proposes a finding, weigh evidence in this order:

1. The changed files and the actual diff under review
2. Current workspace contributor guidance and file-scoped instructions
3. Current workspace implementation details, tests, and surrounding code
4. Tool output, including azproviderlint
5. External references for semantics only, when workspace evidence is insufficient

If a proposed finding cannot be backed by this evidence, it is not a valid workflow finding.

# Contract Rules

Read this entire index. Consider every entry for the current phase, including required work not visible in the diff. If unsure, read the rule to decide. Recheck selection as evidence changes. Follow applicable dependencies, not every navigation link. A grouped file is one read; apply each rule under its own conditions.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment) before use. Reuse verified reads within this run. Recover truncated sections or use the calling workflow's preflight stop if verification fails, including for later selections.

Check the attack surface, role limits and output even without primary findings. For new proposals include evidence, failure scenarios, duplicate checks and classification. Strengthening evidence alone does not reopen classification.

<a name="review-skep-rules"></a>

## Skeptic adversarial-pass evaluation

- [REVIEW-SKEP-001] - Skeptic pass augments, never replaces, the primary audit
- [REVIEW-SKEP-002] - Skeptic proposes findings only from evidence
- [REVIEW-SKEP-003] - Adversarial attack surface is explicit
- [REVIEW-SKEP-004] - Issues must name a concrete failure scenario
- [REVIEW-SKEP-005] - Skeptic does not finalize outcomes
- [REVIEW-SKEP-006] - No duplicate or redundant candidates
- [REVIEW-SKEP-007] - One concern, one classification

<a name="review-skep-output"></a>

## Output integration

- [REVIEW-SKEP-008] - The skeptic pass produces no separate output section

<!-- Contract Rule References -->

[REVIEW-CLASS-004]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-004
[REVIEW-SKEP-001]: ../rules/review-skeptic/REVIEW-SKEP-001.md#review-skep-001
[REVIEW-SKEP-002]: ../rules/review-skeptic/REVIEW-SKEP-002.md#review-skep-002
[REVIEW-SKEP-003]: ../rules/review-skeptic/REVIEW-SKEP-003.md#review-skep-003
[REVIEW-SKEP-004]: ../rules/review-skeptic/REVIEW-SKEP-004.md#review-skep-004
[REVIEW-SKEP-005]: ../rules/review-skeptic/REVIEW-SKEP-005.md#review-skep-005
[REVIEW-SKEP-006]: ../rules/review-skeptic/REVIEW-SKEP-006.md#review-skep-006
[REVIEW-SKEP-007]: ../rules/review-skeptic/REVIEW-SKEP-007.md#review-skep-007
[REVIEW-SKEP-008]: ../rules/review-skeptic/REVIEW-SKEP-008.md#review-skep-008

<!-- Cross-Document Section Anchors -->

[review-class-rules]: ./code-review.md#review-class-rules
[review-evid-rules]: ./code-review.md#review-evid-rules
[review-handoff-rules]: ./code-review.md#review-handoff-rules

<!-- REVIEW-SKEP-CONTRACT-EOF -->
