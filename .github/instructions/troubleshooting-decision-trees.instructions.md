---
applyTo: "internal/**/*.go"
description: Troubleshooting decision trees and diagnostic patterns for the Terraform AzureRM provider including common issues, debugging workflows, and resolution strategies.
---

# 🔧 Troubleshooting Decision Trees

This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md).

When selected, read this guide to EOF and verify `TROUBLESHOOTING-DECISION-TREES-EOF` as the final marker. Stop if either check fails.

Use this guide for troubleshooting workflows, diagnostic decision paths, and debugging heuristics.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.

<a id="🚨-common-issues"></a>

## 🚨 Common Issues

### Azure API Rate Limiting

Identify the method, endpoint and operation phase before changing timing. A slow Create alone does not establish throttling. A [429 response](https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/request-limits-and-throttling#error-code) can also indicate a temporary conflict with another operation.

- **Repeated HTTP attempts:** Compare the service error code, `Retry-After` and remaining-request headers with the [client's retry behavior](./error-patterns.instructions.md#azure-api-rate-limiting). One provider call can make several attempts. Check whether the final attempt succeeded before adding any retry logic.
- **Sustained request volume:** Identify the affected limit and scope. Reduce redundant calls if the trace shows them. Recommend a quota increase only for a confirmed, adjustable quota, not for an isolated 429 or a resource lock.
- **Accepted operation:** A status request can itself be throttled. Separate its HTTP retries from the interval between status checks. Inspect the generated poller for `Retry-After` handling before changing the cadence. Do not repeat the write.

### Polling an Accepted Operation

For a missing deadline, trace the [operation context](./error-patterns.instructions.md#timeout-error-handling) back to the caller. Increasing the polling interval cannot supply a deadline. For a timeout, inspect the last service response and check whether a terminal state was treated as pending.

Under `IMPL-WF-007`, check whether the client already waited, returned a ready-to-use poller or needs a distinct service check. See the [poller integration examples](../skills/custom-poller-migration/SKILL.md#integration) for the two explicit wait paths. For example, a post-create GET may need to wait for replication even after the write completed. A transient 404 in that check does not change normal managed Read behavior.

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

**Symptoms:**
- HTTP 401/403 errors
- "Principal does not have access" errors
- Authentication timeouts

**Decision Tree:**
```text
Evaluate in order and stop at the first matching condition.

- If credentials may be wrong or incomplete -> Check environment variables, validate the service principal, confirm tenant and subscription IDs, and test credential expiration
- Else if credentials are valid but access still fails -> Review Azure RBAC assignments, verify resource-level permissions, check API permissions for the service principal, and validate subscription access
- Else -> Test authentication with Azure CLI validation, minimal-permission scenarios, network connectivity checks, and conditional access policy checks
```

<a id="🔍-debugging-workflows"></a>

## 🔍 Debugging Workflows

### Step-by-Step Resource Debugging

**1. Information Gathering**
Read the resource block in the Terraform configuration. Then check which workspace and state entry you are comparing with Azure:

```bash
terraform version
terraform workspace show
terraform state show '{{RESOURCE_ADDRESS}}'
```

**2. Enable Terraform logging for one plan**

Use [Terraform debug logging](https://developer.hashicorp.com/terraform/internals/debugging) to inspect the plan and provider messages on standard error. Check whether `TF_LOG_PATH` is already set: Terraform can also append logs to that file. Treat logs as sensitive and redact them before sharing. Verify any additional SDK logging setting against the client in use.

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
```bash
# Use Azure CLI to test API directly
az rest --method GET --url "https://management.azure.com/subscriptions/{subscription-id}/resourceGroups/{rg}/providers/Microsoft.Service/resources/{name}?api-version=2023-01-01"
```

**4. Escalate When Logs Are Not Enough**
```text
- Prefer logging parsed resource ID structs rather than raw ID strings when tracing provider behavior.
- If TF_LOG output is insufficient, inspect traffic through an HTTPS debugging proxy.
- If request-level inspection still is not enough, attach a debugger such as delve rather than adding long-lived ad-hoc debug code.
```

### Network and Connectivity Issues

**Debugging Pattern:**
```text
Evaluate in order and stop at the first matching condition.

- If basic connectivity is not yet confirmed -> Check the internet connection, verify DNS resolution, test Azure endpoints, and check proxy or firewall settings
- Else if basic connectivity works but Azure-specific access still fails -> Test the authentication endpoint, verify Azure API endpoints, check service-specific endpoints, and test from different networks
- Else -> Enable Terraform logging as shown above, check HTTP response codes and review timeout settings. If failures coincide with concurrent requests, compare [plan parallelism](#performance-optimization).
```

<a id="⚡-quick-fixes"></a>

## ⚡ Quick Fixes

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

**Schema validation errors:**
```hcl
# Check for deprecated arguments
# Review provider upgrade guides
# Validate argument types and values
```

### Performance Optimization

**Slow plan.** Start with a normal plan in the intended workspace. Keep the configuration and inputs the same when comparing runs. If the scenario uses a [variable file](https://developer.hashicorp.com/terraform/cli/commands/plan#var-file-filename), `-var-file` supplies root module input values. It does not select part of the configuration.

```bash
terraform plan -var-file='{{VARIABLE_FILE}}'
```

**Concurrent requests.** If logs suggest [throttling](#azure-api-rate-limiting) or contention, compare the same plan with one [graph operation](https://developer.hashicorp.com/terraform/internals/graph#walking-the-graph) at a time. Compare retries and elapsed time. Lower parallelism can reduce contention but can also slow independent work. It does not set an Azure request rate or disable SDK retries.

```bash
terraform plan -var-file='{{VARIABLE_FILE}}' -parallelism=1
```

**Exceptional recovery.** Reserve [resource targeting](https://developer.hashicorp.com/terraform/cli/commands/plan#resource-targeting) for recovery or a specific Terraform limitation, not routine performance tuning. Terraform includes the selected instances and their direct and indirect dependencies. It can omit unrelated changes and drift. Review a full plan with the same inputs after recovery.

```bash
terraform plan -var-file='{{VARIABLE_FILE}}' -target='{{RESOURCE_ADDRESS}}'
```

<a id="🏗️-development-troubleshooting"></a>

## 🏗️ Development Troubleshooting

### Provider Development Issues

**Build failure.** Compare `go version` with the checkout's `go.mod` and inspect the first failing command. For a provider build, follow the checkout's `make build` target from the repository root in Bash. It can run checks, regenerate files and install the binary. It does not run acceptance tests. `go mod tidy` can change module files; it is not a routine diagnostic.

**Test missing or skipped.** Locate the `TestAcc` declaration before interpreting a successful package result. For example, selecting `./internal/services/{{SERVICE_NAME}}` alone misses a test in `resources/{{RESOURCE_SLUG}}` beneath it. If the test was skipped, inspect its skip reason rather than broadening the filter. For a live run or retry, follow the acceptance-testing skill's [execution workflow](../skills/acceptance-testing/SKILL.md#execution-workflow) for permission, prerequisites and package selection.

**Test failure.** Identify the failing step and inspect its configuration helper locally. Generated Terraform can include passwords. For example, a diagnostic for an update can identify the test and step without printing the configuration:

```go
t.Logf("test %s: checking the update step", t.Name())
```

For a post-test warning, distinguish state retrieval, destruction and absence verification using the [troubleshooting workflow](../skills/acceptance-testing/SKILL.md#troubleshooting-workflow).

**Official upstream debugging references:**
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/building-the-provider.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/debugging-the-provider.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/running-the-tests.md`

### CustomizeDiff Debugging

**Unexpected validation errors:** Compare the same configuration with a literal value and with a reference that is not known until apply. If only the latter fails, check whether the validator treats a decoded zero or an empty list as proof of omission. See the [plan-time callback example](./implementation-guide.instructions.md#customizediff-validation-patterns).

**Unexpected replacement.** Start with the field marked for replacement in the plan. Check its schema and any `CustomizeDiff` conditions. If existing logs do not explain a condition (`IMPL-CODE-002`), temporarily log only the field name and the predicate result. Never print the old or new values.

For example, in a `pluginsdk.CustomDiffInSequence` argument list, `existingCondition` stands for the field's original four-argument predicate. Evaluate it once and return its result unchanged:

```go
pluginsdk.ForceNewIfChange("field_name", func(ctx context.Context, old, new, meta any) bool {
	replace := existingCondition(ctx, old, new, meta)
	log.Printf("[DEBUG] field_name: ForceNewIfChange predicate returned %t", replace)
	return replace
}),
```

The message describes one callback invocation, not the final plan. An unchanged field does not force replacement even if the predicate returns `true`. Another field can force replacement even if this one returns `false`. The SDK can then run `CustomizeDiff` again without prior state. If the decision depends on an unknown value, inspect the [plan-time checks](./implementation-guide.instructions.md#customizediff-validation-patterns) under `IMPL-SCHEMA-013` rather than inferring removal from a zero value.

### Azure API Integration Issues

**Client configuration.** Start at the failing operation. In a typed callback, `metadata.Client` is an `sdk.ClientProvider`, not a collection of service fields. Follow the [service accessor](./implementation-guide.instructions.md#client-management-pattern) to the client used by the request. Check its endpoint and configuration in the service's client constructor, not by creating a second client.

- For a subscription mismatch, compare `account.From(metadata.Client).SubscriptionId` with the subscription used to build the request ID.
- For an unexpected feature branch, inspect the specific setting read from `features.From(metadata.Client)`, not the entire feature set. In an untyped callback, pass `meta` to the corresponding helpers.

**Resource ID parsing.** Identify the ID's source and check [which package owns the parser](./implementation-guide.instructions.md#resource-id-parser-precedence) before changing it (`IMPL-SCHEMA-006`). A casing difference in an Azure response calls for the [case-insensitive response parser](./implementation-guide.instructions.md#resource-id-management), not a more permissive configuration validator. For a rejected import, check the registered importer.

If the parser already describes the failure, return its error directly (`IMPL-ERR-002`). Do not log the raw input and then wrap the same error. After successful parsing, use the parsed ID for any necessary diagnostic.

<!-- TROUBLESHOOTING-DECISION-TREES-EOF -->
