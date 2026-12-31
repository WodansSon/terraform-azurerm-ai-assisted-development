# Terraform AzureRM Provider Implementation Guide


This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-GUIDE-EOF` as the final marker. Stop if either check fails.

Rules:
- Treat the implementation contract as the authoritative compliance layer for `internal/**/*.go` work.
- Use this guide for worked examples, implementation patterns, templates, and AzureRM-specific heuristics.
- Do not treat this file as a second independent compliance source.
- If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.

Practical split:
- Contract: defines what is compliant.
- This file: explains how to implement compliant provider code efficiently.
- Skill/routing: define workflow behavior while consuming the contract and companion guides.

For exact compliance behavior, use the implementation contract as the source of truth for:

- precedence and conflict resolution
- evidence requirements
- implementation workflow rules
- schema, PATCH, error, testing, and code-clarity rule families

Use the [`resource-implementation`](../../skills/resource-implementation/SKILL.md) skill for procedural workflow behavior such as implementation-session checklists, quick implementation anchors, and end-to-end implementation sequencing.


Workflow note:

- [`resource-implementation`](../../skills/resource-implementation/SKILL.md) owns the implementation-session playbook and quick implementation anchors
- this guide stays focused on companion patterns, worked examples, and implementation heuristics

## Implementation Patterns

### Implementation Approach Overview

For new ordinary managed resources and data sources, [IMPL-WF-001] requires the AzureRM Typed SDK. It wraps the Terraform Plugin SDK; it is not the Terraform Plugin Framework. List resources, ephemeral resources, Actions and functions have their own interfaces.

#### **Typed Implementation**
- Uses `internal/sdk` with `sdk.Resource` or `sdk.DataSource`
- Employs receiver methods on resource/data source structs
- Features structured state management with `tfschema` tags
- Provides enhanced error handling and logging through metadata

#### **Untyped Implementation (Maintenance)**
- Uses Plugin SDK callbacks for the supported operations
- Employs direct schema manipulation and `d.Set()`/`d.Get()` patterns
- Features traditional error handling and state management

<a name="impl-model"></a>

### Implementation Model Identification

Apply [IMPL-WF-001A] in the [implementation contract](../../contracts/implementation.md) to each entry returned by the service or provider. Follow factories to the receiver and its methods across files. For example, both a typed resource and a data source can have `Read() sdk.ResourceFunc` in the same package.

| Surface | Registration or declaration to follow | Operation to inspect |
| --- | --- | --- |
| Managed resource | `Resources()` → `sdk.Resource`, or `SupportedResources()` → Plugin SDK callbacks | Create, Read, Delete; Update when supported (`sdk.ResourceWithUpdate` for typed resources) |
| Data source | `DataSources()` → `sdk.DataSource`, or `SupportedDataSources()` → Plugin SDK callbacks | Read using lookup arguments, returning computed attributes |
| List resource | `ListResources()` → `sdk.FrameworkListWrappedResource` | `List` and, when implemented, `ListResourceConfigSchema`; follow the wrapped parent separately |
| Ephemeral resource | `EphemeralResources()` → factory → `sdk.EphemeralResource` | `Metadata`, `Configure`, `Schema` and `Open`; check for optional Renew or Close |
| Action | `Actions()` → factory → `sdk.Action` | `Metadata`, `Configure`, `Schema` and `Invoke` |
| Provider-defined function | Provider `Functions()` → factory → `function.Function` under `internal/provider/function/` | `Metadata` names it, `Definition` describes the signature and `Run` evaluates it |

<a name="impl-registration"></a>

#### Provider registration

For [IMPL-WF-001D], start at `internal/provider/services.go` and follow the **returned** registrations. On current AzureRM:

| Provider path | What reaches the provider |
| --- | --- |
| `provider.go` via `SupportedTypedServices()` | `Resources()` and `DataSources()` keyed by `ResourceType()`. The list includes `autoRegisteredTypedServices()` from `services_gen.go`. |
| `provider.go` via `SupportedUntypedServices()` | `SupportedResources()` and `SupportedDataSources()` map keys, checked against the corresponding typed entries. |
| `framework/provider.go` via `SupportedFrameworkServices()` | `FrameworkResources()`, `FrameworkDataSources()` and `ListResources()` supply wrappers. `Actions()` and `EphemeralResources()` supply factories. |
| `framework/provider.go` via `Functions()` | Function factories directly, without a service entry. |

<a name="impl-existing-service"></a>

##### Ordinary resources and data sources in an existing service

Suppose `SupportedResources()` maps `azurerm_service_name` to `service_name.RegisterResource()` in `resources/service_name/`. A new same-name lookup uses `service_name.DataSource{}` under [IMPL-WF-001], not a callback in `SupportedDataSources()`. Keep the managed resource untyped. Check what `SupportedTypedServices()` returns under [IMPL-WF-001D]:

| Existing registration | Change for the new lookup |
| --- | --- |
| Handwritten typed entry | Add the receiver to `DataSources()`. Keep the existing entries and both service registrations if mixed. |
| Typed via `autoRegisteredTypedServices()` | Add the receiver to `DataSources()` without adding a handwritten service entry or editing `services_gen.go`. |
| Untyped only | Complete the typed interface as shown below and add the existing service to `SupportedTypedServices()` in `internal/provider/services.go`. Keep `SupportedUntypedServices()` and the existing callbacks. |

For the untyped-only case, reuse `Registration`, `Name()` and `WebsiteCategories()` in `registration.go`. If neither typed method exists, add:

```go
var _ sdk.TypedServiceRegistration = Registration{}

func (Registration) DataSources() []sdk.DataSource {
	return []sdk.DataSource{service_name.DataSource{}}
}

func (Registration) Resources() []sdk.Resource {
	return []sdk.Resource{}
}
```

For a first typed managed resource with a new name instead, return its receiver from `Resources()` and leave `DataSources()` empty if there are no typed lookups. Adding a field to an existing untyped implementation needs neither change.

For an existing type, follow the [migration examples][migration-registration]. Converting the last untyped resource does not end untyped registration if a data source still needs it. Converting the last untyped type removes the service from `SupportedUntypedServices()`, not from the typed or Framework lists.

<a name="impl-framework-services"></a>

##### Framework registration alongside ordinary resources

For a service's first List, ephemeral resource or Action, check `SupportedFrameworkServices()` in `internal/provider/services.go`. If absent, add the service there and complete `sdk.FrameworkServiceRegistration`, returning empty results for unused hooks. If already present, add the entry to the matching hook, preserving the other entries. An empty hook does not need a second service registration.

An untyped parent can keep its `SupportedResources()` entry while its service adds a [List bound to that parent][impl-list-binding] and an Action. These are the two populated hooks in `registration.go`, not the complete `sdk.FrameworkServiceRegistration`:

```go
func (Registration) ListResources() []sdk.FrameworkListWrappedResource {
	return []sdk.FrameworkListWrappedResource{item.ListResource{}}
}

func (Registration) Actions() []func() action.Action {
	return []func() action.Action{example_item_restart.RegisterAction}
}
```

Compare three registrations of the same service under [IMPL-WF-001D]:

| Effective registration | Review outcome |
| --- | --- |
| Only `SupportedUntypedServices()` returns the service. Both hooks above exist. | Neither hook runs. Add the service to `SupportedFrameworkServices()` and satisfy its full interface, returning empty results for unused hooks. Keep the untyped parent. |
| The service is in both collections and `autoRegisteredTypedServices()` supplies a typed data source with the parent's name. | Valid. The managed resource, List and data source are different kinds. Do not add a handwritten typed entry. |
| The typed `Resources()` also returns the same managed key as `SupportedResources()` in the same mode. | Duplicate. The provider rejects the second registration. For a conversion, remove the old resource entry while retaining any other untyped resources and data sources. |

A [provider-defined function][impl-functions] bypasses service registration entirely.

<a name="impl-ephemeral"></a>

##### Ephemeral resource registration

Suppose a service already exposes `azurerm_example_item` as a managed resource and a data source. Keep both registrations. After checking [Framework membership][impl-framework-services], add the first ephemeral factory in `registration.go` under [IMPL-WF-004]. Unlike the List above, the provider passes the function itself to the Framework:

```go
func (Registration) EphemeralResources() []func() ephemeral.EphemeralResource {
	return []func() ephemeral.EphemeralResource{
		example_item.NewItemEphemeralResource,
	}
}
```

In `resources/example_item/ephemeral.go`, the factory returns a fresh receiver. This excerpt shows the registration and configuration methods; `Schema` and `Open` belong to the same implementation.

```go
var _ sdk.EphemeralResource = &ItemEphemeralResource{}

func NewItemEphemeralResource() ephemeral.EphemeralResource {
	return &ItemEphemeralResource{}
}

type ItemEphemeralResource struct {
	sdk.EphemeralResourceMetadata
}

func (e *ItemEphemeralResource) Metadata(_ context.Context, _ ephemeral.MetadataRequest, resp *ephemeral.MetadataResponse) {
	resp.TypeName = "azurerm_example_item"
}

func (e *ItemEphemeralResource) Configure(_ context.Context, req ephemeral.ConfigureRequest, resp *ephemeral.ConfigureResponse) {
	e.Defaults(req, resp)
}
```

If a different factory returns a receiver declared at the service root, stop work on that flat target, not on `example_item`. Do not suggest a managed resource migration. In review, compare the receiver's package on both sides: moving it to the service root introduces a violation; editing its existing service registration does not.

The Framework calls the factory to discover the name and stores the factory, not the instance. A second ephemeral factory advertising `azurerm_example_item` would collide even in another service.

For an open request, the Framework calls `Configure` before `Open` and stops on configuration errors. Here `Open` uses `serviceclient.From(e.Client).ItemsClient`. A value receiver on `Configure` would set the client on a copy and leave `Open` without it. Absent provider data during validation is normal.

**Optional lifecycle:** Reading an existing value ends with `Open`. For an illustrative renewable lease, `Open` instead returns the result and schedules `Renew`. Add `Close` only if the provider owns something it must release. A temporary object requiring cleanup but no renewal needs the private ID and `Close`, not a timer.

Suppose this service returns a positive, non-secret numeric lease ID and a verified next renewal time before expiry. At the end of `Open`, store the ID as JSON in Framework private data, not on the receiver:

```go
resp.Diagnostics.Append(resp.Private.SetKey(ctx, "lease_id", []byte(strconv.FormatInt(lease.ID, 10)))...)
if resp.Diagnostics.HasError() {
	return
}
resp.RenewAt = lease.RenewAt
```

Here both hooks apply. The configured service helpers renew the same lease or release only that lease. `renew` returns the next service-supplied renewal time without changing the result data: `Renew` cannot replace the value returned by `Open`. The Framework carries private data forward when the ID is unchanged.

```go
var _ sdk.EphemeralResourceWithRenew = &LeaseResource{}
var _ sdk.EphemeralResourceWithClose = &LeaseResource{}

func leaseID(raw []byte, diags diag.Diagnostics) (int64, diag.Diagnostics) {
	if diags.HasError() {
		return 0, diags
	}
	id, err := strconv.ParseInt(string(raw), 10, 64)
	if err != nil || id <= 0 {
		diags.AddError("internal-error", "missing or invalid private lease ID")
	}
	return id, diags
}

func (e *LeaseResource) Renew(ctx context.Context, req ephemeral.RenewRequest, resp *ephemeral.RenewResponse) {
	id, diags := leaseID(req.Private.GetKey(ctx, "lease_id"))
	resp.Diagnostics.Append(diags...)
	if resp.Diagnostics.HasError() {
		return
	}
	next, err := e.renew(ctx, id)
	if err != nil {
		resp.Diagnostics.AddError("Renewing lease", "could not renew the lease")
		return
	}
	resp.RenewAt = next
}

func (e *LeaseResource) Close(ctx context.Context, req ephemeral.CloseRequest, resp *ephemeral.CloseResponse) {
	id, diags := leaseID(req.Private.GetKey(ctx, "lease_id"))
	resp.Diagnostics.Append(diags...)
	if resp.Diagnostics.HasError() {
		return
	}
	if err := e.release(ctx, id); err != nil {
		resp.Diagnostics.AddError("Releasing lease", "could not release the lease")
	}
}
```

Use Framework `diag` here. If opening fails after acquiring an owned object, handle cleanup on that failure path rather than assuming Terraform will call `Close`.

<a name="impl-actions"></a>

##### Action registration

For a new `azurerm_example_item_restart` Action, [IMPL-WF-004A] gives `actions/example_item_restart/` and `package example_item_restart`. The [service hook above][impl-framework-services] returns `example_item_restart.RegisterAction` without calling it. In `action.go`, the factory returns the receiver that implements `Schema` and `Invoke`:

```go
package example_item_restart

type Action struct {
	sdk.ActionMetadata
}

var _ sdk.Action = &Action{}

func RegisterAction() action.Action {
	return &Action{}
}

func (a *Action) Metadata(_ context.Context, _ action.MetadataRequest, resp *action.MetadataResponse) {
	resp.TypeName = "azurerm_example_item_restart"
}

func (a *Action) Configure(ctx context.Context, req action.ConfigureRequest, resp *action.ConfigureResponse) {
	a.Defaults(ctx, req, resp)
}
```

In this example, `Invoke` obtains `serviceclient.From(a.Client).ItemsClient` from the configured receiver. The service does not need a second registration or a new client just because the operation is an Action.

Compare the package with the intended public name separately from checking what Terraform can invoke:

| Change | Review outcome |
| --- | --- |
| A new `example_restart_item` package exposes the intended `azurerm_example_item_restart`. | Recommend `example_item_restart` as a non-blocking Observation. Keep the public name. |
| A fix changes `Invoke` in that already shipped package. | No package naming finding. |
| The new factory advertises another Action's type instead. | Blocking registration defect. Correct `Metadata`, not the package carrying the intended name. |

Exercise `action "azurerm_example_item_restart"` in `action_test.go` and document it under `website/docs/actions/`. A trigger supported in Terraform 1.14 can use that gate. An invocation using `before_destroy`, `caller` or `on_failure` needs Terraform 1.16.

<a name="impl-functions"></a>

##### Provider-defined function registration

Suppose `provider::azurerm::example_resource_label("item", "blue")` should return `"item:blue"`. Under [IMPL-WF-005], implement `internal/provider/function/example_resource_label.go` in the shared function package:

```go
package function

import (
	"context"

	"github.com/hashicorp/terraform-plugin-framework/function"
)

type ExampleResourceLabelFunction struct{}

var _ function.Function = ExampleResourceLabelFunction{}

func NewExampleResourceLabelFunction() function.Function {
	return &ExampleResourceLabelFunction{}
}

func (ExampleResourceLabelFunction) Metadata(_ context.Context, _ function.MetadataRequest, resp *function.MetadataResponse) {
	resp.Name = "example_resource_label"
}

func (ExampleResourceLabelFunction) Definition(_ context.Context, _ function.DefinitionRequest, resp *function.DefinitionResponse) {
	resp.Definition = function.Definition{
		Summary:             "example_resource_label",
		Description:         "Takes a resource kind and a name and joins them with a colon.",
		MarkdownDescription: "Takes a resource kind and a name and joins them with a colon.",
		Parameters: []function.Parameter{
			function.StringParameter{
				Name:                "kind",
				Description:         "Resource kind.",
				MarkdownDescription: "Resource kind.",
			},
			function.StringParameter{
				Name:                "name",
				Description:         "Resource name.",
				MarkdownDescription: "Resource name.",
			},
		},
		Return: function.StringReturn{},
	}
}

func (ExampleResourceLabelFunction) Run(ctx context.Context, req function.RunRequest, resp *function.RunResponse) {
	var kind, name string
	resp.Error = req.Arguments.Get(ctx, &kind, &name)
	if resp.Error != nil {
		return
	}

	resp.Error = resp.Result.Set(ctx, kind+":"+name)
}
```

In `internal/provider/framework/provider.go`, add `providerfunction.NewExampleResourceLabelFunction` to the slice returned by `Functions()`. Here `providerfunction` aliases the provider's `internal/provider/function` package. Keep the existing factories. The entry is the constructor, not a call to it:

```go
func (p *azureRmFrameworkProvider) Functions(_ context.Context) []func() function.Function {
	return []func() function.Function{
		providerfunction.NewExampleFunction,
		providerfunction.NewExampleResourceLabelFunction,
	}
}
```

Under [IMPL-WF-005], a best-effort conversion might start `Takes a label and attempts to normalise its casing.` A parameterless function might say `Returns the default label.` Keep an existing `Parses a label and returns its components.` when fixing unrelated code.

`Metadata` supplies the lookup key. Changing the filename or `Definition.Summary` cannot fix a duplicate name. A local parser can implement a pure transformation; fetching the current label from Azure cannot. If evaluation fails, set `resp.Error` with `function.NewFuncError` using a safe message and return before setting a result.

In `example_resource_label_test.go`, use `resource.UnitTest` with the Framework provider factory and a Terraform 1.8 gate under [TEST-WF-005]. Assert the output of the call above, not just that both arguments were accepted. Reversing the two strings still type-checks but produces `"blue:item"`. Update the [function page][docs-functions] manually and check any existing Terraform examples against the signature and behavior.

<a name="impl-new-service"></a>

##### New service registration and TeamCity

Suppose `{{SERVICE_NAME}}` needs its first API client and Terraform data source. Under [IMPL-WF-001D], split the work by what each PR delivers:

- **API onboarding PR:** In `registration.go`, implement `sdk.TypedServiceRegistration` with `Name()`, `WebsiteCategories()` and empty `Resources()` and `DataSources()`. Register the service through `SupportedTypedServices()`. In `client/client.go`, [configure the SDK client][impl-clients]. In this handwritten example, add the import, `Client` field and initialization in `Build` in `internal/clients/client.go`, propagating any constructor error. Generate and verify the outputs below. The provider can now supply the client but does not expose the lookup.
- **Feature PR after merge:** Add the [typed lookup][impl-data-sources] to `DataSources()` with its tests and documentation. Regenerate outputs affected by the new type name. For a Framework operation, check the separate Framework path above.

**Registration only:** If the request is just to enable TeamCity builds, register the empty service and its metadata, then generate and verify the service outputs. No Azure operation needs a client yet. Reuse that registration when onboarding the API; do not add a second provider entry.

TeamCity discovers builds from `generated/services.kt`, not from `.teamcity/components/settings.kt`. For example, given `"example" to "Example Service"`, leave `settings.kt` unchanged when the defaults work. If a verified test constraint requires serial execution, add `"example" to testConfiguration(parallelism = 1)` to `serviceTestConfigurationOverrides`. Use the package key, not `"Example Service"`. For regional restrictions, set `locationOverride` using verified test locations and rotation settings. An override cannot register a missing service. `make teamcity-test` checks the configuration, not Azure acceptance behavior.

<a name="impl-generation"></a>

##### Generation inputs and outputs

Under [IMPL-WF-001D], start with the checkout's `GNUmakefile`. On this revision `make generate` removes selected outputs before running `go generate` in this order:

| Target | Inputs and expected results |
| --- | --- |
| `./internal/clients/` | `generator-client-providers` reads aggregate fields in `client.go` and `client_gen.go`. For an external SDK field type, the constructor assignment identifies the local package. Match the interface and helper in `internal/services/{{SERVICE_NAME}}/client/provider_gen.go` to the getter in `internal/clients/provider_gen.go`. Check [initialization][impl-clients] separately. |
| `./internal/services/...` | Follow each affected directive. Check [Resource Identity tests][tests-identity] and any rewritten flags under [TEST-PATTERN-019]. An existing legacy `generator-resource-id` directive produces a parser, validator and tests for both. Removing a required directive can leave stale files visible until regeneration deletes them. |
| `./internal/provider/` | `generator-services` reads the effective typed and untyped service lists, not the Framework list. Generated membership in `internal/provider/services_gen.go` is an input, just like the aggregate `client_gen.go` above. Neither is recreated by this target. |

Compare the four service outputs separately:

- `.teamcity/components/generated/services.kt`: package key to `Name()`, after deduplication by display name and package exclusions.
- `website/allowed-subcategories`: distinct `WebsiteCategories()` values. Reusing an existing category adds no line.
- `.github/labeler-pull-request-triage.yml`: package paths grouped by `AssociatedGitHubLabel()` where implemented. An empty service can already contribute a path.
- `.github/labeler-issue-triage-generated.yml`: resource and data source names grouped into matchers. Even for an empty service, check the full label group before deciding whether the matcher changes. The similarly named `labeler-issue-triage.yml` holds static labels.

For example, a label covers `azurerm_example_item_one` and `azurerm_example_item_two` with `azurerm_example_item_`. Adding `azurerm_example_item_three` leaves that matcher correct. Adding `azurerm_example_group` widens the prefix to `azurerm_example_` if no other label overlaps. Check the generator's prefix and collision handling across labels, not whether the new name appears literally. Neither addition alone changes the service's package path, display name or categories.

For authorized generation, compare tracked and untracked paths before and after, including deletions. If the cleanup could overwrite existing work, stop before running it. `make gencheck` runs `make generate` first, then `git diff --exit-code` against the index. Unrelated unstaged edits can fail the check; a new untracked file can escape it. Neither command is a read-only review check. For [function documentation][docs-functions], follow [DOCS-FUNC-001] instead.

<a name="impl-typed-resource"></a>

### Typed Resource Structure Pattern

First identify the SDK model ([IMPL-WF-001A]), then select the package layout under [`IMPL-WF-001B`][IMPL-WF-001B]. The service's `registration.go` owns `Resources()`; follow its entry to the receiver that implements the resource.

<a name="impl-flat-resources"></a>

#### Distinguish service registration from a flat target

Suppose the service registers `service_name.Resource{}` from the resource package, an [untyped factory][impl-untyped-resource] from another resource package and a lookup implemented at the service root. For a field change across all three, maintain the two resources in their respective SDKs. Under [IMPL-WF-001B], stop only the flat lookup and explain the excluded work. Do not suggest a managed resource migration for it. If the factory cannot be traced, identify the missing evidence rather than inferring layout from the registration file.

<a name="impl-resource-package"></a>

#### New or migrated typed resource: use the resource package

For a new typed `azurerm_service_name`, use the package below. A [conversion from packaged untyped][migration-registration] uses the same destination without creating another directory.

Here `Resources()` contains `service_name.Resource{}`. The service imports the child package; the child does not import the service root. If the task is instead to add `enabled` to an existing split resource, follow `(r Resource)` **within that package**: add the field to the model and schema, write it in Create and Update, flatten it on Read, and extend the same resource's tests.

```text
internal/services/service/
  registration.go                 Resources(): service_name.Resource{}
  resources/service_name/         package service_name
    resource.go                   Resource, ResourceType, Description, IDValidationFunc, Identity
    r_models.go                   ServiceNameResourceModel, ModelObject
    r_schema.go                   Arguments, Attributes, typed CustomizeDiff (if needed)
    r_customizediff.go            extracted plan checks (if needed)
    r_create.go                   Create and Create-only helpers
    r_read.go                     Read and Read-only helpers
    r_update.go                   Update (if supported)
    r_delete.go                   Delete
    r_expand.go                   mappings shared by Create and Update
    r_flatten.go                  mappings shared by Read and List
    resource_test.go              package service_name_test; resource lifecycle and import tests
    data_source.go                data source and its Read (when present)
    data_source_test.go
    list.go                       separately registered list resource (when present)
    list_test.go
