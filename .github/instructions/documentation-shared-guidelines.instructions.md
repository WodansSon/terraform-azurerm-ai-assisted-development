---
applyTo: "website/docs/**/*.html.markdown,internal/provider/function/*/documentation/examples/*.tf"
description: "Worked examples of shared AzureRM reference page and Terraform example checks."
---

# Shared Documentation Guidelines

This guide illustrates the [shared documentation contract](./documentation-shared-compliance-contract.instructions.md). The contract owns the requirements. Read this guide to EOF and verify `DOCUMENTATION-SHARED-GUIDELINES-EOF` as the final marker.

## Evidence and prose

The text itself establishes a missing comma in a three-item list (`DOCS-EVID-001`, `DOCS-WORD-005`). It does not establish that all three values are supported. Check that claim against the implementation before changing the list.

```markdown
The `mode` can be `Basic`, `Standard`, or `Premium`.
```

For `mode = provider::azurerm::example_mode("trial")`, a valid call returning `Trial` still fails if the argument accepts only the three values above. Without evidence of the accepted values, leave that check unverified (`DOCS-EVID-001`).

Suppose a resource example instead uses `provider::azurerm::example_mode("basic")` and the registered function returns `Basic`. With no version claim, keep the working example as written. Terraform 1.8 introduced provider-defined functions, but that fact alone does not make a missing version sentence an Issue under `DOCS-EX-000` or `DOCS-EX-003`. If the page promises the example works on Terraform 1.7, correct that claim (`DOCS-EVID-001`). A missing runtime note on a legacy function page is a separate violation of `DOCS-FUNC-003`.

- `DOCS-FMT-002`: The backticks distinguish the argument and its values from prose. The comma belongs to the sentence, not the configuration.
- `DOCS-LANG-001`: Correct an unambiguous typo such as "teh" to "the". A spelling difference in a public argument name requires implementation evidence.
- `DOCS-WORD-007`: Write "The name of the Resource Group" for the Azure object. Keep the Terraform key `resource_group_name` unchanged.
- `DOCS-LINK-001`: For a locale-neutral Microsoft Learn page, use the path `/azure/` rather than `/en-us/azure/`.

<a name="docs-priority"></a>

### Documentation review examples

Under [DOCS-PRIORITY-001], the same example can have independent findings:

- **High**: `provider::azurerm::example_parse("item/blue").label` selects a member absent from the registered result. The function returns only `name` and `labels`. Terraform rejects the expression even though the fix is one word (`DOCS-FUNC-001`, `DOCS-FUNC-004`).
- **Low**: The same configuration uses a `terraform` fence instead of `hcl`. Changing the label corrects the formatting, not the expression (`DOCS-EX-001`).
- **Observation only**: A valid example name differs from the preferred spelling. Neither the example nor the verdict needs to change for that preference.

Contrast a missing support note on a legacy function page (**Medium**, `DOCS-FUNC-003`) with an explicit promise that the call works on an incompatible version (**High**, `DOCS-EVID-001`). On a page with no disclosure requirement or version claim there is no defect.

Suppose a migration note tells readers to delete a policy to detach it while retaining its assignments. The verified Delete path permanently removes those assignments. Following the advice would destroy the data the reader intends to keep (**Critical**, `DOCS-NOTE-004`). An accurate caution about the same deletion is not an Issue.

<a name="docs-format"></a>

## Reference page formatting

In a reference page template, check the opening YAML block for `subcategory`, `layout`, `page_title`, and `description` (`DOCS-FM-001`, `DOCS-FM-007`). The layout is `azurerm` (`DOCS-FM-006`); the page type determines the other values. A standalone `.tf` example starts with Terraform content, not this YAML or a Markdown fence.

When displaying Markdown that contains fenced code, wrap the illustration in four backticks (`DOCS-FMT-004`). Publish the page without that outer wrapper. A function call inside an output is Terraform configuration (`DOCS-FMT-003`, `DOCS-EX-001`), just like a resource block. A copyable `terraform plan` command uses `shell`; a transcript showing the prompt and output uses `shell-session` (`DOCS-EX-002`):

