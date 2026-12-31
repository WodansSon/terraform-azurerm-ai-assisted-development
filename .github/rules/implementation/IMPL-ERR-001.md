Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-ERR-001-EOF` as the final marker.

<a name="impl-err-001"></a>

### IMPL-ERR-001: Use provider-standard error wording
- Rule: Prefer `err` for error variables. Start operation messages with a lowercase description, not `error` or `failed`. Use full forms and omit trailing punctuation. Prefer the parsed ID to the raw ID when identifying the object.
- Rule: Distinguish each [failure phase][errors-operation], including in nested helpers. Add only context missing from the caller and underlying error. Preserve the actual failure, not a diagnosis inferred from status, timing or message fragments ([IMPL-EVID-003]). Apply [IMPL-ERR-002] to ID parsing.
- Rule: Prefix a failed internal provider expectation outside the user's control with `internal-error:`. For a diagnostic with separate summary and detail, use `internal-error` as the summary. Do not label invalid input, a service rejection or an expired deadline internal merely because the provider reports it.
- Rule: Wrap field names (including `model` and `properties`) and important non-sensitive values in backticks. This includes a numeric value reported for an invalid argument.
- Rule: Use `%+v` for the underlying failure in a formatted provider diagnostic. This formats text; preserve error identity where an intermediate caller relies on it. Keep secrets out of messages, wrapped errors, and structured log fields regardless of schema flags. If an error contains a secret, report the operation and safe failure details without reproducing the value. See [sensitive diagnostics][security-sensitive-data].
- Rule: Use `errors.New(...)` for static errors that do not wrap an underlying error and do not require formatting.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-errors.md`][reference-errors] shows `err`, typed IDs, separate request and wait messages, `internal-error`, `%+v` and `errors.New(...)`. [`guide-list-resource.md`][guide-list-resource] uses a separate summary and detail for a missing deadline. Compare the [diagnostic helper][diagnostic-helper].
  - HashiCorp's [log filtering guidance][log-filtering] treats messages and structured fields separately. Schema sensitivity is not a log filter.
  - [`guide-new-resource.md`][guide-new-resource] explicitly names arguments, `model` and `properties`. The [provider's numeric diagnostic][numeric-diagnostic] illustrates the value convention, not a general size limit.

<!-- Contract Rule References -->

[IMPL-ERR-002]: ./IMPL-ERR-002.md#impl-err-002
[IMPL-EVID-003]: ./IMPL-EVID-003.md#impl-evid-003

<!-- Cross-Document Section Anchors -->

[errors-operation]: ../../companions/implementation/error-patterns.md#errors-operation
[security-sensitive-data]: ../../companions/implementation/security-compliance.md#security-sensitive-data

<!-- External Sources and Examples -->

[diagnostic-helper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/framework_resource.go#L171
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[log-filtering]: https://developer.hashicorp.com/terraform/plugin/log/filtering
[numeric-diagnostic]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/postgres/resources/postgresql_flexible_server/resource.go#L271
[reference-errors]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-errors.md

<!-- IMPL-ERR-001-EOF -->