```

Compare the [same Terraform resource in its migrated package][migrated-forwarding-rule] and its [service registration][migrated-registration]. Under [IMPL-WF-001E], even a replacement-only resource with one state field uses `r_models.go` and `r_schema.go`. It omits `r_update.go`, not the model file. For applicable identity and list obligations see [IMPL-WF-002].

**`resource.go`**:

```go
//go:generate go run ../../../../tools/generator-tests resourceidentity

type Resource struct{}

var (
    _ sdk.ResourceWithUpdate   = Resource{}
    _ sdk.ResourceWithIdentity = Resource{}
)

func (r Resource) ResourceType() string {
    return "azurerm_service_name"
}

func (r Resource) Description() string {
    return "Manages a Service Name."
}

func (r Resource) IDValidationFunc() pluginsdk.SchemaValidateFunc {
    return servicenametype.ValidateServiceNameID
}

func (r Resource) Identity() resourceids.ResourceId {
    return &servicenametype.ServiceNameId{}
}
```

The directive above is relative to the resource package. See [generated Resource Identity tests][tests-identity] for how the generator reads this declaration.

**`r_models.go`** — Follow `ModelObject()` to the root model and trace its fields to the nested models, regardless of their original files or declaration order. Place all resource-owned model types here after any imports and before the first function or method. Preserve their fields, types and `tfschema` tags. Reference shared types from their existing owner.

```go
type ServiceNameResourceModel struct {
    Name          string            `tfschema:"name"`
    ResourceGroup string            `tfschema:"resource_group_name"`
    Location      string            `tfschema:"location"`
    Enabled       bool              `tfschema:"enabled"`
    Tags          map[string]string `tfschema:"tags"`
    Endpoint      string            `tfschema:"endpoint"`
}

func (r Resource) ModelObject() any {
    return &ServiceNameResourceModel{}
}
```

**`r_schema.go`**:

The resource examples below assume the service already provides `validate.ServiceName` for the accepted name format. Check the target's constraints before reusing a validator ([IMPL-SCHEMA-003]).

```go
func (r Resource) Arguments() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "name": {
            Type:         pluginsdk.TypeString,
            Required:     true,
            ForceNew:     true,
            ValidateFunc: validate.ServiceName,
        },
        "resource_group_name": commonschema.ResourceGroupName(),
        "location": commonschema.Location(),
        "enabled": {
            Type:     pluginsdk.TypeBool,
            Optional: true,
            Default:  false,
        },
        "tags": commonschema.Tags(),
    }
}

func (r Resource) Attributes() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "endpoint": {
            Type:     pluginsdk.TypeString,
            Computed: true,
        },
    }
}
```

<a name="impl-update-support"></a>

#### Matching Update to the registered resource

**In-place changes.** In the [split resource example][impl-resource-package], `enabled` and `tags` can change in place. The assertion `_ sdk.ResourceWithUpdate = Resource{}` checks the same value type the service registers. The [Update method][impl-typed-crud] handles both changes. Under [IMPL-SCHEMA-020], even one supported direction of a [conditional replacement][impl-replacement] needs an Update path.

**Replacement only.** In a different identity-enabled resource, suppose `name` is the only argument and `endpoint` is computed-only. Keep the identity declaration and Create, Read and Delete. There is no Update method or Update assertion:

```go
var _ sdk.ResourceWithIdentity = Resource{}

func (r Resource) Arguments() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "name": {
            Type:         pluginsdk.TypeString,
            Required:     true,
            ForceNew:     true,
            ValidateFunc: validate.ServiceName,
        },
    }
}
```

**Existing pointer receiver.** Suppose an existing `item` package implements `Update()` only on `*Resource`. Its only mutable argument is an `Optional` + `Computed` mode. Omission can retain `Standard`, but changing it explicitly to `Premium` plans an in-place update. The service registers the pointer:

```go
func (Registration) Resources() []sdk.Resource {
    return []sdk.Resource{&item.Resource{}}
}
```

Registering `item.Resource{}` instead can still compile when the base methods use value receivers. Even `var _ sdk.ResourceWithUpdate = (*Resource)(nil)` would still pass in the resource package, but the wrapper would not install Update for that value. The SDK can accept this schema and then reject the `Premium` apply. Conversely, under [IMPL-WF-001A] the correctly registered pointer works without an explicit assertion.

<a name="impl-update-inputs"></a>

#### Decoding typed Update inputs

**Direct decode.** The [typed Update below][impl-typed-crud] decodes the full resource model and uses `model.Enabled` and `model.Tags` for the corresponding changes. Under [IMPL-WF-001C], checking a decode and then reading both ordinary values again with `Get` would discard the result.

**Shared partial model.** Two resources have different Create inputs but share these mutable settings. Their full models still describe their respective resources. The existing Update helper needs only the planned tier and enabled flag:

```go
type SettingsUpdateModel struct {
    Tier    string `tfschema:"tier"`
    Enabled bool   `tfschema:"enabled"`
}

func updateInputs(metadata sdk.ResourceMetaData) (SettingsUpdateModel, error) {
    var model SettingsUpdateModel
    if err := metadata.Decode(&model); err != nil {
        return SettingsUpdateModel{}, fmt.Errorf("decoding: %+v", err)
    }
    return model, nil
}
```

**Transition check.** Here the caller has already parsed the ID and checked the GET. Only the transition from `Basic` to `Premium` needs a prerequisite check. `GetChange` supplies the previous tier, not the value to send. The caller stops on a decode error before using even the first field:

```go
model, err := updateInputs(metadata)
if err != nil {
    return err
}
d := metadata.ResourceData
if d.HasChange("tier") {
    previous, _ := d.GetChange("tier")
    if previous == "Basic" && model.Tier == "Premium" {
        if err := checkUpgrade(ctx, *id); err != nil {
            return err
        }
    }
    payload.Tier = model.Tier
}
if d.HasChange("enabled") {
    payload.Enabled = pointer.To(model.Enabled)
}
if err := client.CreateOrUpdateThenPoll(ctx, *id, *payload); err != nil {
    return fmt.Errorf("updating %s: %+v", id, err)
}
return nil
```

Changing both settings to `Premium` and `false` sends both values. Changing only `enabled` preserves the tier from GET. Neither caller needs a second decode.

**Mixed inputs.** In a conversion that also updates identity, keep the existing raw expander inside its own change check before the PUT. The ordinary settings still come from the model:

```go
if d.HasChange("identity") {
    value, err := identity.ExpandSystemAndUserAssignedMap(d.Get("identity").([]any))
    if err != nil {
        return fmt.Errorf("expanding `identity`: %+v", err)
    }
    payload.Identity = value
}
```

For a [write-only rotation][schema-write-only], the version change controls the separate getter. Do not put the secret in the model.

<a name="impl-update-changes"></a>

#### Preserving unchanged properties on Update

In the [typed CRUD example][impl-typed-crud], Create builds a new object. Update starts with the retrieved object. Both can use the same client operation and [shared expanders][impl-helpers] without sharing the decision to write a field.

**Grouped request, independent changes.** Under [IMPL-PATCH-002], suppose a settings PUT requires both `owner` and `size`. Other changes use a different operation. After decoding `model` and parsing the saved ID, Update can skip the settings request unless at least one of its fields changed:

```go
d := metadata.ResourceData
if d.HasChanges("owner", "size") {
    existing, err := client.Get(ctx, *id)
    if err != nil {
        return fmt.Errorf("retrieving %s: %+v", id, err)
    }
    payload := existing.Model
    if payload == nil {
        return fmt.Errorf("retrieving %s: `model` was nil", id)
    }
    if d.HasChange("owner") {
        payload.Owner = model.Owner
    }
    if d.HasChange("size") {
        payload.Size = model.Size
    }
    if err := client.CreateOrUpdateThenPoll(ctx, *id, *payload); err != nil {
        return fmt.Errorf("updating %s: %+v", id, err)
    }
}
```

With `ignore_changes = [owner]`, Terraform can plan only a size change. Suppose the decoded owner is `external` but the GET now returns `latest`. Assigning both model fields inside `HasChanges` would restore `external`. The two independent checks send `latest` with the new size. If both changes are planned, both assignments run. Without `ignore_changes`, a planned correction of external drift is a real change too.

**Only one possible trigger.** If `size` is the only change that can reach Update, the assignment after the checked GET can be unconditional. Adding another mutable input requires revisiting that assumption:

```go
payload.Size = model.Size
if err := client.CreateOrUpdateThenPoll(ctx, *id, *payload); err != nil {
    return fmt.Errorf("updating %s: %+v", id, err)
}
```

**Existing operation-only resource.** Suppose both callbacks select the active target by performing the same swap. The target is the only in-place change, there is no separate object to update, and neither path performs a create-only import check or initialization. In that case the following existing delegation is not a combined object writer:

```go
func (r Resource) Update() sdk.ResourceFunc {
    return r.Create()
}
```

<a name="impl-update-sequence"></a>

#### Applying several changes in one plan

Under [IMPL-PATCH-002], follow the effective changes through **all** requests. Check [when each write completes][impl-update-completion] before starting dependent work. These independent typed Update excerpts start after decoding `model` and checking the GET. Each `payload` is the current writable model.

**Ordered writes.** Suppose `size` and `enabled` are the only mutable fields. PUT requires both but can change only one at a time. When both change, the size operation must finish first. It preserves `enabled` and stores the requested size unchanged.

```go
d := metadata.ResourceData
if d.HasChange("size") {
    payload.Size = model.Size
    if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
        return fmt.Errorf("resizing %s: %+v", id, err)
    }
}
if !d.HasChange("enabled") {
    return nil
}
payload.Enabled = model.Enabled
if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
    return fmt.Errorf("updating `enabled` for %s: %+v", id, err)
}
return nil
```

For `small, true` to `large, false`, the requests send `large, true` then `large, false`. Returning success after resizing would skip the second change. Rebuilding the second PUT from the original GET would restore `small`. Here the updated payload suffices.

**When the first write changes a required value.** Suppose importing a definition changes `owner` from `team-a` to `team-b` and leaves `size` at `medium`. The plan still requires `size = large`. After the import completes, use the [separate PUT model][impl-update-payload] to send `team-b, large`. Copying the old owner would undo the import's ownership change. Sending the imported size would skip the planned resize.

If the completed import response supplies the current owner, use it without another GET. Otherwise, retrieve the updated object. Return an error before the PUT if the GET fails, the model or its properties are missing, or `owner` is empty.

**Switching conflicting inputs.** Suppose `primary` and `secondary` have reciprocal `ConflictsWith`. Both are optional strings without defaults. This PUT accepts `""` to clear either one. Switching from `primary` to `secondary` changes both keys, so both assignments run before the common PUT:

```go
if metadata.ResourceData.HasChange("primary") {
    payload.Primary = pointer.To(model.Primary)
}
if metadata.ResourceData.HasChange("secondary") {
    payload.Secondary = pointer.To(model.Secondary)
}
```

**A valid alternative branch.** In another resource, a layout change requires recreating an inline child. Its creation helper takes the full planned child, including `protocol`. A protocol-only change uses the existing child. Neither path skips other work in the parent Update.

```go
d := metadata.ResourceData
if d.HasChange("layout") {
    if err := recreateChildThenPoll(ctx, *id, model.Layout, model.Protocol); err != nil {
        return fmt.Errorf("recreating child of %s: %+v", id, err)
    }
} else if d.HasChange("protocol") {
    if err := updateChildProtocolThenPoll(ctx, *id, model.Protocol); err != nil {
        return fmt.Errorf("updating child protocol for %s: %+v", id, err)
    }
}
```

<a name="impl-update-completion"></a>

#### Completing typed Update writes

Under [IMPL-WF-007], inspect the generated operation for the selected API version. Both PUTs below can return HTTP 200. These independent examples start with a parsed `id` and a prepared `payload`.

**Synchronous PUT.** This client decodes the completed resource. The caller needs only the error:

```go
if _, err := client.CreateOrUpdate(ctx, *id, payload); err != nil {
	return fmt.Errorf("updating %s: %+v", id, err)
}
return nil
```

**Long-running PUT.** The [ordinary typed Update][impl-typed-crud] uses `CreateOrUpdateThenPoll`. That helper submits once and reports request and polling failures. If only a response poller is available, or an existing implementation already waits explicitly, the equivalent path is:

```go
result, err := client.CreateOrUpdate(ctx, *id, payload)
if err != nil {
	return fmt.Errorf("updating %s: %+v", id, err)
}
if err := result.Poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("polling for update of %s: %+v", id, err)
}
return nil
```

Discarding `result` here would let the wrapper start Read while the operation was still pending. Calling `CreateOrUpdateThenPoll` after submitting the request would send another PUT.

**Readiness before a dependent write.** Suppose both changes are planned. The service can still reject the settings change while the parent is `Configuring`, even after provisioning succeeds. Its existing `readiness` poller uses fresh GETs until `Ready` and returns terminal errors. The verified initial delay is one minute. The settings PUT is synchronous:

```go
if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
	return fmt.Errorf("updating %s: %+v", id, err)
}

poller := pollers.NewPoller(readiness, time.Minute, pollers.DefaultNumberOfDroppedConnectionsToAllow)
if err := poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("waiting for %s to become ready: %+v", id, err)
}
if _, err := settingsClient.CreateOrUpdate(ctx, *settingsId, settings); err != nil {
	return fmt.Errorf("updating %s: %+v", settingsId, err)
}
return nil
```

Each step shares the [Update deadline][impl-update-timeout]. A failed wait stops the settings write and the [wrapper's Read][impl-update-handoff]. A fresh status GET is not a replay of the PUT, even if it checks the same status the SDK observed. The ordinary example needs no additional check.

<a name="impl-update-absence"></a>

#### Handling a missing target during typed Update

**Required target.** Compare the GETs in [typed Read and Update][impl-typed-crud]. Read returns `metadata.MarkAsGone(id)` on confirmed absence. Update returns the retrieval error, including a 404, before building the PUT. Copying the Read branch into Update would clear the ID and return nil. The [wrapper][impl-update-handoff] would then call Read with an empty ID, potentially replacing the lookup error with a parse error. Returning nil without clearing the ID would still skip the required write ([IMPL-WF-002G]).

**Required parent or membership.** For the [same managed link][impl-read-absence], Update needs an existing member in the parent's complete, unpaged list. Keep the link ID on every failure. Only a match permits the planned change:

```go
parent, err := parents.Get(ctx, parentID)
if err != nil {
	return fmt.Errorf("retrieving %s to update %s: %+v", parentID, id, err)
}
if parent.Model == nil || parent.Model.MemberKeys == nil {
	return fmt.Errorf("retrieving %s: `member_keys` was missing", parentID)
}
if !slices.Contains(*parent.Model.MemberKeys, id.MemberKey) {
	return fmt.Errorf("updating %s: member was not found in %s", id, parentID)
}
```

**Optional component.** Here the target exists. Both settings removal and a resize are planned. The settings endpoint returns 404 only when the optional settings are already absent. Skip just the unnecessary deletion, not the resize:

```go
settings, err := client.GetSettings(ctx, *id)
if err != nil {
	if !response.WasNotFound(settings.HttpResponse) {
		return fmt.Errorf("retrieving settings for %s: %+v", id, err)
	}
} else if err := client.DeleteSettingsThenPoll(ctx, *id); err != nil {
	return fmt.Errorf("deleting settings for %s: %+v", id, err)
}
if err := client.ResizeThenPoll(ctx, *id, model.Size); err != nil {
	return fmt.Errorf("resizing %s: %+v", id, err)
}
return nil
```

**Alternative location.** In this service only the primary is writable. A primary 404 requires checking the known secondary. Finding the object there confirms failover, not permission to redirect the write. A successful GET here establishes presence; the normal primary path still needs the [writable payload checks][impl-update-payload].

```go
current, err := client.Get(ctx, primaryID)
if err != nil {
	if !response.WasNotFound(current.HttpResponse) {
		return fmt.Errorf("retrieving %s: %+v", primaryID, err)
	}
	if _, err := client.Get(ctx, secondaryID); err != nil {
		return fmt.Errorf("checking %s for failover of %s: %+v", secondaryID, primaryID, err)
	}
	return fmt.Errorf("updating %s: the resource has failed over to %s", primaryID, secondaryID)
}
```

<a name="impl-update-payload"></a>

#### Initializing Update requests

Under [IMPL-PATCH-002], distinguish the structure needed to **send** a request from the existing values needed to **preserve** the resource. These typed Update fragments use a parsed `id` and a decoded `model`.

**Separate PUT model.** Suppose GET returns a read-only endpoint and two writable fields. PUT requires both fields but rejects the endpoint. Only `size` can change in place. The service requires a nonempty `owner` from the current object, so allocating empty properties would not fix an incomplete GET.

```go
existing, err := client.Get(ctx, *id)
if err != nil {
    return fmt.Errorf("retrieving %s: %+v", *id, err)
}
if existing.Model == nil {
    return fmt.Errorf("retrieving %s: `model` was nil", *id)
}
props := existing.Model.Properties
if props == nil {
    return fmt.Errorf("retrieving %s: `properties` was nil", *id)
}
if props.Owner == "" {
    return fmt.Errorf("retrieving %s: `owner` was empty", *id)
}
payload := serviceapi.ItemWrite{
    Properties: &serviceapi.WriteProperties{
        Owner: props.Owner,
        Size:  model.Size,
    },
}
if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
    return fmt.Errorf("updating %s: %+v", *id, err)
}
```

**PATCH request stub.** A different endpoint requires a fixed `kind` and a `properties` object. Its two mutable fields are optional pointers with `omitempty` in the SDK. Omission preserves a field, and `false` disables the feature. Neither the required structure nor the discriminator needs a GET.

```go
d := metadata.ResourceData
if d.HasChanges("enabled", "size") {
    patch := serviceapi.ItemPatch{
        Kind:       serviceapi.KindItem,
        Properties: &serviceapi.PatchProperties{},
    }
    if d.HasChange("enabled") {
        patch.Properties.Enabled = pointer.To(model.Enabled)
    }
    if d.HasChange("size") {
        patch.Properties.Size = pointer.To(model.Size)
    }

    // This endpoint has no PUT operation for updates.
    if err := client.UpdateThenPoll(ctx, *id, patch); err != nil {
        return fmt.Errorf("updating %s: %+v", *id, err)
    }
}
```

Disabling alone sends `{"kind":"Item","properties":{"enabled":false}}`. If a separate optional `policy` resets on `{}`, initializing `policy` in this stub would clear it during that same change. Leave it absent unless the [planned policy change][azure-patch] calls for it.

<a name="impl-update-values"></a>

#### Applying zero values and resets

Under [IMPL-PATCH-002], start from the checked GET. Here the PUT accepts `false`, `0` and `""` literally. An existing `Optional` + `Computed` list retains its members on omission and accepts `[]` to clear. The SDK uses pointers with `omitempty`.

```go
d := metadata.ResourceData
if d.HasChange("enabled") {
    props.Enabled = pointer.To(model.Enabled)
}
if d.HasChange("retry_limit") {
    props.RetryLimit = pointer.To(model.RetryLimit)
}
if d.HasChange("description") {
    props.Description = pointer.To(model.Description)
}
if d.HasChange("items") {
    items := model.Items
    if len(items) == 0 {
        items = []string{}
    }
    props.Items = &items
}
```

`GetOk` can return false for every one of those changes. A pointer to an empty slice sends `[]`; a pointer to a nil slice sends `null`. For a different endpoint, use its verified clear representation. The [typed PUT][impl-typed-crud] sends `{}` for removed tags.

An omitted computed field can still decode to its prior value. For a [planned mode reset][schema-optional-computed], `HasChange("mode")` selects the planned default just as it selects an explicit change. Do not infer a reset from raw null during an unrelated Update.

<a name="impl-helpers"></a>

#### Helper ownership in a split package

Apply [IMPL-WF-001C] to the callers, not the number of files. For example, suppose the split resource above also accepts a list of targets:

- **Create only:** If targets are immutable, `expandTargets` belongs beside Create in `r_create.go`. There is no Update mapping to share.
- **Create and Update:** If both write the same target shape, define `expandTargets` once in `r_expand.go`. Create assigns `properties.Targets = expandTargets(model.Targets)`. Update calls the same function for changed, populated targets. If removal requires an explicit empty collection while omission on Create leaves the property unset, keep those decisions in the respective callers. Do not copy the conversion loop into `expandUpdateTargets` or rebuild the whole Update payload from the Create model.
- **Read and List:** A Read-only mapping starts in `r_read.go`. When List also populates resource state, both paths call the resource's `flatten` in `r_flatten.go`. Read handles not-found and List handles iteration. A data source that exposes only target names can reuse a compatible conversion without encoding the entire managed model.
- **Plan checks:** In the [CustomizeDiff example][impl-diff], the typed method belongs in `r_schema.go` and the extracted `validateExampleConfig` in `r_customizediff.go`. A short check can stay in the method. This does not move a schema `ValidateFunc` into a diff helper.

In the linked migrated package, Create and Update already call one expander declared in `r_create.go`. Reuse it during maintenance. A second implementation in a preferred file would introduce the very duplication the convention avoids.

<a name="impl-data-sources"></a>

### Typed data source placement

For [IMPL-WF-001B], suppose a service adds two typed lookups. `azurerm_service_name` already has a [managed resource package][impl-resource-package]. `azurerm_service_names` is a standalone data source. Both register through the service's `DataSources()`:

```text
internal/services/service/
  registration.go                 DataSources(): service_name.DataSource{}, service_names.DataSource{}
  resources/service_name/
    resource.go                   existing managed resource
    data_source.go                package service_name
    data_source_test.go           package service_name_test
  resources/service_names/
    data_source.go                package service_names
    data_source_test.go           package service_names_test
