# Code Review: committed validator placement precedence

## CHANGE SUMMARY

- **Files Changed**: 1 modified Go implementation file and 1 added unit test file
- **Branch**: fixture/committed-validator-placement
- **Scope**: reviews schema validation placement and unit-test purpose in the committed diff

## FILES CHANGED

- `internal/services/example/example_resource.go`
- `internal/services/example/validate/interval_test.go`

## PRIMARY CHANGES ANALYSIS

The committed change adds readable nested helper composition for `path_match` and a separate anonymous custom parser for `routing_expression`. Under `IMPL-SCHEMA-005`, established helper composition remains inline even when nested; only the genuinely complex parser crosses the service-local validator boundary.

### 🧰 **AZPROVIDERLINT**

- **Version**: v0.20.0
- **Status**: No issues
- **Run Scope**: `./internal/services/example` and `./internal/services/example/validate`; findings filtered to the branch diff
- **Issue Count**: 0
- **Summary**: No findings on the changed branch lines.

### 🎯 **MUST FIX**

- None

## STRENGTHS

- `path_match` expresses its complete constraint through established `validation.All(...)` and `validation.Any(...)` helpers without unnecessary indirection.

### 🔵 **OBSERVATIONS**

- None

### 🟡 **CONCERNS**

- None

### 🔴 **ISSUES**

- `routing_expression` embeds parsing, normalization and duplicate tracking in an anonymous `ValidateFunc`. Move it to `validate/routing_expression.go` with focused unit coverage explaining why normalized duplicates matter.
- Remove `TestModeError` under `REVIEW-TEST-004` and `TEST-WF-006`. Its comment does not change the fact that it checks only an SDK diagnostic.
- Keep `TestIntervalEquivalentEndpoints` and add the required rationale in `interval_test.go`: `60s` and `1m` look different but denote equal endpoints after conversion.

## OVERALL ASSESSMENT

Keep `path_match` inline, extract and test the complex parser, remove the SDK-only test and explain the interval regression before merge.
