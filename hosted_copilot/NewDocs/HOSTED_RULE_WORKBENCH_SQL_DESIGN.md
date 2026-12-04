# New Hosted Workbench SQL Design

## Status And Authority

This document explains the implemented schema in the standalone [SQLite working store](../NewTools/internal/workbench/SqliteWorkingStore.mjs). It is a maintainer reference, not a new workflow contract or migration instruction. Update its diagrams and descriptions alongside changes to the owning schema.

The New browser and AI workers now use the server-owned SQL database through authenticated named operations. Isolated tests cover decision saves, concurrent edits, conversation restoration, captured model assignments, relationship approval, cancellation, and both server lifecycles. A disposable browser verifies save/reopen behavior while preserving legacy browser storage and unsaved editor buffers. The live experience has not migrated; broader journey-fixture alignment and the deliberate handoff from the original open page remain separate work.

The [process agreement](../docs/WORKBENCH_PROCESS_AGREEMENT.md) owns product scope and responsibility boundaries. The schema and store operations own implemented behavior; this document describes them rather than creating another authority.

## How The Pieces Fit Together

The following shows the integrated working-data flow and the separately planned catalog-application boundary. Catalog application and exact completed-work cleanup are not implemented by this persistence change:

```mermaid
flowchart LR
    Evidence["Fixed imported evidence"] --> Backend["Thin backend"]
    UI["New Workbench UI"] -->|"Explicit saves and checks"| Backend
    Backend -->|"Saved data and outcomes"| UI
    Backend <-->|"Transactional working data"| SQL["Local SQLite store"]
    AI["Existing AI workflows"] -->|"Advisory assessments and check results"| Backend
    Backend -->|"Explicit AI requests"| AI
    Catalog["Authoritative catalog JSON"] -->|"Current approved rules and generator settings"| Backend
    Backend -->|"Exact maintainer-approved catalog changes"| Catalog
    Catalog --> Generator["Deterministic instruction generator"]
```

- Keep unsaved editing buffers and presentation in the UI.
- Keep authorization, result validation, transactional saves, and safe catalog writes in the backend.
- Store current working evidence, decisions, checks, configuration, conversations, and audits in SQL.
- Keep the approved rule catalog and generator settings authoritative in JSON. SQL rule references and comparison evidence do not form a competing published catalog.
- Preserve the existing AI workflows; saving wording or decisions does not invoke AI or automatically accept its advice.
- Keep credentials, authorization tokens, process handles, request controllers, and timers outside SQL.

## Reading The Relationship Diagrams

- Every application table has an explicit `INTEGER id` primary key. Every foreign-key column is integer-valued.
- `PK` marks a primary key, `FK` a foreign key, and `UK` a unique business identifier. Diagrams show important columns, not every column.
- Read `||--o{` as one parent to zero or more children, and `||--o|` as one parent to at most one child.
- Read `|o--o{` as an optional parent reference. Notes identify nullable foreign keys and constraints that an ER diagram cannot fully express.
- Cardinalities describe schema constraints. Initialization creates both an original assessment and a default decision for each baseline even though the schema permits their absence before initialization completes.
- Repeated entities connect the focused diagrams. They are the same tables, not additional copies.
- Ordered child collections use `position` with a unique parent/position constraint.

The database holds one current `working_set`, whose primary key is fixed to `1`. An independent `tool_configuration` singleton holds the model configuration revision so configuration can be repaired before intake or server startup. Neither is a multi-workspace registry or a history of imported versions.

## Working Set, Sources, And Candidate Baselines

```mermaid
erDiagram
    working_set ||--o{ source_files : contains
    working_set ||--o{ rule_references : identifies
    working_set ||--o{ issue_references : identifies
    working_set ||--o{ rule_baselines : contains
    source_lanes ||--o| source_definitions : names
    source_definitions ||--o{ source_files : identifies
    source_files ||--o| issue_source_bindings : orders
    source_files |o--o{ source_passages : binds
    source_passages ||--o{ rule_baselines : supplies
    source_passages ||--o{ candidate_members : supplies
    rule_baselines ||--o{ candidate_members : includes
    rule_references ||--o{ rule_baselines : maps
    rule_baselines |o--o| original_assessments : preserves
    candidate_members |o--o| original_assessments : preserves
    rule_baselines ||--o| decisions : initializes

    working_set {
        INTEGER id PK
        TEXT approver_name
        TEXT catalog_sha256
        TEXT protected_sha256
        TEXT display_generated_at
        TEXT issues_generated_at
    }
    source_definitions {
        INTEGER id PK
        INTEGER lane_id FK
        TEXT name UK
    }
    source_lanes {
        INTEGER id PK
        TEXT name UK
    }
    source_files {
        INTEGER id PK
        INTEGER working_set_id FK
        INTEGER source_definition_id FK
        TEXT source_id
        TEXT content_sha256
    }
    issue_source_bindings {
        INTEGER id PK
        INTEGER source_file_id FK
        INTEGER position UK
    }
    source_passages {
        INTEGER id PK
        INTEGER source_file_id FK
        INTEGER lane_id FK
        TEXT source_key
        TEXT text
        TEXT content_sha256
    }
    rule_references {
        INTEGER id PK
        INTEGER working_set_id FK
        TEXT rule_id UK
        INTEGER status_id FK
    }
    issue_references {
        INTEGER id PK
        INTEGER working_set_id FK
        TEXT issue_key UK
    }
    rule_baselines {
        INTEGER id PK
        INTEGER working_set_id FK
        INTEGER rule_reference_id FK
        INTEGER source_passage_id FK
        INTEGER review_state_id FK
        INTEGER mapping_state_id FK
        INTEGER mapped_rule_reference_id FK
        INTEGER category_id FK
        INTEGER action_id FK
        TEXT candidate_key UK
        INTEGER guarded_token_delta
        TEXT proposed_text
        TEXT catalog_sha256
    }
    original_assessments {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER member_id FK
        TEXT assessment_key
    }
    candidate_members {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER source_passage_id FK
        INTEGER mapping_state_id FK
        INTEGER mapped_rule_reference_id FK
        INTEGER position
        TEXT meaning_rationale
    }
    decisions {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER revision
        INTEGER has_saved_edits
        TEXT proposed_text
    }
```

