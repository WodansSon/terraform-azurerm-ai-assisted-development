---
applyTo: "internal/**/*.go"
description: Error handling patterns and standards for the Terraform AzureRM provider including message formatting, error types, and debugging guidelines.
---

# Error Handling Patterns


This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md).

When selected, read this guide to EOF and verify `ERROR-PATTERNS-EOF` as the final marker. Stop if either check fails.

Use this guide for provider-standard error wording, error handling patterns, and debugging heuristics.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.


## Error Message Standards

### Field Names and Values with Backticks

Under [IMPL-ERR-001], use backticks around the argument and relevant non-sensitive values. These examples illustrate wording, not constraints to copy into a schema.

```go
// GOOD
return fmt.Errorf("`tier` must be `Standard` or `Premium`, got `%s`", tier)
return errors.New("`zones` cannot be set when `availability_set_id` is specified")

// BAD - Missing backticks around field names and values
return fmt.Errorf("tier must be Standard or Premium, got %s", tier)
return errors.New("zones cannot be set when availability_set_id is specified")
```

### Lowercase, No Punctuation, Descriptive

Start with the operation in lowercase and omit trailing punctuation. Use the typed ID when available rather than repeating the resource type in front of its description.

```go
// GOOD - Lowercase, no punctuation, descriptive error messages
return fmt.Errorf("creating {{RESOURCE_LABEL}} `%s` in location `%s`: %+v", name, location, err)
return fmt.Errorf("updating %s: %+v", id, err)

// BAD - Incorrect casing, punctuation, or vague messages
return fmt.Errorf("Creating {{RESOURCE_LABEL}} %q in Location %q: %v", name, location, err)
return fmt.Errorf("error updating resource: %s", err.Error())
```

### Verbose Error Formatting

Use `%+v` for the underlying error in a final diagnostic under `IMPL-ERR-001`. This requests verbose formatting where supported; it does not preserve a Go error chain.

**Intermediate helper.** Here `wait` returns only safe errors. The caller must recognize cancellation before formatting other failures. With `%+v` in the helper, the text would look the same but `errors.Is` would no longer match.

```go
func waitForUpdate(ctx context.Context, wait func(context.Context) error) error {
    if err := wait(ctx); err != nil {
        return fmt.Errorf("waiting for update: %w", err)
    }
    return nil
}
```

```go
if err := waitForUpdate(ctx, wait); err != nil {
    if errors.Is(err, context.Canceled) {
        return err
    }
    return fmt.Errorf("updating %s: %+v", id, err)
}
```

**Final diagnostics.** When no caller still needs the cause:

```go
// GOOD - Verbose error formatting provides full context
return fmt.Errorf("creating {{RESOURCE_LABEL}} `%s`: %+v", name, err)
return fmt.Errorf("updating {{RESOURCE_LABEL}} rules: %+v", err)
return fmt.Errorf("polling for completion of operation: %+v", err)
```

The following examples do not follow the provider convention for reporting these operation failures:

```go
// BAD - Wrapped provider errors should not use %v, %s, or %w here
return fmt.Errorf("creating {{RESOURCE_LABEL}} `%s`: %v", name, err)
return fmt.Errorf("updating {{RESOURCE_LABEL}} rules: %s", err.Error())
return fmt.Errorf("polling for completion of operation: %w", err)
```

<a name="errors-wrapping"></a>

### Static Errors vs Wrapped Errors

Choose the constructor by what the message needs, not by whether the condition involves variables. A fixed message can name several arguments and literal values without formatting.

```go
// GOOD - Static errors use errors.New
return errors.New("field `name` cannot be empty")
return errors.New("`enabled` cannot be `false` when `mode` is `active`")

// GOOD - Formatted or wrapped errors use fmt.Errorf
return fmt.Errorf("creating %s: %+v", id, err)
return fmt.Errorf("`mode` must be `%s` or `%s`, got `%s`", firstMode, secondMode, mode)

// BAD - Static error routed through fmt.Errorf without any formatting need
return fmt.Errorf("field `name` cannot be empty")
```

<a name="errors-operation"></a>

### Operation and internal errors

For `IMPL-ERR-001`, suppose a caller supplies a safe typed `id`, a request returning an SDK poller, and a context that must have a deadline. The request does not already wait. These are three different failures:

```go
if _, ok := ctx.Deadline(); !ok {
	return errors.New("internal-error: context had no deadline")
}
poller, err := update(ctx)
if err != nil {
	return fmt.Errorf("updating %s: %+v", id, err)
}
if err := poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("waiting for %s to finish updating: %+v", id, err)
}
return nil
```

