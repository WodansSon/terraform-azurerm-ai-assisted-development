# Implementation Compliance Contract

This file is the single source of truth for Go implementation compliance and the shared file header check in this repository.

## Consumers

Implementation consumers MUST follow this contract:

- Consumer: `.github/skills/resource-implementation/SKILL.md`
  - Role: Implementer
  - Requires EOF Load: yes
  - Goal: implement or modify Terraform AzureRM provider resources and data sources under `internal/**` while applying `IMPL-*` rules.

- Consumer: `.github/skills/resource-migration/SKILL.md`
  - Role: Managed resource migration executor applying shared implementation rules
  - Requires EOF Load: yes

- Consumer: `.github/skills/custom-poller-migration/SKILL.md`
  - Role: Poller migration specialist
  - Requires EOF Load: yes

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Implementation auditor under [REVIEW-SCOPE-005]
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Implementation auditor under [REVIEW-SCOPE-005]
  - Requires EOF Load: yes

- Consumer: `.github/instructions/ai-skill-routing-resource-implementation.instructions.md`
  - Role: Router
  - Requires EOF Load: no
  - Goal: apply this contract to Go edits under `internal/**` through the active migration executor or, for ordinary implementation, [`resource-implementation`](../skills/resource-implementation/SKILL.md).

## Canonical sources of truth (precedence)

Use these sources with the following roles:

- Current workspace contributor guidance
  - `.github/copilot-instructions.md`
- This contract
  - Authoritative for implementation compliance, precedence, and core `IMPL-*` rules in this repository.
- Target-provider contributor guidance, when present in the workspace or explicitly fetched as evidence
  - `contributing/README.md`
  - `contributing/topics/**/*.md`

Conflict resolution:

- This contract is authoritative for implementation compliance in this repository.
- Current workspace contributor guidance is authoritative for repo-specific expectations that affect implementation behavior.
- Target-provider contributor guidance is the baseline reference when workspace evidence is insufficient, but this contract may be stricter to reduce drift and ambiguity.
- If target-provider contributor guidance adds or tightens a standard, update this contract so coverage is preserved.
- If a companion implementation guide differs from this contract, follow this contract and update the companion guide to re-align.

## Detailed companion guidance

Apply every relevant rule against the checkout. Keep explicit workflow requirements. Otherwise, select a linked example only when the implementation, exception or evidence check needs clarification. Use the registered SDK and affected operation for each caller, including mixed changes. A link alone does not select another guide.

Read each selected companion to EOF and verify its final marker before use, including when new evidence changes the selection. An example cannot supply missing provider evidence.

These files provide worked examples, implementation patterns, and specialized heuristics. They are companion guidance, not an independent compliance layer:

- `.github/companions/implementation/implementation-guide.md`
- `.github/companions/implementation/azure-config.md`
- `.github/companions/implementation/azure-diff.md`
- `.github/companions/implementation/azure-flatten.md`
- `.github/companions/implementation/azure-sku.md`
- `.github/companions/implementation/implementation-actions.md`
- `.github/companions/implementation/implementation-associations.md`
- `.github/companions/implementation/implementation-clients.md`
- `.github/companions/implementation/implementation-create.md`
- `.github/companions/implementation/implementation-crud.md`
- `.github/companions/implementation/implementation-deadlines.md`
- `.github/companions/implementation/implementation-delete.md`
- `.github/companions/implementation/implementation-diff.md`
- `.github/companions/implementation/implementation-ephemeral.md`
- `.github/companions/implementation/implementation-functions.md`
- `.github/companions/implementation/implementation-generation.md`
- `.github/companions/implementation/implementation-handoff.md`
- `.github/companions/implementation/implementation-identity.md`
- `.github/companions/implementation/implementation-ids.md`
- `.github/companions/implementation/implementation-import.md`
- `.github/companions/implementation/implementation-list.md`
- `.github/companions/implementation/implementation-lookup-results.md`
- `.github/companions/implementation/implementation-lookup.md`
- `.github/companions/implementation/implementation-mapping.md`
- `.github/companions/implementation/implementation-read.md`
- `.github/companions/implementation/implementation-style.md`
- `.github/companions/implementation/implementation-update-results.md`
- `.github/companions/implementation/implementation-update.md`
- `.github/companions/implementation/schema-blocks.md`
- `.github/companions/implementation/schema-collections.md`
- `.github/companions/implementation/schema-defaults.md`
- `.github/companions/implementation/schema-naming.md`
- `.github/companions/implementation/schema-secrets.md`
- `.github/companions/implementation/schema-sku.md`
- `.github/companions/implementation/schema-tests.md`
- `.github/companions/implementation/schema-transitions.md`
- `.github/companions/implementation/schema-validation.md`
- `.github/companions/implementation/migration-guide.md`
- `.github/companions/implementation/api-evolution-patterns.md`
- `.github/companions/implementation/azure-patterns.md`
- `.github/companions/implementation/schema-patterns.md`
- `.github/companions/implementation/error-patterns.md`
- `.github/companions/implementation/provider-guidelines.md`
- `.github/companions/implementation/code-clarity-enforcement.md`
- `.github/companions/implementation/troubleshooting-decision-trees.md`
- `.github/companions/implementation/performance-optimization.md`
- `.github/companions/implementation/security-compliance.md`

