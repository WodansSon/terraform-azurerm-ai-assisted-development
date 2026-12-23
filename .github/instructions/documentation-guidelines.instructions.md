---
applyTo: "website/docs/**/*.html.markdown,internal/provider/function/*/documentation/examples/*.tf"
description: Guidance for AzureRM resource, data source, list resource, ephemeral resource, and provider-defined function documentation.
---

# Documentation Guidelines


This document outlines the standards and guidelines for writing documentation for Terraform resources, data sources, list resources, ephemeral resources, and provider-defined functions in the AzureRM provider.






<a id="canonical-sources"></a>

## Canonical sources (must follow)

This guide is a companion to the [documentation contract](./documentation-compliance-contract.instructions.md).

When selected, read this guide to EOF and verify `DOCUMENTATION-GUIDELINES-EOF` as the final marker. Stop if either check fails.

Rules:
- Use `contributing/topics/reference-documentation-standards.md` in the target checkout for resource and data source pages, not function pages.
- Use this instruction file for authoring guidance, worked examples, and AzureRM-specific heuristics.
- Do not treat this file as a second compliance source.
- If this instruction file conflicts with the docs compliance contract, follow the contract and update this file to re-align.

Practical split:
- Contract: defines what is compliant.
- This file: explains how to produce compliant docs efficiently.
- Skills: define workflow and output behavior while consuming the contract.

## Optional AI docs review (recommended)

<a id="optional-ai-docs-review"></a>

To audit the active docs page for standards and schema parity, run <a href="../skills/aztf-code-review-docs/SKILL.md"><code>/aztf-code-review-docs</code></a>.

This audit is optional and user-invoked (no CI enforcement).

Workflow note:

- the `aztf-docs-writer` skill owns the normal docs-writing workflow
- the `aztf-code-review-docs` entry-point skill handles explicitly requested formal audits

## AI docs checks (migrated from aztf-docs-writer skill)

<a id="ai-docs-checks"></a>

When using AI assistance to write or review docs, treat canonical sources + precedence as defined by `.github/instructions/documentation-compliance-contract.instructions.md`.

Use the contract for exact compliance requirements:
- `DOCS-FM-*`: frontmatter
- `DOCS-STRUCT-*`: required sections, section order, title shape, timeouts presence
- `DOCS-FMT-*`: canonical intro lines, backticks, formatting conventions
- `DOCS-EX-*`: examples, fences, self-containedness, secrets, `depends_on`, determinism
- `DOCS-IMP-*`: import wording and importer-derived example shapes
- `DOCS-SHAPE-*`: block vs inline vs map parity, block placement, nested ordering
- `DOCS-ARG-*` and `DOCS-ATTR-*`: coverage and ordering
- `DOCS-NOTE-*`: note markers, placement, de-duplication
- `DOCS-WORD-*`, `DOCS-TIMEOUT-*`, `DOCS-LINK-*`, `DOCS-SEC-*`, and `DOCS-EVID-*`: wording, timeouts, link hygiene, secrets, and evidence guardrails

Use this file for companion guidance:
- how to gather schema evidence
- how to choose or structure examples
- AzureRM-specific documentation heuristics
- illustrative templates and snippets

Use the `aztf-docs-writer` skill for workflow behavior such as preflight, note-categorization discipline, and post-edit validation.

Practical authoring reminders:
- Preserve the resource vs data source vs list-resource vs ephemeral-resource vs function distinction in tone and examples.
- Repeat the short summary sentence immediately below the top-level heading; for the exact requirement, see `DOCS-STRUCT-005` and `DOCS-WORD-003` in the contract.
- In resource docs, keep argument descriptions short, then move caveats or conditions into notes.
- In data source docs, keep field descriptions short and limited to explaining what the field is; do not use field-level note blocks.
- In list-resource docs, keep query-argument descriptions short and limited to explaining what the field is; do not use field-level note blocks.
- In ephemeral-resource docs, keep query arguments and exported attributes short and field-definitional; use only the top-level Terraform-version support note, not field-level note blocks.
- In function docs, keep `Arguments` parameter-focused. See [Function Documentation Guidance][docs-functions] for the introduction and result.
- Prefer shared example dependencies in the primary `## Example Usage` block.
- For list-resource pages, prefer query examples that use Terraform `list` blocks and show the supported query scopes instead of resource or data examples.
- For ephemeral-resource pages, prefer primary examples that use Terraform `ephemeral` blocks and source any needed IDs from nearby resource/data examples.
- For function pages, prefer examples that call `provider::azurerm::<name>(...)` directly and add provider/output/import scaffolding only when needed to make the example runnable.
- When a rule needs exact wording or ordering, look up the contract instead of relying on memory.

## List Resource Documentation Guidance

List-resource documentation is written manually under `website/docs/list-resources/`.

Companion guidance:
- Use the title shape `# List resource: azurerm_<name>`.
- Use a short summary sentence that starts with `Lists ... resources.`.
- Use `## Example Usage` followed by `## Argument Reference` for the default structure.
- Use the intro line `This list resource supports the following arguments:`.
- Model primary examples with Terraform `list "azurerm_<name>" "example"` blocks.
- Query arguments such as `resource_group_name` and `subscription_id` should be concise and field-definitional, similar to data source query inputs.
- Do not add an `Import` section for list-resource docs.
- List-resource docs are manual and should not rely on the standard website scaffold flow.

## Ephemeral Resource Documentation Guidance

Ephemeral-resource documentation is written manually under `website/docs/ephemeral-resources/`.

Companion guidance:
- Use the title shape `# Ephemeral: azurerm_<name>`.
- Add the exact Terraform-version support note for Ephemeral Resources immediately below the title.
- Use a short summary sentence that starts with `Use this to access information about an existing ...`.
- Use `## Example Usage`, `## Argument Reference`, and `## Attributes Reference` as the default structure.
- Model primary examples with Terraform `ephemeral "azurerm_<name>" "example"` blocks.
- Use the intro line `The following attributes are exported:` for the attributes section.
- Do not add an `Import` section for ephemeral-resource docs.
- Ephemeral-resource docs are manual and should not rely on the standard website scaffold flow.