- Treat `candidate_key`, `rule_id`, `source_id`, and `assessment_key` as external or business identifiers, not relational keys.
- Identify an inventory binding uniquely by `(working_set_id, source_definition_id, source_id)`. Resolve the definition through its lookup row rather than repeating its name.
- Link baselines and members to source passages, not directly to inventory bindings. A removed passage can remain displayed without a current inventory row. Require all other passages to match the current binding.
- Share structurally identical source views through one passage row; preserve views with distinct supplied context. Do not conflate different source identities or context merely because their hashes match.
- Preserve display source ordering in `source_files.position` and independent Rule Issue source ordering in `issue_source_bindings.position`. Both artifacts must bind the same inventory.
- Store catalog identity/status metadata in `rule_references`, not current approved rule wording.
- Preserve the AI-recommended action in `rule_baselines`. Initialize the maintainer's separate `decisions` row with `no-change`, an empty rationale, and no Plan membership.
- Use `has_saved_edits` to distinguish explicit saved work from initialized defaults. Row existence alone cannot establish that the maintainer saved a decision.
- Use `issue_references` for issue identity and conversation targets; its `rule_issues` child owns the complete imported evidence.

## Source Context And Recommendations

```mermaid
erDiagram
    source_passages ||--o{ source_evidence : quotes
    source_passages ||--o{ source_identifiers : attributes
    source_lanes ||--o{ source_passages : identifies
    provenance_kinds ||--o{ source_passages : classifies
    source_transitions ||--o{ source_passages : describes
    assessment_surfaces |o--o{ source_passages : scopes
    rule_baselines ||--o| recommendations : proposes
    recommendations ||--o{ recommendation_provenance : attributes
    provenance_kinds ||--o{ recommendation_provenance : names
    recommendations ||--o{ recommendation_evidence : supports
    recommendations ||--o{ recommendation_models : applies
    implementation_models ||--o{ recommendation_models : names
    recommendations ||--o{ recommendation_retirements : proposes
    recommendations ||--o{ recommendation_coverage : compares
    recommendations ||--o{ recommendation_sources : supports
    source_passages ||--o{ recommendation_sources : identifies
    rule_references ||--o{ recommendation_retirements : identifies
    rule_references ||--o{ recommendation_coverage : identifies

    source_passages {
        INTEGER id PK
        INTEGER source_file_id FK
        INTEGER provenance_id FK
        INTEGER transition_id FK
        INTEGER surface_id FK
        TEXT title
        TEXT location
        TEXT text
        TEXT prior_text
        TEXT rationale
        TEXT revision_repository
        TEXT revision_ref
        TEXT revision_commit
        INTEGER has_evidence
        INTEGER has_source_ids
    }
    source_evidence {
        INTEGER id PK
        INTEGER passage_id FK
        INTEGER position
        TEXT text
    }
    source_identifiers {
        INTEGER id PK
        INTEGER passage_id FK
        INTEGER position
        TEXT source_key
    }
    recommendations {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER action_id FK
        INTEGER hosted_rule_reference_id FK
        INTEGER target_rule_reference_id FK
        INTEGER id_state_id FK
        INTEGER category_id FK
        TEXT text
        TEXT placement
        TEXT rationale
        INTEGER has_models
    }
    recommendation_sources {
        INTEGER id PK
        INTEGER recommendation_id FK
        INTEGER source_passage_id FK
        INTEGER relationship_kind_id FK
        INTEGER position
        TEXT rationale
    }
    recommendation_coverage {
        INTEGER id PK
        INTEGER recommendation_id FK
        INTEGER rule_reference_id FK
        INTEGER relationship_kind_id FK
        INTEGER position
        TEXT rationale
        TEXT suggested_text
    }
```

- Preserve source wording, prior wording, title, location, provenance, scope, rationale, revision, evidence, and supplied external source identifiers. External evidence/source identifiers are attribution values, not foreign keys to guessed inventory entries.
- Preserve absent optional collections versus explicitly empty collections using `has_evidence`, `has_source_ids`, and `has_models`. These flags describe supplied shape, not readiness or completeness.
- Require revision repository and configured reference together when supplied; retain a commit-only revision without inventing either field.
- Keep the synthesized parent assessment, each original member assessment, and recommendation coverage independent. One dataset must not overwrite another merely because they share source or rule identities.
- Require each recommendation source relationship to resolve within that candidate's own members, including retained removed-source passages.
- Keep recommendation model choices separate from original/default decision models. Default implementation models use the mapped catalog rule when present, otherwise the existing Legacy/Typed default; recommendation models do not replace that behavior.

## Original Assessment And Baseline Metadata

