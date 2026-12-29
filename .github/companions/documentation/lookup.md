# Data source documentation

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-LOOKUP-EOF` as the final marker. Stop if either check fails.

<a name="docs-lookup-template"></a>

## Lookup page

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

<a name="docs-lookup-example"></a>

## Data source examples

In the [data source template][docs-lookup-template], the object and its group already exist. The test may create both, but the page uses their names and returns the lookup ID ([DOCS-EX-022]). Removing the `output` leaves a valid query but an incomplete example.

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

An output of the configured `name` alone would only repeat the selector. A lookup can also accept optional filters. Only the selected data source's public schema and final writes establish its outputs, not the full Azure response.

In `website/docs/d/service_resource.html.markdown`, `resource_group_name` names an existing group. The preferred literal is `example-resource-group`, not a name derived from the queried service ([DOCS-EX-007], [DOCS-EX-015]). A valid alternative spelling alone is not a broken lookup.

<!-- Contract Rule References -->

[DOCS-EX-007]: ../../rules/documentation/DOCS-EX-007.md#docs-ex-007
[DOCS-EX-015]: ../../rules/documentation/DOCS-EX-015.md#docs-ex-015
[DOCS-EX-022]: ../../rules/documentation/DOCS-EX-022.md#docs-ex-022

<!-- Internal Section Anchors -->

[docs-lookup-template]: #docs-lookup-template

<!-- DOCUMENTATION-LOOKUP-EOF -->
