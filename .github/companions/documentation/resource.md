# Managed resource documentation

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-RESOURCE-EOF` as the final marker. Stop if either check fails.

<a name="docs-resource-template"></a>

## Resource page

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

<a name="docs-examples"></a>

## Example Configuration Guidelines

Choose the example by page type ([DOCS-EX-000]). The resource and data source templates illustrate one `hcl` configuration each, without test provider setup. The same Terraform type name can appear on two pages with different purposes.

<a name="docs-resource-example"></a>

## Resource examples

Compare the [resource template][docs-resource-template] with the actual basic configuration, including helpers ([DOCS-EX-003]). Suppose the test creates a group and uses its name and location. The template keeps that dependency but replaces the test's generated name and region with valid literals. It needs neither test tags nor a provider block.

- **Broken adaptation:** Renaming the group declaration from `test` to `example` while leaving `azurerm_resource_group.test.location` in the consumer breaks the reference. The declaration in the test cannot supply it. A Go format string such as `"%s"` is not a region.
- **Working adaptation:** Both references use `azurerm_resource_group.example` as shown in the template. If a helper also supplies a required parent, include the parent and its prerequisites in the copied setup, not just a plausible parent ID ([DOCS-EX-019] through [DOCS-EX-021]).
- **Different scope:** A supporting `data` block used to configure the resource does not turn this into a data source page or require a separate lookup output.

For `azurerm_service_resource`, the suffix is `service_resource`. The page is `website/docs/r/service_resource.html.markdown` ([DOCS-STRUCT-006]). Replace `Service Name` with the category in `website/allowed-subcategories`, using the service's existing pages to resolve multiple matches. An indented `#` in `description: |-` becomes published text, not a YAML comment ([DOCS-FM-004], [DOCS-FM-005]).

## Choosing a second example

Under [DOCS-EX-006] and [DOCS-EX-014], adding a tag or optional toggle does not need its own subsection. If the basic scenario now requires it, update that configuration. For a particularly difficult alternative, a heading such as `### With a private endpoint` identifies the difference better than `### Advanced`. A large collection of alternatives belongs in `examples/`.

The Resource Group reference already orders creation. Compare a [hidden dependency][docs-dependencies].

<!-- Contract Rule References -->

[DOCS-EX-000]: ../../rules/documentation/DOCS-EX-000.md#docs-ex-000
[DOCS-EX-003]: ../../rules/documentation/DOCS-EX-003.md#docs-ex-003
[DOCS-EX-006]: ../../rules/documentation/DOCS-EX-006.md#docs-ex-006
[DOCS-EX-014]: ../../rules/documentation/DOCS-EX-014.md#docs-ex-014
[DOCS-EX-019]: ../../rules/documentation/DOCS-EX-019.md#docs-ex-019
[DOCS-EX-021]: ../../rules/documentation/DOCS-EX-021.md#docs-ex-021
[DOCS-FM-004]: ../../rules/documentation/DOCS-FM-004.md#docs-fm-004
[DOCS-FM-005]: ../../rules/documentation/DOCS-FM-005.md#docs-fm-005
[DOCS-STRUCT-006]: ../../rules/documentation/DOCS-STRUCT.md#docs-struct-006

<!-- Internal Section Anchors -->

[docs-resource-template]: #docs-resource-template

<!-- Cross-Document Section Anchors -->

[docs-dependencies]: shared/dependencies.md#docs-dependencies

<!-- DOCUMENTATION-RESOURCE-EOF -->