```mermaid
erDiagram
    rule_baselines |o--o| original_assessments : owns
    candidate_members |o--o| original_assessments : owns
    confidence_levels ||--o{ original_assessments : classifies
    original_assessments ||--o{ original_assessment_uncertainties : records
    original_assessments ||--o{ original_assessment_surfaces : affects
    assessment_surfaces ||--o{ original_assessment_surfaces : names
    original_assessments ||--o{ original_assessment_coverage : compares
    rule_references ||--o{ original_assessment_coverage : identifies
    coverage_relationship_kinds ||--o{ original_assessment_coverage : classifies
    rule_baselines ||--o{ baseline_retirements : proposes
    rule_references ||--o{ baseline_retirements : identifies
    rule_baselines ||--o{ baseline_models : applies
    implementation_models ||--o{ baseline_models : names

    original_assessments {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER member_id FK
        INTEGER confidence_level_id FK
        TEXT source_meaning
        TEXT impact_description
        INTEGER hosted_applicable
        TEXT applicability_rationale
        TEXT selection_rationale
        TEXT confidence_rationale
        INTEGER existing_coverage_score
        TEXT existing_coverage_rationale
    }
    original_assessment_uncertainties {
        INTEGER id PK
        INTEGER assessment_id FK
        INTEGER position
        TEXT text
    }
    original_assessment_surfaces {
        INTEGER id PK
        INTEGER assessment_id FK
        INTEGER surface_id FK
        INTEGER position
    }
    original_assessment_coverage {
        INTEGER id PK
        INTEGER assessment_id FK
        INTEGER rule_reference_id FK
        INTEGER relationship_kind_id FK
        INTEGER position
        TEXT rationale
        TEXT suggested_text
    }
    baseline_retirements {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER rule_reference_id FK
        INTEGER position
    }
    baseline_models {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER implementation_model_id FK
        INTEGER position
    }
```

The original assessment also stores its title, identity, optional evaluator/time, and all seven scoring factors: severity, frequency, breadth, Hosted detectability, evidence strength, false-positive risk, and redundancy. Each factor and the existing-coverage score is an integer from `0` through `5`.

- Preserve original meaning, applicability, rationale, uncertainty, affected surfaces, and related-rule evidence independently of later wording and decisions.
- Keep uncertainty, surface membership, coverage, retirement proposals, and implementation-model membership in child rows rather than JSON columns.
- Require uncertainty evidence for low/medium confidence through the confidence lookup and store validation.
- Keep baseline retirement proposals separate from current maintainer-selected retirements. An AI proposal is not permission to retire a rule.
- Retain one original baseline and assessment for the fixed intake, not a chain of historical snapshots.

Each `original_assessments` row belongs to exactly one baseline or one member. Nullable `baseline_id` and `member_id` are individually unique, with a check rejecting both-or-neither ownership. The same assessment identity may appear in a synthesized parent and an original member without sharing or overwriting their evidence.

## Imported Rule Issues And Advisory Operations

```mermaid
erDiagram
    issue_references ||--o| rule_issues : identifies
    rule_issues ||--o{ issue_rule_ids : identifies
    rule_issues ||--o{ issue_candidates : affects
    rule_issues ||--o{ issue_rules : quotes
    issue_rules ||--o{ issue_rule_candidates : maps
    rule_issues ||--o{ issue_relationships : relates
    rule_issues ||--o{ issue_operations : recommends
    issue_operations ||--o{ issue_operation_retirements : proposes
    rule_references ||--o{ issue_rule_ids : identifies
    rule_references ||--o{ issue_rules : identifies
    rule_references ||--o{ issue_operation_retirements : identifies
    rule_baselines ||--o{ issue_candidates : identifies
    rule_baselines ||--o{ issue_rule_candidates : identifies
    rule_baselines ||--o{ issue_relationships : identifies
    rule_baselines ||--o{ issue_operations : identifies

    rule_issues {
        INTEGER id PK
        INTEGER issue_reference_id FK
        INTEGER classification_id FK
        INTEGER position UK
        INTEGER blocking
        TEXT label
        TEXT title
        TEXT banner_message
        TEXT assessment_summary
        INTEGER wording_status_id FK
        INTEGER wording_label_id FK
        INTEGER wording_presentation_id FK
        INTEGER wording_rule_reference_id FK
        TEXT wording_text
        TEXT wording_reason
        TEXT action_summary
    }
    issue_rule_ids {
        INTEGER id PK
        INTEGER issue_id FK
        INTEGER rule_reference_id FK
        INTEGER position
        INTEGER protected_position
    }
    issue_candidates {
        INTEGER id PK
        INTEGER issue_id FK
        INTEGER baseline_id FK
        INTEGER position
    }
    issue_rules {
        INTEGER id PK
        INTEGER issue_id FK
        INTEGER rule_reference_id FK
        INTEGER status_id FK
        INTEGER disposition_id FK
        TEXT text
        INTEGER position
    }
    issue_rule_candidates {
        INTEGER id PK
        INTEGER issue_rule_id FK
        INTEGER baseline_id FK
        INTEGER position
    }
    issue_relationships {
        INTEGER id PK
        INTEGER issue_id FK
        INTEGER source_rule_reference_id FK
        INTEGER related_rule_reference_id FK
        INTEGER baseline_id FK
        INTEGER relationship_kind_id FK
        INTEGER kind_id FK
        TEXT rationale
        INTEGER position
    }
    issue_operations {
        INTEGER id PK
        INTEGER issue_id FK
        INTEGER baseline_id FK
        INTEGER rule_reference_id FK
        INTEGER action_id FK
        TEXT text
        INTEGER position
    }
    issue_operation_retirements {
        INTEGER id PK
        INTEGER operation_id FK
        INTEGER rule_reference_id FK
        INTEGER position
    }
```

