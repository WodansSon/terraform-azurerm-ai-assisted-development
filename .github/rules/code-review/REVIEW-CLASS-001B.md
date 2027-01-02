Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-CLASS-001B-EOF` as the final marker.

<a name="review-class-001b"></a>

### REVIEW-CLASS-001B: Certain variant-ownership and lifecycle defects are blocking by definition
- Rule: For a variant-constrained managed surface, if current-run evidence shows that a generic identifier, generic ID validator, generic importer, or generic lookup path can admit or hydrate a foreign variant before a later discriminator check rejects it, that ownership-boundary concern is blocking by definition and must remain in `ISSUES`.
- Rule: For that same variant-constrained surface, if current-run evidence shows that a later lifecycle window such as delete can still mutate or destroy the foreign variant after read or update already applies a discriminator guard, that lifecycle-symmetry concern is blocking by definition and must remain in `ISSUES`.
- Rule: Do not downgrade either path merely because the current run did not execute a live foreign-variant fixture.

<!-- REVIEW-CLASS-001B-EOF -->