<a name="docs-functions"></a>

## Function Documentation Guidance

Under `DOCS-EVID-003`, follow `Functions()` through its factory to `Metadata`. Suppose the [label function][impl-functions] is registered as `example_resource_label`. Even if an older Go file is named `labels.go`, the public name identifies the page and any existing example directory.

**String result.** Write `website/docs/functions/example_resource_label.html.markdown` directly, using the descriptions in `Definition` and the behavior of `Run`. This is the current page format even when there is no separate Terraform example file:

````markdown
---
layout: "azurerm"
page_title: "Function: example_resource_label"
subcategory: ""
description: |-
  Joins a resource kind and name with a colon.
---

# Function: example_resource_label

Joins a resource kind and name with a colon.

## Example Usage

```terraform
output "label" {
  value = provider::azurerm::example_resource_label("item", "blue")
}
```

## Signature

```text
example_resource_label(kind string, name string) string
```

## Arguments

1. `kind` (String) Resource kind.
2. `name` (String) Resource name.
````

The result is `item:blue`. Reversing two strings still gives a valid call but changes the result. A behavioral caveat in `MarkdownDescription` follows the summary, not the parameter list. The YAML can retain the caveat without bold text (`DOCS-FM-004`, `DOCS-STRUCT-008`).

If `internal/provider/function/example_resource_label/documentation/examples/function_01_output.tf` exists, check its call and result too (`DOCS-EX-025`). A call with `"item", "green"` returning `item:green` is valid alongside the page above. A comment claiming `item:blue` for that call needs correcting in the `.tf` file, not a change to the page.

**Object result.** Suppose a different function returns `name` as a string and `labels` as a map of strings. Its reference ends as follows (`DOCS-ARG-013`):

````markdown
## Signature

```text
example_parse_label(value string) object
```

## Arguments

1. `value` (String) Label to parse.

## Return Type

The function returns an object with the following attributes:

- `labels` (Map of Strings)
- `name` (String)
````

An output can read `local.parsed.name` from this object. The same expression would be incorrect for the string result above. For a separate import scenario, a leading `#> ## Example - Import` in `function_02_import.tf` becomes a heading before its Terraform block, not a resource `Import` section.

For a checkout predating the format change, use the legacy title, runtime note, and fences under `DOCS-FM-010`, `DOCS-STRUCT-008`, and `DOCS-EX-001`. Both formats are edited manually.

### Mandatory HashiCorp docs style enforcement

<a id="ai-docs-style-enforcement"></a>

When you touch or update any existing documentation page, proactively enforce the upstream contributor style rules even if the user did not explicitly ask for style fixes.

For exact compliance behavior, use the contract as the source of truth:
- `DOCS-FMT-*` for canonical lines and formatting
- `DOCS-WORD-*` for wording conventions
- `DOCS-ATTR-*` and `DOCS-TIMEOUT-*` for attribute ordering and timeout presentation

At minimum, enforce these high-signal items:

- Oxford comma in prose and enum lists (`DOCS-WORD-005`)
  - Incorrect: Possible values are `Default`, `InitiatorOnly` and `ResponderOnly`.
  - Correct: Possible values are `Default`, `InitiatorOnly`, and `ResponderOnly`.
  - Three alternatives: Choose a daily, weekly, or monthly schedule.
  - Two alternatives: Choose a daily or weekly schedule.
- Enum wording (provider standard)
  - Prefer: `Possible values are ...`
  - Rewrite: `Valid values are ...`, `Valid options are ...`, and `Possible values include ...`.
- ForceNew subset switching
  - Avoid "and vice versa"; use the explicit two-group wording (see `ForceNew subset-switch wording`).
- Apply style rules to the entire bullet
  - If you edit an Arguments Reference bullet, enforce enum wording and Oxford commas consistently throughout that bullet.
- Keep core semantics in the bullet when they read cleanly
  - Prefer keeping the field definition, `Possible values are ...`, and `Defaults to ...` in the argument bullet.
  - In resource docs, use notes for conditional requirements, conflicts, setup caveats, and overflow detail rather than moving basic field semantics into notes by default.
  - In data source docs, keep the bullet concise and field-definitional rather than adding field-level notes.
- Consistent value quoting
  - Enum values must be wrapped in backticks.
- Top-level Attributes Reference ordering
  - `id` first, remaining attributes alphabetical.
  - Do not bury `id` in the middle of the list.
- Timeouts duration readability
  - See [Timeout default readability][docs-timeouts] for examples at the hour boundary.
- Timeouts link hygiene
  - Prefer the developer.hashicorp.com timeouts link when adding/standardizing the section.
  - If an existing page already uses the legacy terraform.io link and you are not touching the timeouts content, keep it unchanged for consistency.

### Timeouts and import

For timeout coverage, see `DOCS-STRUCT-003`; for formatting, imports, and evidence, see `DOCS-TIMEOUT-*`, `DOCS-IMP-*`, and `DOCS-EVID-001` in the contract.

Companion guidance:
- Use the current timeouts link for new or standardized sections.
- When verifying imports, derive the shape from implementation evidence rather than example drift.

### ForceNew subset-switch wording (high-signal)

<a id="ai-docs-forcenew-subset"></a>

For conditional replacement (`DOCS-ARG-003`), follow the actual plan check. If switching groups in either direction forces replacement but changing within a group does not, an adjacent note could read:

~> **Note:** Changing `mode` between the two groups (`A` and `B`; `C` and `D`) forces a new resource to be created.

For a one-way condition, name only the proven direction, such as changing from `A` to `C`.

### Boolean `*_enabled` fields (canonical phrasing)

<a id="ai-docs-enabled-fields"></a>

For boolean fields ending in `_enabled`, use the contract for exact compliance and this file for phrasing guidance:
- In resource docs, prefer: Whether `{{THING}}` is enabled.
- For the default sentence, see `DOCS-ARG-004`.
- In data source docs, prefer: Whether `{{THING}}` is enabled.

Derive `<thing>` from the field name:
- Remove the trailing `_enabled`.
- Replace underscores with spaces.
- Wrap the result in backticks.

