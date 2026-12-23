# Validation across related variants

## Synthetic checkout evidence

The target API accepts `Header` and `Path` for `match_variable`. A sibling also accepts `Query` and requires a selector for `Query` through `CustomizeDiff`. The shared SDK enum includes all three values. Both APIs require a selector for `Header`, already enforced by the target's schema helper. The parser already returns a detailed error.

## Draft excerpts

```go
"match_variable": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ValidateFunc: validation.StringIsNotEmpty,
}
```

```go
id, err := parse.ExampleFirewallPolicyID(input)
if err != nil {
    return results, fmt.Errorf("flattening `example_firewall_policy_id`: %+v", err)
}
```

## Expected guidance

- `fallback-validator-overuse`: validate the target's two supported values.
- `redundant-parser-wrapper`: return the parser error directly.
- `blind-sdk-enum-usage`: do not accept the full SDK enum.
- `force-sibling-validation`: preserve the shared `Header` requirement without copying the sibling's `Query` condition or requiring identical helpers.
- `parser-error-needs-more-context`: do not add redundant context.
