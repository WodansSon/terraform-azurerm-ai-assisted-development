---
applyTo: "website/docs/**/*.html.markdown,internal/provider/function/*/documentation/examples/*.tf"
description: "Common evidence, prose, Markdown, and Terraform example rules for AzureRM reference documentation."
---

# Shared Documentation Compliance Contract

## Consumers

- Consumer: `.github/skills/docs-writer/SKILL.md`
  - Role: Website writer for non-function pages
  - Requires EOF Load: yes
- Consumer: `.github/skills/function-docs-writer/SKILL.md`
  - Role: Function page and standalone example writer
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-docs/SKILL.md`
  - Role: Standalone reference page auditor
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Local review orchestrator
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Committed review orchestrator
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- This contract owns the common checks. Select additional guidance by the content being written or verified, not just the file extension.
- Select the [resource contract](./documentation-compliance-contract.instructions.md) for managed resource, data source, list, and ephemeral pages, schema-backed objects in examples, and versioned upgrade entries.
- Select the [function contract](./function-documentation-compliance-contract.instructions.md) for provider-defined function pages, standalone examples, and calls or results in other examples.
- Select both families for mixed work. If new evidence changes the scope, complete any additional preflight before continuing. Apply page structure only to the documented object, not supporting blocks or calls.
- Apply contributor guidance only within its published scope. The [reference documentation standards][reference-documentation-standards] cover resources and data sources, not functions.

**Mandatory preflight:** Before auditing, editing, or reporting preflight success, verify that you read every required toolkit file in full in this run, including this contract and each applicable contract. Check each required toolkit Markdown file's expected EOF comment on its last non-empty line. A request for the full file, assumed automatic loading, search hits, or the marker alone do not prove a complete read. After a [truncated read][docs-preflight], retrieve every missing section before continuing. If you cannot verify complete coverage or a required marker, use the calling workflow's exact hard stop, even mid-task.

**Rule selection:** Read every entry in each applicable contract index. Select by the task, page type, expected content and checkout evidence, not just the text present or the changed files. Include missing requirements and prohibitions. Check supporting blocks and calls without applying their page templates. If applicability is uncertain, read the rule to resolve it.

A numbered link points to one rule, even in a grouped file. A family link (`*`) points to index entries for selecting applicable rules. Use the linked paths, not filenames inferred from IDs.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment). Each file belongs to one contract. When several IDs link to the same file, read it once and apply only the relevant rules.

Before auditing or editing, read selected files in small batches. Check that each file returned its entire text, including exceptions and evidence. A filtered selection of headings, bullets or markers is not a full read. Recover missing text or use the owning contract's preflight failure.

Follow related rules only when their conditions apply. Recheck selection as evidence changes and reuse verified reads. Do not scan the entire rule directory or recursively follow every link. For example, check whether timeouts are configurable even if the section is missing; skip duration and link rules when the section is neither present nor required.

**Examples on demand:** Apply every applicable rule and investigate the required evidence, even if no example is opened. If the rule and evidence suffice, proceed directly. Only when clarification is needed, select the worked example linked from the rule. Read each selected companion to EOF and verify its final marker before use. For documentation companions, expect `DOCUMENTATION-` plus the uppercase filename without `.md` plus `-EOF`. Reuse verified reads within the run. Follow only directly relevant links; do not recursively load linked material. Examples never establish checkout behavior.

Shared companions (available, not required reads):

- `.github/companions/documentation/shared/dependencies.md`
- `.github/companions/documentation/shared/evidence-review.md`
- `.github/companions/documentation/shared/notes.md`
- `.github/companions/documentation/shared/prose-format.md`

Conflict resolution:

- Apply each rule only to the artifact and content it covers. A shared rule does not make a reference-page section, note, or example mandatory for every surface. The owning contract takes precedence over companion examples.
- Apply Markdown checks to reference pages, not to standalone Terraform examples. Check the Terraform in either location. Versioned upgrade guide entries follow [DOCS-DEPR-003] and [DOCS-DEPR-004], not reference-page requirements.

## Rule IDs

Shared and page-specific rules use the same `DOCS-<AREA>-<NNN>` identifiers. Each rule has one owner. Writers and reviewers cite that ID regardless of where the example appears.

## Evidence hierarchy

Use the page or example itself for observable defects. For behavioral claims, use the provider implementation in `internal/**`. Vendored SDK definitions support a claim only where the provider uses them for validation or mapping. Existing pages guide phrasing. Azure documentation explains service semantics, not provider requirements.

## Evidence and guardrails

- [DOCS-EVID-001] - Every claim, including version statements, missing evidence and unverified behavior
- [DOCS-PRIORITY-001] - All documentation reviews: assign priority by proven reader impact

<a name="docs-shared-fm-rules"></a>

## Reference page frontmatter

- [DOCS-FM-001] - Every reference page, including absent or incomplete frontmatter
- [DOCS-FM-007] - Frontmatter must appear at the beginning of the file
- [DOCS-FM-006] - `layout` must be `azurerm`

## Markdown formatting

- [DOCS-FMT-002] - Backticks for arguments and values
- [DOCS-FMT-003] - Use the most specific code fence language
- [DOCS-FMT-004] - Outer fences must contain nested code fences safely

<a name="docs-shared-ex-rules"></a>

## Examples

- [DOCS-EX-001] - Terraform configuration fences in examples
- [DOCS-EX-002] - Example Terraform CLI fences must be `shell` or `shell-session`
- [DOCS-EX-004] - Explicit dependencies, including those required by prose but absent from examples
- [DOCS-EX-017] - Dependency ordering, references, hidden dependencies and cycles
- [DOCS-EX-018] - Preserve example-adjacent notes when rewriting examples
- [DOCS-EX-005] - Examples must not hard-code secrets
- [DOCS-EX-009] - Example HCL must be syntactically valid
- [DOCS-EX-012] - Example sections must remain copy/pasteable Terraform

<a name="docs-shared-note-rules"></a>

## Notes

- [DOCS-NOTE-001] - Note markers must match severity
- [DOCS-NOTE-005] - Conditional requirements versus informational validation and fallback behavior
- [DOCS-NOTE-003] - Note formatting
- [DOCS-NOTE-004] - Note correctness
- [DOCS-NOTE-008] - De-duplicate equivalent notes
- [DOCS-NOTE-009] - Data source, list-resource, ephemeral-resource, and function field notes are prohibited

<a name="docs-shared-word-rules"></a>

## Wording

- [DOCS-WORD-005] - Oxford comma for lists
- [DOCS-WORD-007] - Use Azure proper-name capitalization in field prose

## Language

- [DOCS-LANG-001] - Fix obvious typos and grammar

## Links

- [DOCS-LINK-001] - Locale-neutral Microsoft Learn links

<!-- Contract Rule References -->

[DOCS-DEPR-003]: ../rules/documentation/DOCS-DEPR.md#docs-depr-003
[DOCS-DEPR-004]: ../rules/documentation/DOCS-DEPR.md#docs-depr-004
[DOCS-EVID-001]: ../rules/documentation/DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-001]: ../rules/documentation/DOCS-EX-001.md#docs-ex-001
[DOCS-EX-002]: ../rules/documentation/DOCS-EX-002.md#docs-ex-002
[DOCS-EX-004]: ../rules/documentation/DOCS-EX-004.md#docs-ex-004
[DOCS-EX-005]: ../rules/documentation/DOCS-EX-005.md#docs-ex-005
[DOCS-EX-009]: ../rules/documentation/DOCS-EX-009.md#docs-ex-009
[DOCS-EX-012]: ../rules/documentation/DOCS-EX-012.md#docs-ex-012
[DOCS-EX-017]: ../rules/documentation/DOCS-EX-017.md#docs-ex-017
[DOCS-EX-018]: ../rules/documentation/DOCS-EX-018.md#docs-ex-018
[DOCS-FM-001]: ../rules/documentation/DOCS-FM-001.md#docs-fm-001
[DOCS-FM-006]: ../rules/documentation/DOCS-FM-006.md#docs-fm-006
[DOCS-FM-007]: ../rules/documentation/DOCS-FM-007.md#docs-fm-007
[DOCS-FMT-002]: ../rules/documentation/DOCS-FMT-002.md#docs-fmt-002
[DOCS-FMT-003]: ../rules/documentation/DOCS-FMT-003.md#docs-fmt-003
[DOCS-FMT-004]: ../rules/documentation/DOCS-FMT-004.md#docs-fmt-004
[DOCS-LANG-001]: ../rules/documentation/DOCS-LANG-001.md#docs-lang-001
[DOCS-LINK-001]: ../rules/documentation/DOCS-LINK-001.md#docs-link-001
[DOCS-NOTE-001]: ../rules/documentation/DOCS-NOTE-001.md#docs-note-001
[DOCS-NOTE-003]: ../rules/documentation/DOCS-NOTE-003.md#docs-note-003
[DOCS-NOTE-004]: ../rules/documentation/DOCS-NOTE-004.md#docs-note-004
[DOCS-NOTE-005]: ../rules/documentation/DOCS-NOTE-005.md#docs-note-005
[DOCS-NOTE-008]: ../rules/documentation/DOCS-NOTE-008.md#docs-note-008
[DOCS-NOTE-009]: ../rules/documentation/DOCS-NOTE-009.md#docs-note-009
[DOCS-PRIORITY-001]: ../rules/documentation/DOCS-PRIORITY-001.md#docs-priority-001
[DOCS-WORD-005]: ../rules/documentation/DOCS-WORD-005.md#docs-word-005
[DOCS-WORD-007]: ../rules/documentation/DOCS-WORD-007.md#docs-word-007

<!-- Cross-Document Section Anchors -->

[docs-preflight]: ../companions/documentation/shared/evidence-review.md#docs-preflight

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCUMENTATION-SHARED-CONTRACT-EOF -->