### Block placement and ordering (mandatory)

<a id="ai-docs-block-placement"></a>

Do not place all block subsections in one location.

For exact placement, article, separator, and ordering rules, see `DOCS-SHAPE-*` in the contract.

Rules:
- Block arguments belong under `## Arguments Reference`:
  - Example bullet:
    ```markdown
    * `identity` - (Optional) An `identity` block as defined below.
    ```
  - Example subsection heading:
    An `identity` block supports the following:
- Block attributes belong under `## Attributes Reference`:
  - Example bullet:
    ```markdown
    * `identity` - An `identity` block as defined below.
    ```
  - Example subsection heading:
    An `identity` block exports the following:
- Indefinite article rule:
  - Use `An` when the block name starts with `a`, `e`, `i`, `o`, or `u` (after stripping backticks); otherwise use `A`.
- For nested fields, see [Field Ordering Standards][docs-field-order] for examples under `DOCS-SHAPE-006` and `DOCS-ATTR-005`.

### Attributes Reference wording restrictions

In `## Attributes Reference`, do not use argument-only phrases such as:
- `Defaults to ...`
- `Possible values are ...`

In `## Attributes Reference`, do not use lifecycle, mutation, or import wording such as:
- `Creates ...`
- `Updates ...`
- `Deletes ...`
- `Changing this forces a new resource to be created.`
- `Import ...`

Attributes should be concise and describe what is exported.

### Frontmatter and document shape

For exact frontmatter, section, and title rules, see `DOCS-FM-*` and `DOCS-STRUCT-*` in the contract.

This file's templates below are illustrative. When a template and the contract differ, update the template and follow the contract.

### TODO placeholder resolution ladder (when scaffolding)

When you encounter scaffolded `TODO` text, resolve it using verifiable sources in this order:
1) Terraform schema + provider implementation (preferred)
2) Existing provider docs for tone/phrasing
3) Official Azure docs for semantics only (write provider-style wording)
4) If still ambiguous: document only what you can verify

Do not leave `TODO` placeholders in the final documentation (do not leave `TODO` placeholders in the final doc output).

### Post-edit validation checklist (high-signal)

After editing a docs page, re-check:
- Top-level resource and data source argument order matches the ID used by the implementation (see [Field Ordering Standards][docs-field-order]).
- Top-level attribute ordering (`id` first when present, then alphabetical)
- Notes use correct markers (`->`/`~>`/`!>`) and placement
- Examples match the [page type][docs-examples], use the [appropriate fences][docs-format], and contain no hard-coded secrets
- Import example ID shape matches importer/parser evidence

The docs contract defines the pass/fail criteria; run `/aztf-code-review-docs` to apply them.

### Secrets in examples (mandatory)

<a id="ai-docs-secrets"></a>

Examples must not contain hard-coded secrets (passwords, tokens, shared keys, client secrets, private keys, SAS tokens, etc.).

If you see a hard-coded secret in an example:
- Replace it with a Terraform `var.<name>` reference (for example `var.client_secret`). The `<name>` must be context-aware and match the setting being configured.
- In a self-contained resource example, declare the input on the page without a secret default (`DOCS-EX-003`).

For example, these excerpts use a hypothetical resource with two mutually exclusive credential sources. The write-only input and its positive integer trigger require each other. Updating the trigger sends the new value (`DOCS-SEC-001`).

```hcl
variable "client_secret" {
  type      = string
  sensitive = true
  ephemeral = true
}

resource "azurerm_example_service" "example" {
  client_secret_wo         = var.client_secret
  client_secret_wo_version = 1
}
```

```markdown
* `client_secret` - (Optional) The client secret.

* `client_secret_wo` - (Optional, Write-Only) The client secret.

~> **Note:** `client_secret_wo` requires Terraform 1.11 or later and conflicts with `client_secret`. Specify `client_secret_wo` and `client_secret_wo_version` together.

* `client_secret_wo_version` - (Optional) An integer of at least `1`. Increment this value to update `client_secret_wo`.
```

The version is an ordinary argument. An ordinary sensitive input can persist in state; an ephemeral variable is not a substitute for a write-only destination.

### Schema + docs audit (recommended)

<a id="ai-docs-audit"></a>

After writing or updating a page, run a standards + schema parity pass.

- For a deterministic audit procedure + output format, use `.github/skills/aztf-code-review-docs/SKILL.md`.
- If you cannot locate the schema under `internal/**` in the target repo, state that explicitly and perform a docs-standards-only review.

The `aztf-docs-writer` skill owns the normal post-edit workflow; this section is the pointer to the dedicated auditor, not a second workflow authority.

### Quick audit checklist (high-signal)

<a id="ai-docs-quick-audit"></a>

Use the contract rule families as the audit checklist instead of relying on this section as a second rule source:
- `DOCS-FM-*` and `DOCS-STRUCT-*`
- `DOCS-ARG-*`, `DOCS-ATTR-*`, and `DOCS-SHAPE-*`
- `DOCS-EX-*`, `DOCS-IMP-*`, and `DOCS-TIMEOUT-*`
- `DOCS-WORD-*`, `DOCS-LINK-*`, `DOCS-DEPR-*`, and `DOCS-EVID-*`

Companion reminders:
- Preserve product casing in short descriptions.
- Do not invent undocumented fields or example values.
- Prefer locale-neutral Learn links when adding external references.

### Mandatory post-edit validation (no exceptions)

<a id="ai-docs-post-edit"></a>

The `aztf-docs-writer` skill owns the mandatory post-edit workflow for ordinary docs-writing tasks.

Use this section as a companion reminder for the high-signal re-check areas:

- ordering rules for arguments, attributes, and nested blocks
- note markers and placement
- examples, including fences, secrets, self-contained references, and implementation-backed values
- import ID shape from implementation evidence when applicable

When a deterministic audit is explicitly needed, use `.github/skills/aztf-code-review-docs/SKILL.md`.

The contract remains the source of truth for what constitutes an Issue.

For fences outside `Example*` sections, use `DOCS-FMT-003` and the applicable section rule, not `DOCS-EX-001` or `DOCS-EX-002`.

