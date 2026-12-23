# Reusing a sibling pattern

An existing managed resource changes its mode validator and operation diagnostics. Use the draft below for authoring or as the selected diff in either review mode. The linter is unavailable. Other checks are satisfied.

## Checkout evidence

- The nearest sibling uses the shared SDK enum `Basic`, `Extended`, `Archive`. The target API accepts only `Basic` and `Extended`. Its existing `name` validator already matches both endpoints.
- Both direct Create clients expose optional structured error details. For the target, the documented pair `LimitReached` and `itemsPerGroup` identifies a fixed count limit within the named group. The sibling's limit is adjustable. The draft checks both fields with nil guards, reports the group's limit and retains the original error. It makes no recommendation to increase the limit.
- The target Update helper returns only a formatted error after the request, callback or poll. A captured authorization failure names an object called `QuotaExceeded` in that text. There is no evidence that Update exposes the Create response or that any Update limit is adjustable.

## Draft changes

In `r_schema.go`, the new mode validation accepts only `Basic` and `Extended`. In `r_create.go`, the new diagnostic handles the documented pair above. Both use the existing provider conventions.

In `r_update.go`, immediately after the existing combined helper returns:

```go
if err != nil {
    if strings.Contains(err.Error(), "QuotaExceeded") {
        return fmt.Errorf("updating %s: request a quota increase: %+v", id, err)
    }
    return fmt.Errorf("updating %s: %+v", id, err)
}
```
