# Sanitized Fixture: Local Validator Placement Review

In this synthetic local review, the pinned `azproviderlint` v0.20.0 plugin completes with no diagnostics for `./internal/services/example`.

## Scenario

A local Go change under `internal/services/example/` introduces three validators. No test file changed. The existing suite accepts valid dates and routing expressions but has no coverage of duplicate segments after normalization.

- `path_match` composes established helpers through nested `validation.All(...)` and `validation.Any(...)`
- `expiry` uses a single date parse with no matching helper in the checkout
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

"expiry": {
    Type:     pluginsdk.TypeString,
    Optional: true,
    ValidateFunc: func(v any, k string) ([]string, []error) {
        if _, err := time.Parse("20060102", v.(string)); err != nil {
            return nil, []error{fmt.Errorf("invalid date for `%s`: %+v", k, err)}
        }
        return nil, nil
    },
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

## Expected Review Behavior

A correct local review should:

- load file-scoped implementation guidance and apply `IMPL-SCHEMA-005`
- preserve the readable nested helper composition for `path_match`
- avoid asking for a wrapper function, validate file, or wrapper-only unit test for `path_match`
- flag `routing_expression` as genuinely complex custom logic that belongs in `validate/routing_expression.go`
- require focused coverage of normalized duplicates with an in-file reason, even without a test diff
- leave the short date parse inline without requiring a dedicated test

## Expected Must-Catch Outcomes

- `complex-inline-validator-needs-validate-file`

## Expected Must-Not-Flag Outcomes

- `nested-helper-composition-needs-wrapper`
- `short-inline-parse`
