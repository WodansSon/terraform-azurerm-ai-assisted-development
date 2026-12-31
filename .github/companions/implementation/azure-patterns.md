# Azure-Specific Implementation Patterns


This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `AZURE-PATTERNS-EOF` as the final marker. Stop if either check fails.

Use this guide for PUT and PATCH behavior, omission and input safety.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.


## PATCH Operations

<a name="azure-update-method"></a>

### Choosing the update method

Apply [IMPL-PATCH-002] to the operation and properties in the target API version. The [typed PUT example][impl-typed-crud] changes the retrieved object rather than constructing a replacement from configuration alone.

| Illustrative API behavior | Update decision |
| --- | --- |
| PUT and PATCH both support the changed fields | Use PUT. The existence of `UpdateThenPoll` does not make PUT a review concern. |
| PUT updates tags but ignores `mode`; only PATCH can set and reset `mode` | Use the independent writes below. |
| Only PATCH is available, but removing an optional value needs JSON `null` and the client omits it | A comment cannot fix the missing clear operation. Establish a supported way to send the reset before claiming removal works. |

**Property-specific PATCH.** In the second case, prepare the [checked writable PUT model][impl-update-payload] `payload` only for a tags change. It has no `mode` field. This example assumes the API accepts `{}` to clear tags and `""` to reset `mode` when removed from configuration. The PATCH model uses `*string` with `omitempty`.

```go
d := metadata.ResourceData
if d.HasChange("tags") {
    tags := model.Tags
    if tags == nil {
        tags = map[string]string{}
    }
    payload.Tags = &tags
    if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
        return fmt.Errorf("updating tags for %s: %+v", id, err)
    }
}
if d.HasChange("mode") {
    patch := serviceapi.ItemPatch{Mode: pointer.To(model.Mode)}
    // PUT ignores mode, including its reset.
    if err := client.UpdateThenPoll(ctx, *id, patch); err != nil {
        return fmt.Errorf("updating `mode` for %s: %+v", id, err)
    }
}
```

Changing tags and removing `mode` sends the PUT first, then `{"mode":""}` only after success. A tags-only edit sends no PATCH. A mode-only edit sends no PUT.

<a name="azure-patch"></a>

### PATCH Operation Pattern

Suppose an endpoint offers only PATCH for updates, retains an omitted policy and accepts `enabled: false` without a mode to disable it ([IMPL-PATCH-001]). This untyped Update fragment assumes an optional `TypeList` block with `MaxItems: 1` and a required string `mode`. The illustrative SDK uses optional pointers with `omitempty`.

```go
// This endpoint has no PUT for updates and retains an omitted policy.
if d.HasChange("policy") {
    blocks := d.Get("policy").([]any)
    policy := &serviceapi.Policy{Enabled: pointer.To(false)}
    if len(blocks) > 0 && blocks[0] != nil {
        block := blocks[0].(map[string]any)
        policy.Enabled = pointer.To(true)
        policy.Mode = pointer.To(block["mode"].(string))
    }
    patch.Policy = policy
}
```

| Planned change | Policy in the serialized request |
| --- | --- |
| Only an unrelated field changes | No `policy` key |
| Add or change the block with `mode = "active"` | `{"policy":{"enabled":true,"mode":"active"}}` |
| Remove the block | `{"policy":{"enabled":false}}` |

Check the generated client's HTTP method, JSON tags and any custom marshaler for the target API version. With standard JSON encoding, a `nil` pointer with `omitempty` omits the key rather than sending `null`. Inspect the removal request, refresh and plan again: the old policy should not reappear. Other endpoints may need a different clear value.

---

## "None" Value Pattern

For [IMPL-SCHEMA-008], see the schema examples for [configurable arguments and computed outputs][schema-none] and [independent settings in a nested block][schema-none-conversion].

---

## Security Patterns

### Credential and Secret Management

**Never Log Sensitive Information:**
```go
// GOOD - Report the condition without the credential value
if credentialNearExpiry {
    metadata.Logger.Warn("the configured credential is nearing expiry")
}

// FORBIDDEN - Sensitive data in logs
log.Printf("[DEBUG] Connection string: %s", connectionString) // Never log connection strings
metadata.Logger.Warnf("Client secret: %s", clientSecret)      // Never log secrets
log.Printf("[DEBUG] SAS token: %s", sasToken)                 // Never log tokens
```

For acceptance tests, distinguish [global settings from optional test prerequisites][security-environment]. The runner supplies the global check; individual resources do not need a second credential validator.

<a name="azure-validation"></a>

### Input Validation and Sanitization

Use the service's existing validator when it matches the argument ([IMPL-SCHEMA-003] and [IMPL-SCHEMA-005]). For example, the [storage account name validator][storage-name-validator] accepts 3 to 24 lowercase ASCII letters or digits. Its [boundary tests][storage-name-tests] accept `abc` and reject `ab` and `ABC`.

In that service's schema, use `ValidateFunc: validate.StorageAccountName`. This checks syntax, not name availability. Do not generalize the limits to other services or invent a reserved-name list.

---

## Related Specialized Guidance (On-Demand)

### **Schema & Structure**
- **Schema Patterns**: [schema-patterns.md](./schema-patterns.md) - Field types and Azure schema helpers

### **Quality & Evolution**
- **Code Clarity**: [code-clarity-enforcement.md](./code-clarity-enforcement.md) - Code quality standards
- **Migration Guide**: [migration-guide.md](./migration-guide.md) - Azure API evolution patterns

---

<!-- Contract Rule References -->

[IMPL-PATCH-001]: ../../rules/implementation/IMPL-PATCH-001.md#impl-patch-001
[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-003]: ../../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-008]: ../../rules/implementation/IMPL-SCHEMA-008.md#impl-schema-008

<!-- Cross-Document Section Anchors -->

[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-update-payload]: ./implementation-update-results.md#impl-update-payload
[schema-none]: ./schema-defaults.md#schema-none
[schema-none-conversion]: ./schema-defaults.md#schema-none-conversion
[security-environment]: ./security-compliance.md#security-environment

<!-- External Sources and Examples -->

[storage-name-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/storage/validate/storage_account_name_test.go
[storage-name-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/storage/validate/storage_account_name.go

<!-- AZURE-PATTERNS-EOF -->
