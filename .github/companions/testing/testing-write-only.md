# Write-only rotation and switching

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-WRITE-ONLY-EOF` as the final marker. Stop if either check fails.

<a name="tests-write-only"></a>

### Write-only rotation and source switching

Under [TEST-PATTERN-017] in the [testing contract](../../contracts/testing.md), compare the generated inputs for the [two-source schema][schema-write-only]. Here `r.ordinary(data)` sets `password` only. `r.writeOnly(data, secret, version)` instead uses `acceptance.WriteOnlyKeyVaultSecretTemplate(data, secret)` with `azurerm_resource_group.test` supplied by the surrounding configuration. For version `1` its target resource contains these arguments:

```hcl
  password_wo         = ephemeral.azurerm_key_vault_secret.test.value
  password_wo_version = 1
```

Only the synthetic secret and the version change during rotation. The reference, target address, name and other replacement inputs stay fixed.

**Write-only input required, no ordinary alternative.** Use the Create and rotate sequence below without the switching case. Compare `r.writeOnly(data, first, 1)` with `r.writeOnly(data, second, 2)`: the same ephemeral reference must resolve to distinct synthetic inputs in the two setups. If both builders pass `first` to the secret template, only the trigger changes. If the backing value is external and unknown, the unchanged reference proves neither rotation nor its absence. Check an available non-secret effect instead.

Use each of these `steps` slices in a separate [Terraform 1.11-gated case][tests-runners]. In this example Azure cannot return the ordinary password on import and the version is local to Terraform. The `password` exclusion also matches `password_wo_version`. Adapt the [import exclusions][tests-round-trip] to the actual resource.

**Create and rotate.** Changing the ephemeral input without changing the version would not exercise the update.

```go
steps := []resource.TestStep{
    {
        Config: r.writeOnly(data, first, 1),
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).ExistsInAzure(r),
            check.That(data.ResourceName).Key("password_wo_version").HasValue("1"),
        ),
    },
    data.ImportStep("password_wo_version"),
    {
        Config:           r.writeOnly(data, second, 2),
        ConfigPlanChecks: update,
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).ExistsInAzure(r),
            check.That(data.ResourceName).Key("password_wo_version").HasValue("2"),
        ),
    },
    data.ImportStep("password_wo_version"),
}
```

**Switch both ways.** The last apply explicitly restores the ordinary input. A `basic` helper that omits an optional password would not test this path. Here the applied state records a cleared trigger as scalar `"0"`. Check it before import: the `password` prefix would hide a stale `"1"`. If the key disappears instead, use `DoesNotExist()`. Zero alone does not establish which input was configured, especially if a shipped schema accepts explicit zero.

```go
steps := []resource.TestStep{
    {
        Config: r.ordinary(data),
        Check:  check.That(data.ResourceName).ExistsInAzure(r),
    },
    data.ImportStep("password"),
    {
        Config:           r.writeOnly(data, second, 1),
        ConfigPlanChecks: update,
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).ExistsInAzure(r),
            check.That(data.ResourceName).Key("password_wo_version").HasValue("1"),
        ),
    },
    data.ImportStep("password_wo_version"),
    {
        Config:           r.ordinary(data),
        ConfigPlanChecks: update,
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).ExistsInAzure(r),
            check.That(data.ResourceName).Key("password_wo_version").HasValue("0"),
        ),
    },
    data.ImportStep("password"),
}
```

Here `first` and `second` are distinct test values. The hand-built runner does not install the `ResourceTest` replacement guard. Define `update` before each slice to check the action on the resource under test, not the secret used for setup:

```go
update := resource.ConfigPlanChecks{
    PreApply: []plancheck.PlanCheck{
        plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionUpdate),
    },
}
```

An update plan and a saved trigger do not prove the service received the new value. For example, if the service exposes a revision that changes only on rotation, compare that revision rather than asserting a secret in state.

<!-- Contract Rule References -->

[TEST-PATTERN-017]: ../../rules/testing/TEST-PATTERN-017.md#test-pattern-017

<!-- Cross-Document Section Anchors -->

[schema-write-only]: ../implementation/schema-secrets.md#schema-write-only
[tests-round-trip]: ./testing-import.md#tests-round-trip
[tests-runners]: ./testing-runners.md#tests-runners

<!-- TESTING-WRITE-ONLY-EOF -->
