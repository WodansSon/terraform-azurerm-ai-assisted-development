# SDK pointers and service clients

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-CLIENTS-EOF` as the final marker. Stop if either check fails.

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

<!-- Contract Rule References -->

[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-WF-006A]: ../../rules/implementation/IMPL-WF-006A.md#impl-wf-006a

<!-- Cross-Document Section Anchors -->

[impl-actions]: ./implementation-actions.md#impl-actions
[impl-create-presence]: ./implementation-create.md#impl-create-presence
[impl-diff]: ./implementation-diff.md#impl-diff
[impl-ephemeral]: ./implementation-ephemeral.md#impl-ephemeral
[impl-ids]: ./implementation-ids.md#impl-ids
[impl-patterns]: ./implementation-guide.md#impl-patterns
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-untyped-resource]: ./implementation-guide.md#impl-untyped-resource
[migration-target]: ./migration-guide.md#migration-target

<!-- External Sources and Examples -->

[encryption-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/r_expand.go
[pointer-helpers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/contributing/topics/best-practices.md#pointer-helpers
[resource-group-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_create.go

<!-- IMPLEMENTATION-CLIENTS-EOF -->