- Preserve issue labels, banners, classification, blocking metadata, quoted participant wording, relationships, assessment summary, wording, and advisory operations.
- Preserve independent `ruleIds` and quoted `rules` ordering. Nullable `protected_position` records the independently ordered protected subset without duplicating participant identities.
- Resolve every supplied rule and candidate reference through its integer identity. Intake also rejects relationships, participant mappings, wording references, and operation targets outside that issue's declared participants/candidates.
- Preserve selected, canonical, and unresolved wording shapes. Unresolved wording retains its reason, not fabricated text or a source rule.
- Do not apply advisory operations, authorize retirement, or initialize a guessed current issue resolution. The UI must derive current applicability from saved work and Plan state.

## Saved Decisions, Overrides, And Bulk Ownership

```mermaid
erDiagram
    rule_baselines ||--o| decisions : saves
    rule_baselines ||--o| applicability_overrides : overrides
    override_states ||--o{ applicability_overrides : classifies
    maintainer_identities ||--o{ applicability_overrides : attributes
    identity_types ||--o{ maintainer_identities : identifies
    membership_sources ||--o{ decisions : selects
    rule_actions |o--o{ decisions : chooses
    decisions ||--o{ decision_retirements : selects
    rule_references ||--o{ decision_retirements : identifies
    decisions ||--o{ decision_models : applies
    implementation_models ||--o{ decision_models : names
    bulk_scopes ||--o{ bulk_operations : scopes
    bulk_operations ||--o{ bulk_operation_members : owns
    decisions ||--o| bulk_operation_members : participates

    decisions {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER revision
        INTEGER has_saved_edits
        INTEGER action_id FK
        INTEGER membership_source_id FK
        TEXT proposed_text
        TEXT rationale
    }
    applicability_overrides {
        INTEGER id PK
        INTEGER baseline_id FK
        INTEGER revision
        INTEGER state_id FK
        INTEGER recorded_by_id FK
        TEXT rationale
        TEXT recorded_at
    }
    maintainer_identities {
        INTEGER id PK
        INTEGER identity_type_id FK
        TEXT login UK
    }
    decision_retirements {
        INTEGER id PK
        INTEGER decision_id FK
        INTEGER rule_reference_id FK
    }
    decision_models {
        INTEGER id PK
        INTEGER decision_id FK
        INTEGER implementation_model_id FK
    }
    bulk_operations {
        INTEGER id PK
        TEXT operation_key UK
        INTEGER scope_id FK
        INTEGER revision
    }
    bulk_operation_members {
        INTEGER id PK
        INTEGER operation_id FK
        INTEGER decision_id FK
        INTEGER position
    }
```

`decisions.baseline_id` and `applicability_overrides.baseline_id` are individually unique. `bulk_operation_members.decision_id` is also unique: a decision can belong to at most one current bulk operation.

- Derive `inPlan` from `membership_sources.is_selected`; do not store a second selection flag on decisions. Membership names are `none`, `manual`, `override`, and `bulk`.
- Permit a nullable `action_id` when saved wording leaves the previous choice unavailable. Saved wording alone does not establish a valid action or publication readiness.
- Record a provisional applicability override against the original baseline. Its source binding comes from that baseline's source; the original assessment remains excluded.
- Require a backend-validated CODEOWNER identity when saving an override. `maintainer_identities` records attribution only and cannot authenticate a later request.
- Preserve an override when restoring original wording, but clear Plan membership. Reopening or editing its rationale must not automatically select it again.
- Validate bulk acceptance against untouched defaults, complete original assessment evidence, the original recommendation, and backend-loaded catalog context. A mapped update must actually change current Hosted wording.
- Transfer a bulk-owned candidate to manual membership after a successful changed-wording Save or a manual decision save. Remove only its membership row; preserve the operation's other members.
- Undo only the operation's remaining bulk-owned members. Do not erase newer manual drafts or other operations.
- Guard candidate, override, and operation writes using revisions. Bulk Undo also checks the originating integer operation identity, preventing a stale request from targeting a recreated external operation key.

### Restore And Reset Are Different Operations

| Operation | Result |
| --- | --- |
| Original-baseline Restore | Restore original wording/models/retirement proposals, choose maintainer `no-change`, clear rationale and Plan/bulk membership, retain any applicability override, and retain an explicit saved-decision marker |
| Candidate Reset | Restore defaults and clear the candidate's override, Plan/bulk membership, and explicit saved-decision marker |
| Bulk Undo | Reset only current members of the identified operation; preserve detached manual work |
| Scoped Plan Undo | Reset the explicitly requested selected candidates in the requested membership scope, including their overrides, in one transaction |

## Relationship Checks And Retained Evidence

