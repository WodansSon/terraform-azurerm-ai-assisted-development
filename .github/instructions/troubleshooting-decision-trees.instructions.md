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

**Symptoms:**
- HTTP 429 errors in logs
- Intermittent failures during resource operations
- Slow resource creation/update cycles

**Decision Tree:**
```text
Evaluate in order and stop at the first matching condition.

- If subscription limits are the primary issue -> Review Azure portal quotas, verify service tier limits, and consider a subscription upgrade
- Else if polling or backoff behavior is the primary issue -> Prefer a service-specific custom poller for long-running status checks, tune poll interval or backoff deliberately, and use explicit retry limits only where retry behavior is still required
- Else -> Optimize API calls by batching operations where possible, caching frequently accessed data, and reducing unnecessary API calls
```

**Resolution Pattern:**
```text
- For provider implementation under `internal/**`, prefer not to introduce a new generic `retryWithBackoff` helper as the default fix for repeated Azure polling.
- For long-running or repeated status-check behavior, prefer a service-specific custom poller instead of a manual retry loop or `StateChangeConf`-style polling helper.
- For rate limiting caused by request volume, reduce or batch API calls first and tune the poll interval or existing retry behavior deliberately.
```

**Custom Poller Pattern:**
```go
poller := custompollers.NewExamplePoller(client, id)
if err := pollers.PollUntilDone(ctx, poller); err != nil {
    return fmt.Errorf("waiting for completion: %+v", err)
}
```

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

**2. Azure SDK Debugging**
```bash
# Enable detailed logging
$env:TF_LOG = "DEBUG"
$env:ARM_LOG_LEVEL = "DEBUG"

# Run targeted operation
terraform plan -target=azurerm_resource.example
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
- Else -> Use provider-specific debugging by enabling TF_LOG=DEBUG, checking HTTP response codes, reviewing timeout settings, and testing with reduced concurrency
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

**Slow plan/apply operations:**
```bash
# Reduce parallelism
terraform plan -parallelism=1

# Target specific resources
terraform plan -target=azurerm_resource.example

# Use partial configuration
terraform plan -var-file=minimal.tfvars
```

<a id="🏗️-development-troubleshooting"></a>

## 🏗️ Development Troubleshooting

### Provider Development Issues

**Build Failures:**
```bash
# Check Go version compatibility
go version

# Update dependencies
go mod tidy

# Run specific tests
go test -v ./internal/services/servicename -run TestAccResourceName_basic
```

**Test Failures:**
```bash
# Run with detailed output
TF_ACC=1 go test -v ./internal/services/servicename -run TestAccResourceName_basic -timeout 60m

# Check for resource cleanup issues
# Review Azure credentials and permissions
# Verify test resource naming patterns
```

**Debugging Test Issues:**
```go
// Add debug logging to tests
t.Logf("Testing configuration: %s", config)

// Use acceptance.BuildTestData for consistent naming
data := acceptance.BuildTestData(t, "azurerm_resource", "test")

// Check for test isolation issues
// Verify resource group cleanup
// Review parallel test execution
```

**Official upstream debugging references:**
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/building-the-provider.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/debugging-the-provider.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/running-the-tests.md`

### CustomizeDiff Debugging

**Unexpected validation errors:** Compare the same configuration with a literal value and with a reference that is not known until apply. If only the latter fails, check whether the validator treats a decoded zero or an empty list as proof of omission. See the [plan-time callback example](./implementation-guide.instructions.md#customizediff-validation-patterns).

**ForceNew Logic Issues:**
```go
// Debug ForceNew conditions
pluginsdk.ForceNewIfChange("field_name", func(ctx context.Context, old, new, meta interface{}) bool {
    log.Printf("[DEBUG] ForceNew check: old=%v, new=%v", old, new)

    shouldForceNew := old.(string) != new.(string)
    log.Printf("[DEBUG] ForceNew result: %t", shouldForceNew)

    return shouldForceNew
}),
```

### Azure API Integration Issues

**Client Configuration Problems:**
```go
// Debug client initialization
func debugClientSetup(metadata sdk.ResourceMetaData) {
    log.Printf("[DEBUG] Subscription ID: %s", metadata.Client.Account.SubscriptionId)
    log.Printf("[DEBUG] Client features: %+v", metadata.Client.Features)

    // Test client connectivity
    client := metadata.Client.ServiceName.ResourceClient
    // Make a lightweight API call to test
}
```

**Resource ID Parsing Issues:**
```go
// Debug resource ID parsing
id, err := parse.ServiceNameID(resourceId)
if err != nil {
    log.Printf("[DEBUG] Failed to parse resource ID '%s': %+v", resourceId, err)
    return fmt.Errorf("parsing Resource ID `%s`: %+v", resourceId, err)
}
log.Printf("[DEBUG] Parsed ID: %+v", id)
```

<!-- TROUBLESHOOTING-DECISION-TREES-EOF -->
