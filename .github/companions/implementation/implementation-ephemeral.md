# Ephemeral resource registration

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-EPHEMERAL-EOF` as the final marker. Stop if either check fails.

<a name="impl-ephemeral"></a>

##### Ephemeral resource registration

Suppose a service already exposes `azurerm_example_item` as a managed resource and a data source. Keep both registrations. After checking [Framework membership][impl-framework-services], add the first ephemeral factory in `registration.go` under [IMPL-WF-004]. Unlike the List registration, the provider passes the function itself to the Framework:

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

<!-- Contract Rule References -->

[IMPL-WF-004]: ../../rules/implementation/IMPL-WF-004.md#impl-wf-004

<!-- Cross-Document Section Anchors -->

[impl-framework-services]: ./implementation-guide.md#impl-framework-services

<!-- IMPLEMENTATION-EPHEMERAL-EOF -->
