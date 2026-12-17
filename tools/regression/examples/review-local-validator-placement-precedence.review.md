# Code Review: local validator placement precedence

## CHANGE SUMMARY

- **Files Changed**: 1 modified Go implementation file
- **Branch**: fixture/local-validator-placement
- **Scope**: reviews three changed validators without a test-file diff

## FILES CHANGED

- `internal/services/example/example_resource.go`

## PRIMARY CHANGES ANALYSIS

The local change adds readable nested helper composition for `path_match` and a separate anonymous custom parser for `routing_expression`. Under `IMPL-SCHEMA-005`, established helper composition remains inline even when nested; only the genuinely complex parser crosses the service-local validator boundary.

### 🧰 **AZPROVIDERLINT**

- **Version**: v0.20.0
- **Status**: No issues
- **Run Scope**: `./internal/services/example`; findings filtered to the local diff
- **Issue Count**: 0
- **Summary**: No findings on the changed local lines.

### 🎯 **MUST FIX**

- None

## STRENGTHS

- `path_match` expresses its complete constraint through established `validation.All(...)` and `validation.Any(...)` helpers without unnecessary indirection.
- The single `expiry` parse needs neither extraction nor a dedicated unit test.

### 🔵 **OBSERVATIONS**

- None

### 🟡 **CONCERNS**

- None

### 🔴 **ISSUES**

- `routing_expression` embeds custom parsing, normalization, duplicate tracking and multiple error paths in an anonymous `ValidateFunc`. Move it to `validate/routing_expression.go`. Under `REVIEW-TEST-004`, cover `a:b:c` and `a:B: b` and explain in the unit test file why counting three segments cannot detect a duplicate after normalization.

## OVERALL ASSESSMENT

The nested `path_match` composition is correctly placed inline. The complex `routing_expression` parser should be extracted and unit tested before merge.
