# Code Review Rule Reference

This document explains the rule IDs that appear in review output from this repository's Copilot review entry-point skills.

## Why These IDs Appear

The review entry-point skills use stable rule IDs so they can explain why a finding was reported without repeating the full contract text every time.

For example, a review might say:

`Scope Rules: REVIEW-SCOPE-005 was directly relevant because the change is under internal/**/*.go. REVIEW-SCOPE-001 was also relevant because the change affects user-visible source comments.`

That means:

- `REVIEW-SCOPE-005`: the entry-point skill applied the Go and acceptance-test-specific review rules because the changed file path matched `internal/**/*.go`.
- `REVIEW-SCOPE-001`: the entry-point skill also checked user-visible text quality because comments and other visible text are part of the review scope.

The IDs are there to make the review explainable and deterministic. They are references to the governing contract, not user actions you need to run manually.

## Where The Rules Live

The main contract files are:

- Generic code review contract: `.github/contracts/code-review.md`
- Generic review linter contract: `.github/contracts/review-linter.md`
- Advocate second-pass contract: `.github/contracts/review-advocate.md`
- Skeptic adversarial-pass contract: `.github/contracts/review-skeptic.md`
- Architect direction-pass contract: `.github/contracts/review-architect.md`
- Moderator synthesis-pass contract: `.github/contracts/review-moderator.md`
- Presentation render contract: `.github/contracts/review-presentation.md`
- PR description drafting contract: `.github/contracts/pr-description.md`
- Provider changelog contract: `.github/contracts/provider-changelog.md`
- Shared documentation rules: `.github/contracts/documentation-shared.md`
- Resource and upgrade rules: `.github/contracts/documentation.md`
- Function documentation rules: `.github/contracts/function-documentation.md`
- Standalone docs presentation contract: `.github/contracts/docs-review-presentation.md`
- Implementation contract: `.github/contracts/implementation.md`
- Testing contract: `.github/contracts/testing.md`

The entry-point skills, routed skills, and routing instructions consume those contracts:

- `/aztf-code-review-local-changes`
- `/aztf-code-review-committed-changes`
- `review-reviewer`
- `review-advocate`
- `review-skeptic`
- `review-architect`
- `review-moderator`
- `review-presentation`
- `review-coordinator`
- `/aztf-code-review-docs`
- `/aztf-draft-pr-description`
- `docs-writer`
- `function-docs-writer`
- `resource-implementation`
- `acceptance-testing`
- `unit-testing`
- `provider-changelog`
- `custom-poller-migration`

The `review-skeptic` and `review-architect` skills are workflow-governed intermediate passes.
The local and committed review entry-point skills invoke them after the primary review pass as governed intermediate passes.
They may add evidence-backed findings but do not emit standalone sections. All findings pass through moderation.

The `review-advocate` skill is the workflow's false-positive-defense commentary pass.
Both review entry-point skills invoke it after the architect and skeptic passes. It attaches evidence-backed defense notes to existing findings; an empty set is a no-op, not a skipped stage.

The `review-moderator` skill is the workflow's final moderation role.
The local and committed review entry-point skills route the full findings set through `review-moderator` after earlier finding-generation and commentary passes complete.

The `review-presentation` skill is the workflow's render-only presentation layer.
The local and committed review entry-point skills route the final frozen review data through `review-presentation` after moderation completes so both entry-point skills share one output template.

<a name="review-response"></a>

## How to respond to a review

| Section | What it means | Contributor action |
| --- | --- | --- |
| 🟢 Strengths | Evidence of a good implementation choice | No action needed. |
| 🔵 Observations | Optional improvements or preferences | Consider the suggestion. |
| 🤔 Concerns | A specific risk with a credible failure mechanism and potential consequence, not a proven defect | Follow **Recommended Investigation** and either address the risk or explain why the behavior is appropriate. |
| 🔴 Issues | Proven defects, mandatory violations or other explicitly blocking findings | Correct before merging. |

Only Issues block merge readiness. The overall assessment counts distinct visible Concerns after moderation, even alongside Issues. An empty Concerns section says `- None` without an investigation request.

For example, keeping a shared helper in one operation's file in a new split package may merit an Observation. If Create and Update independently normalize the same field, a change to just one copy could produce different requests. A Concern should identify both paths and ask whether their normalization must match. If the difference is intentional and supported, do not request consolidation. If the difference demonstrably causes drift, report the defect once as an Issue. See [REVIEW-CLASS-002C].

<a name="how-review-coverage-works"></a>

## How review coverage works

**The diff determines which changes a review can hold responsible. It does not limit the evidence needed to check them.**

For example, an SDK upgrade can change which subscription an unchanged Read uses. A build and tests that use only one subscription can pass in both versions. The review follows the caller into each version's request builder and compares the resulting requests and state. If the upgrade redirects the lookup, the finding belongs to the upgrade. An unrelated defect discovered along the way is not a regression in this change.

Conversely, if a test correctly uses the [standard cleanup checks][tests-cleanup], a limitation in the unchanged runner alone does not warrant a finding or a custom workaround. Under [IMPL-EVID-002], authoring and both Git reviews distinguish that case from a change that suppresses an error, bypasses a required check or leaves a test-created object without cleanup.

If a workaround departs from the standard pattern, explain the limitation and why the standard approach fails in a comment immediately above the code. Under [IMPL-CODE-001], a missing explanation or a comment that only describes the operation is an Issue. The fix is to explain the workaround, not to remove correct code. A different helper alone does not need justification.

The goal is to give human reviewers enough evidence to judge the change. A review should explain what the code does, distinguish a demonstrated defect from a risk that needs investigation and identify what could not be verified. It should not guess why the developer chose an implementation.

Local, committed and standalone documentation reviews check line citations against numbered text from the cited revision ([REVIEW-EVID-001]). A removed line belongs to the old version. When a line cannot be verified, the review identifies the relevant section or symbol and explains the limitation rather than guessing.

The `review-coordinator` skill is the workflow's deterministic coverage-routing layer.
The local and committed review entry-point skills route authoritative changed-file scope through `review-coordinator` before standards loading and finding drafting so active-file bias cannot decide the first review anchor.
That routing layer now produces a schema-backed internal coverage matrix via `.github/instructions/review-coverage-matrix.schema.json`, names unchanged overlap rows by explicit file path, builds the matrix before standards loading, validates completion after scoped standards load, and must complete before any routed review role can start.
The matrix now also carries explicit `emittedRecordIds` and `issueClassToRecordIds` fields, and the coordinator owns a post-review linkage-validation phase so the workflow can hard-stop if a reviewer noticed a concern but failed to serialize it into the shared handoff record set before architect, skeptic, advocate, or moderator begin.

The important architectural point is that these contract files are now the normative rule sources.

Local and committed reviews use the [shared index](../.github/contracts/code-review.md) to select the scope rule for their mode, then check the entire change and its affected callers. For example, both reviews check whether a changelog entry is required even if no entry changed. The [linter index](../.github/contracts/review-linter.md) separates reporting a skipped run from preparing and running the driver. Review roles select rules as their inputs become available. The [renderer](../.github/contracts/review-presentation.md) keeps one template and selects card formats from the frozen report.

Contracts own the rules behind citations such as `REVIEW-*`, `PRDESC-*`, `DOCS-*`, `IMPL-*`, and `TEST-*`. Documentation reviews read the applicable contract indexes and each selected [rule file](../.github/rules/documentation/) in full once. Cite the individual rule ID even when several rules share a file. The expected content matters even when absent: a missing import section still requires checking the accepted CLI input against the provider. [Worked examples](../.github/companions/documentation/) are for clarification only.

When implementation guidance applies, both Git reviews read the [implementation index](../.github/contracts/implementation.md) and verify each applicable [rule file](../.github/rules/implementation/) in full. Check [IMPL-CODE-003] for every in-scope file, even when no Go files changed. A header check alone does not trigger Go linting.

When testing guidance applies, both reviews read the [testing index](../.github/contracts/testing.md) and each applicable [rule](../.github/rules/testing/) in full. Select by behavior even without a test diff. For example, a change confined to a setup helper can require checking an Azure polling deadline without a provider feature change.

Keep the specific guide requirements in [REVIEW-SCOPE-005]. Otherwise consult [implementation](../.github/companions/implementation/) and [testing](../.github/companions/testing/) examples only for clarification. A reviewer checking a polling deadline can consult the [callback example][tests-client-setup] without loading unrelated migration or identity examples. Verify each selected guide in full before use. Missing provider evidence remains unknown.

In practice, that means:

- contract files define the stable rule IDs and the governing requirements
- skills consume those contracts during audits and authoring flows
- companion guides help the model apply those rules correctly without acting as a second authority layer

## How To Read A Rule ID

Rule IDs follow a stable format:

`PREFIX-AREA-NUMBER`

Examples:

- `REVIEW-SCOPE-005`
- `REVIEW-LINT-002C`
- `PRDESC-TITLE-001`
- `DOCS-ARG-001`
- `IMPL-PATCH-001`
- `TEST-PATTERN-002`

The parts mean:

- `REVIEW`, `PRDESC`, `DOCS`, `IMPL`, or `TEST`: which contract the rule came from
- `AREA`: the category of rule
- `NUMBER`: the specific rule inside that category

Some contract rules also include provenance labels to clarify where the rule came from:

- `Published upstream standard`: documented upstream
- `Inferred maintainer convention`: derived from factual maintainer review behavior
- `Local safeguard`: added by this repository to keep audits and edits deterministic

Those provenance notes matter because not every useful rule is written down in upstream contributor docs.

## `REVIEW-*` Rule Areas