Compare the [upstream examples][provider-error-examples]. The missing deadline breaks a provider guarantee. An expired deadline during the wait does not. Do not add a deadline check to every operation. If a service check follows an SDK wait, distinguish which call failed (`IMPL-WF-007`). A caller that already supplies the operation and ID needs only the missing phase from its helper.

In a [Framework List][perf-memory], the diagnostic summary can carry `internal-error` while the detail explains the missing deadline. Do not repeat the prefix in the detail or replace a required diagnostic with a bare Go return.

<a name="errors-context"></a>

### Clear Context and Actionable Information

For an out-of-range integer, report the actual bounds and the rejected value. Here `minimum` and `maximum` are the inclusive bounds already established for the argument. The example does not define an Azure limit or require a custom validator.

```go
return fmt.Errorf("`disk_size_gb` must be between `%d` and `%d`, got `%d`", minimum, maximum, diskSize)
```

For a failed request, identify the operation and pass the typed resource ID to `%s`. The ID formats its own description. Include the returned error rather than guessing that a name is taken or a size is unavailable.

```go
if err != nil {
	return fmt.Errorf("updating %s: %+v", id, err)
}
```

### Contractions Policy

Use full forms in both static and formatted messages:

```go
// GOOD
return errors.New("`name` cannot be empty")
return fmt.Errorf("`mode` does not support `%s`", mode)

// BAD - Contractions
return errors.New("`name` can't be empty")
return fmt.Errorf("`mode` doesn't support `%s`", mode)
```

---

## Error Patterns for Typed Resources

<a name="errors-typed"></a>

### Typed Resource Error Patterns

In this [typed managed Read][private-link-read], a 404 from the target GET confirms the managed object is gone. For a related lookup, apply [IMPL-WF-002G] to [what the request checks][impl-read-absence] before flattening the model.

```go
resp, err := client.Get(ctx, *id)
if err != nil {
    if response.WasNotFound(resp.HttpResponse) {
        return metadata.MarkAsGone(*id)
    }
    return fmt.Errorf("retrieving %s: %+v", *id, err)
}
```

[`MarkAsGone`][mark-as-gone] logs the removal and clears the Terraform ID. Return immediately without logging it again. Only a successful lookup of the existing target continues to state mapping and `metadata.Encode`. A [create-time import conflict][errors-import] is a separate outcome, not a Read diagnostic.

---

<a name="errors-untyped"></a>

## Error Patterns for UnTyped Resources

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

Contrast the managed Reads above with a [typed data source lookup][impl-data-source-lookup] under [IMPL-WF-002G]. For a confirmed missing required object, return `fmt.Errorf("%s was not found", id)` using its safe typed ID, not success with an empty ID. A transient absence during an [accepted operation][errors-retries] is a separate decision.

<a name="errors-parsing"></a>

### Parsing Error Context

For canonical state, verify the registered ID type and the parser exported by the pinned SDK or `commonids` (`IMPL-SCHEMA-006`). For example, this particular [shared ID parser][resource-group-id] takes a string and returns a pointer and a descriptive error. Here `d` is the Plugin SDK resource data and `id` is used by the subsequent request.

```go
id, err := commonids.ParseResourceGroupID(d.Id())
if err != nil {
	return err
}
```

For the same type in a typed callback, the state source is `metadata.ResourceData.Id()`. For an ID returned by Azure use `commonids.ParseResourceGroupIDInsensitively` instead. Neither the callback style nor a sample parser name determines which package owns another ID.

Under `IMPL-ERR-002`, wrapping that safe error with `parsing` and the same raw input repeats information. In contrast, when parsing several returned references, `fmt.Errorf("reading reference at index %d: %+v", i, err)` can identify a failing element the parser cannot name. Check the error itself for sensitive content before either return path.

---

## Debugging Patterns

### Diagnosing a removed value that returns after an update

If an update succeeds but the next plan repeats the removal, compare three changes: set the value, change only an unrelated field, then remove the value. A successful create does not exercise removal.

**Find the request.** From the provider root in PowerShell, replace `{{SERVICE_NAME}}` with the service directory name. Search for common call sites, including service-specific methods such as `UpdateTags`:

```powershell
Get-ChildItem -LiteralPath '.\internal\services\{{SERVICE_NAME}}' -Recurse -File -Filter '*.go' |
    Where-Object { $_.Name -notlike '*_test.go' } |
    Select-String -CaseSensitive -Pattern '\.(CreateOrUpdate|Update|Patch|Put)\w*\s*\('
```

Matches are leads, not proof of the verb. Even if nothing matches, follow the registered Update through helpers to the client that sends the request. Check its HTTP method, path and API version. Apply [IMPL-PATCH-002] when [choosing the update method][azure-update-method] for the specific property, including the explanation above any PATCH request.

