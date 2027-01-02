Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005E-EOF` as the final marker.

<a name="review-scope-005e"></a>

### REVIEW-SCOPE-005E: New cross-resource ID fields must follow provider naming rules
- Rule: For each new public cross-resource ID field, verify the referenced Terraform resource from the ID validation and use. Apply [IMPL-SCHEMA-014] to the complete target name. Report one Issue for a proven mismatch, including a dropped qualifier, unless an evidence-backed exception applies. Do not infer a violation from the registered spelling alone.

<!-- Contract Rule References -->

[IMPL-SCHEMA-014]: ../implementation/IMPL-SCHEMA-014.md#impl-schema-014

<!-- REVIEW-SCOPE-005E-EOF -->
