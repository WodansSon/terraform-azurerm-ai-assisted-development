# Prose and Markdown

This companion illustrates the [documentation shared contract](../../../instructions/documentation-shared-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-PROSE-FORMAT-EOF` as the final marker. Stop if either check fails.

<a name="docs-format"></a>

## Reference page formatting

In a reference page template, check the opening YAML block for `subcategory`, `layout`, `page_title`, and `description` ([DOCS-FM-001], [DOCS-FM-007]). The layout is `azurerm` ([DOCS-FM-006]); the page type determines the other values. A standalone `.tf` example starts with Terraform content, not this YAML or a Markdown fence.

When displaying Markdown that contains fenced code, wrap the illustration in four backticks ([DOCS-FMT-004]). Publish the page without that outer wrapper. A function call inside an output is Terraform configuration ([DOCS-FMT-003], [DOCS-EX-001]), just like a resource block. A copyable `terraform plan` command uses `shell`; a transcript showing the prompt and output uses `shell-session` ([DOCS-EX-002]):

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

## Words and values

- **[DOCS-FMT-002]**: The backticks distinguish the argument and its values from prose. The comma belongs to the sentence, not the configuration.
- **[DOCS-LANG-001]**: Correct an unambiguous typo such as "teh" to "the". A spelling difference in a public argument name requires implementation evidence.
- **[DOCS-WORD-007]**: Write "The name of the Resource Group" for the Azure object. Keep the Terraform key `resource_group_name` unchanged.
- **[DOCS-LINK-001]**: For a locale-neutral Microsoft Learn page, use the path `/azure/` rather than `/en-us/azure/`.

- Oxford comma in prose and enum lists ([DOCS-WORD-005])
  - Incorrect: Possible values are `Default`, `InitiatorOnly` and `ResponderOnly`.
  - Correct: Possible values are `Default`, `InitiatorOnly`, and `ResponderOnly`.
  - Three alternatives: Choose a daily, weekly, or monthly schedule.
  - Two alternatives: Choose a daily or weekly schedule.

An enum with a missing comma needs a punctuation fix, not a different set of accepted values. See [evidence for each claim][docs-evidence].

<!-- Contract Rule References -->

[DOCS-EX-001]: ../../../rules/documentation/DOCS-EX-001.md#docs-ex-001
[DOCS-EX-002]: ../../../rules/documentation/DOCS-EX-002.md#docs-ex-002
[DOCS-FM-001]: ../../../rules/documentation/DOCS-FM-001.md#docs-fm-001
[DOCS-FM-006]: ../../../rules/documentation/DOCS-FM-006.md#docs-fm-006
[DOCS-FM-007]: ../../../rules/documentation/DOCS-FM-007.md#docs-fm-007
[DOCS-FMT-002]: ../../../rules/documentation/DOCS-FMT-002.md#docs-fmt-002
[DOCS-FMT-003]: ../../../rules/documentation/DOCS-FMT-003.md#docs-fmt-003
[DOCS-FMT-004]: ../../../rules/documentation/DOCS-FMT-004.md#docs-fmt-004
[DOCS-LANG-001]: ../../../rules/documentation/DOCS-LANG-001.md#docs-lang-001
[DOCS-LINK-001]: ../../../rules/documentation/DOCS-LINK-001.md#docs-link-001
[DOCS-WORD-005]: ../../../rules/documentation/DOCS-WORD-005.md#docs-word-005
[DOCS-WORD-007]: ../../../rules/documentation/DOCS-WORD-007.md#docs-word-007

<!-- Cross-Document Section Anchors -->

[docs-evidence]: evidence-review.md#docs-evidence

<!-- DOCUMENTATION-PROSE-FORMAT-EOF -->