These IDs come from `.github/contracts/code-review.md` and are used by the local and committed review entry-point skills.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `REVIEW-EVID-*` | Evidence and verification | The review had to prove the claim from the diff, code, docs, or tool output instead of guessing |
| `REVIEW-CLASS-*` | Finding classification | How Issues, Concerns and Observations differ from one another and from positive feedback |
| `REVIEW-COORD-*` | Deterministic coverage routing | Which files, lifecycle windows, overlap surfaces, and mandatory issue-class checks had to be inspected before findings could freeze |
| `REVIEW-HANDOFF-*` | Intermediate finding handoff | How routed review roles exchange immutable findings before final output is frozen |
| `REVIEW-FILE-*` | File handling and scope coverage | Which changed files had to be considered and how they were classified |
| `REVIEW-SCOPE-*` | File-type-specific review coverage | Which extra checks applied because of the file type or content |
| `REVIEW-TEST-*` | Acceptance-test review guidance | How embedded Terraform, ImportStep, or requires-import patterns were evaluated |
| `REVIEW-OBS-*` | Observation-only design guidance | Non-blocking design preferences that should not automatically become Issues |
| `REVIEW-LINT-*` | `azproviderlint` behavior | How the linter should be run, interpreted, and surfaced in review output |
| `REVIEW-OUT-*` | Output semantics | How the final review should be structured and worded |

## Common `REVIEW-*` Examples

### `REVIEW-SCOPE-001`

This means the review checked user-visible text quality. It commonly applies to:

- Comments
- README changes
- Prompt text
- Installer help text
- End-user error messages

### `REVIEW-SCOPE-004`

This means the review applied AI-customization-file checks because the change touched files such as:

- `.github/prompts/**`
- `.github/instructions/**`
- `.github/contracts/**`
- `.github/rules/**`
- `.github/companions/**`
- `.github/skills/**`

It usually signals that the reviewer checked determinism, precedence, and alignment with shared contracts.

### `REVIEW-SCOPE-004A` and `REVIEW-SCOPE-004B`

Local and committed reviews check reference pages and migration guidance separately. A Go-only change can require both. Reviewers use [DOCS-DEPR-004] to locate the guide for the affected major in the reviewed snapshot, not just the newest or changed guide. An accurate existing entry needs no duplicate. A deprecation-only change can require an upgrade entry without requiring a provider changelog entry.

### `REVIEW-FILE-004`

This means the review applied the committed-review PR-scope rules.

In practice, the review should:

- use authoritative PR scope instead of drifting into unrelated branch-only commits
- read changed lines from the PR patch and surrounding code from the matching local commit; a complete PR patch does not require the base commit in your clone
- treat an explicit PR number as a prompt to try a direct shell-native HTTPS PR-files request first
- prefer a JSON-returning HTTPS request shape for PR files, and never treat terminal spill banners or saved-output wrapper text as the JSON payload itself
- ignore summary-only PR metadata, browser links, and forbidden spill-file paths as non-authoritative initial scope, including saved-output artifacts under `workspaceStorage` or `chat-session-resources`; once authoritative PR scope is already established from an allowed source, a current-run transient transport artifact may still be used as a buffer without becoming a new source of truth
- avoid automatic `gh api` fallback and use `gh` only when the user explicitly asks for it
- fail closed with a specific file-availability error when authoritative PR scope names a non-deleted changed file that is missing from the local committed checkout, instead of degrading that condition into a generic coverage-matrix failure

### `REVIEW-EVID-011`

Reviews stop if required toolkit guidance cannot be read completely or its final marker does not match. Only the guides selected for the change are required. Your repository's own contributor instructions do not need toolkit markers.

### `REVIEW-SCOPE-005`

This means the review applied Go/provider-specific guidance because the change touched:

- `internal/**/*.go`
- `internal/**/*_test.go`

It is the rule that tells the auditor to load the scoped Go instructions and skills instead of relying only on the generic review contract.

Under [IMPL-EVID-002], authoring and both review modes check whether a nearby example fits the target operation. For example, `IMPL-SCHEMA-004` compares the [full SDK enum and supported subset][schema-enums] even without a default. Reviewers flag a validator that admits an unsupported choice or drops a supported one. Extra SDK values alone merit at most a factual Observation, not a request to expand or justify the subset.

Under [IMPL-SCHEMA-007], an approved API version does not authorize a new preview field. Both reviews flag confirmed preview-only exposure without approval for that use, including computed outputs. Unknown status alone is not an Issue.

For managed arguments, `IMPL-SCHEMA-020` distinguishes an invalid configuration from a valid change that requires [replacement][impl-replacement]. Reviewers check both directions: a feature that cannot be disabled in place might still support enabling it without recreation.

Reviewers check [which Update method Terraform can call][impl-update-support]. A pointer can implement Update while the registered value does not. With an `Optional` + `Computed` argument, validation can pass and an explicit change can still fail at apply. Conversely, a working existing receiver needs no extra assertion. Removing the last mutable input can leave an Update method the SDK rejects.

For [public field names][schema-names], both reviews apply `IMPL-SCHEMA-014` per Terraform surface and path. A new reference to `azurerm_lb` uses `load_balancer_id`, not `lb_id` or `loadbalancer_id`. Report one naming Issue under `REVIEW-SCOPE-005E`, not a second finding for the same spelling. A shipped `loadbalancer_id` stays unchanged. A new replacement block uses `virtual_machine_size` even if the deprecated field used `vm_sizes`. A Go or SDK name alone is not a public field.

For [durations and sizes][schema-consistency], `IMPL-SCHEMA-014` guides new names, not retroactive renames. Under `IMPL-SCHEMA-003`, reviewers compare the validator with the target operation's accepted values in Terraform units. Two fields measured in seconds can have different limits. An undocumented maximum does not prove that every larger value is valid.

Under [IMPL-SCHEMA-008], authoring and both review modes check for missing conversions even when only an SDK enum validator changes. Exposing an omission-equivalent `None` on a new argument is an Issue. Preserve a distinct choice, a supported legacy input, or a computed-only result. The [worked examples][schema-none-conversion] show when disabling a feature preserves its other settings.

For [optional Create values][impl-create-presence], `IMPL-SCHEMA-001` distinguishes a service-selected default from an explicit `false`, `0` or empty string. Overriding the service on omission or dropping a supported setting is an Issue. An intentional schema default or an equivalent presence check is not.

For [optional nested blocks][schema-capabilities], `IMPL-SCHEMA-010` distinguishes an omitted block, an empty block, and a configured `false`. A required parent field does not validate a child block. Reviewers also check whether a change to the parent or tier alone could silently discard a requested setting.

Both reviews flag a [new single-property wrapper][azure-flatten-example] under `IMPL-SCHEMA-011` when the property belongs directly on the parent. If the service team confirmed more fields are coming, keep the block and document that confirmation in the schema. A missing comment is an Issue, not a reason to flatten the block. An independent switch and its settings are two inputs. This check does not require rewriting shipped paths or collapsing repeated blocks.

For [portal-required inputs][schema-portal], both reviews apply `IMPL-SCHEMA-012` to the affected configuration. A successful Create that leaves no usable workers is not evidence that the count can be optional. Conversely, a portal marker alone does not justify breaking existing configurations or requiring an input in every mode.

For [new SKU configuration][schema-sku], `IMPL-SCHEMA-015` makes the recommended shapes mandatory in this toolkit. Both reviews accept no input for a fixed SKU, a `sku` argument for one input and a singleton `sku` block for multiple inputs. An optional capacity counts; a computed family does not. Report a proven mismatch as an Issue, not a naming preference. Preserve shipped paths and accept documented technical exceptions.

For [path inputs][security-paths], reviewers distinguish a local upload, a remote name, and a file that must stay inside a designated directory. `IMPL-SCHEMA-001` applies to the actual operation, not the field name.

For [encryption and TLS][security-encryption], reviewers check each setting against the target operation. A key change must not reset an independent encryption layer. Reviewers check whether a new default would replace existing resources and distinguish deployment policy from provider requirements.

For [network inputs][security-network], reviewers compare URI schemes, address formats, and port ranges with what each field supports. A broad source prefix can belong to a deny rule. Reviewers check that the provider preserves the configured match and action rather than treating the prefix alone as an access grant.

For [location and data placement][security-residency], reviewers check replication and backup settings independently of the deployment location. Normalizing a region name does not establish where every copy of the data resides.

For [compliance controls][security-compliance-checks], reviewers check the actual prerequisites and the scope of reported results. Mapping a pending assessment to a pass is a defect. Selecting a standard in a security profile is not proof of compliance.

For [sensitive fields][schema-sensitive], `IMPL-SCHEMA-017` distinguishes Terraform display redaction from write-only inputs. A computed connection string can be sensitive and still belong in state. Reviewers check [errors and logs][security-sensitive-data] separately under `IMPL-ERR-001` and describe the affected path without reproducing the value.

Reviews check two independent requirements for each new ordinary managed resource or data source: the [AzureRM Typed SDK][impl-model] (`IMPL-WF-001`) and the [per-resource package layout][impl-typed-resource] (`IMPL-WF-001B`). Violating either is an Issue. A [new data source][impl-data-sources] shares the matching resource package or gets its own package without a managed resource. Packaged maintenance preserves both SDK and layout.

Both modes block newly introduced flat implementations regardless of PR age and check the [destination of a managed resource conversion][migration-registration]. Leaving a converted receiver at the service root violates toolkit policy. Service-root registration is valid: follow the entry to the factory or receiver. Do not blame the change for historical placement. State any excluded coverage and continue reviewing supported changes and affected callers.

For a verified flat managed resource, recommend `/aztf-migrate azurerm_example layout only` using its actual Terraform name if the contribution predates the service move. Do not decide eligibility or suggest the command for a data source. A layout-only move preserves the existing Terraform SDK.

For new typed managed resources, conversions and flat typed moves, both reviews check the [split layout][impl-typed-resource] under `IMPL-WF-001E`. Even a small resource places its own root and nested state models before `ModelObject()` in `r_models.go`. A misplaced declaration is a toolkit policy Issue, not a claim that HashiCorp forbids smaller layouts or that Terraform state changed. Ordinary maintenance does not require reorganizing existing declarations.

The [resource migration contract](../.github/contracts/resource-migration.md) governs the migration executor only. Neither review mode uses `MIG-*` to require a contributor to run a command, produce a baseline or attach a migration report. Reviewers compare the actual implementations under the shared rules.

When a PR **moves the resource itself**, the [before-and-after review walkthrough][migration-package-move] shows what to compare: a preserved validator in a different file is not a finding; losing its constraint is.

