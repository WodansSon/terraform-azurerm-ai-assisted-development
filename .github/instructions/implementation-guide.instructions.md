---
applyTo: "internal/**/*.go"
description: Complete implementation guide for Go files in the Terraform AzureRM provider repository. Includes coding standards, patterns, style guidelines, and Azure SDK integration best practices.
---

# Terraform AzureRM Provider Implementation Guide


This file is a companion guide. Implementation compliance rules are defined by the implementation compliance contract:

- `.github/instructions/implementation-compliance-contract.instructions.md` (see `Canonical sources of truth (precedence)`).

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

<a id="🏗️-implementation-patterns"></a>

## 🏗️ Implementation Patterns

### Implementation Approach Overview

This provider supports two implementation approaches:

#### **Typed Resource Implementation (Preferred)**
- Uses the `internal/sdk` framework with type-safe models
- Employs receiver methods on resource/data source structs
- Features structured state management with `tfschema` tags
- Provides enhanced error handling and logging through metadata
- **Recommended for all new resources and data sources**

#### **Untyped Resource Implementation (Maintenance)**
- Uses traditional Plugin SDK patterns with function-based CRUD
- Employs direct schema manipulation and `d.Set()`/`d.Get()` patterns
- Features traditional error handling and state management
- **Maintained for existing resources but not recommended for new development**

### Implementation Model Identification

Before suggesting code, identify which implementation model the target actually uses.

Use these categories:

- **Untyped Plugin SDK maintenance surface**
    - Existing `*pluginsdk.Resource` or `*pluginsdk.ResourceDiff` function-based resources and data sources
    - Typical signals: `func resourceServiceName() *pluginsdk.Resource`, `Create: resourceServiceNameCreate`, direct `d.Get()` or `d.Set()` usage

- **Typed `internal/sdk` managed resource or data source surface**
    - Receiver-based resources and data sources using `sdk.Resource`, `sdk.ResourceWithUpdate`, and `sdk.ResourceFunc`
    - Typical signals: `type ServiceNameResource struct{}`, `func (r ServiceNameResource) Create() sdk.ResourceFunc`, `metadata.Decode()`

- **Framework-specialized surface**
    - Patterns that are not ordinary managed typed CRUD resources even though they live alongside typed code
    - Current first-class specialized surfaces in this repo:
        - list resources
        - ephemeral resources
        - provider-defined functions
    - Typical signals:
        - list resources: service `ListResources()` registration, `sdk.FrameworkListWrappedResource`, list query tests, list-resource docs
        - ephemeral resources: `*_ephemeral.go`, `sdk.EphemeralResource`, `Open`, `EphemeralResources()`
        - provider-defined functions: `internal/provider/function/`, `terraform-plugin-framework/function.Function`, `Definition`, `Run`

Identification rules:

- Match the model of the file or workflow already in use unless the task is an explicit migration.
- Do not suggest an ordinary typed CRUD template for list resources, ephemeral resources, or provider-defined functions.
- Do not suggest a new untyped resource or data source just because sibling legacy files are untyped.
- For brand-new ordinary resources and data sources, default to the typed `internal/sdk` model.
- For maintenance of an existing untyped file, stay untyped unless the task explicitly asks for migration.
- For legacy polling migrations, consult the custom poller migration guidance instead of inventing one-off retry loops.

Quick identification checklist:

- Is the target under `internal/provider/function/`? -> Use the provider-defined function model
- Is the file `*_ephemeral.go` or registered via `EphemeralResources()`? -> Use the ephemeral resource model
- Is the work for a registered list resource? -> Use the framework list-resource model
- Is the existing implementation receiver-based with `sdk.ResourceFunc`? -> Use the typed managed resource model
- Is the existing implementation `*pluginsdk.Resource` with function-based CRUD? -> Use the untyped maintenance model
- Otherwise, for a new ordinary resource or data source -> Use the typed `internal/sdk` model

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
    r_schema.go                   Arguments, Attributes
    r_create.go                   Create
    r_read.go                     Read
    r_update.go                   Update (if supported)
    r_delete.go                   Delete
    r_flatten.go                  shared flatten helper (if extracted)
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
                return fmt.Errorf("retrieving %s: model was nil", id)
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

