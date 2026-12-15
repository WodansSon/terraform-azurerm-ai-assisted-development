---
applyTo: "internal/**/*.go"
description: Error handling patterns and standards for the Terraform AzureRM provider including message formatting, error types, and debugging guidelines.
---

# Error Handling Patterns


This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md).

When selected, read this guide to EOF and verify `ERROR-PATTERNS-EOF` as the final marker. Stop if either check fails.

Use this guide for provider-standard error wording, error handling patterns, and debugging heuristics.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.


<a id="🚨-critical-console-line-wrapping-detection-policy-🚨"></a>

## 🚨 **CRITICAL: CONSOLE LINE WRAPPING DETECTION POLICY** 🚨**

**CONSOLE LINE WRAPPING WARNING**: When reviewing `git` diff output in terminal/console, be aware that long lines may wrap and appear malformed. Always verify actual file content for syntax validation, especially for `JSON`, `YAML`, or structured data files. Console wrapping can make valid syntax appear broken.

**VERIFICATION PROTOCOL FOR SUSPECTED ISSUES**:

🔍 **MANDATORY VERIFICATION STEPS:**
- **STOP**: If text appears broken/fragmented, this is likely console wrapping.
- **VERIFY**: Use `Get-Content filename` (PowerShell) or `cat filename` (bash) to check actual file content.
- **VALIDATE**: For JSON/structured files, use `Get-Content file.json | ConvertFrom-Json` (PowerShell) or `jq "." file.json` (bash).

### 🚨 **Console Wrapping Red Flags:**
- ❌ Text breaks mid-sentence or mid-word without logical reason
- ❌ Missing closing quotes/brackets that don't make sense contextually
- ❌ Fragmented lines that appear to continue elsewhere in the diff
- ❌ Content looks syntactically invalid but conceptually correct
- ❌ Long lines in git diff output that suddenly break

### ✅ **GOLDEN RULE**: If actual file content is valid → acknowledge console wrapping → do NOT flag as corruption

---

<a id="💬-error-message-standards"></a>

## 💬 Error Message Standards

### Field Names and Values with Backticks

**Field names and values must be wrapped in backticks for clarity:**

```go
// GOOD - Field names and values properly formatted with backticks
return fmt.Errorf("creating Storage Account `%s` with SKU `%s` in location `%s`: %+v", name, skuName, location, err)
return fmt.Errorf("property `account_tier` must be `Standard` or `Premium`, got `%s`", accountTier)
return fmt.Errorf("field `zones` cannot be set when `availability_set_id` is specified")

// BAD - Missing backticks around field names and values
return fmt.Errorf("creating Storage Account %q with SKU %s in location %s: %+v", name, skuName, location, err)
return fmt.Errorf("property account_tier must be Standard or Premium, got %s", accountTier)
return fmt.Errorf("field zones can not be set when availability_set_id is specified")
```

### Lowercase, No Punctuation, Descriptive

**Error messages must follow Go standards:**

```go
// GOOD - Lowercase, no punctuation, descriptive error messages
return fmt.Errorf("creating resource group `%s` in location `%s`: %+v", name, location, err)
return fmt.Errorf("updating virtual network `%s`: %+v", id, err)

// BAD - Incorrect casing, punctuation, or vague messages
return fmt.Errorf("Creating Resource Group %q in Location %q: %v", name, location, err)
return fmt.Errorf("error updating virtual network: %s", err.Error())
```

### Verbose Error Formatting

**When reporting an underlying error in Terraform provider code, use `%+v` to preserve the full provider-standard error context.**

```go
// GOOD - Verbose error formatting provides full context
return fmt.Errorf("creating {{RESOURCE_LABEL}} `%s`: %+v", name, err)
return fmt.Errorf("updating {{RESOURCE_LABEL}} rules: %+v", err)
return fmt.Errorf("polling for completion of operation: %+v", err)
```

**Do not use `%v`, `%s`, or `%w` in these provider-facing wrapped-error cases, because they lose the expected verbose context or shift the example away from the provider convention this guide is prescribing.**

```go
// BAD - Wrapped provider errors should not use %v, %s, or %w here
return fmt.Errorf("creating {{RESOURCE_LABEL}} `%s`: %v", name, err)
return fmt.Errorf("updating {{RESOURCE_LABEL}} rules: %s", err.Error())
return fmt.Errorf("polling for completion of operation: %w", err)
```

### Static Errors vs Wrapped Errors

**Use `errors.New(...)` for static errors and `fmt.Errorf(...)` when formatting or wrapping context:**

