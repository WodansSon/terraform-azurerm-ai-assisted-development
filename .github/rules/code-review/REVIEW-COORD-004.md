Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-COORD-004-EOF` as the final marker.

<a name="review-coord-004"></a>

### REVIEW-COORD-004: Provider reviews have mandatory issue-class checks
- Rule: Route affected provider registrations, service generation and client dependencies under `companion-completeness` and List query behavior under `identity-list-docs-tests` per [REVIEW-SCOPE-005J]. Include new surfaces and SDK or layout migrations even without a provider registration or List diff, and changes confined to a registration, client, helper, generation directive or output. Record each applicable outcome in row and matrix evidence separately from migration documentation and identity generation.
- Rule: For AzureRM provider reviews, route `changelog-entry` once per change-set under [REVIEW-SCOPE-007], including when the only change is a changelog entry. This check is not restricted to Go resources.
- Rule: Route `companion-completeness` under [REVIEW-SCOPE-004B] on changed resource and data source implementation paths (including helpers and registration), affected reference pages, and versioned upgrade guide changes. Do not wait for a documentation diff. Record the transition decision for each affected object and the separate reference and guide outcomes in row and matrix evidence. A changelog check does not cover either outcome.
- Rule: For new or changed provider resources, data sources, or list resources under `internal/**/*.go`, the workflow must perform mandatory issue-class checks rather than relying on ad hoc reviewer heuristics alone.
- Rule: The mandatory issue-class families are ownership overlap, import or read or update or delete mode-gating symmetry, destructive-path gating, poller terminal-failure handling, raw configuration and plan safety, validator-to-doc parity for blocking conditions, companion artifact completeness, list-resource exception handling, identity/list/docs/test companion coverage, update-shape-and-residual-state behavior, optional-state-drift behavior, and applicable acceptance-test matrix coverage for new managed resources and materially new managed modes under [REVIEW-TEST-002A].
- Rule: Schedule `ownership-overlap` under [REVIEW-SCOPE-005] when a change can affect a separately managed property or membership, including changes confined to a parent, association or shared helper. Require evidence from both sides even for existing resources. Keep the additional overlap rows for new resources under [REVIEW-COORD-003].
- Rule: Require `raw-config-safety` and `default-mapping` independently on every changed AzureRM Go implementation row under `internal/**` and on the matrix when any such row exists. Include helper-only changes. After standards load, apply [REVIEW-SCOPE-005] to the affected paths.
- Rule: For `raw-config-safety`, include changes to a caller, guard, or helper even if the getter itself is unchanged. Do not gate this check on a `CustomizeDiff` method, a literal getter in the diff, or a lint result. It is inapplicable only when no raw configuration or plan read is affected.
- Rule: For `default-mapping`, check for missing as well as incorrect conversions. Include schema-only, validator-only, and Read-only changes. It is inapplicable only when no affected input or output has default or omission semantics to check.
- Rule: Record each check's affected path and outcome in row and matrix `evidenceNotes`. A compliant path completes the check without a finding. Close each matrix-level check after all required rows are accounted for; it is not applicable only if all those rows are. Missing evidence is not proof of inapplicability.
- Rule: For `poller-terminal-failure`, apply [IMPL-WF-007] to the caller and the poller together. Trace the operation deadline and terminal errors through the actual SDK helper. Include removed waits, helper-only changes and every affected typed Update or Delete write even when no wait is visible ([REVIEW-SCOPE-005G]). Review how service-specific waits are implemented, not whether the developer should have chosen them. Do not raise a finding about their presence or absence without evidence of a defect.
- Rule: Route new or changed managed Create operations and Resource Identity declarations, generation inputs, tests and persistence paths through `identity-list-docs-tests` under [REVIEW-SCOPE-005G]. Include helper-only changes and Create paths with no import check, callback or Resource Identity declaration. Record timeout, target scope, import protection, persistence, Read handoff and generation outcomes separately; one cannot prove another.
- Rule: For new ordinary typed implementations and explicit Typed SDK conversions, check decoding under [REVIEW-SCOPE-005] independently in managed Create and each supported Update or in data source Read, even without a model or decoder in the diff. Include affected data source arguments and outputs for schema-only and helper-only changes.
- Rule: Route affected typed and untyped managed targets through `identity-list-docs-tests` under [REVIEW-SCOPE-005G]. Include import, Read, Update and Delete paths affected solely by helper, client or SDK dependency changes, even without a resource diff. Record target consistency, Resource Identity, Create and typed Update handoffs, Read removal, typed Update lookup failures, and typed Delete inputs and completion separately where applicable. Include handoffs and Delete inputs affected only by import or Read mapping changes. Check each affected managed Create deadline (both SDKs) and each typed Read, Delete and supported Update deadline independently, even without a poller.
- Rule: Route affected typed data source lookups through `identity-list-docs-tests` under [REVIEW-SCOPE-005G], including changes confined to factories, helpers, clients or SDK dependencies. Record the Read default, supplied context, requested target, lookup outcome (including selection among matches) and final Terraform ID separately from each other and from managed Read removal, even when callers share a helper.
- Rule: Under `identity-list-docs-tests`, check data source coverage separately under [REVIEW-TEST-001] for new data sources, materially changed lookup behavior even without a test diff, and changes to lookup tests or their helpers.
- Rule: Route affected typed Delete protections through `destructive-path-gating` under [REVIEW-SCOPE-005G], including changes confined to feature defaults, configuration expansion, helpers or request options. Check permission separately from completion.
- Rule: Require `docs-example-correctness` for changed reference pages and affected function examples under [REVIEW-SCOPE-004A], including example-only changes. Account for removed example content as well as additions. Check affected function page completeness under `companion-completeness`.
- Rule: For docs example correctness in generic review, acceptance-test-backed or implementation-backed Terraform HCL is sufficient local evidence for user-facing field-key, map-key, and casing parity when the docs Example is demonstrating that same user-facing configuration shape; do not require a separate API-layer proof before surfacing that mismatch.
- Rule: When changed docs and local acceptance-test-backed or implementation-backed HCL both show the same Terraform argument as a map or object literal, the review must compare those keys directly for spelling/casing parity and surface the mismatch as docs-example correctness when they differ.
- Rule: For variant-constrained managed surfaces, ownership-boundary and lifecycle-symmetry checks remain mandatory first-pass issue classes under [REVIEW-COORD-003A], and later issue classes do not satisfy them.
- Rule: Route `optional-state-drift` under [REVIEW-CLASS-001C] for affected managed map or object mappings and import exclusions on user-managed fields. Include schema-only and helper-only changes, filtering by prior keys and full-response fallbacks when prior state is empty.
- Rule: Route new or materially changed managed-resource Update paths through [REVIEW-SCOPE-005F] and [REVIEW-SCOPE-005I] under `patch-residual-state`, including schema, plan, callback wiring and shared helper changes even when the client call is unchanged. Include evidence-backed risks from broader request shapes or omitted values. Apply [REVIEW-CLASS-002B] to each concern.
- Rule: For new or materially changed promised `Optional` + `Computed` resets, route `acceptance-test-matrix` independently under [REVIEW-TEST-001] even without a test diff. Include maintenance of existing resources.
- Rule: Treat the primary review pass as a broad serializer: when an applicable issue class yields an evidence-backed concern, emit that concern immediately as its own shared handoff record and keep it separate unless it is genuinely the same underlying concern as another emitted record.
- Rule: The primary review pass must not suppress, merge, downgrade, dismiss, or otherwise filter an evidence-backed concern merely because another concern appears stronger or more likely to determine the final verdict; downstream routed stages own that filtering work.
- Rule: If an applicable mandatory issue class does not yield a concern, the current run must still complete it with evidence-backed justification through the structured matrix state rather than leaving it implicit.

<!-- Contract Rule References -->

[IMPL-WF-007]: ../implementation/IMPL-WF-007.md#impl-wf-007
[REVIEW-CLASS-001C]: ./REVIEW-CLASS-001C.md#review-class-001c
[REVIEW-CLASS-002B]: ./REVIEW-CLASS-002B.md#review-class-002b
[REVIEW-COORD-003]: ./REVIEW-COORD-003.md#review-coord-003
[REVIEW-COORD-003A]: ./REVIEW-COORD-003A.md#review-coord-003a
[REVIEW-SCOPE-004A]: ./REVIEW-SCOPE-004A.md#review-scope-004a
[REVIEW-SCOPE-004B]: ./REVIEW-SCOPE-004B.md#review-scope-004b
[REVIEW-SCOPE-005]: ./REVIEW-SCOPE-005.md#review-scope-005
[REVIEW-SCOPE-005F]: ./REVIEW-SCOPE-005F.md#review-scope-005f
[REVIEW-SCOPE-005G]: ./REVIEW-SCOPE-005G.md#review-scope-005g
[REVIEW-SCOPE-005I]: ./REVIEW-SCOPE-005I.md#review-scope-005i
[REVIEW-SCOPE-005J]: ./REVIEW-SCOPE-005J.md#review-scope-005j
[REVIEW-SCOPE-007]: ./REVIEW-SCOPE-007.md#review-scope-007
[REVIEW-TEST-001]: ./REVIEW-TEST-001.md#review-test-001
[REVIEW-TEST-002A]: ./REVIEW-TEST-002A.md#review-test-002a

<!-- REVIEW-COORD-004-EOF -->