```mermaid
erDiagram
    decisions ||--o| check_attempts : tracks
    decisions ||--o| check_results : retains
    check_statuses ||--o{ check_attempts : classifies
    failure_codes |o--o{ check_attempts : diagnoses
    check_attempts ||--o{ pending_comparisons : binds
    rule_references ||--o{ pending_comparisons : identifies
    comparison_statuses ||--o{ pending_comparisons : classifies
    check_results ||--o{ check_comparisons : preserves
    rule_references ||--o{ check_comparisons : identifies
    comparison_statuses ||--o{ check_comparisons : classifies
    check_results ||--o{ check_findings : records
    check_validation_states ||--o{ check_results : certifies
    check_comparisons ||--o{ check_findings : subject
    check_comparisons ||--o{ check_findings : related
    relationship_kinds ||--o{ check_findings : classifies
    models ||--o{ check_attempts : evaluates
    models ||--o{ check_results : evaluated
    reasoning_efforts ||--o{ check_attempts : configures
    reasoning_efforts ||--o{ check_results : configured

    check_attempts {
        INTEGER id PK
        INTEGER decision_id FK
        INTEGER status_id FK
        INTEGER model_id FK
        INTEGER reasoning_effort_id FK
        INTEGER failure_code_id FK
        TEXT request_id
        TEXT proposed_text
        TEXT authority_sha256
    }
    pending_comparisons {
        INTEGER id PK
        INTEGER check_attempt_id FK
        INTEGER rule_reference_id FK
        INTEGER status_id FK
        TEXT text
    }
    check_results {
        INTEGER id PK
        INTEGER decision_id FK
        INTEGER model_id FK
        INTEGER reasoning_effort_id FK
        INTEGER validation_state_id FK
        TEXT request_id
        TEXT proposed_text
        TEXT checked_at
    }
    check_validation_states {
        INTEGER id PK
        TEXT name UK
    }
    check_comparisons {
        INTEGER id PK
        INTEGER check_result_id FK
        INTEGER rule_reference_id FK
        INTEGER status_id FK
        TEXT text
    }
    check_findings {
        INTEGER id PK
        INTEGER check_result_id FK
        INTEGER subject_comparison_id FK
        INTEGER related_comparison_id FK
        INTEGER relationship_kind_id FK
        TEXT rule_quote
        TEXT related_quote
        TEXT rationale
    }
```

There is **no foreign key from an attempt to its accepted result**. Each separately references the decision, allowing a failed newer attempt to coexist with the last accepted evidence.

- Retain at most one current/latest attempt and one last accepted result per decision, not a permanent request-history graph.
- Bind attempts and results to exact wording, source/catalog/protected-rule hashes, checker authority, request identity, input/snapshot identifiers, and model/effort.
- Preserve comparison wording as evidence of what was actually checked. These text copies are not current catalog authority.
- Require both finding comparison references to belong to the same result using composite foreign keys:
  - Use `(subject_comparison_id, check_result_id)` to reference `check_comparisons(id, check_result_id)`.
  - Use `(related_comparison_id, check_result_id)` to reference the same parent key.
- Persist accepted evidence and validated context together. Replacing accepted evidence replaces its comparison/finding children transactionally.
- Preserve the last accepted evidence when a later check fails, becomes stale, or is interrupted. Retained evidence is not automatically valid approval proof.
- Distinguish `retained-evidence` from `backend-validated` through `check_validation_states`. Browser recovery retains check wording, findings, model, and timestamps but cannot establish backend approval proof.
- Allow missing request/hash/model context only for failed attempts that never obtained that context. Do not fabricate identifiers or hashes; validated approval results require complete bindings.
- Preserve checks across selection-only changes. Changed wording invalidates the subject's check; restoring earlier wording does not revive it.
- Verify current required comparison wording before approval. A changed sibling can make retained coverage insufficient even when the subject's saved wording is unchanged.
- Recover interrupted requests without replaying AI. Restart alone does not invalidate an otherwise-current validated check.

## Conversations And Messages

```mermaid
erDiagram
    working_set ||--o{ conversations : contains
    rule_baselines |o--o{ conversations : candidate_target
    issue_references |o--o{ conversations : issue_target
    chat_view_kinds ||--o{ conversations : scopes
    conversations ||--o{ messages : contains
    message_roles ||--o{ messages : speaks
    message_statuses ||--o{ messages : classifies
    failure_codes |o--o{ messages : diagnoses
    models |o--o{ messages : attributes
    reasoning_efforts |o--o{ messages : attributes

    conversations {
        INTEGER id PK
        INTEGER working_set_id FK
        INTEGER view_kind_id FK
        INTEGER baseline_id FK
        INTEGER issue_reference_id FK
        INTEGER is_issue
        TEXT composer
        INTEGER composer_revision
    }
    messages {
        INTEGER id PK
        INTEGER conversation_id FK
        INTEGER position
        INTEGER role_id FK
        INTEGER status_id FK
        INTEGER error_code_id FK
        INTEGER model_id FK
        INTEGER reasoning_effort_id FK
        TEXT content
        TEXT request_id
        TEXT suggested_wording
        TEXT submitted_input
    }
```

- Require exactly one conversation target: a candidate baseline or a Rule Issue identity, never both.
- Allow at most one conversation per `(view_kind_id, baseline_id)` or `(view_kind_id, issue_reference_id)`.
- Derive `is_issue` as a virtual integer column. The composite foreign key `(view_kind_id, is_issue)` references `chat_view_kinds(id, is_issue)`, preventing an issue-only view from owning a candidate conversation or vice versa.
- Persist composer input separately from ordered messages. Failed requests must not overwrite newer unsent composer input.
- Preserve advice and suggested wording as chat data; do not apply it automatically to decisions.
- Replace the conversation on confirmed New Chat while preserving composer input. `conversations`, `messages`, and `bulk_operations` use `AUTOINCREMENT`; other tables do not.
- Keep callback ownership tied to conversation/request identity so a deleted conversation's late answer cannot write into its replacement.
- Capture the owning chat view's effective SQL model and reasoning effort in the pending message's transaction. Return that assignment for worker execution and require the accepted response to match it; configuration changes do not rewrite an in-flight assignment.
- Preserve model and effort through conversation load and browser recovery. Both references must be present together or absent together. Older messages with no recorded attribution remain `null`; current configuration is not evidence of their execution model.

