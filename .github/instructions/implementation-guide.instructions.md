---
applyTo: "internal/**/*.go"
description: Complete implementation guide for Go files in the Terraform AzureRM provider repository. Includes coding standards, patterns, style guidelines, and Azure SDK integration best practices.
---

# Terraform AzureRM Provider Implementation Guide


This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md).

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

Use the `resource-implementation` skill for procedural workflow behavior such as implementation-session checklists, quick implementation anchors, and end-to-end implementation sequencing.


Workflow note:

- `resource-implementation` owns the implementation-session playbook and quick implementation anchors
- this guide stays focused on companion patterns, worked examples, and implementation heuristics

## Implementation Patterns

### Implementation Approach Overview

For ordinary managed resources and data sources, distinguish two SDK models. List resources, ephemeral resources, Actions and functions have their own interfaces.

#### **Typed Resource Implementation (Preferred)**
- Uses the `internal/sdk` framework with type-safe models
- Employs receiver methods on resource/data source structs
- Features structured state management with `tfschema` tags
- Provides enhanced error handling and logging through metadata
- **Preferred for new ordinary managed resources and data sources**

#### **Untyped Resource Implementation (Maintenance)**
- Uses Plugin SDK callbacks for the supported operations
- Employs direct schema manipulation and `d.Set()`/`d.Get()` patterns
- Features traditional error handling and state management
- **Maintained for existing resources but not recommended for new development**

### Implementation Model Identification

Apply `IMPL-WF-001A` in the [implementation contract](./implementation-compliance-contract.instructions.md) to each entry returned by the service or provider. Follow factories to the receiver and its methods across files. For example, both a typed resource and a data source can have `Read() sdk.ResourceFunc` in the same package.

| Surface | Registration or declaration to follow | Operation to inspect |
| --- | --- | --- |
| Managed resource | `Resources()` → `sdk.Resource`, or `SupportedResources()` → Plugin SDK callbacks | Create, Read, Delete; Update when supported (`sdk.ResourceWithUpdate` for typed resources) |
| Data source | `DataSources()` → `sdk.DataSource`, or `SupportedDataSources()` → Plugin SDK callbacks | Read using lookup arguments, returning computed attributes |
| List resource | `ListResources()` → `sdk.FrameworkListWrappedResource` | `List` and, when implemented, `ListResourceConfigSchema`; follow the wrapped parent separately |
| Ephemeral resource | `EphemeralResources()` → factory → `sdk.EphemeralResource` | `Metadata`, `Configure`, `Schema` and `Open`; check for optional Renew or Close |
| Action | `Actions()` → factory → `sdk.Action` | `Metadata`, `Configure`, `Schema` and `Invoke` |
| Provider-defined function | Provider registration → `function.Function` under `internal/provider/function/` | `Metadata`, `Definition` and `Run` |

For example, a service can register an untyped parent through `SupportedResources()` and a list wrapper through `ListResources()`. The wrapper's `ResourceFunc()` returning `*pluginsdk.Resource` connects it to the parent; the wrapper implements a query, not a second managed resource.

### Typed Resource Structure Pattern