**Update:** `r_update.go` on `Resource`, or the flat receiver's resource file. This illustrative client supports a partial update of `enabled` and `tags` together. Select the payload and clear semantics from the service API, not the file layout.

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
            patch := servicenametype.ResourcePatch{}
            if metadata.ResourceData.HasChange("enabled") {
                patch.Properties = &servicenametype.ResourceProperties{Enabled: pointer.To(model.Enabled)}
            }
            if metadata.ResourceData.HasChange("tags") {
                patch.Tags = &model.Tags
            }
            if err := client.UpdateThenPoll(ctx, *id, patch); err != nil {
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

**Acceptance coverage:** The [same basic and import test pattern](./testing-guidelines.instructions.md#-efficient-testing-with-importstep) belongs in `service_name_resource_test.go` (`package service_test`) for the flat resource, or `resources/service_name/resource_test.go` (`package service_name_test`) for the split resource. Both target `azurerm_service_name`. For the `enabled` change, extend coverage for the configuration transition in the existing resource suite, not in list query tests.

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

    id := parse.NewServiceNameID(subscriptionId, resourceGroupName, name)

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

<a id="📏-coding-standards"></a>

## 📏 Coding Standards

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
- Field names in error messages should be wrapped in backticks for clarity
- Field values in error messages should be wrapped in backticks for clarity
- Error messages must follow Go standards (lowercase, no punctuation, descriptive)
- Do not use contractions in error messages. Always use the full form of words
- Error messages must use '%+v' for verbose error output formatting
- Error messages must be clear, concise, and provide actionable guidance

### File Organization

#### Directory Structure
- **Resources, data source and list companions, and tests**: See the [two file layouts](#typed-resource-structure-pattern); do not infer the owning resource from a basename such as `r_read.go` or `resource_test.go`.
- **Validation files**: Reserve `internal/services/[service]/validate/` for genuinely complex bespoke schema validators, using subject-specific names with matching `_test.go` coverage
- **Utility files**: Group other related functions (e.g., `parse.go`, `flatten.go`, `expand.go`)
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

<a id="🎨-coding-style"></a>

## 🎨 Coding Style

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

**⚠️ CRITICAL: Follow ZERO TOLERANCE FOR UNNECESSARY COMMENTS POLICY**

📋 **For complete policy details, enforcement guidelines, decision trees, and comprehensive examples, see:** [Code Clarity Enforcement Guidelines](./code-clarity-enforcement.instructions.md#comment-discipline-heuristics)

**Quick Reference - Comments ONLY for:**
- Azure API-specific quirks not obvious from code
- Complex business logic that cannot be simplified
- Azure SDK workarounds for limitations/bugs
- Non-obvious state patterns (PATCH operations, residual state)

**All other comment scenarios are FORBIDDEN - refactor code instead.**

**🔍 MANDATORY JUSTIFICATION:** Every comment requires explicit justification documented in review response explaining which exception case applies and why code cannot be self-explanatory through refactoring.

---

<a id="🔧-azure-sdk-integration"></a>

## 🔧 Azure SDK Integration

### Pointer Package Usage

**Use the `pointer` package instead of the `utils` package for pointer operations where applicable:**

```go
import (
    "github.com/hashicorp/go-azure-helpers/lang/pointer"
)

// PREFERRED - Use pointer package for creating pointers
stringPtr := pointer.To("example")
intPtr := pointer.To(int64(42))
boolPtr := pointer.To(true)
slicePtr := pointer.To([]string{"item1", "item2"})

// Convert pointers to values with defaults
stringValue := pointer.From(stringPtr)
stringValueWithDefault := pointer.FromString(stringPtr, "default")
intValue := pointer.FromInt64(intPtr, 0)
boolValue := pointer.FromBool(boolPtr, false)

// Azure API Parameter Patterns
parameters := azuretype.CreateParameters{
    Name:     pointer.To("resource-name"),
    Location: pointer.To("eastus"),
    Enabled:  pointer.To(true),
    Tags:     pointer.To(map[string]string{"env": "prod"}),
}

// Nested Structure Patterns
properties := &azuretype.Properties{
    Config: &azuretype.Config{
        Timeout:  pointer.To(int64(300)),
        Retries:  pointer.To(int32(3)),
        Advanced: pointer.To(false),
    },
}

// FORBIDDEN - Manual pointer creation (inconsistent pattern)
name := "resource-name"
namePtr := &name  // Use pointer.To() instead

// FORBIDDEN - Manual nil checks with dereferencing
if props.Name != nil {
    state.Name = *props.Name  // Use pointer.From() instead
}
```

**Enum pointer boundary rules:**

- Use `pointer.FromEnum(...)` only when dereferencing an SDK/API enum pointer such as `*EnumType` from an Azure model.
- Use `pointer.ToEnum[...]` only when assigning a Terraform/config string into an SDK/API field that expects `*EnumType`.
- Do not use `pointer.FromEnum(...)` or `pointer.ToEnum[...]` with `diff.Get(...)`, `GetRawConfig()`, decoded schema maps, or other Terraform values because those values are not enum pointers.
- For plan-time presence and knownness, see [CustomizeDiff Validation Patterns](#customizediff-validation-patterns).

```go
// GOOD - Flatten an SDK enum pointer into Terraform state
state.CertificateType = pointer.FromEnum(props.TlsSettings.CertificateType)

// GOOD - Convert a Terraform/config string into an SDK enum pointer
properties.CertificateType = pointer.ToEnum[cdn.CertificateType](model.CertificateType)

// FORBIDDEN - Terraform diff/schema values are not enum pointers
certificateType := diff.Get("certificate_type").(string)
_ = pointer.FromEnum(certificateType)

// FORBIDDEN - Decoded schema maps are Terraform values, not SDK enum pointers
tls := raw["tls"].(map[string]interface{})
certificateTypeFromSchema := tls["certificate_type"].(string)
_ = pointer.ToEnum[cdn.CertificateType](certificateTypeFromSchema)
```

### Pointer Dereferencing Best Practices

**PREFERRED - Use `pointer.From()` for consistent dereferencing:**
```go
// GOOD - Use pointer.From() for safe dereferencing
state.DisplayName = pointer.From(props.DisplayName)
state.Tags = pointer.From(model.Tags)

if props.Api != nil {
    state.ManagedApiId = pointer.From(props.Api.Id)
}
```

**FORBIDDEN - Manual nil checks with dereferencing:**
```go
// FORBIDDEN - Manual nil checks and dereferencing (inconsistent pattern)
if props.DisplayName != nil {
    state.DisplayName = *props.DisplayName
}
```

### Client Management Pattern

#### Typed Resource Client Usage

Use the service's `From(metadata.Client)` accessor for its client and `account.From(metadata.Client)` for account details, as shown in the [typed Create and Read examples](#typed-crud-operations-pattern).

#### Untyped Client Usage
```go
// Standard client initialization
client := meta.(*clients.Client).ServiceName.ResourceClient

// Use pointer package for pointer operations
enabled := pointer.To(d.Get("enabled").(bool))
timeout := pointer.To(int64(d.Get("timeout_seconds").(int)))

// Use resource ID parsing for type safety
id := parse.NewResourceID(subscriptionId, resourceGroupName, resourceName)

// Long-running operations
if err := client.CreateOrUpdateThenPoll(ctx, id, parameters); err != nil {
    return fmt.Errorf("creating Resource `%s`: %+v", id.ResourceName, err)
}
```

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

#### HashiCorp Standard Expand Function Pattern

```go
func expandServiceConfiguration(input []interface{}) *serviceapi.Configuration {
    if len(input) == 0 || input[0] == nil {
        return nil
    }

    raw := input[0].(map[string]interface{})

    return &serviceapi.Configuration{
        Setting1: pointer.To(raw["setting1"].(string)),
        Setting2: pointer.To(raw["setting2"].(bool)),
        Setting3: pointer.To(raw["setting3"].(int)),
    }
}
```

#### HashiCorp Standard Flatten Function Pattern

```go
func flattenServiceConfiguration(input *serviceapi.Configuration) []interface{} {
    if input == nil {
        return make([]interface{}, 0)
    }

    return []interface{}{
        map[string]interface{}{
            "setting1": pointer.From(input.Setting1),
            "setting2": pointer.From(input.Setting2),
            "setting3": pointer.From(input.Setting3),
        },
    }
}
```

### Resource ID Management

```go
// Parse resource IDs consistently
id, err := parse.ResourceID(d.Id())
if err != nil {
    return err
}

// Set resource ID after creation
d.SetId(id.ID())

// Normalize IDs returned by Azure before storing them in state
projectId, err := devcenters.ParseProjectID(props.DevCenterProjectResourceId)
if err != nil {
    return err
}
state.DevCenterProjectId = projectId.ID()

// Normalize scoped IDs before storing the scope in state
storageAccountId, err := commonids.ParseStorageAccountID(id.Scope)
if err != nil {
    return err
}
state.StorageAccountId = storageAccountId.ID()
```

### Resource ID Parser Precedence

- Prefer resource-specific parsers and validators from `hashicorp/go-azure-sdk` when the SDK package already exposes them for the target resource.
- Use `hashicorp/go-azure-helpers/resourcemanager/commonids` for shared cross-service IDs and composite IDs joined with `|`.
- Use provider-generated legacy parse and validate helpers only when neither `go-azure-sdk` nor `commonids` currently support the ID shape.
- Keep import validation, state parsing, and resource identity generation aligned to the same underlying ID type.
- Treat read-side ID handling as case-insensitive by parsing import input, state values, and Azure-returned IDs through that shared ID type instead of comparing raw strings.
- Normalize IDs through their typed parser before setting them into state when the value came from API output or another external source that may vary in static-segment casing.
- Apply that normalization rule to full resource IDs, scoped IDs, and resource ID properties returned from API responses so Terraform state uses the canonical `.ID()` form and avoids phantom diffs.
- When the provider emits or rewrites a resource ID for state or other provider-managed outbound usage, use the canonical `.ID()` form from that shared ID type rather than preserving arbitrary external casing.

Generalized example:

```go
resourceId, err := {{RESOURCE_ID_PARSER}}(input.ID)
if err != nil {
    return err
}

apiReturnedId, err := {{RESOURCE_ID_PARSER}}(response.Properties.{{RESOURCE_ID_FIELD}})
if err != nil {
    return err
}

state.{{RESOURCE_ID_FIELD}} = apiReturnedId.ID()
```

Use the same parser on import input, existing state values, and API-returned IDs. That keeps read-side handling case-insensitive while ensuring Terraform state uses the provider's canonical ID form even when the RP returns different static-segment casing.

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
- List resources are mandatory for all new resources unless the upstream maintainer exception path is explicitly used because no list API exists.
- List resources are specialized framework resources, not ordinary resources. Implement resource identity first, extract a reusable flatten helper from the parent resource read path, wrap the base resource with `sdk.FrameworkListWrappedResource`, register it in `registration.go`, and add Terraform 1.14 list query tests plus list-resource docs.
- If a new resource cannot support a list resource, do not silently proceed without one; document the reason and use the maintainer-reviewed `allow-without-list` or `list-not-supported` label path.
- If a list resource iterator needs extra API reads during flattening, recreate a context with the original deadline because the iterator runs after the original list context has been cancelled.
- When retrofitting list support onto an existing resource, ship the identity, list implementation, service registration, list-query tests, and list-resource docs together rather than treating the docs or registration as optional follow-up cleanup.
- Ephemeral resources are framework read patterns, not managed resources. Implement them as `*_ephemeral.go` using `sdk.EphemeralResource`, wire `Metadata`, `Configure`, `Schema`, and `Open`, register them through `EphemeralResources()`, add docs under `website/docs/ephemeral-resources/`, and add Terraform 1.10-gated `*_ephemeral_test.go` coverage.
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

<a id="💡-ai-coding-guidance"></a>

## 💡 AI Coding Guidance

### Smart Code Generation Patterns

#### Resource Implementation Decision Tree
```text
Rule: evaluate in order and stop at the first matching condition.

- If the target is under `internal/provider/function/` -> Use the provider-defined function model
- Else if the target is an ephemeral resource (`*_ephemeral.go` or `EphemeralResources()`) -> Use the ephemeral resource model
- Else if the target is a list resource (ListResources registration or sdk.FrameworkListWrappedResource) -> Use the framework list-resource model
- Else if this is maintenance of an existing `*pluginsdk.Resource` implementation -> Continue the untyped maintenance model
- Else if this is a new ordinary resource or data source -> Use the typed resource implementation model
- Else if this is an explicit major refactor of an existing untyped implementation -> Consider migration to the typed resource implementation model
- Else -> Match the model already used by the target file or workflow

After choosing the model:

- For a typed managed resource -> Resolve its package layout under IMPL-WF-001B before choosing files
- For ordinary managed resources and data sources -> Define model structs (typed) or schema (untyped), implement identity, CRUD, validation, tests, and docs
- For list resources -> Implement resource identity first, then the list wrapper, list tests, and list-resource docs
- For ephemeral resources -> Implement `Metadata`, `Configure`, `Schema`, and `Open`, then add docs and Terraform 1.10-gated tests
- For provider-defined functions -> Implement `Metadata`, `Definition`, and `Run`, then add docs and Terraform 1.8-gated tests
```

#### Cross-Implementation Consistency Validation
When working with related Azure resources (like Linux and Windows variants), always verify:
```text
Consistency Checklist
├─ VALIDATION LOGIC
│  ├─ CustomizeDiff functions must be identical across variants
│  ├─ Field requirements must match (if Windows requires X, Linux must too)
│  ├─ Error messages must use identical patterns
│  └─ Default value handling must be consistent
│
├─ DOCUMENTATION
│  ├─ Field descriptions must be identical for shared fields
│  ├─ Note blocks must apply same conditional logic
│  ├─ Examples must demonstrate equivalent patterns
│  └─ Validation rules must be documented consistently
│
└─ TESTING
   ├─ Test coverage must be equivalent between implementations
   ├─ Test naming must follow parallel patterns
   ├─ Helper function naming must use consistent camelCase
   └─ Configuration templates must demonstrate same behaviors
```

#### Template Selection Guide
```go
// TYPED RESOURCE TEMPLATE - Use for NEW resources
type ServiceNameResource struct{}
var _ sdk.Resource = ServiceNameResource{}

func (r ServiceNameResource) ResourceType() string {
    return "azurerm_service_name"
}

func (r ServiceNameResource) ModelObject() interface{} {
    return &ServiceNameResourceModel{}
}

// UNTYPED RESOURCE TEMPLATE - Use for EXISTING resource maintenance
func resourceServiceName() *pluginsdk.Resource {
    return &pluginsdk.Resource{
        Create: resourceServiceNameCreate,
        Read:   resourceServiceNameRead,
        Update: resourceServiceNameUpdate,
        Delete: resourceServiceNameDelete,
        Schema: map[string]*pluginsdk.Schema{
            // Schema definitions
        },
    }
}
```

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
```go
// Azure PATCH operations preserve existing values when fields are omitted
// Always return complete structure with explicit enabled=false for disabled features
func expandPolicy(input []interface{}) *azuretype.Policy {
    result := &azuretype.Policy{
        Feature1: &azuretype.Feature1{
            Enabled: pointer.To(false), // Explicit disable for PATCH
        },
        Feature2: &azuretype.Feature2{
            Enabled: pointer.To(false), // Explicit disable for PATCH
        },
    }

    if len(input) == 0 || input[0] == nil {
        return result // Returns everything disabled
    }

    // Enable only configured features
    raw := input[0].(map[string]interface{})
    if feature1Raw, exists := raw["feature1"]; exists {
        result.Feature1.Enabled = pointer.To(true)
        // Apply configuration...
    }

    return result
}
```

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
		return fmt.Errorf("`enabled` cannot be `false` when `mode` is `active`")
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

<a id="📚-specialized-guidance-on-demand"></a>

## 📚 Specialized Guidance (On-Demand)

### **Schema & Validation**
- 📐 **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Field types, validation patterns, complex schemas
- 📋 **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Comment policies, quality standards

### **Migration & Evolution**
- 🔄 **Migration Guide**: [migration-guide.instructions.md](./migration-guide.instructions.md) - Implementation transitions, breaking changes
- 🔄 **API Evolution**: [api-evolution-patterns.instructions.md](./api-evolution-patterns.instructions.md) - API versioning, backward compatibility

### **Specialized Development**
- ❌ **Error Patterns**: [error-patterns.instructions.md](./error-patterns.instructions.md) - Error handling, debugging patterns
- 🔧 **Troubleshooting**: [troubleshooting-decision-trees.instructions.md](./troubleshooting-decision-trees.instructions.md) - Common issues, workflows
- ⚡ **Performance**: [performance-optimization.instructions.md](./performance-optimization.instructions.md) - API efficiency, scalability
- 🔐 **Security**: [security-compliance.instructions.md](./security-compliance.instructions.md) - Input validation, compliance

---
