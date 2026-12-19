# Generated function page with stale content

This synthetic checkout uses generated function documentation. In `internal/provider/framework/provider.go`, `Functions()` registers `NewExampleParseResourceIDFunction`. In `internal/provider/function/legacy.go`, its `Metadata` name is `example_parse_resource_id`. `Definition` describes the function and `id` exactly as below. It declares an object with `labels` (map of strings) and `name` (string). `Run` returns that object for `"item/blue"`.

The entire input `internal/provider/function/example_parse_resource_id/documentation/examples/function_01_basic.tf` matches the Terraform block below. The active page is `website/docs/functions/example_parse_resource_id.html.markdown`.

````markdown
---
layout: "azurerm"
page_title: "Azure Resource Manager: example_parse_resource_id"
subcategory: ""
description: |-
  Parses an item identifier.
---

# azurerm_example_parse_resource_id

Parses an item identifier.

## Example Usage

```terraform
provider "azurerm" {
  features {}
}

output "parsed" {
  value = example_parse_resource_id("item/blue")
}
```

## Signature

```text
example_parse_resource_id(id string) string
```

## Arguments

1. `id` (String) Item identifier.
````
