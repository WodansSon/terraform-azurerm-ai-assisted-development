Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-005-EOF` as the final marker.

<a name="impl-schema-005"></a>

### IMPL-SCHEMA-005: Prefer inline composition; extract only genuinely complex bespoke validation
- Example: [Validator placement][schema-validation]
- Rule: Check similar fields, the generated SDK, `commonids`, `internal/tf/validation` and the service's `validate` package for a matching validator first. Use it directly, or compose existing helpers in the schema when together they express the constraint.
- Rule: Prefer inline helper composition even when it uses nested combinators. Do not create a custom wrapper function, a service-local `validate/` file, or a wrapper-only unit test merely to move an understandable composition away from the schema.
- Rule: If no helper or clear composition fits, keep a short, self-contained single-field check inline. A single parse is not automatically complex. This does not authorize inline feature switches for next-major schema changes ([IMPL-SCHEMA-019]).
- Rule: Move validation into the same service's `validate/` folder only when the constraint requires genuinely complex bespoke logic that cannot remain clear through composition of established helpers, for example substantial custom control flow, loops, or multi-stage checks.
- Rule: Name genuinely complex validator files for the validated subject where practical, for example `validate/{{VALIDATOR_SUBJECT}}.go`, and add the matching unit test file such as `validate/{{VALIDATOR_SUBJECT}}_test.go`.
- Rule: Do not leave genuinely complex bespoke validation in a long anonymous inline `ValidateFunc` closure. Conversely, do not treat nested helper composition as bespoke logic solely because it spans several lines.
- Rule: Existing legacy validator placement or legacy inline validation outside the changed scope is not, by itself, a migration issue that requires churn-only refactoring.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Validation` identifies existing validator sources. A [localized date check][date-validation] illustrates the inline form, not a reason to bypass a matching helper.
  - [Maintainer feedback][validator-review] requested replacing a custom validator and its unit test with inline `validation.All(...)` and `validation.Any(...)` composition.
  - The [merged implementation][validator-merge] applies that inline composition after maintainer approval.
  - Current workspace regression fixtures retain service-local validator files with matching unit tests for genuinely complex bespoke logic while protecting readable inline helper composition

<!-- Contract Rule References -->

[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[schema-validation]: ../../companions/implementation/schema-validation.md#schema-validation

<!-- External Sources and Examples -->

[date-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/custom_ip_prefix/r_schema.go#L52
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[validator-merge]: https://github.com/hashicorp/terraform-provider-azurerm/commit/e4dbe7e66af3ea58f7919b77c3d13b9da924ea97
[validator-review]: https://github.com/hashicorp/terraform-provider-azurerm/pull/33023#discussion_r3779746650

<!-- IMPL-SCHEMA-005-EOF -->