For new ordinary typed managed resources and explicit Typed SDK conversions, [IMPL-WF-001C] requires a tagged model. Both reviews check [Create decoding][impl-create-inputs] and [Update decoding][impl-update-inputs] independently. Missing or discarded decoding of ordinary inputs or continuing after a decode error is a blocking Issue under this toolkit rule. A shared decoder or an Update-only model counts. Using `GetChange` to compare tiers does not replace the decoded tier sent to the API. Routine maintenance and layout moves do not require a retrofit.

New and converted [typed data sources][impl-data-source-inputs] follow the same model rule for Read. Check the lookup's own arguments and exported attributes, not the managed resource's field list. A misspelled tag that silently changes the lookup target or a declared output lost before state is written is blocking. A deliberately smaller schema, a partial model with a separate output writer or a lookup with no arguments to decode is valid.

Authoring and both review modes use [IMPL-WF-001C] to identify one owner for equivalent behavior. The [mapping examples][impl-mapping] show why a typed resource can use a raw Plugin SDK helper for one field. Reviewers check whether the final state preserves the value, not whether a helper uses `any` or `interface{}`.

Both reviews check [collection bounds][schema-cardinality] under `IMPL-SCHEMA-009` independently of the collection type. For example, `Required` alone permits an empty list of strings. If the API requires at least one, use `MinItems: 1`. The Plugin SDK rejects both bounds on computed-only outputs.

For [new collection fields][schema-collections], the toolkit prefers `TypeList` under `IMPL-SCHEMA-009A`. Use `TypeSet` only when the field needs set semantics. This is a toolkit safeguard, not a HashiCorp mandate or a reason to migrate existing sets.

When both types would meet the requirements of a newly submitted list, expect a non-blocking Observation explaining the choice. For example: “A set could represent these unique names. Keeping the list preserves the submitted sequence in state because the service returns it unchanged.” This does not request a switch. If order or duplicates must be preserved, the set is not a viable alternative and the comparison does not apply.

For [expansion][impl-collections] and [flattening][impl-flatten], follow shared helpers to the serialized request and final Terraform state for each affected caller. Losing an element, mixing up its children or changing required order is blocking even when the count looks right. Two blocks can also collapse into one after set hashing. Valid deduplication, equivalent empty results and required filtering or sorting are not defects.

The [helper filenames][impl-helpers] are toolkit conventions for new split packages and explicit layout migrations, not upstream merge requirements or a reason to rearrange existing files during maintenance.

For migrations, `IMPL-WF-001A` distinguishes routine maintenance from an explicit conversion. `IMPL-SCHEMA-018` covers upgrading persisted state, and `IMPL-SCHEMA-019` covers preserving current behavior during a next-major transition. Their test requirements live in `TEST-PATTERN-013` and `TEST-PATTERN-014`; the [migration guide](../.github/companions/implementation/migration-guide.md) provides examples rather than additional review rules.

For a [renamed argument][schema-feature-flags] available under both names today, reviewers check that the replacement works **before** the major release as well as after it. They trace which value reaches the request and returns on refresh, including explicit `false`, and check that the compatibility configuration switches names instead of skipping the test.

Both reviews apply [IMPL-WF-007] and the timeout rule for the registered implementation, even without a poller. A missing or nonpositive required default or a proven bypass of the effective deadline or cancellation is a blocking Issue. A shorter prerequisite check derived from the operation context is valid. Reapplying the default to the whole operation can cut a longer user override short.

For [untyped managed Create][impl-untyped-create-timeout], [IMPL-WF-007B] checks which timeout reaches the request. Equal defaults can hide an Update timeout used for Create. Compare distinct overrides, credit a shared selector that selects Create and check that the caller releases the context. Readiness checks use the remaining Create time. The explicit lifecycle Read may use its own Read timeout.

For typed managed [Create][impl-create-timeout], [Read][impl-read-timeout], [Delete][impl-delete-timeout] and supported [Update][impl-update-timeout], [IMPL-WF-007A] checks the effective resource function and wrapper. An omitted timeout becomes zero.

Check the Delete default even for state-only release. A successful destroy can use a saved timeout that masks a missing default. A saved duration need not match the current default. Each detach, purge or cleanup step shares the remaining Delete time.

The ordinary 30-minute Create and Update defaults are not universal limits. The provider test **does** reject managed Read defaults above five minutes unless the registered type has an explicit exception. An unapproved longer default is blocking; a user's 12-minute Read override is not. Check standalone refresh separately: the typed wrapper's Read after Create or Update uses the remaining write deadline and can succeed even when the Read default is zero.

For [typed data sources][impl-data-source-timeout], five minutes is the ordinary default, not a ceiling. Under [IMPL-WF-007C], both reviews check the declared duration separately from the deadline and cancellation supplied to Read. Losing the default in a factory or detaching a later page from the caller is blocking. An unchanged SDK dispatch limitation is not a defect in the lookup.

For [typed Update][impl-update-completion] and [typed Delete][impl-delete-completion], both reviews check each generated operation even when the diff shows no poller. HTTP 200 on Update or 204 on Delete can accompany a completed result or a response that still needs polling. Discarding a required poller before dependent work, automatic Read or state removal is a blocking Issue. A synchronous operation, a helper that waits internally or equivalent explicit polling is valid.

For changed polling paths, `REVIEW-COORD-004` applies [IMPL-WF-007]. Both review modes check how the developer implements a wait. The SDK can report success before the service is [ready for use][impl-create-readiness]. Checking the same status again is not a defect, and another resource's wait does not make one mandatory. Report proven failures such as replaying an accepted write to check status, ignoring cancellation or swallowing a polling error.

For [diagnostics][errors-operation], reviewers trace the request, wait or internal failure to the final message (`IMPL-ERR-001`, `IMPL-ERR-002`). A missing required deadline is different from an expired one. An ID parser can already supply the necessary context. Runtime evidence must identify [which provider ran][troubleshoot-provider] before attributing a symptom to a build (`IMPL-EVID-003`); review does not run the provider.

For [parallel work and batching][perf-parallelism], `IMPL-WF-011` checks ordering, cancellation and failure delivery inside a provider operation. Limiting workers in each call does not serialize competing acceptance tests (`REVIEW-TEST-008`).

For [cached lookups][perf-caching], `IMPL-WF-008` distinguishes reusing a client or a single response from skipping a required observation. Reviewers check whether a cache hit could hide a change, report a deleted object as present, or count one successful poll more than once.

For [resource dependencies][perf-dependencies], `IMPL-WF-009` distinguishes Terraform's creation and destruction order, determined by references and `depends_on`, from the provider's ordering of API requests. Both review modes check whether a failed prerequisite stops dependent work.

For [shared parent properties][impl-associations], both modes inspect the parent and standalone resource even if only one changed. If an association exclusively manages membership, adding a configurable membership list to the parent is a blocking Issue. Reading the list from Azure, preserving it in a PUT or exposing it as a computed-only output does not give the parent control. Tests can verify the exact member in Azure without a parent schema field.

A parent edit must not undo a detach, and removing one membership must not clear its siblings. Review respects supported inline and standalone alternatives and designs where the parent establishes a link that the association verifies and later removes. The `_association` suffix alone does not establish ownership.

For a new or redesigned inline relationship, reviews also consider the [resource boundary][schema-boundary]. If a separate association would let a team manage access without administering either endpoint, for example, expect one non-blocking Observation explaining that benefit. A reference alone does not warrant a suggestion. A concrete unresolved risk calls for a Concern; a proven ownership violation is an Issue, not a request to redesign the schema.

For [pagination and streaming][perf-memory], `IMPL-WF-010` checks for lost results, hidden errors on later pages, and requests made with an already cancelled context. A Terraform List can deliver items one at a time even when the Azure client has already fetched every page.

Both review modes track [raw configuration and plan reads][IMPL-SCHEMA-013] as `raw-config-safety`, even when only a helper changed or `AZR013` reports nothing. A known list can establish that a block exists without making a nested string safe to extract. The provider team's restriction on experimental metadata helpers does not apply to direct Plugin SDK diff methods.

### `REVIEW-SCOPE-005B`

For a new [Action][impl-actions], both review modes check the invocation tests, their Terraform version gate and the reference page. Missing tests or documentation block review. Check the factory, public name and configured receiver separately under `REVIEW-SCOPE-005J`.

[IMPL-WF-004A] names new packages after the Terraform type without `azurerm_`, preserving word order. A mismatch alone gets a non-blocking Observation recommending the matching package name. This is a toolkit convention, not a HashiCorp naming requirement. Leave existing packages alone. An incorrect or duplicate public type is a registration Issue, not a reason to rename a package.

For a new [provider-defined function][impl-functions], [IMPL-WF-005] distinguishes the implementation filename from the public name. A filename mismatch alone gets a non-blocking Observation only for new functions. Missing documentation or Terraform unit coverage blocks review even if the factory is also missing.

For a new function with inputs, the toolkit requires both function descriptions to start with `Takes <inputs> and <operation or result>.` Report one policy Issue on the definition, not another for matching page text. This is not a HashiCorp mandate. Do not impose the opening on a parameterless function or rewrite an existing function just because its page is new.

Contributors update [function documentation][docs-functions] manually. Compare the page and any existing `.tf` examples independently with the registered function, even if only one changed. A stale signature or incorrect object member type blocks review. A missing `.tf` counterpart or different valid example does not. Current pages omit the old runtime note and need no `Return Type` for a scalar.

The toolkit uses `hcl` for configuration on both current and legacy function pages, even where upstream examples use `terraform`. This extends the resource and data source standard. Report an incorrect label once under `DOCS-EX-001`, not as a defect in the function call. Signatures use `text`; standalone `.tf` files have no Markdown fences.

### `REVIEW-SCOPE-005C`

Local and committed reviews [check List support][impl-list-support] per new managed resource, even before a PR exists. A confirmed maintainer exception covers only the applicable omission. Otherwise:

- **Issue:** A parent-scoped API lists the managed objects, but the List is missing. Implement and register it with query tests and documentation.
- **Observation:** The API only reads one fixed configuration and lists parents, not configurations. Recommend explaining that limitation in the PR and requesting an exception from HashiCorp. Missing labels do not block the review.
- **Concern:** The List is missing and it is unclear whether a collection includes this type. Investigate the returned IDs and scope before prescribing a change.

