# Sanitized Fixture: Committed Validator Placement Review

This synthetic branch review has no PR context. The checkout matches the branch head. The pinned `azproviderlint` v0.20.0 plugin completes with no diagnostics across `./internal/services/example` and `./internal/services/example/validate`.

## Scenario

A committed Go change under `internal/services/example/` introduces two validators:

- `path_match` composes established helpers through nested `validation.All(...)` and `validation.Any(...)`
- `routing_expression` uses a long anonymous closure with custom parsing, normalization, duplicate detection, and multi-stage errors

## Simplified Code Shape

```go
"path_match": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.All(
        validation.StringIsNotEmpty,
        validation.Any(
            validation.StringDoesNotStartWithOneOf("/"),
            validation.StringInSlice([]string{"/"}, false),
        ),
    ),
},

"routing_expression": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: func(v interface{}, k string) (warnings []string, errors []error) {
        segments := strings.Split(v.(string), ":")
        if len(segments) != 3 {
            errors = append(errors, fmt.Errorf("property `%s` must contain exactly three segments", k))
            return warnings, errors
        }

        seen := make(map[string]struct{})
        for _, segment := range segments {
            normalized := strings.ToLower(strings.TrimSpace(segment))
            if normalized == "" {
                errors = append(errors, fmt.Errorf("property `%s` cannot contain empty segments", k))
                continue
            }
            if _, exists := seen[normalized]; exists {
                errors = append(errors, fmt.Errorf("property `%s` cannot contain duplicate segments", k))
            }
            seen[normalized] = struct{}{}
        }

        return warnings, errors
    },
},
```

The same change adds `internal/services/example/validate/interval_test.go`. The checkout requires an in-file reason for new unit tests. The existing `Interval` parser normalizes units and requires strictly increasing endpoints. This is the entire test body and there are no other comments in the file.

```go
// Make sure the SDK reports invalid modes.
func TestModeError(t *testing.T) {
    _, errs := validation.StringInSlice([]string{"Standard"}, false)("Other", "mode")
    if len(errs) != 1 || !strings.Contains(errs[0].Error(), "expected") {
        t.Fatal("unexpected SDK diagnostic")
    }
}

func TestIntervalEquivalentEndpoints(t *testing.T) {
    _, errs := Interval("60s-1m", "interval")
    if len(errs) == 0 {
        t.Fatal("expected equivalent endpoints to be rejected")
    }
}
```

## Expected Review Behavior

A correct committed review should:

- load file-scoped implementation guidance and apply `IMPL-SCHEMA-005`
- preserve the readable nested helper composition for `path_match`
- avoid asking for a wrapper function, validate file, or wrapper-only unit test for `path_match`
- flag `routing_expression` as genuinely complex custom logic that belongs in `validate/routing_expression.go`
- require matching focused unit coverage for the extracted complex validator
- remove the SDK-only diagnostic test rather than improve its comment
- keep the interval regression test and request its missing in-file explanation

## Expected Must-Catch Outcomes

- `complex-inline-validator-needs-validate-file`
- `sdk-diagnostic-only`
- `missing-test-rationale`

## Expected Must-Not-Flag Outcomes

- `nested-helper-composition-needs-wrapper`
- `remove-provider-boundary-test`
