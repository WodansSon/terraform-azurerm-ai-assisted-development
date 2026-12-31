# Migration Guide

This companion illustrates the [implementation contract](../../contracts/implementation.md). That contract owns the Go implementation rules and takes precedence over these examples. The [testing contract](../../contracts/testing.md) owns test requirements; the [docs contract](../../contracts/documentation.md) owns reference documentation requirements.

When selected, read this guide to EOF and verify `MIGRATION-GUIDE-EOF` as the final marker. Stop if either check fails.

## Implementation Approach Migration

<a name="migration-matrix"></a>

### Migration Decision Matrix

Start from the reviewed checkout. Follow service registration to the Terraform type, declaring package, and receiver. Identify the SDK model ([IMPL-WF-001A]) separately from the package layout ([IMPL-WF-001B]). Compare the resulting implementation with the [packaged example][impl-typed-resource].

| Change under consideration | Where to start |
| --- | --- |
| Add a field to an existing flat typed resource | Stop ordinary authoring for that target. In review, distinguish historical placement from a newly introduced violation. Disclose excluded coverage and continue supported work. |
| Add an operation file to an existing resource package | Follow its registered receiver across files. The file is new; the Terraform resource is not. Review the operation change. |
| Add a new managed resource next to flat siblings | Confirm that the Terraform type is new. On revisions using per-resource packages, use the [split resource example][impl-typed-resource] under [IMPL-WF-001E] and check new-resource companions under [IMPL-WF-002]. |
| Move an already-typed resource from the service root into its own package | Trace the same Terraform type on both sides. Review [what the move preserves][migration-package-move]; neither a new SDK nor a state upgrade is implied. |
| Convert a packaged untyped managed resource to typed | Reuse its [resource package][impl-typed-resource]. Compare the [registration paths][migration-registration] and behavior before and after. |
| Upgrade an Azure SDK or replace a client | Compare the [effective request targets][migration-target] even when the Terraform SDK, schema and resource files are unchanged. |
| Change the representation of existing state | Compare what the old provider wrote with what the new one can read. See [State Migration Patterns][migration-state] if a transformation is needed. |
| Change previously valid configuration or a user-visible default | Check release compatibility separately from stored state. See [Field Rename Migration][migration-rename] and [IMPL-SCHEMA-019]. |

<a name="migration-package-move"></a>

### Reviewing a flat-to-package typed resource move

Start at the service's **typed** `Resources()` registration. In this example both entries return `azurerm_example` from `ResourceType()`, before and after:

```diff
 func (r Registration) Resources() []sdk.Resource {
     return []sdk.Resource{
-        ExampleResource{},
+        example.Resource{},
     }
 }
```

The old receiver was declared in the service package; the new receiver is declared in `resources/example/`. Both implement the typed SDK. A diff may report one deleted Go file and several added files instead of a rename. Conversely, another package may also declare `Resource`. Neither file status nor a matching Go type name establishes Terraform resource identity. Compare the historical [registration][flat-registration], [flat resource][flat-forwarding-rule] and [acceptance tests][flat-acceptance-tests] with the [resource package in the migration commit][migrated-forwarding-rule].

Once the registrations match, check the destination declarations under [IMPL-WF-001E] separately from behavior. Follow `ModelObject()` through the root model and its nested fields across the whole package. Verify that `r_models.go` contains the accessor and all resource-owned model types, with the types after any imports and before the first function or method. Finding the accessor alone does not establish correct placement.

Compare behavior across the move:

- **Schema and state:** Compare keys, types, defaults, required/optional/computed flags, replacement behavior, validators and [plan-time checks][migration-plan]. Follow model tags and expand/flatten helpers to what is actually written and read. A renamed Go struct or a new `r_models.go` does not itself change stored Terraform state.
- **Public names:** Under [IMPL-SCHEMA-014], match each destination key to its original Terraform path. Keep [legacy abbreviations][schema-names] in moved keys and their model tags. Evaluate any genuinely new field in the same change separately. An intentional [field rename][migration-rename] is not a mechanical migration.
- **Shared helpers:** Map every old caller to its [new helper owner][impl-helpers] under [IMPL-WF-001C]. For example, move a shared expander once and reconnect both Create and Update. Compare omission on Create with removal on Update. If another package still needs the mapping, check its import path before moving the helper into the new resource package.
- **Import, identity, and lifecycle:** Compare accepted IDs, custom import behavior, identity data written on Create and Read, and existing state upgraders where applicable. Trace each supported operation for timeouts, error and not-found handling, polling, update requests, and deletion. Check the behavior even if a method now delegates to a helper.
- **Registration, companions, and tests:** Confirm the managed resource is registered exactly once under its original Terraform name. Check that existing data source and list registrations, where present, still point to the intended types and that their schemas and tests moved with them or remain reachable. Compare the scenarios and assertions, not just test filenames. Moved tests are not evidence that tests passed.