Only Issues block the toolkit's verdict. A missing List does not excuse missing Resource Identity. A supplied List with the wrong [managed parent][impl-list-binding] is a defect under `REVIEW-SCOPE-005J`, not an exception candidate.

### `REVIEW-SCOPE-005F`

Both reviews trace [changes in the same plan][impl-update-sequence] through the last write. Switching between conflicting inputs can remove one and set the other. A branch that skips either change, or a later request that restores an earlier value, is a blocking Issue. An early return is valid when no work remains. Separate requests can be necessary, and reusing a payload is valid when it preserves the earlier result.

### `REVIEW-SCOPE-005H`

Both reviews check [provider feature coverage][tests-feature-flags]. New settings need configuration tests and a resource test showing their effect. For a change to an existing feature, reviewers look for a safe way to distinguish the changed behavior from the default and credit shared tests that already do so. Routine use of the standard overwrite guard or early-ID callback does not require a separate test per resource. A successful import cannot prove when Create saved the ID.

### `REVIEW-SCOPE-005I`

Local and committed reviews check [update method selection][IMPL-PATCH-002] and removal behavior under `patch-residual-state`. A suitable PUT is the default. A PATCH needs both a supported reason and an explanation above the request. Reviewers check what happens when a value is removed, not just when it is set.

Create and Update can share an expander or SDK operation without sharing lifecycle logic. Reviewers trace [grouped changes][impl-update-changes] to individual assignments. If only `size` changes, copying an ignored `owner` from the decoded plan can overwrite a newer value returned by GET. The grouped check itself is not the defect.

Reviewers check the [completed request][impl-update-payload]. Preallocating required PATCH structures or building a writable PUT model from retrieved fields is valid. An empty object is a problem if it replaces required remote values or the endpoint treats it as a reset during an unrelated edit.

A proven policy violation is an Issue even without a live failure. A specific risk with an unresolved consequence is a Concern. The availability of a second SDK method alone warrants neither. See the [worked examples][azure-update-method].

### `REVIEW-SCOPE-005J`

Local and committed reviews check three paths independently:

- **Provider exposure:** Follow the [registration][impl-registration] from the provider to the actual operation. A [first typed lookup][impl-existing-service] is unreachable if only the untyped service list returns its service. Generated typed membership counts. An Action factory in a service registered only for typed resources is unreachable. A service in several collections is not itself a duplicate.
- **Migration:** Check [both untyped maps][migration-registration] across supported modes. Dropping a still-supported type blocks review: restore the missing entry. Once the last untyped type is converted, retaining the service in `SupportedUntypedServices()` is a blocking toolkit policy violation, even if the provider still starts. Check that existing Lists use the migrated parent.
- **Generation:** Compare [inputs and outputs][impl-generation] without running generation, including `make gencheck`, which rewrites files. Losing a required directive or introducing a stale output blocks review. An existing issue-label prefix can cover a new name without a file change. If the generator owner is unknown, report the limitation instead of guessing.
- **Azure client:** Trace the [configured operation client][impl-clients] through its generated accessor and getter to the handwritten or generated builder. A getter can return an uninitialized field. Check the endpoint, authorizer and construction errors, not whether the helper is named `From` or `AutoFrom`. A typed Terraform resource can use an ineligible Azure SDK, and a shared helper can introduce a prohibited aggregate client import. Kermit and the legacy Microsoft SDK both use autorest. Neither an autorest import nor Kermit use alone proves an SDK violation.
- **List behavior:** Compare [query scope][impl-list-scope] with the enumeration API. For new Lists and retrofits, check the base query with required parents and a narrowed query when supported. A required parent is not an optional filter. Registration alone does not prove correct filtering, identity or state.
- **Specialized test coverage:** Both reviews check [List queries, ephemeral results, Action triggers and function outputs][tests-specialized] when applicable, even without a test diff. A valid registration alone does not exercise the operation.

For an [ephemeral factory][impl-ephemeral], compare the `Metadata` name with other ephemeral registrations, not managed resources or data sources. A valid name does not prove that `Configure` sets the client on the receiver used by `Open`.

Both reviews flag a newly introduced service-root ephemeral implementation or [misplaced test][tests-specialized], even in a test-only change. Check the owning resource package or [shared sequential suite][tests-sequential], not the filename. A misplaced test is not also missing. Service-root registration remains valid. Managed resource migration does not apply to ephemeral resources.

The provider's `Functions()` registers function factories directly. Compare the unqualified `Metadata` name with the intended call and other function names. Check that `Run` honors the ordered arguments and return type in `Definition`, propagates errors and does not depend on a configured provider or external state.

For [new services][impl-new-service], distinguish registration for CI, API onboarding and the subsequent feature PR. An empty registration can enable TeamCity without exposing an operation. Check the generated service mapping even then; a handwritten override is only needed when the defaults do not fit.

`companion-completeness` tracks registration and client checks. `identity-list-docs-tests` tracks query behavior. Neither check replaces the other uses of those classes.

### `REVIEW-SCOPE-007`

Every successful local and committed review shows **PROVIDER CHANGELOG** between **STANDARDS CHECK** and **AZPROVIDERLINT**. The [provider changelog contract](../.github/contracts/provider-changelog.md) applies to the whole change. User-facing fixes and new functionality need an entry with or without tests. Testing-only changes, including test additions and helper maintenance, do not.

| Status | What the reviewer verified |
| --- | --- |
| Compliant | The required `.changelog/<PR number>.hcl` matches the confirmed PR and every block is valid. |
| Not required | The change is exempt. Without an entry, only the reason and status appear. A voluntary numbered entry still needs to pass validation. |
| Valid placeholder | No PR has been opened and `.changelog/0.hcl` is valid. |
| Unverified | A necessary fact remains unknown after inspection. An unknown PR number does not establish pre-PR status. |
| Non-compliant | A proven omission, wrong filename, or invalid entry appears in **ISSUES**, even if another check remains unresolved. A rename is not a second omission. |

A local review checks earlier branch commits before reporting an omission. An entry outside the incremental diff establishes presence, not validated contents. A committed review ignores working-tree-only entries. Neither review edits files or invokes the changelog writer.

For changed entries, reviews check each block independently against the reviewed provider revision's type definitions and wording conventions. Preserve required titles and prefixes when checking prose. Two blocks of the same type can both be valid; a valid block does not excuse a malformed sibling. See the [companion guide](../.github/companions/provider-changelog/provider-changelog.md) for worked examples.

### `REVIEW-COORD-*`

These rules explain how the review stays deterministic before findings are drafted.

In practice, they require the workflow to:

- build a deterministic coverage matrix before findings freeze
- represent that matrix as a schema-backed internal artifact rather than prose intent alone
- load the coverage-matrix schema explicitly before building the matrix
- sort changed implementation surfaces lexically instead of anchoring on the active editor file
- inspect applicable lifecycle windows in the order defined by `REVIEW-COORD-002`, using List, Open, Invoke or Run for the corresponding specialized surface instead of managed CRUD
- scan unchanged sibling ownership surfaces when a PR adds a new resource that can overlap an older management surface, and materialize those overlap surfaces as explicit file-path rows
- start new or materially changed variant-constrained ownership reviews with ownership-boundary and lifecycle-symmetry checks before secondary polish findings such as metadata filtering or test-shape completeness
- build the matrix early but validate standards-dependent completion only after the relevant scoped guidance is loaded
- model issue-class completion explicitly, including not-applicable issue classes, instead of inferring that state only from prose
- account for `raw-config-safety` and `default-mapping` independently on each changed AzureRM Go implementation row and across the review. Record compliant paths, explain inapplicable checks, and link each distinct finding before routing onward
- treat the router validation sub-phase as the canonical completion gate rather than relying on orchestration prose alone
- block architect, skeptic, advocate, and moderator routing until the coverage matrix is complete
- fail closed if an evidence-backed concern was discovered but no structured handoff record ID was emitted for it before routed roles begin
- emit and link a structured handoff record immediately when a mandatory issue-class check yields an evidence-backed concern, instead of relying on later bulk serialization
- keep the shared review contract as the full authority for that immediate-emission and linkage-validation behavior, with entry-point skills and the coordinator invoking the relevant rule IDs instead of restating the full rule text independently
- keep ownership-boundary, lifecycle-symmetry, PATCH-or-residual-state, and optional-state-drift concerns as separate findings when current-run evidence supports each one on the same new-resource PR
- distinguish optional Observations from Concerns requiring investigation under `REVIEW-CLASS-002C`; retain blocking findings in Issues
- complete mandatory issue-class checks, such as ownership overlap, destructive-path gating symmetry, PATCH or residual-state review, and hidden or provider-induced drift, before final output is emitted
- check the [applicable scenarios][tests-scenarios] for each new managed resource or materially new managed mode, even without a test diff. For maintenance, focus on changed behavior rather than unrelated omissions
- when changed reference docs are in scope, treat evidence-backed docs example correctness under exact `DOCS-*` rules as a mandatory issue class that must stay visible when current-run evidence proves a real docs problem
- surface any evidence-backed concern found in those required checks at the justified classification instead of silently dropping it just because another blocking issue was found first
- validate file-reference policy against the assistant-emitted markdown body the workflow owns, not against any later VS Code or Copilot client href rewriting
- under `REVIEW-TEST-001`, distinguish [managed-resource existence and import checks][tests-round-trip] from [explicit checks of read-only data source results][tests-lookup]. A successful import can reproduce the same incorrect value after an update
- for new or materially changed lookups, inspect coverage even without a test diff. A new lookup needs a minimum-input test even when its managed setup populates many values. A filtered test can miss a broken unfiltered lookup, and a correct count can hide wrong members. Both reviews block proven gaps in the affected coverage, not unrelated omissions or presumed Read defects
- for [independent detachment or configuration reset][tests-detach], check that only the standalone resource leaves Terraform state. Before teardown or reapplication, verify the link is gone or the non-default setting has returned to the promised default or inheritance in Azure. The same parent, underlying object and unrelated configuration must survive where applicable. A gap in these checks does not establish a Delete defect or require a separate scenario for every resource
- for a [standalone refresh regression][tests-refresh], check what the test observes after refresh. An apply assertion can pass before Read loses a value, and import can agree with the resulting state. Credit equivalent coverage without requiring a separate refresh step in every test
- for [Optional + Computed arguments][schema-optional-computed], distinguish a planned reset from intentional retention and explicit clearing. For a new or changed reset, inspect focused coverage even without a test diff. Check the initial default, configured values and restored default after removing only that argument. Import agreement alone can hide a retained value
- for [replacement tests][tests-replacement], verify the planned action for the tested resource on the triggering step. A runner that allows replacement does not prove it occurred, and a non-empty plan can reflect an unrelated change
- for [in-place updates][tests-in-place], check what actually changes on the tested resource. The ordinary guard excludes replacement, not a no-op. An update to tags does not prove an ignored description changed. Credit effective combined tests without requiring a separate test or action assertion for each field
- under `REVIEW-TEST-002`, verify that [duplicate creation][tests-requires-import] keeps the original resource managed and targets the same Azure object from another Terraform address. Check the expected conflict separately: the standard matcher checks the Terraform type, not the Azure ID
- under `REVIEW-TEST-002A`, verify [required inputs only][tests-basic] in `basic`. Credit [complete Create][tests-complete] at the start of an update test, not a full configuration reached only through Update. Keep proven gaps in the applicable minimum matrix visible at least as observations. Disclose uncertainty rather than guessing what Azure permits

