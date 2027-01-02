# Review Moderator Compliance Contract

This file is the single source of truth for the moderator synthesis review technique in this repository.

## Consumers

- Consumer: `.github/skills/review-moderator/SKILL.md`
  - Role: Moderator
  - Command: `review-moderator` skill, invoked as the governed final moderation pass after reviewer, architect, skeptic, and advocate records exist
  - Requires EOF Load: yes
  - Goal: merge schema-conformant workflow findings, deduplicate overlaps, normalize severity and wording, and produce the final merged-and-normalized moderated finding set for downstream presentation, including an explicit deterministic empty-result freeze when no findings survive into moderation.

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Orchestrator
  - Requires EOF Load: yes

The local and committed review entry-point skills orchestrate this contract.
The moderator skill encapsulates the reusable moderation method.
This contract defines the moderator-specific deterministic rules.
The shared workflow handoff schema lives at `.github/instructions/review-workflow-handoff.schema.json`.

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- The shared code review contract: `.github/contracts/code-review.md`
  - Authoritative for overall review flow, evidence handling, finding classification, output shape, and the [REVIEW-HANDOFF-*][review-handoff-rules] handoff semantics.
  - This moderator contract refines how schema-conformant workflow findings are merged and normalized in the routed workflow; it must not weaken or override the shared output-shape or handoff rules.
- The advocate contract: `.github/contracts/review-advocate.md`
  - Authoritative for upstream advocate commentary that this contract must consume rather than recreate.
- The workflow handoff schema: `.github/instructions/review-workflow-handoff.schema.json`
  - Authoritative for the concrete runtime JSON shape the moderator consumes.
- This contract: `.github/contracts/review-moderator.md`
  - Authoritative for the moderator synthesis-pass deterministic rules in this repository.
- The moderator skill: [`.github/skills/review-moderator/SKILL.md`](../skills/review-moderator/SKILL.md)
  - Reusable moderation method: how to merge routed findings without re-running an independent review.

Conflict resolution:

- This contract is authoritative for moderator-pass synthesis, duplicate resolution, severity normalization, and final accepted-outcome selection in the routed workflow.
- Upstream reviewer, architect, skeptic, and advocate record content remains authoritative input to moderation; this contract must consume that full finding set rather than recreate it.
- The shared code review contract remains authoritative for scope resolution, evidence handling, output shape, and the schema-backed handoff record itself.
- If this contract would contradict [REVIEW-CLASS-004] (one finding, one classification), [REVIEW-CLASS-004] wins and each moderated concern must still resolve to exactly one classification.

## Rule IDs

Rules are identified by stable IDs so the moderator skill and the entry-point skills reference the same requirement set without drifting.

ID format:
- REVIEW-MOD-<NNN>

Area:
- MOD = moderator synthesis-pass evaluation

## Evidence hierarchy

When the moderator evaluates workflow findings, weigh evidence in this order:

1. The schema-conformant workflow records produced by earlier passes
2. The changed files and actual diff under review
3. Current workspace contributor guidance and file-scoped instructions
4. Current workspace implementation details, tests, and surrounding code
5. PR or commit description and code comments that state design intent
6. External references for semantics only, when workspace evidence is insufficient

If a moderation decision cannot be backed by this evidence, prefer the narrower justified claim rather than inventing a new outcome.

# Contract Rules

Read this entire index. Consider every entry for the current phase, including required work not visible in the diff. If unsure, read the rule to decide. Recheck selection as evidence changes. Follow applicable dependencies, not every navigation link. A grouped file is one read; apply each rule under its own conditions.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment) before use. Reuse verified reads within this run. Recover truncated sections or use the calling workflow's preflight stop if verification fails, including for later selections.

Start with intake, visibility, routing and final synthesis even for explicit empty input. For records include semantics, normalization and mapping; add duplicate handling, destructive severity and advocate handling as applicable. Select card preparation and hint evidence for surviving findings.

<a name="review-mod-rules"></a>

## Moderator synthesis-pass evaluation

- [REVIEW-MOD-001] - Moderator synthesizes existing workflow findings, not a new independent review
- [REVIEW-MOD-002] - Moderator consumes the shared handoff schema
- [REVIEW-MOD-002A] - Surviving findings: prepare deterministic presentation hints
- [REVIEW-MOD-002B] - Moderator owns final visibility
- [REVIEW-MOD-002C] - Moderator owns visible finding semantics
- [REVIEW-MOD-003] - Duplicate concerns merge into one strongest record
- [REVIEW-MOD-004] - Severity and wording normalization are evidence-bound
- [REVIEW-MOD-004A] - Critical versus high severity is determined by present destructive or catastrophic harm
- [REVIEW-MOD-004B] - Moderator consumes advocate commentary without inventing a second advocate pass
- [REVIEW-MOD-004BA] - Surviving findings map mechanically by classification and visibility
- [REVIEW-MOD-004C] - Presentation hints are evidence-bound
- [REVIEW-MOD-005] - Final synthesis stays inside the downstream output contract
- [REVIEW-MOD-006] - Moderator routing must stay explicit

<a name="review-mod-output"></a>

## Output integration

- [REVIEW-MOD-007] - Moderator output is final synthesis, not role narration
- [REVIEW-MOD-008] - Surviving findings: prepare the render-only handoff

<!-- Contract Rule References -->

[REVIEW-CLASS-004]: ../rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-004
[REVIEW-MOD-001]: ../rules/review-moderator/REVIEW-MOD-INTAKE.md#review-mod-001
[REVIEW-MOD-002]: ../rules/review-moderator/REVIEW-MOD-INTAKE.md#review-mod-002
[REVIEW-MOD-002A]: ../rules/review-moderator/REVIEW-MOD-CARDS.md#review-mod-002a
[REVIEW-MOD-002B]: ../rules/review-moderator/REVIEW-MOD-002B.md#review-mod-002b
[REVIEW-MOD-002C]: ../rules/review-moderator/REVIEW-MOD-002C.md#review-mod-002c
[REVIEW-MOD-003]: ../rules/review-moderator/REVIEW-MOD-003.md#review-mod-003
[REVIEW-MOD-004]: ../rules/review-moderator/REVIEW-MOD-004.md#review-mod-004
[REVIEW-MOD-004A]: ../rules/review-moderator/REVIEW-MOD-004A.md#review-mod-004a
[REVIEW-MOD-004B]: ../rules/review-moderator/REVIEW-MOD-004B.md#review-mod-004b
[REVIEW-MOD-004BA]: ../rules/review-moderator/REVIEW-MOD-004BA.md#review-mod-004ba
[REVIEW-MOD-004C]: ../rules/review-moderator/REVIEW-MOD-004C.md#review-mod-004c
[REVIEW-MOD-005]: ../rules/review-moderator/REVIEW-MOD-005.md#review-mod-005
[REVIEW-MOD-006]: ../rules/review-moderator/REVIEW-MOD-006.md#review-mod-006
[REVIEW-MOD-007]: ../rules/review-moderator/REVIEW-MOD-007.md#review-mod-007
[REVIEW-MOD-008]: ../rules/review-moderator/REVIEW-MOD-CARDS.md#review-mod-008

<!-- Cross-Document Section Anchors -->

[review-handoff-rules]: ./code-review.md#review-handoff-rules

<!-- REVIEW-MOD-CONTRACT-EOF -->