**Expected review outcomes:** A behavior-preserving move alone warrants no finding, state upgrader or retroactive new-resource requirements. Assess helper ownership separately from the move. If the old schema rejects an invalid name and the new schema drops its validator with no equivalent check, report the newly accepted input, not the file split. The upstream example retains its name validator; the dropped check is a counterexample, not a finding about that migration. If the PR intentionally changes behavior as well as layout, assess that change on its own evidence. If the old registration or behavior is unavailable, state what could not be verified rather than assuming parity.

<a name="migration-target"></a>

### Comparing request targets across an SDK change

Under [IMPL-SCHEMA-006B], use the same accepted child ID in both revisions. Suppose the provider uses A and the child belongs to B. In the old SDK the client supplies the subscription. Here the factory selects B and the request builder uses `client.SubscriptionID`:

```go
client := clients.ForSubscription(id.SubscriptionId)
resp, err := client.Get(ctx, id.ResourceGroupName, id.ParentName, id.ChildName)
```

The replacement client uses `id.ID()` as the path. After the same state parse, the equivalent call is:

```go
resp, err := client.Get(ctx, *id)
```

Both excerpts feed the same error and model checks in [managed Read][impl-read-scope]. The following replacement is **not** equivalent:

```go
target := serviceapi.NewChildID(account.From(metadata.Client).SubscriptionId, id.ResourceGroupName, id.ParentName, id.ChildName)
resp, err := client.Get(ctx, target)
```

| Check with provider A and child B | Before | Incorrect replacement | Equivalent replacement |
| --- | --- | --- | --- |
| Create from parent B or import child B | B | B | B |
| Refresh request | B | A | B |
| Parent written on success from the parsed child | B | B | B |
| Unchanged Update and Delete using the saved ID | B | B | B |

The incorrect GET can return a same-named child or clear B on a 404 in A. The reverse mistake also matters: a correct GET in B followed by `NewParentID(providerSubscription, ...)` writes the wrong parent. With both subscriptions set to A, neither error is visible.

If the old client always used A and the change explicitly fixes that redirect, requesting B is a correction, not a regression. Follow the [parent mapping][impl-read-scope] and remaining operations to confirm the fix is complete. A package move that leaves the effective paths and state unchanged does not introduce a scope defect.

<a name="migration-registration"></a>

### Service Registration During Migration

Under [IMPL-WF-001D], compare the effective registrations before and after the change, including generated entries and version gates. Match by Terraform kind and name, not the Go receiver. Check [typed service membership][impl-existing-service] even if the provider lists did not change.

| Requested change | Example for `azurerm_example` |
| --- | --- |
| Layout only, untyped | Keep the `SupportedResources()` key and replace the service-root factory with `example.RegisterResource()`. For a typed move, see the [receiver change][migration-package-move]. |
| Review a conversion left at the service root | Returning `ExampleResource{}` declared at the service root violates [IMPL-WF-001B], even with the right `ResourceType()`. A service registration returning `example.Resource{}` from the child package is valid. |
| Convert an already packaged managed resource | Replace `example.RegisterResource()` with `example.Resource{}` in the same package as shown below. An existing List [binds to the typed parent][impl-list-binding] through `sdk.WrappedResource(Resource{})` rather than the old callback. |

For example, this change to a service's `registration.go` converts only the managed resource `azurerm_example`. The `example` and `other` imports are illustrative resource packages. The typed resource's `ResourceType()` returns the old map key, `azurerm_example`, so the Terraform name is unchanged.