### `REVIEW-TEST-004`

Local and committed reviews summarize [what a unit test proves][tests-unit] in **STANDARDS CHECK**, without implying that tests ran. Findings stay in **OBSERVATIONS**, **CONCERNS**, or **ISSUES**. Reviewers distinguish SDK helpers and short inline checks from complex provider logic that needs focused coverage, even when no test file changed. For a new unit test, reviewers check the reason given in the test file. A rationale does not justify retesting SDK diagnostics, restating the schema or replaying hardcoded API bodies through mocked CRUD clients.

### `REVIEW-TEST-005`

Reviewers compare [acceptance prerequisites][security-environment] with the runner without inspecting credentials. Missing global settings fail the framework check. For new optional checks, use [receiver methods][tests-precheck] rather than repeated inline checks. A specialized helper calls the common `preCheck` first, so a missing extra input skips only the cases that need it. Unrelated maintenance does not require rewriting equivalent existing checks.

Local and committed reviews acknowledge [automatic teardown][tests-cleanup] in **Standards Check**, not as a request for manual cleanup. A justified exception is not a finding. An unclear cleanup path for a callback-created object or an unexplained skip that could mask a surviving object is a **Concern**. Evidence that an object will be left behind is an **Issue**. Skipping verification does not skip Terraform destroy.

### `REVIEW-TEST-006`

For [hand-built acceptance tests][tests-runners], local and committed reviews check which runner starts the local AzureRM provider. On revisions with framework wrappers, a direct library call can bypass test-specific setup. The correction preserves parallel or non-parallel execution, version checks and extra providers such as `echo`. Existing `TestData` runners and provider-function unit tests do not need conversion.

### `REVIEW-TEST-007`

For [write-only alternatives][schema-write-only], both reviews check whether omitting both inputs is valid in each mode. They check [creation, rotation and both directions of switching][tests-write-only] even when only the implementation changed. A resource without an ordinary input has no source switches to test. A fresh import may not know the local version; losing it during refresh is a different problem.

Both reviews follow the version change through to the request. Changing a sibling can make a new write-only value available without requesting rotation. Removing the whole block can change the version while making its child path unavailable. Unintended rotation or a failed removal is a blocking Issue. A validation read or verified resubmission that cannot rotate the value is not.

### `REVIEW-TEST-008`

Both reviews respect the developer's choice to serialize tests without asking for a quota or other rationale. They trace the [shared suite][tests-sequential] through its registrations and runners. A child can be missed if it is unexported but not registered, run twice if it is also a top-level test, or reintroduce parallel execution through its runner. Tests competing for a verified limit belong together because separate packages can run concurrently.

### `REVIEW-TEST-009`

Reviewers distinguish [rolling comparisons][tests-rolling] from [pinned state migration tests][tests-migrations]. They check which provider runs each step, whether a skip is justified and whether each migration path starts from the required old state. For an import-only path, an ordinary import check can pass while the upgrader receives Create state. Follow the persisted state and the replacement guard to the final address. A configuration-only rolling comparison can be valid without proving a specific migration.

### `REVIEW-SCOPE-005D`

This means the review checked whether newly added provider-side lifecycle logging is actually justified.

In practice, the review should:

- flag generic `Import check`, `Creating`, `Reading`, `Updating`, or `Deleting` logs when they only duplicate Terraform core or provider-native logging
- allow narrow not-found or removing-from-state diagnostics when they add distinct debugging value
- prefer SDK/framework-level solutions if consistent lifecycle logging is desired across many resources

### `REVIEW-SCOPE-005G`

Local and committed reviews treat a missing or ineffective [required import check][impl-import-checks] as a blocking Issue, even without a lint finding. The check must protect the object or association being written. Reviews follow shared helpers and respect verified exceptions such as an always-present setting. Enabling overwrite skips an import-only lookup and rejection, not a parent read needed to preserve other settings.

For asynchronous typed Create, bypassing supported [early ID persistence][impl-callback-identity] is a blocking Issue even if the ID is set after polling. The check targets the operation that creates the tracked object, not validation or later updates. A synchronous operation needs no callback.

Check the handoff from [Create][impl-create-handoff] or [typed Update][impl-update-handoff] under `IMPL-WF-002F`. The typed wrapper refreshes once on success within the remaining write deadline and returns the Read result. A duplicate refresh, a swallowed failure or a lost required output is a blocking Issue. If Update replaces a generated reference that GET never returns, Read must retain the new reference, not its previous value. Keep prerequisite GETs, readiness checks, necessary state writes and the explicit Read in untyped Create.

Check [typed managed Read][impl-read-absence] independently under `IMPL-WF-002G`, including changes confined to a helper. Clearing the ID on an unexpected error, retaining a confirmed missing resource or continuing to write state after removal is blocking. A missing optional setting can leave the resource intact, while a complete membership check can prove a relationship is gone without a 404.

For a typed data source, first check the [requested target][impl-data-source-scope] under `IMPL-SCHEMA-006A`. If the configured parent is in subscription B, querying a namesake in provider subscription A is one blocking Issue whether the request succeeds or returns 404. A verified same-subscription restriction calls for rejecting the mismatch, not silently changing the parent. A separate link in B does not redirect an independent lookup in A.

For the [lookup result][impl-data-source-lookup], a missing required object must produce an error. Returning `MarkAsGone` can leave Terraform with null values and no diagnostic. Both reviews follow shared helpers separately for each caller. A failed page is not an empty search, and a successful empty search is valid only when the lookup permits zero results.

For [multiple matches][impl-data-source-selection], both reviews check what the selector promises. If two distinct children can share a display name, silently picking one is blocking when exactly one match is required. A verified unique key, an explicit ranking and a collection are different cases. Check whether a later page could change the answer before accepting an early return.

On success, both reviews check the [final Terraform ID][impl-data-source-id] under `IMPL-SCHEMA-006C`. A lookup can find the right child but publish its parent's ID. That is blocking, as is losing the ID or changing it on equivalent reads. A parent-scoped collection can legitimately share its ID with another lookup. A helper can supply the only ID write.

During [typed Update][impl-update-absence], a missing required target or parent must stop the operation with a contextual error and the ID intact. Clearing the ID and returning success can make the wrapper's Read report an empty ID instead of the lookup failure. Returning success while skipping a required write is also blocking. Check what the lookup establishes: an optional setting may already be absent, or a verified alternate location may explain the first miss.

Check [typed Delete inputs][impl-delete-inputs] even when only a Read or import helper changes. The persisted ID often suffices. If cleanup needs additional saved links, trace them through refresh and supported import. An empty or partial list can decode successfully. Report a proven loss of required inputs or use of the replacement's values against the change that caused it, not a missing decoder call.

Check [Delete protections][impl-delete-protections] independently of completion. Both review modes trace defaults and overrides to the actual requests. A protected parent must not lose children before deletion is refused. A detach-only setting still requires detachment, and disabling purge need not prevent soft deletion. A proven bypass is blocking even if every request succeeds.

For [typed Delete][impl-delete], success lets the Plugin SDK remove the resource from state without another Read. A missing parent can settle one detach without settling the others. Both review modes flag a failed lookup treated as absence or a successful return that skips required work, including a wait, reset or applicable purge. A parent update can be the correct Delete operation. An intentional release with no remote change is valid when the resource has no removal or reset obligation.

For new typed resources and explicit Typed SDK conversions, the toolkit starts Read with a [fresh state model][impl-read-state] under `IMPL-WF-002H`. Reviews check the result, not the initializer. Losing a required local deployment path or retaining a description Azure removed is blocking. Decoding into the output model is fine if the path survives and the description clears. A fresh import has no saved path to recover.

`REVIEW-CLASS-001C` distinguishes [external changes from provider defects][impl-read-ownership]. If Terraform manages all tags and someone adds `owner = "John"` in Azure, Read should report it. Unless ignored, the next plan should remove that unconfigured tag. Hiding it is blocking, as is exposing a reserved, service-generated tag that causes the same removal after every apply. An import exclusion prompts a check, not an automatic finding.

For typed and untyped resources, `IMPL-SCHEMA-006B` follows the [saved or imported ID][impl-read-scope] through refresh, Update and Delete. Reading a child in B but writing its parent in A is blocking. Looking up the wrong child in A and clearing B on a 404 is one scope defect, not two findings.

For [SDK updates and refactors][migration-target], reviews compare the actual requests and state before and after the change. A dependency update can change the subscription used by an unchanged caller. Report the responsible change, not the vendored request builder. A correction that restores the intended target or a file move that preserves behavior is not a regression.

Reviews distinguish these ID and Resource Identity checks:

