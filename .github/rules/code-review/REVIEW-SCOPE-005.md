Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005-EOF` as the final marker.

<a name="review-scope-005"></a>

### REVIEW-SCOPE-005: Go implementation and acceptance-test files defer to scoped guidance
- Rule: When the review scope includes `internal/**/*.go` or `internal/**/*_test.go`, load and apply the applicable file-scoped instructions and skills.
- Rule: For SDK conversions and package moves, load the [migration guide][migration-registration] and check registration preservation under [REVIEW-SCOPE-005J].
- Rule: For SDK updates, client replacements and refactors affecting managed targets under [REVIEW-SCOPE-005G], load the implementation contract, [operation client][impl-clients], [managed target][impl-read-scope] and [migration guide][migration-target] even without a Go diff. Use the SDK selected on each side of the reviewed change. Supporting callers and request builders do not expand the diff or lint scope.
- Rule: For changed error handling, load the [error guide][errors-operation]. Apply [IMPL-ERR-001] and [IMPL-ERR-002] from the failing call to the final diagnostic. Check request versus wait, internal expectations, parser context and any identity checks on the error. Report proven lost failures or violations, not a preference for another wrapper. Apply [IMPL-EVID-003] to runtime claims without requiring live execution.
- Rule: For changes to provider concurrency or batching, load the [performance guide][perf-parallelism] and apply [IMPL-WF-011] in the affected operation. Trace overlapping work, cancellation while waiting, worker failure and the last batch. Report the demonstrated consequence, not the choice of scheduling primitive or an assumed Azure limit. Check competing acceptance tests separately under [REVIEW-TEST-008].
- Rule: For `internal/**/*.go` review scope, load `.github/contracts/implementation.md`. For both implementation and testing, read each applicable rule, retain the specific guide reads in this rule and otherwise select examples only for clarification under the owning contract. Apply [REVIEW-EVID-011] to later selections too. This does not narrow the checks or supporting evidence.
- Rule: For provider generation changes under [REVIEW-SCOPE-005J] without a Go diff, load the implementation contract and [generation guide][impl-generation] for the affected inputs and outputs. This includes changes confined to `.github/labeler-pull-request-triage.yml`, `.github/labeler-issue-triage-generated.yml`, `.teamcity/components/generated/services.kt` or `website/allowed-subcategories`. Supporting Go files do not enter lint scope.
- Rule: Load `.github/contracts/testing.md` for `internal/**/*_test.go` and whenever assessing the following coverage, even without a test diff:
  - List queries (including retrofits), ephemeral results, Action invocations and provider-defined functions ([REVIEW-SCOPE-005A], [REVIEW-SCOPE-005B], [REVIEW-TEST-004]).
  - New or materially changed data source lookups and promised resets ([REVIEW-TEST-001]), managed scenarios ([REVIEW-TEST-002A]), Resource Identity changes ([REVIEW-SCOPE-005G]), provider feature changes ([REVIEW-SCOPE-005H]) and changed validation ([REVIEW-TEST-004]).
  - Changes to acceptance setup or teardown helpers ([REVIEW-TEST-005]), write-only behavior ([REVIEW-TEST-007]), sequential generation or scheduling ([REVIEW-TEST-008]), state migrations or regression runners ([REVIEW-TEST-009]) and next-major property renames or resource and data source removals ([TEST-PATTERN-014]).
- Rule: For changed ARM ID handling, apply [IMPL-SCHEMA-006] even without Resource Identity support. Trace each value from its source through helpers to the final state, identity or request. Inspect how the parser handles a static-segment case variation and a malformed ID. Report proven strict parsing of Azure responses, ignored errors, raw Azure ID writes, altered resource names or weakened input validation as Issues. Do not flag strict parsing of canonical state in Read or confuse reconstruction from validated identity fields with accepting an arbitrary import string.
- Rule: For a next-major transition, apply [IMPL-SCHEMA-019] and [TEST-PATTERN-014] in both modes. For a property rename, check whether either accepted input is ignored or stale state overrides an explicit value. For [whole-surface removal][migration-removal], trace the effective warning, registration and remaining test coverage even on a registration-only diff. A change only to an SDK property name is neither transition.
- Rule: Apply [IMPL-SCHEMA-014] to each affected public Terraform key, including nested fields and computed attributes. Compare the registered surface and schema path with the prior schema, following moves and shared helpers. Report a proven abbreviation or missing word separator in a new key as an Issue under [REVIEW-CLASS-001A]; cite the key and give the corrected spelling. For cross-resource IDs use [REVIEW-SCOPE-005E] without duplicating the finding.
- Rule: Do not flag retained legacy spellings or infer a new field from added lines alone. If a migration silently replaces a shipped key, report the compatibility break and request restoration of that key. Assess intentional renames under [IMPL-SCHEMA-019]. If the key's history or the meaning of a short term is unclear, disclose the evidence gap under [REVIEW-EVID-001] rather than guessing.
- Rule: Check new resource and data source [schema declarations][schema-order] and field additions under [IMPL-SCHEMA-002]. Show the corrected position and the field role or verified ID mapping that determines it. Do not infer ID inputs from spelling, flag unchanged ordering or request unrelated cleanup.
- Rule: Apply [IMPL-SCHEMA-007] to [new Azure field exposure][schema-preview] even without an SDK change. Compare the previous and proposed schema roles. Report a confirmed preview-only field exposed without applicable approval as an Issue, citing the field, role and evidence. Disclose unresolved status under [REVIEW-EVID-001] rather than treating uncertainty or unchanged exposure as a violation.
- Rule: Check new unit-bearing names under [IMPL-SCHEMA-014] and changed numeric constraints under [IMPL-SCHEMA-003]. Compare accepted values with the target operation in the same units, including any write and Read conversions. Distinguish a proven mismatch from an unverified bound.
- Rule: Apply [IMPL-SCHEMA-004] to changed [enum validation][schema-enums] even without a default. Compare the helper or explicit list and any conditional checks with the inputs supported by this field and operation. Report a proven unsupported choice admitted or supported choice lost as an Issue, naming the value and operation. An equivalent explicit list is not a defect.
- Rule: If the only difference is that the SDK lists more values, at most note the verified difference as a factual Observation. Do not infer missing support, raise a Concern or Issue, or request a change, investigation or justification on that basis.
- Rule: Apply [IMPL-SCHEMA-020] to affected managed arguments, including schema-only changes and changes confined to Update or diff helpers. Trace the [plan decision][impl-replacement] through the registered callback and Update. Report a proven invalid combination accepted, valid transition rejected, required replacement missed, unintended replacement or unapplied change as an Issue. Cite the triggering configuration and expected action. Do not infer replacement from an unavailable Update method alone or require a specific shim.
- Rule: When a change adds or removes an in-place transition or changes the registered receiver or its methods, verify [effective Update support][impl-update-support] under [IMPL-WF-001A] and [IMPL-SCHEMA-020]. Report a missing required Update or an Update rejected as superfluous by the checkout's SDK as an Issue. Check the registered type even if an interface assertion or schema validation passes. Do not flag a working existing receiver for lacking an assertion or duplicate a registration finding under [REVIEW-SCOPE-005J].
- Rule: For changed handling of sensitive values, trace inputs and computed results under [IMPL-SCHEMA-017] and diagnostic output under [IMPL-ERR-001]. Check what reaches each field, message, or log without quoting secrets. Normal persistence of a sensitive field is not itself a defect. Neither a field name nor a formatting verb alone proves disclosure.
- Rule: For write-only changes, compare neither, either and both sources in each supported mode under [IMPL-SCHEMA-017]. Check trigger pairing and validation separately. For repeated blocks, check a later element independently rather than demanding unsupported schema paths. Trace each supported switch and Read. Report an accepted invalid combination, a rejected valid omission, an incorrect write or a state leak as an Issue. Do not demand `ConflictsWith` on a valid required choice or treat the absence of `PreferWriteOnlyAttribute` as a defect. The upstream warning recommendation alone supports at most an Observation.
- Rule: Trace [write-only updates][schema-write-only] from the effective version change through helpers to the serialized request under [IMPL-SCHEMA-017]. Compare rotation in either direction with an unrelated edit at a fixed version. Distinguish removing a containing block from switching sources inside it. Report a proven missed or unintended rotation, lookup of a removed child that breaks removal, or ignored getter failure as a blocking Issue under [REVIEW-CLASS-001A]. Credit validation-only reads and verified required resubmission without rotation. If the API effect is unknown, identify the missing evidence rather than inferring a defect or an exception from GET.
- Rule: Use those sources as the primary checklist for provider implementation and acceptance-test concerns rather than relying on stale workflow summaries.
- Rule: Apply [IMPL-EVID-002] to the changed behavior. Check any exception against the owning rule and the target operation, not just a sibling implementation. Accept justified differences. Disclose missing evidence under [REVIEW-EVID-001]; classify specific risks and proven defects or violations under [REVIEW-CLASS-*][review-class-rules], not by resemblance to an example.
- Rule: For a new or changed workaround or an edit to its explanation, check [IMPL-CODE-001] separately from correctness. If the change omits, removes or replaces the required reason with mere narration, report an Issue under [REVIEW-CLASS-001A]. Request the explanation, not removal of a valid workaround. Report independent defects on their own evidence.
- Rule: For changes to a cache or its callers, apply [IMPL-WF-008]. Trace a hit through the affected operation, including any intervening write, external change, or change of scope. Identify the stale or misattributed result and its consequence. Reusing a client or mapping one response more than once is not itself a finding.
- Rule: For changed resource relationships or operation ordering, apply [IMPL-WF-009]. Trace references and `depends_on` through creation and destruction. Check whether a failed prerequisite allows dependent work to start. A shared endpoint, absence of `depends_on`, or different inline design alone is not a finding.
- Rule: For a new or materially redesigned inline relationship, assess the [resource boundary][schema-boundary] under [IMPL-WF-009] even when no association exists. If a viable standalone association would give a concrete lifecycle, permissions or ownership benefit and the submitted design works, give one non-blocking Observation. Name the field or block, explain what could be managed separately and why, and leave the choice to the contributor. Do not request a migration, infer a benefit from an ID or suggest a split for unchanged designs.
- Rule: For the same finding, use a Concern only for a specific unresolved engineering risk under [REVIEW-CLASS-002C], or an Issue for a proven defect or mandatory violation. Do not repeat it as a design preference ([REVIEW-CLASS-004]). Missing design evidence alone is neither a risk nor a reason to recommend an association.
- Rule: For [shared ownership][impl-associations], trace both registered schemas and operations under [IMPL-WF-009], including unchanged counterparts. Report a competing parent argument or block for an exclusively association-owned relationship as a blocking Issue, even before a conflicting write occurs. Identify both configuration paths and the evidence of exclusivity. Do not mistake computed-only visibility, preservation of Azure values, supported alternative management modes or coordinated responsibilities for competing configuration.
- Rule: For an in-scope lifecycle violation, identify the exact property or member, its owner for that operation and the resulting request or state. Report lost or resurrected memberships, skipped required detach or reset, or deletion of an endpoint instead of the binding as blocking Issues. Do not infer a defect from the type name or an unrelated pre-existing problem.
- Rule: For changed pagination, readers, or result streams, apply [IMPL-WF-010]. Trace the last result, later failures, and early termination through the actual client and caller. Check the context at the time of any deferred request. A method name or a buffered result alone is not a finding.
- Rule: Trace changed path handling under [IMPL-SCHEMA-001] to the actual file or service operation. Check for rejection of supported inputs. Require directory containment only where the contract calls for it, and verify it at the operation rather than crediting a string filter.
- Rule: For changed network validation or mappings, apply [IMPL-SCHEMA-001] to the specific field. Check for rejection of supported forms or a change to the configured rule's meaning on write or Read. Distinguish those defects from a deployment policy preference.
- Rule: For changed location constraints or placement mappings, apply [IMPL-SCHEMA-001] to the affected inputs and outputs. Check for rejected supported regions or lost replica or backup settings even when the deployment location is unchanged. Do not infer a residency violation or guarantee from a region name.
- Rule: For changed compliance controls or assessment results, apply [IMPL-SCHEMA-001]. Check for newly rejected valid omissions, missed prerequisites, or misreported status. Cite the affected operation and behavior, not a presumed regulatory obligation.
- Rule: For changed encryption or TLS mappings, apply [IMPL-SCHEMA-001] under `default-mapping`. Compare the plan for existing resources with omitted inputs and explicit choices. Check whether a key change overwrites an independent setting under [REVIEW-SCOPE-005I]. Do not report a policy preference as a provider defect.
- Rule: Apply [IMPL-SCHEMA-010] separately to each new or changed configurable list block. Compare omission, an empty block, and an explicitly configured zero value. Trace [IMPL-SCHEMA-001] through parent-only and tier-only transitions. Flag a proven missing non-empty check or silently discarded request, not a justified preservation of child settings.
- Rule: Apply [IMPL-SCHEMA-011] to [new singleton wrappers][azure-flatten-example]. Compare the prior Terraform path and the independent settings. Report a proven redundant wrapper, missing required expansion comment or loss of an independent setting as an Issue under [REVIEW-CLASS-001A]. For confirmed expansion with no comment, request the comment, not flattening. Do not infer a violation from the SDK shape alone or demand changes to shipped paths or repeated blocks.
- Rule: For [portal-required inputs][schema-portal] under [IMPL-SCHEMA-012], compare the affected configurations, serialized request and functional result. Report as an Issue a change that allows a proven invalid omission, makes a conditional requirement unconditional or breaks supported omission. Identify the affected path and consequence. Disclose unresolved evidence under [REVIEW-EVID-001]; neither a portal marker nor an SDK pointer alone proves a defect.
- Rule: For [SKU configuration][schema-sku], compare the prior schema, independent inputs and request mapping under [IMPL-SCHEMA-015]. Report a proven shape violation or compatibility break once as an Issue, with the compliant shape. Respect verified exceptions. A `sku_` prefix, SDK member count or lint result alone cannot decide this check. Disclose missing evidence under [REVIEW-EVID-001].
- Rule: For `default-mapping`, inspect the affected schema, validators (including the values behind SDK helpers), defaults, and API model even if the diff contains no conversion or literal `None`. Apply [IMPL-SCHEMA-001], [IMPL-SCHEMA-004], and [IMPL-SCHEMA-008] to the target operation. Compare omission with explicit choices through Create, Read/import, and removal where supported. For `Optional` + `Computed`, check the plan with prior state before crediting an Update reset or flagging intentional retention. Check sibling settings and computed-only outputs. Trace updates under [REVIEW-SCOPE-005I].
- Rule: For [Create scalar mappings][impl-create-presence] under [IMPL-SCHEMA-001], trace omission and accepted zero values through any presence check, decoded value and SDK serialization. Verify the key, nesting and knownness at the actual read. Report a proven unintended override or discarded setting as an Issue under [REVIEW-CLASS-001A]. Do not infer harm from a helper spelling, intentional default, equivalent omission or a guard excluding an invalid zero.
- Rule: Report a proven redundant default exposed by a new argument, state drift from a missing conversion, or loss of a computed-only value as an Issue under [REVIEW-CLASS-001A]. Cite the field and evidence and identify the specific validation or mapping correction. This is distinct from the boolean design preference in [REVIEW-OBS-001]. Do not flag a distinct choice or preserved legacy input merely for its spelling. With uncertain equivalence, use [REVIEW-CLASS-002C] only for a concrete risk; otherwise disclose the evidence gap under [REVIEW-EVID-001].
- Rule: For each ordinary managed resource and data source identified under [REVIEW-COORD-005A], compare the previous and proposed registrations by kind and Terraform name under [IMPL-WF-001A]. Report a new untyped implementation as an Issue under [IMPL-WF-001] and a proven package violation as a separate Issue under [IMPL-WF-001B]. Cite the actual registration and package, not a filename from an example.
- Rule: In both review modes, report a verified flat layout violation under [IMPL-WF-001B] as a blocking toolkit policy Issue under [REVIEW-CLASS-001A]. A converted receiver left flat is not a new Terraform type. Do not blame pre-existing layout, infer a violation from missing evidence or exempt an old PR. Continue supported work, trace affected callers and disclose excluded coverage or missing registration evidence under [REVIEW-EVID-001].
- Rule: For a verified flat managed resource in scope, recommend `/aztf-migrate {{RESOURCE_NAME}} layout only` conditionally for contributions predating the service move. Substitute the Terraform name. Do not recommend it for a data source, determine eligibility, run migration or require its report.
- Rule: For new and migrated typed managed resources in per-resource packages, check destination declarations under [IMPL-WF-001E]. Trace `ModelObject()` to the actual root and nested types. Report proven placement or ordering violations as a toolkit policy Issue under [REVIEW-CLASS-001A], not a HashiCorp mandate or a state regression. Cite the declarations and required correction together. Do not infer a violation from a file count, duplicate a package finding or flag unrelated maintenance.
- Rule: Do not infer a new Terraform type from a new file or a changed receiver. Do not require conversion during packaged maintenance, an SDK change for a layout-only move or a managed counterpart for a standalone data source.
- Rule: For a new ordinary typed managed resource or data source, or an explicit conversion to `sdk.Resource` or `sdk.DataSource`, follow [Create inputs][impl-create-inputs] and [Update inputs][impl-update-inputs] or [lookup inputs][impl-data-source-inputs] through any shared helpers under [IMPL-WF-001C]. Report a proven missing tagged model, absent or discarded decoding of ordinary inputs, or failure to stop on a decode error as a blocking Issue under [REVIEW-CLASS-001A]. Cite the toolkit safeguard and the affected path, not an upstream ban on direct reads. Credit effective delegation, operation-specific models and field-specific direct access. Do not require a retrofit for maintenance or a layout-only move.
- Rule: Judge affected typed data source mappings against the lookup's own schema under [IMPL-WF-001C]. Report a proven ignored or misrouted input or an applicable declared output lost despite available data as a blocking Issue. Cite the field and resulting request, selection or state. Do not request parity with a managed resource or Azure model. Credit independent enumeration before decoding, argument-free lookups and outputs supplied by another writer. Report a shared cause once, including overlap with [REVIEW-SCOPE-005G].
- Rule: For new, changed, or migrated transformations and plan checks, apply [IMPL-WF-001C] to the actual callers, including inline copies. Trace mappings through the SDK request and [final state write][impl-state-writes]. Flag a proven type mismatch, lost value, or overwritten field, not direct `ResourceData` access or the spelling `interface{}` alone.
- Rule: For affected [typed managed Read mappings][impl-read-state], apply [IMPL-WF-002H] through helpers and active model tags. Compare refresh with a saved value and, where supported, import without it. Include omission semantics in `default-mapping`. Report proven loss, fabrication or stale retention of a value, or a swallowed decode or encode failure, as a blocking Issue under [REVIEW-CLASS-001A]. Show the triggering result and final state or error. Report a shared cause once, including a lost Create or Update output under [REVIEW-SCOPE-005G]. Do not flag an equivalent initializer, direct read or delegation. Unresolved API semantics alone are not a finding.
- Rule: Check changed [collection bounds][schema-cardinality] under [IMPL-SCHEMA-009], including newly declared fields with no bounds. Report a proven missing or incorrect bound or an invalid computed-only bound as an Issue. Cite the field and show the accepted or rejected count or SDK schema error. Do not infer a missing check from an unknown limit, a historical state schema or Terraform Core's optional block minimum alone.
- Rule: Apply [IMPL-SCHEMA-009A] to [new list or set choices][schema-collections]. When the submitted `TypeList` and a `TypeSet` could both satisfy the field's requirements, give one non-blocking Observation under [REVIEW-CLASS-002] explaining the viable alternative and the concrete benefit of keeping the list. Do not suggest a switch or infer author intent. Omit that comparison for unchanged choices, when a set would alter required behavior or when equivalence is unproven. For a new set, verify the need for membership semantics and the effective key. Do not infer a defect from the type or a missing explanation alone.
- Rule: For affected [expansion][impl-collections] and [flattening][impl-flatten] under [IMPL-WF-001C], including schema-only and helper-only changes, trace every affected caller. Compare absent and present singletons and, where repeatable, distinct elements through serialization and final Terraform state. Check nested associations, map keys, meaningful order, duplicates and effective set membership. Report proven loss, duplication, incorrect association, cardinality or ordering as a blocking Issue under [REVIEW-CLASS-001A]. Show the triggering input or response and resulting request or state. Report a shared defect once. Credit equivalent empty representations, safe singleton access, valid set deduplication or reordering, and required filtering or canonical ordering.
- Rule: In a new split implementation or explicit layout migration, nonpreferred helper placement under [IMPL-WF-001C] alone merits at most an Observation. Do not flag unchanged placement during maintenance or intentionally different behavior. Apply [REVIEW-CLASS-002C] to a concrete divergence risk and [REVIEW-CLASS-001A] to a proven defect. Do not report the same behavior again as a placement finding.
- Rule: Apply [IMPL-SCHEMA-013] to changed raw configuration and plan reads, including diff suppression and helpers, regardless of `AZR013` output. Trace diagnostics and guards to the actual read on each reachable path. Report a proven panic, incorrect plan decision or applicable contributor restriction violation under [REVIEW-CLASS-001A]. Verify the receiver, revision and contributor eligibility before claiming a violation. Unknown eligibility alone is an evidence gap, not a finding. Do not flag unchanged wrapper use or require a particular safe lookup spelling.

<!-- Contract Rule References -->

[IMPL-CODE-001]: ../implementation/IMPL-CODE-001.md#impl-code-001
[IMPL-ERR-001]: ../implementation/IMPL-ERR-001.md#impl-err-001
[IMPL-ERR-002]: ../implementation/IMPL-ERR-002.md#impl-err-002
[IMPL-EVID-002]: ../implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-EVID-003]: ../implementation/IMPL-EVID-003.md#impl-evid-003
[IMPL-SCHEMA-001]: ../implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-002]: ../implementation/IMPL-SCHEMA-002.md#impl-schema-002
[IMPL-SCHEMA-003]: ../implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-004]: ../implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-006]: ../implementation/IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-007]: ../implementation/IMPL-SCHEMA-007.md#impl-schema-007
[IMPL-SCHEMA-008]: ../implementation/IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-009]: ../implementation/IMPL-SCHEMA-009.md#impl-schema-009
[IMPL-SCHEMA-009A]: ../implementation/IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-SCHEMA-010]: ../implementation/IMPL-SCHEMA-010.md#impl-schema-010
[IMPL-SCHEMA-011]: ../implementation/IMPL-SCHEMA-011.md#impl-schema-011
[IMPL-SCHEMA-012]: ../implementation/IMPL-SCHEMA-012.md#impl-schema-012
[IMPL-SCHEMA-013]: ../implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-014]: ../implementation/IMPL-SCHEMA-014.md#impl-schema-014
[IMPL-SCHEMA-015]: ../implementation/IMPL-SCHEMA-015.md#impl-schema-015
[IMPL-SCHEMA-017]: ../implementation/IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-SCHEMA-019]: ../implementation/IMPL-SCHEMA-019.md#impl-schema-019
[IMPL-SCHEMA-020]: ../implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-WF-001]: ../implementation/IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001A]: ../implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ../implementation/IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001C]: ../implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001E]: ../implementation/IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002H]: ../implementation/IMPL-WF-002H.md#impl-wf-002h
[IMPL-WF-008]: ../implementation/IMPL-WF-008.md#impl-wf-008
[IMPL-WF-009]: ../implementation/IMPL-WF-009.md#impl-wf-009
[IMPL-WF-010]: ../implementation/IMPL-WF-010.md#impl-wf-010
[IMPL-WF-011]: ../implementation/IMPL-WF-011.md#impl-wf-011
[REVIEW-CLASS-001A]: ./REVIEW-CLASS-GENERAL.md#review-class-001a
[REVIEW-CLASS-002]: ./REVIEW-CLASS-GENERAL.md#review-class-002
[REVIEW-CLASS-002C]: ./REVIEW-CLASS-GENERAL.md#review-class-002c
[REVIEW-CLASS-004]: ./REVIEW-CLASS-GENERAL.md#review-class-004
[REVIEW-COORD-005A]: ./REVIEW-COORD-005A.md#review-coord-005a
[REVIEW-EVID-001]: ./REVIEW-EVID-001.md#review-evid-001
[REVIEW-EVID-011]: ./REVIEW-EVID-GIT.md#review-evid-011
[REVIEW-OBS-001]: ./REVIEW-OBS-001.md#review-obs-001
[REVIEW-SCOPE-005A]: ./REVIEW-SCOPE-005A.md#review-scope-005a
[REVIEW-SCOPE-005B]: ./REVIEW-SCOPE-005B.md#review-scope-005b
[REVIEW-SCOPE-005E]: ./REVIEW-SCOPE-005E.md#review-scope-005e
[REVIEW-SCOPE-005G]: ./REVIEW-SCOPE-005G.md#review-scope-005g
[REVIEW-SCOPE-005H]: ./REVIEW-SCOPE-005H.md#review-scope-005h
[REVIEW-SCOPE-005I]: ./REVIEW-SCOPE-005I.md#review-scope-005i
[REVIEW-SCOPE-005J]: ./REVIEW-SCOPE-005J.md#review-scope-005j
[REVIEW-TEST-001]: ./REVIEW-TEST-001.md#review-test-001
[REVIEW-TEST-002A]: ./REVIEW-TEST-002A.md#review-test-002a
[REVIEW-TEST-004]: ./REVIEW-TEST-004.md#review-test-004
[REVIEW-TEST-005]: ./REVIEW-TEST-005.md#review-test-005
[REVIEW-TEST-007]: ./REVIEW-TEST-007.md#review-test-007
[REVIEW-TEST-008]: ./REVIEW-TEST-008.md#review-test-008
[REVIEW-TEST-009]: ./REVIEW-TEST-009.md#review-test-009
[TEST-PATTERN-014]: ../testing/TEST-PATTERN-014.md#test-pattern-014

<!-- Cross-Document Section Anchors -->

[azure-flatten-example]: ../../companions/implementation/azure-flatten.md#azure-flatten-example
[errors-operation]: ../../companions/implementation/error-patterns.md#errors-operation
[impl-associations]: ../../companions/implementation/implementation-associations.md#impl-associations
[impl-clients]: ../../companions/implementation/implementation-clients.md#impl-clients
[impl-collections]: ../../companions/implementation/implementation-mapping.md#impl-collections
[impl-create-inputs]: ../../companions/implementation/implementation-create.md#impl-create-inputs
[impl-create-presence]: ../../companions/implementation/implementation-create.md#impl-create-presence
[impl-data-source-inputs]: ../../companions/implementation/implementation-lookup.md#impl-data-source-inputs
[impl-flatten]: ../../companions/implementation/implementation-mapping.md#impl-flatten
[impl-generation]: ../../companions/implementation/implementation-generation.md#impl-generation
[impl-read-scope]: ../../companions/implementation/implementation-read.md#impl-read-scope
[impl-read-state]: ../../companions/implementation/implementation-read.md#impl-read-state
[impl-replacement]: ../../companions/implementation/implementation-diff.md#impl-replacement
[impl-state-writes]: ../../companions/implementation/implementation-mapping.md#impl-state-writes
[impl-update-inputs]: ../../companions/implementation/implementation-update.md#impl-update-inputs
[impl-update-support]: ../../companions/implementation/implementation-update.md#impl-update-support
[migration-registration]: ../../companions/implementation/migration-guide.md#migration-registration
[migration-removal]: ../../companions/implementation/migration-guide.md#migration-removal
[migration-target]: ../../companions/implementation/migration-guide.md#migration-target
[perf-parallelism]: ../../companions/implementation/performance-optimization.md#perf-parallelism
[review-class-rules]: ../../contracts/code-review.md#review-class-rules
[schema-boundary]: ../../companions/implementation/schema-blocks.md#schema-boundary
[schema-cardinality]: ../../companions/implementation/schema-collections.md#schema-cardinality
[schema-collections]: ../../companions/implementation/schema-collections.md#schema-collections
[schema-enums]: ../../companions/implementation/schema-validation.md#schema-enums
[schema-order]: ../../companions/implementation/schema-naming.md#schema-order
[schema-portal]: ../../companions/implementation/schema-validation.md#schema-portal
[schema-preview]: ../../companions/implementation/schema-patterns.md#schema-preview
[schema-sku]: ../../companions/implementation/schema-sku.md#schema-sku
[schema-write-only]: ../../companions/implementation/schema-secrets.md#schema-write-only

<!-- REVIEW-SCOPE-005-EOF -->
