Part of the [owning contract](../../contracts/resource-migration.md). Read this rule file to EOF and verify `MIG-WF-EVIDENCE-EOF` as the final marker.

<a name="mig-wf-002"></a>

### MIG-WF-002: Establish the baseline and inventory dependencies before editing

- Example: [Original callback and verification plan][migration-callback]
- Use the starting worktree, including staged, unstaged and relevant untracked work, not just `HEAD`. Account for local edits and deletions when mapping old paths to new ones. Stop before overwriting work if its intended result cannot be preserved.
- Capture the original outcomes below, including exceptions and failure paths. Identify which checks can establish a before-and-after comparison. Record unavailable checks separately from unknown behavior. Stop if required behavior or dependency ownership cannot be established.

| Area | Trace before and after |
| --- | --- |
| Registration | Kind, name, version gates, service membership, generation inputs and outputs, existing List parent and same-name lookup under [IMPL-WF-001D]. |
| List and Resource Identity | Establish effective registration, parent binding, identity schema, importer and result mapping under [IMPL-WF-002D] and [IMPL-WF-002E]. If no List exists, check whether the target API version can enumerate this type under [IMPL-WF-002]. Verify scope, returned IDs and identity prerequisites. Keep uncertainty about a possible enhancement separate from an unknown existing dependency. |
| Azure clients | Trace each Azure operation through helpers to its configured client under [IMPL-WF-006A]. Record the SDK, plane, endpoint, authorizer, API version and source of request scope independently of the Terraform SDK. An authentication import alone does not identify the operation client. |
| Configuration and state | Nested paths, types, flags, defaults, validation, conflicts, plan decisions, replacement, model mappings, schema version and old-state readers under [IMPL-SCHEMA-013], [IMPL-SCHEMA-018] and [IMPL-SCHEMA-020]. |
| Lifecycle | Supported operations, request targets and payloads, overwrite protection, ID and identity writes, import, refresh and drift, absence, Update resets, Delete ownership and errors. Compare the [refresh handoff][IMPL-WF-002F] and [deadlines, overrides, cancellation and waits][IMPL-WF-007]. Select [untyped Create][IMPL-WF-007B] or [typed operations][IMPL-WF-007A] independently for the source and destination. |
| Dependencies | Trace shared mappings and all affected callers under [IMPL-WF-001C], including other resources, lookups and Lists. Identify test owners, effective scenarios, assertions and reference examples that depend on the implementation. |
| Affected callers | Record the consumers of implementations, helpers and client wiring the migration may replace. Include supported provider modes, generated registrations, tests, callbacks and interfaces. |

- **Provenance**: Local safeguard.
- **Evidence**:
  - The [service registration][packaged-registration] exposes multiple kinds and SDKs. Looking only at the moved receiver can miss a dependent lookup or remove a still-needed service entry.

<a name="mig-wf-005"></a>

### MIG-WF-005: Freeze the evidence for reporting

- Example: [List and Resource Identity results][migration-list-report]
- Return the target, selected mode if known, source and destination, changes made, affected dependencies, decisions and reasons, comparison results, checks and remaining work. Include safe source locations for each material conclusion. Separate pre-existing findings from changes introduced here. Never include secrets, raw state or sensitive test output.
- Freeze the List and Resource Identity assessment for every mode. Distinguish optional follow-up from required corrections. If execution stops before a required check, record the limitation rather than inferring an outcome.
- Classify each applicable comparison by its evidence: **Preserved** for demonstrated equivalence, **SDK adaptation** for a necessary verified SDK difference, **Approved change** for a separately authorized difference with its approval, **Requires attention** for an unresolved decision, **Regression** for a proven unintended loss, or **Not verified** for missing evidence. An SDK difference does not excuse a regression.
- Distinguish no migration needed, stopped or partial work, implementation with outstanding verification and a verified migration. Do not claim completion with unresolved differences or outstanding required checks. Return the evidence to the caller without rendering or revising the findings during presentation.
- **Provenance**: Local safeguard.
- **Evidence**:
  - No provider convention prescribes an AI migration report. Separating implementation from verification prevents a moved test or unexecuted comparison from being reported as a pass.

<!-- Contract Rule References -->

[IMPL-SCHEMA-013]: ../implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-018]: ../implementation/IMPL-SCHEMA-018.md#impl-schema-018
[IMPL-SCHEMA-020]: ../implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-WF-001C]: ../implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001D]: ../implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-002]: ../implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002D]: ../implementation/IMPL-WF-002D.md#impl-wf-002d
[IMPL-WF-002E]: ../implementation/IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-002F]: ../implementation/IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-006A]: ../implementation/IMPL-WF-006A.md#impl-wf-006a
[IMPL-WF-007]: ../implementation/IMPL-WF-007.md#impl-wf-007
[IMPL-WF-007A]: ../implementation/IMPL-WF-007A.md#impl-wf-007a
[IMPL-WF-007B]: ../implementation/IMPL-WF-007B.md#impl-wf-007b

<!-- Cross-Document Section Anchors -->

[migration-callback]: ../../companions/resource-migration/resource-migration.md#migration-callback
[migration-list-report]: ../../companions/resource-migration/resource-migration.md#migration-list-report

<!-- External Sources and Examples -->

[packaged-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/aad5b95eb773f91ba4e90a9342d4260b7f0e5556/internal/services/relay/registration.go#L41-L66

<!-- MIG-WF-EVIDENCE-EOF -->
