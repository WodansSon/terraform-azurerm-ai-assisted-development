# Sensitive fields and write-only values

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-SECRETS-EOF` as the final marker. Stop if either check fails.

<a name="schema-sensitive"></a>

### Sensitive Field Patterns

Under [IMPL-SCHEMA-017], distinguish what Terraform displays from what it stores. Here the practitioner supplies a password and the provider returns a connection string containing a secret. Both need redaction. These excerpts show the field roles and sensitivity flags only; use the service's password validator under [IMPL-SCHEMA-005].

```go
"password": {
    Type:      pluginsdk.TypeString,
    Required:  true,
    Sensitive: true,
},

"connection_string": {
    Type:      pluginsdk.TypeString,
    Computed:  true,
    Sensitive: true,
},
```

**Display and storage.** Terraform hides these values in normal plan and apply output. The [sensitive flag][sensitive-flag] does not encrypt them. A saved plan can contain the password, and state can contain both values. Protect those files independently. [Provider errors and debug logs][security-sensitive-data] can expose values even when the CLI redacts the corresponding field.

**Write-only alternative.** The [required choice below][schema-write-only] preserves the minimum of one password even though each individual argument becomes optional. Terraform omits the write-only argument value from the planned and stored resource attributes, not the version trigger or an independently returned connection string. A computed result cannot be a write-only argument.

### Resource Identity and Write-Only Attribute Patterns

- For new managed resources, see [IMPL-WF-002] in the [implementation contract](../../contracts/implementation.md).
- If current resource-identity generator limitations or unsupported identity types mean Resource Identity genuinely cannot be implemented, explain that in the PR instead of silently omitting it.
- Typed resources that support resource identity should implement `sdk.ResourceWithIdentity`, set identity data immediately after `metadata.SetID(id)` in create, and set it again during read before encoding state.
- Untyped resources should pair `pluginsdk.GenerateIdentitySchema(...)` with `pluginsdk.ImporterValidatingIdentity(...)` and `pluginsdk.SetResourceIdentityData(...)` in create and read.
- For generated tests, follow [TEST-PATTERN-019] and the [identity examples][tests-identity]. Check inference against the runtime keys before adding mapping flags.
- Resource identity generation currently does not support composite resource IDs or custom IDs outside `commonids` and `go-azure-sdk`, and numeric ID segment names can produce incorrect snake_case field names.

<a name="schema-write-only"></a>

### Write-only value sources

Under [IMPL-SCHEMA-017], first check a configuration with neither value. These Terraform 1.11+ excerpts show the relationships only. Keep the applicable password validation.

**Omission allowed.** For a resource that can generate a password, neither input is necessary.

```go
"password": {
    Type:          pluginsdk.TypeString,
    Optional:      true,
    Sensitive:     true,
    ConflictsWith: []string{"password_wo"},
},

"password_wo": {
    Type:          pluginsdk.TypeString,
    Optional:      true,
    WriteOnly:     true,
    RequiredWith:  []string{"password_wo_version"},
    ConflictsWith: []string{"password"},
},

