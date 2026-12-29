---
applyTo: "website/docs/r/**/*.html.markdown,website/docs/d/**/*.html.markdown,website/docs/list-resources/**/*.html.markdown,website/docs/ephemeral-resources/**/*.html.markdown,website/docs/**/*-upgrade-guide.html.markdown"
description: "AzureRM resource, data source, list resource, ephemeral resource, and upgrade guide rules for writing and review."
---

# Documentation Compliance Contract

Apply this contract alongside the [shared documentation contract](./documentation-shared-compliance-contract.instructions.md) for schema-backed reference pages and examples. For versioned upgrade entries apply [DOCS-DEPR-003] and [DOCS-DEPR-004], not reference-page templates or schema ordering.

## Consumers

- Consumer: `.github/skills/docs-writer/SKILL.md`
  - Role: Writer
  - Requires EOF Load: yes

- Consumer: `.github/skills/function-docs-writer/SKILL.md`
  - Role: Verify supporting schema-backed objects in function examples when present
  - Requires EOF Load: yes

- Consumer: `.github/skills/aztf-code-review-docs/SKILL.md`
  - Role: Auditor
  - Command: `/aztf-code-review-docs`
  - Requires EOF Load: yes

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Auditor under [REVIEW-SCOPE-004A] and [REVIEW-SCOPE-004B]
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Auditor under [REVIEW-SCOPE-004A] and [REVIEW-SCOPE-004B]
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- Upstream contributor standards in the target repo:
  - `contributing/topics/reference-documentation-standards.md` for resource and data source reference pages.
  - `contributing/topics/guide-breaking-changes.md` and the target major's upgrade guide for migrations.
- Enforce each applicable rule from its owning contract in both writing and review.

Worked examples are available on demand under the shared contract, not as a preflight list. Read each selected companion to EOF and verify its final marker before use.

- `.github/companions/documentation/behavior.md`
- `.github/companions/documentation/ephemeral.md`
- `.github/companions/documentation/fields.md`
- `.github/companions/documentation/import.md`
- `.github/companions/documentation/list.md`
- `.github/companions/documentation/lookup.md`
- `.github/companions/documentation/resource.md`
- `.github/companions/documentation/secrets.md`
- `.github/companions/documentation/timeouts.md`
- `.github/companions/documentation/upgrades.md`

Conflict resolution:

- Follow the owning contract over conflicting examples or upstream guidance. Toolkit safeguards may be stricter than upstream requirements.
- When maintaining the toolkit, reflect applicable new or stricter upstream standards in the owning contract, reassess explicit conflicts and align examples with the decision.

## Rule IDs

Read each applicable rule file to EOF and verify its final marker under the shared documentation contract. Include required content even when absent.

Writers and reviewers cite the same stable `DOCS-<AREA>-<NNN>` IDs. For new or ambiguous rules distinguish `Published upstream standard`, `Inferred maintainer convention` supported by review evidence, and `Local safeguard` for toolkit decisions. Use synthetic examples unless a real identifier is essential to explain an algorithm.

## Evidence hierarchy

Apply the shared evidence standard in [DOCS-EVID-001] to each claim. Use [DOCS-EVID-002] for schema-backed behavior and [DOCS-FUNC-001] for function calls and results, even when both appear in one example.

---

# Contract Rules

## Evidence & guardrails

- [DOCS-EVID-002] - Schema-backed objects, including supporting blocks, validation, queries and returned values

## Observations

- [DOCS-OBS-001] - String enums that act as boolean toggles (Observation only)

<a name="docs-resource-fm-rules"></a>

## Frontmatter

- [DOCS-FM-003] - Resource `page_title` canonical format
- [DOCS-FM-002] - Data source `page_title` must include "Data Source:"
- [DOCS-FM-008] - List resource `page_title` canonical format
- [DOCS-FM-009] - Ephemeral resource `page_title` canonical format
- [DOCS-FM-004] - Resource, data source, List and ephemeral frontmatter descriptions
- [DOCS-FM-005] - `subcategory` must match the service website category

<a name="docs-struct-rules"></a>

## Structure

- [DOCS-STRUCT-006] - Resource, data source, List and ephemeral filenames and Terraform type suffixes
- [DOCS-STRUCT-001] - Required sections by doc type
- [DOCS-STRUCT-002] - Section order
- [DOCS-STRUCT-003] - Check schema timeouts against section presence, operations and defaults, including missing sections
- [DOCS-STRUCT-004] - Document title heading by doc type
- [DOCS-STRUCT-005] - Summary sentence must appear directly below the title
- [DOCS-STRUCT-007] - Ephemeral-resource runtime support note

