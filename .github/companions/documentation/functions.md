# Function pages and standalone examples

This companion illustrates the [function documentation contract](../../instructions/function-documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-FUNCTIONS-EOF` as the final marker. Stop if either check fails.

<a name="docs-functions"></a>

## Function Documentation Guidance

Under [DOCS-FUNC-001], follow `Functions()` through its factory to `Metadata`. Suppose the [label function][impl-functions] is registered as `example_resource_label`. Even if an older Go file is named `labels.go`, the public name identifies the page and any existing example directory.

**String result.** Write `website/docs/functions/example_resource_label.html.markdown` directly, using the descriptions in `Definition` and the behavior of `Run`. This current-format page ends at `Arguments` ([DOCS-FUNC-006]) and needs no separate Terraform example file:

````markdown
---
layout: "azurerm"
page_title: "Function: example_resource_label"
subcategory: ""
description: |-
  Takes a resource kind and a name and joins them with a colon.
---

# Function: example_resource_label

Takes a resource kind and a name and joins them with a colon.

## Example Usage

```hcl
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

The result is `item:blue`. Reversing two strings still gives a valid call but changes the result. If the definition also warns that delimiters are not escaped, retain `~> Note: Colons are not escaped.` in the YAML description ([DOCS-FUNC-002]) and `~> **Note:** Colons are not escaped.` after the introduction ([DOCS-FUNC-003]), not on a parameter.

Changing `name` to `"green"` returns `item:green`. Even if a resource uses that label for a `ForceNew` argument, keep the parameter description as shown above. Remove any claim that changing the function input forces a new resource, not the delimiter warning ([DOCS-FUNC-005]).

For an existing definition that starts `Parses a label and returns its components.`, keep that opening in both places even when writing the page for the first time.

If `internal/provider/function/example_resource_label/documentation/examples/function_01_output.tf` exists, check its call and result too ([DOCS-FUNC-004]). A call with `"item", "green"` returning `item:green` is valid alongside the page above. A comment claiming `item:blue` for that call needs correcting in the `.tf` file, not a change to the page.

**Object result.** Suppose a different function returns `name` as a string and `labels` as a map of strings. The current page places `Return Type` after `Arguments` ([DOCS-FUNC-006]) and lists the declared attributes ([DOCS-FUNC-005]):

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

For a checkout predating the format change, use `page_title: "Azure Resource Manager: example_resource_label"`, a short description, and the checkout's subcategory convention ([DOCS-FUNC-002]). Keep the runtime note before the summary ([DOCS-FUNC-003]). Both formats are edited manually and use the same configuration fence ([DOCS-EX-001]).

<!-- Contract Rule References -->

[DOCS-EX-001]: ../../rules/documentation/DOCS-EX-001.md#docs-ex-001
[DOCS-FUNC-001]: ../../rules/documentation/DOCS-FUNC.md#docs-func-001
[DOCS-FUNC-002]: ../../rules/documentation/DOCS-FUNC.md#docs-func-002
[DOCS-FUNC-003]: ../../rules/documentation/DOCS-FUNC.md#docs-func-003
[DOCS-FUNC-004]: ../../rules/documentation/DOCS-FUNC.md#docs-func-004
[DOCS-FUNC-005]: ../../rules/documentation/DOCS-FUNC.md#docs-func-005
[DOCS-FUNC-006]: ../../rules/documentation/DOCS-FUNC.md#docs-func-006

<!-- Cross-Document Section Anchors -->

[impl-functions]: ../../instructions/implementation-guide.instructions.md#impl-functions

<!-- DOCUMENTATION-FUNCTIONS-EOF -->