**Compare the serialized field.** Trace change detection, expansion, parent objects, JSON tags and any custom marshaler or workaround client. With standard Go JSON encoding:

| Go field in a serialized parent | JSON result |
| --- | --- |
| Nil pointer with `omitempty` | Key absent |
| Nil pointer without `omitempty` | Key present with `null` |
| Non-nil `*bool` pointing to `false` with `omitempty` | Key present with `false` |

If the parent is omitted, no nested reset reaches the service. In the [policy example][azure-patch] under `IMPL-PATCH-001`, omitting `policy` is correct for an unrelated edit but leaves the old policy enabled on removal. That endpoint accepts `{"policy":{"enabled":false}}`. Do not substitute `false`, `"None"` or `null` for one another without evidence for the target endpoint.

**Check the result.** Compare the relevant field in the completed operation's subsequent GET with what Read writes to state and the next plan. If Azure cleared the value but state restores it, trace flattening and prior-state handling rather than changing the request. If only the request is known, report what it sends, not what Azure retained.

---

## State Management Errors

<a name="errors-import"></a>

### Import Conflict Detection

The [typed Create example][impl-typed-crud] returns `metadata.ResourceRequiresImport(...)`; the [untyped example][impl-untyped-resource] returns `tf.ImportAsExistsError(...)`. Both distinguish a failed lookup from a found object inside the overwrite guard (`IMPL-WF-002B`).

### State Validation Errors

After a successful lookup, check the response members the operation requires. If the service permits absent properties, handle that case according to its API instead of reporting a missing `properties` object.

```go
if model == nil {
	return fmt.Errorf("retrieving %s: `model` was nil", id)
}

if model.Properties == nil {
	return fmt.Errorf("retrieving %s: `properties` was nil", id)
}
```

<a name="errors-timeouts"></a>

### Timeout Error Handling

Use the operation's configured deadline. The [typed Create callback][private-link-create] receives `ctx` and passes it directly to the client:

```go
if _, err := client.Put(ctx, id, payload); err != nil {
    return fmt.Errorf("creating %s: %+v", id, err)
}
```

The [untyped Create handler][resource-group-create] uses `ctx, cancel := timeouts.ForCreate(meta, d)`, defers `cancel()`, and passes the same `ctx` to the request and its poller. Do not start a second fixed timer just to report an error.

`ctx.Done()` closes on both cancellation and deadline expiry. Neither proves why an SDK call failed: Azure may have returned a service error just as the context ended. Report the returned error rather than replacing it with a guessed timeout or elapsed duration.

---

## Common Error Scenarios

<a name="errors-throttling"></a>

### Azure API Rate Limiting

The [untyped resource group Read][resource-group-read] and [typed private link association Read][private-link-read] each call `client.Get` once. Here is how that one call can succeed after throttling:

```text
Resource Read:  client.Get(ctx, id)
HTTP attempt 1: GET -> 429 Too Many Requests, Retry-After: 2
SDK transport:  waits 2 seconds, then retries the same GET
HTTP attempt 2: GET -> 200 OK
Resource Read:  receives the successful response and reads the model
```

For these clients, the [vendored SDK transport][sdk-transport] uses a numeric `Retry-After` delay in seconds, or capped exponential backoff if the header is absent or not an integer. The resource does not sleep or start a second retry loop. If the final response is still a 429, both Reads return an error without clearing the ID. `response.WasStatusCode(resp.HttpResponse, http.StatusTooManyRequests)` can identify a final 429 for diagnostics; it does not perform the retry. See [Request Retries and Polling][errors-retries].

### Azure Resource Dependencies

Treat a dependency conflict as temporary only when the service's response and the operation's semantics identify a transition that can complete. A lock that requires user action is not such a transition. Without evidence for a retry, return the service error rather than classifying it by a substring of its message.

### Azure Service Quotas

Start with the [operation, typed ID when available and returned error][errors-context]. Under [IMPL-EVID-002], check what reaches this caller at the point of failure. A request rejection, a callback failure and a terminal polling error need not expose the same information.

**Only a formatted error is available.** Return the contextual error without guessing. HTTP 403, 409 or 429 alone does not identify a quota. An authorization failure can mention a resource named `QuotaExceeded`. Even `OperationNotAllowed` can indicate either [quota exhaustion][resource-quota] or [a service upgrade][service-upgrade]. Keep existing callbacks and [polling][errors-retries] intact; do not replay a write to obtain more details.

