Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-COORD-005A-EOF` as the final marker.

<a name="review-coord-005a"></a>

### REVIEW-COORD-005A: Family grouping prefers explicit code anchors over filename intuition
- Rule: When the workflow groups files into a resource family, it should prefer explicit code anchors over filename intuition alone.
- Rule: Trace the service registration to the declaring package and receiver, then locate its methods across the package. An added operation file for an existing registered Terraform type is not by itself a brand-new resource; identical receiver names in different packages do not establish shared ownership.
- Rule: Relevant anchors include shared ID parsers, shared validation helpers, shared registration entries, shared route or association references, shared ownership or mode helpers, shared ARM ID types, and shared SDK client methods or resource paths that manage the same remote object.
- Rule: For a variant-constrained managed surface, an unchanged sibling resource, data source, or list resource is an overlap surface when it shares the same ARM ID type or the same SDK `Get`/`Create`/`Update`/`Delete` remote-object method family, even if the sibling surface is more generic than the changed resource.
- Rule: When those shared-ID or shared-method anchors exist, the overlap surface must be materialized as its own explicit file-path row in the matrix rather than left implicit in prose.
- Rule: If family boundaries remain ambiguous after checking those anchors, prefer broader inclusion in the coverage matrix over omission.

<!-- REVIEW-COORD-005A-EOF -->
