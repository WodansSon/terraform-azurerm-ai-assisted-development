Part of the [owning contract](../../contracts/review-moderator.md). Read this rule to EOF and verify `REVIEW-MOD-002C-EOF` as the final marker.

<a name="review-mod-002c"></a>

### REVIEW-MOD-002C: Moderator owns visible finding semantics
- Rule: Only the moderator decides final visibility and classification under [REVIEW-CLASS-*][review-class-rules].
- Rule: Review entry-point skills may transport moderator-owned visibility, classification, and presentation data into the presentation payload, but they must not add a second policy layer for concern selection, placement, or rich finding semantics.
- Rule: The render-only presentation layer may format the supplied payload, but it must not reinterpret moderator-owned visibility or classification decisions.

<!-- Cross-Document Section Anchors -->

[review-class-rules]: ../../contracts/code-review.md#review-class-rules

<!-- REVIEW-MOD-002C-EOF -->