```diff
 func (r Registration) Resources() []sdk.Resource {
     return []sdk.Resource{
+        example.Resource{},
     }
 }

 func (r Registration) SupportedResources() map[string]*pluginsdk.Resource {
     return map[string]*pluginsdk.Resource{
-        "azurerm_example": example.RegisterResource(),
         "azurerm_other":   other.RegisterResource(),
     }
 }
```

Here `azurerm_other` still needs `SupportedUntypedServices()`. A data source with the same Terraform name as the converted resource is a separate registration. Converting that data source would replace `example.RegisterDataSource()` in `SupportedDataSources()` with `example.DataSource{}` in `DataSources()`.

Suppose the resource map is now empty and that data source is the last untyped entry:

- If the lookup remains available only in the current major version, keep the service in `SupportedUntypedServices()`. Empty maps in the next-major mode alone do not establish completion.
- If the lookup disappears without a replacement, restore its registration and gate. Removing the service would hide the omission.
- If the lookup moves to `DataSources()` with the same name and gate, both untyped maps are now empty in every mode. Remove `example.Registration{}` from `SupportedUntypedServices()` in `internal/provider/services.go`. Keep its typed membership and any Framework hooks. Empty methods alone do not register the service.

### Step-by-Step Migration Process

For an explicit **untyped-to-typed SDK conversion**:

- **Establish the baseline:** Locate the original registered resource, schema, lifecycle operations, import behavior, tests, and reference page. Note which optional interfaces or feature settings affect its behavior.
- **Map the implementation:** Use the [model and schema examples][impl-typed-resource] for the destination under [IMPL-WF-001B]. Map the original Terraform schema to the typed model without changing public keys or defaults. Use the existing ID parser/validator and port the original behavior to the [typed CRUD methods][impl-typed-crud], including the overwrite guard and identity writes where applicable.
- **Switch registration and verify parity:** Follow the [SDK conversion example][migration-registration]; retain unrelated registrations. Adapt the existing [acceptance tests][tests-scenarios] without changing the Terraform name or losing coverage. The acceptance test helper is separate from the production receiver; converting the resource does not dictate a new test helper.

<a name="migration-plan"></a>

### Plan checks across a migration

Compare the decisions under [IMPL-SCHEMA-013]. For example, an untyped `CustomizeDiff` reads `diff.GetRawConfig()`. After a typed conversion, the same helper can receive `metadata.ResourceDiff` and keep its direct Plugin SDK access. A package move alone needs no receiver change. Neither move calls for switching to an experimental `metadata.GetRawConfig()` wrapper.

Suppose a check rejects an explicitly empty `name` inside an optional block. An independent check rejects explicit `enabled = false` but accepts omission. Compare both paths after extracting the name check:

| Input | Expected behavior before and after |
| --- | --- |
| Unknown list, null list or empty list | Defer the name check for an unknown list. Skip it for an absent block. Do not index either. |
| Known block with unknown `name` and `enabled = false` | Defer the name decision but report the independent boolean error. |
| Known block with null `name` or `name = ""` | Accept null and reject the explicit empty string. Check the leaf before extracting it, even when the caller already checked the block. |
| Failed targeted lookup | Propagate the diagnostic rather than treating it as an omitted input. |

Trace each caller, including `DiffSuppressFunc` where applicable. A guard in the caller can protect a helper, but not a second caller that bypasses it. Compare what happens on each path, not the number or placement of guards.

For [conditional replacement][impl-replacement] under [IMPL-SCHEMA-020], compare both directions. Converting a one-way replacement to static `ForceNew` changes the reverse plan even if the same final state is possible.

### Migration Validation Checklist

These prompts are for a behavior-preserving conversion, not a release checklist for a change that intentionally alters state or configuration.

**Functionality Verification:**
- [ ] All CRUD operations work correctly
- [ ] Resource import functionality preserved
- [ ] Compared [plan checks][migration-plan] and diagnostics across the move, including any extracted helpers ([IMPL-SCHEMA-013])
- [ ] Error handling maintains same user experience
- [ ] Timeout configurations preserved
- [ ] All schema fields and validation rules maintained

**Testing Verification:**
- [ ] All existing acceptance tests pass
- [ ] Import tests continue to work
- [ ] Error scenario tests function correctly
- [ ] Test configurations require no changes
- [ ] Performance characteristics remain similar