## Lookup Associations And Model Configuration

```mermaid
erDiagram
    rule_statuses ||--o{ allowed_rule_actions : permits
    rule_actions ||--o{ allowed_rule_actions : names
    bulk_scopes ||--o{ bulk_scope_actions : permits
    rule_actions ||--o{ bulk_scope_actions : names
    membership_sources |o--o{ plan_undo_scopes : scopes
    tool_configuration ||--o{ model_profiles : configures
    model_profile_kinds ||--o| model_profiles : identifies
    model_profile_kinds ||--o{ chat_view_kinds : routes
    models ||--o{ model_profiles : selects
    model_families |o--o{ models : classifies
    model_retirement_statuses ||--o{ models : describes
    reasoning_efforts ||--o{ model_profiles : selects
    models ||--o{ model_reasoning_efforts : supports
    reasoning_efforts ||--o{ model_reasoning_efforts : permits

    allowed_rule_actions {
        INTEGER id PK
        INTEGER rule_status_id FK
        INTEGER action_id FK
    }
    bulk_scope_actions {
        INTEGER id PK
        INTEGER scope_id FK
        INTEGER action_id FK
    }
    plan_undo_scopes {
        INTEGER id PK
        TEXT name UK
        INTEGER membership_source_id FK
    }
    tool_configuration {
        INTEGER id PK
        INTEGER revision
    }
    model_families {
        INTEGER id PK
        TEXT name UK
        TEXT model_prefix UK
    }
    models {
        INTEGER id PK
        TEXT name UK
        INTEGER family_id FK
        INTEGER retirement_status_id FK
    }
    model_retirement_statuses {
        INTEGER id PK
        TEXT name UK
    }
    model_profiles {
        INTEGER id PK
        INTEGER configuration_id FK
        INTEGER profile_kind_id FK
        INTEGER model_id FK
        INTEGER reasoning_effort_id FK
    }
    model_reasoning_efforts {
        INTEGER id PK
        INTEGER model_id FK
        INTEGER reasoning_effort_id FK
    }
```

- Define controlled vocabularies once in domain-specific lookup tables. Store integer references in working rows and join labels for API responses.
- Resolve IDs by lookup name in store operations, not by assuming the numeric seed assignments.
- Use `allowed_rule_actions` and `bulk_scope_actions` as unique lookup associations, each with its own integer primary key.
- Leave `plan_undo_scopes.membership_source_id` null for `all`; other scope rows identify the particular membership source.
- Register five assignable V1 profiles: `default`, `ruleEvaluation`, `chat-details`, `assessment-details`, and `rule-issue`. Keep the first two explicit. Omit an unset chat override's `model_profiles` row so it inherits the current default pair, rather than copying initial values or storing a partial pair. `chat_view_kinds.model_profile_kind_id` owns panel routing; conversations do not introduce another override layer.
- Share model identities and the effort vocabulary through `models` and `reasoning_efforts`. Store verified CLI-supported combinations in `model_reasoning_efforts`, with a unique model/effort pair and integer foreign keys. Startup establishes the picker cache; during picker use, only explicit Refresh rediscovers metadata. Ordinary selection saves validate the effective pair, including inheritance, against that SQL cache in the same revision-guarded transaction as the profile update, without refreshing associations or retirement notices. Reject absent models and unsupported efforts without fallback. Standalone configuration updates and inference retain fresh CLI checks; cached mappings do not promise permanent availability. Refresh associations without deleting configured or historical models.
- Define model retirement separately from availability: `model_retirement_statuses` has `0 = None`, `1 = Retiring`, and `2 = Retired`, with a non-null default-zero foreign key on `models`. Project `model_pending_deprecation` and `model_deprecated` from CLI info/warning notices, including unselectable supported-family models. Persist statuses and supported pairs in one transaction; expose `retirementStatusId` with choices. Clear status only for discovered models without a notice; retain absent models' last statuses without inferring retirement. Retirement never changes profile eligibility or historical attribution.
- Restrict configured V1 models to the GPT, Anthropic/Claude, Gemini, and Grok families defined in `model_families`. Store their integer family references in `models.family_id`. Unrecognized historical result labels may retain a null family without becoming selectable configuration. The script also requires an enabled exact CLI model and supported effort; branding alone does not prove availability.
- Guard configuration updates with `tool_configuration.revision` and commit the selected profile atomically while preserving other explicit assignments. An explicit chat reset removes only that profile's override. Intake must not replace an existing SQL profile collection.
- Read runtime model choices from SQL, not launch flags or JSON fallback. First-time bootstrap commits the seed profiles to SQL before runtime use.
- Use the [maintainer configuration script](../NewTools/Set-WorkbenchModelConfiguration.ps1) to show or deliberately update profiles without starting the server. Validate the selected replacement against CLI metadata, then save with the revision guard.
- Apply model and effort changes only to future requests. Preserve all persisted working data and otherwise-valid completed checks; a model-only change does not invalidate approval. Keep each result's recorded model and effort as attribution, not a comparison against today's selected model.
- Preserve in-flight request attribution and validate its response against its recorded model and inputs. A subsequent request reads the updated SQL profile. Wording, source, catalog, checker-code authority, and comparison-coverage protections remain in force.
- Read SQL-backed chat configuration before each new question and update the composer icon, model text, and effort then, without polling. An assessment/reconciliation/adjudication process captures one profile for its entire run; concurrent configuration updates remain permitted and apply to later work, not the active process or its recorded attribution.
- Deduplicate safe diagnostic codes in `failure_codes`. Do not persist arbitrary error output or secret-bearing diagnostics there.
- Keep free-form wording, explanations, quotes, external identifiers, timestamps, and validation bindings as text. Booleans and numeric ranges remain integer constraints, not lookup rows.

