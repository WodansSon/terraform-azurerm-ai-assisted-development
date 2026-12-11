# Hosted Workbench Process Agreement

## Status And Purpose

This document records the maintainer-agreed direction for simplifying the Hosted Workbench. It describes the intended experience and ownership, not a claim that the current implementation already provides them.

Recording this agreement alone does not authorize implementation, module deletion, database migration, or changes to existing safeguards. The maintainer subsequently approved the isolated New-prefixed copy and prototype implementation described below; SQL integration and legacy archival require separate approval. This is maintainer documentation, not deployed guidance or another machine-enforced workflow contract.

The [UI assessment](WORKBENCH_UI_ASSESSMENT.md) records exercised interactions, their backend implications, observed legacy quirks, and remaining coverage. Keep observed behavior separate from the agreed direction in this document.

## V1 Deliverable And Expansion Boundary

Deliver a small, complete local maintainer curation tool for producing compact, trustworthy Hosted guidance before expanding its capabilities. V1 is not an automated, self-maintaining ingestion or semantic rule-memory system.

This section governs delivery scope. Existing implementation and older feature descriptions do not expand that scope; later sections retain the detailed requirements for included behavior.

### Included In V1

- Reuse the existing New Workbench for reviewing imported source evidence and AI recommendations, editing wording, resolving applicable Rule Issues, and making explicit maintainer decisions.
- Provide durable local SQL saves and restart recovery for current working data, replacing IndexedDB as its durable store. Include the separately agreed [limited chat continuity](#limited-chat-continuity-in-v1).
- Keep explicit AI assistance and semantic checks available within the current working set. Preserve evidence, maintainer authority, protected rules, stale-write protection, and guidance-capacity checks.
- Show truthful projected catalog and generated-guidance changes, apply exact approved wording to the single local authoritative catalog, and generate instructions deterministically.
- Verify the complete maintainer journey: save decisions, restart and recover them, review and apply approved changes locally, and generate guidance within budget. Failed saves and catalog updates must preserve pending work; successful completion must preserve unrelated or newer work.

### Fixed Intake And Deferred Maintenance

- Support initial intake to prepare the evidence set used for curation. Treat that imported evidence as fixed while reviewing, editing, checking, saving, and applying changes in v1.
- Defer refreshing or reconciling new lane data into an existing review workspace. This does not defer semantic checks of current edits or decisions against the complete current working set.
- Defer automatic decision carry-over across source renames, paraphrases, splits, merges, and changing evidence. Exclude applies to the reviewed proposal in the current working set, not a permanent ban on every future expression of its meaning.
- Do not claim that v1 prevents a rejected meaning from reappearing after a future intake. Design evolving-input reconciliation separately rather than making it a prerequisite for delivering v1.
- Apply the [local-only boundary](#v1-local-only-boundary) below; draft-file transfer is not part of v1.

### Gradual Implementation Without Speculative Scaffolding

- Finish and verify the included end-to-end workflow before adding features. Do not answer a bounded gap with another UI rewrite or replacement analysis engine.
- Use the [ownership boundaries](#ownership), explicit inputs and outputs, and focused behavioral tests to make later extensions possible without duplicating responsibilities.
- Keep durable working data independent of browser layout and temporary presentation state. Do not add unused tables, generic frameworks, placeholder hooks, or future workflow machinery merely to anticipate expansion.
- Treat future features as separately scoped maintainer decisions, not implicit requirements inferred from earlier ambitions, legacy behavior, or possible extensions.
- Record an approved scope change here before expanding the deliverable. Agreement on direction is not authorization for implementation, migration, runtime refresh, or removal of existing functionality.

## Start With The Maintainer Experience

- Preserve useful legacy behavior: Candidates, Assessments, Rule Issues, understandable evidence and mappings, editable wording, and explicit maintainer decisions.
- Make the UI's needs paramount. Do not start by inventing tables, schemas, contracts, or processing phases.
- Preserve the relationships between source passages, independently enforceable meanings, and synthesized recommendations. One source is not necessarily one proposed rule, and one proposed rule can have several supporting sources.
- Keep original AI assessments distinguishable from maintainer edits and decisions. Saving exact wording is separate from semantic checking; AI advice does not save, approve, or select changes.
- Preserve scope, conditions, exceptions, applicability, and supporting passages during analysis. Compare the whole working set, including proposals and saved edits hidden by filters or not selected for export.
- Evaluate the selected output separately. An unrelated, unselected alternative must not automatically block otherwise valid output.
- Prove useful behavior with representative maintainer actions. Passing schema, integrity, or source-shape checks alone does not demonstrate UI or semantic parity.

## Ownership

| Owner | Responsibility |
| --- | --- |
| UI | Interactive workflow logic, presentation, filtering, navigation, editing buffers, selections, comparisons, projected results, and readiness explanations |
| AI | Advisory semantic analysis of meaning, scope, coverage, overlap, and contradiction, with evidence and uncertainty |
| Thin backend | Data access, local AI execution, safe catalog writes, transactional SQL operations, and necessary boundary validation |
| SQL | Tool-owned configuration, current sources and analysis, proposals, edits, decisions, issues, and operational auditing |
| Catalog JSON | The single authoritative list of current maintainer-approved rules and the settings needed to generate their instruction files |
| Instruction generator | Deterministic rendering of the catalog into instruction files without another AI rewrite |

The backend still enforces stale-write protection, protected-rule restrictions, and valid mutations. It must not become a second workflow engine duplicating the UI. Instructions own rule wording; skills own review procedure.

SQL must not own a competing published catalog. Any SQL references or derived data needed for working comparisons must remain subordinate to the authoritative JSON.

Use normalized tables with integer primary keys and integer foreign keys for entity relationships. Keep rule IDs, candidate keys, source IDs, and request IDs as business or correlation values with appropriate uniqueness constraints, not text relational keys.

Store controlled values such as statuses, actions, roles, relationship types, membership sources, implementation models, and reasoning efforts in domain-specific lookup tables. Working rows reference their integer IDs instead of repeating labels or embedding text enums in `CHECK` constraints. Define each lookup vocabulary once, validate against it, and join its readable labels for presentation. Keep free-form wording and external identifiers as text; lookup normalization must not move review procedure into SQL.

### Runtime And Command Boundaries

The running New Workbench uses a Node-owned HTTP and SQLite backend. PowerShell retains launch, explicit maintenance commands, and the worker boundaries below. This agreement does not authorize live restaging, database migration, or a restart.

- Use one running Node backend with direct access to the existing SQLite working store.
- Share backend operation implementations between the running server and standalone commands. Do not maintain a second PowerShell implementation of those operations.
- Retain the important PowerShell launcher, configuration, and explicit maintenance commands, including their existing argument, help, `-WhatIf`, and confirmation behavior. Standalone commands must remain usable without a running Workbench server.
- Remove repeated PowerShell/Node crossings and intermediate document reconstruction from ordinary working-data reads and writes. JSON remains appropriate for genuine process and HTTP boundaries, not serialization between internal helpers merely to recreate document-shaped state.
- Preserve the [ownership split](#ownership), authorization, necessary boundary validation, protected-rule restrictions, stale-write protection, and [LLM configuration guarantees](#llm-configuration-and-existing-data). Runtime consolidation must not weaken these safeguards or change fresh-versus-cached model validation.

Map existing collectors, AI workers, and deterministic generator entry points before deciding which implementations to retain or simplify. Choosing the server runtime does not authorize rewriting every PowerShell script, and removing process crossings alone does not prove the startup performance target.

### Startup Prerequisites And Shipped Configuration

- Keep one [New Workbench configuration](../NewTools/config/workbench.json) with independent sections for external runtime prerequisites, initial model profiles, and repository adoption. Do not retain duplicate legacy Terraform settings with no New Workbench consumer. Keep catalog and protected-rule content in their existing authoritative files.
- The launcher owns the first read-only operational step. After help and argument handling, check the running PowerShell, the server's Node runtime and in-memory SQLite, its runtime packages, GitHub CLI access for the selected mode, and the resolved Copilot CLI. Finish required checks before initializing or updating SQL, staging assets, rebuilding, or listening.
- Enforce declared compatibility values through live capability checks. Verify Copilot version and protocol, authentication, and model metadata in one sessionless exchange. Use that result for the effective SQL profiles or first-run seeds without fetching it twice. Report the failed requirement, safe observed state, and remedy; lack of GitHub authorization for a protected action does not prohibit local use.
- Apply changed prerequisites on the next launch. Initial model settings never overwrite saved SQL selections. Consumers and reconciliation evidence depend only on the sections they use: changing a runtime prerequisite does not change adoption policy or invalidate existing semantic results.

### LLM Configuration And Existing Data

- Use five assignable SQL profiles: `default` for assessment/rebuild and reconciliation/adjudication, `ruleEvaluation` for evaluation and bounded relationship checks, and independent `chat-details`, `assessment-details`, and `rule-issue` chat-panel profiles. Unset chat profiles inherit the current default pair; explicit overrides remain independent and are not conversation-specific.
- Reference shared model and effort lookups, with a normalized association for CLI-supported efforts per model. Refresh those associations from verified CLI metadata without removing configured or historical identities. Require a fresh CLI check before using a captured pair; unavailable models and unsupported efforts fail without fallback.
- Keep LLM models and reasoning effort in SQL. A deliberate maintainer configuration script may validate and update the selected profile without starting the Workbench or running AI. Do not support launch overrides or automatic model substitution.
- Apply a configuration change only to future requests. Preserve current assessments, recommendations, decisions, Rule Issues, chats, saved evidence, and otherwise-valid approval checks; changing a model or effort alone does not make those records stale.
- Keep existing and in-flight results attributed to the model and effort actually used. New checks and assistance requests read the newly saved profile. Continue enforcing source, wording, catalog, checker-code authority, and comparison-coverage requirements independently of model selection.
- Refresh AI chat configuration before each new question, updating the composer icon, model name, and effort without polling or background refresh. Preserve drafts, history, focus, and request ownership.
- Capture one model and effort for the entire assessment/reconciliation/adjudication process. Permit SQL updates mid-flight without changing that running process. After completion, subsequent work reads the current settings; completed results retain their execution attribution.
- Require an explicit assessment/reconciliation/adjudication run to produce replacement analysis using the new settings. Updating configuration does not run that workflow, replace its results, or discard saved maintainer work.

## Reconciliation And Adjudication

Preserve semantic issue detection, supporting evidence, and maintainer control while removing rigid JSON workflow machinery. Moving storage into SQL must not recreate that machinery as relational structures or leave the same schema-driven AI response requirements in the checker prompts and result handling.

- Detect duplicates, equivalence, partial overlaps, and genuine contradictions using the rules' meaning, scope, conditions, exceptions, and supporting evidence, not merely similar wording.
- Apply the whole-working-set comparison requirements above, including existing catalog rules and saved edits. Reevaluate affected relationships when wording or decisions change.
- Create or update flat, evidence-backed Rule Issues from reevaluation findings, including remaining or newly introduced overlaps, identifying the affected rules, relevant passages, relationship explanation, and AI resolution suggestions. Keep ambiguity and unresolved disagreement visible for maintainer judgment.
- Keep responsibilities distinct: AI determines semantic meaning; SQL stores current relationships, evidence, issues, and decisions; the UI presents them for review.
- Do not let detecting an issue or suggesting a resolution automatically accept wording, select a change, or approve publication.
- Saving consolidated wording does not retire other rules. Existing rules remain active unless the maintainer explicitly chooses their retirement; AI may recommend retirement, refining wording, or retaining separately scoped rules, but must not apply those suggestions automatically.
- Align relationship-checking prompts and result handling with this review model. Preserve necessary boundary validation, protected-rule restrictions, and stale-write protection without treating legacy JSON contracts or failure gates as replacement requirements.

### UI-Led Reevaluation With SQL Support

The UI initiates reevaluation using current review context and saved data retrieved through the backend. The backend executes the AI request with the appropriate on-disk prompt; the UI presents the findings and refreshed calculations. SQL supports durable working data, not a database-driven review procedure.

- Compare revised wording against existing catalog rules and relevant proposed updates across the complete working set, including work hidden by filters or outside Plan.
- Identify newly introduced issues, earlier issues no longer supported by the revised wording, and remaining issues whose scope or explanation may have changed.
- Reevaluate semantic scoring factors and priority using the established assessment rubric. Recalculate token estimates, projected changes, and capacity headroom through deterministic calculations, not AI guesses.
- Keep the assessment of the revised proposal distinguishable from the original assessment. Do not imply that original scores evaluated wording that did not exist when they were produced.
- Identify issues resolved in the proposed working set as projected resolutions, not proof that the published catalog has been fixed. Reevaluation does not automatically accept wording, select changes, or approve publication.
- Account for saved current reevaluation findings, associated wording and evidence, relationships, issue dispositions, scoring, and maintainer decisions when designing the flatter SQL tables. Distinguish derived calculations from AI assessments without requiring storage of every intermediate calculation, editing state, or historical snapshot.

### Current Plan Relationships

- Derive Rule Issue status from current wording, saved decisions, and the Plan projection. An untouched proposal remains available for an explicit decision rather than appearing resolved merely because it is not selected. Explicitly declining a conflicting proposal or retiring its published participant resolves the applicable conflict; restoring unchanged conflicting participants restores the issue from retained evidence without another check.
- Keep existing catalog rules in the output projection unless the maintainer selects their retirement or replacement. Unselecting a proposal does not remove its published baseline.
- Keep a grouped issue open while any of its conflicting relationships remain. Removing one participant does not resolve other conflicts in the group.
- Accepting a complete applicable recommendation marks its issue Resolved unless known current conflicts or a genuine remaining validation need prevent that outcome. Findings about A/B and A/C do not establish a B/C conflict or invent a new comparison requirement. Keep actual unchanged conflicts and current checker findings open; issue resolution does not establish publication readiness.
- Give a newly reported relationship its own Rule Issue, with the checker's compared passages and rationale. Do not reopen an addressed issue just because the two issues share a rule. A maintainer can explicitly keep both rules as written for a current partial overlap. Record that decision separately from the finding and only for the checked pair and wording; it neither approves publication nor waives another finding or a missing check.
- Preserve saved checks across selection changes. A successful wording edit invalidates only that subject's check while retaining its last relationship evidence for review; restoring earlier wording does not make an invalidated check current again.
- Present saved checker findings and explanations in Rule Issues. Details presents check status and a right-aligned Rule Issues navigation button instead of repeating the explanation. A failed check preserves prior evidence and reports the failure; it must not make an issue appear resolved.

## Startup Readiness And Navigation

- Keep data-dependent navigation and workspace controls unavailable until the complete SQL-backed Workbench state, model settings, and required assets are validated and initialized. Visible loading controls must not render Plan, Preview, capacity, or other data-dependent views against absent or partial state.
- Keep Close available during loading. A failed load must expose its error and explicit initialization or recovery controls without enabling normal navigation. Enable normal controls only after a successful load or recovery, preserving their existing context-specific disabled states.
- Preserve saved work, validation requirements, and capacity calculations. Do not substitute empty data or fabricated capacity values to conceal incomplete initialization.

The maintainer approved implementing this startup gate in the New Workbench source and validating delayed initialization and recovery with disposable fixtures. Live restaging and reload remain separate operations.

### Startup Performance

- Reopening initialized local work should feel nearly instantaneous. Use full validated readiness around one second or less as the optimization target, not early display of an empty shell or moving the wait into server launch.
- Prepare the current startup working set once and reuse it within that initialization. Preserve current SQL data, catalog and source authority, model settings, required validation, failure recovery, and the readiness gate.
- Remove measured redundant processing and transfer rather than add persistent caches, alternate authorities, background polling, or deferred validation. Later requests must continue to observe current work and settings.
- Measure complete readiness and backend preparation with disposable, representative fixtures. Keep the live instance and its saved work untouched unless the maintainer separately authorizes live operations.

The maintainer approved source implementation and focused performance and behavioral validation.

## Promotion Plan Ownership And Linked Mutations

- Show every planned Hosted rule mutation regardless of origin, including retirements attached to another candidate's saved decision. Retain the owning decision row even when its primary action is Exclude, Defer, No Change, or still needs an explicit choice.
- Render attached mutations as always-visible, indented children immediately beneath their owning decision. Each child shows its affected catalog rule ID and action, not a separate candidate decision or a borrowed assessment title or score.
- Use the leading shared Codicon link glyph only on children, with the logo's yellow, a `20px` size, an `8px` title gap, and the accepted optical alignment. Keep standard dividers between every row, including parents and children. Describe the linked actions in the relationship tooltip, using singular/plural wording and the Oxford comma.
- Put Undo only on the parent. It cancels that saved decision and all its attached changes; its tooltip states that scope. Preserve unique decision ownership in All, Manual, Bulk, and Override Undo, readiness checks, and persistence. Child navigation and correction controls return to the owning decision.
- Display primary and child token deltas separately without repeating the whole-decision total. Show no invented child impact score. Sort decision groups together, retaining the combined decision delta for cost sorting; attention filtering includes the owner's complete group. Plan and attention counts describe displayed entries, while Undo counts describe unique decisions.
- Preserve pending decisions, conflicting mutation requests, current relationship evidence, protected-rule restrictions, and all existing approval gates. This is a presentation correction, not a new persistence model, partial Undo operation, or publication authority.

The maintainer approved implementing this design in the New Workbench source and running focused regressions. Restaging or reloading the live Workbench, changing saved work, and legacy cutover remain separately authorized operations.

## Durable Relationship Checks And Restart Recovery

- Persist current saved check evidence and backend-validated approval context together in SQL. Replace IndexedDB persistence and process-local approval receipt files rather than retain them as parallel authorities.
- Let only the backend establish a validated check record after checking its result and context. Restored browser data or client-supplied claims must not establish approval proof.
- Recover saved checks from SQL and verify approval eligibility against current saved wording, catalog, checker authority, and required comparison coverage. A restart alone must not invalidate an otherwise-current check or require another AI request. Preserve the existing selection-change behavior above.
- Retain prior evidence when a check becomes stale, fails, or is interrupted; report its actual status without presenting it as valid approval proof. Do not silently replay interrupted requests.
- Keep runtime authorization tokens, credentials, request controllers, timers, and process handles outside SQL. Durable approval context is validated working data, not retained authentication material or a permanent receipt-history subsystem.

## Failed Saves And The Saved Baseline

- A confirmed failed wording or decision save leaves the previously saved baseline unchanged. Preserve saved wording, decisions, and rationale; report the failed save explicitly.
- Keep attempted edits available for correction or retry. The UI may retain their working Plan and calculated projections without automatically reverting them to the saved baseline. That difference is expected working-state behavior, not itself a persistence defect.
- Distinguish unsaved edits and projections from successfully saved work. A failed save must not be presented as successful or allow its unsaved changes to be published as though they were saved.
- Reload restoring the saved baseline is consistent with a failed save. Whether unsaved buffers also survive reload is a separate retention decision, not evidence that the failed save should have changed the baseline. Unknown commit outcomes remain uncertain and must not be described as confirmed failures or successful saves without evidence.

## Save Presentation And Editing-Flow Scope

- Use the disk-shaped `save` icon and concise, action-specific labels for genuine Save actions throughout the replacement. This global visual convention includes future override editors, but does not authorize changing the legacy comparison baseline.
- Keep the accepted Candidate Details editing-flow prototype scoped to that experience. Evaluate other editors individually before adopting broader Undo, Restore, dependent-control, or keyboard-shortcut policy; shared Save artwork does not authorize a blanket behavioral rollout.

### Isolated New Workbench And Preserved Legacy Reference

- Copy the complete current Workbench and its required supporting implementation into [NewWorkbench](../NewWorkbench/), [NewTools](../NewTools/), [NewContracts](../NewContracts/), [NewRegression](../NewRegression/), [NewDocs](../NewDocs/), and [NewCopilotRuleCatalog source definitions](../NewCopilotRuleCatalog/source-definitions/). Rebind runtime dependencies to those owners; neither experience executes the other's backend.
- Preserve the existing legacy source, launcher, browser origin, and saved work unchanged as a usable comparison reference. This is a temporary side-by-side transition, not two permanent products.
- Implement the accepted browser prototype in the new source, including complete-decision comparison, separate dialog reset and original-baseline restoration, retained-owner defaults, and read-only resolved outcomes. Preserve Candidates, Assessments, Rule Issues, Plan, Preview, AI Assistance, evidence, and unrelated operations.
- Give the new launcher an independent default port, staged site, caches, intake namespace, IndexedDB database, and active-session preference. See the [launch and validation guide](../NewTools/README.md). Do not copy saved decisions, runtime credentials, or browser storage.
- Read the existing authoritative catalog and protected-rule sources without creating a competing published catalog. An explicitly selected display source may seed only validated display and Rule Issues artifacts, not mutable runtime state.
- Keep the browser prototype available until its source implementation and validation are complete; do not reload or remove the reference during implementation.
- Keep the rejected retained SQL runtime out of the new execution path. Define and integrate the approved simpler SQL persistence later; this step does not initialize, migrate, or connect SQL.
- Archive legacy source and its supporting files only after the new experience and backend are complete and the maintainer explicitly approves cutover.

### Accepted Candidate Details Interactions

- Distinguish the original proposal, the last saved draft, and pending edits. Wording Save and decision Save remain separate operations using the existing persistence flow; neither invokes AI.
- In the SQL-backed experience, a successful wording edit on a bulk-selected candidate transfers its Plan membership to manual and removes only that candidate from the bulk operation. Bulk Undo resets its remaining members without discarding the newer saved draft.
- Lock Rule Actions, rationale, and decision Save while wording is dirty. Change the existing guidance to "Save or undo the wording changes before changing Rule Actions." Restore normal guidance when clean; do not add a competing warning.
- Also lock those decision controls when an active Rule Issue affects this rule in the current Plan. For grouped issues, evaluate this rule's remaining applicable pairs, not membership in the original group alone. Keep wording editing and candidate unselection available; unrelated rules and resolved or historical issues do not lock decisions.
- Preserve saved actions and rationale while issue-locked. When the issue no longer applies, restore normal action, metadata, and No Change editability without changing saved decisions or starting a check.
- Use the shared `.section-disabled` CSS state to preserve enabled geometry, typography, and hierarchy with fixed disabled colors. Shared header CSS retains semibold rule-reference emphasis in darker neutral gray; disabled radios retain the same filled-circle shape without per-option offsets or dynamic color scaling.
- Use Undo Current Changes to return to the last saved wording and action and clear pending rationale input. Preserve the saved rationale separately.
- Confirm Restore before returning this candidate's wording and Rule Actions to the original baseline. Save that candidate's baseline through the existing guarded draft transaction, clear its rationale and Plan membership, and remove only its bulk-operation membership. Preserve unrelated candidates, decisions, overrides, and work. A failed save retains the saved draft and pending text.
- Keep the original Codicons `discard` artwork for Undo and use the custom `restore` sprite symbol for Restore. Do not modify upstream `debug-restart`.
- Keep Ctrl+Z native. In the focused wording editor only, Ctrl+U performs Undo and Ctrl+R opens Restore confirmation. Escape cancels Restore and returns focus to the wording editor.
- Intercept Ctrl+S only in the focused wording or rationale editor when its associated Save is available; otherwise preserve browser behavior.
- Keep shortcuts in documentation and accessibility metadata, not visible keyboard-help prose or tooltips. Use concise Workbench tooltips without duplicate native `title` tooltips.
- Adjudicate other editors individually. Preserve existing eligibility-dependent action sets, semantic checks, and navigation behavior; this change does not establish a global Undo, Restore, or shortcut policy or design the future SQL model.

## Limited Chat Continuity In V1

- Add SQL-backed continuity for the current conversation and unsent composer input in each Candidate Details, Assessment Details, and Rule Issue context.
- Identify a conversation independently from its owning working set, view type, and stable item identity. Candidate and Assessment conversations remain separate even when they concern the same rule; a Rule Issue conversation belongs to the issue, not an arbitrary participant.
- Link messages to the conversation identity rather than directly to the view. Leave room for v2 to retain and select multiple conversations for one context without restructuring message ownership. Keep only concretely anticipated optional metadata nullable; do not introduce a session-management framework.
- Reuse existing view-based prompt routing. Grounding prompts remain authoritative, maintainer-editable files under `hosted_copilot/tools/prompts/chat/`; do not store prompt paths, bodies, snapshots, or a competing prompt registry in SQL.
- Wire persistence into the existing chat UI. Restore the matching conversation and composer, bind request outcomes to their originating conversation, and record interrupted requests without silently rerunning them. Restored conversation text remains untrusted history, not authority over the current prompts or evidence.
- Preserve v1's confirmed destructive New Chat behavior, including preservation of unsent input and unrelated conversations. Archives, branching, conversation browsing, and recoverable New Chat remain outside this limited v1 addition.
- Keep operational audits separate from chat transcripts. Preserve the same continuous conversation when catalog changes are applied or completed maintainer work is cleared; only explicit New Chat clears that conversation.

The legacy UI deliberately keeps chats in memory and starts fresh conversations after reload. Its specification deferred recovery to v2. The limited continuity above is an approved adjustment for the SQL-backed v1, not a defect claim against the legacy UI. Source implementation and isolated validation are authorized; live recovery, deployment, and browser reload require separate approval.

## Existing Catalog And SQL Cutover

The legacy implementation already had a current catalog containing the original 54 rules. Moving to SQL was a storage and workflow migration, not a requirement to create or publish that catalog again.

The additional initial-rules JSON was introduced to bridge that SQL cutover. Its existence does not establish a permanent bootstrap, staged-catalog, or publication subsystem. The retained catalog JSON is justified by its ongoing role as the authoritative accepted rule list and generator input, not merely as a cutover exception.

The exact file to retain and the retirement of competing legacy or cutover files remain implementation decisions. Do not preserve parallel catalog authorities just because current consumers expect different filenames.

## Meaning Of Published

**Published means that maintainer-approved rules are reflected in the authoritative catalog JSON.**

It does not mean committed, pushed to a fork, or deployed. Those are separate maintainer actions and are not prerequisites for successful UI export. Do not add a remote-publication workflow or deployment receipts to establish this local result.

## V1 Local-Only Boundary

- Keep working data, drafts, decisions, resolutions, and catalog authority local to the maintainer's workspace. Do not support remote catalogs, portable catalog handoffs, or transferring another maintainer's Workbench experience.
- Exclude Import Draft and Export Draft entirely from v1, including local draft-file backup and restore. This supersedes the earlier decision to retain local draft transfer; durable local saves and restart recovery must be verified before removing the existing options.
- Exclude transferring or consolidating working state or catalog changes between users or repositories. External repository trust, compatibility, ownership, and conflict handling remain outside v1.
- Keep approved updates to the local authoritative catalog and deterministic local guidance generation in scope. Export in the catalog-update and audit sections below means applying approved changes locally, not producing a portable draft, catalog, or resolution package.

This records the agreed product boundary, not a claim that current controls already enforce it or permission to change runtime behavior. Implementation requires separate approval and must preserve existing saved work.

## Export And SQL Cleanup

- Build the resulting catalog from the current catalog and accepted selections, preserving unchanged rules and exact approved wording.
- Present understandable changes and readiness information before export. Generated instruction content must retain the applicable file settings and rule scope.
- Update and verify the authoritative JSON. Export is a real catalog update, not merely a download of proposed mutations.
- After the catalog write is verified, reconcile SQL with the exported result and purge the corresponding completed working rows in one SQL transaction.
- Preserve unrelated drafts, newer edits, unfinished work, and unresolved issues affecting remaining work. Purging related work does not mean emptying every related table.
- Preserve useful audit records independently of the working rows being cleared. Do not retain permanent draft, snapshot, or lineage chains merely to explain completed work.

A file write and a SQL transaction are not atomic together. Complete export requires both the verified catalog update and successful SQL reconciliation.

- If the catalog update fails, do not clear pending SQL work.
- If the catalog update succeeds but SQL cleanup fails, report partial completion explicitly and preserve pending work. Do not claim that the entire export failed without changing the catalog.
- Recovery must recognize work already written to the catalog rather than blindly apply it again. The recovery mechanism remains to be designed; this agreement does not prescribe another history or synchronization subsystem.
- Report uncertain outcomes as unknown rather than inventing success, rollback, or preservation claims.

## Useful Operational Auditing

Recoverable failures still require durable SQL auditing even when the UI can retry or recover. Recording an attempt is separate from accepting its result: a failed request must preserve saved work, and a stale response must not overwrite newer work. Neither safeguard requires retaining every intermediate editing state, progress update, or discarded response body.

Use **Export** as the audit action/category, with an outcome such as **Succeeded**, **Failed**, or **Partially completed**. Stage-specific details belong in that operation's explanation, not a new category for every failure variation.

The audit comment must be a safe, self-contained diagnostic summary that a maintainer can copy into a support conversation without supplying the original database or terminal history. It should identify:

- When the action occurred and which meaningful rule IDs or items were involved.
- Which steps completed, including the catalog write and SQL cleanup.
- The specific safe failure reason, when known.
- What changed, what was preserved, and what remains uncertain.
- The evidence-backed next action, or an explicit statement that further diagnosis is needed.

For example, the following is an illustrative failure summary, not an actual runtime event:

> **Export - Partially completed**  
> Rules: EXAMPLE-001, EXAMPLE-002  
> Catalog: Updated and verified  
> SQL cleanup: Failed; transaction rolled back  
> Cause: Database write lock could not be acquired  
> Preserved: All pending work  
> Recovery: Reconcile cleanup with the updated catalog; do not reapply the exported changes

Audit comments must remain understandable after related working rows are purged. Never include secrets, raw authentication material, or unnecessary personal or machine-specific information.

If the audit cannot be saved, report that failure through the existing toast control, not a new UI element. Distinguish the operation's actual outcome from the audit-write failure: for example, "Decision saved, but its audit entry could not be recorded." Do not claim the audit was recorded or imply that a successful operation failed or was rolled back merely because logging failed.

## Machinery Not To Recreate

- Do not maintain competing JSON and SQL catalogs or add staged and published JSON copies as runtime authorities.
- Do not recreate tool-owned JSON caches, receipts, workflow contracts, or configuration files as a parallel persistence system. Ordinary request/response serialization and unrelated external-tool manifests are not the target.
- Do not hide the same document structures in SQL JSON columns.
- Do not default to immutable revision graphs, tombstones, historical snapshots, hashes, generic registries, elaborate response schemas, or more orchestration stages.
- Keep validation at meaningful boundaries, including untrusted AI responses, without rebuilding a sprawling contract framework.
- Do not treat legacy implementation details or SQL-cutover scaffolding as requirements without a concrete UI or operational need.

## Open Decisions And Required Alignment

- Identify the exact canonical catalog file and how existing catalog consumers transition without competing authorities.
- Determine the smallest SQL representation needed for current work and catalog references, and how export invalidates or refreshes affected analysis without discarding unrelated work.
- Define safe behavior for interrupted export, concurrent edits, and retries across the catalog write and SQL cleanup.
- Complete the UI capability inventory and behavioral checks before choosing which modules to retain, simplify, or retire.

Existing guidance needs deliberate alignment with this agreement:

- [Hosted tools documentation](../tools/README.md) describes publication and completed-analysis startup requirements that need reassessment against the intended UI experience.
- [Catalog documentation](../copilot-rule-catalog/README.md) describes staged and fork-publication roles inherited from the earlier design.
- [The UI specification](HOSTED_RULE_WORKBENCH_UI_SPEC.md) and [implementation guide](HOSTED_COPILOT_CODE_REVIEW_IMPLEMENTATION.md) remain evidence of existing behavior, not automatic requirements to retain every historical gate or mechanism.

These are identified alignment items, not permission to edit those files or silently bypass current runtime checks.
