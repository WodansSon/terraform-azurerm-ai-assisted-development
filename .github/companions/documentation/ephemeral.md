# Ephemeral resource documentation

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-EPHEMERAL-EOF` as the final marker. Stop if either check fails.

<a name="docs-ephemeral"></a>

## Ephemeral read with a supporting lookup

Suppose the ephemeral schema requires `name` and `store_id` and `Open` returns `value`. The existing store supplies the ID. Its lookup does not need a separate output here ([DOCS-EX-024]). In `website/docs/ephemeral-resources/service_secret.html.markdown`, substitute the verified category for `Service Name`.

````markdown
---
subcategory: "Service Name"
layout: "azurerm"
page_title: "Azure Resource Manager: azurerm_service_secret"
description: |-
  Use this to access information about an existing Service Secret.
---

# Ephemeral: azurerm_service_secret

~> **Note:** Ephemeral Resources are supported in Terraform 1.10 and later.

Use this to access information about an existing Service Secret.

## Example Usage

```hcl
data "azurerm_service_store" "example" {
  name                = "example-service-store"
  resource_group_name = "example-resource-group"
}

ephemeral "azurerm_service_secret" "example" {
  name     = "example-service-secret"
  store_id = data.azurerm_service_store.example.id
}
```

## Argument Reference

The following arguments are supported:

* `name` - (Required) The name of the Service Secret.

* `store_id` - (Required) The ID of the Service Store.

## Attributes Reference

The following attributes are exported:

* `value` - The value of the Service Secret.
````

The runtime note belongs above the summary ([DOCS-STRUCT-007]). A same-name managed resource does not establish replacement semantics, an exported `id` or an `Import` section for this page.

<!-- Contract Rule References -->

[DOCS-EX-024]: ../../rules/documentation/DOCS-EX-024.md#docs-ex-024
[DOCS-STRUCT-007]: ../../rules/documentation/DOCS-STRUCT.md#docs-struct-007

<!-- DOCUMENTATION-EPHEMERAL-EOF -->