First identify the SDK model (`IMPL-WF-001A`), then select the package layout under [`IMPL-WF-001B`](./implementation-compliance-contract.instructions.md#impl-wf-001b-select-the-managed-resources-package-layout-independently-of-its-sdk). Both examples below manage the same Terraform type, `azurerm_service_name`. In both, the service's `registration.go` owns `Resources()`; follow its entry to the receiver that implements the resource.

#### Existing flat typed resource: maintain the service package

Suppose `Resources()` contains `ServiceNameResource{}`, declared in `package service`. Adding an `enabled` argument changes the existing model, `Arguments()`, and the Create/Read/Update mappings **there**, plus the existing tests. The new field does not create a new resource package.

```text
internal/services/service/
  registration.go                 Resources(): ServiceNameResource{}
  service_name_resource.go        package service
    ServiceNameResource           ResourceType, Description, IDValidationFunc, Identity
    ServiceNameResourceModel      ModelObject; fields tagged with tfschema
    Arguments, Attributes         configurable enabled; computed endpoint
    Create, Read, Update, Delete  methods on ServiceNameResource
    flatten                       helper used by Read and the list companion
  service_name_resource_test.go   package service_test; resource lifecycle and import tests
  service_name_data_source.go     data source and its Read (when present)
  service_name_data_source_test.go
  service_name_resource_list.go   separately registered list resource (when present)
  service_name_resource_list_test.go
```

For example, the service-root declaration and model accessor are in `service_name_resource.go`:

```go
type ServiceNameResource struct{}

func (r ServiceNameResource) ModelObject() any {
    return &ServiceNameResourceModel{}
}
```

Use the schema and CRUD bodies below with `ServiceNameResource` as receiver in that file. Keep an existing custom importer, diff hook, validator, or shared helper with its actual owner; do not move it to satisfy the diagram. For a complete provider example, compare the [flat typed implementation](https://github.com/hashicorp/terraform-provider-azurerm/blob/2d17425cbcff095afc6e9151b1f69e751c78cb8e/internal/services/privatednsresolver/private_dns_resolver_forwarding_rule_resource.go), its [service registration](https://github.com/hashicorp/terraform-provider-azurerm/blob/2d17425cbcff095afc6e9151b1f69e751c78cb8e/internal/services/privatednsresolver/registration.go), and its [acceptance tests](https://github.com/hashicorp/terraform-provider-azurerm/blob/2d17425cbcff095afc6e9151b1f69e751c78cb8e/internal/services/privatednsresolver/private_dns_resolver_forwarding_rule_resource_test.go). This historical example illustrates placement, not which SDK helpers a different checkout exports.

#### New or migrated typed resource: use the resource package

For the same change in a split resource, `Resources()` contains `service_name.Resource{}`. The service imports the child package; the child does not import the service root. Follow `(r Resource)` **within that package**: add `enabled` to the model and schema, write it in Create and Update, flatten it on Read, and extend the same resource's tests.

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

Compare the [same Terraform resource in its migrated package](https://github.com/hashicorp/terraform-provider-azurerm/tree/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule) and its [service registration](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/privatednsresolver/registration.go). The package contains complete schema, model, CRUD, flatten, identity, list, and test examples. A small scaffold can keep the declarations in `resource.go` before splitting them; neither diagram is a mandatory file inventory. For applicable identity and list obligations see `IMPL-WF-002`.

**`resource.go`** in the split example (`service_name_resource.go` on the flat receiver):

```go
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
    return new(servicenametype.ServiceNameId)
}
```

**`r_models.go`** (same fields and tags in the flat resource file):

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

**`r_schema.go`** (same schema methods on the flat receiver):

```go
func (r Resource) Arguments() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "name": {
            Type:         pluginsdk.TypeString,
            Required:     true,
            ForceNew:     true,
            ValidateFunc: validation.StringIsNotEmpty,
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

#### Helper ownership in a split package

Apply [IMPL-WF-001C](./implementation-compliance-contract.instructions.md#impl-wf-001c-give-shared-behavior-one-implementation) to the callers, not the number of files. For example, suppose the split resource above also accepts a list of targets:

- **Create only:** If targets are immutable, `expandTargets` belongs beside Create in `r_create.go`. There is no Update mapping to share.
- **Create and Update:** If both write the same target shape, define `expandTargets` once in `r_expand.go`. Create assigns `properties.Targets = expandTargets(model.Targets)`. Update calls the same function for changed, populated targets. If removal requires an explicit empty collection while omission on Create leaves the property unset, keep those decisions in the respective callers. Do not copy the conversion loop into `expandUpdateTargets` or rebuild the whole Update payload from the Create model.
- **Read and List:** A Read-only mapping starts in `r_read.go`. When List also populates resource state, both paths call the resource's `flatten` in `r_flatten.go`. Read handles not-found and List handles iteration. A data source that exposes only target names can reuse a compatible conversion without encoding the entire managed model.
- **Plan checks:** In the [CustomizeDiff example](#customizediff-validation-patterns), the typed method belongs in `r_schema.go` and the extracted `validateExampleConfig` in `r_customizediff.go`. A short check can stay in the method. This does not move a schema `ValidateFunc` into a diff helper.

In the linked migrated package, Create and Update already call one expander declared in `r_create.go`. Reuse it during maintenance. A second implementation in a preferred file would introduce the very duplication the convention avoids.

### Typed CRUD Operations Pattern

These are methods of the same resource in the [two layouts above](#typed-resource-structure-pattern), not two SDKs. `serviceclient` and `servicenametype` stand for the service client and generated resource SDK in the target checkout. The illustrative API accepts a string location, pointer-valued properties and a pointer to a map of string tags; check the real client's shapes before adapting these bodies.

**Create:** `r_create.go` on `Resource`, or `service_name_resource.go` on `ServiceNameResource`. `IMPL-WF-002B` gates only the import-conflict lookup.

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

            if err := client.CreateOrUpdateThenPoll(ctx, id, properties); err != nil {
                return fmt.Errorf("creating %s: %+v", id, err)
            }

            metadata.SetID(id)
            return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
        },
    }
}
```

**Read:** `r_read.go` on `Resource`, or the same service-root file on `ServiceNameResource`. Only a not-found response removes the object. If a list resource also needs the state mapping, keep that mapping in a shared flatten helper.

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

**Update:** `r_update.go` on `Resource`, or the flat receiver's resource file. The default under [IMPL-PATCH-002](./implementation-compliance-contract.instructions.md#impl-patch-002-default-resource-updates-to-put) is a read-modify-write PUT. In this example the API accepts the retrieved model except for the read-only `Endpoint`, accepts `false` to disable the feature and an empty map to clear tags.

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

**Delete:** `r_delete.go` on `Resource`, or the flat receiver's resource file.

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

**Acceptance coverage:** The [same basic and import test pattern](./testing-guidelines.instructions.md#efficient-testing-with-importstep) belongs in `service_name_resource_test.go` (`package service_test`) for the flat resource, or `resources/service_name/resource_test.go` (`package service_name_test`) for the split resource. Both target `azurerm_service_name`. For the `enabled` change, extend coverage for the configuration transition in the existing resource suite, not in list query tests.

### Untyped Resource Structure Pattern

```go
func resourceServiceName() *pluginsdk.Resource {
    return &pluginsdk.Resource{
        Create: resourceServiceNameCreate,
        Read:   resourceServiceNameRead,
        Update: resourceServiceNameUpdate,
        Delete: resourceServiceNameDelete,

        Importer: pluginsdk.ImporterValidatingResourceId(func(id string) error {
            _, err := parse.ServiceNameID(id)
            return err
        }),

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
                ValidateFunc: validation.StringIsNotEmpty,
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
    return resourceServiceNameRead(d, meta)
}
```

### Callback-Based Create Pattern For Resource Identity

When a create helper sets the Terraform ID from inside the poller callback, Resource Identity needs to be populated from that same callback rather than waiting for read.

For typed resources:

```go
if err := client.CreateCallbackThenPoll(ctx, id, properties, metadata.SetIDAndIdentityCallback(&id)); err != nil {
    return fmt.Errorf("creating %s: %+v", id, err)
}
```

For untyped resources:

```go
if err := client.CreateCallbackThenPoll(ctx, id, properties, sdk.SetIDAndIdentityCallback(meta, &id, d)); err != nil {
    return fmt.Errorf("creating %s: %+v", id, err)
}
```

Use the ID-plus-identity callback form for resources that support Resource Identity. A callback that only sets the Terraform ID leaves create-time identity state incomplete.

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

In service implementations, use `internal/tf/pluginsdk` for schema types and `internal/tf/validation` for the validators it exposes. When a resource needs a service client, import `internal/services/{{SERVICE_NAME}}/client` as `{{SERVICE_NAME}}client`. Call its `From(metadata.Client)` in a typed callback or `From(meta)` in an untyped handler instead of importing or asserting `*clients.Client`.

### CustomizeDiff Import Requirements

A typed resource returns an `sdk.ResourceFunc` from its `CustomizeDiff()` method. An untyped resource sets `CustomizeDiff` on `pluginsdk.Resource`. Service code that names the diff type uses `*pluginsdk.ResourceDiff` from `internal/tf/pluginsdk`; neither callback needs a direct `helper/schema` import. See [CustomizeDiff Validation Patterns](#customizediff-validation-patterns) for both forms.

---

## Coding Standards

### Naming Conventions

#### Package Names
- Use the declaring package: the service name for a flat resource, or the resource directory's name (including underscores) for a per-resource package. Acceptance tests use the corresponding external `_test` package.

#### Function Names
- **Exported functions**: PascalCase (e.g., `CreateResource`, `ValidateInput`)
- **Unexported functions**: camelCase (e.g., `parseResourceID`, `buildParameters`)

**Typed Resource Implementation:**
- **Resource struct methods**: Use receiver methods on struct types
  - Examples: `(r ServiceNameResource) Create()` in the flat example, `(r Resource) Create()` in the resource package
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

See the [typed Read error example](./error-patterns.instructions.md#typed-resource-error-patterns) for a missing object or failed lookup and the [typed Create example](#typed-crud-operations-pattern) for model decoding and the overwrite-aware import check.

#### UnTyped Error Patterns
```go
// Use consistent error formatting with context
if err != nil {
    return fmt.Errorf("creating Resource `%s`: %+v", name, err)
}

// Include resource information in error messages
if response.WasNotFound(resp.HttpResponse) {
    log.Printf("[DEBUG] Resource `%s` was not found - removing from state", id.ResourceName)
    d.SetId("")
    return nil
}
```

#### Common Error Standards (Both Approaches)

Apply `IMPL-ERR-001` to [static messages, formatted values and underlying errors](./error-patterns.instructions.md#static-errors-vs-wrapped-errors). For an ID parser that already explains the failure, see [Parsing Error Context](./error-patterns.instructions.md#parsing-error-context) under `IMPL-ERR-002`.

### File Organization

#### Directory Structure
- **Resources, data source and list companions, and tests**: See the [two file layouts](#typed-resource-structure-pattern); do not infer the owning resource from a basename such as `r_read.go` or `resource_test.go`.
- **Validation files**: Reserve `internal/services/[service]/validate/` for genuinely complex bespoke schema validators, using subject-specific names with matching `_test.go` coverage
- **Utility files**: Check for an existing service helper before extracting a new one. For resource-package helpers, see [helper ownership](#helper-ownership-in-a-split-package).
- **Registration**: Each service has a `registration.go` file

Validation placement note:

- Prefer direct composition of established helpers inline in the schema, for example `commonids.Validate...`, `validation.StringInSlice(...)`, or nested `validation.All(...)` and `validation.Any(...)` composition.
- Do not introduce a custom wrapper function, `validate/` file, or wrapper-only unit test solely because an understandable helper composition spans several lines or uses nested combinators.
- For genuinely complex bespoke schema validation that requires substantial custom control flow, loops, or multi-stage checks, put the validator under the same service's `validate/` folder in a file named for the validated subject, with a matching `_test.go` file.
- Do not churn untouched legacy validator placement solely to normalize layout if the current task is not already changing that validator.
- Do not leave genuinely complex custom validation in a long anonymous inline `ValidateFunc` closure.

#### File Naming
- Use snake_case for file names
- Keep files focused on single responsibility
- Aim for files under 1000 lines when possible
- Separate complex logic into utility functions

---

## Coding Style

### Copyright Header

For example, if the checkout's `header.license.content` specifies 2026, the header for a new Go file covered by [IMPL-CODE-003](./implementation-compliance-contract.instructions.md#impl-code-003-use-the-provider-revisions-go-copyright-policy) looks like this:

```go
// Copyright IBM Corp. 2014, 2026
// SPDX-License-Identifier: MPL-2.0
```

In that same checkout, an existing header ending its copyright line with `2025` needs no change if the whole header matches `header.license.pattern`.

### Code Formatting (gofmt/gofumpt Enforced)
- **gofmt**: All Go code must be formatted with `gofmt` (automatically handled by most editors)
- **gofumpt**: Use `gofumpt` for stricter formatting that enforces additional style rules beyond gofmt
- **Imports**: The provider's `make goimports` target runs both `goimports` and `gci`; standalone `goimports` can preserve incorrect groups. See [Import Management Pattern](#import-management-pattern).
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
// Simple, clear assignment
name := d.Get("name").(string)
enabled := d.Get("enabled").(bool)
```

**FORBIDDEN - Unnecessary Variable Assignment:**
```go
// Don't create intermediate variables for simple operations
nameFromConfig := d.Get("name").(string)
name := nameFromConfig
```

### Comment Guidelines

#### Minimal Comment Standards

**CRITICAL: Follow ZERO TOLERANCE FOR UNNECESSARY COMMENTS POLICY**

**For complete policy details, enforcement guidelines, decision trees, and comprehensive examples, see:** [Code Clarity Enforcement Guidelines](./code-clarity-enforcement.instructions.md#comment-discipline-heuristics)

**Quick Reference - Comments ONLY for:**
- Azure API-specific quirks not obvious from code
- Complex business logic that cannot be simplified
- Azure SDK workarounds for limitations/bugs
- Non-obvious state patterns (PATCH operations, residual state)

**All other comment scenarios are FORBIDDEN - refactor code instead.**

**MANDATORY JUSTIFICATION:** Every comment requires explicit justification documented in review response explaining which exception case applies and why code cannot be self-explanatory through refactoring.

---

## Azure SDK Integration

### Pointer Package Usage

Use the [provider's pointer helpers](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/contributing/topics/best-practices.md#pointer-helpers). `pointer.To` preserves an explicit zero or `false`. `pointer.From` returns the type's zero value for a nil pointer.

```go
request.Enabled = pointer.To(false)
request.TimeoutSeconds = pointer.To(int64(0))
state.Enabled = pointer.From(response.Enabled)
state.TimeoutSeconds = pointer.From(response.TimeoutSeconds)
```

If nil means a nonzero fallback or should preserve a previous value, [check for nil before assigning](#quick-pattern-reference). An unconditional `pointer.From` would replace that value with the zero value.

**Enum pointer boundary rules:**

- Use `pointer.FromEnum(...)` only when dereferencing an SDK/API enum pointer such as `*EnumType` from an Azure model.
- Use `pointer.ToEnum[...]` only when assigning a Terraform/config string into an SDK/API field that expects `*EnumType`.
- Inspect Terraform values directly during `CustomizeDiff` (`IMPL-SCHEMA-013`). A decoded string is valid input to `ToEnum` when building an SDK request, not a pointer to pass to `FromEnum`.
- For plan-time presence and knownness, see [CustomizeDiff Validation Patterns](#customizediff-validation-patterns).

```go
properties.Mode = pointer.ToEnum[serviceapi.Mode](block["mode"].(string))
state.Mode = pointer.FromEnum(properties.Mode)
```

This assumes `mode` is a validated string in the decoded block and `properties.Mode` is a `*serviceapi.Mode`. See the [provider's encryption expander](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/r_expand.go) for a concrete assignment. By contrast, `pointer.FromEnum(diff.Get("mode").(string))` does not compile: its argument is a string, not an enum pointer.

### Pointer Dereferencing Best Practices

**PREFERRED - Use `pointer.From()` for consistent dereferencing:**
```go
// GOOD - Use pointer.From() for safe dereferencing
state.DisplayName = pointer.From(props.DisplayName)
state.Tags = pointer.From(model.Tags)
```

For an ID property, dereferencing alone does not normalize casing. See [Resource ID Management](#resource-id-management).

**Avoid a manual check when nil should produce the zero value:**
```go
if props.DisplayName != nil {
    state.DisplayName = *props.DisplayName
}
```

### Client Management Pattern

#### Typed Resource Client Usage

Use the service's `From(metadata.Client)` accessor for its client and `account.From(metadata.Client)` for account details, as shown in the [typed Create and Read examples](#typed-crud-operations-pattern).

#### Untyped Client Usage

Pass `meta` directly to `serviceclient.From(meta)`, `account.From(meta)` and the operation's timeout helper, as in the [untyped Create](#untyped-resource-structure-pattern). Select the ID constructor and operation from the target client. For example, this [provider Create](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_create.go) uses a shared ID and `CreateOrUpdate` followed by a separate replication check.

### Schema Design Patterns

#### Common Schema Patterns

For this resource, `name` identifies the final ID segment and `resource_group_name` identifies its parent. The following entries are from its argument map:

```go
"name": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ForceNew:     true,
    ValidateFunc: validation.StringIsNotEmpty,
},
"resource_group_name": commonschema.ResourceGroupName(),
"location":            commonschema.Location(),
"size": {
    Type:     pluginsdk.TypeString,
    Optional: true,
},
"tags": commonschema.Tags(),
```

Omitting `ForceNew` does not implement an update to `size`; verify that the resource's Update path applies the change. See [Field Ordering Standards](./schema-patterns.instructions.md#field-ordering-standards) for a typed schema with separate computed attributes.

#### ValidateFunc Patterns

If the Azure SDK package offers a `PossibleValuesForFieldName` function, use that in the `validation.StringInSlice` function instead of hardcoding the possible values manually.

```go
// PREFERRED - Use SDK-provided possible values function
"match_variable": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.StringInSlice(
        profiles.PossibleValuesForScrubbingRuleEntryMatchVariable(),
        false,
    ),
},

// AVOID - Hardcoded values that may become outdated
"match_variable": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.StringInSlice([]string{
        string(profiles.ScrubbingRuleEntryMatchVariableQueryStringArgNames),
        string(profiles.ScrubbingRuleEntryMatchVariableRequestIPAddress),
        string(profiles.ScrubbingRuleEntryMatchVariableRequestUri),
    }, false),
},
```

#### ValidateFunc Placement Patterns

```go
// PREFERRED - Established helper composition stays inline
"certificate_type": {
    Type:     pluginsdk.TypeString,
    Optional: true,
    ValidateFunc: validation.StringInSlice([]string{
        "ManagedCertificate",
        "CustomerCertificate",
    }, false),
},

// PREFERRED - Reuse an established shared validator inline
"{{REFERENCE_FIELD_NAME}}": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ValidateFunc: commonids.Validate{{REFERENCE_TYPE}}ID,
},

// PREFERRED - Nested composition of established helpers stays inline
"{{FIELD_NAME}}": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.All(
        validation.StringIsNotEmpty,
        validation.Any(
            validation.StringDoesNotStartWithOneOf("/"),
            validation.StringInSlice([]string{"/"}, false),
        ),
    ),
},

// PREFERRED - Genuinely complex bespoke logic moves under validate/
"{{FIELD_NAME}}": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ValidateFunc: validate.{{VALIDATOR_NAME}},
},

// AVOID - Long anonymous closures hide the schema shape and do not reuse well
"{{FIELD_NAME}}": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: func(v interface{}, k string) (warnings []string, errors []error) {
        value := v.(string)
        if len(value) < 1 || len(value) > 64 {
            errors = append(errors, fmt.Errorf("property `%s` must be between 1 and 64 characters", k))
        }
        if strings.Contains(value, " ") {
            errors = append(errors, fmt.Errorf("property `%s` cannot contain spaces", k))
        }
        return warnings, errors
    },
},
```

Use a service-local `validate/{{VALIDATOR_SUBJECT}}.go` helper with a matching `_test.go` file when the validator requires genuinely complex bespoke behavior, such as substantial custom control flow, loops, custom parsing, or multi-stage checks that cannot remain clear through established helper composition.

Do not require unrelated cleanup of untouched legacy validator placement just to satisfy this rule.

Keep the validator inline when:

- the logic is already expressed entirely by existing helpers
- the composition uses nested `validation.All(...)` or `validation.Any(...)` combinators but remains understandable
- the schema remains easy to scan without jumping to another file
- extracting a named helper would only add indirection and a wrapper-only unit test

#### Expand/Flatten Function Patterns

Choose the mapping from the caller under [IMPL-WF-001C](./implementation-compliance-contract.instructions.md#impl-wf-001c-give-shared-behavior-one-implementation). These are **alternatives** for the same hypothetical block, not two implementations to add to one resource. See [helper ownership](#helper-ownership-in-a-split-package) for reuse.

- `configuration` is an optional `TypeList` with `MaxItems: 1`. A configured block requires `logging_enabled` (`TypeBool`) and `priority` (`TypeInt`, 0 to 100). Both `false` and `0` must reach the request.
- Assume `serviceapi.Configuration` has `LoggingEnabled *bool` and `Priority *int64`. In this example only, missing child values on Read mean `false` and `0`, and returned priorities fit in `int`. Verify those assumptions before using `pointer.From` or narrowing a number.
- No block maps to `nil` on Create. A missing API object maps to no block on Read. Neither proves that omission clears a previous configuration on Update (`IMPL-PATCH-002`).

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

Index zero is sufficient only for a singleton. For repeated blocks, map every applicable element. A direct `TypeSet` lookup returns `*pluginsdk.Set`; use its `List()` when a helper needs a slice, without relying on configuration order. A primitive collection has no block maps.

A typed resource can also use `metadata.ResourceData` for a field handled outside the model. Check that a later `Encode` does not overwrite the direct state write. This is distinct from reading raw `cty` configuration at plan time (`IMPL-SCHEMA-013`).

### Resource ID Management

The [typed CRUD example](#typed-crud-operations-pattern) builds the ID in Create and parses canonical state in Read. The client takes a typed ID in `client.Get(ctx, *id)`. An ID returned by that call needs case-insensitive parsing even when it represents the same type (`IMPL-SCHEMA-006`).

For example, this [SDK response model](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/insights/2021-05-01-preview/diagnosticsettings/model_diagnosticsettings.go) has an optional `StorageAccountId *string`. In a fresh state model where absence maps to an empty string:

```go
if props != nil && props.StorageAccountId != nil {
	id, err := commonids.ParseStorageAccountIDInsensitively(*props.StorageAccountId)
	if err != nil {
		return err
	}
	state.StorageAccountId = id.ID()
}
```

Here a nil pointer means absent. A present but malformed ID returns an error. For a scoped response ID, parsing the outer ID can leave `Scope` as a raw string. Parse that string separately with the parser for the expected scope type before writing its `.ID()` to state.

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

This assumes a required argument and a `*string` request field. The [two helpers](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/commonids/storage_account.go) return the same ID type. Only the response example accepts `/resourcegroups/` and emits `/resourceGroups/` without changing the group name.

For import, follow the registered validator or custom importer. Do not retry rejected input with the response parser. Repair [known legacy state casing](./migration-guide.instructions.md) in the upgrader, not by changing which IDs users can supply.

### Codebase Orientation and Build Context

- When explaining provider directory layout, service-package boundaries, or typed-versus-untyped implementation choices, align the explanation to the upstream high-level overview rather than inventing local package terminology.
- When explaining terms such as `Service Package`, `Typed Resource`, `Typed Plugin SDK`, `Resource ID Parser`, or `Terraform Managed Resource ID`, use the upstream glossary definitions consistently.
- When a contributor asks how to build the provider locally, treat the upstream building guide as the canonical entry point for the current build flow rather than inventing repo-specific build commands.

### Extending Existing Resources and Data Sources

- When adding a new resource field, update schema or model ordering first, then wire the property through create, update, and read logic, keeping pointer handling nil-safe in state.
- When extending an existing resource or data source, do not reorder untouched existing schema or model properties in the same PR just to improve local ordering or style. Keep the functional addition isolated and do any ordering cleanup in a separate follow-up PR.
- Treat default-value changes and property renames as breaking-change-sensitive work. Review the breaking-change guidance before changing defaults, Optional/Computed behavior, or public property names.
- For data sources, add new computed attributes in canonical order, set them explicitly in read, extend the basic data source test with direct checks, and update docs last.
- For resources, new optional properties usually belong in an existing non-basic or complete test; new required properties must be reflected across existing configs.

### Service Packages, Features Block Changes, and List Resources

- New service packages require `internal/services/<service>/client/client.go`, `registration.go`, provider service registration, client registration, and a `make generate` pass before feature work starts.
- New provider feature flags must be wired through `internal/features`, `internal/provider`, `internal/provider/framework`, their respective tests, and the target resource behavior.
- For new managed resources, check the identity, listing and documentation obligations under `IMPL-WF-002` and `IMPL-WF-003`.
- List resources are specialized framework resources, not ordinary resources. Implement resource identity first, extract a reusable flatten helper from the parent resource read path, wrap the base resource with `sdk.FrameworkListWrappedResource`, register it in `registration.go`, and add Terraform 1.14 list query tests plus list-resource docs.
- If a new resource cannot support a list resource, do not silently proceed without one; document the reason and use the maintainer-reviewed `allow-without-list` or `list-not-supported` label path.
- If a list resource iterator needs extra API reads during flattening, recreate a context with the original deadline because the iterator runs after the original list context has been cancelled.
- When retrofitting list support onto an existing resource, ship the identity, list implementation, service registration, list-query tests, and list-resource docs together rather than treating the docs or registration as optional follow-up cleanup.
- For `IMPL-WF-004`, follow the ephemeral factory. In a resource package, `ephemeral.go` and `ephemeral_test.go` can sit beside `list.go` and `list_test.go`. A flat service can instead use `*_ephemeral.go` and `*_ephemeral_test.go`. Check the ephemeral page under `website/docs/ephemeral-resources/` and the Terraform 1.10 tests under `TEST-WF-004`.
- For an Action, follow the registered factory into its package. For example, `actions/{{ACTION_NAME}}/action.go` implements `Invoke`; check the invocation in `action_test.go` and the example under `website/docs/actions/`.
- Provider-defined functions live under `internal/provider/function/`. Implement `Metadata`, `Definition`, and `Run`, keep the docs under `website/docs/functions/` aligned to the function signature and behavior, and add Terraform 1.8-gated unit tests under `internal/provider/function/*_test.go`.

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

#### Resource Implementation Decision Tree

Start with [the registered surface](#implementation-model-identification), then choose the work:

- **Explicit migration:** Use the [migration decision matrix](./migration-guide.instructions.md#migration-decision-matrix) before applying maintenance defaults. For legacy polling migrations, consult `custom-poller-migration`.
- **Existing surface:** Keep its SDK and layout. For example, adding a query to an existing parent introduces a list resource, not a new parent. Apply `IMPL-WF-002A` to the retrofit.
- **New surface:** Start a managed resource in the [typed resource package](#new-or-migrated-typed-resource-use-the-resource-package) on current AzureRM. For a data source, use the typed lookup model. For a specialized surface, use its own registration and operation from the table above.
- **Unclear target:** Identify the missing registration, interface or intent rather than guessing from a nearby file.

#### Cross-Implementation Consistency Validation

Under `IMPL-SCHEMA-001`, compare what users can configure and what happens when they omit a value. Check each platform's API constraints, schema, defaults and plan-time checks before reusing a sibling's validator.

For example, if both variants support `Standard` but only the second supports `Premium`, both should accept `Standard`. Only the second should accept `Premium` or enforce a setting required by that tier. Check the [tests](./testing-guidelines.instructions.md#cross-implementation-consistency-requirements) and [documentation](./documentation-guidelines.instructions.md#cross-implementation-documentation-consistency) against each variant's behavior.

#### Template Selection Guide

- **New managed resource:** On current AzureRM, use the [typed resource package](#new-or-migrated-typed-resource-use-the-resource-package) and [typed operations](#typed-crud-operations-pattern). For example, start `Resource` in `resources/service_name/resource.go` and register `service_name.Resource{}` in the service's `Resources()`. Split methods into files as the resource grows.
- **Maintenance:** Follow the registered receiver in its [existing typed layout](#typed-resource-structure-pattern) or use the [untyped maintenance example](#untyped-resource-structure-pattern). A new argument or operation does not make the resource new.
- **Migration or older checkout:** Use the [migration decision matrix](./migration-guide.instructions.md#migration-decision-matrix) and the checkout's layout evidence under `IMPL-WF-001B`.

### Efficient Development Workflow

#### Step-by-Step Implementation Checklist
The `resource-implementation` skill owns the step-by-step implementation workflow.

Use this guide for the surrounding patterns and examples, and use the skill for:

- implementation-session sequencing
- quick implementation anchors
- end-to-end implementation checklist behavior

### Common Implementation Patterns

#### Quick Pattern Reference

- Choosing files or reviewing a move: see the [two typed layouts](#typed-resource-structure-pattern) and the [before-and-after review walkthrough](./migration-guide.instructions.md#reviewing-a-flat-to-package-typed-resource-move).
- Parsing IDs and obtaining the client: use [parser precedence](#resource-id-parser-precedence) and the [service client accessors](#import-management-pattern) for the target checkout.
- Import conflicts, ID and identity writes, missing objects, and state encoding: follow the [typed CRUD examples](#typed-crud-operations-pattern) or the [untyped example](#untyped-resource-structure-pattern) for the selected SDK.

Use `pointer.From` when nil means the Go zero value. If nil means a specific nonzero default but an explicitly empty string is meaningful, preserve that distinction:

```go
name := "default"
if response.Name != nil {
    name = pointer.From(response.Name)
}
```

### Azure-Specific Coding Patterns

#### PATCH Operations Handling

The [typed Update](#typed-crud-operations-pattern) changes `enabled` and `tags` independently in one PUT. For a property that PUT ignores, see [choosing the update method](./azure-patterns.instructions.md#choosing-the-update-method). The [PATCH example](./azure-patterns.instructions.md#patch-operation-pattern) distinguishes an unchanged block from an empty list after removal.

#### CustomizeDiff Validation Patterns

Suppose a resource accepts a required string `mode` and an optional boolean `enabled`. Its only invalid combination is `mode = "active"` with an **explicit** `enabled = false`. Omission is valid even if the schema supplies a default. This illustrates `IMPL-SCHEMA-013` in the [implementation contract](./implementation-compliance-contract.instructions.md), not a constraint on any Azure service.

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

For checks inside blocks, see the [nested raw-value example](./azure-patterns.instructions.md#unknown-ctyvalue-traversal-pattern).

**Programmatic ForceNew Pattern Explanation:**
Use `diff.ForceNew()` within CustomizeDiffShim when:
1. Complex conditional logic determines if recreation is needed
2. Multiple field changes combine to require ForceNew
3. Azure API constraints require recreation for specific state transitions
4. Static ForceNew: true or ForceNewIfChange cannot express the logic

## Specialized Guidance (On-Demand)

### **Schema & Validation**
- **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Field types, validation patterns, complex schemas
- **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Comment policies, quality standards

### **Migration & Evolution**
- **Migration Guide**: [migration-guide.instructions.md](./migration-guide.instructions.md) - Implementation transitions, breaking changes
- **API Evolution**: [api-evolution-patterns.instructions.md](./api-evolution-patterns.instructions.md) - API versioning, backward compatibility

### **Specialized Development**
- **Error Patterns**: [error-patterns.instructions.md](./error-patterns.instructions.md) - Error handling, debugging patterns
- **Troubleshooting**: [troubleshooting-decision-trees.instructions.md](./troubleshooting-decision-trees.instructions.md) - Common issues, workflows
- **Performance**: [performance-optimization.instructions.md](./performance-optimization.instructions.md) - API efficiency, scalability
- **Security**: [security-compliance.instructions.md](./security-compliance.instructions.md) - Input validation, compliance

---

<!-- IMPLEMENTATION-GUIDE-EOF -->