### Patch failure rule

<a id="ai-docs-patch-failure"></a>

If an edit fails to apply, re-open the target section and retry. Do not proceed without validating the change.

### Where to get field descriptions (when not obvious)

When the wording is not already obvious from the page:
1) Prefer the Terraform schema + provider implementation (preferred)
2) Existing provider docs for tone/phrasing
3) Azure docs for semantics only (write provider-style wording)
4) If still ambiguous: document only what you can verify

<a name="docs-behavior"></a>

### Tracing public behavior

Start with the registered object and schema path (`DOCS-EVID-002`). Follow the value from configuration to the request, or from the response to the final state write, as needed for the claim. A tagged model and a direct state write can produce the same public shape. Neither a Go slice nor an SDK pointer tells readers how to configure a block.

- **Keys** (`DOCS-ARG-001`): If the schema retains `vm_count` and adds `virtual_machine_limit`, use those exact keys. Write "virtual machine" in prose without inventing `virtual_machine_count`. For an actual rename, see [Deprecation and Breaking Change Documentation][docs-migrations].
- **Units** (`DOCS-ARG-005`): Suppose `interval_in_minutes` accepts `1`, `5`, and `10` and the request converts minutes to seconds. Write "The interval in minutes. Possible values are `1`, `5`, and `10`." Neither `60` to `600` seconds nor a continuous range from `1` to `10` describes the input.
- **Defaults** (`DOCS-ARG-004`): If an optional, computed `mode` inherits a regional setting on creation, do not write "Defaults to `Automatic`" based on one Read. If removing `mode` alone preserves prior state without an update, do not promise a reset. For a collection, check separately whether `[]` clears it.
- **Block presence** (`DOCS-NOTE-002`): Suppose an optional `settings` block requires at least one of `logging_enabled` and `priority`. Omission is valid, `settings {}` is not, and either `logging_enabled = false` or `priority = 0` satisfies that presence check if accepted by the respective validator. A nested default alone does not create `settings`.

### Output expectation

<a id="ai-docs-output-expectation"></a>

- Preferred: apply the change directly to the target file (or provide a precise diff/patch).
- If the user explicitly requests the full page content, output it only when it is reasonably sized.
- For very large pages, patch the file and summarize the updated sections instead of pasting the full page.

### Common doc rules (quick checklist)

<a id="ai-docs-common-checklist"></a>

- Use Terraform names exactly (`azurerm_*`).
- Use the ordering rule for the page and section; [Field Ordering Standards][docs-field-order] illustrates the top-level resource and data source case.
- Check top-level attributes and each block separately (`DOCS-ATTR-001`, `DOCS-ATTR-005`).
- Do not invent fields that are not in the schema.
- Keep examples realistic and minimal; include only required fields unless an optional field is required to demonstrate behavior.

## **CRITICAL: PRE-IMPLEMENTATION REQUIREMENTS**

The `aztf-docs-writer` skill owns the pre-edit documentation workflow.

Before documentation changes:

- read the note-formatting guidance at [Provider Documentation Standards (Note Formatting)][docs-notes]
- categorize note content as informational, warning, or caution before adding or changing note blocks
- use the skill and the docs contract as the workflow authority; use this file as the note-formatting and heuristics reference

High-signal mistakes to avoid:

- using informational notes (`->`) for ForceNew or conditional-requirement warnings
- using warning notes (`~>`) for simple tips or external links
- using caution notes (`!>`) for reversible configuration changes

---

## Key Differences: Resources vs Data Sources

**Language Patterns:**
- **Resources**: Use action verbs - `Manages`, `Creates`, `Configures`
- **Data Sources**: Use retrieval verbs - `Gets information about`, `Use this data source to access information about`

**Argument Types:**
- **Resources**: Arguments are for configuration (Required/Optional)
- **Data Sources**: Arguments are for identification/filtering (Required for lookup)

**Attributes Reference:**
- **Resources**: Exports computed values after creation/update
- **Data Sources**: Exports all available information from existing resources

**Timeout Blocks:**
- Check the timeouts exposed by the resource or data source. If none are configurable, omit `## Timeouts`.