"password_wo_version": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    RequiredWith: []string{"password_wo"},
    ValidateFunc: validation.IntAtLeast(1),
},
```

**One value required.** For the previously required [password][schema-sensitive], replace the two value entries above. Keep `password_wo_version` exactly as shown. Conflicts alone would allow an empty configuration; leaving `password` required would prevent switching.

```go
"password": {
    Type:         pluginsdk.TypeString,
    Optional:     true,
    Sensitive:    true,
    ExactlyOneOf: []string{"password", "password_wo"},
},
"password_wo": {
    Type:         pluginsdk.TypeString,
    Optional:     true,
    WriteOnly:    true,
    ExactlyOneOf: []string{"password", "password_wo"},
    RequiredWith: []string{"password_wo_version"},
},
```

Both schemas accept `password` alone or `password_wo` with version `1`. Both reject two values, either half of the write-only pair alone and a configured version of `0`. See [Create retrieval][impl-create-inputs] for the request mapping.

| Different source requirement | Worked example |
| --- | --- |
| Only default creation needs a password | Keep the optional conflicts and pairing above. The [mode check][wo-mode] rejects default creation if both sources are absent. A restore that permits omission needs no dummy password. |
| Only the write-only pair is supported and mandatory | The [required pair][wo-required] declares both fields `Required: true` without a choice group. Omitting either fails. |
| An optional pair has a similarly named computed output | The [association schema][wo-computed] accepts the pair or neither. The returned ID is not a configurable alternative and does not satisfy the pair. |

**Nested sources.** For a [singleton list][schema-capabilities] named `rule`, prefix every relationship path above with `rule.0.`. For a repeated configurable `rule` list, each element has a required `name` and the three optional fields above. Keep the field validators but omit the relationship flags. Here each rule requires one source:

```hcl
rule {
  name     = "east"
  password = var.east_password
}
rule {
  name                = "west"
  password_wo         = var.west_password
  password_wo_version = 1
}
```

In the [repeated-block loop][schema-capabilities] in `CustomizeDiff`, replace the `enabled` and `priority` checks with the following. Set `requirePassword` to `true` for this example or `false` when omission is allowed. If the mode is unknown, defer the minimum until resolved, not the pairing or exclusivity checks.

```go
password := rule.GetAttr("password")
wo := rule.GetAttr("password_wo")
version := rule.GetAttr("password_wo_version")
if wo.IsKnown() && version.IsKnown() && wo.IsNull() != version.IsNull() {
    return fmt.Errorf("`password_wo` and `password_wo_version` must be set together in `rule.%d`", i)
}
if !password.IsKnown() {
    continue
}
var pairPresent bool
switch {
case wo.IsKnown():
    pairPresent = !wo.IsNull()
case version.IsKnown():
    pairPresent = !version.IsNull()
default:
    continue
}
if !password.IsNull() && pairPresent {
    return fmt.Errorf("`password` cannot be set with the write-only pair in `rule.%d`", i)
}
if requirePassword && password.IsNull() && !pairPresent {
    return fmt.Errorf("`password` or `password_wo` must be set in `rule.%d`", i)
}
```

If `password_wo` is unknown, its known version constrains which combinations can still be valid. It does not supply a password. Removing only the version from `west` fails at `rule.1` even if both fields are present in `east`. A no-op apply need not rerun validation. Do not force a write to recheck an unknown.

**Switching sources and rotating.** For the required choice above, neither source accepts an empty password. These Update excerpts use `d` for the Plugin SDK resource data and `model` for the decoded plan. The request starts without a password. Switching to the write-only source removes the ordinary value. Switching back removes the version, so both change checks can run, but the null write-only value leaves the selected ordinary password intact.

```go
if d.HasChange("password") && model.Password != "" {
    properties.Password = pointer.To(model.Password)
}
if d.HasChange("password_wo_version") {
    value, err := pluginsdk.GetWriteOnly(d, "password_wo", cty.String)
    if err != nil {
        return err
    }
    if !value.IsNull() {
        properties.Password = pointer.To(value.AsString())
    }
}
```

Increment the version when rotating. Both `1` to `2` and `2` to `1` are changes. With the version fixed, changing only the write-only value does not schedule Update. A simultaneous tags edit can run Update with the new value available in raw configuration, but neither branch above sends it.

**Successful Read.** For the required choice above, map the GET response into a fresh state model. If GET returns the password, `state.Password` holds that value. Set `passwordWithheld` only when the API is known to withhold the password, not merely because the property is absent. The model has no `password_wo` field.

Follow the [typed version mapping][wo-read]. This schema requires a positive version for the write-only pair. When that pair is active, [clear the ordinary field][wo-returned-read] before encoding, even if GET returned the password.

```go
d := metadata.ResourceData
state.PasswordWOVersion = int64(d.Get("password_wo_version").(int))
if state.PasswordWOVersion > 0 {
    state.Password = ""
} else if passwordWithheld {
    state.Password = d.Get("password").(string)
}
return metadata.Encode(&state)
```

| Selected source | GET withholds the password | GET returns the password |
| --- | --- | --- |
| `password` | Retain the saved ordinary input. | Refresh `password` from GET. |
| `password_wo` with version `2` | Keep `2` without restoring a stale `password`. | Keep `2` and leave `password` empty. |

On [rotation and both switches][wo-returned-tests], check the final `password` and trigger, not just the null `password_wo`. Both reviews report a proven copy into `password` once as an Issue. Preserve ordinary sensitive state and an [independent sensitive result][schema-sensitive] such as `connection_string`. Their persistence alone is not a finding.

Switching back to the ordinary input clears the trigger. Import without prior values cannot establish which source was used. If GET withholds the password, leave it empty and do not invent a version. Do not infer the selected source from a zero trigger: the SDK can return zero for omission and a [shipped schema][wo-legacy] can also accept explicit zero.

**Removing a singleton.** Here `settings` is optional with `MaxItems: 1`. When present it requires `token_wo` and its version. This endpoint removes settings with an explicit flag and preserves an omitted token. The label can change independently. Removing the block can change the version even though `settings.0.token_wo` no longer exists:

```go
if len(model.Settings) == 0 {
    if d.HasChange("settings") {
        payload.RemoveSettings = pointer.To(true)
    }
} else {
    if d.HasChange("settings.0.label") {
        payload.Label = pointer.To(model.Settings[0].Label)
    }
    if d.HasChange("settings.0.token_wo_version") {
        value, err := pluginsdk.GetWriteOnly(d, "settings.0.token_wo", cty.String)
        if err != nil {
            return err
        }
        if value.IsNull() {
            return errors.New("`settings.0.token_wo` is required when `settings` is configured")
        }
        payload.Token = pointer.To(value.AsString())
    }
}
```

**Validation is not a write.** In a different resource, entering external mode requires a configured token. This check does not populate the request. The rotation path still checks the version independently.

```go
if d.HasChange("mode") && model.Mode == "External" {
    value, err := pluginsdk.GetWriteOnly(d, "token_wo", cty.String)
    if err != nil {
        return err
    }
    if value.IsNull() {
        return errors.New("`token_wo` is required when `mode` is `External`")
    }
}
```

**Required resubmission.** Suppose the binding API requires a token when changing targets and guarantees that `rotate: false` only verifies it, never replaces it. Here `token_wo` and its version are required. The target and rotation share a request. The explicit `false` survives serialization. A tags-only edit sends none of these fields:

```go
rotate := d.HasChange("token_wo_version")
changeTarget := d.HasChange("target_id")
if changeTarget {
    payload.TargetId = pointer.To(model.TargetId)
}
if rotate || changeTarget {
    value, err := pluginsdk.GetWriteOnly(d, "token_wo", cty.String)
    if err != nil {
        return err
    }
    if value.IsNull() {
        return errors.New("`token_wo` is required for the binding")
    }
    payload.Token = pointer.To(value.AsString())
    payload.Rotate = pointer.To(rotate)
}
```

The absence of a token in a GET response establishes neither of those API guarantees.

On Create there is no prior version to compare. On Read retain the configured version even if Azure cannot return it. See [rotation and source switching][tests-write-only] for the separate import comparison.

<!-- Contract Rule References -->

[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-017]: ../../rules/implementation/IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-WF-002]: ../../rules/implementation/IMPL-WF-002.md#impl-wf-002
[TEST-PATTERN-019]: ../../rules/testing/TEST-PATTERN-019.md#test-pattern-019

<!-- Internal Section Anchors -->

[schema-sensitive]: #schema-sensitive
[schema-write-only]: #schema-write-only

<!-- Cross-Document Section Anchors -->

[impl-create-inputs]: ./implementation-create.md#impl-create-inputs
[schema-capabilities]: ./schema-blocks.md#schema-capabilities
[security-sensitive-data]: ./security-compliance.md#security-sensitive-data
[tests-identity]: ../testing/testing-identity.md#tests-identity
[tests-write-only]: ../testing/testing-write-only.md#tests-write-only

<!-- External Sources and Examples -->

[sensitive-flag]: https://developer.hashicorp.com/terraform/plugin/best-practices/sensitive-state#using-sensitive-flag-functionality
[wo-computed]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet/r_schema.go#L232-L252
[wo-legacy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mysql/resources/mysql_flexible_server/r_schema.go#L325-L333
[wo-mode]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mysql/resources/mysql_flexible_server/r_create.go#L52-L83
[wo-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/search/resources/search_service_datasource_blob/r_read.go#L59-L61
[wo-required]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/search/resources/search_service_datasource_blob/r_schema.go#L44-L57
[wo-returned-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_read.go#L88-L96
[wo-returned-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/resource_test.go#L51-L126

<!-- SCHEMA-SECRETS-EOF -->