### Controlled-Value Foreign-Key Inventory

| Working or association table | Foreign-key column | Lookup table |
| --- | --- | --- |
| `rule_references` | `status_id` | `rule_statuses` |
| `rule_baselines` | `action_id`, `category_id` | `rule_actions`, `rule_categories` |
| `rule_baselines` | `review_state_id`, `mapping_state_id` | `candidate_review_states`, `catalog_mapping_states` |
| `source_definitions` | `lane_id` | `source_lanes` |
| `source_files` | `source_definition_id` | `source_definitions` |
| `source_passages` | `lane_id`, `provenance_id`, `transition_id`, `surface_id` | `source_lanes`, `provenance_kinds`, `source_transitions`, `assessment_surfaces` |
| `catalog_mapping_states` | `rule_status_id` | `rule_statuses` |
| `candidate_members` | `mapping_state_id` | `catalog_mapping_states` |
| `recommendations` | `action_id`, `id_state_id`, `category_id` | `rule_actions`, `recommendation_id_states`, `rule_categories` |
| `recommendation_provenance` | `provenance_id` | `provenance_kinds` |
| `recommendation_models` | `implementation_model_id` | `implementation_models` |
| `recommendation_coverage` | `relationship_kind_id` | `coverage_relationship_kinds` |
| `recommendation_sources` | `relationship_kind_id` | `source_relationship_kinds` |
| `rule_issues` | `classification_id`, `wording_status_id`, `wording_label_id`, `wording_presentation_id` | `issue_classifications`, `issue_wording_statuses`, `issue_wording_labels`, `issue_wording_presentations` |
| `issue_rules` | `status_id`, `disposition_id` | `rule_statuses`, `issue_rule_dispositions` |
| `issue_relationships` | `relationship_kind_id`, `kind_id` | `coverage_relationship_kinds`, `issue_relationship_kinds` |
| `issue_operations` | `action_id` | `rule_actions` |
| `allowed_rule_actions` | `rule_status_id`, `action_id` | `rule_statuses`, `rule_actions` |
| `baseline_models`, `decision_models` | `implementation_model_id` | `implementation_models` |
| `models` | `family_id` | `model_families` |
| `models` | `retirement_status_id` | `model_retirement_statuses` |
| `original_assessments` | `confidence_level_id` | `confidence_levels` |
| `original_assessment_surfaces` | `surface_id` | `assessment_surfaces` |
| `original_assessment_coverage` | `relationship_kind_id` | `coverage_relationship_kinds` |
| `decisions` | `action_id`, `membership_source_id` | `rule_actions`, `membership_sources` |
| `applicability_overrides` | `state_id` | `override_states` |
| `maintainer_identities` | `identity_type_id` | `identity_types` |
| `bulk_operations` | `scope_id` | `bulk_scopes` |
| `bulk_scope_actions` | `scope_id`, `action_id` | `bulk_scopes`, `rule_actions` |
| `plan_undo_scopes` | `membership_source_id` | `membership_sources` |
| `model_profiles` | `profile_kind_id`, `model_id`, `reasoning_effort_id` | `model_profile_kinds`, `models`, `reasoning_efforts` |
| `model_reasoning_efforts` | `model_id`, `reasoning_effort_id` | `models`, `reasoning_efforts` |
| `chat_view_kinds` | `model_profile_kind_id` | `model_profile_kinds` |
| `check_attempts` | `status_id`, `model_id`, `reasoning_effort_id`, `failure_code_id` | `check_statuses`, `models`, `reasoning_efforts`, `failure_codes` |
| `pending_comparisons`, `check_comparisons` | `status_id` | `comparison_statuses` |
| `check_results` | `model_id`, `reasoning_effort_id`, `validation_state_id` | `models`, `reasoning_efforts`, `check_validation_states` |
| `check_findings` | `relationship_kind_id` | `relationship_kinds` |
| `conversations` | `view_kind_id` | `chat_view_kinds` |
| `messages` | `role_id`, `status_id`, `error_code_id`, `model_id`, `reasoning_effort_id` | `message_roles`, `message_statuses`, `failure_codes`, `models`, `reasoning_efforts` |
| `audits` | `action_id`, `outcome_id` | `audit_actions`, `audit_outcomes` |

For example, `message_statuses` maps `0` to `pending`, `2` to `accepted`, `3` to `failed`, and `4` to `interrupted`. Message rows store `status_id`, not a repeated status string. The readable labels remain available through joins.

## Operational Audit

```mermaid
erDiagram
    audit_actions ||--o{ audits : identifies
    audit_outcomes ||--o{ audits : classifies
    audits ||--o{ audit_items : describes

    audits {
        INTEGER id PK
        INTEGER action_id FK
        INTEGER outcome_id FK
        TEXT recorded_at
        TEXT comment
    }
    audit_items {
        INTEGER id PK
        INTEGER audit_id FK
        INTEGER position
        TEXT item_key
    }
```

