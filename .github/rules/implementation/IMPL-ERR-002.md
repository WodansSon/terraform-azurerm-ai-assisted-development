Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-ERR-002-EOF` as the final marker.

<a name="impl-err-002"></a>

### IMPL-ERR-002: Do not wrap comprehensive ID parser errors with redundant context
- Rule: Verify the [actual parser][errors-parsing] under [IMPL-SCHEMA-006]. When a resource ID parser or validator already returns a comprehensive, safe user-facing error, prefer returning it directly instead of wrapping it with extra `parsing`, `flattening`, or field-name context. Preserve any required diagnostic transport and apply [IMPL-ERR-001] if the error echoes sensitive input.
- Rule: Add wrapping context only when it contributes materially new information that the parser error does not already provide.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [`reference-errors.md`][reference-errors] explicitly illustrates returning an existing ID parser error directly. [`guide-resource-ids.md`][guide-resource-ids] shows how to locate the parser. Extending the same reasoning to equivalent validator messages is a maintainer convention.
  - Maintainer review guidance in `hashicorp/terraform-provider-azurerm` PR `#31957` comment `discussion_r3137015087`: `since the id parser gives us a comprehensive error message, we don't need any other message with this`
  - The suggested maintainer change there replaces a redundant wrapped parser error with `return results, err`

<!-- Contract Rule References -->

[IMPL-ERR-001]: ./IMPL-ERR-001.md#impl-err-001
[IMPL-SCHEMA-006]: ./IMPL-SCHEMA-006.md#impl-schema-006

<!-- Cross-Document Section Anchors -->

[errors-parsing]: ../../companions/implementation/error-patterns.md#errors-parsing

<!-- External Sources and Examples -->

[guide-resource-ids]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-ids.md
[reference-errors]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-errors.md

<!-- IMPL-ERR-002-EOF -->