```

The standalone lookup needs no `resource.go`. Placing that new lookup in `service/service_names_data_source.go` would use the wrong layout. An [existing flat lookup][impl-flat-resources] does not prevent adding a new packaged lookup.

<a name="impl-data-source-timeout"></a>

### Declaring a typed data source timeout

Under [IMPL-WF-007C], an ordinary new lookup declares its default on `Read` and passes the supplied `ctx` into the [lookup requests][impl-data-source-lookup]:

```go
func (d DataSource) Read() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 5 * time.Minute,
		Func:    d.read,
	}
}
```

For an existing lookup that delegates to a factory returning `sdk.ResourceFunc{Timeout: 10 * time.Minute, Func: d.read}`, keep the ten minutes when moving the callback. The [managed Read limit][impl-read-timeout] does not apply. Returning only `sdk.ResourceFunc{Func: d.read}` would lose the default even if a test lookup still succeeded.

**Bounded prerequisite.** Suppose the service requires an access check with a separate one-minute limit. In `d.read`, after parsing `parentID`, insert this before the [complete list request][impl-data-source-lookup]:

```go
checkCtx, cancel := context.WithTimeout(ctx, time.Minute)
err = client.CheckAccess(checkCtx, parentID)
cancel()
if err != nil {
	return fmt.Errorf("checking access to %s: %+v", parentID, err)
}
```

With 40 seconds left on entry, the check gets at most 40 seconds. `client.ListByParentComplete(ctx, parentID)` uses the original context for all pages, not the released child. With a longer caller budget, restarting a five-minute timer for the lookup could cut it short. Copying the deadline onto `context.Background()` would let a retry continue after cancellation.

<a name="impl-data-source-inputs"></a>

### Decoding typed data source inputs

Under [IMPL-WF-001C], start with the data source's own `Arguments()` and `Attributes()`. In this example `name` and `resource_group_name` select the object. Only `location` and `setting` are exported. The managed resource also supports `tags` and `sku`, but neither belongs in this lookup.

```go
type ServiceNameDataSourceModel struct {
	Name          string `tfschema:"name"`
	ResourceGroup string `tfschema:"resource_group_name"`
	Location      string `tfschema:"location"`
	Setting       string `tfschema:"setting"`
}

func (DataSource) ModelObject() any {
	return &ServiceNameDataSourceModel{}
}
```

**Direct lookup.** Start the [required target example][impl-data-source-lookup] with this code in the Read callback.

```go
var state ServiceNameDataSourceModel
if err := metadata.Decode(&state); err != nil {
	return fmt.Errorf("decoding: %+v", err)
}
subscriptionId := account.From(metadata.Client).SubscriptionId
id := servicenametype.NewServiceNameID(subscriptionId, state.ResourceGroup, state.Name)
```

`state.Location` is empty at this point because it is an output. The GET supplies it before `metadata.Encode`. By contrast, a tag of `resource_group` instead of `resource_group_name` can leave the configured group unread without a decode error. Check the resulting ID, not just the call to `Decode`.

**Shared selection after enumeration.** Two lookups list the same provider-scoped items independently of their filters. Each delegates selection after checking the complete list response. Both default `include_disabled` to `true`. Their required scope keys differ, but both use `commonids.ValidateResourceGroupID`. Only the caller-selected key needs direct access.

Here each `item.Scope` is a resource group ARM ID from Azure. Use the [parser for each source][impl-ids] under [IMPL-SCHEMA-006]. Compare canonical IDs so `/resourcegroups/DevEast` matches `/resourceGroups/DevEast` in the same subscription without changing the name.

```go
type LookupFilter struct {
	IncludeDisabled bool `tfschema:"include_disabled"`
}

func matchingNames(metadata sdk.ResourceMetaData, scopeKey string, items []serviceapi.Item) (*commonids.ResourceGroupId, []string, error) {
	var filter LookupFilter
	if err := metadata.Decode(&filter); err != nil {
		return nil, nil, fmt.Errorf("decoding: %+v", err)
	}
	parentID, err := commonids.ParseResourceGroupID(metadata.ResourceData.Get(scopeKey).(string))
	if err != nil {
		return nil, nil, err
	}
	scope := parentID.ID()
	names := make([]string, 0)
	for _, item := range items {
		group, err := commonids.ParseResourceGroupIDInsensitively(item.Scope)
		if err != nil {
			return nil, nil, err
		}
		if group.ID() == scope && (filter.IncludeDisabled || item.Enabled) {
			names = append(names, item.Name)
		}
	}
	return parentID, names, nil
}
```

This caller uses `parent_id` and publishes the same parsed parent even for a valid empty result. An explicit `false` excludes disabled items. A malformed scope stops the lookup before either write, even after a match. The partial filter model needs no `names` field because the caller writes it directly.

```go
parentID, names, err := matchingNames(metadata, "parent_id", result.Items)
if err != nil {
	return err
}
metadata.SetID(parentID)
if err := metadata.ResourceData.Set("names", names); err != nil {
	return fmt.Errorf("setting `names`: %+v", err)
}
return nil
```

**No lookup arguments.** A separate data source returns the current subscription from the configured provider. Its `ModelObject()` returns `&CurrentSubscriptionModel{}`. There is no input to decode.

```go
type CurrentSubscriptionModel struct {
	SubscriptionID string `tfschema:"subscription_id"`
}

func readCurrentSubscription(ctx context.Context, metadata sdk.ResourceMetaData) error {
	state := CurrentSubscriptionModel{SubscriptionID: account.From(metadata.Client).SubscriptionId}
	metadata.SetID(commonids.NewSubscriptionID(state.SubscriptionID))
	return metadata.Encode(&state)
}
```

<a name="impl-data-source-scope"></a>

### Choosing the typed data source target

Under [IMPL-SCHEMA-006A], start with what the caller asked to find. In the [direct lookup above][impl-data-source-inputs], the group and name identify an object in the provider subscription. The following alternatives start after decoding. Use the matching [input validator and parser][impl-ids] for each configured ARM ID.

**Full target ID.** Here `item_id` identifies the object itself. Its schema uses `serviceapi.ValidateItemID`. Pass the parsed value to the [required target GET][impl-data-source-lookup] rather than rebuilding it with the provider subscription:

```go
target, err := serviceapi.ParseItemID(state.ItemId)
if err != nil {
	return err
}
id := *target
```

**Child selected under a parent.** Here `parent_id` uses `serviceapi.ValidateParentID`. The service lists children under that parent. Use the following prefix for the [required match example][impl-data-source-lookup]:

```go
parent, err := serviceapi.ParseParentID(state.ParentId)
if err != nil {
	return err
}
parentID := *parent
id := serviceapi.NewChildID(parent.SubscriptionId, parent.ResourceGroupName, parent.ParentName, state.Name)
```

With provider A and an accepted parent in B, both `ListByParentComplete(ctx, parentID)` and the matching child's ID refer to B. Listing in A can return a namesake or a false miss. A direct child GET uses the same `id`. If the service calls the child key `subscription_id`, it still supplies only the final segment:

```go
id := serviceapi.NewChildID(parent.SubscriptionId, parent.ResourceGroupName, parent.ParentName, state.SubscriptionId)
```

**Other scopes.** Reuse the [worked target selection examples][impl-create-scope] for a verified restriction, a supported override, a separate link or a management group. Apply the restriction check before the lookup. An override selects the target only when the lookup defines it that way. A linked ID identifies the related object, not the primary target. The management group ID needs no subscription. None of these lookups needs a managed import check.

<a name="impl-data-source-lookup"></a>

### Typed data source lookup results

Under [IMPL-WF-002G], a data source that promises an existing object must find it or return an error. Unlike [managed Read][impl-read-absence], it has no managed object to remove. These excerpts start after [decoding the inputs][impl-data-source-inputs] and building the typed IDs. The IDs and underlying errors are safe to include.

**Required target, optional setting.** Here the target GET must return a model. Only the settings API uses 404 to mean that the existing target has no custom setting. The lookup represents that case with an empty string.

```go
resp, err := client.Get(ctx, id)
if err != nil {
	if response.WasNotFound(resp.HttpResponse) {
		return fmt.Errorf("%s was not found", id)
	}
	return fmt.Errorf("retrieving %s: %+v", id, err)
}
if resp.Model == nil {
	return fmt.Errorf("retrieving %s: `model` was nil", id)
}
state.Location = location.Normalize(resp.Model.Location)

settings, err := client.GetSettings(ctx, id)
if err != nil {
	if !response.WasNotFound(settings.HttpResponse) {
		return fmt.Errorf("retrieving settings for %s: %+v", id, err)
	}
	state.Setting = ""
} else {
	if settings.Model == nil {
		return fmt.Errorf("retrieving settings for %s: `model` was nil", id)
	}
	state.Setting = settings.Model.Value
}

metadata.SetID(id)
return metadata.Encode(&state)
```

**Alternative endpoint.** Here a primary 404 directs the lookup to another endpoint for the same ID. Replace the first GET above with these lines. Keep the subsequent error and model checks and read settings from the endpoint that found the target. A primary 403 stops the lookup. Only two confirmed misses establish absence.

```go
resp, err := client.Get(ctx, id)
if err != nil && response.WasNotFound(resp.HttpResponse) {
	client = secondaryClient
	resp, err = client.Get(ctx, id)
}
```

**One required match under a parent.** Here the list endpoint returns 404 for a missing parent. `ListByParentComplete` follows every page or returns an error. Each item has a unique, case-sensitive name within that parent. `id` identifies the requested child.

```go
result, err := client.ListByParentComplete(ctx, parentID)
if err != nil {
	if response.WasNotFound(result.LatestHttpResponse) {
		return fmt.Errorf("%s was not found", parentID)
	}
	return fmt.Errorf("listing items in %s: %+v", parentID, err)
}
for _, item := range result.Items {
	if item.Name == state.Name {
		state.Location = location.Normalize(item.Location)
		metadata.SetID(id)
		return metadata.Encode(&state)
	}
}
return fmt.Errorf("%s was not found", id)
```

**Zero or more matches.** A different data source lists all names in the parent. Keep the complete request and error handling above, but replace the loop and final return. A successful empty list now produces `[]`, not a missing-parent error.

```go
state.Names = make([]string, 0, len(result.Items))
for _, item := range result.Items {
	state.Names = append(state.Names, item.Name)
}
metadata.SetID(parentID)
return metadata.Encode(&state)
```

If the lookup instead promises **at least one** matching name, check the final selection after any filtering and before setting the ID:

```go
if len(state.Names) == 0 {
	return fmt.Errorf("no matching items were found in %s", parentID)
}
```

<a name="impl-data-source-selection"></a>

### Selecting one item from multiple candidates

Under [IMPL-WF-002G], the [exact name lookup above][impl-data-source-lookup] can return on a match because the name is unique within the parent. The collection keeps every matching name. In the two alternatives below, `display_name` can match several children. Start after the same complete list and error check. Each child has a unique `Name` within `parentID`.

**Exactly one distinct child.** A second child with the requested display name makes the lookup ambiguous. Returning inside the loop on the first match would hide it, even if the client already fetched every page.

```go
var selected *serviceapi.Item
for i := range result.Items {
	item := &result.Items[i]
	if item.DisplayName != state.DisplayName {
		continue
	}
	if selected != nil && selected.Name != item.Name {
		return fmt.Errorf("multiple children match `display_name` in %s", parentID)
	}
	selected = item
}
```

**Ranked match.** This separate lookup promises the greatest child name in lexical order among the matches. Replace the selection above with:

```go
var selected *serviceapi.Item
for i := range result.Items {
	item := &result.Items[i]
	if item.DisplayName == state.DisplayName && (selected == nil || item.Name > selected.Name) {
		selected = item
	}
}
```

**Finish either lookup.** If `a` and `z` both match on different pages, the first lookup reports ambiguity and the second selects `z` in either page order. A failed second page stops both before selection. Use the same selected child for the ID and outputs:

```go
if selected == nil {
	return fmt.Errorf("no child matches `display_name` in %s", parentID)
}
id := serviceapi.NewChildID(parentID.SubscriptionId, parentID.ResourceGroupName, parentID.ParentName, selected.Name)
state.Name = selected.Name
state.Location = location.Normalize(selected.Location)
metadata.SetID(id)
return metadata.Encode(&state)
```

<a name="impl-data-source-id"></a>

### Choosing the Terraform ID after a successful lookup

Under [IMPL-SCHEMA-006C], compare the [child and collection lookups][impl-data-source-lookup]. Both send `parentID` to the same endpoint. What differs is the result promised to Terraform.

| Lookup | Final write | Why |
| --- | --- | --- |
| One matching child | `metadata.SetID(id)` | `id` identifies the selected child. Writing `parentID` would publish the search scope instead. |
| All matching names | `metadata.SetID(parentID)` | The parent identifies this collection even when no names match. A second filtered lookup can share that ID. |
| One setting per parent, with no separate identifier | `metadata.SetID(parentID)` | The setting belongs to that parent. There is no child path to invent. |
| [Current subscription][impl-data-source-inputs] | `metadata.SetID(commonids.NewSubscriptionID(state.SubscriptionID))` | The configured subscription is the result. |

**Established query ID.** This lookup uses a non-ARM ID made from two validated, non-sensitive keys that cannot contain `:`. After a successful search, the shared writer preserves that format:

```go
func writeQueryResult(metadata sdk.ResourceMetaData, state *QueryModel) error {
	metadata.ResourceData.SetId(fmt.Sprintf("query:%s:%s", state.Scope, state.Key))
	return metadata.Encode(state)
}
```

Two reads of `query:west:active` produce the same ID even if the API reverses the order of the rows. A fresh UUID instead would change a dependent `triggers_replace` value on every read. Returning only `metadata.Encode(state)` without any ID writer can lose the entire result. A caller that delegates to `writeQueryResult` needs no second write.

**Acceptance coverage.** Under [IMPL-TEST-002], follow the result into the [lookup assertions][tests-lookup]. If the change fixes selection of the wrong child, checking that the ID is nonempty would still pass. Compare the selected child's ID with the known target. For the collection above, the same parent ID can accompany the wrong names, so check the members instead.

<a name="impl-typed-crud"></a>

### Typed CRUD Operations Pattern

These are methods of the [packaged typed resource][impl-typed-resource]. `serviceclient` and `servicenametype` stand for the service client and generated resource SDK in the target checkout. The illustrative API accepts a string location, pointer-valued properties and a pointer to a map of string tags; check the real client's shapes before adapting these bodies.

**Create:** `r_create.go` on `Resource`. Set the [Create timeout][impl-create-timeout] and decode the [Create inputs][impl-create-inputs] before building the ID and request. The upsert could overwrite an existing object, so check the same ID first. Here the GET serves [only the import check][impl-import-checks] under [IMPL-WF-002B]. This operation is asynchronous and the resource has default Resource Identity. See [other Create paths][impl-callback-identity] under [IMPL-WF-002C].

```go
func (r Resource) Create() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 30 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            client := serviceclient.From(metadata.Client).ResourceClient
            subscriptionId := account.From(metadata.Client).SubscriptionId

            var model ServiceNameResourceModel
            if err := metadata.Decode(&model); err != nil {
                return fmt.Errorf("decoding: %+v", err)
            }

            id := servicenametype.NewServiceNameID(subscriptionId, model.ResourceGroup, model.Name)

            if !features.From(metadata.Client).SkipImportCheckOnCreateAndAllowOverwritingExistingResources {
                existing, err := client.Get(ctx, id)
                if err != nil && !response.WasNotFound(existing.HttpResponse) {
                    return fmt.Errorf("checking for presence of existing %s: %+v", id, err)
                }

                if !response.WasNotFound(existing.HttpResponse) {
                    return metadata.ResourceRequiresImport(r.ResourceType(), id)
                }
            }

            properties := servicenametype.Resource{
                Location: location.Normalize(model.Location),
                Properties: &servicenametype.ResourceProperties{
                    Enabled: pointer.To(model.Enabled),
                },
                Tags: &model.Tags,
            }

            if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, properties, metadata.SetIDAndIdentityCallback(&id)); err != nil {
                return fmt.Errorf("creating %s: %+v", id, err)
            }

            metadata.SetID(id)
            return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
        },
    }
}
```

**Read:** `r_read.go` on `Resource`. Declare the [Read timeout][impl-read-timeout] on the function and pass `ctx` to the GET. Here the GET targets the managed object itself and a 404 confirms its absence. For other [Read outcomes][impl-read-absence], check what the operation retrieves. The ID and response supply every field here, so the [fresh state model][impl-read-state] needs no decode. If a list resource also needs the state mapping, keep that mapping in a shared flatten helper.

```go
func (r Resource) Read() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 5 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            client := serviceclient.From(metadata.Client).ResourceClient

            id, err := servicenametype.ParseServiceNameID(metadata.ResourceData.Id())
            if err != nil {
                return err
            }

            resp, err := client.Get(ctx, *id)
            if err != nil {
                if response.WasNotFound(resp.HttpResponse) {
                    return metadata.MarkAsGone(id)
                }
                return fmt.Errorf("retrieving %s: %+v", id, err)
            }

            model := resp.Model
            if model == nil {
                return fmt.Errorf("retrieving %s: `model` was nil", id)
            }

            state := ServiceNameResourceModel{
                Name:          id.ServiceName,
                ResourceGroup: id.ResourceGroupName,
                Location:      location.Normalize(model.Location),
                Tags:          pointer.From(model.Tags),
            }

            if props := model.Properties; props != nil {
                state.Enabled = pointer.From(props.Enabled)
                state.Endpoint = pointer.From(props.Endpoint)
            }

            if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
                return err
            }
            return metadata.Encode(&state)
        },
    }
}
```

**Update:** `r_update.go` on `Resource`. Declare the [Update timeout][impl-update-timeout] and decode the [Update inputs][impl-update-inputs] for this operation. The default under [IMPL-PATCH-002] is a read-modify-write PUT. Here absent `Properties` means no feature settings exist. A tags-only edit can leave it absent; changing `enabled` can initialize it without losing a sibling. The API rejects the read-only `Endpoint`, accepts `false` to disable the feature and an empty map to clear tags. Contrast [required existing values and request stubs][impl-update-payload].

```go
func (r Resource) Update() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 30 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            client := serviceclient.From(metadata.Client).ResourceClient
            id, err := servicenametype.ParseServiceNameID(metadata.ResourceData.Id())
            if err != nil {
                return err
            }
            var model ServiceNameResourceModel
            if err := metadata.Decode(&model); err != nil {
                return fmt.Errorf("decoding: %+v", err)
            }
            existing, err := client.Get(ctx, *id)
            if err != nil {
                return fmt.Errorf("retrieving %s: %+v", *id, err)
            }
            payload := existing.Model
            if payload == nil {
                return fmt.Errorf("retrieving %s: `model` was nil", *id)
            }
            if payload.Properties != nil {
                payload.Properties.Endpoint = nil
            }
            if metadata.ResourceData.HasChange("enabled") {
                if payload.Properties == nil {
                    payload.Properties = &servicenametype.ResourceProperties{}
                }
                payload.Properties.Enabled = pointer.To(model.Enabled)
            }
            if metadata.ResourceData.HasChange("tags") {
                tags := model.Tags
                if tags == nil {
                    tags = map[string]string{}
                }
                payload.Tags = &tags
            }
            if err := client.CreateOrUpdateThenPoll(ctx, *id, *payload); err != nil {
                return fmt.Errorf("updating %s: %+v", id, err)
            }
            return nil
        },
    }
}
```

**Delete:** `r_delete.go` on `Resource`. Declare the [Delete timeout][impl-delete-timeout]. Here the resource owns the object itself and deletion is asynchronous. Compare [other Delete responsibilities][impl-delete].

```go
func (r Resource) Delete() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 30 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            client := serviceclient.From(metadata.Client).ResourceClient
            id, err := servicenametype.ParseServiceNameID(metadata.ResourceData.Id())
            if err != nil {
                return err
            }
            if err := client.DeleteThenPoll(ctx, *id); err != nil {
                return fmt.Errorf("deleting %s: %+v", id, err)
            }
            return nil
        },
    }
}
```

**Acceptance coverage:** The [basic and import test pattern][tests-import-step] for `azurerm_service_name` normally belongs in `resources/service_name/resource_test.go` (`package service_name_test`). Check for a [shared sequential suite][tests-sequential] before placing tests. For the `enabled` change, extend coverage for the configuration transition in the existing resource suite, not in list query tests.

<a name="impl-delete-inputs"></a>

### Selecting inputs for typed Delete

**ID only.** The [ordinary Delete][impl-typed-crud] needs only the parsed ID under [IMPL-SCHEMA-006B]. Do not decode a model just because Create does. When replacing A with B, Delete still targets A. The raw configuration and plan can both be null.

**Additional saved fields.** In the [coordinated detach below][impl-delete], the ID supplies `MemberKey` but not the parents. This coordinator always owns at least one link. Its [Read mapping][impl-read-state] reconstructs the complete list of owned parent IDs on refresh and supported import. Under [IMPL-WF-001C], decode that list and parse every ID before the first detach:

```go
var state struct {
	ParentIds []string `tfschema:"parent_ids"`
}
if err := metadata.Decode(&state); err != nil {
	return fmt.Errorf("decoding saved links for %s: %+v", id, err)
}
if len(state.ParentIds) == 0 {
	return fmt.Errorf("detaching %s: missing `parent_ids` in state", id)
}