## Formatting

- [DOCS-FMT-001] - Canonical section intro lines

<a name="docs-imp-rules"></a>

## Import (resources)

- [DOCS-IMP-001] - Import example correctness
- [DOCS-IMP-002] - Import section must include standard wording and example
- [DOCS-IMP-003] - Import example determinism (stubs and placeholders)

## Schema shape parity

- [DOCS-SHAPE-001] - Block vs inline vs map parity
- [DOCS-SHAPE-005] - Primitive list/set parity
- [DOCS-SHAPE-002] - Block placement and phrasing by section
- [DOCS-SHAPE-003] - Indefinite article for block headings
- [DOCS-SHAPE-004] - Block subsections placement and ordering
- [DOCS-SHAPE-006] - Nested block argument ordering (Arguments Reference)
- [DOCS-SHAPE-007] - Directional block references must match subsection position
- [DOCS-SHAPE-008] - Block subsection separators

<a name="docs-resource-ex-rules"></a>

## Examples

- [DOCS-EX-000] - Resource, data source, List and ephemeral examples, including missing scenarios
- [DOCS-EX-003] - Managed resource setup, basic acceptance scenario, prerequisites and reference resolution
- [DOCS-EX-020] - Example self-containedness must be transitive
- [DOCS-EX-021] - Preserve reference semantics in examples
- [DOCS-EX-019] - Do not replace Terraform references with invented literals
- [DOCS-EX-006] - Example inputs: required, optional or necessary for the stated scenario
- [DOCS-EX-007] - Resource and lookup literal names, including existing targets (style versus invalid values)
- [DOCS-EX-008] - Examples must not include `terraform` or `provider` blocks
- [DOCS-EX-010] - Example constraints, diff-time validation, map and object keys, spelling and casing
- [DOCS-EX-011] - Examples must include all schema required arguments
- [DOCS-EX-013] - Example instance name convention (style)
- [DOCS-EX-014] - Avoid multiple examples when possible
- [DOCS-EX-022] - Every data source example: existing target, minimum selectors and a returned value in an output
- [DOCS-EX-023] - List-resource examples must demonstrate list queries
- [DOCS-EX-024] - Ephemeral-resource examples must demonstrate ephemeral reads
- [DOCS-EX-015] - Deriving new or renamed literal names and preserving valid unrelated names
- [DOCS-EX-016] - String validators on example values, including nonempty, length, pattern and enum constraints

<a name="docs-resource-note-rules"></a>

## Notes

- [DOCS-NOTE-002] - Managed resource cross-field conditions, even without a note; match stated requirements to examples
- [DOCS-NOTE-006] - ForceNew guidance must use `~> **Note:**`
- [DOCS-NOTE-007] - Breaking changes, field previews and whole-object warnings

## Arguments Reference

- [DOCS-ARG-001] - Schema parity (no invented or missing fields)
- [DOCS-ARG-002] - Top-level resource and data source argument ordering, including ID components, location and tags
- [DOCS-ARG-012] - List-resource query arguments should be ordered alphabetically
- [DOCS-ARG-003] - Managed resource replacement, including conditional replacement and missing wording
- [DOCS-ARG-010] - Resource and data source ID mapping for argument ordering, including parent IDs and filters
- [DOCS-ARG-008] - Argument descriptions must be concise
- [DOCS-ARG-011] - Argument bullet concision is semantic, not numeric
- [DOCS-ARG-009] - ForceNew sentence placement
- [DOCS-ARG-006] - ForceNew wording on schema-backed reference pages
- [DOCS-ARG-007] - Required arguments must be documented
- [DOCS-ARG-004] - Effective defaults including zero, false and conditional values; removal, reset and retention claims
- [DOCS-ARG-005] - Input constraints, including supported subsets, bounds, exclusions and public units
- [DOCS-SEC-001] - Sensitive inputs or results, write-only inputs, versions, conflicts and update triggers

## Attributes Reference

- [DOCS-ATTR-001] - Attributes ordering
- [DOCS-ATTR-002] - Computed attribute coverage
- [DOCS-ATTR-003] - Attribute descriptions, including defaults, enums, lifecycle and import wording
- [DOCS-ATTR-004] - Do not special-case common fields in Attributes Reference
- [DOCS-ATTR-005] - Nested block attribute ordering (Attributes Reference)

<a name="docs-resource-word-rules"></a>

## Wording

- [DOCS-WORD-003] - Summary wording for managed resources, data sources, list resources, and ephemeral resources
- [DOCS-WORD-004] - `*_enabled` field phrasing
- [DOCS-WORD-001] - ForceNew sentence
- [DOCS-WORD-002] - Argument choices, single allowed values and numeric ranges
- [DOCS-WORD-006] - Use the canonical resource name in section prose