````markdown
```hcl
output "label" {
  value = provider::azurerm::example_resource_label("item", "blue")
}
```

```shell-session
$ terraform version
Terraform v1.11.0
on linux_amd64
```
````

## Terraform examples

For `DOCS-EX-005`, replace a literal credential with an input such as `var.client_secret` without a secret default. The name reflects the input, not a value copied from a live configuration.

For `DOCS-EX-009` and `DOCS-EX-012`, repair a missing closing brace in the Terraform block. Keep the runnable example rather than replacing the section with a sentence about running it. A CLI transcript does not replace the configuration.

<a name="docs-dependencies"></a>

### Dependencies and adjacent notes

A reference to a Resource Group's name already orders creation after the group and destruction before it. That relationship does not need a separate `depends_on`.

Suppose a separate grant must exist before the consumer is created, but the consumer reads no grant value. With the grant declared on the page, `depends_on = [azurerm_example_grant.example]` inside the consumer expresses that hidden dependency. Terraform destroys the consumer before the grant. If the declaration is missing, restore it rather than shortening the list. Preserve the accompanying explanation of the ordering, correcting it if the example changes (`DOCS-EX-004`, `DOCS-EX-017`, `DOCS-EX-018`).

<a name="docs-notes"></a>

## Markdown notes

First establish where a note belongs. A function's introductory caveat is not a note on an individual parameter. `DOCS-NOTE-009` keeps field-level notes out of data source, list-resource, ephemeral-resource, and function documentation. The examples below illustrate managed resource fields where notes are permitted.

Check the consequence against the implementation before choosing a marker (`DOCS-NOTE-001`, `DOCS-NOTE-003`, `DOCS-NOTE-004`). If two notes describe the same constraint from opposite directions, combine them once (`DOCS-NOTE-008`). For example, "A requires B" and "B is required when A is set" describe the same requirement.

Keep notes actionable. Link to further guidance when useful. An example-adjacent note may explain required ordering without adding a field note. For breaking changes, distinguish field previews from whole-object warnings under `DOCS-NOTE-007`.

### Informational Note (`-> **Note:**`)
This check depends on catalog availability, but the reader does not need to change the configuration when the catalog is unavailable (`DOCS-NOTE-005`):

```markdown
-> **Note:** The provider ignores case when comparing names. When the catalog is available, the provider checks the name against it. Otherwise, it checks only that the name is not empty.
```

For borderline advice such as "Check regional capacity before scheduling a large deployment", suppose no capacity check is mandatory. Keep an existing `->` or `~>` without a marker finding. When writing that advice for the first time, use `->` (`DOCS-NOTE-001`).

**Example - Additional information on supported values:**
```markdown
* `type` - (Required) The type. Possible values are `This`, `That`, and `Other`.

-> **Note:** More information on each of the supported types can be found in [type documentation](https://docs.microsoft.com/azure/service-name/)
```

### Warning Note (`~> **Note:**`)
Here the reader must supply another argument to avoid a configuration error (`DOCS-NOTE-005`). A blocked operation also qualifies: `~> **Note:** Remove active assignments before deleting the policy. Deletion fails while assignments remain.`

**Example - Conditional argument requirements:**
```markdown
* `optional_argument_enabled` - (Optional) Whether `optional argument` is enabled. Defaults to `false`.

* `optional_argument` - (Optional) An optional argument.

~> **Note:** The argument `optional_argument` is required when `optional_argument_enabled` is set to `true`.
```

### Caution Note (`!> **Note:**`)
Contrast blocked deletion with `!> **Note:** Deleting the policy permanently deletes all its assignments.` Even if the note also explains how to avoid a validation error, permanent loss determines its marker (`DOCS-NOTE-001`).

**Example - Irreversible changes:**
```markdown
* `irreversible_argument_enabled` - (Optional) Whether `irreversible argument` is enabled. Defaults to `false`.

!> **Note:** The argument `irreversible_argument_enabled` cannot be disabled after being enabled.
```

<!-- Contract Rule References -->

[DOCS-PRIORITY-001]: ./documentation-shared-compliance-contract.instructions.md#docs-priority-001

<!-- DOCUMENTATION-SHARED-GUIDELINES-EOF -->
