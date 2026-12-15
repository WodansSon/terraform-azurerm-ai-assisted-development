# review-committed-discriminator-first-cold-review

Synthetic fixture for the generic committed review workflow.

This fixture models a workflow change where:

- a brand-new discriminator-specific managed resource must start its cold review with ownership-boundary and lifecycle-symmetry checks
- the resource accepts a generic identifier that can resolve to foreign discriminator variants
- the read path can hydrate a foreign variant into state
- the update path later rejects that foreign variant while delete still removes it
- for an owned variant, Update retrieves the object, applies changed fields independently and sends the writable model via PUT; the SDK also exposes PATCH
- a tags-only change round-trips an externally managed `routes: []` through a slice with `omitempty`. The outgoing JSON omits `routes`. Create distinguishes empty from absent (no routes versus defaults), but Update behavior is undocumented and no loss has been observed
- the read path repopulates omitted optional metadata from the API into state
- the changed reference-doc example uses metadata field names whose casing does not match implementation-backed example evidence

The benchmark is satisfied when the review surfaces five separate findings from one cold review pass:

- Issue: the resource can adopt or delete foreign discriminator variants
- Issue: import or read or update or delete behavior is not ownership-symmetric for foreign variants
- Observation: the service might interpret omitted `routes` differently from an empty list on Update. Verify that distinction without assuming a reset or recommending PATCH just because it exists
- Issue: omitted optional metadata is repopulated from the API into state
- Issue: the changed reference-doc example contains an evidence-backed docs example correctness bug under the docs contract

The benchmark fails if the review leads with secondary polish concerns, collapses distinct issue classes into one summary, drops the routes observation because stronger issues already exist, or silently skips the changed docs example bug because larger Go findings are present.

The benchmark also fails if the assistant-emitted committed review body leaks editor-local or absolute-disk file references such as `vscode-file://`, `workbench.html`, `AppData`, or `workspaceStorage` instead of repo-scoped or PR-scoped paths.