## Rule IDs

Rules are identified by stable IDs so the skill and routing layer can reference the same requirements without drifting.

ID format:
- `IMPL-<AREA>-<NNN>`

Areas:
- `EVID` = evidence and verification guardrails
- `WF` = implementation workflow expectations
- `SCHEMA` = schema design and field mapping
- `PATCH` = PATCH/residual-state handling
- `ERR` = error handling and diagnostics
- `TEST` = testing expectations
- `CODE` = code clarity, comment discipline, and file headers

## Evidence hierarchy

When an implementation claim affects API shape, schema mapping, validation, or severity, use this evidence order:

1. Current workspace contributor guidance and this contract
2. Existing implementation patterns under `internal/**` that apply to the target under [IMPL-EVID-002]
3. Generated or vendored SDK/client models used by the provider
4. Target-provider contributor guidance when present
5. Azure service documentation for semantics only, not for inventing provider-only requirements

If evidence is missing for a behavior-changing claim, do not guess.

---

# Contract Rules

Read this entire index. Select rules by the requested change, affected surfaces, callers and evidence, including missing deliverables. If applicability is uncertain, read the rule to decide. Recheck selection when new evidence changes the scope. A family link points to a section, not a requirement to load every variant.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment). Recover truncated sections before proceeding. If a required read or marker cannot be verified, use the calling workflow's preflight stop. Reuse verified reads within this run. Links alone do not satisfy a read or replace required companions.

For new managed resources select both [IMPL-WF-002] and [IMPL-WF-003], even with a List exception. For operation deadlines select [IMPL-WF-007] together with each applicable variant. Follow other dependencies when their conditions apply.

All file authoring and review workflows select [IMPL-CODE-003] once per run and check each target. Workflows that do not otherwise require this contract read that rule directly without starting implementation or loading this index.

<a name="impl-evid-rules"></a>

## Evidence and verification

- [IMPL-EVID-001] - API model types, required properties, enum values and nested shapes
- [IMPL-EVID-002] - Pattern reuse, exceptions and caller responsibility for shared behavior
- [IMPL-EVID-003] - Establish what ran before diagnosing a provider failure

<a name="impl-wf-rules"></a>

## Workflow

- [IMPL-WF-001] - Require the AzureRM Typed SDK for new ordinary resources and data sources
- [IMPL-WF-001A] - Identify the implementation model before suggesting code
- [IMPL-WF-001B] - Select resource and data source packages independently of the SDK
- [IMPL-WF-001C] - Select typed lifecycle and lookup inputs and share equivalent mappings
- [IMPL-WF-001D] - Verify provider registration for each exposed operation
- [IMPL-WF-001E] - Place typed managed resource declarations by responsibility
- [IMPL-WF-002] - New managed resource identity, List applicability and exceptions
- [IMPL-WF-002A] - List retrofits on existing resources and their required companions
- [IMPL-WF-002B] - Protect existing objects from unintended adoption during Create
- [IMPL-WF-002C] - Honor early ID persistence and write Resource Identity during Create and Read
- [IMPL-WF-002D] - Match the identity schema, importer and generated coverage
- [IMPL-WF-002E] - Match List queries to the managed resource and Azure scope
- [IMPL-WF-002F] - Refresh managed state once after successful Create or typed Update
- [IMPL-WF-002G] - Handle absence in managed operations and select typed data source results
- [IMPL-WF-002H] - Rebuild typed managed Read state and preserve only necessary values
- [IMPL-WF-003] - Primary page for every new resource and List documentation when applicable
- [IMPL-WF-004] - Ephemeral resources must follow the framework ephemeral pattern
- [IMPL-WF-004A] - Register Actions by their public Terraform type
- [IMPL-WF-005] - Provider-defined functions must follow the internal provider-function pattern
- [IMPL-WF-006] - Service API version selection, upgrades and preview exceptions
- [IMPL-WF-006A] - Select the Azure SDK and configured operation client
- [IMPL-WF-007] - Preserve operation deadlines and polling behavior
- [IMPL-WF-007A] - Follow the typed managed resource wrapper's deadlines
- [IMPL-WF-007B] - Use the untyped managed Create timeout
- [IMPL-WF-007C] - Distinguish the typed data source default from the supplied Read context
- [IMPL-WF-008] - Preserve fresh observations when reusing lookup results
- [IMPL-WF-009] - Establish ownership before ordering operations
- [IMPL-WF-010] - Preserve results and errors across pages and streams
- [IMPL-WF-011] - Preserve operation behavior when scheduling work

