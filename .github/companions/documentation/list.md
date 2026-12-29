# List resource documentation

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-LIST-EOF` as the final marker. Stop if either check fails.

<a name="docs-list"></a>

## Two supported query scopes

Suppose the registered List accepts an optional Resource Group filter and otherwise queries the configured subscription. These are alternative queries for a `.tfquery.hcl` file, not two declarations to use together ([DOCS-EX-014], [DOCS-EX-023]). The manual page at `website/docs/list-resources/service_profile.html.markdown` uses the service category in place of `Service Name`.

````markdown
---
subcategory: "Service Name"
layout: "azurerm"
page_title: "Azure Resource Manager: azurerm_service_profile"
description: |-
  Lists Service Profile resources.
---

# List resource: azurerm_service_profile

Lists Service Profile resources.

## Example Usage

### In the configured subscription

```hcl
list "azurerm_service_profile" "example" {
  provider = azurerm
  config {}
}
```

### In a Resource Group

```hcl
list "azurerm_service_profile" "example" {
  provider = azurerm
  config {
    resource_group_name = "example-resource-group"
  }
}
```

## Argument Reference

This list resource supports the following arguments:

* `resource_group_name` - (Optional) The name of the Resource Group to query.
````

## Required parent

If `resource_group_name` is required, the empty configuration is invalid. Keep only the scoped query. Suppose this schema also accepts optional `location` and `name` filters. The required group precedes both filters even though `location` sorts first alphabetically ([DOCS-ARG-012]):

```markdown
* `resource_group_name` - (Required) The name of the Resource Group to query.

* `location` - (Optional) The Azure Region to query.

* `name` - (Optional) The name of the Service Profile.
```

The List config, not the managed resource's ID, determines its inputs. There is no managed resource `Import` section.

<!-- Contract Rule References -->

[DOCS-ARG-012]: ../../rules/documentation/DOCS-ARG-012.md#docs-arg-012
[DOCS-EX-014]: ../../rules/documentation/DOCS-EX-014.md#docs-ex-014
[DOCS-EX-023]: ../../rules/documentation/DOCS-EX-023.md#docs-ex-023

<!-- DOCUMENTATION-LIST-EOF -->