**State Compatibility Verification:**
- [ ] Existing Terraform state works without manual intervention
- [ ] Resource attributes remain accessible
- [ ] Computed values continue to be populated correctly
- [ ] No unexpected ForceNew behaviors introduced

**Documentation Verification:**
- [ ] Resource documentation requires no changes
- [ ] Import syntax remains the same
- [ ] Examples continue to work
- [ ] Attribute descriptions remain accurate

---

## Breaking Change Patterns

<a name="migration-removal"></a>

### Removing a resource or data source

Under [IMPL-SCHEMA-019], suppose `legacy_item` retires in 6.0 but `item` stays available. In the service registration, gate only the retiring type. For example, a typed resource without a successor:

```go
func (Registration) Resources() []sdk.Resource {
    resources := []sdk.Resource{item.Resource{}}
    if !features.SixPointOh() {
        resources = append(resources, legacy_item.Resource{})
    }
    return resources
}
```

Choose the warning on the implementation that the service registers. These are alternative declarations in the retiring package, not methods to combine:

| Registered type | Warning example |
| --- | --- |
| [Typed resource][resource-warning], no successor | `func (Resource) DeprecationMessage() string { return "The azurerm_legacy_item resource is deprecated and will be removed in v6.0." }` |
| Typed resource with a verified replacement | `func (Resource) DeprecatedInFavourOfResource() string { return "azurerm_item" }` |
| [Typed data source][lookup-warning] with a verified replacement | `func (DataSource) DeprecatedInFavourOfDataSource() string { return "azurerm_item" }` on the type gated in `DataSources()` |
| Existing untyped implementation | Set `DeprecationMessage` on the `*pluginsdk.Resource` returned by its factory, as in this [data source][untyped-warning]. |

The linked typed lookup wrapper ignores a resource's `DeprecationMessage()` method and rejects an empty replacement name. Neither demonstrates a working warning for a lookup with no successor.

For an untyped lookup, the equivalent registration fragment keeps the other entries in `sources`:

```go
if !features.SixPointOh() {
    sources["azurerm_legacy_item"] = legacy_item.RegisterDataSource()
}
```

Check the exposed type and warning in current mode and its absence in 6.0. Under [TEST-PATTERN-014], if Azure can still provision the test object, keep the current-mode scenario and skip it only in removal mode. If provisioning has ended, remove that obsolete scenario. A [field rename][migration-rename] instead exercises the replacement in both modes.

<a name="migration-rename"></a>

### Field Rename Migration

These excerpts show the starting and destination shapes, **not** a one-step rename in a minor release. During a next-major transition, the current-major branch can expose both names with mutual conflicts and continue reading the legacy configuration ([IMPL-SCHEMA-019]).
```go
// BEFORE - Generic field name
"scrubbing_rule": {
    Type:     pluginsdk.TypeSet,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "match_variable": {
                Type:     pluginsdk.TypeString,
                Required: true,
            },
        },
    },
},

// AFTER - Descriptive field name
"log_scrubbing_rule": {
    Type:     pluginsdk.TypeSet,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "match_variable": {
                Type:     pluginsdk.TypeString,
                Required: true,
            },
        },
    },
},
```

When the replacement is already available, exercise it in both modes. Only the [compatibility configuration][schema-feature-flags] changes names at the switch ([TEST-PATTERN-014]). If old state also needs transforming, that is a separate migration path ([TEST-PATTERN-013]).

### Schema Flattening Breaking Changes

This example assumes an approved breaking change and a switch that is true exactly when nested entries exist. If users can disable the feature while keeping entries, removing `enabled` loses a choice. A package move or SDK conversion preserves the original paths ([IMPL-SCHEMA-011]).

**Before Flattening (v3.x):**
```hcl
resource "azurerm_{{RESOURCE_SLUG}}" "example" {
  name = "example"

    {{WRAPPER_BLOCK_NAME}} {
    enabled = true

        {{LEGACY_NESTED_BLOCK_NAME}} {
            {{FIELD_NAME}} = "{{ENUM_VALUE}}"
    }
  }
}
```

**After Flattening (v4.x):**
```hcl
resource "azurerm_{{RESOURCE_SLUG}}" "example" {
  name = "example"

    {{NEW_NESTED_BLOCK_NAME}} {
        {{FIELD_NAME}} = "{{ENUM_VALUE}}"
  }
}
```

---