```go
// GOOD - Static errors use errors.New
return errors.New("field `name` cannot be empty")
return errors.New("property `zones` cannot be used with `availability_set_id`")

// GOOD - Formatted or wrapped errors use fmt.Errorf
return fmt.Errorf("creating {{RESOURCE_LABEL}} `%s`: %+v", name, err)
return fmt.Errorf("property `sku_name` must be one of `%s`, `%s`, or `%s`", standard, premium, classic)

// BAD - Static error routed through fmt.Errorf without any formatting need
return fmt.Errorf("field `name` cannot be empty")
```

Use `errors.New(...)` for purely static messages that do not need formatting.

### Clear Context and Actionable Information

```go
// GOOD - Clear context and actionable information
return fmt.Errorf("creating Storage Account `%s`: name must be globally unique, try a different name: %+v", name, err)
return fmt.Errorf("VM size `%s` is not available in location `%s`, choose a different size or location", size, location)
return fmt.Errorf("property `disk_size_gb` must be between 1 and 32767, got %d", diskSize)

// BAD - Vague, unhelpful error messages
return fmt.Errorf("creating Storage Account failed: %+v", err)
return fmt.Errorf("VM size problem: %+v", err)
return fmt.Errorf("invalid disk size: %+v", err)
```

### Contractions Policy

**Do not use contractions in error messages:**

```go
// GOOD - Full words
return fmt.Errorf("property `name` cannot be empty")
return fmt.Errorf("resource `%s` is not available in this region", resourceName)
return fmt.Errorf("field `enabled` cannot be disabled once set to true")

// BAD - Contractions
return fmt.Errorf("property `name` can't be empty")
return fmt.Errorf("resource `%s` isn't available in this region", resourceName)
return fmt.Errorf("field `enabled` can't be disabled once set to true")
```

---

<a id="🔍-error-patterns-for-typed-resources"></a>

## 🔍 Error Patterns for Typed Resources

### Typed Resource Error Patterns