- **Declaration and tests:** Compare the [identity schema and importer][impl-identity] with the [generated comparisons][tests-identity]. A complete explicit mapping can work even when inference fails.
- **Persistence:** Check that early ID writes include the matching identity. Verify successful Create before fallible follow-up even when early persistence is disabled.
- **Read and List:** [Trace identity reconstruction][impl-read-identity] with and without saved identity and after both supported imports. Refresh can reuse a saved identity and conceal a missing write. Check each key against the managed ID and each List result against its own item. A shared writer or separate writes by the callers can satisfy the requirement.
- **Create target:** Under `REVIEW-SCOPE-005G` and `IMPL-SCHEMA-006A`, compare the [configured scope][impl-create-scope] with the actual request. A child silently redirected from its configured parent in B to the provider subscription A is one blocking Issue even if lookup and state use A too. A linked resource in B does not by itself move the managed target out of A.
- **ID source:** Under `REVIEW-SCOPE-005` and `IMPL-SCHEMA-006`, the same Read can correctly parse canonical state strictly and an [Azure-returned ARM ID][impl-ids] case-insensitively. This check also applies without Resource Identity. Normalize static segments, not user-defined names.

### `REVIEW-FILE-005`

This means the review recognized vendored third-party files under `vendor/**` as non-actionable scope.

In practice, the review should:

- disclose the count of vendored files skipped in the diff rather than listing each vendored path
- avoid raising Issues that tell a contributor to edit vendored files directly
- focus findings on the first actionable non-vendored source, such as dependency bumps, generation inputs, or service wiring
- say explicitly when a change-set is vendored-only or vendored-heavy so sparse actionable findings are easy to interpret

### `REVIEW-LINT-*`

These rules come from `.github/contracts/review-linter.md` and explain how `azproviderlint` should be handled. If you see a `REVIEW-LINT-*` citation, it usually means the review is explaining one of these:

- Whether the selected diff contains eligible Go lines; docs-only reviews do not need WSL
- How the reviewed revision's `azproviderlint` target identifies the configuration and driver, and why conflicting paths prevent execution
- When a missing driver or plugin mismatch allows a [one-time setup request](../.github/rules/review-linter/REVIEW-LINT-002F.md). Both Git reviews verify the build inputs independently of the change, wait for approval and verify the resulting binary before lint. The approval is separate from the review report.
- For `Not run`, what prevented lint coverage, what to check or correct locally, and confirmation that the review continued. Declining setup or a failed build is not a blocking finding.
- Which packages the provider's pinned plugin analyzed and which changed lines were eligible for reporting
- Why the linter section is `Issues found`, `No issues`, `Not applicable`, or `Not run`
- How linter findings were turned into review Issues

The contract-first model matters here too: the linter execution policy, status mapping, and output-shape requirements now live in the dedicated review linter contract, while troubleshooting and companion docs explain the runtime behavior and known failure modes around those rules.

## `REVIEW-ADV-*` Rule Area

These IDs come from `.github/contracts/review-advocate.md` and govern the `review-advocate` commentary pass on the workflow finding set.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `REVIEW-ADV-*` | Advocate second-pass evaluation | How existing findings are challenged with evidence-backed defense commentary before review output is frozen |

In practice, `REVIEW-ADV-*` rules explain things such as:

- when the advocate pass is allowed to run
- which earlier passes are allowed to feed findings into the advocate pass
- what counts as a valid defense
- how trust-boundary defenses must be justified
- how advocate commentary stays attached to the same finding record through `roleNotes`
- why advocate commentary informs moderation without deleting the underlying finding directly

## `REVIEW-HANDOFF-*` Rule Area

These IDs come from `.github/contracts/code-review.md` and govern the shared intermediate finding shape used between the primary review pass, routed intermediate passes, advocate commentary, and final moderation. The concrete runtime schema for that shape lives at `.github/instructions/review-workflow-handoff.schema.json`.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `REVIEW-HANDOFF-*` | Intermediate finding handoff | How the workflow preserves title, scope, evidence, reasoning, confidence, classification, and visibility while routed roles add or comment on findings |

In practice, `REVIEW-HANDOFF-*` rules explain things such as:

- which semantic fields every intermediate finding must preserve
- how `classification`, `visible`, and duplicate-merge lineage survive across routed passes
- why routed roles should enrich one record instead of cloning duplicate findings
- why the workflow can change transport later without redefining role semantics
- where the concrete JSON schema artifact for the handoff record lives in the installed toolkit

## `REVIEW-SKEP-*` Rule Area

These IDs come from `.github/contracts/review-skeptic.md` and are consumed by `review-skeptic` as a workflow-governed intermediate pass inside the local and committed review entry-point skills.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `REVIEW-SKEP-*` | Skeptic adversarial-pass evaluation | How the workflow stress-tests a change-set for missed defects before moderation freezes output |

In practice, `REVIEW-SKEP-*` rules explain things such as:

- when the skeptic pass is allowed to run
- which attack surfaces it must examine
- what evidence a skeptic-proposed issue must carry
- why skeptic output stays invisible until the normal review sections are finalized

## `REVIEW-ARCH-*` Rule Area

These IDs come from `.github/contracts/review-architect.md` and are consumed by `review-architect` as a workflow-governed intermediate pass inside the local and committed review entry-point skills.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `REVIEW-ARCH-*` | Architect direction-pass evaluation | How the workflow evaluates design fit, schema direction, and maintainability before final moderation freezes output |

In practice, `REVIEW-ARCH-*` rules explain things such as:

- when the architect pass is allowed to run
- which design-direction areas it must examine
- how the architect distinguishes preferences, specific risks and mandatory-source-backed violations
- why architect output stays invisible until the normal review sections are finalized

## `REVIEW-MOD-*` Rule Area

These IDs come from `.github/contracts/review-moderator.md` and describe the moderator synthesis role that merges schema-conformant workflow findings after earlier passes have attached their findings and commentary.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `REVIEW-MOD-*` | Moderator synthesis-pass evaluation | How the moderator role merges, normalizes, and finalizes routed findings without re-running an independent review |

In practice, `REVIEW-MOD-*` rules explain things such as:

- how duplicate findings should merge into one strongest record
- how schema-backed workflow records should survive into final moderation
- how moderator routing consumes advocate commentary without reopening a second defense pass
- why moderator output stays upstream of final rendering rather than adding a separate reader-visible section

## `REVIEW-PRESENT-*` Rule Area

These IDs come from `.github/contracts/review-presentation.md` and are consumed by `review-presentation`, which the local and committed review entry-point skills invoke as the render-only final step after moderation freezes the review data.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `REVIEW-PRESENT-*` | Review presentation rendering | How the final review body is rendered from frozen data without changing findings |

In practice, `REVIEW-PRESENT-*` rules explain things such as:

- why local and committed review share one final output template
- which section order and heading text are fixed by the presentation layer
- why the renderer must not add, remove, or reinterpret findings
- why structured findings have separate `Impact` and `Evidence` fields and each Concern requires a [Recommended Investigation][REVIEW-PRESENT-004BC] rather than a suggested fix
- how footer lines such as `Preflight complete: yes` and `Skill used: ...` are rendered deterministically

## `PRDESC-*` Rule Areas

These IDs come from `.github/contracts/pr-description.md`. `/aztf-draft-pr-description` suggests a title and annotates the checked-out template; it does not author the contributor's PR description.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `PRDESC-PRE-*` | Preflight, repository eligibility, and stability | Why direct Git selected the branch, commands stayed read-only, or a changing checkout stopped drafting |
| `PRDESC-BASE-*` | Local comparison-base resolution | How existing `upstream/main`, `origin/main`, or local `main` determined the common ancestor without a fetch |
| `PRDESC-SCOPE-*` | Change collection and classification | Which committed, staged, unstaged, and untracked files contributed to the draft and which surfaces were title-driving, title-subordinate user-facing changes, or implementation companions |
| `PRDESC-EVID-*` | Evidence and validation claims | Why test, intent, issue, or completion claims were included, omitted, or left for contributor input |
| `PRDESC-TITLE-*` | Title selection | Why one AzureRM title shape won under the fixed surface and change-type precedence |
| `PRDESC-BODY-*` | Template and human authorship | Where verified facts appear and why the contributor writes the rationale, user impact, and AI disclosure |
| `PRDESC-CHECK-*` | Checklist decisions | Why each template checklist item stayed unchecked or was supported as complete |
| `PRDESC-CHANGELOG-*` | Provider changelog evidence | Whether a source-branch entry is required and what Git shows about the file, without writing or validating entries |
| `PRDESC-ISSUE-*` | Confirmed issues and PRs | How contributor input or accepted commit subjects distinguish issue closure, non-closing issues, prerequisite PRs and related PRs without a search |
| `PRDESC-OUT-*` | Handoff and output | How the suggested title, annotated template, and verification footer are rendered |
| `PRDESC-FAIL-*` | Hard stops | Which ineligible repository, missing local base, ambiguous scope, changed state, or invalid payload prevents rendering |

The hidden `pr-description` skill produces the handoff defined by `.github/instructions/pr-description-draft.schema.json`; the entry-point skill owns fixed direct-Git evidence collection, exact pirate hard stops, the final `HEAD` and status comparison, in-memory checks against the schema and original template, and presentation. The normal path intentionally omits generated terminal programs, fetches, GitHub searches, policy reloads, full-content fingerprints, and alternate-environment discovery. Neither consumer redefines the contract rules.

## `DOCS-PRESENT-*` Standalone Review Output

The [documentation presenter](../.github/skills/docs-review-presentation/SKILL.md) renders the frozen `/aztf-code-review-docs` audit. Its [presentation contract](../.github/contracts/docs-review-presentation.md) covers the handoff (`001`), nine sections (`002`), severity-led Issue cards with one numbered fix each (`003`) and assessment with a patch question only when Issues exist (`004`). Each card uses the code review labels Impact, Evidence and Suggested Change. Evidence includes the location and supporting documentation rule IDs. Presentation IDs cannot justify documentation findings. Local and committed reviews retain `REVIEW-PRESENT-*`, even for documentation-only changes.

## `DOCS-*` Rule Areas