<a name="docs-timeout-rules"></a>

## Timeouts

- [DOCS-TIMEOUT-001] - Duration readability
- [DOCS-TIMEOUT-002] - Timeouts link format
- [DOCS-TIMEOUT-003] - New vs existing timeouts link enforcement

<a name="docs-depr-rules"></a>

## Deprecations (vNext)

- [DOCS-DEPR-001] - Current reference for renames, future-only fields, defaults and behavior
- [DOCS-DEPR-002] - Compatibility-only fields versus deprecation of a whole resource or data source
- [DOCS-DEPR-003] - Evaluate public transitions for migration obligations even without guide changes or a feature flag
- [DOCS-DEPR-004] - Required or existing migration: target major, authoritative guide, section and user action

<!-- Contract Rule References -->

[DOCS-ARG-001]: ../rules/documentation/DOCS-ARG-001.md#docs-arg-001
[DOCS-ARG-002]: ../rules/documentation/DOCS-ARG-002.md#docs-arg-002
[DOCS-ARG-003]: ../rules/documentation/DOCS-ARG-003.md#docs-arg-003
[DOCS-ARG-004]: ../rules/documentation/DOCS-ARG-004.md#docs-arg-004
[DOCS-ARG-005]: ../rules/documentation/DOCS-ARG-005.md#docs-arg-005
[DOCS-ARG-006]: ../rules/documentation/DOCS-ARG-006.md#docs-arg-006
[DOCS-ARG-007]: ../rules/documentation/DOCS-ARG-007.md#docs-arg-007
[DOCS-ARG-008]: ../rules/documentation/DOCS-ARG-008.md#docs-arg-008
[DOCS-ARG-009]: ../rules/documentation/DOCS-ARG-009.md#docs-arg-009
[DOCS-ARG-010]: ../rules/documentation/DOCS-ARG-010.md#docs-arg-010
[DOCS-ARG-011]: ../rules/documentation/DOCS-ARG-011.md#docs-arg-011
[DOCS-ARG-012]: ../rules/documentation/DOCS-ARG-012.md#docs-arg-012
[DOCS-ATTR-001]: ../rules/documentation/DOCS-ATTR.md#docs-attr-001
[DOCS-ATTR-002]: ../rules/documentation/DOCS-ATTR.md#docs-attr-002
[DOCS-ATTR-003]: ../rules/documentation/DOCS-ATTR.md#docs-attr-003
[DOCS-ATTR-004]: ../rules/documentation/DOCS-ATTR.md#docs-attr-004
[DOCS-ATTR-005]: ../rules/documentation/DOCS-ATTR.md#docs-attr-005
[DOCS-DEPR-001]: ../rules/documentation/DOCS-DEPR.md#docs-depr-001
[DOCS-DEPR-002]: ../rules/documentation/DOCS-DEPR.md#docs-depr-002
[DOCS-DEPR-003]: ../rules/documentation/DOCS-DEPR.md#docs-depr-003
[DOCS-DEPR-004]: ../rules/documentation/DOCS-DEPR.md#docs-depr-004
[DOCS-EVID-001]: ../rules/documentation/DOCS-EVID-001.md#docs-evid-001
[DOCS-EVID-002]: ../rules/documentation/DOCS-EVID-002.md#docs-evid-002
[DOCS-EX-000]: ../rules/documentation/DOCS-EX-000.md#docs-ex-000
[DOCS-EX-003]: ../rules/documentation/DOCS-EX-003.md#docs-ex-003
[DOCS-EX-006]: ../rules/documentation/DOCS-EX-006.md#docs-ex-006
[DOCS-EX-007]: ../rules/documentation/DOCS-EX-007.md#docs-ex-007
[DOCS-EX-008]: ../rules/documentation/DOCS-EX-008.md#docs-ex-008
[DOCS-EX-010]: ../rules/documentation/DOCS-EX-010.md#docs-ex-010
[DOCS-EX-011]: ../rules/documentation/DOCS-EX-011.md#docs-ex-011
[DOCS-EX-013]: ../rules/documentation/DOCS-EX-013.md#docs-ex-013
[DOCS-EX-014]: ../rules/documentation/DOCS-EX-014.md#docs-ex-014
[DOCS-EX-015]: ../rules/documentation/DOCS-EX-015.md#docs-ex-015
[DOCS-EX-016]: ../rules/documentation/DOCS-EX-016.md#docs-ex-016
[DOCS-EX-019]: ../rules/documentation/DOCS-EX-019.md#docs-ex-019
[DOCS-EX-020]: ../rules/documentation/DOCS-EX-020.md#docs-ex-020
[DOCS-EX-021]: ../rules/documentation/DOCS-EX-021.md#docs-ex-021
[DOCS-EX-022]: ../rules/documentation/DOCS-EX-022.md#docs-ex-022
[DOCS-EX-023]: ../rules/documentation/DOCS-EX-023.md#docs-ex-023
[DOCS-EX-024]: ../rules/documentation/DOCS-EX-024.md#docs-ex-024
[DOCS-FM-002]: ../rules/documentation/DOCS-FM-002.md#docs-fm-002
[DOCS-FM-003]: ../rules/documentation/DOCS-FM-003.md#docs-fm-003
[DOCS-FM-004]: ../rules/documentation/DOCS-FM-004.md#docs-fm-004
[DOCS-FM-005]: ../rules/documentation/DOCS-FM-005.md#docs-fm-005
[DOCS-FM-008]: ../rules/documentation/DOCS-FM-008.md#docs-fm-008
[DOCS-FM-009]: ../rules/documentation/DOCS-FM-009.md#docs-fm-009
[DOCS-FMT-001]: ../rules/documentation/DOCS-FMT-001.md#docs-fmt-001
[DOCS-FUNC-001]: ../rules/documentation/DOCS-FUNC.md#docs-func-001
[DOCS-IMP-001]: ../rules/documentation/DOCS-IMP.md#docs-imp-001
[DOCS-IMP-002]: ../rules/documentation/DOCS-IMP.md#docs-imp-002
[DOCS-IMP-003]: ../rules/documentation/DOCS-IMP.md#docs-imp-003
[DOCS-NOTE-002]: ../rules/documentation/DOCS-NOTE-002.md#docs-note-002
[DOCS-NOTE-006]: ../rules/documentation/DOCS-NOTE-006.md#docs-note-006
[DOCS-NOTE-007]: ../rules/documentation/DOCS-NOTE-007.md#docs-note-007
[DOCS-OBS-001]: ../rules/documentation/DOCS-OBS-001.md#docs-obs-001
[DOCS-SEC-001]: ../rules/documentation/DOCS-SEC-001.md#docs-sec-001
[DOCS-SHAPE-001]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-001
[DOCS-SHAPE-002]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-002
[DOCS-SHAPE-003]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-003
[DOCS-SHAPE-004]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-004
[DOCS-SHAPE-005]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-005
[DOCS-SHAPE-006]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-006
[DOCS-SHAPE-007]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-007
[DOCS-SHAPE-008]: ../rules/documentation/DOCS-SHAPE.md#docs-shape-008
[DOCS-STRUCT-001]: ../rules/documentation/DOCS-STRUCT.md#docs-struct-001
[DOCS-STRUCT-002]: ../rules/documentation/DOCS-STRUCT.md#docs-struct-002
[DOCS-STRUCT-003]: ../rules/documentation/DOCS-STRUCT.md#docs-struct-003
[DOCS-STRUCT-004]: ../rules/documentation/DOCS-STRUCT.md#docs-struct-004
[DOCS-STRUCT-005]: ../rules/documentation/DOCS-STRUCT.md#docs-struct-005
[DOCS-STRUCT-006]: ../rules/documentation/DOCS-STRUCT.md#docs-struct-006
[DOCS-STRUCT-007]: ../rules/documentation/DOCS-STRUCT.md#docs-struct-007
[DOCS-TIMEOUT-001]: ../rules/documentation/DOCS-TIMEOUT.md#docs-timeout-001
[DOCS-TIMEOUT-002]: ../rules/documentation/DOCS-TIMEOUT.md#docs-timeout-002
[DOCS-TIMEOUT-003]: ../rules/documentation/DOCS-TIMEOUT.md#docs-timeout-003
[DOCS-WORD-001]: ../rules/documentation/DOCS-WORD-001.md#docs-word-001
[DOCS-WORD-002]: ../rules/documentation/DOCS-WORD-002.md#docs-word-002
[DOCS-WORD-003]: ../rules/documentation/DOCS-WORD-003.md#docs-word-003
[DOCS-WORD-004]: ../rules/documentation/DOCS-WORD-004.md#docs-word-004
[DOCS-WORD-006]: ../rules/documentation/DOCS-WORD-006.md#docs-word-006
[REVIEW-SCOPE-004A]: ./code-review-compliance-contract.instructions.md#review-scope-004a
[REVIEW-SCOPE-004B]: ./code-review-compliance-contract.instructions.md#review-scope-004b

<!-- DOCS-CONTRACT-EOF -->