parentIDs := make([]serviceapi.ParentId, 0, len(state.ParentIds))
for _, raw := range state.ParentIds {
	parentID, err := serviceapi.ParseParentID(raw)
	if err != nil {
		return fmt.Errorf("parsing `parent_ids` for %s: %+v", id, err)
	}
	parentIDs = append(parentIDs, *parentID)
}
```

An import that saved only the member key could decode successfully with no parents. Here no other source identifies the owned links. Stop rather than report success from an empty loop or detach every matching link in Azure. A nonempty list is not proof of completeness either: trace all links through the final state writer. Use each parent's **current** membership list for the [selective write][impl-associations].

**Field-specific access.** A different resource has an existing helper that requires raw `TypeSet` elements. Its refresh and importer establish the complete set, and no configured features is a valid outcome. Only the feature removal is conditional; the primary deletion still follows:

```go
features := metadata.ResourceData.Get("feature").(*pluginsdk.Set).List()
if len(features) > 0 {
	if err := r.removeFeatures(ctx, *id, features); err != nil {
		return fmt.Errorf("removing features for %s: %+v", id, err)
	}
}
```

<a name="impl-delete"></a>

### Completing a typed managed Delete

Start with [what the resource owns][IMPL-WF-009] and [what the effective settings permit][impl-delete-protections]. In the [ordinary asynchronous example][impl-typed-crud], `DeleteThenPoll` completes the only operation. For [a reference, membership, binding or standalone setting][impl-associations], the required operation may instead be a parent write, a binding deletion or a reset. Check [when each request completes][impl-delete-completion], not just the lifecycle method name.

Under [IMPL-WF-002G], a successful return tells Terraform it can forget the resource. There is no automatic Read to discover unfinished work. These independent excerpts use the parsed persisted ID and the supplied `ctx`. The example errors are safe to include.

**Synchronous deletion.** Here a 404 on this DELETE confirms the target is already absent. No other work is required. If the API does not establish that meaning, propagate the error instead.

```go
if resp, err := client.Delete(ctx, *id); err != nil {
	if response.WasNotFound(resp.HttpResponse) {
		return nil
	}
	return fmt.Errorf("deleting %s: %+v", id, err)
}
return nil
```

**Coordinated detachment.** Use `parentIDs` from the [saved links][impl-delete-inputs]. For each parent, `detachMember` locks it, reads it and performs the [single-member removal][impl-associations] through completion. Use this lookup inside that helper when the link cannot outlive its parent:

```go
parent, err := parents.Get(ctx, parentID)
if err != nil {
	if response.WasNotFound(parent.HttpResponse) {
		return nil
	}
	return fmt.Errorf("retrieving %s: %+v", parentID, err)
}
if parent.Model == nil || parent.Model.MemberKeys == nil {
	return fmt.Errorf("retrieving %s: `member_keys` was missing", parentID)
}
```

The helper's `nil` completes **one** link. A missing first parent does not excuse skipping the second. A 403, timeout or incomplete response must reach Terraform:

```go
for _, parentID := range parentIDs {
	if err := detachMember(ctx, parentID, id.MemberKey); err != nil {
		return fmt.Errorf("detaching %s from %s: %+v", id, parentID, err)
	}
}
return nil
```

**Soft deletion and conditional purge.** Here `purgeEnabled` is the effective provider setting. The service permits soft deletion under protection but prohibits purge. When enabled, `purgeProtection` must return the verified policy or an error. The parsed target supplies both IDs. These helpers wait for completion and handle already absent targets at their respective endpoints. An absent live object alone says nothing about the deleted copy.

```go
purge := false
if purgeEnabled {
	protected, err := purgeProtection(ctx, *id)
	if err != nil {
		return fmt.Errorf("checking purge protection for %s: %+v", id, err)
	}
	purge = !protected
}
if err := client.DeleteThenPoll(ctx, *id); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
if purge {
	if err := deleted.PurgeThenPoll(ctx, deletedID); err != nil {
		return fmt.Errorf("purging %s: %+v", id, err)
	}
}
return nil
```

**Additional cleanup.** Here `helperID` identifies an exclusively owned object derived from the persisted ID. It can survive the primary object. A synchronous 404 confirms only primary absence. The helper must still be removed:

```go
if resp, err := client.Delete(ctx, *id); err != nil && !response.WasNotFound(resp.HttpResponse) {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
if err := helpers.DeleteThenPoll(ctx, helperID); err != nil {
	return fmt.Errorf("deleting generated helper %s: %+v", helperID, err)
}
return nil
```

**Intentional release.** This resource tracks a built-in policy that cannot be deleted and has no reset obligation. Validate its ID and leave the policy in place:

```go
if _, err := policies.ParsePolicyID(metadata.ResourceData.Id()); err != nil {
	return err
}
return nil
```

<a name="impl-delete-completion"></a>

### Waiting for typed Delete operations

Under [IMPL-WF-007], the [synchronous Delete][impl-delete] and a long-running DELETE can both return HTTP 204. Inspect the generated client for the selected API version. These independent examples use a parsed `id`, the operation's `opts` and the supplied `ctx`. Errors are safe to include.

**Wait on the original response.** Use `DeleteThenPoll` for a new long-running DELETE when available. If only a response poller is available, or existing code already waits explicitly, check both phases:

```go
result, err := client.Delete(ctx, *id, opts)
if err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
if err := result.Poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("polling for deletion of %s: %+v", id, err)
}
return nil
```

Calling `DeleteThenPoll` after `Delete` would submit another DELETE. Discarding the poller instead would let Terraform remove the instance from state before completion.

**Confirm propagation after SDK completion.** Here the developer has established that the target can reappear briefly. The existing check requires two consecutive GETs returning 404 at the deletion poller's default interval. A 200 restarts the count. This is not a requirement for other resources.

```go
if err := client.DeleteThenPoll(ctx, *id, opts); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
poller := custompollers.NewEventualConsistencyPoller(2, func(pollerCtx context.Context) (*http.Response, error) {
	result, err := client.Get(pollerCtx, *id)
	return result.HttpResponse, err
}, custompollers.DefaultDeletionEventualConsistencyPollerOptions())
if err := poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("confirming deletion of %s: %+v", id, err)
}
return nil
```

Both waits share the [Delete deadline][impl-delete-timeout]. A failed wait stops dependent cleanup and reaches Terraform. The GETs check visibility, not the status of a second DELETE.

<a name="impl-delete-protections"></a>

### Applying Delete protections to the right operation

Under [IMPL-WF-009], compare these independent callbacks after parsing the persisted ID. The booleans represent effective settings from `features.From(metadata.Client)`, including defaults when omitted. The clients handle verified absence and wait for completion. Errors here are safe to include.

**Refuse a prohibited deletion.** Here parent protection defaults to enabled. The service requires an empty parent. `listOwnedChildren` returns all validated child IDs, an explicit empty slice for none, or an error for an incomplete lookup. Disabling child deletion does not prevent removal of an empty parent.

```go
if preventDeletion {
	return fmt.Errorf("deleting %s: `prevent_deletion` is enabled", id)
}
childIDs, err := listOwnedChildren(ctx, *id)
if err != nil {
	return fmt.Errorf("listing children of %s: %+v", id, err)
}
if len(childIDs) > 0 && !deleteChildren {
	return fmt.Errorf("deleting %s: children remain and `delete_children` is disabled", id)
}
for _, childID := range childIDs {
	if err := children.DeleteThenPoll(ctx, childID); err != nil {
		return fmt.Errorf("deleting %s: %+v", childID, err)
	}
}
if err := parents.DeleteThenPoll(ctx, *id); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
return nil
```

**Detach and optionally retain.** Both IDs are recoverable from the persisted target even on retry. The link must go in either mode. Only the generated object is retained in detach-only mode. `detach` succeeds if the link is already gone.

```go
if err := detach(ctx, parentID, objectID); err != nil {
	return fmt.Errorf("detaching %s from %s: %+v", objectID, parentID, err)
}
if !detachOnly {
	if err := objects.DeleteThenPoll(ctx, objectID); err != nil {
		return fmt.Errorf("deleting %s: %+v", objectID, err)
	}
}
return nil
```

**Select a request option.** Unlike the [separate purge operation][impl-delete], this API soft-deletes by default and accepts a permanent deletion option on the same request. Here the setting alone determines permission. The generated client omits a nil option. No second request or protection lookup is needed.

```go
opts := items.DefaultDeleteOperationOptions()
if purgeEnabled {
	opts.ForceToPurge = pointer.To(true)
}
if err := client.DeleteThenPoll(ctx, *id, opts); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
return nil
```

<a name="impl-associations"></a>

### Sharing a parent with a standalone resource

Under [IMPL-WF-009], follow the same property through both resources. Suppose the parent exposes `description` but no `member_keys` argument or block. Each association owns one case-sensitive `member_key` in the Azure parent's `MemberKeys` collection. Compare [adding a link with import protection][impl-import-checks], [checking membership in Read][impl-read-absence] and [locating the member before Update][impl-update-absence]. An existing parent does not prove that a particular link exists.

**Parent Update and link Delete.** These excerpts start after parsing the target and taking the same parent lock in each writer. Hold it through the write. Here the GET returns a complete, writable parent. `MemberKeys` is a pointer to a slice of unique strings. The PUT replaces the collection and expects `[]` to remove the last member. Start each operation with a fresh snapshot:

```go
parent, err := parents.Get(ctx, parentID)
if err != nil {
	return fmt.Errorf("retrieving %s: %+v", parentID, err)
}
if parent.Model == nil || parent.Model.MemberKeys == nil {
	return fmt.Errorf("retrieving %s: `member_keys` was missing", parentID)
}
```

For a planned description change, keep the retrieved keys, not a list from the parent's prior Terraform state. If another resource just detached `blue`, a stale list could put it back:

```go
parent.Model.Description = pointer.To(config.Description)
if err := parents.CreateOrUpdateThenPoll(ctx, parentID, *parent.Model); err != nil {
	return fmt.Errorf("updating %s: %+v", parentID, err)
}
return nil
```

For link Delete, `id` identifies the parent and member. Here a complete list without that key already satisfies the only removal obligation. Removing `blue` from `[red, blue, green]` leaves `[red, green]`:

```go
keys := *parent.Model.MemberKeys
i := slices.Index(keys, id.MemberKey)
if i == -1 {
	return nil
}
*parent.Model.MemberKeys = slices.Delete(keys, i, i+1)
if err := parents.CreateOrUpdateThenPoll(ctx, parentID, *parent.Model); err != nil {
	return fmt.Errorf("removing %s from %s: %+v", id, parentID, err)
}
return nil
```

**Parent establishes the link.** In a different design the parent supplies the keys on Create. Association Create checks the requested membership in the complete response before recording its ID and identity. There is no second attachment to write or adopt. Association Delete still owns the detach above:

```go
if !slices.Contains(*parent.Model.MemberKeys, id.MemberKey) {
	return fmt.Errorf("creating %s: member was not found in %s", id, parentID)
}
metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
```

**Single reference.** Here the persisted pair owns only the named link, not the slot itself. In the locked, complete parent model, `Target` is a `*string` without `omitempty`. This API clears the reference on JSON `null`. A different current target belongs to another link:

```go
if parent.Model.Target == nil || *parent.Model.Target != id.MemberKey {
	return nil
}
parent.Model.Target = nil
if err := parents.CreateOrUpdateThenPoll(ctx, parentID, *parent.Model); err != nil {
	return fmt.Errorf("detaching %s from %s: %+v", id, parentID, err)
}
return nil
```

**Standalone setting.** In this example the service defines `-1` as inheritance. Sending today's parent value instead would pin it after the parent changes. The synchronous PUT replaces only the setting:

```go
if _, err := settings.CreateOrUpdate(ctx, *id, serviceapi.Setting{Value: -1}); err != nil {
	return fmt.Errorf("restoring inheritance for %s: %+v", id, err)
}
return nil
```

**Independently addressable association.** Here the persisted ID identifies an Azure binding with its own delete operation. Neither endpoint is the target:

```go
if err := bindings.DeleteThenPoll(ctx, *id); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
return nil
```

To demonstrate preservation in the collection example, attach `red` and `blue`, change only the parent description and check both links. Remove only `blue` and inspect the surviving parent before teardown: the new description and `red` remain, `blue` does not. Destroying the parent at the same time would mask a skipped detach.

<a name="impl-untyped-resource"></a>

### Untyped Resource Structure Pattern

In the existing service's `SupportedResources()` map, keep `"azurerm_service_name": service_name.RegisterResource(),`. In `resources/service_name/resource.go`, export the factory, not the callbacks. The same package's [untyped List binding][impl-list-binding] returns `RegisterResource()` from `ResourceFunc()` and reports `azurerm_service_name` in `Metadata`. A same-name lookup has its own registration. The importer and schema use the same ID as Create and Read ([IMPL-WF-002D]).

```go
func RegisterResource() *pluginsdk.Resource {
    return &pluginsdk.Resource{
        Create: resourceServiceNameCreate,
        Read:   resourceServiceNameRead,
        Update: resourceServiceNameUpdate,
        Delete: resourceServiceNameDelete,

        Importer: pluginsdk.ImporterValidatingIdentity(&servicenametype.ServiceNameId{}),
        Identity: &pluginsdk.ResourceIdentity{
            SchemaFunc: pluginsdk.GenerateIdentitySchema(&servicenametype.ServiceNameId{}),
        },

        Timeouts: &pluginsdk.ResourceTimeout{
            Create: pluginsdk.DefaultTimeout(30 * time.Minute),
            Read:   pluginsdk.DefaultTimeout(5 * time.Minute),
            Update: pluginsdk.DefaultTimeout(30 * time.Minute),
            Delete: pluginsdk.DefaultTimeout(30 * time.Minute),
        },

        Schema: map[string]*pluginsdk.Schema{
            "name": {
                Type:         pluginsdk.TypeString,
                Required:     true,
                ForceNew:     true,
                ValidateFunc: validate.ServiceName,
            },
            "resource_group_name": commonschema.ResourceGroupName(),
            "location": commonschema.Location(),
            "tags": commonschema.Tags(),
        },
    }
}

func resourceServiceNameCreate(d *pluginsdk.ResourceData, meta any) error {
    client := serviceclient.From(meta).ResourceClient
    subscriptionId := account.From(meta).SubscriptionId
    ctx, cancel := timeouts.ForCreate(meta, d)
    defer cancel()

    name := d.Get("name").(string)
    resourceGroupName := d.Get("resource_group_name").(string)
    normalizedLocation := location.Normalize(d.Get("location").(string))

    id := servicenametype.NewServiceNameID(subscriptionId, resourceGroupName, name)

    if !features.From(meta).SkipImportCheckOnCreateAndAllowOverwritingExistingResources {
        existing, err := client.Get(ctx, id)
        if err != nil && !response.WasNotFound(existing.HttpResponse) {
            return fmt.Errorf("checking for existing %s: %+v", id, err)
        }
        if !response.WasNotFound(existing.HttpResponse) {
            return tf.ImportAsExistsError("azurerm_service_name", id.ID())
        }
    }

    parameters := servicenametype.Resource{
        Location: normalizedLocation,
        Properties: &servicenametype.ResourceProperties{
            // Add properties here
        },
    }

    if tagsRaw := d.Get("tags"); tagsRaw != nil {
        parameters.Tags = tags.Expand(tagsRaw.(map[string]interface{}))
    }

    if err := client.CreateOrUpdateThenPoll(ctx, id, parameters); err != nil {
        return fmt.Errorf("creating %s: %+v", id, err)
    }

    d.SetId(id.ID())
    if err := pluginsdk.SetResourceIdentityData(d, &id); err != nil {
        return err
    }
    return resourceServiceNameRead(d, meta)
}
```

<a name="impl-untyped-create-timeout"></a>

### Following the untyped Create deadline

The [maintenance example][impl-untyped-resource] declares a 30-minute Create default and calls `timeouts.ForCreate(meta, d)` once under [IMPL-WF-007B]. The initial GET and the write use that context. If the callback delegates a readiness check, it passes `ctx` to the helper rather than calling `ForCreate` again.

Suppose Create and Update both default to 30 minutes. Set distinct overrides to trace which timeout reaches each call:

```hcl
timeouts {
  create = "45m"
  update = "9m"
  read   = "2m"
}
```

| Path | Result |
| --- | --- |
| Ordinary `timeouts.ForCreate(meta, d)` | Create starts with 45 minutes. After 10 minutes, readiness has at most 35 minutes left. |
| Existing `timeouts.ForCreateUpdate(meta, d)` with `d.IsNewResource()` true | The same 45-minute Create budget. The selector does not require combining lifecycle callbacks. |
| `timeouts.ForUpdate(meta, d)` inside Create | Only 9 minutes, despite identical defaults. Restore `ForCreate` and defer cancellation. |
| Explicit `return resourceServiceNameRead(d, meta)` after success | Read calls `timeouts.ForRead(meta, d)` and defers cancellation. Its 2 minutes belong to lifecycle Read, not the readiness GET. |

In contrast, the [typed wrapper][impl-create-handoff] gives its automatic Read the remaining Create time, not the 2-minute Read override.

<a name="impl-create-timeout"></a>

### Setting the typed Create timeout

**Ordinary Create.** The [typed example][impl-typed-crud] sets `Timeout: 30 * time.Minute` under [IMPL-WF-007A]. The wrapper passes a pointer to this duration. Leaving it out supplies a pointer to zero, so without a user override the callback receives an already expired context.

**Service-specific default.** This resource already allows 90 minutes for provisioning. Its existing `r.create` callback takes `ctx` and `metadata`. Keep the default when moving the code, even if another resource uses 30 minutes:

```go
func (r Resource) Create() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 90 * time.Minute,
		Func:    r.create,
	}
}
```

**Shorter prerequisite.** Suppose a readiness check has a two-minute limit before a required settings update. In the callback, after saving ID and identity, bound only that check:

```go
checkCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
err := client.CheckReady(checkCtx, id)
cancel()
if err != nil {
	return fmt.Errorf("checking readiness of %s: %+v", id, err)
}

if err := client.CreateOrUpdateThenPoll(ctx, id, settings); err != nil {
	return fmt.Errorf("updating settings for %s: %+v", id, err)
}
return nil
```

With 40 seconds left in Create, the check has at most 40 seconds. With a two-hour user override, the update and [wrapper Read][impl-create-handoff] share the remaining time, not a fresh 90 minutes. Deriving the check from `context.Background()` would lose both the parent deadline and cancellation.

<a name="impl-read-timeout"></a>

### Following the typed managed Read deadline

**Declared default.** The [ordinary Read][impl-typed-crud] declares five minutes under [IMPL-WF-007A]. If `Read()` delegates, inspect the returned `sdk.ResourceFunc`. For example, this existing resource has a verified exception in `TestResourcesSupportCustomTimeouts` for its registered Terraform type. Moving its callback does not change the permitted 15-minute default:

```go
func (r Resource) Read() sdk.ResourceFunc {
	return r.base.ReadFunc()
}

func (b BaseResource) ReadFunc() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 15 * time.Minute,
		Func:    b.read,
	}
}
```

**Actual deadline.** The same Read callback can receive different budgets:

| Caller | What reaches Read |
| --- | --- |
| Standalone refresh with a saved `read = "12m"` override | Up to 12 minutes, not five. An earlier parent deadline still wins. |
| Import | The custom importer, if present, gets its own bounded context. The subsequent refresh does not reuse that cancelled context. |
| Successful Create or Update with 40 seconds left | At most 40 seconds, even with the 12-minute Read override. A Read error fails the enclosing operation. |

Omitting `Timeout` supplies a non-nil zero. A successful post-Create Read can hide this because it uses the Create context. A refresh with a saved zero starts expired. That differs from older state with no timeout metadata, where the pinned Plugin SDK falls back to 20 minutes.

**Required supplementary request.** Suppose Read has confirmed the target exists and needs a separate settings lookup before flattening. Only the prerequisite check has a one-minute limit:

```go
checkCtx, cancel := context.WithTimeout(ctx, time.Minute)
err := client.CheckAccess(checkCtx, *id)
cancel()
if err != nil {
	return fmt.Errorf("checking access to %s: %+v", id, err)
}

settings, err := client.GetSettings(ctx, *id)
if err != nil {
	return fmt.Errorf("retrieving settings for %s: %+v", id, err)
}
return r.flatten(metadata, id, item, settings)
```

The settings request uses the original `ctx`, not the released child. Neither request can outlive the caller's deadline. A timeout here does not establish [resource absence][impl-read-absence].

<a name="impl-update-timeout"></a>

### Sharing the typed Update deadline

**Registered default.** The [ordinary Update][impl-typed-crud] declares `Timeout: 30 * time.Minute` under [IMPL-WF-007A]. For a replacement-only resource there is no Update callback or Update timeout. For a delegated Update, follow the returned function. This existing service keeps its one-hour default even though Create takes 30 minutes:

```go
func (r Resource) Update() sdk.ResourceFunc {
	return r.base.UpdateFunc()
}

func (b BaseResource) UpdateFunc() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: time.Hour,
		Func:    b.update,
	}
}
```

Omitting `Timeout` in the factory still registers a non-nil pointer. Without an override, even a synchronous GET starts with an expired context. A successful run with `update = "2h"` can mask that omission.

**One budget for several requests.** Suppose the plan requires both a resize and a settings change. After decoding and preparing the requests, only the capacity check has a separate two-minute limit. The resize must finish before the independent settings request:

```go
checkCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
err := client.CheckCapacity(checkCtx, *id, size)
cancel()
if err != nil {
	return fmt.Errorf("checking capacity for %s: %+v", id, err)
}

if err := client.ResizeThenPoll(ctx, *id, size); err != nil {
	return fmt.Errorf("resizing %s: %+v", id, err)
}
if err := client.UpdateSettingsThenPoll(ctx, *id, settings); err != nil {
	return fmt.Errorf("updating settings for %s: %+v", id, err)
}
return nil
```

With 45 seconds left, the check has at most 45 seconds. The writes and [automatic Read][impl-read-timeout] get only what remains. With a two-hour override, reapplying `context.WithTimeout(ctx, time.Hour)` to the whole callback would cut the budget in half. Copying the deadline onto `context.Background()` would lose cancellation even if the deadline matched.

<a name="impl-delete-timeout"></a>

### Sharing the typed Delete deadline

**Registered default.** The [ordinary Delete][impl-typed-crud] declares `30 * time.Minute` under [IMPL-WF-007A]. Even an intentional state-only release needs a positive default. For a delegated Delete, check the returned function. This existing resource keeps its verified 24-hour default when the callback moves into a shared factory:

```go
func (r Resource) Delete() sdk.ResourceFunc {
	return r.base.DeleteFunc()
}

