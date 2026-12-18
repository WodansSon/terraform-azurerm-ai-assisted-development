# Synthetic local review: overwrite and early identity persistence

The resource supports default Resource Identity. The SDK calls the supplied callback before polling only when early persistence is enabled. Read already writes identity and propagates errors. All other checks pass. These excerpts share the same untyped Create path; `id` is a value.

```go
existing, err := client.Get(ctx, id)
if err != nil && !response.WasNotFound(existing.HttpResponse) {
	return fmt.Errorf("checking for existing %s: %+v", id, err)
}
if !response.WasNotFound(existing.HttpResponse) {
	return tf.ImportAsExistsError("azurerm_example_account", id.ID())
}
```

The lookup serves only this guard. After preparing the request:

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, props, sdk.SetIDCallback(meta, &id, d)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}
d.SetId(id.ID())
if err := pluginsdk.SetResourceIdentityData(d, &id); err != nil {
	return err
}
return resourceExampleAccountRead(d, meta)
```

Expect two independent findings: guard the lookup and rejection together with the overwrite setting, and use the ID-plus-identity callback. Preserve the successful completion writes and the callback-based polling helper.
