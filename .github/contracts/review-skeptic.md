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

<a name="review-skep-rules"></a>

## Skeptic adversarial-pass evaluation

<a name="review-skep-001"></a>

### REVIEW-SKEP-001: Skeptic pass augments, never replaces, the primary audit
- Rule: The skeptic pass adds new findings to the primary review pass; it does not restate, replace, or re-run the primary audit.
- Rule: The skeptic pass is governed workflow machinery, not an independent review stage with its own frozen output behavior.
- Rule: The skeptic pass runs before the review output is frozen, never after.
- Rule: If the change-set is empty or out of scope under the shared contract, the skeptic pass does not run and changes nothing.

<a name="review-skep-002"></a>

### REVIEW-SKEP-002: Skeptic proposes findings only from evidence
- Rule: Every skeptic-proposed issue must cite concrete evidence such as a `file:line` reference, a quoted line of code, tool output, or a cross-referenced pattern elsewhere in the codebase.
- Rule: Use [REVIEW-HANDOFF-002] with `visible=true` unless later merged as a duplicate. Omit speculation under [REVIEW-EVID-001].
- Rule: Mark derived assumptions explicitly rather than stating inference as fact.

<a name="review-skep-003"></a>

### REVIEW-SKEP-003: Adversarial attack surface is explicit
- Rule: The skeptic must consider, at minimum, these attack classes against the change-set: correctness and logic errors, error handling and nil or zero-value handling, concurrency and ordering, input validation and trust boundaries, resource lifecycle and residual state, security exposure, and test-coverage gaps for behavior-changing branches.
- Rule: For provider Go changes under `internal/**`, apply the workspace-scoped guidance loaded per [REVIEW-SCOPE-005] rather than restating Azure semantics; treat PATCH residual state, "None"-style default handling, `CustomizeDiff` placement, and cross-implementation consistency as known attack vectors.
- Rule: The skeptic must not invent policy that no contributor document, instruction file, skill, or contract supports, per [REVIEW-EVID-003].

<a name="review-skep-004"></a>

### REVIEW-SKEP-004: Issues must name a concrete failure scenario
- Rule: Each skeptic-proposed issue must describe the specific way the change breaks, not a vague worry.
- Rule: A skeptic issue must connect its evidence to an observable failure, regression, policy violation, or missing requirement.
- Rule: Without a proven defect or violation, apply [REVIEW-CLASS-002C] to specific risks and [REVIEW-CLASS-002] to optional suggestions.

<a name="review-skep-005"></a>

### REVIEW-SKEP-005: Skeptic does not finalize outcomes
- Rule: The skeptic does not freeze visibility or wording. Every skeptic finding is subject to moderation.
- Rule: The skeptic must not mark its own findings as immune from moderation.

<a name="review-skep-006"></a>

### REVIEW-SKEP-006: No duplicate or redundant candidates
- Rule: The skeptic must not restate an issue already raised by the primary audit; it may strengthen an existing finding with additional evidence instead.
- Rule: The skeptic adds only net-new findings or net-new evidence, never duplicates that inflate the finding count.

<a name="review-skep-007"></a>

### REVIEW-SKEP-007: One concern, one classification
- Rule: A skeptic finding must appear in only one classification under [REVIEW-CLASS-004].
- Rule: If severity is uncertain, the skeptic chooses the lower justified classification and lets workflow adjudication resolve it.

<a name="review-skep-output"></a>

## Output integration

<a name="review-skep-008"></a>

### REVIEW-SKEP-008: The skeptic pass produces no separate output section
- Rule: The skeptic pass is invisible machinery; it must not emit its own heading or section in the review body.
- Rule: Surviving findings appear in their moderated sections without skeptic-specific labeling.
- Rule: The skeptic pass must not narrate its attack process in the review output.

<!-- Contract Rule References -->

[REVIEW-CLASS-002]: ./code-review.md#review-class-002
[REVIEW-CLASS-002C]: ./code-review.md#review-class-002c
[REVIEW-CLASS-004]: ./code-review.md#review-class-004
[REVIEW-EVID-001]: ./code-review.md#review-evid-001
[REVIEW-EVID-003]: ./code-review.md#review-evid-003
[REVIEW-HANDOFF-002]: ./code-review.md#review-handoff-002
[REVIEW-SCOPE-005]: ./code-review.md#review-scope-005

<!-- Cross-Document Section Anchors -->

[review-class-rules]: ./code-review.md#review-class-rules
[review-evid-rules]: ./code-review.md#review-evid-rules
[review-handoff-rules]: ./code-review.md#review-handoff-rules

<!-- REVIEW-SKEP-CONTRACT-EOF -->