<a name="impl-schema-rules"></a>

## Schema and mapping

- [IMPL-SCHEMA-001] - Service constraints, defaults, input presence, reset behavior, state ownership and related variants
- [IMPL-SCHEMA-002] - Order schema declarations by ID, then by field role
- [IMPL-SCHEMA-003] - Generic fallback validators are last-resort, not the target state
- [IMPL-SCHEMA-004] - Prefer SDK PossibleValues helpers for enum validation unless the real accepted subset is narrower
- [IMPL-SCHEMA-005] - Prefer inline composition; extract only genuinely complex bespoke validation
- [IMPL-SCHEMA-006] - ID parsing by source, canonical state and outbound IDs
- [IMPL-SCHEMA-006A] - Select the configured target for managed Create and typed data source Read
- [IMPL-SCHEMA-006B] - Preserve the managed target throughout its lifecycle
- [IMPL-SCHEMA-006C] - Publish a stable Terraform ID for a successful typed data source Read
- [IMPL-SCHEMA-007] - Preview fields should not be surfaced until they are GA
- [IMPL-SCHEMA-008] - Omission-equivalent defaults, explicit `None` choices and computed results
- [IMPL-SCHEMA-009] - Enforce verified collection bounds with `MinItems` and `MaxItems`
- [IMPL-SCHEMA-009A] - Prefer lists for new collections
- [IMPL-SCHEMA-010] - Optional `TypeList` blocks with no required nested fields need explicit non-empty validation
- [IMPL-SCHEMA-011] - Flatten new single-property `MaxItems: 1` blocks unless the service team confirms more fields are coming
- [IMPL-SCHEMA-012] - Require portal-required inputs unless the API works without them
- [IMPL-SCHEMA-013] - Plan checks and diff suppression involving omission, unknown values or explicit zero values
- [IMPL-SCHEMA-014] - Use full words separated by underscores for new public Terraform names and preserve shipped keys
- [IMPL-SCHEMA-015] - Grouping related settings and choosing a SKU shape by independent inputs
- [IMPL-SCHEMA-016] - Avoid ambiguous collection-shaped schemas and name configured blocks by their real cardinality
- [IMPL-SCHEMA-017] - Enforce write-only source choices and pair each input with a positive version trigger
- [IMPL-SCHEMA-018] - Register state upgrades against the schema that wrote the old state
- [IMPL-SCHEMA-019] - Preserve current behavior when preparing a next-major breaking change
- [IMPL-SCHEMA-020] - Distinguish invalid configurations from replacement and in-place updates

<a name="impl-patch-rules"></a>

## PATCH and residual state

- [IMPL-PATCH-001] - Explicitly disable features in PATCH flows
- [IMPL-PATCH-002] - Separate Create from selective Update and default to PUT

<a name="impl-err-rules"></a>

## Error handling

- [IMPL-ERR-001] - Diagnostic wording, wrapping and sensitive data in messages and structured fields
- [IMPL-ERR-002] - Do not wrap comprehensive ID parser errors with redundant context

<a name="impl-test-rules"></a>

## Testing

- [IMPL-TEST-001] - Update tests when implementation behavior changes
- [IMPL-TEST-002] - Select checks for the behavior being changed
- [IMPL-TEST-003] - Identify the provider feature change before selecting tests

<a name="impl-code-rules"></a>

## Code clarity

- [IMPL-CODE-001] - Required workaround explanations and discretionary comments
- [IMPL-CODE-002] - Avoid redundant lifecycle/provider logging by default
- [IMPL-CODE-003] - Use the provider revision's copyright policy

<!-- Contract Rule References -->

