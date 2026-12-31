# Independent detachment and configuration reset

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-DETACHMENT-EOF` as the final marker. Stop if either check fails.

<a name="tests-detach"></a>

#### Verifying independent detachment or configuration reset

Under [TEST-PATTERN-002], use an ordinary apply to remove only the resource at the root address `data.ResourceName`. `Destroy: true` would tear down the parent and pass the **old** state to `Check`. The two examples below share the same steps. In each, `r.withoutStandalone` keeps the parent and unrelated configuration unchanged.

**Detachment.** Remove only the `blue` association while both endpoints stay configured. Here `r.memberKeys` uses the supplied client and parent ID to read the complete, case-sensitive Azure membership list. It returns an error on a missing parent, failed GET or incomplete response. The parent has no membership attribute in Terraform.

```go
const parent = "azurerm_example_parent.test"
var parentID string

checkParent := func(afterRemoval bool) acceptance.ClientCheckFunc {
	return func(ctx context.Context, client sdk.ClientProvider, state *pluginsdk.InstanceState) error {
		if state == nil || state.ID == "" {
			return fmt.Errorf("missing parent ID in state")
		}
		if !afterRemoval {
			parentID = state.ID
		} else if state.ID != parentID {
			return fmt.Errorf("parent ID changed during detachment")
		}
		keys, err := r.memberKeys(ctx, client, state.ID)
		if err != nil {
			return fmt.Errorf("reading parent memberships: %+v", err)
		}
		if !slices.Contains(keys, "red") {
			return fmt.Errorf("missing unrelated membership `red`")
		}
		if afterRemoval && slices.Contains(keys, "blue") {
			return fmt.Errorf("membership `blue` still exists in Azure")
		}
		return nil
	}
}

data.ResourceTest(t, r, []acceptance.TestStep{
	{
		Config: r.basic(data),
		Check: acceptance.ComposeTestCheckFunc(
			check.That(data.ResourceName).ExistsInAzure(r),
			data.CheckWithClientForResource(checkParent(false), parent),
		),
	},
	data.ImportStep(),
	{ // azignore:AZT012 - the standalone resource is no longer configured
		Config: r.withoutStandalone(data),
		Check: acceptance.ComposeTestCheckFunc(
			func(s *pluginsdk.State) error {
				if _, ok := s.RootModule().Resources[data.ResourceName]; ok {
					return fmt.Errorf("resource %s still exists in state", data.ResourceName)
				}
				return nil
			},
			data.CheckWithClientForResource(checkParent(true), parent),
		),
	},
})
```

The first `ExistsInAzure` checks `blue`. After removal, the association address is unavailable for a client lookup, so the second check uses the surviving parent. For an independently addressable binding, retain its ID before removal and verify its absence at the binding endpoint instead of searching a parent list. A non-empty plan alone proves neither outcome.

**Configuration reset.** Now `data.ResourceName` identifies an importable settings resource. Its `basic` configuration sets mode to `Custom` and retention to 60 days. Removing it restores mode `Standard` and inheritance from the parent's 30-day policy. The parent also has an unrelated `Premium` tier. Keep the steps and parent ID capture above, replacing `checkParent` with this callback. Here `r.readSettings` reads the same built-in object on the supplied Azure parent and returns an error for a failed lookup, missing object or incomplete response.

```go
checkParent := func(afterRemoval bool) acceptance.ClientCheckFunc {
	return func(ctx context.Context, client sdk.ClientProvider, state *pluginsdk.InstanceState) error {
		if state == nil || state.ID == "" {
			return fmt.Errorf("missing parent ID in state")
		}
		if !afterRemoval {
			parentID = state.ID
		} else if state.ID != parentID {
			return fmt.Errorf("parent ID changed during reset")
		}
		settings, err := r.readSettings(ctx, client, state.ID)
		if err != nil {
			return fmt.Errorf("reading settings: %+v", err)
		}
		if settings.Tier != "Premium" {
			return fmt.Errorf("expected unrelated tier `Premium`")
		}
		if !afterRemoval {
			if settings.Mode != "Custom" || settings.Days != 60 || settings.Inherited {
				return fmt.Errorf("expected `Custom` mode and explicit 60-day retention")
			}
			return nil
		}
		if settings.Mode != "Standard" || settings.Days != 30 || !settings.Inherited {
			return fmt.Errorf("expected `Standard` mode and inherited 30-day retention")
		}
		return nil
	}
}
```

An explicit 30-day override would match today but would not follow a later parent change. Here Azure reports inheritance directly. Where only the effective value is observable, a subsequent parent policy change can distinguish inheritance from a fixed value if the service supports it. Removing only an argument while the settings resource stays configured exercises Update, not this Delete.

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ../../rules/testing/TEST-PATTERN-002.md#test-pattern-002

<!-- TESTING-DETACHMENT-EOF -->