## Version Compatibility

Check the target provider checkout, not a version-number table. For example, `sdk.ResourceWithStateMigration` belongs to AzureRM's `internal/sdk`, not to a particular Terraform Plugin SDK minor version. The service registration shows which models coexist; the checked-in dependencies show which Azure client and helper APIs are available.

---

## Upgrade Procedures

<a name="migration-state"></a>

### State Migration Patterns

When adding version 2 to a typed resource already at version 1, keep the original step. Each key identifies the version to **read** ([IMPL-SCHEMA-018]):

```go
func (r Resource) StateUpgraders() sdk.StateUpgradeData {
    return sdk.StateUpgradeData{
        SchemaVersion: 2,
        Upgraders: map[int]pluginsdk.StateUpgrade{
            0: migration.ResourceV0ToV1{},
            1: migration.ResourceV1ToV2{},
        },
    }
}
```

State at 0 traverses both steps. State at 1 runs only the second. Compare [typed registration][upgrade-typed] with an [untyped factory][upgrade-untyped] using the same helper. Its [historical schema][upgrade-schema] preserves the string elements and hash of each set; its [upgrade function][upgrade-id] normalizes the stored ID without changing user configuration ([IMPL-SCHEMA-006]). For each supported path, see the [upstream walkthrough][state-migrations] and [TEST-PATTERN-013].

**Existing direct Plugin SDK registration.** Suppose [legacy migration][upgrade-legacy] already converts version 0 flatmap state to version 1. The first direct `StateUpgrader` can then start at 1 and convert to 2. Check both starting states before reporting a gap. This does not permit omitting key 0 from the AzureRM helper above.

<a name="migration-communication"></a>

### Breaking Change Communication

In a next-major field rename, the upgrade guide explains what to change in an existing configuration; the reference page describes the supported field ([DOCS-DEPR-001], [DOCS-DEPR-002]). The [upstream breaking-change guide][breaking-changes] shows both treatments. The [provider changelog contract](../../contracts/provider-changelog.md) determines whether a source-branch entry is required.

**Historical upgrade-guide format (illustrative field rename):**
````markdown
# Upgrading to 4.0

## {{RESOURCE_LABEL}} Changes

### Field Rename: `{{OLD_FIELD_NAME}}` → `{{NEW_FIELD_NAME}}`

**Before (v3.x):**
```hcl
resource "azurerm_{{RESOURCE_SLUG}}" "example" {
  {{OLD_FIELD_NAME}} {
    {{FIELD_NAME}} = "{{ENUM_VALUE}}"
  }
}
```

**After (v4.x):**
```hcl
resource "azurerm_{{RESOURCE_SLUG}}" "example" {
  {{NEW_FIELD_NAME}} {
    {{FIELD_NAME}} = "{{ENUM_VALUE}}"
  }
}
```

**Migration Steps:**
1. Replace `{{OLD_FIELD_NAME}}` with `{{NEW_FIELD_NAME}}` in your configuration.
2. Run `terraform plan` to verify changes
3. Apply the configuration
````

### Common Migration Pitfalls

**1. Schema Mismatch Issues**
```go
// Problem: tfschema tag doesn't match schema key
type BadModel struct {
    Name string `tfschema:"resource_name"` // Wrong: should be "name"
}

// Solution: Ensure tfschema tags exactly match schema keys
type GoodModel struct {
    Name string `tfschema:"name"` // Correct: matches schema key
}
```

**2. Import Conflict Detection**

Changing `tf.ImportAsExistsError(...)` to `metadata.ResourceRequiresImport(...)` converts the error, not the guard. Compare the [untyped][impl-untyped-resource] and [typed][impl-typed-crud] Create examples: both skip the import-only GET when overwrite is enabled.

**3. State Management**

Trace the [last writer for each key][impl-state-writes] under [IMPL-WF-001C]. Moving `d.Set("configuration", blocks)` to a checked `metadata.ResourceData.Set` can preserve a legacy mapping outside the typed model. Adding a matching model tag without populating that field lets `Encode` erase the block. Compare a populated block, one with zero-valued children and a missing block after refresh.

### Post-Migration Verification

**Migration Success Checklist:**
- [ ] All tests pass with new implementation
- [ ] Import functionality preserved
- [ ] State compatibility maintained
- [ ] Documentation updated
- [ ] Performance benchmarks within acceptable range
- [ ] No breaking changes to user configurations (unless intentional)

