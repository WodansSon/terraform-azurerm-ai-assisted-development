# Cleanup and failed adoption

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-CLEANUP-EOF` as the final marker. Stop if either check fails.

<a name="tests-cleanup"></a>

### Azure Test Cleanup Issues

Use [TEST-PATTERN-016] in the [testing contract](../../contracts/testing.md) to separate Terraform destroy from the check that follows it.

**Ordinary teardown.** The [basic resource test][tests-round-trip] ends after import. With nonempty state the framework attempts destroy, then `ResourceTest` checks the tested object using its pre-destroy state and `Exists`. No manual Delete call is missing. In the [lookup example][tests-lookup], Terraform destroys the managed setup, not the object merely read by the data source.

**Who handled the lookup error?** Under [IMPL-EVID-002], suppose the test checks the right address and `Exists` returns `nil, err` for a failed lookup. The [apply check][apply-check] propagates the error, but the [shared post-destroy check][destroy-check] can return success. Keep the standard runner. Neither a second checker nor a review finding against this test is warranted. Success here does not prove absence. If the changed `Exists` instead reports the object absent on every lookup error, correct that helper. The shared check does not excuse losing the error in the caller.

**Destruction as a test step.** Suppose `r.original(data)` deliberately retains a recoverable object on deletion. `r.recovered(data)` requests recovery of the same object and restores the normal cleanup settings. The test needs destruction between the two applies, not after the last import:

```go
data.ResourceTest(t, r, []acceptance.TestStep{
	data.ApplyStep(r.original, r),
	data.ImportStep(),
	{
		Config:  r.original(data),
		Destroy: true,
	},
	{
		Config: r.recovered(data),
		Check: acceptance.ComposeTestCheckFunc(
			check.That(data.ResourceName).ExistsInAzure(r),
			check.That(data.ResourceName).Key("recovery_id").HasValue(data.RandomString),
		),
	},
	data.ImportStep(),
})
```

Here the original object alone stores `data.RandomString` as a recovery marker. The recovery configuration does not supply it, and Read exposes it as `recovery_id`. Mere existence would also pass after a fresh creation. Check the service's actual recovery signal and what happens if the test stops before recovery. The [upstream recovery scenario][secret-recovery-test] illustrates the destroy and reapply sequence.

**Exceptional cleanup.** In the [client setup][tests-client-setup], suppose parent deletion only detaches the child. The test owns a newly created child, not any pre-existing shared object. Immediately after successful creation, before the next fallible step, register test cleanup using the returned child ID and a client usable after teardown:

| Outcome | Who removes the child |
| --- | --- |
| Terraform adopts it and managed Delete removes it | Deferred destroy. The callback confirms absence and does nothing. |
| Adoption fails and the parent only detaches it | The callback checks that exact test-owned child, deletes it if still present and reports lookup or deletion failures. Parent absence alone is insufficient. |
| Verified parent deletion also removes the child, including before adoption | The managed parent covers it. No extra deletion just to repeat the cascade. |

If ownership or cascade behavior is unclear, identify the missing evidence instead of deleting a shared object or claiming a leak. Conversely, if Delete deliberately leaves a built-in policy in place, skipping the policy's absence check can be correct without skipping Terraform destroy.

**Failure triage.** If the runner cannot retrieve state, it never starts deferred destroy. A destroy error leaves removal unresolved; an absence-check error follows a successful destroy but may itself be a lookup failure. Report the failing phase, safe error details and unresolved objects before considering a rerun ([TEST-RUN-001]). A warning alone does not establish a leak. For example, a service may already default to purge on deletion but prohibit purging protected objects. Setting the flag to `true` again cannot fix that failure.

---

<!-- Contract Rule References -->

[IMPL-EVID-002]: ../../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[TEST-PATTERN-016]: ../../rules/testing/TEST-PATTERN-016.md#test-pattern-016
[TEST-RUN-001]: ../../rules/testing/TEST-RUN-001.md#test-run-001

<!-- Cross-Document Section Anchors -->

[tests-client-setup]: ./testing-client-setup.md#tests-client-setup
[tests-lookup]: ./testing-lookup.md#tests-lookup
[tests-round-trip]: ./testing-import.md#tests-round-trip

<!-- External Sources and Examples -->

[apply-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/helpers/exists.go#L21-L45
[destroy-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/helpers/check_destroyed.go#L17-L42
[secret-recovery-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/resource_test.go#L253

<!-- TESTING-CLEANUP-EOF -->
