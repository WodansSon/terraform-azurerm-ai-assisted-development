---
applyTo: "website/docs/functions/*.html.markdown,internal/provider/function/*/documentation/examples/*.tf"
description: "AzureRM provider-defined function reference pages, calls, results, and standalone Terraform examples."
---

# Function Documentation Compliance Contract

## Consumers

- Consumer: `.github/skills/function-docs-writer/SKILL.md`
  - Role: Function page and standalone example writer
  - Requires EOF Load: yes
- Consumer: `.github/skills/docs-writer/SKILL.md`
  - Role: Verify supporting function calls and results on other pages when present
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

- Apply the [shared documentation contract](./documentation-shared-compliance-contract.instructions.md) for common checks. This contract owns function documentation. The published resource and data source reference standards exclude functions.
- `.github/companions/documentation/functions.md` illustrates these rules on demand under the shared contract. Read each selected companion to EOF and verify its final marker.

Conflict resolution:

- The owning contract takes precedence over companion examples. Apply page requirements only to the function's own Markdown page, not to standalone Terraform or a different page that calls the function.

## Rule IDs

Read each applicable rule file to EOF and verify its final marker under the shared documentation contract. Include required content even when absent.

[DOCS-FUNC-*][docs-func-rules] identifies function-specific checks. Use the shared rule IDs for common requirements, including configuration fences.

## Evidence hierarchy

Apply [DOCS-EVID-001] to each claim. Verify calls and results against the registered implementation under [DOCS-FUNC-001]. Check any schema-backed objects separately under [DOCS-EVID-002].

<a name="docs-func-rules"></a>

## Function documentation

- [DOCS-FUNC-001] - Every function page, example or call: registration, behavior, result and checkout format
- [DOCS-FUNC-002] - Function frontmatter
- [DOCS-FUNC-003] - Function summary, caveats, and runtime support note
- [DOCS-FUNC-004] - Function page examples and standalone Terraform files, including calls, outputs and directives
- [DOCS-FUNC-005] - Function page signature, arguments, return shape and replacement wording
- [DOCS-FUNC-006] - Function page heading and section order

<!-- Contract Rule References -->

[DOCS-EVID-001]: ../rules/documentation/DOCS-EVID-001.md#docs-evid-001
[DOCS-EVID-002]: ../rules/documentation/DOCS-EVID-002.md#docs-evid-002
[DOCS-FUNC-001]: ../rules/documentation/DOCS-FUNC.md#docs-func-001
[DOCS-FUNC-002]: ../rules/documentation/DOCS-FUNC.md#docs-func-002
[DOCS-FUNC-003]: ../rules/documentation/DOCS-FUNC.md#docs-func-003
[DOCS-FUNC-004]: ../rules/documentation/DOCS-FUNC.md#docs-func-004
[DOCS-FUNC-005]: ../rules/documentation/DOCS-FUNC.md#docs-func-005
[DOCS-FUNC-006]: ../rules/documentation/DOCS-FUNC.md#docs-func-006

<!-- Internal Section Anchors -->

[docs-func-rules]: #docs-func-rules

<!-- FUNCTION-DOCUMENTATION-CONTRACT-EOF -->
