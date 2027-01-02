Part of the [owning contract](../../contracts/review-advocate.md). Read this rule to EOF and verify `REVIEW-ADV-004-EOF` as the final marker.

<a name="review-adv-004"></a>

### REVIEW-ADV-004: Trust-boundary defenses must identify existing guarantees
- Rule: When a finding criticizes "missing" validation, a defense is valid only if it identifies where validation or a guarantee already exists.
- Rule: A trust-boundary defense must show that a caller or callee provides the guarantee that makes the flagged check redundant.
- Rule: "Internal code trusts internal code" is not a valid defense unless the relied-upon guarantee is identified.

<!-- REVIEW-ADV-004-EOF -->
