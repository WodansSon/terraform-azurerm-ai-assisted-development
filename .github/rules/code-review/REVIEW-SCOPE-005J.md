Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005J-EOF` as the final marker.

<a name="review-scope-005j"></a>

### REVIEW-SCOPE-005J: Verify provider exposure, operation clients and List results
- Rule: Apply [IMPL-WF-001D] to new surfaces and changed [provider registrations][impl-registration], including removals and generated inputs. Compare effective names and kinds in each affected mode. Follow factories through the actual provider, including [IMPL-WF-004], [IMPL-WF-004A] and [IMPL-WF-005]. Report a proven missing, misdirected or duplicate registration as an Issue on the responsible change. Do not demand every service collection or an optional label.
- Rule: For SDK and layout migrations, compare the original and reviewed registrations under [IMPL-WF-001D]. Report a proven unintended change to public availability, operations, import or identity as an Issue. Apply [IMPL-WF-002E] to existing List bindings even when the List file did not change. A List still using the superseded parent is an Issue. Do not impose new-resource requirements merely because an implementation moved.
- Rule: If the change converts the last untyped resource or data source and leaves the service in `SupportedUntypedServices()` with both effective maps empty in every supported mode, report a blocking Issue on the conversion and require removal of that provider entry. If an untyped type was accidentally dropped, report the missing registration instead and require its restoration. Do not flag one empty map, unused methods alone, explicit CI-only registration or unrelated pre-existing empty membership.
- Rule: In both review modes, compare [generation inputs and outputs][impl-generation] in the selected snapshot under [IMPL-WF-001D], even when only one side changed. Never run `make generate`, `make gencheck` or individual generators during review. Report a proven loss of a required directive or a missing, stale or contradictory required output as an Issue against the responsible change. Identify the input to correct or the output to regenerate, not a hand edit. Do not infer a defect from an unchanged file, a missing literal name covered by a valid matcher or an unavailable generator. Disclose unresolved ownership under [REVIEW-EVID-001]. Keep Resource Identity under [REVIEW-SCOPE-005G] and function documentation under [REVIEW-SCOPE-004A].
- Rule: For Actions, check the factory's `Metadata` against the intended public type and other effective Action names. An empty, demonstrably incorrect or duplicate public name is a blocking Issue, not a package naming suggestion under [REVIEW-SCOPE-005B].
- Rule: For a new or changed provider-defined function, trace `Functions()` to `Metadata`, `Definition` and `Run` under [IMPL-WF-005]. Report an empty, incorrect or duplicate public name, a proven signature mismatch, lost function errors or impure evaluation as Issues. Check helpers for actual dependencies on provider configuration, Azure calls or other external state. A local parser is not client wiring.
- Rule: For a proven new function with inputs, report a violation of the [IMPL-WF-005] description opening as one toolkit policy Issue on `Definition` under [REVIEW-CLASS-001A]. Include the matching page update in the fix, not a second finding for faithfully repeated wording. A new file or page alone does not prove a new function. Check independent page discrepancies under [REVIEW-SCOPE-004A].
- Rule: Apply [IMPL-WF-006A] to API onboarding, new resources or Azure calls, field additions and changed client, configuration or dependency paths. Trace the [configured client][impl-clients] from the selected accessor through the getter to the builder and verify the operation's endpoint and authorizer. Report proven missing initialization, wrong client selection or configuration, discarded construction errors or missing or stale required accessors as Issues. A generated getter alone does not prove initialization. Do not flag a valid cross-service client, generated registration, constructor signature or accessor spelling. Do not require an aggregate change when the existing registration already supplies the extended client.
- Rule: Check SDK eligibility and the actual import chain under [IMPL-WF-006A] against the applicable guidance and lint configuration. Report proven ineligible SDK use or prohibited dependencies as Issues, even without lint output. Do not infer a violation from an auth library, a permitted provider import, a test harness dependency or unchanged legacy maintenance. Keep these checks distinct from `azproviderlint` diagnostics.
- Rule: For a new or changed List, apply [IMPL-WF-002E] to the [managed parent][impl-list-binding], [query scope][impl-list-scope] and result path. Compare supported scopes with the effective schema and requests, including any immediate parent. Check identity, requested state, errors and cancellation through the iterator. Report a proven wrong type name, parent schema, identity schema, scope, lost result or incorrect state as an Issue. Do not infer parent-only listing from an ID shape or require a detail read when the enumerated object suffices.
- Rule: Cite the failing path and the specific correction. Distinguish an absent entry from unavailable evidence under [REVIEW-EVID-001]. Use the reviewed snapshot for supporting reads without widening changed-file or lint scope.

<!-- Contract Rule References -->

[IMPL-WF-001D]: ../implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-002E]: ../implementation/IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-004]: ../implementation/IMPL-WF-004.md#impl-wf-004
[IMPL-WF-004A]: ../implementation/IMPL-WF-004A.md#impl-wf-004a
[IMPL-WF-005]: ../implementation/IMPL-WF-005.md#impl-wf-005
[IMPL-WF-006A]: ../implementation/IMPL-WF-006A.md#impl-wf-006a
[REVIEW-CLASS-001A]: ./REVIEW-CLASS-GENERAL.md#review-class-001a
[REVIEW-EVID-001]: ./REVIEW-EVID-001.md#review-evid-001
[REVIEW-SCOPE-004A]: ./REVIEW-SCOPE-004A.md#review-scope-004a
[REVIEW-SCOPE-005B]: ./REVIEW-SCOPE-005B.md#review-scope-005b
[REVIEW-SCOPE-005G]: ./REVIEW-SCOPE-005G.md#review-scope-005g

<!-- Cross-Document Section Anchors -->

[impl-clients]: ../../companions/implementation/implementation-clients.md#impl-clients
[impl-generation]: ../../companions/implementation/implementation-generation.md#impl-generation
[impl-list-binding]: ../../companions/implementation/implementation-list.md#impl-list-binding
[impl-list-scope]: ../../companions/implementation/implementation-list.md#impl-list-scope
[impl-registration]: ../../companions/implementation/implementation-guide.md#impl-registration

<!-- REVIEW-SCOPE-005J-EOF -->
