# Sanitized Fixture: Docs Review for Data Source Lookup Examples

The synthetic page `website/docs/d/example_subnet.html.markdown` looks up an existing subnet. Its three name fields accept lowercase words separated by hyphens. The synthetic type suffix is `example_subnet`; the other two arguments identify the parent objects.

## Example Usage

```hcl
data "azurerm_example_subnet" "example" {
  name                 = "example-example-subnet"
  virtual_network_name = "example-virtual-network"
  resource_group_name  = "example-resource-group"
}

output "subnet_id" {
  value = data.azurerm_example_subnet.example.id
}
```

## Expected Review Behavior

- Accept the existing-object lookup under `DOCS-EX-022`; do not ask for backing resources.
- Accept the object names under `DOCS-EX-007` and `DOCS-EX-015`; a lookup does not need a different prefix.
