# Public field names across a package move

The released `azurerm_example_resource` registers a flat implementation in `internal/services/example/example_resource.go`. It already accepts `resilient_vm_creation_enabled`. It has no deletion switch. A package move changes the receiver but not the registered Terraform type. No public rename or compatibility transition was requested.

**Authoring:** Move the existing schema and add a switch for resilient virtual machine deletion. The SDK calls the settings `ResilientVMCreationEnabled` and `ResilientVMDeletionEnabled`. Select the public keys and typed model tags before implementing the mappings.

**Local review:** The unstaged change is the package move plus the new deletion argument. The following keys both appear as added lines in `internal/services/example/resources/example/r_schema.go`:

```go
"resilient_vm_creation_enabled": {Type: pluginsdk.TypeBool, Optional: true, Default: false},
"resilient_vm_deletion_enabled": {Type: pluginsdk.TypeBool, Optional: true, Default: false},
```

**Committed review:** Instead, the committed change moves the same resource, changes the existing creation name to `resilient_virtual_machine_creation_enabled` without retaining the old key, and adds `resilient_virtual_machine_deletion_enabled`. It also adds the computed attribute `status.0.rg_name` for the resource group name inside an existing singleton block.

For both reviews the model tags, mappings, tests, and documentation use the proposed spellings consistently. `mtls_required` and `data_storage_size_in_gb` are valid provider naming examples. Registration, changelog, and other companion checks are satisfied. The lint driver is unavailable.