- Record the action, outcome, a safe self-contained explanation, and affected diagnostic identifiers.
- Treat `audit_items.item_key` as a diagnostic/correlation value, not a foreign key to mutable candidate, message, or decision rows.
- Keep audit explanations useful without retaining an entire catalog-history graph or CLI session.
- Do not put credentials, personal machine paths, authentication material, or raw secret-bearing failures into audit comments.

## Transactions, Recovery, And Remaining Work

- Enable SQLite foreign keys, use strict tables, and wrap writes in `BEGIN IMMEDIATE` transactions.
- Read `loadWorkingData` inside one read transaction so the returned collections describe one consistent saved state.
- Initialize from schema-validated v4 artifacts through `initializeFromDisplay`, without invoking AI. Persist all SQL-owned evidence and saved-work data atomically.
- Return `displayEvidence`, the complete imported `ruleIssues` artifact, model profiles, decisions, original baselines, overrides, bulk operations, relationship checks, conversations, and audits. `displayEvidence` is intentionally not a complete display artifact: the integration backend must attach current authoritative catalog and capacity data.
- Reconstruct the existing display response in the backend from relational SQL evidence, current catalog/protected inputs, and freshly computed guidance capacity. Ordinary startup, named operations, check/chat runtime metadata, and workers do not require display or Rule Issue JSON files on disk. Runtime serialization is not a second persistent working-data store.
- Use validated artifacts only for explicit intake/recovery. Reopen initialized SQL into an empty served site without generating new assessments or initializing over saved work. An uninitialized database exposes the existing explicit initialization flow without advertising check/chat metadata; stale catalog bindings fail without an artifact fallback.
- Keep current catalog wording, protected files, generator policy, and computed capacity outside this working store. Catalog identity references and captured comparison evidence are not a competing published catalog.
- Use database schema version `8`, including model-family, model-retirement, chat-attribution, panel-profile, and supported-effort foreign keys. Ordinary reads reject schemas 5, 6, and 7 with explicit upgrade guidance; unsupported earlier schemas remain untouched.
- Upgrade schemas 5, 6, and 7 only through [Update-WorkbenchWorkingStore.ps1](../NewTools/Update-WorkbenchWorkingStore.ps1) with explicit `-Upgrade`, after stopping the New server and workers. Add the retirement lookup, model reference defaulting to None, and an audit entry in one transaction. Schemas 5 and 6 also gain chat-profile kinds, panel mappings, and the supported-effort table; schema 5 gains nullable message references. Disable foreign-key enforcement only on the upgrade connection to add the non-null reference, check all references before commit, and restore enforcement afterward. Preserve existing work, settings, attribution, and request states; unset chats inherit default without reseeding. Roll back DDL, the version, and audit together on failure. An already-current schema produces a no-change result.
- Never open SQL from upgrade help or `-WhatIf`, initialize a missing database during upgrade, infer historical model attribution, or replay requests during upgrade. This path is not browser migration, live deployment, or approval to touch a running instance.
- Reject initialization over an existing database or replacement of an existing working set. Do not silently initialize an empty store when saved data is missing.
- Roll back grouped writes when any requested candidate fails validation or has a stale revision.
- Preserve prior saved decisions and evidence after a failed operation. Report uncertainty rather than compensate with a whole-session overwrite.
- Recover schema-7 New browser work during the intake transaction. Preserve original intake evidence independently of saved decisions, bulk ownership, overrides, check evidence, and chat history. Reject invalid recovery atomically and leave the original browser work untouched.
- Preserve chat questions, answers, suggestions, request identities, recorded model attribution, displayed durations, and unsent composer input. Recover unanswered turns as interrupted, never replay them.
- Attach current authoritative catalog and capacity data in the backend, then project SQL decisions and checks into the existing browser UI. Ordinary saves use named operations and revisions, never whole-session replacement.
- Prepare chat requests atomically against saved history and composer identity before inference. Accept answers in SQL before HTTP delivery; reconcile an accepted answer after lost delivery without replaying the question or replacing newer input.
- Settle only the exact pending request on worker completion, disconnection, or shutdown. Startup marks interrupted requests without replay; accepted answers and checks cannot be invalidated by late cleanup.
- Keep live migration separate. Capture memory-only conversations from their originating open page before any reload, and recover the complete snapshot transactionally. A fresh page refuses initialization over existing browser work; no draft-file portability is reintroduced.
- Preserve one continuous conversation per item/view until explicit New Chat. Catalog application and completed-work cleanup must not clear those conversations.
- Implement and verify local catalog application and exact completed-work cleanup separately. Do not infer export cleanup or live migration from this schema.

The [focused SQL tests](../NewTools/tests/sqlite-working-store.test.mjs) cover implemented persistence behavior:

```powershell
node --test .\hosted_copilot\NewTools\tests\sqlite-working-store.test.mjs
```

This test command does not stage or refresh Workbench assets, interact with live browsers, or run AI. The owning Workbench harness also provides isolated `sql-first-runtime`, `rule-assistance`, `relationship-production-server`, and `browser-playwright-journeys -Journey storage-isolation` checks. The runtime check removes disposable intake artifacts and verifies complete saved-work parity, stable check/chat authority, and stale-binding rejection. Focused passes do not establish full regression parity or authorize live recovery.