func (b BaseResource) DeleteFunc() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 24 * time.Hour,
		Func:    b.delete,
	}
}
```

**Saved timeout.** Suppose the resource was created with `delete = "2h"` and then removed from configuration. The destroy plan can carry those two hours forward. Without an override, a saved 30-minute default can likewise survive a change to 45 minutes. Neither run proves the current factory sets a positive default. Omitting `Timeout` registers zero, so a new instance that saves zero starts Delete with an expired context.

**One budget.** In the [coordinated detach and cleanup examples][impl-delete], pass the supplied `ctx` to each helper. If the first detach leaves 45 seconds, the next parent lookup, write and wait together have at most 45 seconds. Do not restart the timer per parent or cap a longer override at the declared default.

<a name="impl-create-inputs"></a>

### Decoding typed Create inputs

For a new managed resource or an explicit conversion to the Typed SDK, pair the [tagged model and `ModelObject()`][impl-resource-package] with the [Create method][impl-typed-crud] under [IMPL-WF-001C]. The method returns on a decode failure and uses `model.Name` in the ID and `model.Enabled` in the payload, including `false`. Declaring the model for Read or decoding it and ignoring the result would not do that.

**Shared Create.** Two resources use different required scope keys. Each resource's full model includes its own scope. The shared helper decodes the common fields and reads only the scope by the key supplied by the caller:

```go
type CommonCreateModel struct {
	Name    string `tfschema:"name"`
	Enabled bool   `tfschema:"enabled"`
}

func createInputs(metadata sdk.ResourceMetaData, scopeKey string) (CommonCreateModel, string, error) {
	var model CommonCreateModel
	if err := metadata.Decode(&model); err != nil {
		return CommonCreateModel{}, "", fmt.Errorf("decoding: %+v", err)
	}

	return model, metadata.ResourceData.Get(scopeKey).(string), nil
}
```

In the Create callback for the resource with `parent_id`, parse the selected parent and pass its canonical scope to the generated constructor. The other caller supplies its own schema key and uses the matching parser. Neither repeats the decode:

```go
model, scope, err := createInputs(metadata, "parent_id")
if err != nil {
	return err
}
parent, err := serviceapi.ParseParentID(scope)
if err != nil {
	return err
}
id := serviceapi.NewScopedItemID(parent.ID(), model.Name)
properties := serviceapi.ItemProperties{Enabled: pointer.To(model.Enabled)}
```

**Existing raw expander.** In a conversion where the identity helper expects a Plugin SDK list and the request accepts its result, keep that input outside the decoded model. Here `properties` already contains the ordinary model fields:

```go
identityValue, err := identity.ExpandLegacySystemAndUserAssignedMap(metadata.ResourceData.Get("identity").([]any))
if err != nil {
	return fmt.Errorf("expanding identity: %+v", err)
}
properties.Identity = identityValue
```

**Write-only input.** For a `*string` request field with an optional [write-only alternative][schema-write-only], the ordinary password has already been mapped if configured. A null write-only value leaves it intact. Create does not wait for a version change:

```go
value, err := pluginsdk.GetWriteOnly(metadata.ResourceData, "password_wo", cty.String)
if err != nil {
	return err
}
if !value.IsNull() {
	properties.Password = pointer.To(value.AsString())
}
```

<a name="impl-create-presence"></a>

### Preserving optional values in Create

**Effective values.** In the [typed Create][impl-typed-crud], `enabled` defaults to `false`, so `pointer.To(model.Enabled)` correctly sends `false` even on omission. For a required integer `count` that accepts zero and an optional `size` validated with `IntAtLeast(1)` and no default, the assignments differ:

```go
properties.Count = pointer.To(model.Count)
if model.Size != 0 {
	properties.Size = pointer.To(model.Size)
}
```

**Presence matters.** In this separate example, omission lets the service choose, but `false` disables a feature and `0` disables retries. Both top-level arguments are optional without schema defaults. After [decoding][impl-create-inputs], the root object and both field values are known at apply time. Under [IMPL-SCHEMA-001], check presence separately for each key:

```go
if !pluginsdk.IsExplicitlyNullInConfig(metadata.ResourceData, "enabled") {
	properties.Enabled = pointer.To(model.Enabled)
}
if !pluginsdk.IsExplicitlyNullInConfig(metadata.ResourceData, "retry_limit") {
	properties.RetryLimit = pointer.To(model.RetryLimit)
}
```

For a fresh request with `*bool` and `*int64` fields tagged `omitempty` and standard JSON encoding:

| Configuration | Serialized properties |
| --- | --- |
| Both omitted or null | `{}` |
| Only `enabled = false` | `{"enabled":false}` |
| Only `retry_limit = 0` | `{"retryLimit":0}` |
| Both explicit | `{"enabled":false,"retryLimit":0}` |

Unconditional pointers would override the service on omission. Testing `model.Enabled` or `model.RetryLimit != 0` would drop explicit settings. Check the actual SDK marshaler. See [untyped and nested Create examples][azure-raw-config] when the input path differs.

<a name="impl-create-scope"></a>

### Choosing the Create target

Under [IMPL-SCHEMA-006A], start with the configured object, not the first subscription available to the client. These are alternative excerpts after decoding. `serviceapi` represents the target SDK. Use the [normal input parser][impl-ids] for configured ARM IDs.

**Provider scope and a separate link.** In the [ordinary Create][impl-typed-crud], the group and name identify the target within the provider subscription. Suppose the API also accepts a linked object in another subscription. Only the link property uses that object's ID:

```go
id := serviceapi.NewItemID(account.From(metadata.Client).SubscriptionId, model.ResourceGroup, model.Name)
linked, err := serviceapi.ParseLinkedID(model.LinkedId)
if err != nil {
	return err
}
properties.LinkedId = pointer.To(linked.ID())
```

**Configured parent.** Here `parent_id` supplies the subscription, group and parent name. Only the last segment comes from the child. For an SDK that takes a single scope string instead, see the [shared Create caller][impl-create-inputs].

```go
parent, err := serviceapi.ParseParentID(model.ParentId)
if err != nil {
	return err
}
id := serviceapi.NewChildID(parent.SubscriptionId, parent.ResourceGroupName, parent.ParentName, model.Name)
```

With provider A and an accepted parent in B, substituting A in the constructor redirects the child to A. The [import check][impl-import-checks], request and [persistence writes][impl-callback-identity] can all agree and still target the wrong child.

**Verified restriction.** Only if this operation requires the parent to be in the provider subscription, insert this check after parsing and before using the parent. Compare the subscription GUIDs, not the whole ARM IDs:

```go
if !strings.EqualFold(parent.SubscriptionId, account.From(metadata.Client).SubscriptionId) {
	return errors.New("`parent_id` must be in the provider subscription")
}
```

**Explicit target override.** This separate resource accepts an optional full subscription ARM ID. Omission selects the provider subscription. A malformed override returns an error rather than falling back:

```go
subscriptionId := account.From(metadata.Client).SubscriptionId
if model.SubscriptionId != "" {
	scope, err := commonids.ParseSubscriptionID(model.SubscriptionId)
	if err != nil {
		return err
	}
	subscriptionId = scope.SubscriptionId
}
id := serviceapi.NewItemID(subscriptionId, model.ResourceGroup, model.Name)
```

**Virtual resource.** Here the endpoint operates on the parent and the complete Terraform ID is the parent ID. Use this value in the [virtual identity example][impl-callback-identity], without inventing a child segment:

```go
parent, err := serviceapi.ParseParentID(model.ParentId)
if err != nil {
	return err
}
id := *parent
```

**No subscription segment.** The shared management group constructor takes the group identifier alone:

```go
id := commonids.NewManagementGroupID(model.GroupId)
```

<a name="impl-import-checks"></a>

### Import checks before Create

The [typed][impl-typed-crud] and [untyped][impl-untyped-resource] examples above guard both the GET and the import error. With overwrite disabled, a target 404 permits creation. A 403 or transport error stops it. An existing object requires import before any write. The following examples apply [IMPL-WF-002B] when the lookup serves a different purpose or lives elsewhere.

**Shared check.** Suppose several typed resources use the same scoped client and ID type. Their existing helper checks the requested ID and returns the conflict for the calling Terraform type:

```go
func checkImportConflict(ctx context.Context, metadata sdk.ResourceMetaData, resourceType string, id servicenametype.ServiceNameId) error {
	if !features.From(metadata.Client).SkipImportCheckOnCreateAndAllowOverwritingExistingResources {
		client := serviceclient.From(metadata.Client).ResourceClient
		existing, err := client.Get(ctx, id)
		if err != nil && !response.WasNotFound(existing.HttpResponse) {
			return fmt.Errorf("checking for presence of existing %s: %+v", id, err)
		}
		if !response.WasNotFound(existing.HttpResponse) {
			return metadata.ResourceRequiresImport(resourceType, id)
		}
	}
	return nil
}
```

Replace the inline check in typed Create with this call before the write. A second GET would duplicate the helper's work:

```go
if err := checkImportConflict(ctx, metadata, r.ResourceType(), id); err != nil {
	return err
}
```

**Required parent read.** Here `id` identifies a link under `parentID`. With the parent lock held, the GET returns a fully writable model with a complete, case-sensitive `[]string` of link names. A missing parent is an error, not evidence that creation can proceed. Keep the GET in both modes and preserve unrelated links:

```go
parent, err := client.Get(ctx, parentID)
if err != nil {
	return fmt.Errorf("retrieving %s: %+v", parentID, err)
}
if parent.Model == nil || parent.Model.Properties == nil {
	return fmt.Errorf("retrieving %s: missing parent properties", parentID)
}

links := parent.Model.Properties.Links
if slices.Contains(links, id.LinkName) {
	if !features.From(metadata.Client).SkipImportCheckOnCreateAndAllowOverwritingExistingResources {
		return metadata.ResourceRequiresImport(r.ResourceType(), id)
	}
} else {
	parent.Model.Properties.Links = append(links, id.LinkName)
	if _, err := client.CreateOrUpdate(ctx, parentID, *parent.Model); err != nil {
		return fmt.Errorf("creating %s: %+v", id, err)
	}
}

metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
```

**Verified exception.** In this API every parent starts with the setting and Delete restores its default. Rejecting an existing setting would reject every valid Create. This checkout uses a reasoned `AZR024` exception on the reported method. The synchronous PUT replaces the complete setting, not the parent:

```go
func (r Resource) Create() sdk.ResourceFunc { // azignore:AZR024 - every parent has this setting; Create changes its value
	return sdk.ResourceFunc{
		Timeout: 30 * time.Minute,
		Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
			var model SettingModel
			if err := metadata.Decode(&model); err != nil {
				return fmt.Errorf("decoding: %+v", err)
			}

			client := serviceclient.From(metadata.Client).SettingsClient
			id := servicenametype.NewSettingID(model.ParentID, model.Name)
			if _, err := client.CreateOrUpdate(ctx, id, servicenametype.Setting{Value: model.Value}); err != nil {
				return fmt.Errorf("setting %s: %+v", id, err)
			}

			metadata.SetID(id)
			return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
		},
	}
}
```

<a name="impl-identity"></a>

### Resource Identity wiring

Under [IMPL-WF-002D], the [typed resource][impl-typed-resource] supplies `Identity()` to the wrapper. The wrapper installs the schema and identity-aware importer, then invokes any `CustomImporter`. In the [untyped example][impl-untyped-resource], the resource supplies both explicitly. If it already has an import check, preserve it with `pluginsdk.ImporterValidatingIdentityThen(&servicenametype.ServiceNameId{}, validateImport)` rather than switching to a passthrough.

For a virtual resource whose entire identity is its parent's ID, suppose the last segment is `ParentName`. The default identity would expose `name`. To expose `parent_name`, the typed resource returns the parent ID type from `Identity()` and implements the override:

```go
func (r Resource) IdentityType() pluginsdk.ResourceTypeForIdentity {
	return pluginsdk.ResourceTypeForIdentityVirtual
}
```

Pass that same type to each identity writer, for example `pluginsdk.SetResourceIdentityData(metadata.ResourceData, id, r.IdentityType())` in Read. For an untyped virtual resource supply `pluginsdk.ResourceTypeForIdentityVirtual` to both the importer and schema generator as well as the writers. Adding a test flag alone does not change these keys.

<a name="impl-read-identity"></a>

#### Reconstructing Resource Identity in Read and List

Under [IMPL-WF-002C], start with the managed ID, not the identity already in state. In these default-identity examples, Read has parsed `metadata.ResourceData.Id()` and confirmed the object exists. List has parsed the current item's Azure ID [case-insensitively][impl-ids], created fresh `meta` and called `meta.SetID(id)`. Both have a complete `item` and a typed ID pointer. For a virtual resource, pass the [declared override][impl-identity] to the setter.

**Shared state writer.** Read returns `r.flatten(metadata, id, item)`. The shared helper writes both identity and state:

```go
func (Resource) flatten(metadata sdk.ResourceMetaData, id *items.ItemId, item *items.Item) error {
	state := ItemModel{Name: id.ItemName, Enabled: item.Enabled}
	if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
		return err
	}
	return metadata.Encode(&state)
}
```

Inside the List loop, use that same helper without a second setter:

```go
if err := r.flatten(meta, id, item); err != nil {
	sdk.SetErrorDiagnosticAndPushListResult(result, push, "encoding item", err)
	return
}
```

**Shared model conversion only.** In this existing resource `r.flatten(id, item)` returns an `ItemModel` by value without writing anything. Read completes the mapping:

```go
state := r.flatten(id, item)
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
	return err
}
return metadata.Encode(&state)
```

Here the List loop also needs its own write:

```go
state := r.flatten(id, item)
if err := pluginsdk.SetResourceIdentityData(meta.ResourceData, id); err != nil {
	sdk.SetErrorDiagnosticAndPushListResult(result, push, "setting item identity", err)
	return
}
if err := meta.Encode(&state); err != nil {
	sdk.SetErrorDiagnosticAndPushListResult(result, push, "encoding item", err)
	return
}
```

In both cases continue the [List loop][impl-list-scope] with `sdk.EncodeListResult(ctx, meta.ResourceData, &result)`. A successful List write cannot supply Read's identity.

**Check without saved identity.** For a group-scoped item, compare `subscription_id`, `resource_group_name` and `name` with the parsed ID, including user-supplied casing. With the setter removed, an ordinary refresh or import by identity can reuse those values. Older state containing only the ID and an import by ID can instead fail with `Missing Resource Identity After Read`. A partial write can leave keys unset without that diagnostic.

<a name="impl-callback-identity"></a>

### Choosing the Create operation and callback

In the [typed Create example][impl-typed-crud], plain `CreateOrUpdateThenPoll` would pass a nil callback even when the user enabled `persist_id_on_create_before_polling_for_completion`. The provider callback records the ID and identity after acceptance, before a polling failure can interrupt Create. When disabled, the provider returns nil. The successful completion writes still run in either case, before any [separate readiness check][impl-create-readiness] and the [handoff to Read][impl-create-handoff].

These alternatives show the request through successful completion under [IMPL-WF-002C]. Each uses a typed ID value, not a pointer. Check the actual client signature and identity declaration before adapting a block.

**Synchronous Create with default identity.** The request returns a response and an error. No poller is involved.

```go
if _, err := client.CreateOrUpdate(ctx, id, properties); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
```

**Asynchronous Create without Resource Identity.** This existing resource tracks only the Terraform ID. This is not an exception to [IMPL-WF-002] for new resources.

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, properties, metadata.SetIDCallback(&id)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
return nil
```

**Asynchronous Create with virtual identity.** Here `id` is the complete parent ID. Use the resource's declared identity type for both writes.

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, properties, metadata.SetIDAndIdentityWithTypeCallback(&id, r.IdentityType())); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id, r.IdentityType())
```

**Multiple requests with default identity.** The same endpoint accepts three different payloads. Only deployment creates the object. Validation cannot establish the ID, and a later settings failure must not prevent either completion write.

```go
if err := client.CreateOrUpdateThenPoll(ctx, id, validation); err != nil {
	return fmt.Errorf("validating %s: %+v", id, err)
}

if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, deployment, metadata.SetIDAndIdentityCallback(&id)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id); err != nil {
	return err
}

if err := client.CreateOrUpdateThenPoll(ctx, id, settings); err != nil {
	return fmt.Errorf("updating settings for %s: %+v", id, err)
}
return nil
```

**Asynchronous client without a callback helper.** This example applies only when the request returns an accepted operation with a poller, the ID is already known and the provider supplies the optional callback. If the client waits internally, invoking the callback after it returns is too late.

```go
result, err := client.CreateOrUpdate(ctx, id, properties)
if err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

if callback := metadata.SetIDAndIdentityCallback(&id); callback != nil {
	if err := callback(); err != nil {
		return err
	}
}

if err := result.Poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("polling for creation of %s: %+v", id, err)
}

metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
```

<a name="impl-create-readiness"></a>

### Waiting for service readiness after Create

Suppose the developer has observed that the service can still report `Configuring` after the SDK reports success. This implementation uses the service's existing GET poller to confirm `Ready` under [IMPL-WF-007]. It checks after one minute, treats only `Configuring` as pending and returns an error on failure or cancellation.

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, properties, metadata.SetIDAndIdentityCallback(&id)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id); err != nil {
	return err
}

readiness := custompollers.NewReadinessPoller(client, id, serviceapi.ReadinessStateReady, []serviceapi.ReadinessState{
	serviceapi.ReadinessStateConfiguring,
})
poller := pollers.NewPoller(readiness, time.Minute, pollers.DefaultNumberOfDroppedConnectionsToAllow)
if err := poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("waiting for %s to become ready: %+v", id, err)
}
return nil
```

The first helper identifies request, callback and provisioning failures. The second wait makes a fresh observation using the remaining Create deadline. The same code applies if the SDK also saw `Ready` but the service can report it prematurely. The GET does not resubmit the write. The [ordinary typed example][impl-typed-crud] has no follow-up wait; neither pattern is a reason to change the other.

<a name="impl-create-handoff"></a>

### Handing off from Create to Read

**Typed Create.** In the [synchronous example][impl-callback-identity], returning the identity setter's result finishes Create. On success the wrapper calls Read once with the remaining Create time and returns its result. On failure it skips Read. Returning `r.Read().Func(ctx, metadata)` instead of success would run the same refresh twice on the successful path ([IMPL-WF-002F]).

**Required follow-up.** Suppose activation needs the newly created revision and returns a non-sensitive computed `creation_reference` that GET never returns. After the ID and identity writes, this GET supplies activation, not Terraform's final refresh. Here `model` is the decoded `ServiceNameResourceModel` and activation is synchronous:

```go
current, err := client.Get(ctx, id)
if err != nil {
	return fmt.Errorf("retrieving %s for activation: %+v", id, err)
}
if current.Model == nil || current.Model.Revision == nil {
	return fmt.Errorf("retrieving %s for activation: `revision` was missing", id)
}

result, err := client.Activate(ctx, id, *current.Model.Revision)
if err != nil {
	return fmt.Errorf("activating %s: %+v", id, err)
}
if result.Model == nil || result.Model.CreationReference == nil {
	return fmt.Errorf("activating %s: `creation_reference` was missing", id)
}

model.CreationReference = *result.Model.CreationReference
return metadata.Encode(&model)
```

In [typed Read][impl-typed-crud], build `state` from the current response as usual. Before the final identity write and encode, carry over only the creation reference. A fresh import has no saved reference:

```go
var previous ServiceNameResourceModel
if err := metadata.Decode(&previous); err != nil {
	return fmt.Errorf("decoding: %+v", err)
}
state.CreationReference = previous.CreationReference
```

**Untyped Create with default identity.** Without the typed wrapper the caller invokes Read explicitly:

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, parameters, sdk.SetIDAndIdentityCallback(meta, &id, d)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