Documentation writers and reviewers must recover any missing sections of required toolkit guidance before continuing. Finding the final marker alone is not enough. If they cannot verify a complete read, they stop rather than edit or report success.

Each ID has one owner. Writers and reviewers use the [shared documentation contract](../.github/contracts/documentation-shared.md) to select the [resource and upgrade contract](../.github/contracts/documentation.md), the [function contract](../.github/contracts/function-documentation.md), or both for mixed examples. Reviews do not invoke writers. Check a function call and a resource consuming its result independently. Standalone [function examples][DOCS-FUNC-004] do not require Markdown frontmatter or fences.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `DOCS-EVID-*` | Evidence guardrails | Check user-visible behavior on the documented Terraform type and release, even for a docs-only change. Missing implementation evidence is not proof of a defect or a pass. |
| `DOCS-PRIORITY-*` | Documentation Issue priority | Standalone, local and committed reviews use the [same reader impact][DOCS-PRIORITY-001] for the same proven violation. A broken example is High even for a one-word fix. A formatting-only violation is Low, not an optional suggestion. |
| `DOCS-FUNC-*` | Provider-defined functions | Match the page path to the [registered function][DOCS-FUNC-001]. Check [page structure][DOCS-FUNC-006], frontmatter, introduction, examples, signature, arguments, and return type. An import example is not an `Import` reference section. |
| `DOCS-OBS-*` | Observation-only guidance | Non-blocking docs or schema-design suggestions |
| `DOCS-FM-*` | Frontmatter | YAML frontmatter requirements such as `page_title`, `layout`, and `subcategory` |
| `DOCS-STRUCT-*` | Document structure | Paths, headings, required sections, and section order for managed resources, data sources, list resources, and ephemeral resources |
| `DOCS-FMT-*` | Formatting | Backticks, intro lines, and code-fence conventions |
| `DOCS-IMP-*` | Import docs | Import wording and example correctness |
| `DOCS-SHAPE-*` | Schema shape parity | Whether docs reflect blocks, maps, lists, and nested structures correctly |
| `DOCS-EX-*` | Example code | Check [resource setup and dependencies][docs-resource-example] or [existing-object lookups and result outputs][docs-lookup-example], even on docs-only changes. Check `depends_on` and input validity separately. A valid name that differs only in style merits an Observation. |
| `DOCS-NOTE-*` | Notes | Required note blocks, note severity, formatting, and de-duplication |
| `DOCS-ARG-*` | Arguments Reference | Match exact keys, units, choices, defaults, and removal behavior. For resources and data sources put the last user-supplied ID segment first, then other ID inputs in path order (toolkit convention), configurable `location`, remaining required and optional groups alphabetically, and `tags` last. Inside blocks, sort required then optional alphabetically without exceptions. |
| `DOCS-ATTR-*` | Attributes Reference | Put exported `id` first only at the top level. Sort other exports and each nested list alphabetically. |
| `DOCS-WORD-*` | Wording | ForceNew and enum phrasing. For [Oxford commas][DOCS-WORD-005] in prose lists of three or more items, the page text is sufficient evidence, even without a schema. |
| `DOCS-TIMEOUT-*` | Timeouts | Use whole hours when exact, starting at `1 hour`. Keep `90 minutes` in minutes. |
| `DOCS-LINK-*` | Links | Link correctness and hygiene |
| `DOCS-SEC-*` | Sensitive and write-only values | Distinguish display redaction from storage and check the write-only label and update trigger. |
| `DOCS-DEPR-*` | Deprecation handling | Use the supported replacement throughout the current reference page, not the compatibility alias or future defaults. Keep a warning on a deprecated object's page. Record each transition under the correct version, section, and alphabetically placed Terraform name in the upgrade guide. |

## `IMPL-*` Rule Areas

These IDs come from `.github/contracts/implementation.md` and are primarily used by the implementation contract, Go routing, and the `resource-implementation` skill for `internal/**/*.go` work.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `IMPL-EVID-*` | Evidence and verification | The implementation guidance had to be grounded in provider code, SDK/client models, or nearby implementations instead of guessing |
| `IMPL-WF-*` | Workflow | How registration and interfaces distinguish managed resources, data sources, list resources, ephemeral resources, Actions and provider-defined functions |
| `IMPL-SCHEMA-*` | Schema and mapping | How schema shape, field ordering, and field requirements should align with real provider behavior |
| `IMPL-PATCH-*` | PATCH and residual state | How Azure PATCH behavior should be handled so omitted fields do not leave stale state behind |
| `IMPL-ERR-*` | Error handling | How provider-standard error wording and wrapping should be applied |
| `IMPL-TEST-*` | Testing expectations | When implementation changes should carry test updates or rely on common acceptance-test patterns |
| `IMPL-CODE-*` | Code clarity and file headers | Comment discipline, self-documenting code and the [reviewed revision's copyright policy][IMPL-CODE-003]. Report newly missing or malformed headers on covered files, including tests and non-Go files. Preserve accepted years and respect exclusions. |

## `TEST-*` Rule Areas

These IDs come from `.github/contracts/testing.md` and are primarily used by the testing contract, test routing, and the `acceptance-testing` skill for `internal/**/*_test.go` work.

| Prefix | Meaning | What it usually tells the user |
| ------ | ------- | ------------------------------ |
| `TEST-EVID-*` | Evidence and verification | The testing guidance had to follow existing provider test patterns instead of inventing new structures |
| `TEST-WF-*` | Workflow | How much test coverage should be added and how focused the scenario should be, including list-resource, ephemeral-resource, and provider-function patterns |
| `TEST-RUN-*` | Execution safety | Acceptance tests create real Azure resources and should be run narrowly and intentionally |
| `TEST-PATTERN-*` | Acceptance test patterns | How `ExistsInAzure`, `ImportStep()`, `requiresImport`-style coverage, and canonical helper naming for generated identity tests should be used |

## How To Use These Citations As A Reader

When a review includes rule IDs, the quickest way to read them is:

1. Identify the contract family: `REVIEW-*`, `PRDESC-*`, `DOCS-*`, `IMPL-*`, or `TEST-*`.
2. Read the area code: for example `SCOPE`, `LINT`, `ARG`, or `EX`.
3. Treat the citation as the reason the entry-point skill applied a specific rule, not as extra output noise.

If the review feels unclear, look up the exact rule in the contract file and read the matching section heading.

## When This Matters Most

This reference is most useful when:

- A review says a specific rule was directly relevant
- You want to understand why a review checked something that was not obvious from the diff alone
- You want to challenge a finding and verify whether the cited contract rule really applies
- You are updating the entry-point skills or contracts and want the output to stay understandable to end users

## Short Version

- `REVIEW-*` IDs are generic code review contract rules.
- `REVIEW-ADV-*` IDs are advocate second-pass contract rules consumed by `review-advocate`.
- `DOCS-*` IDs are documentation review contract rules.
- `IMPL-*` IDs are Go implementation contract rules.
- `TEST-*` IDs are acceptance-testing contract rules.
- The stable authority for those IDs lives in the contract files, not in companion guides.
- The area code tells you what kind of rule is being cited.
- The IDs are there to make reviews traceable, not cryptic.

<!-- Contract Rule References -->

[DOCS-DEPR-004]: ../.github/rules/documentation/DOCS-DEPR.md#docs-depr-004
[DOCS-FUNC-001]: ../.github/rules/documentation/DOCS-FUNC.md#docs-func-001
[DOCS-FUNC-004]: ../.github/rules/documentation/DOCS-FUNC.md#docs-func-004
[DOCS-FUNC-006]: ../.github/rules/documentation/DOCS-FUNC.md#docs-func-006
[DOCS-PRIORITY-001]: ../.github/rules/documentation/DOCS-PRIORITY-001.md#docs-priority-001
[DOCS-WORD-005]: ../.github/rules/documentation/DOCS-WORD-005.md#docs-word-005
[IMPL-CODE-001]: ../.github/rules/implementation/IMPL-CODE-001.md#impl-code-001
[IMPL-CODE-003]: ../.github/rules/implementation/IMPL-CODE-003.md#impl-code-003
[IMPL-EVID-002]: ../.github/rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-PATCH-002]: ../.github/rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-007]: ../.github/rules/implementation/IMPL-SCHEMA-007.md#impl-schema-007
[IMPL-SCHEMA-008]: ../.github/rules/implementation/IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-013]: ../.github/rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-WF-001C]: ../.github/rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-004A]: ../.github/rules/implementation/IMPL-WF-004A.md#impl-wf-004a
[IMPL-WF-005]: ../.github/rules/implementation/IMPL-WF-005.md#impl-wf-005
[IMPL-WF-007]: ../.github/rules/implementation/IMPL-WF-007.md#impl-wf-007
[IMPL-WF-007A]: ../.github/rules/implementation/IMPL-WF-007A.md#impl-wf-007a
[IMPL-WF-007B]: ../.github/rules/implementation/IMPL-WF-007B.md#impl-wf-007b
[IMPL-WF-007C]: ../.github/rules/implementation/IMPL-WF-007C.md#impl-wf-007c
[REVIEW-CLASS-002C]: ../.github/rules/code-review/REVIEW-CLASS-GENERAL.md#review-class-002c
[REVIEW-EVID-001]: ../.github/rules/code-review/REVIEW-EVID-001.md#review-evid-001
[REVIEW-PRESENT-004BC]: ../.github/contracts/review-presentation.md#review-present-004bc
[REVIEW-SCOPE-005]: ../.github/rules/code-review/REVIEW-SCOPE-005.md#review-scope-005

<!-- Cross-Document Section Anchors -->

