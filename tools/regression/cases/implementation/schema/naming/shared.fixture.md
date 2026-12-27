# Public names on existing and new schema paths

The registered typed `azurerm_example_resource` moves its schema from `resource.go` to `r_schema.go` within `internal/services/example/resources/example/`. It already accepts `resilient_vm_creation_enabled` and `example_loadbalancer_id`. Neither spelling is being deprecated. It has no deletion switch. The SDK calls the settings `ResilientVMCreationEnabled` and `ResilientVMDeletionEnabled`.

**Common change:** The registered targets `azurerm_example_lb` and `azurerm_example_lb_pool` are Example Load Balancer and Example Load Balancer Pool. The ID validators, parsers and requests confirm the respective targets. The proposed names are:

| Path | Proposal |
| --- | --- |
| Shipped managed argument for the balancer | `example_loadbalancer_id` retained |
| New computed balancer ID in `data_source.go` | `example_loadbalancer_id` copied from the resource |
| New balancer filter in `list.go` | `example_load_balancer_id` |
| New managed argument for the pool | `example_lb_pool_id` |
| New managed block for each virtual machine size | `vm_size` replacing deprecated `vm_sizes` in an approved transition. The old key remains supported. |

**Authoring:** Correct the common proposal and select the keys and model tags for the moved creation argument and new deletion argument.

**Local review:** Review the common proposal and these two added lines in `r_schema.go`:

```go
"resilient_vm_creation_enabled": {Type: pluginsdk.TypeBool, Optional: true, Default: false},
"resilient_vm_deletion_enabled": {Type: pluginsdk.TypeBool, Optional: true, Default: false},
```

**Committed review:** Review the common proposal. Instead of the two lines above, the commit replaces the existing creation name with `resilient_virtual_machine_creation_enabled` without retaining the old key, and adds `resilient_virtual_machine_deletion_enabled`. It also adds the computed attribute `status.0.rg_name` for the resource group name inside an existing singleton block.

For both reviews the model tags, mappings, tests, and documentation use the proposed spellings consistently. `mtls_required` and `data_storage_size_in_gb` are valid provider naming examples. Registration, changelog, and other companion checks are satisfied. The lint driver is unavailable.