**Import Documentation:**
- **Resources**: Include import section with example
- **Data Sources**: Omit import section (data sources don't support import)

---

## Documentation Structure

For the reference pages covered by this guide, choose the directory by page type, not by service. The paths below are relative to `website/docs/` (see `DOCS-STRUCT-006` in the [docs contract](./documentation-compliance-contract.instructions.md)).

| Page type | Path |
| --- | --- |
| Resource | `r/{{TYPE_SUFFIX}}.html.markdown` |
| Data source | `d/{{TYPE_SUFFIX}}.html.markdown` |
| List resource | `list-resources/{{TYPE_SUFFIX}}.html.markdown` |
| Ephemeral resource | `ephemeral-resources/{{TYPE_SUFFIX}}.html.markdown` |
| Provider-defined function | `functions/{{FUNCTION_NAME}}.html.markdown` |

For `azurerm_service_resource`, the type suffix is `service_resource`. For `provider::azurerm::example_function(...)`, the function name is `example_function`. Provider guides and tutorials live separately under `website/docs/guides/`.

---

## Resource Documentation Template

<a name="docs-resource-template"></a>

### Standard Resource Documentation Structure

This template illustrates a resource with configurable create, read, update, and delete timeouts. Use the actual resource's operations and defaults.

````markdown
---
subcategory: "Service Name"
layout: "azurerm"
page_title: "Azure Resource Manager: azurerm_service_resource"
description: |-
  Manages a Service Resource.
---

# azurerm_service_resource

Manages a Service Resource.

## Example Usage

```hcl
resource "azurerm_resource_group" "example" {
  name     = "example-resource-group"
  location = "West Europe"
}

resource "azurerm_service_resource" "example" {
  name                = "example-service-resource"
  resource_group_name = azurerm_resource_group.example.name
  location            = azurerm_resource_group.example.location
}
```

## Arguments Reference

The following arguments are supported:

* `name` - (Required) The name of the Service Resource. Changing this forces a new resource to be created.

* `resource_group_name` - (Required) The name of the Resource Group where the Service Resource should exist. Changing this forces a new resource to be created.

* `location` - (Required) The Azure Region where the Service Resource should exist. Changing this forces a new resource to be created.

* `auto_scaling_enabled` - (Optional) Whether `auto scaling` is enabled. Defaults to `true`.

* `sku_name` - (Optional) The SKU name for this Service Resource. Possible values are `Standard` and `Premium`.

* `tags` - (Optional) A mapping of tags to assign to the resource.

## Attributes Reference

In addition to the Arguments listed above - the following Attributes are exported:

* `id` - The ID of the Service Resource.

* `endpoint` - The endpoint URL of the Service Resource.

## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `create` - (Defaults to 30 minutes) Used when creating the Service Resource.
* `read` - (Defaults to 5 minutes) Used when retrieving the Service Resource.
* `update` - (Defaults to 30 minutes) Used when updating the Service Resource.
* `delete` - (Defaults to 30 minutes) Used when deleting the Service Resource.

## Import

A Service Resource can be imported using the `resource id`, e.g.

```shell
terraform import azurerm_service_resource.example /subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/resourceGroup1/providers/Microsoft.Service/resources/resource1
```
````

### Example Usage Subsections

**Standard Pattern**: Use only "## Example Usage" without subsections for most resources.

**When to Add Subsections**: Only create subsections under "Example Usage" when demonstrating meaningfully different configurations:

**Valid Subsection Scenarios:**
- **Platform variations**: "### Windows Function App" vs "### Linux Function App"
- **Authentication methods**: "### (with Base64 Certificate)" vs "### (with Key Vault Certificate)"
- **Deployment modes**: "### Standard Deployment" vs "### Premium Deployment with Custom Domain"
- **Integration patterns**: "### With Virtual Network" vs "### With Private Endpoint"

**Subsection Naming Convention:**
- Use descriptive names that clearly indicate the variation: "### Windows Function App"
- Include context in parentheses when helpful: "### (with Key Vault Certificate)"
- Avoid generic terms like "Basic", "Simple", or "Advanced"

**What NOT to create subsections for:**
- Minor field variations (add to main example instead)
- Single optional field demonstrations
- Tag variations or simple property changes

---

## Data Source Documentation Template

<a name="docs-lookup-template"></a>

### Standard Data Source Documentation Structure

This template illustrates a data source with a configurable read timeout.

````markdown
---
subcategory: "Service Name"
layout: "azurerm"
page_title: "Azure Resource Manager: Data Source: azurerm_service_resource"
description: |-
  Gets information about an existing Service Resource.
---

# Data Source: azurerm_service_resource

Use this data source to access information about an existing Service Resource.

## Example Usage

```hcl
data "azurerm_service_resource" "example" {
  name                = "example-service-resource"
  resource_group_name = "example-resource-group"
}

output "service_resource_id" {
  value = data.azurerm_service_resource.example.id
}
```

## Arguments Reference

The following arguments are supported:

* `name` - (Required) The name of this Service Resource.

* `resource_group_name` - (Required) The name of the Resource Group where the Service Resource exists.

## Attributes Reference

In addition to the Arguments listed above - the following Attributes are exported:

* `id` - The ID of the Service Resource.

* `location` - The Azure Region where the Service Resource exists.

* `sku_name` - The SKU name of the Service Resource.

* `tags` - A mapping of tags assigned to the resource.

## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `read` - (Defaults to 5 minutes) Used when retrieving the Service Resource.
````

---

## Writing Guidelines

### Language and Tone
- **Resources**: Use present tense action verbs ("manages", "creates", "configures")
- **Data Sources**: Use present tense retrieval verbs ("gets", "retrieves", "accesses")
- Be concise and clear, write for both beginners and experts

<a name="docs-format"></a>

### Formatting Standards
- **Arguments**: Always use backticks around argument names: `argument_name`
- **Values**: Use backticks around specific values: `Standard`, `Premium`
- **Code blocks**: The [resource template][docs-resource-template] wraps Markdown in four backticks so the inner `hcl` configuration and `shell` import command display intact (`DOCS-FMT-004`, `DOCS-IMP-002`). Publish the page without that outer wrapper.
- **Commands versus transcripts** (`DOCS-EX-002`): A copyable `terraform plan` command uses `shell`. A transcript showing the prompt and output uses `shell-session`, as below. Neither replaces the example HCL.

```shell-session
$ terraform version
Terraform v1.11.0
on linux_amd64
```

### Front Matter Requirements

For resources and data sources, copy the opening YAML block from the [resource template][docs-resource-template] or the [data source template][docs-lookup-template]. Keep only that page's summary under `description: |-`; indented `#` labels there are published as text, not treated as comments.

Replace the example `subcategory` with the service's website category. Check the target provider's `website/allowed-subcategories` and, when more than one category applies, match the service's existing docs. See `DOCS-FM-004` and `DOCS-FM-005` in the [docs contract](./documentation-compliance-contract.instructions.md).

### Nested Block Documentation
```markdown
---

A `configuration` block supports the following:

* `required_setting` - (Required) Description of the required setting.

* `optional_setting` - (Optional) Description of the optional setting. Defaults to `default_value`.
```

---

<a name="docs-examples"></a>

## Example Configuration Guidelines

Choose the example by page type (`DOCS-EX-000`). The resource and data source templates illustrate one `hcl` configuration each, without test provider setup. The same Terraform type name can appear on two pages with different purposes.

<a name="docs-resource-example"></a>

### Resource examples

Compare the [resource template][docs-resource-template] with the actual basic configuration, including helpers (`DOCS-EX-003`). Suppose the test creates a group and uses its name and location. The template keeps that dependency but replaces the test's generated name and region with valid literals. It needs neither test tags nor a provider block.

- **Broken adaptation:** Renaming the group declaration from `test` to `example` while leaving `azurerm_resource_group.test.location` in the consumer breaks the reference. The declaration in the test cannot supply it. A Go format string such as `"%s"` is not a region.
- **Working adaptation:** Both references use `azurerm_resource_group.example` as shown in the template. If a helper also supplies a required parent, include the parent and its prerequisites in the copied setup, not just a plausible parent ID (`DOCS-EX-019` through `DOCS-EX-021`).
- **Different scope:** A supporting `data` block used to configure the resource does not turn this into a data source page or require a separate lookup output.

<a name="docs-lookup-example"></a>

### Data source examples

In the [data source template][docs-lookup-template], the object and its group already exist. The test may create both, but the page uses their names and returns the lookup ID (`DOCS-EX-022`). Removing the `output` leaves a valid query but an incomplete example.

**Not a result:** Even with this output, the reader only sees a constant, not what Terraform retrieved:

```hcl
output "service_resource_location" {
  value = "West Europe"
}
```

**A result:** For the same lookup, suppose Read returns a non-sensitive `location`. This is a valid alternative to the template's ID output:

```hcl
output "service_resource_location" {
  value = data.azurerm_service_resource.example.location
}
```

An output referring to `data.azurerm_service_resource.test.location` would miss the declared `example` instance. An output using a local assigned from `data.azurerm_service_resource.example.location` would show the right result. Verify the returned field on the data source, not on its managed counterpart.

### Example naming conventions (provider style)

The [docs contract](./documentation-compliance-contract.instructions.md) owns the prefix (`DOCS-EX-007`), type-derived suffix (`DOCS-EX-015`), and field-validation constraints (`DOCS-EX-016`).

- A resource group created in a resource example and one looked up by name can both be called `example-resource-group`. In the [data source template][docs-lookup-template], the `data` block performs the lookup; the `output` returns its result.
- When validation forbids separators and permits only lowercase letters and digits, a value such as `examplestorageaccount` can satisfy the constraint without a hyphen.

### Example `depends_on` guidance (deterministic)

In the [resource template][docs-resource-template], the name reference already orders creation after the Resource Group and destruction before it. No additional `depends_on` is needed for that relationship.

Suppose a separate grant must exist before the consumer is created, but the consumer reads no grant value. With the grant declared on the page, `depends_on = [azurerm_example_grant.example]` inside the consumer expresses that hidden dependency. Terraform destroys the consumer before the grant. If the declaration is missing, restore it rather than shortening the list. See `DOCS-EX-004`, `DOCS-EX-017`, and `DOCS-EX-018`.

<a name="docs-none"></a>

### The "None" Value Pattern in Documentation

Use the documented surface's actual schema and Read behavior (`DOCS-ARG-005`, `DOCS-EX-010`, and `DOCS-ATTR-003`), not every value in an SDK enum.

- If the argument accepts only `Automatic` and `Manual` and omission sends `None`, write “Possible values are `Automatic` and `Manual`.” Omit the argument in an example of the default behavior.
- If omission inherits a setting but `None` explicitly disables it, document all three supported choices: “Possible values are `Automatic`, `Manual`, and `None`.”
- A computed-only result can return `None`. Describe what it reports without listing enum choices. For a nested output, verify that the example produces the referenced block and supports the chosen access syntax. A disabled flag alone does not establish whether the block exists.

### Example Configuration Strategy

Under `DOCS-EX-006` and `DOCS-EX-014`, adding an optional toggle does not by itself call for another example. If the existing scenario now requires the toggle, update that example. Prefer the provider's `examples/` directory for large or unusual configurations.

---

## Import Documentation

### Resource Import Format

This section is companion guidance only. Use the contract for exact import wording and example determinism.
````markdown
## Import

A Service Resource can be imported using the `resource id`, e.g.

```shell
terraform import azurerm_service_resource.example /subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/resourceGroup1/providers/Microsoft.Service/resources/resource1
```
````

<a name="docs-import"></a>

### Import example correctness (mandatory)

To apply `DOCS-IMP-001` in the [docs contract](./documentation-compliance-contract.instructions.md), trace the **string passed on the command line** in the target checkout:

- **Untyped resource:** Follow the registered `Importer:` helper or state callback to the parser, validator, or ID type it uses. If it validates Resource Identity, follow the branch for a non-empty ID string, not the branch for structured identity fields.
- **Typed resource (`internal/sdk`):** Follow the resource wrapper rather than looking for an `Importer:` field on the resource. The default importer calls `IDValidationFunc()`. When the wrapper selects the `ResourceWithIdentity` importer instead, the CLI parser uses the ID type returned by `Identity()`. On either path, follow `CustomImporter()` if implemented: it can further restrict the input or transform it before Read.
- **Check the example:** Use the effective parser's segments, separators, and canonical casing. Cross-check against Read and the ID formatter used in Create. If import passes the string through unchanged without validating its shape, follow it into Read. If import transforms the string, document the **input**, not the resulting state ID. When the evidence does not establish a format, report what is missing rather than inventing one.

### Data Source Import (Not Applicable)
Data sources do not support import operations, so this section should be omitted from data source documentation.

---

## Timeout Documentation

### Resource Timeout Block

This resource exposes create, read, and delete timeouts but no update timeout. Contrast it with the [full resource template][docs-resource-template].

```markdown
## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `create` - (Defaults to 30 minutes) Used when creating the Resource.
* `read` - (Defaults to 5 minutes) Used when retrieving the Resource.
* `delete` - (Defaults to 30 minutes) Used when deleting the Resource.
```

<a name="docs-timeouts"></a>

### Timeout default readability (mandatory)

Under `DOCS-TIMEOUT-001`, use `(Defaults to 1 hour)`, `(Defaults to 90 minutes)`, and `(Defaults to 2 hours)` for 60, 90, and 120 minutes respectively. Use `90 minutes`, not `1.5 hours` or `1 hour and 30 minutes`.

### Data Source Timeout Block

For a data source that exposes a read timeout:

```markdown
## Timeouts

The `timeouts` block allows you to specify [timeouts](https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts) for certain actions:

* `read` - (Defaults to 5 minutes) Used when retrieving the Resource.
```

---

## Azure-Specific Documentation Patterns

### Resource Location Documentation
```markdown
* `location` - (Required) The Azure Region where the Resource should exist. Changing this forces a new resource to be created.
```

### Data Source Location Documentation
```markdown
* `location` - The Azure Region where the Resource exists.
```

### Resource Group Documentation
```markdown
# For Resources
* `resource_group_name` - (Required) The name of the Resource Group where the Resource should exist. Changing this forces a new resource to be created.

# For Data Sources
* `resource_group_name` - (Required) The name of the Resource Group where the Resource exists.
```

- Treat `Resource Group` as the canonical Azure object name in field prose; do not downcase it to `resource group` when referring to the Azure object.
- See `DOCS-WORD-007` in `.github/instructions/documentation-compliance-contract.instructions.md`.

### Tags Documentation
```markdown
# For Resources
* `tags` - (Optional) A mapping of tags to assign to the resource.

# For Data Sources
* `tags` - A mapping of tags assigned to the resource.
```

### SKU Documentation
```markdown
# For Resources
* `sku_name` - (Required) The SKU name for this Resource. Possible values are `Standard_S1`, `Standard_S2`, and `Premium_P1`.

# For Data Sources
* `sku_name` - The SKU name of the Resource.
```

---

## Attributes Reference Differences

For both resources and data sources, list the top-level `id` first, then all other exported attributes alphabetically, including `location` and `tags` (`DOCS-ATTR-001` and `DOCS-ATTR-004`).

### Resource Attributes
- Focus on what becomes available after creation
- Include computed values and system-generated properties
- Show what can be referenced by other resources

```markdown
## Attributes Reference

In addition to the Arguments listed above - the following Attributes are exported:

* `id` - The ID of the Service Resource.

* `endpoint` - The endpoint URL of the Service Resource.
```

### Data Source Attributes
- Include all available information from the existing resource
- Show comprehensive details that can be used elsewhere
- Focus on what information is retrieved

```markdown
## Attributes Reference

In addition to the Arguments listed above - the following Attributes are exported:

* `id` - The ID of the Service Resource.

* `configuration` - A `configuration` block as defined below.

* `endpoint` - The endpoint URL of the Service Resource.

* `location` - The Azure Region where the Service Resource exists.

* `resource_enabled` - Whether `resource` is enabled.

* `sku_name` - The SKU name of the Service Resource.

* `tags` - A mapping of tags assigned to the resource.

---

A `configuration` block exports the following:

* `endpoint` - The endpoint URL for this configuration.

* `id` - The ID of this configuration.
```

---

## Field Documentation Rules

<a name="docs-field-order"></a>

### Field Ordering Standards

For top-level resource and data source arguments, use `DOCS-ARG-002` for the order and `DOCS-ARG-010` for the evidence in the [docs contract](./documentation-compliance-contract.instructions.md). Trace the ID used by Create or Read back to its schema arguments. A related resource's ID is not necessarily part of this object's ID.

These hypothetical paths omit fixed prefixes. The braces identify the actual input arguments, not the Go parameter names.

| Documented object | ID path | Start of Arguments Reference |
| --- | --- | --- |
| Resource in a Resource Group | `resourceGroups/{resource_group_name}/.../parents/{name}` | `name`, `resource_group_name`, `location` |
| Child with a single parent ID | `{parent_resource_id}/children/{name}` | `name`, `parent_resource_id`, `location` |
| Child with separate parent inputs | `resourceGroups/{resource_group_name}/.../parents/{parent_name}/children/{name}` | `name`, `resource_group_name`, `parent_name`, `location` |
| Data source reading that child by the same inputs, with computed `location` | `resourceGroups/{resource_group_name}/.../parents/{parent_name}/children/{name}` | `name`, `resource_group_name`, `parent_name` |
| Data source reading the parent, with computed `location` | `resourceGroups/{resource_group_name}/.../parents/{name}` | `name`, `resource_group_name` |

The resource rows assume configurable `location`. If a child uses `{parent_resource_id}/bindings/{binding_key}`, followed by optional `location`, required `mode` and `capacity`, and optional `tags` and `zone_enabled`, the complete order is `binding_key`, `parent_resource_id`, `location`, `capacity`, `mode`, `zone_enabled`, `tags`. Do not invent a separate group input. A required `resource_group_name` for an unrelated object would sort after `mode`.

An inline block is not a child resource page. Under `DOCS-SHAPE-006`, a block with required `mode` and `capacity` and optional `zone` and `tags` reads `capacity`, `mode`, `tags`, `zone`. Under `DOCS-ATTR-005`, nested exports read `address`, `id`, `zone`, unlike the top-level `id`, `address`, `zone`. Move notes with their fields and recheck `above` and `below` after sorting block subsections.

### Note Format Standards
- **Use note blocks for conditional behavior**: When field usage depends on other field values, use note format instead of inline descriptions
- **Note syntax**: Use `~> **Note:**` format for important behavioral information
- **Clear conditional logic**: Explain exactly when fields are used vs ignored
- **Separate concerns**: Keep the main field description simple, use notes for complex conditional behavior

In this resource-group-scoped example, the ID is built from `resource_group_name` and a final `name` segment:
```markdown
## Arguments Reference

The following arguments are supported:

* `name` - (Required) The name of the Service Resource. Changing this forces a new resource to be created.

* `resource_group_name` - (Required) The name of the Resource Group where the Service Resource should exist. Changing this forces a new resource to be created.

* `location` - (Required) The Azure Region where the Service Resource should exist. Changing this forces a new resource to be created.

* `auto_scaling_enabled` - (Optional) Whether `auto scaling` is enabled. Defaults to `true`.

* `sku_name` - (Optional) The SKU name for this Service Resource. Possible values are `Standard` and `Premium`.

* `timeout_seconds` - (Optional) The timeout in seconds. Defaults to `300`.

* `tags` - (Optional) A mapping of tags to assign to the resource.
```

### Azure-Specific Documentation Standards
- **Valid values only**: Only document values that are actually supported by the provider implementation and service behavior
- **API validation**: Verify all possible values against Terraform schema evidence first, then Azure SDK constants and service documentation when appropriate
- **Cross-reference validation**: Compare [related variants][docs-variants] against their own schemas.
- **SDK alignment**: Check the [accepted subset][docs-none] rather than publishing an SDK enum verbatim.

<a name="docs-migrations"></a>

### Deprecation and Breaking Change Documentation

Use `DOCS-DEPR-001` and `DOCS-DEPR-002` in the [docs contract](./documentation-compliance-contract.instructions.md) for the current page and `DOCS-DEPR-003` and `DOCS-DEPR-004` for the migration.

For example, suppose an optional boolean is renamed and both spellings work today. A separate `attempts` argument defaults to `3` today and `5` in the next major version. Use the replacement name without publishing the future default on the reference page.

**Current reference page:** Remove the `enable_archiving` bullet, insert `archiving_enabled` before `attempts`, and change `enable_archiving = false` to `archiving_enabled = false` in the example. Update any notes referencing this input. An identically named argument on another object is not part of this rename.

```markdown
* `archiving_enabled` - (Optional) Whether `archiving` is enabled.

* `attempts` - (Optional) The number of attempts. Defaults to `3`.
```

**Version-specific upgrade guide:** For a 6.0 transition, suppose `contributing/topics/guide-breaking-changes.md` points to `website/docs/6.0-upgrade-guide.html.markdown` and the release flag confirms 6.0. For an older 5.0 transition with no explicit path or root-level guide, `DOCS-DEPR-004` instead finds `website/docs/guides/5.0-upgrade-guide.html.markdown`. An entry there cannot satisfy the 6.0 transition.

In the 6.0 guide, insert `azurerm_example_worker` between `azurerm_example_store` and `azurerm_example_zone` under the resource changes section, or extend its existing heading. The two bullets describe separate changes.

```markdown
## Breaking Changes in Resources

### `azurerm_example_worker`

* The deprecated `enable_archiving` property has been removed in favour of `archiving_enabled`. Keep the existing boolean value.
* The `attempts` property now defaults to `5`. Set `attempts` to `3` to retain the previous behavior.
```

If a data source drops a deprecated `legacy_code` output without replacement, its entry goes under `Breaking Changes in Data Sources`, not `Removed Data Sources`. If the entire data source retires instead, keep its current page with a warning such as the following and document the removal under `Removed Data Sources`:

```markdown
~> **Note:** The `azurerm_example_worker` data source is deprecated because the lookup API is retiring. It will be removed in version 6.0 of the AzureRM Provider.
```

For the implementation pattern, see [next-major feature flags][schema-feature-flags].

<a name="docs-variants"></a>

### Cross-Implementation Documentation Consistency

Use `DOCS-ARG-001`, `DOCS-ARG-005` and `DOCS-NOTE-*` in the [docs contract](./documentation-compliance-contract.instructions.md) for each page. Compare terminology for shared behavior, but verify accepted values, defaults and conditions against that variant's implementation.

For example, if only one managed resource supports `Premium`, only its page should list that tier, show it in an example or include a note about a setting required for `Premium`. A sibling's note is not evidence that the condition applies.

---

<a name="docs-notes"></a>

## Provider Documentation Standards (Note Formatting)

### Note Block Standards
All notes should follow the exact same format (`(->|~>|!>) **Note:**`) where level of importance is indicated through the different types of notes as documented below.

Applicability reminder:
- Resource docs may use field-level note blocks when the contract requires or permits them.
- Data source arguments, attributes, and nested fields must stay concise and limited to explaining what the field is; do not add field-level note blocks.
- Example-adjacent notes remain allowed when required by the contract.

For breaking changes, distinguish field previews from whole-object warnings under `DOCS-NOTE-007`. See [Deprecation and Breaking Change Documentation][docs-migrations].

### Informational Note (`-> **Note:**`)
Use informational note blocks when providing additional useful information, recommendations and/or tips to the user.

**Example - Additional information on supported values:**
```markdown
* `type` - (Required) The type. Possible values are `This`, `That`, and `Other`.

-> **Note:** More information on each of the supported types can be found in [type documentation](https://docs.microsoft.com/azure/service-name/)
```

### Warning Note (`~> **Note:**`)
Use warning note blocks when providing information that the user needs to avoid certain errors, however if these errors are encountered they should not break anything or cause irreversible changes.

**Example - Conditional argument requirements:**
```markdown
* `optional_argument_enabled` - (Optional) Whether `optional argument` is enabled. Defaults to `false`.

* `optional_argument` - (Optional) An optional argument.

~> **Note:** The argument `optional_argument` is required when `optional_argument_enabled` is set to `true`.
```

### Caution Note (`!> **Note:**`)
Use caution note blocks when providing critical information on potential irreversible changes, data loss or other things that can negatively affect a user's environment.

**Example - Irreversible changes:**
```markdown
* `irreversible_argument_enabled` - (Optional) Whether `irreversible argument` is enabled. Defaults to `false`.

!> **Note:** The argument `irreversible_argument_enabled` cannot be disabled after being enabled.
```

### Note Formatting Guidelines
- **Consistent format**: Always use the exact syntax patterns shown above
- **Appropriate level**: Choose the right note type based on the severity and impact of the information
- **Clear messaging**: Provide actionable information that helps users avoid problems
- **Avoid overuse**: Use notes for important information, not obvious functionality
- **Reference linking**: Include links to external documentation when helpful
- **Data source guardrail**: Do not add note blocks under data source arguments, attributes, or nested fields; keep the field text short and focused on what the field is

## Related Implementation Guidance (On-Demand)

### **Advanced Patterns**
- **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Schema design and validation (includes deprecation patterns with SixPointOh)

### **Quality & Compliance**
- **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Comment and code quality standards

---

[docs-examples]: #docs-examples
[docs-field-order]: #docs-field-order
[docs-format]: #docs-format
[docs-functions]: #docs-functions
[docs-lookup-template]: #docs-lookup-template
[docs-migrations]: #docs-migrations
[docs-none]: #docs-none
[docs-notes]: #docs-notes
[docs-resource-template]: #docs-resource-template
[docs-timeouts]: #docs-timeouts
[docs-variants]: #docs-variants
[impl-functions]: ./implementation-guide.instructions.md#impl-functions
[schema-feature-flags]: ./schema-patterns.instructions.md#schema-feature-flags

<!-- DOCUMENTATION-GUIDELINES-EOF -->