d.SetId(id.ID())
if err := pluginsdk.SetResourceIdentityData(d, &id); err != nil {
	return err
}
return resourceServiceNameRead(d, meta)
```

The [typed Read][impl-typed-crud] writes identity independently of Create. In the untyped Read, after a successful lookup and state mapping, return `pluginsdk.SetResourceIdentityData(d, id)` with the parsed ID pointer. A not-found path that clears the ID returns before this write.

<a name="impl-update-handoff"></a>

### Handing off from typed Update to Read

**Ordinary Update.** The [typed PUT example][impl-typed-crud] needs a GET to build the request. After the write completes, `return nil` lets the wrapper call lifecycle Read once and return its result. Returning `r.Read().Func(ctx, metadata)` would refresh twice if the first Read succeeded. An Update error skips Read; a Read error fails the enclosing operation ([IMPL-WF-002F]).

**Output available only on Update.** Suppose a change of tier issues a new, non-sensitive `change_reference`. Only the synchronous change response returns it. GET supplies the current tier and status, but cannot recover the reference. Here the tier change is the last planned operation and `model` holds the decoded plan:

```go
type ChangeOutput struct {
	ChangeReference string `tfschema:"change_reference"`
}
```

```go
result, err := client.ChangeTier(ctx, *id, model.Tier)
if err != nil {
	return fmt.Errorf("changing tier for %s: %+v", id, err)
}
if result.Model == nil || result.Model.ChangeReference == nil || *result.Model.ChangeReference == "" {
	return fmt.Errorf("changing tier for %s: `change_reference` was missing", id)
}
return metadata.Encode(&ChangeOutput{ChangeReference: *result.Model.ChangeReference})
```

The checked encode writes just the reference. In Read, after mapping the current GET into `state`, recover that field before the usual identity write and final encode:

```go
var saved ChangeOutput
if err := metadata.Decode(&saved); err != nil {
	return fmt.Errorf("decoding change reference: %+v", err)
}
state.ChangeReference = saved.ChangeReference
```

If the reference changed from `A` to `B`, Read must retain `B` alongside the current remote status. Copying the pre-Update snapshot would restore `A`. Encoding a fresh model without the assignment would clear `B`. An import with no saved reference has neither value.

<a name="impl-read-state"></a>

### Choosing which values survive a typed Read

The [ordinary Read][impl-typed-crud] reconstructs every field. The [creation reference][impl-create-handoff] cannot be reconstructed. Under [IMPL-WF-002H], decide which case applies to each field, not to the entire response. These excerpts follow a successful lookup and required response checks. Keep the applicable identity write before encoding.

**Conditional preservation.** Here `props.Masked` is a required Boolean. GET withholds the state-backed `value` only in masked mode. Otherwise an absent value means removal, represented by `""`. An absent `description` always means removal. Neither field is write-only.

```go
state := ItemModel{
	Name:        id.ItemName,
	Masked:      props.Masked,
	Description: pointer.From(props.Description),
}
if state.Masked {
	var previous ItemModel
	if err := metadata.Decode(&previous); err != nil {
		return fmt.Errorf("internal-error: decoding saved state for %s", id)
	}
	state.Value = previous.Value
} else {
	state.Value = pointer.From(props.Value)
}
return metadata.Encode(&state)
```

With a saved value, a masked refresh retains it but still clears a removed description. A masked import without a saved value leaves `value` empty. Switching to unmasked mode uses the current response even if the old value was sensitive. The decode diagnostic omits potentially sensitive input.

**Existing implementation with an equivalent result.** In this other model, `package_path` is a local deployment input that GET never returns. The only other tags are `name`, `enabled` and `description`. GET always supplies `enabled`; omission clears `description`.

```go
var state DeploymentModel
if err := metadata.Decode(&state); err != nil {
	return fmt.Errorf("decoding: %+v", err)
}
state.Name = id.DeploymentName
state.Enabled = props.Enabled
state.Description = pointer.From(props.Description)
return metadata.Encode(&state)
```

The decoded `package_path` survives while `false` replaces `true` and an absent description replaces the old text. Guarding that last assignment with `if props.Description != nil` would retain stale text. Conversely, encoding a fresh model without carrying over `package_path` would erase it. Check the [final write][impl-state-writes], not just the initializer.

<a name="impl-read-ownership"></a>

### Showing external changes without exposing internal metadata

Under [IMPL-SCHEMA-001], this resource manages the entire optional `tags` map. The verified GET returns all tags (nil means none), the current `enabled` flag (optional, default `true`), the effective `mode` (optional and computed) and a computed `status`. After the required response and identity checks, use the same mapping on refresh and fresh import:

```go
state := ItemModel{
	Name:    id.ItemName,
	Tags:    pointer.From(model.Tags),
	Enabled: props.Enabled,
	Mode:    props.Mode,
	Status:  props.Status,
}
return metadata.Encode(&state)
```

If configuration sets only `environment = "production"` and someone adds `owner = "John"` in Azure, Read returns both tags. Without `ignore_changes`, the next plan removes `owner`. Filtering to previously saved keys would hide that change. If someone deletes `environment`, Read drops it so Terraform can restore it. Likewise, Read reports `false` even when the schema default is `true`. The service-selected `mode` and reported `status` belong in state even when absent from configuration.

**Mixed ownership.** On a different resource the service reserves the exact tag name `system-link` case-insensitively. Its value is exposed as the computed `link` through `props.Link`. The service regenerates the tag on every write. Use the provider's `internal/tags` helper to exclude only that key from the user map:

```go
state := LinkedItemModel{
	Name: id.ItemName,
	Tags: pointer.From(tags.Filter(model.Tags, "system-link")),
	Link: props.Link,
}
return metadata.Encode(&state)
```

Copying every tag here would plan removal of `system-link` after every refresh. Filtering all unknown keys would also hide a legitimate `owner` change. Neither decision depends on whether saved tags exist.

<a name="impl-read-scope"></a>

### Preserving the managed target after Create or import

Apply [IMPL-SCHEMA-006B] to the object identified by state, not to the provider's current defaults. Start with the [configured child][impl-create-scope] or an accepted import of that same child. In this typed Read, the GET is authoritative and the model contains only the name and parent ID:

```go
id, err := serviceapi.ParseChildID(metadata.ResourceData.Id())
if err != nil {
	return err
}
resp, err := client.Get(ctx, *id)
if err != nil {
	if response.WasNotFound(resp.HttpResponse) {
		return metadata.MarkAsGone(id)
	}
	return fmt.Errorf("retrieving %s: %+v", id, err)
}
if resp.Model == nil {
	return fmt.Errorf("retrieving %s: `model` was nil", id)
}
parent := serviceapi.NewParentID(id.SubscriptionId, id.ResourceGroupName, id.ParentName)
state := ChildModel{Name: id.ChildName, ParentId: parent.ID()}
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
	return err
}
return metadata.Encode(&state)
```

With provider A and a child in B, the GET, `parent_id` and Resource Identity all refer to B. If a parent lookup is needed, pass `parent` to it. Rebuilding the child in A instead can turn a 404 there into [false removal][impl-read-absence]. Compare the [SDK migration][migration-target] even if this callback did not change.

**Virtual resource.** This untyped setting uses the complete parent ID as its own ID. The helper reads just that setting and propagates request and state errors:

```go
parent, err := serviceapi.ParseParentID(d.Id())
if err != nil {
	return err
}
return readSetting(ctx, d, *parent)
```

**Ordered relationship.** The import format is `source|destination`. Both components have the same type, so swapping them still parses. Use the same roles when looking up and removing the relationship:

```go
link, err := commonids.ParseCompositeResourceID(d.Id(), &commonids.ResourceGroupId{}, &commonids.ResourceGroupId{})
if err != nil {
	return err
}
return readLink(ctx, d, *link.First, *link.Second)
```

**Data-plane URL.** Here the custom parser returns a validated endpoint and key, not an ARM subscription. The existing resolver needs the provider subscription to find the account for that exact endpoint. A failed resolution is not evidence that the key is gone:

```go
id, err := parse.KeyID(d.Id())
if err != nil {
	return err
}
client, err := clients.ForEndpoint(ctx, account.From(meta).SubscriptionId, id.Endpoint)
if err != nil {
	return fmt.Errorf("resolving the key client: %+v", err)
}
return readKey(ctx, d, client, id.Key)
```

An independent [linked ID returned by Azure][impl-ids] keeps its own scope. It does not supply missing segments of the managed ID.

**Supported version change.** In this untyped example, [Create][versioned-create] saves `https://vault.example.invalid/secrets/item/v1`. Changing the value creates version `v2` of the same object. The endpoint and name stay fixed. Assume no intervening writes.

| Operation | Request and resulting state |
| --- | --- |
| [Update][versioned-update] | Write by name, then GET the latest version. Parse the returned versioned ID and save `https://vault.example.invalid/secrets/item/v2` with `d.SetId` before calling Read. |
| [Read][versioned-read] | GET the latest version by name. `version` comes from the response (`v2`), but `resource_id` uses the saved version and must end in `/versions/v2`. Both `versionless_id` and `resource_versionless_id` stay unchanged. |
| Later metadata update | Parse the saved ID and update the latest version at the same endpoint and name. |
| [Delete][versioned-delete] | Parse the saved ID and pass the endpoint and name to the [delete request][versioned-delete-request], not the version. |

Without the Update ID write, Read can still report `version = "v2"` while the saved ID and `resource_id` point to `v1`. Both reviews accept the supported transition and report a proven stale ID or redirect once per cause. Other operations may require a specific version; check their request builders.

<a name="impl-read-absence"></a>

### Distinguishing a missing resource from a failed Read

In the [typed Read example][impl-typed-crud], a target 404 returns `metadata.MarkAsGone(id)`, a failed request such as a 403 returns an error, and a successful GET with no required model also returns an error. These variations apply [IMPL-WF-002G] before the final identity write and encode. Contrast the [same lookups during Update][impl-update-absence].

**Supplementary lookups.** The target exists. Its definition supplies a required name. A missing definition is an error, not proof that the target disappeared. The settings endpoint, in contrast, returns 404 when the optional block is unset. Starting with a fresh `state` leaves that block empty even if it was previously configured.

```go
definition, err := definitions.Get(ctx, definitionID)
if err != nil {
	return fmt.Errorf("retrieving %s for %s: %+v", definitionID, id, err)
}
if definition.Model == nil || definition.Model.Name == nil {
	return fmt.Errorf("retrieving %s: `name` was missing", definitionID)
}
state.DefinitionName = *definition.Model.Name

settings, err := client.GetSettings(ctx, *id)
if err != nil {
	if !response.WasNotFound(settings.HttpResponse) {
		return fmt.Errorf("retrieving settings for %s: %+v", id, err)
	}
} else {
	if settings.Model == nil || settings.Model.Enabled == nil {
		return fmt.Errorf("retrieving settings for %s: `enabled` was missing", id)
	}
	state.Settings = []SettingsModel{{Enabled: *settings.Model.Enabled}}
}
```

**Relationship membership.** Here `id` identifies the link. It cannot survive deletion of its parent. The parent GET returns the complete, unpaged list of canonical, case-sensitive member keys. An omitted list is an incomplete response; a present empty list confirms the link is gone.

```go
parent, err := parents.Get(ctx, parentID)
if err != nil {
	if response.WasNotFound(parent.HttpResponse) {
		return metadata.MarkAsGone(id)
	}
	return fmt.Errorf("retrieving %s: %+v", parentID, err)
}
if parent.Model == nil || parent.Model.MemberKeys == nil {
	return fmt.Errorf("retrieving %s: `member_keys` was missing", parentID)
}
if !slices.Contains(*parent.Model.MemberKeys, id.MemberKey) {
	return metadata.MarkAsGone(id)
}
```

**Alternative locations.** The same logical object can move between two known locations. Here a 404 rules out only the queried location. Use the successful response for mapping and retain the logical ID, not the last location queried.

```go
locationID := primaryID
resp, err := client.Get(ctx, locationID)
if err != nil && response.WasNotFound(resp.HttpResponse) {
	locationID = secondaryID
	resp, err = client.Get(ctx, locationID)
}
if err != nil {
	if response.WasNotFound(resp.HttpResponse) {
		return metadata.MarkAsGone(id)
	}
	return fmt.Errorf("retrieving %s at %s: %+v", id, locationID, err)
}
if resp.Model == nil {
	return fmt.Errorf("retrieving %s at %s: `model` was nil", id, locationID)
}
```

**Effective setting.** Suppose the resource manages a registration, not the permanent record returned by GET. After checking the request error, only an explicit `false` here confirms deregistration. This is not a deletion rule for ordinary Boolean arguments.

```go
if resp.Model == nil || resp.Model.Registered == nil {
	return fmt.Errorf("retrieving %s: `registered` was missing", id)
}
if !*resp.Model.Registered {
	return metadata.MarkAsGone(id)
}
```

**State-only lifecycle.** An existing one-shot operation has no independently readable object or Resource Identity. Its parsed ID supplies the only state field. Looking up the parent would test a different object.

```go
id, err := parse.RunID(metadata.ResourceData.Id())
if err != nil {
	return err
}
return metadata.Encode(&RunModel{ParentId: id.Parent.ID()})
```

<a name="impl-import"></a>

### Import Management Pattern

Follow the provider checkout's `.golangci.yml` and import only the packages the file uses. In this example, the standard library comes first. The Azure helper and provider packages share one alphabetized group. If a file needs a blank (`_`) import for side effects, the configured `gci` order places it between those groups.

```go
import (
	"fmt"

	"github.com/hashicorp/go-azure-helpers/resourcemanager/commonschema"
	"github.com/hashicorp/terraform-provider-azurerm/internal/tf/pluginsdk"
	"github.com/hashicorp/terraform-provider-azurerm/internal/tf/validation"
)
```

In service implementations, use `internal/tf/pluginsdk` for Plugin SDK schema types and `internal/tf/validation` for the validators it exposes. Import `internal/services/{{SERVICE_NAME}}/client` as `{{SERVICE_NAME}}client`. Under [IMPL-WF-006A], moving an `internal/clients` import into a shared helper still pulls in every service. Pass the [configured operation client][impl-clients] to the helper instead. `internal/clients/account` is a separate, narrow package.

<a name="impl-diff-imports"></a>

### CustomizeDiff Import Requirements

A typed resource returns an `sdk.ResourceFunc` from its `CustomizeDiff()` method. An untyped resource sets `CustomizeDiff` on `pluginsdk.Resource`. Service code that names the diff type uses `*pluginsdk.ResourceDiff` from `internal/tf/pluginsdk`; neither callback needs a direct `helper/schema` import. See [CustomizeDiff Validation Patterns][impl-diff] for both forms.

---

## Coding Standards

### Naming Conventions

#### Package Names
- Use the resource directory's name (including underscores) for the declaring package. Acceptance tests use the corresponding external `_test` package.

#### Function Names
- **Exported functions**: PascalCase (e.g., `CreateResource`, `ValidateInput`)
- **Unexported functions**: camelCase (e.g., `parseResourceID`, `buildParameters`)

**Typed Resource Implementation:**
- **Resource struct methods**: Use receiver methods on struct types
  - Example: `(r Resource) Create()` in the resource package
- **Model structs**: Use PascalCase with descriptive suffixes
  - Examples: `ServiceNameModel`, `ServiceNameDataSourceModel`

**UnTyped Resource Implementation:**
- **Resource CRUD functions**: `resource[ResourceType][Operation]`
  - Examples: `resourceVirtualMachineCreate`, `resourceStorageAccountRead`
- **Data source functions**: `dataSource[ResourceType]`
  - Examples: `dataSourceVirtualMachine`, `dataSourceResourceGroup`

#### Variable Names
- **Exported variables**: PascalCase
- **Unexported variables**: camelCase
- **Constants**: PascalCase for exported, camelCase for unexported
- **Acronyms**: Keep uppercase (e.g., `resourceGroupID`, `vmSSH`, `apiURL`)

### Error Handling Standards

#### Typed Resource Error Patterns

See the [typed Read error example][errors-typed] for a missing object or failed lookup and the [typed Create example][impl-typed-crud] for model decoding and the overwrite-aware import check.

#### UnTyped Error Patterns

The [untyped Read example][errors-untyped] handles a missing target before returning other lookup failures. It emits the removal diagnostic itself, unlike the typed helper.

#### Common Error Standards (Both Approaches)

Apply [IMPL-ERR-001] to [static messages, formatted values and underlying errors][errors-wrapping]. For an ID parser that already explains the failure, see [Parsing Error Context][errors-parsing] under [IMPL-ERR-002].

### File Organization

#### Directory Structure
- **Resources, data source and list companions, and tests**: See the [resource package][impl-typed-resource]; do not infer the owning resource from a basename such as `r_read.go` or `resource_test.go`.
- **Validation files**: See [validator placement][schema-validation] for when to use `internal/services/[service]/validate/`.
- **Utility files**: Check for an existing service helper before extracting a new one. For resource-package helpers, see [helper ownership][impl-helpers].
- **Registration**: Each service has a `registration.go` file

#### File Naming
- Use snake_case for file names
- Keep files focused on single responsibility
- Aim for files under 1000 lines when possible
- Separate complex logic into utility functions

---

## Coding Style

<a name="impl-copyright"></a>

### Copyright Header

Under [IMPL-CODE-003], the [example configuration][header-config] gives a new `item.go` or `item_test.go` this header:

```go
// Copyright IBM Corp. 2014, 2026
// SPDX-License-Identifier: MPL-2.0
```

The same content uses `# ` in a [Terraform file][header-tf], HCL, PowerShell, Python or YAML. In a [shell script][header-shell], keep the interpreter line first:

```sh
#!/bin/bash
# Copyright IBM Corp. 2014, 2026
# SPDX-License-Identifier: MPL-2.0
```

An [existing XML file][header-xml] uses a different comment form. Keep its `2025` header because the full text matches `header.license.pattern`:

```xml
<!--
 Copyright IBM Corp. 2014, 2025
 SPDX-License-Identifier: MPL-2.0
-->
```

| Change in this checkout | Authoring and review outcome |
| --- | --- |
| A new `item_test.go` and its neighbor `item_gen.go` have no header. | Add the Go header to `item_test.go` only. `**/*_gen.go` excludes the neighbor. In review, name `item_test.go` and recommend `make copyright-fix`, then `make copyright`. |
| `examples/item/main.tf` changes the SPDX identifier to `MPL-2.X` but keeps a valid 2025 copyright line. | Restore `# SPDX-License-Identifier: MPL-2.0` and verify with `make copyright`. A working-tree repair does not clear a committed violation. |
| A script moves from an excluded directory to a covered path without changing its contents. | Check the destination and add the missing header below the shebang. In contrast, an unrelated edit to a file already missing a required header does not introduce the omission. |
| An excluded workflow already has a header. A function example under `documentation/examples/` has none. | Leave the workflow header alone. Keep the function input header-free under [DOCS-FUNC-004], not simply because it is excluded. |

Check the revision first. For example, `.changelog/*.hcl` was covered [before the exclusion][header-before] but not in the configuration above. Before license-eye, [this revision's Go guide][header-legacy] specified `2025` when adding or updating a header, not the [scanner's `2023`][header-scanner] or the later template's `2026`.

### Code Formatting (gofmt/gofumpt Enforced)
- **gofmt**: All Go code must be formatted with `gofmt` (automatically handled by most editors)
- **gofumpt**: Use `gofumpt` for stricter formatting that enforces additional style rules beyond gofmt
- **Imports**: The provider's `make goimports` target runs both `goimports` and `gci`; standalone `goimports` can preserve incorrect groups. See [Import Management Pattern][impl-import].
- **Indentation**: Use tabs (Go standard, handled by gofmt/gofumpt)
- **Line Length**: Aim for 120 characters max, break longer lines sensibly

### Basic Go Naming Conventions

#### Basic Rules
- **Exported identifiers**: Use PascalCase (e.g., `CreateResource`, `ValidateInput`)
- **Unexported identifiers**: Use camelCase (e.g., `parseResourceID`, `buildParameters`)
- **Acronyms**: Keep as uppercase (e.g., `resourceGroupID`, `vmSSH`, `apiURL`)
- **Interface names**: Often end with 'er' (e.g., `ResourceProvider`, `Validator`)

### Variable Assignment Standards

#### Simplified Variable Assignment Pattern

**PREFERRED - Direct Assignment:**
```go
name := d.Get("name").(string)
enabled := d.Get("enabled").(bool)
```

**FORBIDDEN - Unnecessary Variable Assignment:**
```go
nameFromConfig := d.Get("name").(string)
name := nameFromConfig
```

### Comment Guidelines

#### Minimal Comment Standards

Use the [worked comment checks][clarity-comments] under [IMPL-CODE-001] to distinguish required explanations from discretionary context and routine narration.

---

## Azure SDK Integration

<a name="impl-pointers"></a>

### Pointer Package Usage

