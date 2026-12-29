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

`DOCS-FUNC-*` identifies function-specific checks. Use the shared rule IDs for common requirements, including configuration fences.

## Evidence hierarchy

Apply `DOCS-EVID-001` to each claim. Verify calls and results against the registered implementation under `DOCS-FUNC-001`. Check any schema-backed objects separately under `DOCS-EVID-002`.

## Function documentation

<a name="docs-func-001"></a>

### DOCS-FUNC-001: Verify the registered function and its public behavior
- Example: [Functions][docs-functions]
- **Rule**: Follow the provider's `Functions()` factory to the unqualified `Metadata` name. The page must be `website/docs/functions/<name>.html.markdown`. Match `<name>` and any example directory to that public name, not the Go filename or `Definition.Summary`. Check descriptions, parameters, and return type against `Definition`. Trace the call through `Run` to verify its behavior and result.
- **Rule**: Use the current function page format introduced by the [December 11 change][function-docs-transition]. Apply the legacy format only when the target checkout predates that change. Manual editing does not select the legacy format.
- **Writer behavior**: Create or update the page manually to reflect the public function. Check any existing Terraform examples under `DOCS-FUNC-004`. Do not substitute edits to Go descriptions or examples for a needed page update, run a generator, or report pending regeneration.
- **Auditor behavior**: Identify the page or example that contradicts the registered function and specify the correction there. Do not flag a manual page edit or require generation evidence. Apply `DOCS-EVID-001` to unresolved ownership or missing evidence.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [December 11 change][function-docs-transition] replaced the [legacy pages][function-handwritten] with output from a local tooling trial. HashiCorp clarified that contributors still update pages manually while the tooling is under development. The [registry][function-registry] and [function definition][function-scalar] establish the public name and behavior.

<a name="docs-func-002"></a>

### DOCS-FUNC-002: Function frontmatter
- Example: [Functions][docs-functions]
- **Scope**: function docs under `website/docs/functions/**`.
- **Rule**: In the current format, use `page_title: "Function: <name>"` and `subcategory: ""`. Preserve `Definition.Description` in the YAML `description`, including any behavioral caveat. Compare content, not Markdown emphasis or line wrapping.
- **Rule**: Only in the legacy format under `DOCS-FUNC-001`, use `page_title: "Azure Resource Manager: <name>"` and a short, implementation-backed summary. Match the checkout's category convention, accepting an empty string when consistent with its function pages.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Compare the [legacy frontmatter][function-handwritten] with the [current description with a caveat][function-scalar-page] and [description alone][function-object-page].

<a name="docs-func-003"></a>

### DOCS-FUNC-003: Function summary, caveats, and runtime support note
- Example: [Functions][docs-functions]
- **Scope**: function docs under `website/docs/functions/**`.
- **Rule**: Start the description with a short sentence explaining what the function does. Do not use resource or data source wording such as `Manages`, `Creates`, or `Gets information about an existing ...` in the summary or YAML description.
- **Rule**: In the current format, follow `Definition.MarkdownDescription` directly below the heading. Preserve the opening, qualifications, and any behavioral note after the summary. Do not add a runtime-support note. A new or edited page does not establish that the function is new.
- **Rule**: Only in the legacy format under `DOCS-FUNC-001`, require `~> **Note:** Provider-defined functions are supported in Terraform 1.8 and later, and are available from version 4.0 of the provider.` immediately below the title, followed immediately by the summary.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Compare the [former introduction][function-handwritten] with the current [description and caveat][function-scalar-page] and [description alone][function-object-page].

<a name="docs-func-004"></a>

### DOCS-FUNC-004: Function examples must call provider-defined functions
- Example: [Functions][docs-functions]
- **Scope**: function pages and existing examples under `internal/provider/function/<name>/documentation/examples/*.tf`.
- **Rule**: Examples must work for their stated scenario and call `provider::azurerm::<name>(...)` for the documented function. Check inputs in declaration order and verify result comments, outputs, and attribute access against the public result.
- **Rule**: Permit a `provider "azurerm"` block when needed to make the example runnable. A page may show distinct scenarios such as an output and an import.
- **Rule**: Validate the page and any existing `.tf` examples independently. Correct affected examples without requiring a `.tf` counterpart, one-to-one coverage, or identical valid calls. Keep copyright headers out of `.tf` files. A directive such as `#> ## Example - Import` represents a heading outside the fence, not a Terraform comment to copy into it.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The [example header exclusion][function-example-policy] applies to these files. Compare the [import example][function-import-input] with its [page heading][function-scalar-page] and the [provider and outputs][function-object-page].

<a name="docs-func-005"></a>

### DOCS-FUNC-005: Match the function signature, arguments, and result
- Example: [Functions][docs-functions]
- **Scope**: function docs under `website/docs/functions/**`.
- **Rule**: Do not use ForceNew wording anywhere on a function page. A function returns a value. Any replacement behavior belongs to the managed resource that consumes it, not to the function.
- **Rule**: `## Signature` must show the unqualified name, parameter names and types in declaration order, and actual return type in a `text` fence. Under `## Arguments`, list each parameter once in that order as a numbered item with its name, type, and concise description.
- **Rule**: For an object result in the current format, `## Return Type` must list exactly the declared attributes and their types, including collection element types. Do not apply resource attribute ordering. A scalar result needs no separate section. For other shapes verify the result against `Definition` without inventing a section format.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Compare the [string definition][function-scalar] and [string page][function-scalar-page] with the [object definition][function-object] and [object page][function-object-page].

<a name="docs-func-006"></a>

### DOCS-FUNC-006: Function page heading and section order
- Example: [Functions][docs-functions]
- **Scope**: Function reference pages only, not standalone Terraform examples.
- **Rule**: Use `# Function: <name>` with the unqualified public name from `DOCS-FUNC-001`. After the introduction in `DOCS-FUNC-003`, the page must include `## Example Usage`, `## Signature`, and `## Arguments` in that order. Place any additional `## Example ...` sections between `## Example Usage` and `## Signature`.
- **Rule**: Place `## Return Type` after `## Arguments` when required by `DOCS-FUNC-005`. An `## Example - Import` section is valid; a top-level `## Import` reference section is not.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Compare the [legacy page][function-handwritten], the [scalar result with an import example][function-scalar-page], and the [object result with a return section][function-object-page].

<!-- Cross-Document Section Anchors -->

[docs-functions]: ../companions/documentation/functions.md#docs-functions

<!-- External Sources and Examples -->

[function-docs-transition]: https://github.com/hashicorp/terraform-provider-azurerm/commit/832bf7518263a420313c77512ad59d424c297140
[function-example-policy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/.licenserc.yaml#L32
[function-handwritten]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/website/docs/functions/normalise_resource_id.html.markdown
[function-import-input]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/internal/provider/function/normalise_resource_id/documentation/examples/function_02_import.tf
[function-object]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/internal/provider/function/parse_resource_id.go
[function-object-page]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/website/docs/functions/parse_resource_id.html.markdown
[function-registry]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/internal/provider/framework/provider.go
[function-scalar]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/internal/provider/function/normalise_resource_id.go
[function-scalar-page]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/website/docs/functions/normalise_resource_id.html.markdown

<!-- FUNCTION-DOCUMENTATION-CONTRACT-EOF -->
