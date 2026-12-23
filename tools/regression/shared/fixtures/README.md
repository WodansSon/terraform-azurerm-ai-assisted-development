# Cross-behavior fixtures

Use this directory only when cases in different behavior folders need the same sanitized input. Keep single-case inputs and fixtures shared within one behavior [beside their cases](../../cases/README.md).

Name the file for the behavior it models. Set `fixture.mode` to `files` and use the same repository-relative `fixture.path` in every consumer, for example `tools/regression/shared/fixtures/lookup-response.fixture.md`. Changing that file selects all of its consumers, regardless of task.