[azure-flatten-example]: ../.github/companions/implementation/azure-flatten.md#azure-flatten-example
[azure-update-method]: ../.github/companions/implementation/azure-patterns.md#azure-update-method
[docs-functions]: ../.github/companions/documentation/functions.md#docs-functions
[docs-lookup-example]: ../.github/companions/documentation/lookup.md#docs-lookup-example
[docs-resource-example]: ../.github/companions/documentation/resource.md#docs-resource-example
[errors-operation]: ../.github/companions/implementation/error-patterns.md#errors-operation
[impl-actions]: ../.github/companions/implementation/implementation-actions.md#impl-actions
[impl-associations]: ../.github/companions/implementation/implementation-associations.md#impl-associations
[impl-callback-identity]: ../.github/companions/implementation/implementation-handoff.md#impl-callback-identity
[impl-clients]: ../.github/companions/implementation/implementation-clients.md#impl-clients
[impl-collections]: ../.github/companions/implementation/implementation-mapping.md#impl-collections
[impl-create-handoff]: ../.github/companions/implementation/implementation-handoff.md#impl-create-handoff
[impl-create-inputs]: ../.github/companions/implementation/implementation-create.md#impl-create-inputs
[impl-create-presence]: ../.github/companions/implementation/implementation-create.md#impl-create-presence
[impl-create-readiness]: ../.github/companions/implementation/implementation-handoff.md#impl-create-readiness
[impl-create-scope]: ../.github/companions/implementation/implementation-create.md#impl-create-scope
[impl-create-timeout]: ../.github/companions/implementation/implementation-deadlines.md#impl-create-timeout
[impl-data-source-id]: ../.github/companions/implementation/implementation-lookup-results.md#impl-data-source-id
[impl-data-source-inputs]: ../.github/companions/implementation/implementation-lookup.md#impl-data-source-inputs
[impl-data-source-lookup]: ../.github/companions/implementation/implementation-lookup-results.md#impl-data-source-lookup
[impl-data-source-scope]: ../.github/companions/implementation/implementation-lookup.md#impl-data-source-scope
[impl-data-source-selection]: ../.github/companions/implementation/implementation-lookup-results.md#impl-data-source-selection
[impl-data-source-timeout]: ../.github/companions/implementation/implementation-lookup.md#impl-data-source-timeout
[impl-data-sources]: ../.github/companions/implementation/implementation-lookup.md#impl-data-sources
[impl-delete]: ../.github/companions/implementation/implementation-delete.md#impl-delete
[impl-delete-completion]: ../.github/companions/implementation/implementation-delete.md#impl-delete-completion
[impl-delete-inputs]: ../.github/companions/implementation/implementation-delete.md#impl-delete-inputs
[impl-delete-protections]: ../.github/companions/implementation/implementation-delete.md#impl-delete-protections
[impl-delete-timeout]: ../.github/companions/implementation/implementation-deadlines.md#impl-delete-timeout
[impl-ephemeral]: ../.github/companions/implementation/implementation-ephemeral.md#impl-ephemeral
[impl-existing-service]: ../.github/companions/implementation/implementation-guide.md#impl-existing-service
[impl-flatten]: ../.github/companions/implementation/implementation-mapping.md#impl-flatten
[impl-functions]: ../.github/companions/implementation/implementation-functions.md#impl-functions
[impl-generation]: ../.github/companions/implementation/implementation-generation.md#impl-generation
[impl-helpers]: ../.github/companions/implementation/implementation-guide.md#impl-helpers
[impl-identity]: ../.github/companions/implementation/implementation-identity.md#impl-identity
[impl-ids]: ../.github/companions/implementation/implementation-ids.md#impl-ids
[impl-import-checks]: ../.github/companions/implementation/implementation-create.md#impl-import-checks
[impl-list-binding]: ../.github/companions/implementation/implementation-list.md#impl-list-binding
[impl-list-scope]: ../.github/companions/implementation/implementation-list.md#impl-list-scope
[impl-list-support]: ../.github/companions/implementation/implementation-list.md#impl-list-support
[impl-mapping]: ../.github/companions/implementation/implementation-mapping.md#impl-mapping
[impl-model]: ../.github/companions/implementation/implementation-guide.md#impl-model
[impl-new-service]: ../.github/companions/implementation/implementation-generation.md#impl-new-service
[impl-read-absence]: ../.github/companions/implementation/implementation-read.md#impl-read-absence
[impl-read-identity]: ../.github/companions/implementation/implementation-identity.md#impl-read-identity
[impl-read-ownership]: ../.github/companions/implementation/implementation-read.md#impl-read-ownership
[impl-read-scope]: ../.github/companions/implementation/implementation-read.md#impl-read-scope
[impl-read-state]: ../.github/companions/implementation/implementation-read.md#impl-read-state
[impl-read-timeout]: ../.github/companions/implementation/implementation-deadlines.md#impl-read-timeout
[impl-registration]: ../.github/companions/implementation/implementation-guide.md#impl-registration
[impl-replacement]: ../.github/companions/implementation/implementation-diff.md#impl-replacement
[impl-typed-resource]: ../.github/companions/implementation/implementation-guide.md#impl-typed-resource
[impl-untyped-create-timeout]: ../.github/companions/implementation/implementation-deadlines.md#impl-untyped-create-timeout
[impl-update-absence]: ../.github/companions/implementation/implementation-update-results.md#impl-update-absence
[impl-update-changes]: ../.github/companions/implementation/implementation-update.md#impl-update-changes
[impl-update-completion]: ../.github/companions/implementation/implementation-update-results.md#impl-update-completion
[impl-update-handoff]: ../.github/companions/implementation/implementation-handoff.md#impl-update-handoff
[impl-update-inputs]: ../.github/companions/implementation/implementation-update.md#impl-update-inputs
[impl-update-payload]: ../.github/companions/implementation/implementation-update-results.md#impl-update-payload
[impl-update-sequence]: ../.github/companions/implementation/implementation-update.md#impl-update-sequence
[impl-update-support]: ../.github/companions/implementation/implementation-update.md#impl-update-support
[impl-update-timeout]: ../.github/companions/implementation/implementation-deadlines.md#impl-update-timeout
[migration-package-move]: ../.github/companions/implementation/migration-guide.md#migration-package-move
[migration-registration]: ../.github/companions/implementation/migration-guide.md#migration-registration
[migration-target]: ../.github/companions/implementation/migration-guide.md#migration-target
[perf-caching]: ../.github/companions/implementation/performance-optimization.md#perf-caching
[perf-dependencies]: ../.github/companions/implementation/performance-optimization.md#perf-dependencies
[perf-memory]: ../.github/companions/implementation/performance-optimization.md#perf-memory
[perf-parallelism]: ../.github/companions/implementation/performance-optimization.md#perf-parallelism
[schema-boundary]: ../.github/companions/implementation/schema-blocks.md#schema-boundary
[schema-capabilities]: ../.github/companions/implementation/schema-blocks.md#schema-capabilities
[schema-cardinality]: ../.github/companions/implementation/schema-collections.md#schema-cardinality
[schema-collections]: ../.github/companions/implementation/schema-collections.md#schema-collections
[schema-consistency]: ../.github/companions/implementation/schema-naming.md#schema-consistency
[schema-enums]: ../.github/companions/implementation/schema-validation.md#schema-enums
[schema-feature-flags]: ../.github/companions/implementation/schema-transitions.md#schema-feature-flags
[schema-names]: ../.github/companions/implementation/schema-naming.md#schema-names
[schema-none-conversion]: ../.github/companions/implementation/schema-defaults.md#schema-none-conversion
[schema-optional-computed]: ../.github/companions/implementation/schema-tests.md#schema-optional-computed
[schema-portal]: ../.github/companions/implementation/schema-validation.md#schema-portal
[schema-sensitive]: ../.github/companions/implementation/schema-secrets.md#schema-sensitive
[schema-sku]: ../.github/companions/implementation/schema-sku.md#schema-sku
[schema-write-only]: ../.github/companions/implementation/schema-secrets.md#schema-write-only
[security-compliance-checks]: ../.github/companions/implementation/security-compliance.md#security-compliance-checks
[security-encryption]: ../.github/companions/implementation/security-compliance.md#security-encryption
[security-environment]: ../.github/companions/implementation/security-compliance.md#security-environment
[security-network]: ../.github/companions/implementation/security-compliance.md#security-network
[security-paths]: ../.github/companions/implementation/security-compliance.md#security-paths
[security-residency]: ../.github/companions/implementation/security-compliance.md#security-residency
[security-sensitive-data]: ../.github/companions/implementation/security-compliance.md#security-sensitive-data
[tests-basic]: ../.github/companions/testing/testing-create.md#tests-basic
[tests-cleanup]: ../.github/companions/testing/testing-cleanup.md#tests-cleanup
[tests-client-setup]: ../.github/companions/testing/testing-client-setup.md#tests-client-setup
[tests-complete]: ../.github/companions/testing/testing-create.md#tests-complete
[tests-detach]: ../.github/companions/testing/testing-detachment.md#tests-detach
[tests-feature-flags]: ../.github/companions/testing/testing-features.md#tests-feature-flags
[tests-identity]: ../.github/companions/testing/testing-identity.md#tests-identity
[tests-in-place]: ../.github/companions/testing/testing-update.md#tests-in-place
[tests-lookup]: ../.github/companions/testing/testing-lookup.md#tests-lookup
[tests-migrations]: ../.github/companions/testing/testing-regression.md#tests-migrations
[tests-precheck]: ../.github/companions/testing/testing-prerequisites.md#tests-precheck
[tests-refresh]: ../.github/companions/testing/testing-import.md#tests-refresh
[tests-replacement]: ../.github/companions/testing/testing-plans.md#tests-replacement
[tests-requires-import]: ../.github/companions/testing/testing-create.md#tests-requires-import
[tests-rolling]: ../.github/companions/testing/testing-regression.md#tests-rolling
[tests-round-trip]: ../.github/companions/testing/testing-import.md#tests-round-trip
[tests-runners]: ../.github/companions/testing/testing-runners.md#tests-runners
[tests-scenarios]: ../.github/companions/testing/testing-scenarios.md#tests-scenarios
[tests-sequential]: ../.github/companions/testing/testing-sequential.md#tests-sequential
[tests-specialized]: ../.github/companions/testing/testing-specialized.md#tests-specialized
[tests-unit]: ../.github/companions/testing/testing-unit.md#tests-unit
[tests-write-only]: ../.github/companions/testing/testing-write-only.md#tests-write-only
[troubleshoot-provider]: ../.github/companions/implementation/troubleshooting-decision-trees.md#troubleshoot-provider