**Structured details are available.** Match the documented failure for this operation and API version. For example, suppose a Create returns a response value with optional [OData error details][sdk-odata-errors]. In this illustration, a specific code and target **in the same detail** identify a quota and its scope. `limitCode` and `limitTarget` are verified nonempty strings for that operation, not SDK-wide constants. `limitName` and `limitScope` are the corresponding non-sensitive labels.

```go
if err != nil {
	if resp.OData != nil && resp.OData.Error != nil && resp.OData.Error.Details != nil {
		for _, detail := range *resp.OData.Error.Details {
			if detail.Code != nil && *detail.Code == limitCode &&
				detail.Target != nil && *detail.Target == limitTarget {
				return fmt.Errorf("creating %s: quota `%s` exceeded for `%s`: %+v", id, limitName, limitScope, err)
			}
		}
	}
	return fmt.Errorf("creating %s: %+v", id, err)
}
```

The formatted error can omit the details. With missing, malformed or inconclusive evidence, keep the original diagnostic. For troubleshooting, verify the named limit and its scope before suggesting an increase, and only suggest one if that limit is adjustable. A group limit does not imply that changing regions will help, and [request throttling][errors-throttling] alone does not establish resource quota exhaustion.

<a name="errors-validation"></a>

### Validation Error Examples

Suppose an existing untyped resource requires one `configuration` block only when `enabled` is explicitly `true`. A block is allowed otherwise. These constraints are illustrative, not Azure defaults. In this `pluginsdk.Resource` fragment, the schema validates the individual inputs and `CustomizeDiff` checks their relationship.

```go
Schema: map[string]*pluginsdk.Schema{
	"configuration": {
		Type:     pluginsdk.TypeList,
		Optional: true,
		MaxItems: 1,
		Elem: &pluginsdk.Resource{
			Schema: map[string]*pluginsdk.Schema{
				"name": {
					Type:     pluginsdk.TypeString,
					Required: true,
					ValidateFunc: validation.StringMatch(regexp.MustCompile(`^[a-zA-Z0-9-]{1,64}$`),
						"must contain `1` to `64` ASCII letters, digits or hyphens"),
				},
				"priority": {
					Type:         pluginsdk.TypeInt,
					Required:     true,
					ValidateFunc: validation.IntBetween(1, 100),
				},
			},
		},
	},
	"enabled": {
		Type:     pluginsdk.TypeBool,
		Optional: true,
	},
},
CustomizeDiff: func(_ context.Context, diff *pluginsdk.ResourceDiff, _ any) error {
	raw := diff.GetRawConfig()
	if !raw.IsKnown() || raw.IsNull() {
		return nil
	}
	enabled := raw.GetAttr("enabled")
	if !enabled.IsKnown() || enabled.IsNull() || !enabled.True() {
		return nil
	}

	blocks := raw.GetAttr("configuration")
	if !blocks.IsKnown() {
		return nil
	}
	if blocks.IsNull() || blocks.LengthInt() == 0 {
		return errors.New("`configuration` is required when `enabled` is `true`")
	}
	return nil
},
```

Under [IMPL-SCHEMA-013], check only what the diagnostic needs:

- An omitted `enabled` or explicit `false` imposes no requirement here. An unknown `enabled` defers this check; it is not evidence of `false`. See the [typed and untyped callbacks][impl-diff] for a rule that rejects explicit `false` but accepts omission.
- With `enabled = true`, a null or empty list means no block. `diff.Get("configuration") == nil` misses an empty list. If the list length is unknown, defer the check. One known block satisfies the presence requirement even if its `name` is unknown.
- If a rule depends on a [nested value][azure-unknown-values], guard that value separately. Deferring one check should not skip independent checks.

The `internal/tf/validation` helpers express the example's name and priority constraints directly. Under [IMPL-SCHEMA-005], use the verified constraints for the actual field rather than copying these limits or writing a separate validator for them.

---

## Error Recovery Patterns

### Distinguish an omitted block from an expansion error

In this untyped Plugin SDK example, `optional_feature` is an optional `TypeList` with `MaxItems: 1` and a required boolean `enabled`. An empty list means no block was configured. A configured `false` is a value, not an omission. The caller passes validated, known data, so a broken shape here is an internal error. A schema validator rejecting user input would not use that prefix.

