---
applyTo: "internal/**/*.go"
description: API evolution and versioning patterns for the Terraform AzureRM provider including handling Azure API changes, backward compatibility, and migration strategies.
---

# API Evolution Patterns

This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md). That contract owns the Go implementation rules and takes precedence over these examples.

When selected, read this guide to EOF and verify `API-EVOLUTION-PATTERNS-EOF` as the final marker. Stop if either check fails.

<a name="api-versions"></a>

## Azure API Version Management

### Worked example: a field needs a newer service API

Suppose the generated request model used by `{{SERVICE_NAME}}` lacks `{{FIELD_NAME}}`. Trace the service's client imports to the vendored SDK, then compare the request and response models with the proposed version (`IMPL-EVID-001`). Apply [IMPL-WF-006] before writing the field mapping.

| What the SDK shows | How to proceed |
| --- | --- |
| The current stable version already supports the field. | Use its generated client and concrete model. Check field eligibility separately under `IMPL-SCHEMA-007`. |
| A newer stable version adds the field. | In the upgrade PR, update the service client and affected model mappings together. Compare existing defaults and round trips, then verify the service acceptance tests. Add the Terraform field in the subsequent feature PR. |
| Only a preview version contains the field. | Check the exception criteria in `IMPL-WF-006`. Without approval, defer the dependency. An approved API exception does not itself authorize exposing a preview field. |

For example, if the newer model renames a property, map the existing Terraform argument to the new property on write and back to the same argument on read. A change in the API default also needs a [compatibility assessment][migration-matrix] under `IMPL-SCHEMA-019`. A runtime switch returning different model types or falling back to “latest” cannot establish that either mapping is correct.

### Distinguish request errors and provider settings from version selection

- A GET for a placeholder object can fail because the object does not exist or the caller lacks access. Neither result shows that the service needs an older API. Handle the actual operation's error instead of probing a series of versions.
- A provider setting can change how an operation uses the selected client. For example, the [typed Create example][impl-typed-crud] reads the overwrite setting to decide whether to perform an import check. It does not choose an SDK version. Check the provider revision's feature definitions before referencing a flag.

## Backward Compatibility Patterns

<a name="api-boolean-rename"></a>

### Worked example: rename an optional boolean

Suppose `enable_scaling` is being renamed to `scaling_enabled` in Terraform, not just in the Azure SDK. The replacement is available now, but the old name is supported until the next major release. Under [IMPL-SCHEMA-019], the provider's release mode determines which schema applies. Running the same binary in the same mode tomorrow does not change which arguments are valid.

This excerpt from a typed resource's `Arguments()` illustrates the [5.x to 6.0 transition][breaking-schema-changes]. Check the target checkout for its [major-release flag][major-release-flag] and intended default.

```go
args := map[string]*pluginsdk.Schema{
    "scaling_enabled": {
        Type:     pluginsdk.TypeBool,
        Optional: true,
        Default:  false,
    },
}

if !features.SixPointOh() {
    args["enable_scaling"] = &pluginsdk.Schema{
        Type:     pluginsdk.TypeBool,
        Optional: true,
        // NOTE: O+C Read also populates this legacy name when scaling_enabled is configured.
        Computed:      true,
        ConflictsWith: []string{"scaling_enabled"},
        Deprecated:    "`enable_scaling` is deprecated in favour of `scaling_enabled` and will be removed in v6.0 of the AzureRM Provider",
    }
    args["scaling_enabled"] = &pluginsdk.Schema{
        Type:     pluginsdk.TypeBool,
        Optional: true,
        // NOTE: O+C Read also populates this replacement name when enable_scaling is configured.
        Computed:      true,
        ConflictsWith: []string{"enable_scaling"},
    }
}

return args
```

The two arguments represent **one** Azure setting. The [typed and untyped lifecycle examples][schema-feature-flags] use configuration presence rather than the decoded boolean to choose the input. The release guard runs first so the next-major path never checks the removed key in configuration.

| Configuration | Current mode | Next-major mode |
| --- | --- | --- |
| `enable_scaling = false` | Warn and use `false` | Old name is not in the schema |
| `scaling_enabled = true` | Use `true` | Use `true` |
| Both names configured | Reject the conflict | Old name is not in the schema |
| Neither configured | Preserve the existing omission behavior | Use the target default (`false` here) |

Trace the same setting through Update and Read. For example, after changing the old argument from `true` to `false`, refresh and plan again with that configuration. A stale `true` in the replacement field must not override the explicit change. Exercise the replacement name in next-major mode as well.

## Migration Strategies

### Separate configuration changes from stored state

For the rename above, a practitioner can switch to the replacement while both names are supported. Replace the argument rather than adding a second one, then inspect the plan. With the same value, the rename alone should not change the remote setting.

```diff
-  enable_scaling = false
+  scaling_enabled = false
```

Independently, inspect state written by the previous provider. Can the new schema read that state and preserve the value even when no remote Update runs? Changing a decoded model inside Update does not upgrade saved state or rewrite the user's configuration.

If the stored representation needs transforming, follow the [state upgrader registration example][migration-state] under `IMPL-SCHEMA-018`. Test with disposable prior-version state, including an explicit `false`. The [provider address replacement command][replace-provider] changes which provider manages resources in state; it does not rename arguments.

## Deprecation Management

<a name="api-rename-notice"></a>

### Communicate the rename

- **Schema:** `Deprecated` on `enable_scaling` tells practitioners which name to use and which release removes the old name. A provider log message is not a Terraform deprecation diagnostic.
- **Reference page:** Describe `scaling_enabled` and its current behavior. A future change to the default does not describe what the current release does.
- **Upgrade guide:** Explain how to change existing configuration in the [guide for the target version][upgrade-guide]. For this example: “Replace `enable_scaling` with `scaling_enabled`, keeping the same boolean value.” See [Breaking Change Communication][migration-communication] for the before-and-after format.

---

<!-- Contract Rule References -->

[IMPL-SCHEMA-019]: ./implementation-compliance-contract.instructions.md#impl-schema-019
[IMPL-WF-006]: ./implementation-compliance-contract.instructions.md#impl-wf-006

<!-- Cross-Document Section Anchors -->

[impl-typed-crud]: ./implementation-guide.instructions.md#impl-typed-crud
[migration-communication]: ./migration-guide.instructions.md#migration-communication
[migration-matrix]: ./migration-guide.instructions.md#migration-matrix
[migration-state]: ./migration-guide.instructions.md#migration-state
[schema-feature-flags]: ./schema-patterns.instructions.md#schema-feature-flags

<!-- External Sources and Examples -->

[breaking-schema-changes]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/contributing/topics/guide-breaking-changes.md#breaking-schema-changes-and-deprecations
[major-release-flag]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/features/six_point_oh.go
[replace-provider]: https://developer.hashicorp.com/terraform/cli/commands/state/replace-provider
[upgrade-guide]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/website/docs/6.0-upgrade-guide.html.markdown

<!-- API-EVOLUTION-PATTERNS-EOF -->