Use the [provider's pointer helpers][pointer-helpers]. `pointer.To` preserves an explicit zero or `false`, but it cannot determine [whether the argument was configured][impl-create-presence]. `pointer.From` returns the type's zero value for a nil pointer.

```go
request.Enabled = pointer.To(false)
request.TimeoutSeconds = pointer.To(int64(0))
state.Enabled = pointer.From(response.Enabled)
state.TimeoutSeconds = pointer.From(response.TimeoutSeconds)
```

If nil means a nonzero fallback or should preserve a previous value, [check for nil before assigning][impl-patterns]. An unconditional `pointer.From` would replace that value with the zero value.

**Enum pointer boundary rules:**

- Use `pointer.FromEnum(...)` only when dereferencing an SDK/API enum pointer such as `*EnumType` from an Azure model.
- Use `pointer.ToEnum[...]` only when assigning a Terraform/config string into an SDK/API field that expects `*EnumType`.
- Inspect Terraform values directly during `CustomizeDiff` ([IMPL-SCHEMA-013]). A decoded string is valid input to `ToEnum` when building an SDK request, not a pointer to pass to `FromEnum`.
- For plan-time presence and knownness, see [CustomizeDiff Validation Patterns][impl-diff].

```go
properties.Mode = pointer.ToEnum[serviceapi.Mode](block["mode"].(string))
state.Mode = pointer.FromEnum(properties.Mode)
```

This assumes `mode` is a validated string in the decoded block and `properties.Mode` is a `*serviceapi.Mode`. See the [provider's encryption expander][encryption-expander] for a concrete assignment. By contrast, `pointer.FromEnum(diff.Get("mode").(string))` does not compile: its argument is a string, not an enum pointer.

### Pointer Dereferencing Best Practices

**PREFERRED - Use `pointer.From()` for consistent dereferencing:**
```go
// GOOD - Use pointer.From() for safe dereferencing
state.DisplayName = pointer.From(props.DisplayName)
state.Tags = pointer.From(model.Tags)
```

For an ID property, dereferencing alone does not normalize casing. See [Resource ID Management][impl-ids].

**Avoid a manual check when nil should produce the zero value:**
```go
if props.DisplayName != nil {
    state.DisplayName = *props.DisplayName
}
```

<a name="impl-clients"></a>

### Client Management Pattern

For [IMPL-WF-006A], identify the Azure method before choosing its client. A typed resource can still call the legacy Microsoft SDK: converting its Terraform model does not make that SDK eligible for a new field. Conversely, an untyped resource can use `go-azure-sdk` without converting its Terraform model.

Suppose Read resolves the parent with a `go-azure-sdk` ARM client, then uses a Kermit data plane factory to retrieve a child by endpoint, name and version. The ARM client's `Get` cannot replace the child request. If the checkout provides an equivalent `go-azure-sdk` data plane operation, compare the [request targets][migration-target]: the replacement uses the child's endpoint and data plane authorizer, and its ID carries the same name and version. A shared factory can still serve other Kermit callers. Its import alone does not show that the migrated Read still uses Kermit.

For example, when the service lacks an ARM client, this `NewClient` excerpt uses the checkout's `common.ClientOptions` and a generated constructor that returns an error:

```go
func NewClient(o *common.ClientOptions) (*Client, error) {
	c, err := items.NewItemsClientWithBaseURI(o.Environment.ResourceManager)
	if err != nil {
		return nil, fmt.Errorf("building Items client: %+v", err)
	}
	o.Configure(c.Client, o.Authorizers.ResourceManager)
	return &Client{ItemsClient: c}, nil
}
```

If `Build` already assigns the returned `*Client` to the service field, adding `ItemsClient` inside it does not require a second aggregate field or a change to the generated getter. For a new handwritten field `Example *exampleclient.Client`, the matching assignment in `Build` is:

```go
if client.Example, err = exampleclient.NewClient(o); err != nil {
	return fmt.Errorf("building clients for Example: %+v", err)
}
```

If the existing constructor returns only a client, use its single result. If `Build` calls `buildAutoClients` and that builder already initializes the field in `internal/clients/client_gen.go`, do not repeat the assignment above. For a data plane endpoint discovered at runtime, follow the configured factory or clone instead of copying the ARM setup.

Suppose a service package exposes both `From` and `AutoFrom`. Match the required method to the client returned by each helper, not to the name of the resource package:

| Configured operation | Typed callback |
| --- | --- |
| `ItemsClient` on the handwritten service client | `exampleclient.From(metadata.Client).ItemsClient` |
| `Widgets` on the versioned client exposed by the second getter | `exampleclient.AutoFrom(metadata.Client).V20240401.Widgets` |

In a package with just one mapping, `From` can itself return `*AutoClient`. The same versioned operation would then use `exampleclient.From(metadata.Client).V20240401.Widgets`. If the service constructor returns the versioned SDK client directly, select `exampleclient.From(metadata.Client).Widgets` without inserting a local wrapper or version field.

For example, compare the production import paths when a shared helper changes:

| Path from the resource | Review outcome under [IMPL-WF-006A] |
| --- | --- |
| Resource imports a helper that imports `internal/clients` to select `ItemsClient`. | The resource now depends on every service, even if its own file is unchanged. Pass `serviceclient.From(metadata.Client).ItemsClient` to the helper and remove the aggregate import. |
| Resource imports `internal/clients/account` for `account.From(metadata.Client)` and the helper takes the configured operation client. | The account subpackage is not an import of `internal/clients`. An allowed provider builder or an excluded test harness reaching the aggregate does not establish a production dependency. |

#### Typed Resource Client Usage

Pass `metadata.Client` to the selected accessor. Use `account.From(metadata.Client)` for account details. The [typed Create and Read examples][impl-typed-crud] use the ordinary `From` mapping.

<a name="impl-untyped-clients"></a>

#### Untyped Client Usage

Pass `meta` directly to the selected accessor, `account.From(meta)` and the operation's timeout helper, as in the [untyped Create][impl-untyped-resource]. For the second getter above, use `exampleclient.AutoFrom(meta).V20240401.Widgets`. Select the ID constructor and operation from the target client. For example, this [provider Create][resource-group-create] uses a shared ID and `CreateOrUpdate` followed by a separate replication check.

<a name="impl-framework-clients"></a>

#### Framework client usage

The [Action receiver][impl-actions] passes `ctx` to `Defaults`; the [ephemeral receiver][impl-ephemeral] does not. Both helpers allow absent provider data during validation and diagnose incompatible data. The List wrapper already configures `metadata.Client`. A pure provider function needs none of these clients.

### Schema Design Patterns

#### Common Schema Patterns

For this resource, `name` identifies the final ID segment and `resource_group_name` identifies its parent. The following entries are from its argument map:

```go
"name": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ForceNew:     true,
    ValidateFunc: validate.ServiceName,
},
"resource_group_name": commonschema.ResourceGroupName(),
"location":            commonschema.Location(),
"size": {
    Type:     pluginsdk.TypeString,
    Optional: true,
},
"tags": commonschema.Tags(),
```

Omitting `ForceNew` does not implement an update to `size`; verify that the resource's Update path applies the change. See [Field Ordering Standards][schema-order] for a typed schema with separate computed attributes.

#### ValidateFunc Patterns

Compare [two validators for the same SDK enum][schema-enums] under [IMPL-SCHEMA-004]. An explicit list can be correct even when the SDK exposes `PossibleValuesForMode()`. Check both what the validator admits and what it excludes.

For [IMPL-SCHEMA-005], see the [validator placement examples][schema-validation] for direct reuse, inline composition, a single parse and a service-local validator.

<a name="impl-mapping"></a>

#### Expand/Flatten Function Patterns

Choose the mapping from the caller under [IMPL-WF-001C]. The next two examples are **alternatives** for the same singleton block, not two implementations to add to one resource. Compare [repeatable and primitive inputs][impl-collections] with their [flattened results][impl-flatten] and see [helper ownership][impl-helpers] for reuse.

- `configuration` is an optional `TypeList` with `MaxItems: 1`. A configured block requires `logging_enabled` (`TypeBool`) and `priority` (`TypeInt`, 0 to 100). Both `false` and `0` must reach the request.
- Assume `serviceapi.Configuration` has `LoggingEnabled *bool` and `Priority *int64`. In this example only, missing child values on Read mean `false` and `0`, and returned priorities fit in `int`. Verify those assumptions before using `pointer.From` or narrowing a number.
- No block maps to `nil` on Create. A missing API object maps to no block on Read. Neither proves that omission clears a previous configuration on Update ([IMPL-PATCH-002]).

<a name="impl-typed-model"></a>

##### Typed model

After checking the error from `metadata.Decode(&model)`, pass `model.Configuration` to the expander. On Read, assign `state.Configuration = flattenServiceConfiguration(props.Configuration)` before `return metadata.Encode(&state)`. The SDK converts between Plugin SDK values and the tagged fields.

```go
type ServiceModel struct {
    Configuration []ConfigurationModel `tfschema:"configuration"`
}

type ConfigurationModel struct {
    LoggingEnabled bool  `tfschema:"logging_enabled"`
    Priority       int64 `tfschema:"priority"`
}

func expandServiceConfiguration(input []ConfigurationModel) *serviceapi.Configuration {
    if len(input) == 0 {
        return nil
    }

    return &serviceapi.Configuration{
        LoggingEnabled: pointer.To(input[0].LoggingEnabled),
        Priority:       pointer.To(input[0].Priority),
    }
}

func flattenServiceConfiguration(input *serviceapi.Configuration) []ConfigurationModel {
    if input == nil {
        return []ConfigurationModel{}
    }

    return []ConfigurationModel{{
        LoggingEnabled: pointer.From(input.LoggingEnabled),
        Priority:       pointer.From(input.Priority),
    }}
}
```

For example, `false` and `0` should produce two non-nil pointers and round-trip as **one block**, not an empty list. Replacing `[]ConfigurationModel` with `[]any` removes the nested field tags the SDK uses. Check the decoded fields and saved values even when no error is returned.

##### Direct Plugin SDK access during maintenance

Here the caller passes `d.Get("configuration").([]any)` and checks the error from `d.Set("configuration", flattenServiceConfiguration(props.Configuration))`. The schema above supplies the block map and its child types. `any` is an alias for `interface{}`; changing the spelling does not convert a raw list to a model slice.

```go
func expandServiceConfiguration(input []any) *serviceapi.Configuration {
    if len(input) == 0 || input[0] == nil {
        return nil
    }

    raw := input[0].(map[string]any)
    return &serviceapi.Configuration{
        LoggingEnabled: pointer.To(raw["logging_enabled"].(bool)),
        Priority:       pointer.To(int64(raw["priority"].(int))),
    }
}

func flattenServiceConfiguration(input *serviceapi.Configuration) []any {
    if input == nil {
        return []any{}
    }

    return []any{
        map[string]any{
            "logging_enabled": pointer.From(input.LoggingEnabled),
            "priority":        int(pointer.From(input.Priority)),
        },
    }
}
```

<a name="impl-collections"></a>

##### Expanding collections in Create

Under [IMPL-WF-001C], the `MaxItems: 1` constraint above makes the guarded `input[0]` sufficient. The following typed inputs also decode to slices, but each accepts multiple values.

```go
type CollectionModel struct {
	Targets []TargetModel     `tfschema:"target"`
	Members []MemberModel     `tfschema:"member"`
	Modes   []string          `tfschema:"modes"`
	Labels  map[string]string `tfschema:"labels"`
}

type MemberModel struct {
	Name   string `tfschema:"name"`
	Region string `tfschema:"region"`
}
```

**Ordered blocks.** In the [shared target example][impl-helpers], `target` is an optional `TypeList` accepting up to five blocks. Each requires `name`, `enabled` and `priority`. The SDK accepts a slice with `omitempty`; here an empty list on Create means omission.

```go
type TargetModel struct {
	Name     string `tfschema:"name"`
	Enabled  bool   `tfschema:"enabled"`
	Priority int64  `tfschema:"priority"`
}

func expandTargets(input []TargetModel) []serviceapi.Target {
	if len(input) == 0 {
		return nil
	}

	targets := make([]serviceapi.Target, 0, len(input))
	for _, target := range input {
		targets = append(targets, serviceapi.Target{
			Name:     target.Name,
			Enabled:  pointer.To(target.Enabled),
			Priority: pointer.To(target.Priority),
		})
	}
	return targets
}
```

With `properties.Targets = expandTargets(model.Targets)`, inputs `("first", true, 5)` and `("second", false, 0)` must reach the request in that order. Test the second block's values, not just the count: appending `input[0]` twice would also produce two entries.

**Existing set.** The shipped `member` `TypeSet` identifies each member by its `name` and `region` together. The decoder supplies `model.Members` as a slice of tagged blocks. The API accepts members in any order. That fact alone would not justify [choosing a set][schema-collections] for a new field under [IMPL-SCHEMA-009A].

```go
properties.Members = make([]serviceapi.Member, 0, len(model.Members))
for _, member := range model.Members {
	properties.Members = append(properties.Members, serviceapi.Member{
		Name:   member.Name,
		Region: member.Region,
	})
}
```

`("team", "east")` and `("team", "west")` must both survive. A map keyed only by name would lose one. Reversing the input order or repeating an identical member does not change membership. For a direct Plugin SDK read, `d.Get("member").(*pluginsdk.Set).List()` supplies raw elements in hash order, not configuration order.

**Primitive values.** A required `modes` `TypeList` has string elements validated against the supported SDK values. Here `model.Modes` is `[]string` and the API expects `[]serviceapi.Mode` in the supplied order:

```go
properties.Modes = make([]serviceapi.Mode, 0, len(model.Modes))
for _, mode := range model.Modes {
	properties.Modes = append(properties.Modes, serviceapi.Mode(mode))
}
```

For an API that accepts repeated modes, `["A", "B", "A"]` stays `["A", "B", "A"]`. No element is a block map.

<a name="impl-flatten"></a>

##### Flattening collections for Read and List

Continue the [collection example][impl-collections]. Here a complete response contains the target and member slices shown above, `Modes []serviceapi.Mode` and computed `Labels map[string]string`. Target order is authoritative, omitted targets mean none, and the service defines absent `Enabled` and `Priority` as `false` and `0`. As in the [singleton example][impl-typed-model], those values do not mean the block is absent.

```go
func flattenCollections(props serviceapi.Properties) CollectionModel {
	state := CollectionModel{
		Targets: make([]TargetModel, 0, len(props.Targets)),
		Members: make([]MemberModel, 0, len(props.Members)),
		Modes:   make([]string, 0, len(props.Modes)),
		Labels:  props.Labels,
	}
	for _, target := range props.Targets {
		state.Targets = append(state.Targets, TargetModel{
			Name:     target.Name,
			Enabled:  pointer.From(target.Enabled),
			Priority: pointer.From(target.Priority),
		})
	}
	for _, member := range props.Members {
		state.Members = append(state.Members, MemberModel{
			Name:   member.Name,
			Region: member.Region,
		})
	}
	for _, mode := range props.Modes {
		state.Modes = append(state.Modes, string(mode))
	}
	return state
}
```

Call this conversion inside the [shared resource flattener][impl-helpers] after verifying the response. Read and List both use it. If List returns only a summary, obtain required detail before mapping; do not interpret missing detail as an empty collection. Keep [saved values][impl-read-state] specific to the caller. A lookup exposing only names does not need the managed state writer.

Check the encoded result, not just the slices:

- The second target remains `("second", false, 0)`. A removed optional target list has zero blocks, not one blank block. `MaxItems: 1` on a singleton would not stop the state writer from writing two.
- The modes remain `["A", "B", "A"]`. Each label retains its key and value. Do not deduplicate the modes or turn a keyed map into a list.
- Both `("team", "east")` and `("team", "west")` survive the existing set with two configurable fields. If the set function uses only `name`, the two collapse. The default nested set function also ignores a computed-only `region` alongside configurable `name`, but includes it when **all** children are computed. Check what the schema needs to distinguish.

**Different ordering contract.** Suppose instead that configuration requires unique priorities in ascending order, but GET can return any sequence. In that variant only, sort the freshly built target blocks together before returning `state`:

```go
slices.SortFunc(state.Targets, func(a, b TargetModel) int {
	return cmp.Compare(a.Priority, b.Priority)
})
```

This restores the declared order without detaching a target's fields. Applying it to the original example would incorrectly move the second target before the first.

<a name="impl-state-writes"></a>

##### Mixed state writes

For [IMPL-WF-001C], suppose a typed Read keeps the raw `configuration` flattener above during a conversion. The schema contains `configuration`, but the model passed to `Encode` has only a tagged `name` field. After the lookup and identity checks:

```go
state := ItemModel{Name: name}
if err := metadata.ResourceData.Set("configuration", flattenServiceConfiguration(props.Configuration)); err != nil {
	return fmt.Errorf("setting `configuration`: %+v", err)
}
return metadata.Encode(&state)
```

Here `Encode` writes only `name`. The direct write survives, including the empty list that clears a previous block when the API omits it. Compare a [provider Read][connector-read] with the [fields in its model][connector-model].

**Counterexample:** Add an active `tfschema:"configuration"` slice to `ItemModel` but leave the code above unchanged. The [encoder][resource-encoder] writes the unpopulated slice over the populated block. Instead, switch to the [typed flattener][impl-typed-model] and replace the direct setter with `state.Configuration = flattenServiceConfiguration(props.Configuration)` before encoding. A returned block containing `false` and `0` now survives as one block.

<a name="impl-ids"></a>

### Resource ID Management

The [typed CRUD example][impl-typed-crud] builds the ID from the [Create target][impl-create-scope] and parses canonical state in Read. The client takes a typed ID in `client.Get(ctx, *id)`. An ID returned by that call needs case-insensitive parsing even when it represents the same type ([IMPL-SCHEMA-006]).

For example, suppose the same resource also exposes a linked object of its own type. In Read, `metadata.ResourceData.Id()` is canonical Terraform state, while `props.LinkedResourceId` came from Azure. Keep the two IDs separate:

```go
id, err := servicenametype.ParseServiceNameID(metadata.ResourceData.Id())
if err != nil {
	return err
}
```

After the successful GET and nil checks, with a fresh state model:

```go
if props.LinkedResourceId != nil {
	linked, err := servicenametype.ParseServiceNameIDInsensitively(*props.LinkedResourceId)
	if err != nil {
		return err
	}
	state.LinkedResourceId = linked.ID()
}
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
	return err
}
return metadata.Encode(&state)
```

Here `linked` supplies an attribute, not the managed object's identity. In a [List result][service-plan-list], the object's own ID comes from Azure. Parse it insensitively, report a parse error through the result diagnostic, and use the resulting typed ID for both `meta.SetID(id)` and the shared flattener. There is no need to parse an unused copy of an ID just because the response includes one.

For example, this [SDK response model][diagnostic-settings-model] has an optional `StorageAccountId *string`. In a fresh state model where absence maps to an empty string:

```go
if props != nil && props.StorageAccountId != nil {
	id, err := commonids.ParseStorageAccountIDInsensitively(*props.StorageAccountId)
	if err != nil {
		return err
	}
	state.StorageAccountId = id.ID()
}
```

Here a nil pointer means absent. A present but malformed ID returns an error. For a scoped response ID, parsing the outer ID can leave `Scope` as a raw string. That scope also came from Azure: use the matching case-insensitive typed parser before writing its `.ID()` to state.

<a name="impl-id-parsers"></a>

### Resource ID Parser Precedence

- Prefer resource-specific parsers and validators from `hashicorp/go-azure-sdk` when the SDK package already exposes them for the target resource.
- Use `hashicorp/go-azure-helpers/resourcemanager/commonids` for shared cross-service IDs and composite IDs joined with `|`.
- Use provider-generated legacy parse and validate helpers only when neither `go-azure-sdk` nor `commonids` currently support the ID shape.

For the same ID supplied as an argument, use `commonids.ValidateStorageAccountID` in the schema and the ordinary parser when building the request:

```go
id, err := commonids.ParseStorageAccountID(config.StorageAccountId)
if err != nil {
	return err
}
request.StorageAccountId = pointer.To(id.ID())
```

This assumes a required argument and a `*string` request field. The [two helpers][storage-account-id] return the same ID type. Only the response example accepts `/resourcegroups/` and emits `/resourceGroups/` without changing the group name.

For import, follow the registered validator or custom importer. Do not retry rejected input with the response parser. Repair [known legacy state casing][migration-state] in the upgrader, not by changing which IDs users can supply.

### Codebase Orientation and Build Context

- When explaining provider directory layout, service-package boundaries, or typed-versus-untyped implementation choices, align the explanation to the upstream high-level overview rather than inventing local package terminology.
- When explaining terms such as `Service Package`, `Typed Resource`, `Typed Plugin SDK`, `Resource ID Parser`, or `Terraform Managed Resource ID`, use the upstream glossary definitions consistently.
- When a contributor asks how to build the provider locally, treat the upstream building guide as the canonical entry point for the current build flow rather than inventing repo-specific build commands.

### Extending Existing Resources and Data Sources

- When adding a managed argument, map Create and Read, then check [which changes Update handles][impl-replacement]. Map computed-only results on Read.
- When extending an existing resource or data source, do not reorder untouched existing schema or model properties in the same PR just to improve local ordering or style. Keep the functional addition isolated and do any ordering cleanup in a separate follow-up PR.
- Treat default-value changes and property renames as breaking-change-sensitive work. Review the breaking-change guidance before changing defaults, Optional/Computed behavior, or public property names.
- For data sources, add new computed attributes in canonical order, set them explicitly in read, extend the basic data source test with direct checks, and update docs last.
- For resources, new optional properties usually belong in an existing non-basic or complete test; new required properties must be reflected across existing configs.

### Service Packages, Features Block Changes, and List Resources

- For a new service, follow the [provider registration and generation example][impl-registration].
- For a new provider feature, follow the setting through `internal/features`, `internal/provider`, `internal/provider/framework` and the target resource. Under [IMPL-TEST-003], compare [configuration and resource coverage][tests-feature-flags] with routine use of an existing feature.
- For new managed resources, check [List support][impl-list-support] alongside the identity and documentation obligations under [IMPL-WF-002] and [IMPL-WF-003].
- For an existing parent, apply [IMPL-WF-002A] to the retrofit, including Terraform 1.14 query tests and List docs. Check [query scope][impl-list-scope] separately from registration.
- For [IMPL-WF-004], follow the [ephemeral factory][impl-ephemeral] to the resource package. Check the ephemeral page under `website/docs/ephemeral-resources/` and the [Terraform 1.10 tests][tests-specialized] under [TEST-WF-004].
- For [IMPL-WF-004A], follow the [Action factory][impl-actions] through `Metadata` and `Configure` to `Invoke`, its invocation tests and the documented Action.
- For [IMPL-WF-005], follow the [provider factory][impl-functions] from the unqualified name through the signature and result to the Terraform call in tests and documentation.

<a name="impl-list-support"></a>

#### Checking List support

For [IMPL-WF-002], compare the managed ID and Read path with the target API version's collection operations and result models. For example:

- **Parent-scoped collection:** Read addresses `parents/{parent}/items/{item}`. The API lists items under one parent and returns their IDs. This supports a [parent-only query][impl-list-scope] even without a subscription-wide List.
- **Fixed child:** Read addresses `parents/{parent}/settings/default`. The API exposes one configuration per parent, only by Get. The SDK's List returns parents, not configurations. A PR explanation could say: "The API only retrieves the fixed settings object by parent ID. It cannot enumerate settings objects. Please apply `list-not-supported` for this resource."
- **Uncertain result type:** A collection returns several types of child, but the available model does not establish whether it includes the managed type. Check the response IDs and discriminator for that API version before deciding. A method named `List` alone answers neither question.

For a new parent-scoped item, include the primary page and the List page under [IMPL-WF-003]. For the new fixed child with an approved List exception, keep the primary page and identity; omit only the List deliverables. Adding the parent-scoped query to an existing resource instead is a [retrofit][impl-decisions] under [IMPL-WF-002A].

<a name="impl-list-binding"></a>

#### Binding a List to its managed resource

The [Framework registration][impl-framework-services] returns `item.ListResource{}` in both examples. Under [IMPL-WF-002E], trace `Metadata` and `ResourceFunc()` separately. The wrapper takes both the state and identity schemas from `ResourceFunc()`. These excerpts omit the `List` operation.

**Typed parent:** `Resources()` returns `item.Resource{}`. In the `item` package:

```go
func (ListResource) Metadata(_ context.Context, _ resource.MetadataRequest, response *resource.MetadataResponse) {
	response.TypeName = Resource{}.ResourceType()
}

func (ListResource) ResourceFunc() *pluginsdk.Resource {
	return sdk.WrappedResource(Resource{})
}
```

**Untyped parent:** `SupportedResources()` maps `azurerm_example_item` to `item.RegisterResource()`. Reuse the parent name constant and constructor in the same package without converting the parent:

```go
func (ListResource) Metadata(_ context.Context, _ resource.MetadataRequest, response *resource.MetadataResponse) {
	response.TypeName = itemResourceName
}

func (ListResource) ResourceFunc() *pluginsdk.Resource {
	return RegisterResource()
}
```

<a name="impl-list-scope"></a>

#### List query scope

After [checking the managed parent][impl-list-binding], compare the query inputs with the operations that can enumerate it under [IMPL-WF-002E].

- **Subscription and resource group:** With `sdk.DefaultListModel`, start from `metadata.SubscriptionId`, use a supplied `subscription_id` instead, then select the group operation when `resource_group_name` is set. Check the actual SDK signatures: `ListComplete` does not identify a scope by name.
- **Parent only:** For a hierarchy of group, collection, parent and item, `ListResourceConfigSchema` exposes a required `parent_id` with the matching validator, not the default subscription and group fields or a collection ID. After checking configuration decoding diagnostics, the request can look like this:

```go
parent, err := items.ParseParentID(data.ParentId.ValueString())
if err != nil {
	sdk.SetResponseErrorDiagnostic(stream, "parsing parent ID", err)
	return
}
page, err := client.ListByParentComplete(ctx, *parent)
if err != nil {
	sdk.SetResponseErrorDiagnostic(stream, "listing items", err)
	return
}
```

For each entry in `page.Items`, parse the Azure ID **insensitively**, unlike the configured parent ID. Create fresh resource data, set the ID and use the [shared mapping and identity writer][impl-read-identity] before `sdk.EncodeListResult`. Follow [IMPL-WF-010] for deferred calls, fatal diagnostics and `push` returning false.

Consider two parents in the same group, each with an item named `example`:

- **Parent-only API:** A query for the first parent that discovers every parent in the group and returns both items has the wrong scope, even if both identities are correct. If the first item's summary also lacks a requested `location` that only `Get` returns, fixing the filter alone leaves state incomplete. Fetch the detail with a live context using the original deadline before flattening.
- **Group listing supported:** A query for the whole group can correctly return both items. If both summaries supply all requested fields, neither a required parent ID nor a per-item `Get` is justified.

Official upstream references:

- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/building-the-provider.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-feature.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-resource.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-data-source.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-service-package.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/high-level-overview.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-glossary.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-ids.md`

---

## AI Coding Guidance

### Smart Code Generation Patterns

<a name="impl-decisions"></a>

#### Resource Implementation Decision Tree

Start with [the registered surface][impl-model], then choose the work:

- **Explicit migration:** Leave managed resource execution to [`/aztf-migrate`](../../skills/aztf-migrate/SKILL.md). For legacy polling migrations, consult [`custom-poller-migration`](../../skills/custom-poller-migration/SKILL.md).
- **Existing flat target:** Follow the [mixed registration example][impl-flat-resources] under [IMPL-WF-001B].
- **Existing packaged surface:** Keep its SDK and layout. For example, adding a query to an existing parent introduces a list resource, not a new parent. Apply [IMPL-WF-002A] to the retrofit.
- **New surface:** Start a managed resource in the [typed resource package][impl-resource-package] on current AzureRM. For a data source, use the [paired or standalone typed lookup][impl-data-sources]. For a specialized surface, use its entry in the [registration and operation table][impl-model].
- **Unclear target:** Identify the missing registration, interface or intent rather than guessing from a nearby file.

<a name="impl-variants"></a>

#### Cross-Implementation Consistency Validation

Under [IMPL-SCHEMA-001], compare what users can configure and what happens when they omit a value. Check each platform's API constraints, schema, defaults and plan-time checks before reusing a sibling's validator.

For example, if both variants support `Standard` but only the second supports `Premium`, both should accept `Standard`. Only the second should accept `Premium` or enforce a setting required by that tier. Check the [tests][tests-consistency] and [documentation][docs-variants] against each variant's behavior.

#### Template Selection Guide

- **New managed resource:** On current AzureRM, use the [split typed resource package][impl-resource-package] under [IMPL-WF-001E] from the start, even for a small resource. Declare `Resource` in `resources/service_name/resource.go`, register `service_name.Resource{}` in the service's `Resources()` and implement only the supported [typed operations][impl-typed-crud]. Follow [helper ownership][impl-helpers] under [IMPL-WF-001C].
- **New data source:** Use the [typed data source layout][impl-data-sources]. In `Read` on the registered `sdk.DataSource`, [declare the timeout][impl-data-source-timeout], [decode the inputs][impl-data-source-inputs], [select the target][impl-data-source-scope] and [handle the lookup result][impl-data-source-lookup].
- **Packaged maintenance:** Follow the registered receiver in its [existing typed layout][impl-typed-resource] or use the [untyped maintenance example][impl-untyped-resource]. A new argument or operation does not make the resource new.
- **Reviewing a move:** Use the [migration decision matrix][migration-matrix] and the checkout's layout evidence under [IMPL-WF-001B].

### Efficient Development Workflow

#### Step-by-Step Implementation Checklist
The [`resource-implementation`](../../skills/resource-implementation/SKILL.md) skill owns the step-by-step implementation workflow.

Use this guide for the surrounding patterns and examples, and use the skill for:

- implementation-session sequencing
- quick implementation anchors
- end-to-end implementation checklist behavior

### Common Implementation Patterns

<a name="impl-patterns"></a>

#### Quick Pattern Reference

- Choosing files or reviewing a move: see the [typed resource package][impl-typed-resource] and the [before-and-after review walkthrough][migration-package-move].
- Parsing IDs and obtaining the client: use [parser precedence][impl-id-parsers] and the [service client accessors][impl-clients] for the target checkout.
- Import conflicts, ID and identity writes, missing objects, and state encoding: follow the [typed CRUD examples][impl-typed-crud] or the [untyped example][impl-untyped-resource] for the selected SDK.

Use `pointer.From` when nil means the Go zero value. If nil means a specific nonzero default but an explicitly empty string is meaningful, preserve that distinction:

```go
name := "default"
if response.Name != nil {
    name = pointer.From(response.Name)
}
```

### Azure-Specific Coding Patterns

#### PATCH Operations Handling

The [typed Update][impl-typed-crud] changes `enabled` and `tags` independently in one PUT. For a property that PUT ignores, see [choosing the update method][azure-update-method]. The [PATCH example][azure-patch] distinguishes an unchanged block from an empty list after removal.

<a name="impl-diff"></a>

#### CustomizeDiff Validation Patterns

Suppose a resource accepts a required string `mode` and an optional boolean `enabled`. Its only invalid combination is `mode = "active"` with an **explicit** `enabled = false`. Omission is valid even if the schema supplies a default. This illustrates [IMPL-SCHEMA-013] in the [implementation contract](../../contracts/implementation.md), not a constraint on any Azure service.

```go
func validateExampleConfig(diff *pluginsdk.ResourceDiff) error {
	raw := diff.GetRawConfig()
	if !raw.IsKnown() || raw.IsNull() {
		return nil
	}
	mode, enabled := raw.GetAttr("mode"), raw.GetAttr("enabled")
	if !mode.IsKnown() || mode.IsNull() || !enabled.IsKnown() || enabled.IsNull() {
		return nil
	}
	if mode.AsString() == "active" && !enabled.True() {
		return errors.New("`enabled` cannot be `false` when `mode` is `active`")
	}
	return nil
}
```

In the typed callback the diff is `metadata.ResourceDiff`. `metadata.DecodeDiff(&model)` reads planned values when a model is useful; it cannot tell whether a zero value means unknown, unset, or explicitly configured.

```go
func (r ExampleResource) CustomizeDiff() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 5 * time.Minute,
		Func: func(_ context.Context, metadata sdk.ResourceMetaData) error {
			if metadata.ResourceDiff == nil {
				return nil
			}
			return validateExampleConfig(metadata.ResourceDiff)
		},
	}
}
```

In an untyped `pluginsdk.Resource` the callback receives the diff directly:

```go
CustomizeDiff: func(_ context.Context, diff *pluginsdk.ResourceDiff, _ interface{}) error {
	return validateExampleConfig(diff)
},
```

Use the same callback wiring for the [tier and mode check][schema-capabilities] or the [conditionally required count][schema-portal]. The latter rejects omission in one mode, unlike `validateExampleConfig`. For nested traversal and a direct lookup with diagnostics, see [raw values][azure-unknown-values].

<a name="impl-replacement"></a>

#### Conditional replacement

Under [IMPL-SCHEMA-020], the invalid combination above fails even on a new object. Recreating it would not help. An immutable `name` in the [typed schema][impl-typed-resource] is different: every actual change requires `ForceNew: true`.

Now consider the [one-way feature example][schema-removal]. Either boolean is valid on Create. Update can enable the feature, but only recreation can disable it. The optional argument defaults to `false`. This helper needs the effective value, not whether the practitioner explicitly set it:

```go
func replaceOnDisable(diff *pluginsdk.ResourceDiff) error {
	const key = "irreversible_feature_enabled"
	if diff.Id() == "" || !diff.NewValueKnown(key) || !diff.HasChange(key) {
		return nil
	}
	old, next := diff.GetChange(key)
	if old.(bool) && !next.(bool) {
		return diff.ForceNew(key)
	}
	return nil
}
```

In the typed callback above, call `replaceOnDisable(metadata.ResourceDiff)` after successful independent validation. In the untyped callback pass `diff`. Propagate the error. `pluginsdk.CustomizeDiffShim` can adapt a callback but does not supply the transition evidence. Compare the [predicate signatures][azure-diff-booleans].

| Plan for this feature | Result |
| --- | --- |
| Create or second diff without prior state | Validate the new configuration; there is no old feature to disable. |
| `true` to `false`, including removal that plans the default | Replace. Returning a validation error would reject a valid configuration. |
| `false` to `true` | Update in place. Static `ForceNew` would replace unnecessarily. |
| Same value or omission that retains state | No replacement for this key. Check other changes independently. |
| Unknown new value | Defer this decision, not other validation. An unknown is not `false`. |

**Coupled changes.** In this [paired transition][replacement-pair], a valid change to `service_level` or `pool_name` alone requires replacement, but changing both together supports an in-place move. Check the actual Update operation before applying this pattern to another pair.

```go
func replaceOnSingleChange(diff *pluginsdk.ResourceDiff) error {
	const level, pool = "service_level", "pool_name"
	if diff.Id() == "" || !diff.NewValueKnown(level) || !diff.NewValueKnown(pool) {
		return nil
	}

	levelChanged := diff.HasChange(level)
	poolChanged := diff.HasChange(pool)
	if levelChanged && !poolChanged {
		return diff.ForceNew(level)
	}
	if poolChanged && !levelChanged {
		return diff.ForceNew(pool)
	}
	return nil
}
```

The helper skips only this transition on Create or the second diff without prior state. If either value is unknown, defer the pair under [IMPL-SCHEMA-013]. Continue independent validation and replacement checks even when the helper returns `nil`.

| Known changes on an existing object | Result for this pair |
| --- | --- |
| Neither | No action. |
| `service_level` only | Replace on `service_level`. |
| `pool_name` only | Replace on `pool_name`. Targeting the unchanged sibling returns `ForceNew: No changes for service_level`. |
| Both | Unless another change requires replacement, [Update][replacement-pair-update] moves the object to the target pool, waits on the new ID and saves it before Read. The request sends the target pool ID, not two independent field updates. |

## Specialized Guidance (On-Demand)

### **Schema & Validation**
- **Schema Patterns**: [schema-patterns.md](./schema-patterns.md) - Field types, validation patterns, complex schemas
- **Code Clarity**: [code-clarity-enforcement.md](./code-clarity-enforcement.md) - Comment policies, quality standards

### **Migration & Evolution**
- **Migration Guide**: [migration-guide.md](./migration-guide.md) - Implementation transitions, breaking changes
- **API Evolution**: [api-evolution-patterns.md](./api-evolution-patterns.md) - API versioning, backward compatibility

### **Specialized Development**
- **Error Patterns**: [error-patterns.md](./error-patterns.md) - Error handling, debugging patterns
- **Troubleshooting**: [troubleshooting-decision-trees.md](./troubleshooting-decision-trees.md) - Common issues, workflows
- **Performance**: [performance-optimization.md](./performance-optimization.md) - API efficiency, scalability
- **Security**: [security-compliance.md](./security-compliance.md) - Input validation, compliance

---

<!-- Contract Rule References -->

[DOCS-FUNC-001]: ../../rules/documentation/DOCS-FUNC.md#docs-func-001
[DOCS-FUNC-004]: ../../rules/documentation/DOCS-FUNC.md#docs-func-004
[IMPL-CODE-001]: ../../rules/implementation/IMPL-CODE-001.md#impl-code-001
[IMPL-CODE-003]: ../../rules/implementation/IMPL-CODE-003.md#impl-code-003
[IMPL-ERR-001]: ../../rules/implementation/IMPL-ERR-001.md#impl-err-001
[IMPL-ERR-002]: ../../rules/implementation/IMPL-ERR-002.md#impl-err-002
[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-003]: ../../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-006]: ../../rules/implementation/IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-006A]: ../../rules/implementation/IMPL-SCHEMA-006A.md#impl-schema-006a
[IMPL-SCHEMA-006B]: ../../rules/implementation/IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-SCHEMA-006C]: ../../rules/implementation/IMPL-SCHEMA-006C.md#impl-schema-006c
[IMPL-SCHEMA-009A]: ../../rules/implementation/IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-020]: ../../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-TEST-002]: ../../rules/implementation/IMPL-TEST-002.md#impl-test-002
[IMPL-TEST-003]: ../../rules/implementation/IMPL-TEST-003.md#impl-test-003
[IMPL-WF-001]: ../../rules/implementation/IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001A]: ../../rules/implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ../../rules/implementation/IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001D]: ../../rules/implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-001E]: ../../rules/implementation/IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002]: ../../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../../rules/implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-002B]: ../../rules/implementation/IMPL-WF-002B.md#impl-wf-002b
[IMPL-WF-002C]: ../../rules/implementation/IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002D]: ../../rules/implementation/IMPL-WF-002D.md#impl-wf-002d
[IMPL-WF-002E]: ../../rules/implementation/IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-002F]: ../../rules/implementation/IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-002G]: ../../rules/implementation/IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-002H]: ../../rules/implementation/IMPL-WF-002H.md#impl-wf-002h
[IMPL-WF-003]: ../../rules/implementation/IMPL-WF-003.md#impl-wf-003
[IMPL-WF-004]: ../../rules/implementation/IMPL-WF-004.md#impl-wf-004
[IMPL-WF-004A]: ../../rules/implementation/IMPL-WF-004A.md#impl-wf-004a
[IMPL-WF-005]: ../../rules/implementation/IMPL-WF-005.md#impl-wf-005
[IMPL-WF-006A]: ../../rules/implementation/IMPL-WF-006A.md#impl-wf-006a
[IMPL-WF-007]: ../../rules/implementation/IMPL-WF-007.md#impl-wf-007
[IMPL-WF-007A]: ../../rules/implementation/IMPL-WF-007A.md#impl-wf-007a
[IMPL-WF-007B]: ../../rules/implementation/IMPL-WF-007B.md#impl-wf-007b
[IMPL-WF-007C]: ../../rules/implementation/IMPL-WF-007C.md#impl-wf-007c
[IMPL-WF-009]: ../../rules/implementation/IMPL-WF-009.md#impl-wf-009
[IMPL-WF-010]: ../../rules/implementation/IMPL-WF-010.md#impl-wf-010
[TEST-PATTERN-019]: ../../contracts/testing.md#test-pattern-019
[TEST-WF-004]: ../../contracts/testing.md#test-wf-004
[TEST-WF-005]: ../../contracts/testing.md#test-wf-005

<!-- Internal Section Anchors -->

[impl-actions]: #impl-actions
[impl-associations]: #impl-associations
[impl-callback-identity]: #impl-callback-identity
[impl-clients]: #impl-clients
[impl-collections]: #impl-collections
[impl-create-handoff]: #impl-create-handoff
[impl-create-inputs]: #impl-create-inputs
[impl-create-presence]: #impl-create-presence
[impl-create-readiness]: #impl-create-readiness
[impl-create-scope]: #impl-create-scope
[impl-create-timeout]: #impl-create-timeout
[impl-data-source-inputs]: #impl-data-source-inputs
[impl-data-source-lookup]: #impl-data-source-lookup
[impl-data-source-scope]: #impl-data-source-scope
[impl-data-source-timeout]: #impl-data-source-timeout
[impl-data-sources]: #impl-data-sources
[impl-decisions]: #impl-decisions
[impl-delete]: #impl-delete
[impl-delete-completion]: #impl-delete-completion
[impl-delete-inputs]: #impl-delete-inputs
[impl-delete-protections]: #impl-delete-protections
[impl-delete-timeout]: #impl-delete-timeout
[impl-diff]: #impl-diff
[impl-ephemeral]: #impl-ephemeral
[impl-flat-resources]: #impl-flat-resources
[impl-flatten]: #impl-flatten
[impl-framework-services]: #impl-framework-services
[impl-functions]: #impl-functions
[impl-helpers]: #impl-helpers
[impl-id-parsers]: #impl-id-parsers
[impl-identity]: #impl-identity
[impl-ids]: #impl-ids
[impl-import]: #impl-import
[impl-import-checks]: #impl-import-checks
[impl-list-binding]: #impl-list-binding
[impl-list-scope]: #impl-list-scope
[impl-list-support]: #impl-list-support
[impl-model]: #impl-model
[impl-patterns]: #impl-patterns
[impl-read-absence]: #impl-read-absence
[impl-read-identity]: #impl-read-identity
[impl-read-state]: #impl-read-state
[impl-read-timeout]: #impl-read-timeout
[impl-registration]: #impl-registration
[impl-replacement]: #impl-replacement
[impl-resource-package]: #impl-resource-package
[impl-state-writes]: #impl-state-writes
[impl-typed-crud]: #impl-typed-crud
[impl-typed-model]: #impl-typed-model
[impl-typed-resource]: #impl-typed-resource
[impl-untyped-resource]: #impl-untyped-resource
[impl-update-absence]: #impl-update-absence
[impl-update-completion]: #impl-update-completion
[impl-update-handoff]: #impl-update-handoff
[impl-update-inputs]: #impl-update-inputs
[impl-update-payload]: #impl-update-payload
[impl-update-timeout]: #impl-update-timeout

<!-- Cross-Document Section Anchors -->

[azure-diff-booleans]: ./azure-patterns.md#azure-diff-booleans
[azure-patch]: ./azure-patterns.md#azure-patch
[azure-raw-config]: ./azure-patterns.md#azure-raw-config
[azure-unknown-values]: ./azure-patterns.md#azure-unknown-values
[azure-update-method]: ./azure-patterns.md#azure-update-method
[clarity-comments]: ./code-clarity-enforcement.md#clarity-comments
[docs-functions]: ../../companions/documentation/functions.md#docs-functions
[docs-variants]: ../../companions/documentation/behavior.md#docs-variants
[errors-parsing]: ./error-patterns.md#errors-parsing
[errors-typed]: ./error-patterns.md#errors-typed
[errors-untyped]: ./error-patterns.md#errors-untyped
[errors-wrapping]: ./error-patterns.md#errors-wrapping
[migration-matrix]: ./migration-guide.md#migration-matrix
[migration-package-move]: ./migration-guide.md#migration-package-move
[migration-registration]: ./migration-guide.md#migration-registration
[migration-state]: ./migration-guide.md#migration-state
[migration-target]: ./migration-guide.md#migration-target
[schema-capabilities]: ./schema-patterns.md#schema-capabilities
[schema-collections]: ./schema-patterns.md#schema-collections
[schema-enums]: ./schema-patterns.md#schema-enums
[schema-optional-computed]: ./schema-patterns.md#schema-optional-computed
[schema-order]: ./schema-patterns.md#schema-order
[schema-portal]: ./schema-patterns.md#schema-portal
[schema-removal]: ./schema-patterns.md#schema-removal
[schema-validation]: ./schema-patterns.md#schema-validation
[schema-write-only]: ./schema-patterns.md#schema-write-only
[tests-consistency]: ../testing/testing-guidelines.md#tests-consistency
[tests-feature-flags]: ../testing/testing-guidelines.md#tests-feature-flags
[tests-identity]: ../testing/testing-guidelines.md#tests-identity
[tests-import-step]: ../testing/testing-guidelines.md#tests-import-step
[tests-lookup]: ../testing/testing-guidelines.md#tests-lookup
[tests-sequential]: ../testing/testing-guidelines.md#tests-sequential
[tests-specialized]: ../testing/testing-guidelines.md#tests-specialized

<!-- External Sources and Examples -->

[connector-model]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/databricks/resources/databricks_access_connector/r_models.go#L6
[connector-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/databricks/resources/databricks_access_connector/r_read.go#L57
[diagnostic-settings-model]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/insights/2021-05-01-preview/diagnosticsettings/model_diagnosticsettings.go
[encryption-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/r_expand.go
[header-before]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2abff3524acbf3b0dfd3486bdaf9744ea26403d8/.licenserc.yaml#L19-L43
[header-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.licenserc.yaml#L9-L45
[header-legacy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/a70a3295d24365a6548bebcf993d066a445142ca/contributing/topics/best-practices.md#L351-L358
[header-scanner]: https://github.com/hashicorp/terraform-provider-azurerm/blob/a70a3295d24365a6548bebcf993d066a445142ca/.copywrite.hcl#L1-L16
[header-shell]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/examples/virtual-machines/virtual_machine/2-vms-loadbalancer-lbrules/deploy.ci.sh#L1-L5
[header-tf]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/examples/api-management/main.tf#L1-L4
[header-xml]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/examples/virtual-machines/virtual_machine/provisioners/windows/files/FirstLogonCommands.xml#L1-L4
[migrated-forwarding-rule]: https://github.com/hashicorp/terraform-provider-azurerm/tree/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule
[migrated-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/privatednsresolver/registration.go
[pointer-helpers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/contributing/topics/best-practices.md#pointer-helpers
[replacement-pair]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_volume/resource.go#L99-L111
[replacement-pair-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_volume/r_update.go#L162-L186
[resource-encoder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/resource_encode.go#L30
[resource-group-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_create.go
[service-plan-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/list.go#L75
[storage-account-id]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/commonids/storage_account.go
[versioned-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_create.go#L132-L148
[versioned-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_delete.go#L28-L72
[versioned-delete-request]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_read.go#L127-L131
[versioned-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_read.go#L63-L113
[versioned-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_update.go#L49-L118

<!-- IMPLEMENTATION-GUIDE-EOF -->
