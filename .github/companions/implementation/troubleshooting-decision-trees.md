# Troubleshooting Decision Trees

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `TROUBLESHOOTING-DECISION-TREES-EOF` as the final marker. Stop if either check fails.

Use this guide for troubleshooting workflows, diagnostic decision paths, and debugging heuristics.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.

## Common Issues

<a name="troubleshoot-throttling"></a>

### Azure API Rate Limiting

Identify the method, endpoint and operation phase before changing timing. A slow Create alone does not establish throttling. A [429 response][azure-throttling] can also indicate a temporary conflict with another operation.

- **Repeated HTTP attempts:** Compare the service error code, `Retry-After` and remaining-request headers with the [client's retry behavior][errors-throttling]. One provider call can make several attempts. Check whether the final attempt succeeded before adding any retry logic.
- **Sustained request volume:** Identify the affected limit and scope. Reduce redundant calls if the trace shows them. Recommend a quota increase only for a confirmed, adjustable quota, not for an isolated 429 or a resource lock.
- **Accepted operation:** A status request can itself be throttled. Separate its HTTP retries from the interval between status checks. Inspect the generated poller for `Retry-After` handling before changing the cadence. Do not repeat the write.

### Polling an Accepted Operation

For a missing deadline, trace the [operation context][errors-timeouts] back to the caller. Increasing the polling interval cannot supply a deadline. For a timeout, inspect the last service response and check whether a terminal state was treated as pending.

Under [IMPL-WF-007], trace the SDK wait and any later service checks separately. Compare what each call observed with the failing operation, even when both checks use the same status. See the [poller integration examples][poller-integration]. For example, a post-create GET may need to wait for replication even after the write completed. A transient 404 in that check does not change normal managed Read behavior.

### Resource State Drift

**Symptoms:**
- Terraform shows unexpected diffs on plan
- Resources appear modified outside Terraform
- Import operations fail with state mismatches

**Decision Tree:**
- Compare the configuration, the object ID in the selected Terraform state, and the object in the provider's Azure subscription. An existing object with no state binding is an import question, not drift on a managed resource.
- If an external change was intentional, update the configuration to reflect the desired settings. Otherwise, keep the desired configuration. In either case, review a normal plan to see what Terraform would change.
- To record external changes without modifying Azure, preview them with `terraform plan -refresh-only`. Planning alone does not save them to state.

### Authentication and Authorization Issues

Under [IMPL-EVID-003], locate the failing call before interpreting its status. Compare non-sensitive metadata only. Do not print credentials, tokens, environment dumps or entire responses.

| Observation | Next check |
| --- | --- |
| Authentication times out before the service request | Identify the authentication method and failing endpoint. No resource authorization decision has been observed. |
| A request returns 401 | Compare the configured environment, client and intended audience with the service and its error code. Check whether the error came from token acquisition or the resource request. |
| A request returns 403 | Check the service's reason, effective identity, operation and scope. A policy denial and a missing action need different remedies. Do not prescribe a broader role from the status alone. |
| The CLI can read the parent, but the provider cannot update a child | Compare identity, target, plane and requested action. Even with the same identity, a successful parent read does not establish permission for a child write. |

## Debugging Workflows

### Step-by-Step Resource Debugging

**1. Information Gathering**
Read the resource block and check [which provider ran][troubleshoot-provider]. Then check which workspace and state entry you are comparing with Azure. Inspect state locally; do not paste its contents into a report:

```bash
terraform version
terraform workspace show
terraform state show '{{RESOURCE_ADDRESS}}'
```

**2. Enable Terraform logging for one plan**

Use [Terraform debug logging][terraform-debugging] to inspect the plan and provider messages on standard error. Check whether `TF_LOG_PATH` is already set: Terraform can also append logs to that file. Treat logs as sensitive and redact them before sharing. Verify any additional SDK logging setting against the client in use.

In Bash, scope the assignment to the command:

```bash
TF_LOG=DEBUG terraform plan
```

In PowerShell, restore the previous setting even if the plan fails:

```powershell
$previousLogLevel = $env:TF_LOG
try {
    $env:TF_LOG = 'DEBUG'
    terraform plan
} finally {
    $env:TF_LOG = $previousLogLevel
}
```

**3. API Level Debugging**

Trace the [configured client][troubleshoot-api] to the method, endpoint, path and API version. For example, a successful ARM lookup says nothing about whether the next data-plane call succeeded. Compare the failing phase with an existing sanitized trace. Do not replay a write or substitute a guessed public endpoint or API version.

**4. Escalate When Logs Are Not Enough**

Prefer a safe parsed ID to a raw string ([IMPL-ERR-001]). If logs cannot distinguish the branches, inspect the relevant condition in a local debugger on the verified provider process instead of adding permanent logging. Treat any approved traffic capture as sensitive.

### Network and Connectivity Issues

Identify the host running the provider and the endpoint it actually used. A name resolution failure precedes the TLS handshake. A certificate failure does not establish a resource permission problem. An HTTP response may have come from an intermediary. Compare the failing phase and client configuration before suggesting a change.

For example, a local CLI lookup and a remote Terraform run can use different networks. Local success does not rule out a remote connectivity problem. Neither a timeout nor a failed handshake establishes a new [provider default][security-encryption] or justifies disabling certificate checks.

## Quick Fixes

### Common Error Resolution

**"Resource already exists" during creation:**

Confirm that the configured address is free in the intended state and that the Azure object is the one this configuration should manage. If another address or workspace already manages it, resolve ownership there rather than importing a second binding. If this configuration should create a different object, correct the configuration instead.

For an object this configuration should adopt, use the resource's documented import ID and review the resulting plan:

```bash
terraform import '{{RESOURCE_ADDRESS}}' '{{IMPORT_ID}}'
terraform plan
```

**"Resource not found" during read:**

Check the state ID, provider subscription, and read permissions before treating a not-found response as a deletion. If the object is confirmed gone, `terraform plan -refresh-only` previews what Terraform would remove from state. To record that deletion without changing Azure, run `terraform apply -refresh-only` and confirm only after reviewing all proposed state changes. A subsequent normal plan can propose recreating the object if it is still configured.

**Schema validation errors:** If a newly added argument is rejected, verify the [active build][troubleshoot-provider] and the registered schema for that Terraform type and version before changing validation. An unsupported argument error before a request is not evidence of an Azure rejection.

### Performance Optimization

**Slow plan.** Start with a normal plan in the intended workspace. Keep the configuration and inputs the same when comparing runs. If the scenario uses a [variable file][variable-file], `-var-file` supplies root module input values. It does not select part of the configuration.

```bash
terraform plan -var-file='{{VARIABLE_FILE}}'
```

**Concurrent requests.** If logs suggest [throttling][troubleshoot-throttling] or contention, compare the same plan with one [graph operation][graph-walk] at a time. Compare retries and elapsed time. Lower parallelism can reduce contention but can also slow independent work. It does not set an Azure request rate or disable SDK retries.

```bash
terraform plan -var-file='{{VARIABLE_FILE}}' -parallelism=1
```

This compares plans, not test scheduling. If acceptance tests must not run together, use the [shared sequential suite][tests-sequential] under [TEST-WF-008], not this flag or a [provider worker limit][perf-parallelism].

**Exceptional recovery.** Reserve [resource targeting][resource-targeting] for recovery or a specific Terraform limitation, not routine performance tuning. Terraform includes the selected instances and their direct and indirect dependencies. It can omit unrelated changes and drift. Review a full plan with the same inputs after recovery.

```bash
terraform plan -var-file='{{VARIABLE_FILE}}' -target='{{RESOURCE_ADDRESS}}'
```

## Development Troubleshooting

<a name="troubleshoot-provider"></a>

### Which provider ran

For a local CLI reproduction under [IMPL-EVID-003], check the Terraform process and its effective CLI configuration on the machine running it. Building the provider does not select it.

- **Build:** Compare `go version` with the checkout's `.go-version` and module requirements. The [build target][provider-build] runs checks and generation before `go install`. Verify the actual output directory, executable, platform and build revision rather than assuming a successful install changed the binary in use.
- **Selection:** Check `TF_CLI_CONFIG_FILE` or the [platform default][cli-config-locations] in the running environment. In `provider_installation`, a `dev_overrides` entry maps the provider source to a **directory**, not the executable. The fragment below illustrates the mapping inside that block. Keep unrelated installation methods intact.

```hcl
dev_overrides {
  "hashicorp/azurerm" = "{{PROVIDER_BIN_DIRECTORY}}"
}
```

- **Execution:** Compare the provider startup path in an authorized local debug trace with the expected artifact. For a reattached debugger, verify the attached process instead. `terraform init` can select a published version for the lock file while a subsequent command uses the [development override][development-overrides]. Neither the lock entry nor a matching filename proves which source revision ran.
- **Counterexample:** A WSL build and a Windows Terraform process can use different CLI configuration files and incompatible executables. An override in WSL alone does not select a local Windows build. An acceptance runner starting the provider in-process is a separate path ([TEST-WF-007]); changing the CLI override does not select that factory.

### Provider Development Issues

**Build failure.** Inspect the first failed command in `make build` from the repository root in Bash. A failed check can leave an older binary in place. `go mod tidy` can change module files; it is not a routine diagnostic.

**Test missing or skipped.** Locate the `TestAcc` declaration before interpreting a successful package result. For example, selecting `./internal/services/{{SERVICE_NAME}}` alone misses a test in `resources/{{RESOURCE_SLUG}}` beneath it. If the test was skipped, inspect its skip reason rather than broadening the filter. For a live run or retry, follow the [acceptance-testing execution workflow][acceptance-execution] for permission, prerequisites and package selection.

**Test failure.** Identify the failing step and inspect its configuration helper locally. Generated Terraform can include passwords. For example, a diagnostic for an update can identify the test and step without printing the configuration:

```go
t.Logf("test %s: checking the update step", t.Name())
```

For a post-test warning, distinguish state retrieval, destruction and absence verification using the [troubleshooting workflow][acceptance-troubleshooting].

**Official upstream debugging references:**
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/building-the-provider.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/debugging-the-provider.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/running-the-tests.md`

### CustomizeDiff Debugging

**Unexpected validation errors:** Compare the same configuration with a literal value and with a reference that is not known until apply. If only the latter fails, check whether the validator treats a decoded zero or an empty list as proof of omission. See the [plan-time callback example][impl-diff].

**Unexpected replacement.** Start with the field marked for replacement in the plan. Check its schema and any `CustomizeDiff` conditions. If existing logs do not explain a condition ([IMPL-CODE-002]), temporarily log only the field name and the predicate result. Never print the old or new values.

For example, in a `pluginsdk.CustomDiffInSequence` argument list, `existingCondition` stands for the field's original four-argument predicate. Evaluate it once and return its result unchanged:

```go
pluginsdk.ForceNewIfChange("field_name", func(ctx context.Context, old, new, meta any) bool {
	replace := existingCondition(ctx, old, new, meta)
	log.Printf("[DEBUG] field_name: ForceNewIfChange predicate returned %t", replace)
	return replace
}),
```

The message describes one callback invocation, not the final plan. An unchanged field does not force replacement even if the predicate returns `true`. Another field can force replacement even if this one returns `false`. The SDK can then run `CustomizeDiff` again without prior state. If the decision depends on an unknown value, inspect the [plan-time checks][impl-diff] under [IMPL-SCHEMA-013] rather than inferring removal from a zero value.

<a name="troubleshoot-api"></a>

### Azure API Integration Issues

**Client configuration.** Start at the failing operation. In a typed callback, `metadata.Client` is an `sdk.ClientProvider`, not a collection of service fields. Follow the [service accessor][impl-clients] to the client used by the request. Check its endpoint and configuration in the service's client constructor, not by creating a second client.

- For a subscription mismatch, compare `account.From(metadata.Client).SubscriptionId` with the subscription used to build the request ID.
- For an unexpected feature branch, inspect the specific setting read from `features.From(metadata.Client)`, not the entire feature set. In an untyped callback, pass `meta` to the corresponding helpers.

**Resource ID parsing.** Identify the ID's source and check [which package owns the parser][impl-id-parsers] before changing it ([IMPL-SCHEMA-006]). A casing difference in an Azure response calls for the [case-insensitive response parser][impl-ids], not a more permissive configuration validator. For a rejected import, check the registered importer.

If the parser already describes the failure safely, [return its error directly][errors-parsing] ([IMPL-ERR-002]). Do not log the raw input and then wrap the same error. Distinguish a failed request, a failed wait and a [broken provider expectation][errors-operation] under [IMPL-ERR-001].

<!-- Contract Rule References -->

[IMPL-CODE-002]: ../../rules/implementation/IMPL-CODE-002.md#impl-code-002
[IMPL-ERR-001]: ../../rules/implementation/IMPL-ERR-001.md#impl-err-001
[IMPL-ERR-002]: ../../rules/implementation/IMPL-ERR-002.md#impl-err-002
[IMPL-EVID-003]: ../../rules/implementation/IMPL-EVID-003.md#impl-evid-003
[IMPL-SCHEMA-006]: ../../rules/implementation/IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-WF-007]: ../../rules/implementation/IMPL-WF-007.md#impl-wf-007
[TEST-WF-007]: ../../rules/testing/TEST-WF-007.md#test-wf-007
[TEST-WF-008]: ../../rules/testing/TEST-WF-008.md#test-wf-008

<!-- Internal Section Anchors -->

[troubleshoot-api]: #troubleshoot-api
[troubleshoot-provider]: #troubleshoot-provider
[troubleshoot-throttling]: #troubleshoot-throttling

<!-- Cross-Document Section Anchors -->

[acceptance-execution]: ../../skills/acceptance-testing/SKILL.md#acceptance-execution
[acceptance-troubleshooting]: ../../skills/acceptance-testing/SKILL.md#acceptance-troubleshooting
[errors-operation]: ./error-patterns.md#errors-operation
[errors-parsing]: ./error-patterns.md#errors-parsing
[errors-throttling]: ./error-patterns.md#errors-throttling
[errors-timeouts]: ./error-patterns.md#errors-timeouts
[impl-clients]: ./implementation-clients.md#impl-clients
[impl-diff]: ./implementation-diff.md#impl-diff
[impl-id-parsers]: ./implementation-ids.md#impl-id-parsers
[impl-ids]: ./implementation-ids.md#impl-ids
[perf-parallelism]: ./performance-optimization.md#perf-parallelism
[poller-integration]: ../../skills/custom-poller-migration/SKILL.md#poller-integration
[security-encryption]: ./security-compliance.md#security-encryption
[tests-sequential]: ../testing/testing-sequential.md#tests-sequential

<!-- External Sources and Examples -->

[azure-throttling]: https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/request-limits-and-throttling#error-code
[cli-config-locations]: https://developer.hashicorp.com/terraform/cli/config/config-file#locations
[development-overrides]: https://developer.hashicorp.com/terraform/cli/config/config-file#development-overrides-for-provider-developers
[graph-walk]: https://developer.hashicorp.com/terraform/internals/graph#walking-the-graph
[provider-build]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/GNUmakefile#L127
[resource-targeting]: https://developer.hashicorp.com/terraform/cli/commands/plan#resource-targeting
[terraform-debugging]: https://developer.hashicorp.com/terraform/internals/debugging
[variable-file]: https://developer.hashicorp.com/terraform/cli/commands/plan#var-file-filename

<!-- TROUBLESHOOTING-DECISION-TREES-EOF -->