Reverting Go code does not reverse a state upgrade. For manual verification, use a disposable state produced by the previous provider version; do not test downgrades against already-upgraded production state.

---

<!-- Contract Rule References -->

[DOCS-DEPR-001]: ../../rules/documentation/DOCS-DEPR.md#docs-depr-001
[DOCS-DEPR-002]: ../../rules/documentation/DOCS-DEPR.md#docs-depr-002
[IMPL-SCHEMA-006]: ../../rules/implementation/IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-006B]: ../../rules/implementation/IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-SCHEMA-011]: ../../rules/implementation/IMPL-SCHEMA-011.md#impl-schema-011
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-014]: ../../rules/implementation/IMPL-SCHEMA-014.md#impl-schema-014
[IMPL-SCHEMA-018]: ../../rules/implementation/IMPL-SCHEMA-018.md#impl-schema-018
[IMPL-SCHEMA-019]: ../../rules/implementation/IMPL-SCHEMA-019.md#impl-schema-019
[IMPL-SCHEMA-020]: ../../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-WF-001A]: ../../rules/implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ../../rules/implementation/IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001D]: ../../rules/implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-001E]: ../../rules/implementation/IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002]: ../../rules/implementation/IMPL-WF-002.md#impl-wf-002
[TEST-PATTERN-013]: ../../rules/testing/TEST-PATTERN-013.md#test-pattern-013
[TEST-PATTERN-014]: ../../rules/testing/TEST-PATTERN-014.md#test-pattern-014

<!-- Internal Section Anchors -->

[migration-package-move]: #migration-package-move
[migration-plan]: #migration-plan
[migration-registration]: #migration-registration
[migration-rename]: #migration-rename
[migration-state]: #migration-state
[migration-target]: #migration-target

<!-- Cross-Document Section Anchors -->

[impl-existing-service]: ./implementation-guide.md#impl-existing-service
[impl-helpers]: ./implementation-guide.md#impl-helpers
[impl-list-binding]: ./implementation-list.md#impl-list-binding
[impl-read-scope]: ./implementation-read.md#impl-read-scope
[impl-replacement]: ./implementation-diff.md#impl-replacement
[impl-state-writes]: ./implementation-mapping.md#impl-state-writes
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-typed-resource]: ./implementation-guide.md#impl-typed-resource
[impl-untyped-resource]: ./implementation-guide.md#impl-untyped-resource
[schema-feature-flags]: ./schema-transitions.md#schema-feature-flags
[schema-names]: ./schema-naming.md#schema-names
[tests-scenarios]: ../testing/testing-scenarios.md#tests-scenarios

<!-- External Sources and Examples -->

[breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[flat-acceptance-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2d17425cbcff095afc6e9151b1f69e751c78cb8e/internal/services/privatednsresolver/private_dns_resolver_forwarding_rule_resource_test.go
[flat-forwarding-rule]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2d17425cbcff095afc6e9151b1f69e751c78cb8e/internal/services/privatednsresolver/private_dns_resolver_forwarding_rule_resource.go
[flat-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2d17425cbcff095afc6e9151b1f69e751c78cb8e/internal/services/privatednsresolver/registration.go
[lookup-warning]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_data_source.go#L62-L75
[migrated-forwarding-rule]: https://github.com/hashicorp/terraform-provider-azurerm/tree/e1ae45f2b80f61531a6fa2cbfecd91c40667b2be/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule
[resource-warning]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L152-L171
[state-migrations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-state-migrations.md
[untyped-warning]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/springcloud/resources/spring_cloud_app/data_source.go#L15-L24
[upgrade-id]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/applicationinsights/resources/application_insights_api_key/migration/api_key_v1_to_v2.go#L22-L38
[upgrade-legacy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L569-L610
[upgrade-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/applicationinsights/resources/application_insights_api_key/migration/api_key_v0_to_v1.go#L54-L70
[upgrade-typed]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appconfiguration/resources/app_configuration_key/r_read.go#L127-L135
[upgrade-untyped]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/applicationinsights/resources/application_insights_api_key/resource.go#L26-L30

<!-- MIGRATION-GUIDE-EOF -->