```go
func expandFeatureEnabled(input []any) (*bool, error) {
    if len(input) == 0 {
        return nil, nil
    }
    if len(input) != 1 {
        return nil, errors.New("internal-error: expected at most one `optional_feature` block")
    }

    block, ok := input[0].(map[string]any)
    if !ok {
        return nil, errors.New("internal-error: expected an object for `optional_feature`")
    }
    enabled, ok := block["enabled"].(bool)
    if !ok {
        return nil, errors.New("internal-error: expected a boolean for `optional_feature.0.enabled`")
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

<a name="errors-retries"></a>

### Request Retries and Polling

- **Retrying a request** sends it again. Check the SDK client's existing retry policy and whether that specific operation can safely be repeated. A timeout does not prove that a write failed to reach Azure. Do not wrap a whole CRUD operation in a second retry loop based on error text.
- **Polling an accepted operation** checks its status or reads the object; it does not resubmit the write. Use the operation context and the service's completion criteria. For example, a not-found response during a documented post-create replication delay may mean “not visible yet”; the same response during a normal managed resource Read has a different meaning.
- **Returning a failure** ends the CRUD handler with an error. A Plugin SDK `RetryableError` is a result for a retry callback, not a CRUD return value. For migration of an existing legacy retry or state-change loop, follow [`custom-poller-migration`](../skills/custom-poller-migration/SKILL.md) under `IMPL-WF-001A`.

**Service cancellation:** In the [SDK status mapping][sdk-poll-status], `Canceled` and `Cancelled` return `nil, pollers.PollingCancelledError{HttpResponse: resp}`. `Failed` returns `PollingFailedError`, not a bare terminal status. Neither is caller cancellation (`ctx.Err()`). Return success only on verified completion; keep polling for this operation's known pending states. Do not copy the SDK's fallback for missing or unfamiliar states into a custom poller.

## Related Implementation Guidance (On-Demand)

### **Core Implementation**
- **Implementation Guide**: [implementation-guide.instructions.md](./implementation-guide.instructions.md) - Complete error handling patterns
- **Azure Patterns**: [azure-patterns.instructions.md](./azure-patterns.instructions.md) - Azure-specific error scenarios

### **Testing & Debugging**
- **Testing Guidelines**: [testing-guidelines.instructions.md](./testing-guidelines.instructions.md) - Error testing patterns
- **Troubleshooting**: [troubleshooting-decision-trees.instructions.md](./troubleshooting-decision-trees.instructions.md) - Error diagnosis workflows

### **Quality & Validation**
- **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Validation error patterns
- **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Error message standards

---

<!-- Contract Rule References -->

[IMPL-ERR-001]: ./implementation-compliance-contract.instructions.md#impl-err-001
[IMPL-EVID-002]: ./implementation-compliance-contract.instructions.md#impl-evid-002
[IMPL-PATCH-002]: ./implementation-compliance-contract.instructions.md#impl-patch-002
[IMPL-SCHEMA-005]: ./implementation-compliance-contract.instructions.md#impl-schema-005
[IMPL-SCHEMA-013]: ./implementation-compliance-contract.instructions.md#impl-schema-013
[IMPL-WF-002G]: ./implementation-compliance-contract.instructions.md#impl-wf-002g

<!-- Internal Section Anchors -->

[errors-context]: #errors-context
[errors-import]: #errors-import
[errors-retries]: #errors-retries
[errors-throttling]: #errors-throttling

<!-- Cross-Document Section Anchors -->

[azure-patch]: ./azure-patterns.instructions.md#azure-patch
[azure-unknown-values]: ./azure-patterns.instructions.md#azure-unknown-values
[azure-update-method]: ./azure-patterns.instructions.md#azure-update-method
[impl-data-source-lookup]: ./implementation-guide.instructions.md#impl-data-source-lookup
[impl-diff]: ./implementation-guide.instructions.md#impl-diff
[impl-read-absence]: ./implementation-guide.instructions.md#impl-read-absence
[impl-typed-crud]: ./implementation-guide.instructions.md#impl-typed-crud
[impl-untyped-resource]: ./implementation-guide.instructions.md#impl-untyped-resource
[perf-memory]: ./performance-optimization.instructions.md#perf-memory

<!-- External Sources and Examples -->

[mark-as-gone]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/resource.go#L220
[private-link-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_management_private_link_association/r_create.go#L67
[private-link-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_management_private_link_association/r_read.go#L31
[provider-error-examples]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-errors.md
[resource-group-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_create.go#L28
[resource-group-id]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/commonids/resource_group.go#L30
[resource-group-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_read.go#L27
[resource-quota]: https://learn.microsoft.com/en-us/azure/azure-resource-manager/troubleshooting/error-resource-quota
[sdk-odata-errors]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/odata/errors.go
[sdk-poll-status]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/resourcemanager/poller_provisioning_state.go#L138-L155
[sdk-transport]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/client.go
[service-upgrade]: https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-machines/windows/move-resources-operation-not-allowed-system-upgrade

<!-- ERROR-PATTERNS-EOF -->