[IMPL-CODE-001]: ../rules/implementation/IMPL-CODE-001.md#impl-code-001
[IMPL-CODE-002]: ../rules/implementation/IMPL-CODE-002.md#impl-code-002
[IMPL-CODE-003]: ../rules/implementation/IMPL-CODE-003.md#impl-code-003
[IMPL-ERR-001]: ../rules/implementation/IMPL-ERR-001.md#impl-err-001
[IMPL-ERR-002]: ../rules/implementation/IMPL-ERR-002.md#impl-err-002
[IMPL-EVID-001]: ../rules/implementation/IMPL-EVID-001.md#impl-evid-001
[IMPL-EVID-002]: ../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-EVID-003]: ../rules/implementation/IMPL-EVID-003.md#impl-evid-003
[IMPL-PATCH-001]: ../rules/implementation/IMPL-PATCH-001.md#impl-patch-001
[IMPL-PATCH-002]: ../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-002]: ../rules/implementation/IMPL-SCHEMA-002.md#impl-schema-002
[IMPL-SCHEMA-003]: ../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-004]: ../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-005]: ../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-006]: ../rules/implementation/IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-006A]: ../rules/implementation/IMPL-SCHEMA-006A.md#impl-schema-006a
[IMPL-SCHEMA-006B]: ../rules/implementation/IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-SCHEMA-006C]: ../rules/implementation/IMPL-SCHEMA-006C.md#impl-schema-006c
[IMPL-SCHEMA-007]: ../rules/implementation/IMPL-SCHEMA-007.md#impl-schema-007
[IMPL-SCHEMA-008]: ../rules/implementation/IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-009]: ../rules/implementation/IMPL-SCHEMA-009.md#impl-schema-009
[IMPL-SCHEMA-009A]: ../rules/implementation/IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-SCHEMA-010]: ../rules/implementation/IMPL-SCHEMA-010.md#impl-schema-010
[IMPL-SCHEMA-011]: ../rules/implementation/IMPL-SCHEMA-011.md#impl-schema-011
[IMPL-SCHEMA-012]: ../rules/implementation/IMPL-SCHEMA-012.md#impl-schema-012
[IMPL-SCHEMA-013]: ../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-014]: ../rules/implementation/IMPL-SCHEMA-014.md#impl-schema-014
[IMPL-SCHEMA-015]: ../rules/implementation/IMPL-SCHEMA-015.md#impl-schema-015
[IMPL-SCHEMA-016]: ../rules/implementation/IMPL-SCHEMA-016.md#impl-schema-016
[IMPL-SCHEMA-017]: ../rules/implementation/IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-SCHEMA-018]: ../rules/implementation/IMPL-SCHEMA-018.md#impl-schema-018
[IMPL-SCHEMA-019]: ../rules/implementation/IMPL-SCHEMA-019.md#impl-schema-019
[IMPL-SCHEMA-020]: ../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-TEST-001]: ../rules/implementation/IMPL-TEST-001.md#impl-test-001
[IMPL-TEST-002]: ../rules/implementation/IMPL-TEST-002.md#impl-test-002
[IMPL-TEST-003]: ../rules/implementation/IMPL-TEST-003.md#impl-test-003
[IMPL-WF-001]: ../rules/implementation/IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001A]: ../rules/implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ../rules/implementation/IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001C]: ../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001D]: ../rules/implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-001E]: ../rules/implementation/IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002]: ../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../rules/implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-002B]: ../rules/implementation/IMPL-WF-002B.md#impl-wf-002b
[IMPL-WF-002C]: ../rules/implementation/IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002D]: ../rules/implementation/IMPL-WF-002D.md#impl-wf-002d
[IMPL-WF-002E]: ../rules/implementation/IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-002F]: ../rules/implementation/IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-002G]: ../rules/implementation/IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-002H]: ../rules/implementation/IMPL-WF-002H.md#impl-wf-002h
[IMPL-WF-003]: ../rules/implementation/IMPL-WF-003.md#impl-wf-003
[IMPL-WF-004]: ../rules/implementation/IMPL-WF-004.md#impl-wf-004
[IMPL-WF-004A]: ../rules/implementation/IMPL-WF-004A.md#impl-wf-004a
[IMPL-WF-005]: ../rules/implementation/IMPL-WF-005.md#impl-wf-005
[IMPL-WF-006]: ../rules/implementation/IMPL-WF-006.md#impl-wf-006
[IMPL-WF-006A]: ../rules/implementation/IMPL-WF-006A.md#impl-wf-006a
[IMPL-WF-007]: ../rules/implementation/IMPL-WF-007.md#impl-wf-007
[IMPL-WF-007A]: ../rules/implementation/IMPL-WF-007A.md#impl-wf-007a
[IMPL-WF-007B]: ../rules/implementation/IMPL-WF-007B.md#impl-wf-007b
[IMPL-WF-007C]: ../rules/implementation/IMPL-WF-007C.md#impl-wf-007c
[IMPL-WF-008]: ../rules/implementation/IMPL-WF-008.md#impl-wf-008
[IMPL-WF-009]: ../rules/implementation/IMPL-WF-009.md#impl-wf-009
[IMPL-WF-010]: ../rules/implementation/IMPL-WF-010.md#impl-wf-010
[IMPL-WF-011]: ../rules/implementation/IMPL-WF-011.md#impl-wf-011
[REVIEW-SCOPE-005]: ../rules/code-review/REVIEW-SCOPE-005.md#review-scope-005

<!-- IMPLEMENTATION-CONTRACT-EOF -->
