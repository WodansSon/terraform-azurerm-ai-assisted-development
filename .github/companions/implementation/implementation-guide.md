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

<a name="impl-helpers"></a>

#### Helper ownership in a split package

Apply [IMPL-WF-001C] to the callers, not the number of files. For example, suppose the split resource above also accepts a list of targets:

- **Create only:** If targets are immutable, `expandTargets` belongs beside Create in `r_create.go`. There is no Update mapping to share.
- **Create and Update:** If both write the same target shape, define `expandTargets` once in `r_expand.go`. Create assigns `properties.Targets = expandTargets(model.Targets)`. Update calls the same function for changed, populated targets. If removal requires an explicit empty collection while omission on Create leaves the property unset, keep those decisions in the respective callers. Do not copy the conversion loop into `expandUpdateTargets` or rebuild the whole Update payload from the Create model.
- **Read and List:** A Read-only mapping starts in `r_read.go`. When List also populates resource state, both paths call the resource's `flatten` in `r_flatten.go`. Read handles not-found and List handles iteration. A data source that exposes only target names can reuse a compatible conversion without encoding the entire managed model.
- **Plan checks:** In the [CustomizeDiff example][impl-diff], the typed method belongs in `r_schema.go` and the extracted `validateExampleConfig` in `r_customizediff.go`. A short check can stay in the method. This does not move a schema `ValidateFunc` into a diff helper.

In the linked migrated package, Create and Update already call one expander declared in `r_create.go`. Reuse it during maintenance. A second implementation in a preferred file would introduce the very duplication the convention avoids.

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

## Specialized Guidance (On-Demand)

### **Schema & Validation**
- **Schema Patterns**: [schema-patterns.md](./schema-patterns.md) - Field types and nested blocks
- **Validation**: [schema-validation.md](./schema-validation.md) - Validation placement and SDK enum choices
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

[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-003]: ../../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-WF-001]: ../../rules/implementation/IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001A]: ../../rules/implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ../../rules/implementation/IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001D]: ../../rules/implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-001E]: ../../rules/implementation/IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002]: ../../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../../rules/implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-002D]: ../../rules/implementation/IMPL-WF-002D.md#impl-wf-002d

<!-- Internal Section Anchors -->

[impl-flat-resources]: #impl-flat-resources
[impl-helpers]: #impl-helpers
[impl-model]: #impl-model
[impl-resource-package]: #impl-resource-package
[impl-typed-resource]: #impl-typed-resource
[impl-untyped-resource]: #impl-untyped-resource

<!-- Cross-Document Section Anchors -->

[azure-patch]: ./azure-patterns.md#azure-patch
[azure-update-method]: ./azure-patterns.md#azure-update-method
[docs-variants]: ../../companions/documentation/behavior.md#docs-variants
[impl-clients]: ./implementation-clients.md#impl-clients
[impl-data-source-inputs]: ./implementation-lookup.md#impl-data-source-inputs
[impl-data-source-lookup]: ./implementation-lookup-results.md#impl-data-source-lookup
[impl-data-source-scope]: ./implementation-lookup.md#impl-data-source-scope
[impl-data-source-timeout]: ./implementation-lookup.md#impl-data-source-timeout
[impl-data-sources]: ./implementation-lookup.md#impl-data-sources
[impl-diff]: ./implementation-diff.md#impl-diff
[impl-functions]: ./implementation-functions.md#impl-functions
[impl-id-parsers]: ./implementation-ids.md#impl-id-parsers
[impl-list-binding]: ./implementation-list.md#impl-list-binding
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[migration-matrix]: ./migration-guide.md#migration-matrix
[migration-package-move]: ./migration-guide.md#migration-package-move
[migration-registration]: ./migration-guide.md#migration-registration
[tests-consistency]: ../testing/testing-scenarios.md#tests-consistency
[tests-identity]: ../testing/testing-identity.md#tests-identity

<!-- External Sources and Examples -->

[migrated-forwarding-rule]: https://github.com/hashicorp/terraform-provider-azurerm/tree/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule
[migrated-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/privatednsresolver/registration.go

<!-- IMPLEMENTATION-GUIDE-EOF -->