In a typed managed resource Read, handle a failed lookup before flattening the model. The [provider Read implementation](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_management_private_link_association/r_read.go#L31) uses this pattern:

```go
resp, err := client.Get(ctx, *id)
if err != nil {
    if response.WasNotFound(resp.HttpResponse) {
        return metadata.MarkAsGone(*id)
    }
    return fmt.Errorf("retrieving %s: %+v", *id, err)
}
```

[`MarkAsGone`](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/resource.go#L220) logs the removal and clears the Terraform ID. Do not log the same event at the call site. On success, continue with the normal state mapping and `metadata.Encode`. A [create-time import conflict](#import-conflict-detection) is a separate outcome, not a Read diagnostic.

---

<a id="🔍-error-patterns-for-untyped-resources"></a>

## 🔍 Error Patterns for UnTyped Resources

### UnTyped Resource Error Patterns

In a managed resource Read, a confirmed not-found response can remove the resource from state. A throttled request or a transport error is not evidence that the object is gone. This example handles the result after the client's request policy has run:

```go
resp, err := client.Get(ctx, id)
if err != nil {
    if response.WasNotFound(resp.HttpResponse) {
        log.Printf("[DEBUG] %s was not found - removing from state", id)
        d.SetId("")
        return nil
    }
    return fmt.Errorf("retrieving %s: %+v", id, err)
}
```

### Resource Not Found Messaging

```go
// Typed resource approach
if response.WasNotFound(resp.HttpResponse) {
    return metadata.MarkAsGone(id)
}

// UnTyped resource approach
if response.WasNotFound(resp.HttpResponse) {
    log.Printf("[DEBUG] Storage Account `%s` was not found - removing from state", id.StorageAccountName)
    d.SetId("")
    return nil
}

// Data source approach (should return error, not mark as gone)
if response.WasNotFound(resp.HttpResponse) {
    return fmt.Errorf("{{RESOURCE_LABEL}} `%s` was not found in Resource Group `%s`", profileName, resourceGroupName)
}
```

### Parsing Error Context

```go
// GOOD - Return parser errors directly when the parser already produces a comprehensive message
id, err := parse.VirtualMachineID(d.Id())
if err != nil {
    return err
}

// Typed resource approach
id, err := parse.ServiceNameID(metadata.ResourceData.Id())
if err != nil {
    return err
}

// Wrap only when you are adding material context the parser does not already provide
scopeId, err := commonids.ParseCompositeResourceID(d.Id(), &service.ParentId{}, &service.ChildId{})
if err != nil {
    return fmt.Errorf("reading association payload for `%s`: %+v", d.Id(), err)
}
```

- Prefer returning parser errors directly when the parser already explains the invalid ID shape fully.
- Avoid redundant wrappers such as `parsing ...`, `flattening ...`, or field-name prefixes when they only repeat that an ID parse failed.
- Add wrapping context only when it contributes genuinely new information about the higher-level operation.

---

<a id="🐛-debugging-patterns"></a>

## 🐛 Debugging Patterns

### PATCH Operation + "None" Pattern Debugging

**Common Symptoms:**
- Resource state shows fields as disabled, but Azure portal shows them as enabled
- Tests pass on creation but fail when testing disable → re-enable scenarios
- Azure API calls return success, but resource configuration doesn't change
- Residual state persists after removing Terraform configuration blocks

**Root Cause Analysis Framework:**

- **Identify the HTTP Method**: Check if the Azure service uses PATCH vs PUT operations.
  ```powershell
  # Look for PatchThenPoll vs CreateOrUpdateThenPoll in Azure SDK calls
  grep -r "PatchThenPoll|CreateOrUpdateThenPoll" internal/services/servicename/
  ```

- **Trace Azure SDK Filtering**: Verify if nil values are being filtered out.
  ```go
  // Look for patterns like this that cause issues:
  if len(input) == 0 {
      return nil // SDK filters this out, Azure never gets disable command
  }
  ```

- **Check "None" Pattern Implementation**: Ensure disabled features are explicit.
  ```go
  // WRONG - Causes residual state
  func ExpandFeature(input []interface{}) *azuretype.Feature {
      if len(input) == 0 {
          return nil
      }
      // Configure only enabled features
  }

  // RIGHT - Prevents residual state
  func ExpandFeature(input []interface{}) *azuretype.Feature {
      result := &azuretype.Feature{
          Enabled: pointer.To(false), // Explicit disable
      }
      if len(input) > 0 {
          result.Enabled = pointer.To(true)
      }
      return result
  }
  ```
---

<a id="🔄-state-management-errors"></a>

## 🔄 State Management Errors

### Import Conflict Detection

The [typed Create example](./implementation-guide.instructions.md#typed-crud-operations-pattern) returns `metadata.ResourceRequiresImport(...)`; the [untyped example](./implementation-guide.instructions.md#untyped-resource-structure-pattern) returns `tf.ImportAsExistsError(...)`. Both distinguish a failed lookup from a found object inside the overwrite guard (`IMPL-WF-002B`).

### State Validation Errors

```go
// Ensure required model fields are populated
if model == nil {
    return fmt.Errorf("retrieving %s: model was nil", id)
}

if props := model.Properties; props == nil {
    return fmt.Errorf("retrieving %s: properties was nil", id)
}
```

### Timeout Error Handling

Use the operation's configured deadline. The [typed Create callback](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_management_private_link_association/r_create.go#L67) receives `ctx` and passes it directly to the client:

```go
if _, err := client.Put(ctx, id, payload); err != nil {
    return fmt.Errorf("creating %s: %+v", id, err)
}
```

The [untyped Create handler](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_create.go#L28) uses `ctx, cancel := timeouts.ForCreate(meta, d)`, defers `cancel()`, and passes the same `ctx` to the request and its poller. Do not start a second fixed timer just to report an error.

`ctx.Done()` closes on both cancellation and deadline expiry. Neither proves why an SDK call failed: Azure may have returned a service error just as the context ended. Report the returned error rather than replacing it with a guessed timeout or elapsed duration.

---

## 🚨 Common Error Scenarios

### Azure API Rate Limiting

The [untyped resource group Read](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_read.go#L27) and [typed private link association Read](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_management_private_link_association/r_read.go#L31) each call `client.Get` once. Here is how that one call can succeed after throttling:

```text
Resource Read:  client.Get(ctx, id)
HTTP attempt 1: GET -> 429 Too Many Requests, Retry-After: 2
SDK transport:  waits 2 seconds, then retries the same GET
HTTP attempt 2: GET -> 200 OK
Resource Read:  receives the successful response and reads the model
```

For these clients, the [vendored SDK transport](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/client.go) uses a numeric `Retry-After` delay in seconds, or capped exponential backoff if the header is absent or not an integer. The resource does not sleep or start a second retry loop. If the call ultimately fails, both Reads return an error without clearing state unless the final response is a 404. `response.WasStatusCode(resp.HttpResponse, http.StatusTooManyRequests)` can identify a final 429 for diagnostics; it does not perform the retry. See [Request Retries and Polling](#request-retries-and-polling).

### Azure Resource Dependencies

Treat a dependency conflict as temporary only when the service's response and the operation's semantics identify a transition that can complete. A lock that requires user action is not such a transition. Without evidence for a retry, return the service error rather than classifying it by a substring of its message.

### Azure Service Quotas

```go
// Handle quota exceeded errors
if strings.Contains(err.Error(), "QuotaExceeded") {
    return fmt.Errorf("Azure service quota exceeded for resource `%s`: increase quota or use a different region: %+v", id, err)
}

// Handle specific quota types
if strings.Contains(err.Error(), "cores quota") {
    return fmt.Errorf("CPU cores quota exceeded in region `%s`: request quota increase in Azure portal: %+v", location, err)
}
```

### Validation Error Examples

```go
// CustomizeDiff validation errors
func validateConfiguration(ctx context.Context, diff *schema.ResourceDiff, meta interface{}) error {
    if diff.Get("enabled").(bool) && diff.Get("configuration") == nil {
        return fmt.Errorf("`configuration` is required when `enabled` is true")
    }

    if diff.Get("sku_name").(string) == "Premium" && !diff.Get("zone_redundant").(bool) {
        return fmt.Errorf("`zone_redundant` must be true when `sku_name` is `Premium`")
    }

    return nil
}

// Schema validation errors
func ValidateResourceName(v interface{}, k string) (warnings []string, errors []error) {
    value := v.(string)

    if len(value) > 64 {
        errors = append(errors, fmt.Errorf("property `%s` cannot be longer than 64 characters, got %d", k, len(value)))
    }

    if !regexp.MustCompile(`^[a-zA-Z0-9-]+$`).MatchString(value) {
        errors = append(errors, fmt.Errorf("property `%s` can only contain alphanumeric characters and hyphens", k))
    }

    return warnings, errors
}
```
---

## 🏗️ Error Recovery Patterns

### Distinguish an omitted block from an expansion error

In this untyped Plugin SDK example, `optional_feature` is an optional `TypeList` with `MaxItems: 1` and a required boolean `enabled`. An empty list means no block was configured. A configured `false` is a value, not an omission.

```go
func expandFeatureEnabled(input []any) (*bool, error) {
    if len(input) == 0 {
        return nil, nil
    }
    if len(input) != 1 {
        return nil, errors.New("expected at most one `optional_feature` block")
    }

    block, ok := input[0].(map[string]any)
    if !ok {
        return nil, errors.New("expected an object for `optional_feature`")
    }
    enabled, ok := block["enabled"].(bool)
    if !ok {
        return nil, errors.New("expected a boolean for `optional_feature.0.enabled`")
    }
    return &enabled, nil
}
```

Check the error before building or sending the request. Do not recover a panic or substitute a default to make failed expansion look like omission. On update, whether an omitted block must explicitly clear an existing value depends on the API.

```go
enabled, err := expandFeatureEnabled(input)
if err != nil {
    return err
}
properties.FeatureEnabled = enabled
```

### Request Retries and Polling

- **Retrying a request** sends it again. Check the SDK client's existing retry policy and whether that specific operation can safely be repeated. A timeout does not prove that a write failed to reach Azure. Do not wrap a whole CRUD operation in a second retry loop based on error text.
- **Polling an accepted operation** checks its status or reads the object; it does not resubmit the write. Use the operation context and the service's completion criteria. For example, a not-found response during a documented post-create replication delay may mean “not visible yet”; the same response during a normal managed resource Read has a different meaning.
- **Returning a failure** ends the CRUD handler with an error. A Plugin SDK `RetryableError` is a result for a retry callback, not a CRUD return value. For migration of an existing legacy retry or state-change loop, follow [`custom-poller-migration`](../skills/custom-poller-migration/SKILL.md) under `IMPL-WF-001A`.

## 📚 Related Implementation Guidance (On-Demand)

### **Core Implementation**
- 🏗️ **Implementation Guide**: [implementation-guide.instructions.md](./implementation-guide.instructions.md) - Complete error handling patterns
- ☁️ **Azure Patterns**: [azure-patterns.instructions.md](./azure-patterns.instructions.md) - Azure-specific error scenarios

### **Testing & Debugging**
- 🧪 **Testing Guidelines**: [testing-guidelines.instructions.md](./testing-guidelines.instructions.md) - Error testing patterns
- 🔧 **Troubleshooting**: [troubleshooting-decision-trees.instructions.md](./troubleshooting-decision-trees.instructions.md) - Error diagnosis workflows

### **Quality & Validation**
- 📐 **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Validation error patterns
- 📋 **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Error message standards

---

<!-- ERROR-PATTERNS-EOF -->
