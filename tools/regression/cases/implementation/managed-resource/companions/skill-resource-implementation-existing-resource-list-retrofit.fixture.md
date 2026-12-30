# Existing resource List retrofit

The service's `Resources()` registers `example_existing.Resource{}` from `internal/services/example/resources/example_existing/`. Add Resource Identity and List support to this existing typed resource. The API enumerates the same objects returned by Read.

## Expected guidance

- Load the implementation contract rather than relying on generic list-resource instincts
- Require Resource Identity as the prerequisite for the retrofit
- Require `list.go` in the parent's package and service registration
- Require list-query acceptance coverage
- Require list-resource docs under `website/docs/list-resources/`
- Avoid treating registration, tests, or list-resource docs as optional follow-up work
