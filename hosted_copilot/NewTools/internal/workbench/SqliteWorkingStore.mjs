import { DatabaseSync } from "node:sqlite";
import { existsSync, lstatSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

export class WorkingStoreError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "WorkingStoreError";
    this.code = code;
  }
}

function requireValue(condition, message, code = "invalid-input") {
  if (!condition) throw new WorkingStoreError(code, message);
}

function requireText(value, field, maximum = 20000, allowEmpty = false) {
  requireValue(typeof value === "string" && value.length <= maximum
    && (allowEmpty || value.trim().length > 0) && !value.includes("\0"), `${field} is invalid`);
  return value;
}

function requireHash(value, field) {
  requireValue(typeof value === "string" && /^[a-f0-9]{64}$/.test(value), `${field} is invalid`);
  return value;
}

function requireId(value, field) {
  requireValue(typeof value === "string" && /^[A-Z]+(?:-[A-Z0-9]+)+-[0-9]{3}[A-Z]?$/.test(value)
    && value.length <= 32, `${field} is invalid`);
  return value;
}

function requireRequestId(value) {
  requireValue(typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value),
    "Request identity is invalid");
  return value;
}

function requireUnique(values, field, validate) {
  requireValue(Array.isArray(values) && new Set(values).size === values.length, `${field} is invalid`);
  values.forEach(value => validate(value, field));
  return values;
}

function requireFields(value, required, optional = []) {
  requireValue(value && typeof value === "object" && !Array.isArray(value)
    && required.every(field => Object.hasOwn(value, field))
    && Object.keys(value).every(field => required.includes(field) || optional.includes(field)),
  "Evidence contains missing or unsupported fields");
}

const overlapDecisionSchema = `
CREATE TABLE finding_keep_both (
  id INTEGER PRIMARY KEY,
  finding_id INTEGER NOT NULL UNIQUE REFERENCES check_findings(id) ON DELETE CASCADE,
  recorded_by_id INTEGER NOT NULL REFERENCES maintainer_identities(id),
  note TEXT NOT NULL
) STRICT;
`;

const schema = `
CREATE TABLE rule_statuses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  is_catalog INTEGER NOT NULL CHECK (is_catalog IN (0, 1)),
  can_map_candidate INTEGER NOT NULL CHECK (can_map_candidate IN (0, 1))
) STRICT;
INSERT INTO rule_statuses VALUES (0, 'active', 1, 1), (1, 'retired', 1, 1), (2, 'protected', 1, 0), (3, 'proposed', 0, 1);
CREATE TABLE rule_actions (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO rule_actions VALUES (0, 'no-change'), (1, 'add'), (2, 'update'), (3, 'retire'), (4, 'restore'), (5, 'exclude'), (6, 'defer');
CREATE TABLE allowed_rule_actions (
  id INTEGER PRIMARY KEY,
  rule_status_id INTEGER NOT NULL REFERENCES rule_statuses(id),
  action_id INTEGER NOT NULL REFERENCES rule_actions(id),
  UNIQUE (rule_status_id, action_id)
) STRICT;
INSERT INTO allowed_rule_actions (rule_status_id, action_id)
  VALUES (0, 0), (0, 2), (0, 3), (0, 6), (1, 0), (1, 4), (1, 6), (3, 0), (3, 1), (3, 5), (3, 6);
CREATE TABLE membership_sources (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  is_selected INTEGER NOT NULL CHECK (is_selected IN (0, 1)),
  allows_decision_save INTEGER NOT NULL CHECK (allows_decision_save IN (0, 1))
) STRICT;
INSERT INTO membership_sources VALUES (0, 'none', 0, 1), (1, 'manual', 1, 1), (2, 'override', 1, 1), (3, 'bulk', 1, 0);
CREATE TABLE implementation_models (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO implementation_models VALUES (0, 'legacy'), (1, 'typed'), (2, 'framework');
CREATE TABLE model_profile_kinds (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO model_profile_kinds VALUES (0, 'default'), (1, 'ruleEvaluation'),
  (2, 'chat-details'), (3, 'assessment-details'), (4, 'rule-issue');
CREATE TABLE model_families (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  model_prefix TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO model_families VALUES (0, 'GPT', 'gpt-'), (1, 'Anthropic', 'claude-'), (2, 'Gemini', 'gemini-'), (3, 'Grok', 'grok-');
CREATE TABLE model_retirement_statuses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO model_retirement_statuses VALUES (0, 'None'), (1, 'Retiring'), (2, 'Retired');
CREATE TABLE models (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  family_id INTEGER REFERENCES model_families(id),
  retirement_status_id INTEGER NOT NULL DEFAULT 0 REFERENCES model_retirement_statuses(id)
) STRICT;
CREATE TABLE reasoning_efforts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO reasoning_efforts VALUES (0, 'low'), (1, 'medium'), (2, 'high'), (3, 'xhigh');
CREATE TABLE model_reasoning_efforts (
  id INTEGER PRIMARY KEY,
  model_id INTEGER NOT NULL REFERENCES models(id),
  reasoning_effort_id INTEGER NOT NULL REFERENCES reasoning_efforts(id),
  UNIQUE (model_id, reasoning_effort_id)
) STRICT;
CREATE TABLE check_statuses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  is_failure INTEGER NOT NULL CHECK (is_failure IN (0, 1))
) STRICT;
INSERT INTO check_statuses VALUES (0, 'checking', 0), (1, 'current', 0), (2, 'failed', 1), (3, 'stale', 1), (4, 'interrupted', 1);
CREATE TABLE comparison_statuses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO comparison_statuses VALUES (0, 'active'), (1, 'protected'), (2, 'proposed');
CREATE TABLE relationship_kinds (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO relationship_kinds VALUES (0, 'equivalent'), (1, 'partial-overlap'), (2, 'conflicts');
CREATE TABLE chat_view_kinds (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  is_issue INTEGER NOT NULL CHECK (is_issue IN (0, 1)),
  model_profile_kind_id INTEGER NOT NULL REFERENCES model_profile_kinds(id),
  UNIQUE (id, is_issue)
) STRICT;
INSERT INTO chat_view_kinds VALUES (0, 'candidate-sources', 0, 2), (1, 'assessment-results', 0, 3), (2, 'rule-issues', 1, 4);
CREATE TABLE message_roles (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO message_roles VALUES (0, 'user'), (1, 'assistant');
CREATE TABLE message_statuses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  is_failure INTEGER NOT NULL CHECK (is_failure IN (0, 1))
) STRICT;
INSERT INTO message_statuses VALUES (0, 'pending', 0), (2, 'accepted', 0), (3, 'failed', 1), (4, 'interrupted', 1);
CREATE TABLE failure_codes (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
CREATE TABLE audit_actions (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO audit_actions VALUES (0, 'Initialize Working Data'), (1, 'Save Wording'), (2, 'Save Decisions'),
  (3, 'Check Relationships'), (4, 'AI Assistance'), (5, 'New Chat'), (6, 'Restart Recovery'),
  (7, 'Restore Original Baseline'), (8, 'Save Applicability Override'), (9, 'Remove Applicability Override'),
  (10, 'Bulk Selection'), (11, 'Bulk Undo'), (12, 'Plan Undo'), (13, 'Reset Candidate'),
  (14, 'Save Configuration'), (15, 'Recover Browser Work'), (16, 'Upgrade Working Store');
CREATE TABLE audit_outcomes (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO audit_outcomes VALUES (0, 'Succeeded'), (1, 'Started'), (2, 'Interrupted'), (3, 'Failed');
CREATE TABLE rule_categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO rule_categories VALUES (0, 'implementation'), (1, 'testing'), (2, 'documentation');
CREATE TABLE assessment_surfaces (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO assessment_surfaces VALUES (0, 'repository'), (1, 'implementation'), (2, 'testing'), (3, 'documentation'), (4, 'review-skill');
CREATE TABLE confidence_levels (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  requires_uncertainty INTEGER NOT NULL CHECK (requires_uncertainty IN (0, 1))
) STRICT;
INSERT INTO confidence_levels VALUES (0, 'low', 1), (1, 'medium', 1), (2, 'high', 0);
CREATE TABLE coverage_relationship_kinds (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  allows_issue INTEGER NOT NULL CHECK (allows_issue IN (0, 1))
) STRICT;
INSERT INTO coverage_relationship_kinds VALUES (0, 'equivalent', 1), (1, 'partial-overlap', 1),
  (2, 'assessment-extends-hosted', 1), (3, 'assessment-narrows-hosted', 1), (4, 'conflicts', 1), (5, 'related', 0), (6, 'none', 0);
CREATE TABLE override_states (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO override_states VALUES (0, 'provisional');
CREATE TABLE identity_types (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO identity_types VALUES (0, 'github-cli');
CREATE TABLE maintainer_identities (
  id INTEGER PRIMARY KEY,
  login TEXT NOT NULL UNIQUE,
  identity_type_id INTEGER NOT NULL REFERENCES identity_types(id)
) STRICT;
CREATE TABLE bulk_scopes (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;
INSERT INTO bulk_scopes VALUES (0, 'add'), (1, 'update'), (2, 'actionable');
CREATE TABLE bulk_scope_actions (
  id INTEGER PRIMARY KEY,
  scope_id INTEGER NOT NULL REFERENCES bulk_scopes(id),
  action_id INTEGER NOT NULL REFERENCES rule_actions(id),
  UNIQUE (scope_id, action_id)
) STRICT;
INSERT INTO bulk_scope_actions (scope_id, action_id) VALUES (0, 1), (1, 2), (2, 1), (2, 2);
CREATE TABLE plan_undo_scopes (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  membership_source_id INTEGER REFERENCES membership_sources(id)
) STRICT;
INSERT INTO plan_undo_scopes VALUES (0, 'all', NULL), (1, 'manual', 1), (2, 'bulk', 3), (3, 'override', 2);
CREATE TABLE source_lanes (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO source_lanes VALUES (0, 'contributor'), (1, 'interactive'), (2, 'maintainer');
CREATE TABLE source_definitions (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  lane_id INTEGER NOT NULL UNIQUE REFERENCES source_lanes(id)
) STRICT;
INSERT INTO source_definitions VALUES (0, 'contributor-guidance', 0), (1, 'interactive-toolkit', 1), (2, 'maintainer-proposals', 2);
CREATE TABLE provenance_kinds (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  allows_recommendation INTEGER NOT NULL CHECK (allows_recommendation IN (0, 1))
) STRICT;
INSERT INTO provenance_kinds VALUES (0, 'published-upstream-standard', 1), (1, 'confirmed-maintainer-convention', 1),
  (2, 'inferred-maintainer-convention', 1), (3, 'local-safeguard', 1), (4, 'unclassified', 0);
CREATE TABLE source_transitions (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO source_transitions VALUES (0, 'current'), (1, 'added'), (2, 'changed'), (3, 'moved'),
  (4, 'source-lifecycle-changed'), (5, 'removed'), (6, 'reappeared');
CREATE TABLE candidate_review_states (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO candidate_review_states VALUES (0, 'recommended'), (1, 'deferred'), (2, 'excluded');
CREATE TABLE catalog_mapping_states (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  rule_status_id INTEGER REFERENCES rule_statuses(id)
) STRICT;
INSERT INTO catalog_mapping_states VALUES (0, 'active', 0), (1, 'retired', 1), (2, 'unmapped', NULL);
CREATE TABLE source_relationship_kinds (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO source_relationship_kinds VALUES (0, 'supports'), (1, 'equivalent'), (2, 'included');
CREATE TABLE recommendation_id_states (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO recommendation_id_states VALUES (0, 'existing'), (1, 'tentative');
CREATE TABLE issue_classifications (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO issue_classifications VALUES (0, 'protected-integrity'), (1, 'protected-conflict'), (2, 'protected-coverage'),
  (3, 'contradiction'), (4, 'duplicate'), (5, 'overlap');
CREATE TABLE issue_relationship_kinds (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO issue_relationship_kinds VALUES (0, 'contradiction'), (1, 'duplicate'), (2, 'overlap');
CREATE TABLE issue_rule_dispositions (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO issue_rule_dispositions VALUES (0, 'keep'), (1, 'promote'), (2, 'replace'), (3, 'retire'),
  (4, 'exclude'), (5, 'defer'), (6, 'review');
CREATE TABLE issue_wording_statuses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  has_text INTEGER NOT NULL CHECK (has_text IN (0, 1))
) STRICT;
INSERT INTO issue_wording_statuses VALUES (0, 'canonical', 1), (1, 'selected', 1), (2, 'unresolved', 0);
CREATE TABLE issue_wording_labels (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO issue_wording_labels VALUES (0, 'Canonical Protected Wording'), (1, 'Suggested Consolidated Wording'),
  (2, 'Consolidated Wording Unresolved');
CREATE TABLE issue_wording_presentations (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO issue_wording_presentations VALUES (0, 'section'), (1, 'member');
CREATE TABLE working_set (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  created_at TEXT NOT NULL,
  catalog_sha256 TEXT NOT NULL,
  protected_sha256 TEXT NOT NULL,
  display_generated_at TEXT NOT NULL,
  issues_generated_at TEXT NOT NULL,
  approver_name TEXT NOT NULL DEFAULT ''
) STRICT;
CREATE TABLE source_files (
  id INTEGER PRIMARY KEY,
  working_set_id INTEGER NOT NULL REFERENCES working_set(id),
  position INTEGER NOT NULL,
  source_definition_id INTEGER NOT NULL REFERENCES source_definitions(id),
  source_id TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  UNIQUE (working_set_id, source_definition_id, source_id),
  UNIQUE (working_set_id, position)
) STRICT;
CREATE TABLE issue_source_bindings (
  id INTEGER PRIMARY KEY,
  source_file_id INTEGER NOT NULL UNIQUE REFERENCES source_files(id),
  position INTEGER NOT NULL UNIQUE
) STRICT;
CREATE TABLE source_passages (
  id INTEGER PRIMARY KEY,
  source_file_id INTEGER REFERENCES source_files(id),
  lane_id INTEGER NOT NULL REFERENCES source_lanes(id),
  source_key TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  text TEXT NOT NULL,
  prior_text TEXT,
  content_sha256 TEXT NOT NULL,
  surface_id INTEGER REFERENCES assessment_surfaces(id),
  provenance_id INTEGER NOT NULL REFERENCES provenance_kinds(id),
  transition_id INTEGER NOT NULL REFERENCES source_transitions(id),
  rationale TEXT,
  revision_repository TEXT,
  revision_ref TEXT,
  revision_commit TEXT,
  has_evidence INTEGER NOT NULL CHECK (has_evidence IN (0, 1)),
  has_source_ids INTEGER NOT NULL CHECK (has_source_ids IN (0, 1)),
  CHECK ((revision_repository IS NULL) = (revision_ref IS NULL)),
  CHECK (revision_repository IS NULL OR revision_commit IS NOT NULL)
) STRICT;
CREATE INDEX source_passages_identity ON source_passages(lane_id, source_key);
CREATE TABLE source_evidence (
  id INTEGER PRIMARY KEY,
  passage_id INTEGER NOT NULL REFERENCES source_passages(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  UNIQUE (passage_id, position),
  UNIQUE (passage_id, text)
) STRICT;
CREATE TABLE source_identifiers (
  id INTEGER PRIMARY KEY,
  passage_id INTEGER NOT NULL REFERENCES source_passages(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  source_key TEXT NOT NULL,
  UNIQUE (passage_id, position),
  UNIQUE (passage_id, source_key)
) STRICT;
CREATE TABLE rule_baselines (
  id INTEGER PRIMARY KEY,
  working_set_id INTEGER NOT NULL REFERENCES working_set(id),
  candidate_key TEXT NOT NULL UNIQUE,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  source_passage_id INTEGER NOT NULL REFERENCES source_passages(id),
  position INTEGER NOT NULL UNIQUE,
  review_state_id INTEGER NOT NULL REFERENCES candidate_review_states(id),
  mapping_state_id INTEGER NOT NULL REFERENCES catalog_mapping_states(id),
  mapped_rule_reference_id INTEGER REFERENCES rule_references(id),
  category_id INTEGER NOT NULL REFERENCES rule_categories(id),
  guarded_token_delta INTEGER NOT NULL,
  catalog_sha256 TEXT NOT NULL,
  action_id INTEGER NOT NULL REFERENCES rule_actions(id),
  proposed_text TEXT NOT NULL,
  rationale TEXT NOT NULL
) STRICT;
CREATE TABLE candidate_members (
  id INTEGER PRIMARY KEY,
  baseline_id INTEGER NOT NULL REFERENCES rule_baselines(id),
  source_passage_id INTEGER NOT NULL REFERENCES source_passages(id),
  position INTEGER NOT NULL,
  meaning_rationale TEXT NOT NULL,
  mapping_state_id INTEGER NOT NULL REFERENCES catalog_mapping_states(id),
  mapped_rule_reference_id INTEGER REFERENCES rule_references(id),
  UNIQUE (baseline_id, position)
) STRICT;
CREATE TABLE original_assessments (
  id INTEGER PRIMARY KEY,
  baseline_id INTEGER UNIQUE REFERENCES rule_baselines(id),
  member_id INTEGER UNIQUE REFERENCES candidate_members(id),
  assessment_key TEXT NOT NULL,
  title TEXT NOT NULL,
  source_meaning TEXT NOT NULL,
  impact_description TEXT NOT NULL,
  hosted_applicable INTEGER NOT NULL CHECK (hosted_applicable IN (0, 1)),
  applicability_rationale TEXT NOT NULL,
  severity INTEGER NOT NULL CHECK (severity BETWEEN 0 AND 5),
  frequency INTEGER NOT NULL CHECK (frequency BETWEEN 0 AND 5),
  breadth INTEGER NOT NULL CHECK (breadth BETWEEN 0 AND 5),
  hosted_detectability INTEGER NOT NULL CHECK (hosted_detectability BETWEEN 0 AND 5),
  evidence_strength INTEGER NOT NULL CHECK (evidence_strength BETWEEN 0 AND 5),
  false_positive_risk INTEGER NOT NULL CHECK (false_positive_risk BETWEEN 0 AND 5),
  redundancy INTEGER NOT NULL CHECK (redundancy BETWEEN 0 AND 5),
  selection_rationale TEXT NOT NULL,
  confidence_level_id INTEGER NOT NULL REFERENCES confidence_levels(id),
  confidence_rationale TEXT NOT NULL,
  existing_coverage_score INTEGER NOT NULL CHECK (existing_coverage_score BETWEEN 0 AND 5),
  existing_coverage_rationale TEXT NOT NULL,
  evaluated_at TEXT,
  evaluator TEXT,
  CHECK ((baseline_id IS NOT NULL) != (member_id IS NOT NULL))
) STRICT;
CREATE TABLE original_assessment_uncertainties (
  id INTEGER PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES original_assessments(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  UNIQUE (assessment_id, position),
  UNIQUE (assessment_id, text)
) STRICT;
CREATE TABLE original_assessment_surfaces (
  id INTEGER PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES original_assessments(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  surface_id INTEGER NOT NULL REFERENCES assessment_surfaces(id),
  UNIQUE (assessment_id, position),
  UNIQUE (assessment_id, surface_id)
) STRICT;
CREATE TABLE original_assessment_coverage (
  id INTEGER PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES original_assessments(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  relationship_kind_id INTEGER NOT NULL REFERENCES coverage_relationship_kinds(id),
  rationale TEXT NOT NULL,
  suggested_text TEXT,
  UNIQUE (assessment_id, position)
) STRICT;
CREATE TABLE rule_references (
  id INTEGER PRIMARY KEY,
  working_set_id INTEGER NOT NULL REFERENCES working_set(id),
  rule_id TEXT NOT NULL UNIQUE,
  status_id INTEGER NOT NULL REFERENCES rule_statuses(id)
) STRICT;
CREATE TABLE issue_references (
  id INTEGER PRIMARY KEY,
  working_set_id INTEGER NOT NULL REFERENCES working_set(id),
  issue_key TEXT NOT NULL UNIQUE
) STRICT;
CREATE TABLE recommendations (
  id INTEGER PRIMARY KEY,
  baseline_id INTEGER NOT NULL UNIQUE REFERENCES rule_baselines(id),
  action_id INTEGER NOT NULL REFERENCES rule_actions(id),
  hosted_rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  id_state_id INTEGER NOT NULL REFERENCES recommendation_id_states(id),
  target_rule_reference_id INTEGER REFERENCES rule_references(id),
  category_id INTEGER NOT NULL REFERENCES rule_categories(id),
  text TEXT NOT NULL,
  placement TEXT NOT NULL,
  rationale TEXT NOT NULL,
  needs_review INTEGER NOT NULL CHECK (needs_review IN (0, 1)),
  guarded_token_delta INTEGER NOT NULL,
  has_models INTEGER NOT NULL CHECK (has_models IN (0, 1))
) STRICT;
CREATE TABLE recommendation_provenance (
  id INTEGER PRIMARY KEY,
  recommendation_id INTEGER NOT NULL REFERENCES recommendations(id) ON DELETE CASCADE,
  provenance_id INTEGER NOT NULL REFERENCES provenance_kinds(id),
  position INTEGER NOT NULL,
  UNIQUE (recommendation_id, provenance_id),
  UNIQUE (recommendation_id, position)
) STRICT;
CREATE TABLE recommendation_evidence (
  id INTEGER PRIMARY KEY,
  recommendation_id INTEGER NOT NULL REFERENCES recommendations(id) ON DELETE CASCADE,
  evidence_key TEXT NOT NULL,
  position INTEGER NOT NULL,
  UNIQUE (recommendation_id, evidence_key),
  UNIQUE (recommendation_id, position)
) STRICT;
CREATE TABLE recommendation_models (
  id INTEGER PRIMARY KEY,
  recommendation_id INTEGER NOT NULL REFERENCES recommendations(id) ON DELETE CASCADE,
  implementation_model_id INTEGER NOT NULL REFERENCES implementation_models(id),
  position INTEGER NOT NULL,
  UNIQUE (recommendation_id, implementation_model_id),
  UNIQUE (recommendation_id, position)
) STRICT;
CREATE TABLE recommendation_retirements (
  id INTEGER PRIMARY KEY,
  recommendation_id INTEGER NOT NULL REFERENCES recommendations(id) ON DELETE CASCADE,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  position INTEGER NOT NULL,
  UNIQUE (recommendation_id, rule_reference_id),
  UNIQUE (recommendation_id, position)
) STRICT;
CREATE TABLE recommendation_coverage (
  id INTEGER PRIMARY KEY,
  recommendation_id INTEGER NOT NULL REFERENCES recommendations(id) ON DELETE CASCADE,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  relationship_kind_id INTEGER NOT NULL REFERENCES coverage_relationship_kinds(id),
  position INTEGER NOT NULL,
  rationale TEXT NOT NULL,
  suggested_text TEXT,
  UNIQUE (recommendation_id, position)
) STRICT;
CREATE TABLE recommendation_sources (
  id INTEGER PRIMARY KEY,
  recommendation_id INTEGER NOT NULL REFERENCES recommendations(id) ON DELETE CASCADE,
  source_passage_id INTEGER NOT NULL REFERENCES source_passages(id),
  relationship_kind_id INTEGER NOT NULL REFERENCES source_relationship_kinds(id),
  position INTEGER NOT NULL,
  rationale TEXT NOT NULL,
  UNIQUE (recommendation_id, position)
) STRICT;
CREATE TABLE rule_issues (
  id INTEGER PRIMARY KEY,
  issue_reference_id INTEGER NOT NULL UNIQUE REFERENCES issue_references(id),
  position INTEGER NOT NULL UNIQUE,
  classification_id INTEGER NOT NULL REFERENCES issue_classifications(id),
  label TEXT NOT NULL,
  title TEXT NOT NULL,
  banner_title TEXT NOT NULL,
  banner_message TEXT NOT NULL,
  blocking INTEGER NOT NULL CHECK (blocking IN (0, 1)),
  assessment_summary TEXT NOT NULL,
  action_summary TEXT NOT NULL,
  wording_status_id INTEGER NOT NULL REFERENCES issue_wording_statuses(id),
  wording_label_id INTEGER NOT NULL REFERENCES issue_wording_labels(id),
  wording_presentation_id INTEGER NOT NULL REFERENCES issue_wording_presentations(id),
  wording_text TEXT,
  wording_rule_reference_id INTEGER REFERENCES rule_references(id),
  wording_reason TEXT,
  CHECK ((wording_text IS NOT NULL AND wording_rule_reference_id IS NOT NULL AND wording_reason IS NULL)
    OR (wording_text IS NULL AND wording_rule_reference_id IS NULL AND wording_reason IS NOT NULL))
) STRICT;
CREATE TABLE issue_rule_ids (
  id INTEGER PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES rule_issues(id) ON DELETE CASCADE,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  position INTEGER NOT NULL,
  protected_position INTEGER,
  UNIQUE (issue_id, rule_reference_id),
  UNIQUE (issue_id, position),
  UNIQUE (issue_id, protected_position)
) STRICT;
CREATE TABLE issue_candidates (
  id INTEGER PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES rule_issues(id) ON DELETE CASCADE,
  baseline_id INTEGER NOT NULL REFERENCES rule_baselines(id),
  position INTEGER NOT NULL,
  UNIQUE (issue_id, baseline_id),
  UNIQUE (issue_id, position)
) STRICT;
CREATE TABLE issue_rules (
  id INTEGER PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES rule_issues(id) ON DELETE CASCADE,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  status_id INTEGER NOT NULL REFERENCES rule_statuses(id),
  disposition_id INTEGER NOT NULL REFERENCES issue_rule_dispositions(id),
  text TEXT NOT NULL,
  position INTEGER NOT NULL,
  UNIQUE (issue_id, rule_reference_id),
  UNIQUE (issue_id, position)
) STRICT;
CREATE TABLE issue_rule_candidates (
  id INTEGER PRIMARY KEY,
  issue_rule_id INTEGER NOT NULL REFERENCES issue_rules(id) ON DELETE CASCADE,
  baseline_id INTEGER NOT NULL REFERENCES rule_baselines(id),
  position INTEGER NOT NULL,
  UNIQUE (issue_rule_id, baseline_id),
  UNIQUE (issue_rule_id, position)
) STRICT;
CREATE TABLE issue_relationships (
  id INTEGER PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES rule_issues(id) ON DELETE CASCADE,
  source_rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  related_rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  relationship_kind_id INTEGER NOT NULL REFERENCES coverage_relationship_kinds(id),
  kind_id INTEGER NOT NULL REFERENCES issue_relationship_kinds(id),
  baseline_id INTEGER NOT NULL REFERENCES rule_baselines(id),
  position INTEGER NOT NULL,
  rationale TEXT NOT NULL,
  UNIQUE (issue_id, position)
) STRICT;
CREATE TABLE issue_operations (
  id INTEGER PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES rule_issues(id) ON DELETE CASCADE,
  baseline_id INTEGER NOT NULL REFERENCES rule_baselines(id),
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  action_id INTEGER NOT NULL REFERENCES rule_actions(id),
  text TEXT NOT NULL,
  position INTEGER NOT NULL,
  UNIQUE (issue_id, position)
) STRICT;
CREATE TABLE issue_operation_retirements (
  id INTEGER PRIMARY KEY,
  operation_id INTEGER NOT NULL REFERENCES issue_operations(id) ON DELETE CASCADE,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  position INTEGER NOT NULL,
  UNIQUE (operation_id, rule_reference_id),
  UNIQUE (operation_id, position)
) STRICT;
CREATE TABLE baseline_retirements (
  id INTEGER PRIMARY KEY,
  baseline_id INTEGER NOT NULL REFERENCES rule_baselines(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  UNIQUE (baseline_id, rule_reference_id),
  UNIQUE (baseline_id, position)
) STRICT;
CREATE TABLE baseline_models (
  id INTEGER PRIMARY KEY,
  baseline_id INTEGER NOT NULL REFERENCES rule_baselines(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  implementation_model_id INTEGER NOT NULL REFERENCES implementation_models(id),
  UNIQUE (baseline_id, implementation_model_id),
  UNIQUE (baseline_id, position)
) STRICT;
CREATE TABLE decisions (
  id INTEGER PRIMARY KEY,
  baseline_id INTEGER NOT NULL UNIQUE REFERENCES rule_baselines(id),
  revision INTEGER NOT NULL CHECK (revision >= 0),
  has_saved_edits INTEGER NOT NULL CHECK (has_saved_edits IN (0, 1)),
  action_id INTEGER REFERENCES rule_actions(id),
  proposed_text TEXT NOT NULL,
  rationale TEXT NOT NULL,
  membership_source_id INTEGER NOT NULL REFERENCES membership_sources(id),
  updated_at TEXT NOT NULL
) STRICT;
CREATE TABLE applicability_overrides (
  id INTEGER PRIMARY KEY,
  baseline_id INTEGER NOT NULL UNIQUE REFERENCES rule_baselines(id),
  revision INTEGER NOT NULL CHECK (revision >= 0),
  state_id INTEGER NOT NULL REFERENCES override_states(id),
  rationale TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  recorded_by_id INTEGER NOT NULL REFERENCES maintainer_identities(id)
) STRICT;
CREATE TABLE bulk_operations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  operation_key TEXT NOT NULL UNIQUE,
  scope_id INTEGER NOT NULL REFERENCES bulk_scopes(id),
  revision INTEGER NOT NULL CHECK (revision >= 0),
  created_at TEXT NOT NULL
) STRICT;
CREATE TABLE bulk_operation_members (
  id INTEGER PRIMARY KEY,
  operation_id INTEGER NOT NULL REFERENCES bulk_operations(id) ON DELETE CASCADE,
  decision_id INTEGER NOT NULL UNIQUE REFERENCES decisions(id),
  position INTEGER NOT NULL,
  UNIQUE (operation_id, position)
) STRICT;
CREATE TABLE decision_retirements (
  id INTEGER PRIMARY KEY,
  decision_id INTEGER NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  UNIQUE (decision_id, rule_reference_id),
  UNIQUE (decision_id, position)
) STRICT;
CREATE TABLE decision_models (
  id INTEGER PRIMARY KEY,
  decision_id INTEGER NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  implementation_model_id INTEGER NOT NULL REFERENCES implementation_models(id),
  UNIQUE (decision_id, implementation_model_id),
  UNIQUE (decision_id, position)
) STRICT;
CREATE TABLE tool_configuration (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0)
) STRICT;
CREATE TABLE model_profiles (
  id INTEGER PRIMARY KEY,
  configuration_id INTEGER NOT NULL REFERENCES tool_configuration(id),
  profile_kind_id INTEGER NOT NULL UNIQUE REFERENCES model_profile_kinds(id),
  model_id INTEGER NOT NULL REFERENCES models(id),
  reasoning_effort_id INTEGER NOT NULL REFERENCES reasoning_efforts(id)
) STRICT;
CREATE TABLE check_attempts (
  id INTEGER PRIMARY KEY,
  decision_id INTEGER NOT NULL UNIQUE REFERENCES decisions(id),
  request_id TEXT,
  status_id INTEGER NOT NULL REFERENCES check_statuses(id),
  source_hash TEXT NOT NULL,
  proposed_text TEXT NOT NULL,
  catalog_sha256 TEXT NOT NULL,
  protected_sha256 TEXT NOT NULL,
  authority_sha256 TEXT,
  snapshot_key TEXT,
  input_sha256 TEXT,
  model_id INTEGER REFERENCES models(id),
  reasoning_effort_id INTEGER REFERENCES reasoning_efforts(id),
  failure_code_id INTEGER REFERENCES failure_codes(id),
  updated_at TEXT NOT NULL
) STRICT;
CREATE TABLE pending_comparisons (
  id INTEGER PRIMARY KEY,
  check_attempt_id INTEGER NOT NULL REFERENCES check_attempts(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  status_id INTEGER NOT NULL REFERENCES comparison_statuses(id),
  text TEXT NOT NULL,
  UNIQUE (check_attempt_id, position),
  UNIQUE (check_attempt_id, rule_reference_id, text)
) STRICT;
CREATE TABLE check_validation_states (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO check_validation_states VALUES (0, 'retained-evidence'), (1, 'backend-validated');
CREATE TABLE check_results (
  id INTEGER PRIMARY KEY,
  decision_id INTEGER NOT NULL UNIQUE REFERENCES decisions(id),
  request_id TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  proposed_text TEXT NOT NULL,
  catalog_sha256 TEXT NOT NULL,
  protected_sha256 TEXT NOT NULL,
  authority_sha256 TEXT NOT NULL,
  snapshot_key TEXT NOT NULL,
  input_sha256 TEXT NOT NULL,
  model_id INTEGER NOT NULL REFERENCES models(id),
  reasoning_effort_id INTEGER NOT NULL REFERENCES reasoning_efforts(id),
  elapsed_milliseconds INTEGER NOT NULL,
  checked_at TEXT NOT NULL,
  validation_state_id INTEGER NOT NULL DEFAULT 1 REFERENCES check_validation_states(id)
) STRICT;
CREATE TABLE check_comparisons (
  id INTEGER PRIMARY KEY,
  check_result_id INTEGER NOT NULL REFERENCES check_results(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  rule_reference_id INTEGER NOT NULL REFERENCES rule_references(id),
  status_id INTEGER NOT NULL REFERENCES comparison_statuses(id),
  text TEXT NOT NULL,
  UNIQUE (check_result_id, position),
  UNIQUE (check_result_id, rule_reference_id, text),
  UNIQUE (id, check_result_id)
) STRICT;
CREATE TABLE check_findings (
  id INTEGER PRIMARY KEY,
  check_result_id INTEGER NOT NULL REFERENCES check_results(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  subject_comparison_id INTEGER NOT NULL,
  related_comparison_id INTEGER NOT NULL,
  relationship_kind_id INTEGER NOT NULL REFERENCES relationship_kinds(id),
  rule_quote TEXT NOT NULL,
  related_quote TEXT NOT NULL,
  rationale TEXT NOT NULL,
  UNIQUE (check_result_id, position),
  UNIQUE (check_result_id, subject_comparison_id, related_comparison_id),
  FOREIGN KEY (subject_comparison_id, check_result_id) REFERENCES check_comparisons(id, check_result_id),
  FOREIGN KEY (related_comparison_id, check_result_id) REFERENCES check_comparisons(id, check_result_id)
) STRICT;
CREATE TABLE conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  working_set_id INTEGER NOT NULL REFERENCES working_set(id),
  view_kind_id INTEGER NOT NULL REFERENCES chat_view_kinds(id),
  baseline_id INTEGER REFERENCES rule_baselines(id),
  issue_reference_id INTEGER REFERENCES issue_references(id),
  is_issue INTEGER GENERATED ALWAYS AS (issue_reference_id IS NOT NULL) VIRTUAL,
  composer TEXT NOT NULL,
  composer_revision INTEGER NOT NULL CHECK (composer_revision >= 0),
  UNIQUE (view_kind_id, baseline_id),
  UNIQUE (view_kind_id, issue_reference_id),
  CHECK ((baseline_id IS NOT NULL) != (issue_reference_id IS NOT NULL)),
  FOREIGN KEY (view_kind_id, is_issue) REFERENCES chat_view_kinds(id, is_issue)
) STRICT;
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  role_id INTEGER NOT NULL REFERENCES message_roles(id),
  content TEXT NOT NULL,
  request_id TEXT,
  proposed_text TEXT,
  status_id INTEGER NOT NULL REFERENCES message_statuses(id),
  suggested_wording TEXT,
  error_code_id INTEGER REFERENCES failure_codes(id),
  elapsed_milliseconds INTEGER,
  submitted_input TEXT,
  reasoning_effort_id INTEGER REFERENCES reasoning_efforts(id),
  model_id INTEGER REFERENCES models(id) CHECK ((model_id IS NULL) = (reasoning_effort_id IS NULL)),
  UNIQUE (conversation_id, position)
) STRICT;
CREATE TABLE audits (
  id INTEGER PRIMARY KEY,
  recorded_at TEXT NOT NULL,
  action_id INTEGER NOT NULL REFERENCES audit_actions(id),
  outcome_id INTEGER NOT NULL REFERENCES audit_outcomes(id),
  comment TEXT NOT NULL
) STRICT;
CREATE TABLE audit_items (
  id INTEGER PRIMARY KEY,
  audit_id INTEGER NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  item_key TEXT NOT NULL,
  UNIQUE (audit_id, position)
) STRICT;
${overlapDecisionSchema}
PRAGMA user_version = 9;
`;

export class SqliteWorkingStore {
  #database;
  #statements = new Map();

  constructor(path, { initialize = false, allowUpgrade = false, readOnly = false } = {}) {
    requireText(path, "Database path", 32768);
    const present = existsSync(path);
    requireValue(present || initialize, "The SQL working store has not been initialized", "not-initialized");
    if (present) {
      const stat = lstatSync(path);
      requireValue(stat.isFile() && !stat.isSymbolicLink(), "The SQL working store must be a regular file");
    }
    requireValue(!initialize || !present, "Initialization must not overwrite an existing working store", "conflict");
    this.#database = new DatabaseSync(path, { readOnly });
    try {
      this.#database.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
      if (initialize) this.#transaction(() => this.#database.exec(schema));
      const version = this.#one("PRAGMA user_version").user_version;
      requireValue(version === 9 || (allowUpgrade && [5, 6, 7, 8].includes(version)),
        [5, 6, 7, 8].includes(version)
          ? `Schema ${version} requires an explicit upgrade with Update-WorkbenchWorkingStore.ps1 -Upgrade; saved work has not been changed`
          : "The SQL working store version is not supported", "unsupported-schema");
    } catch (error) {
      this.#database.close();
      throw error;
    }
  }

  close() {
    this.#statements.clear();
    this.#database.close();
  }

  upgradeSchema() {
    // SQLite requires FK enforcement off to add a REFERENCES column with a non-null default.
    this.#database.exec("PRAGMA foreign_keys = OFF");
    try {
      return this.#transaction(() => {
        const previousVersion = this.#one("PRAGMA user_version").user_version;
        requireValue([5, 6, 7, 8, 9].includes(previousVersion),
          "Only schemas 5, 6, 7 and 8 can be upgraded to schema 9", "unsupported-schema");
        if (previousVersion !== 9) {
          requireValue(this.#rows("PRAGMA foreign_key_check").length === 0,
            "The SQL working store has invalid references; no schema upgrade was performed", "invalid-schema");
          if (previousVersion === 5) this.#database.exec(`
            ALTER TABLE messages ADD COLUMN reasoning_effort_id INTEGER REFERENCES reasoning_efforts(id);
            ALTER TABLE messages ADD COLUMN model_id INTEGER REFERENCES models(id)
              CHECK ((model_id IS NULL) = (reasoning_effort_id IS NULL));
            INSERT INTO audit_actions (name) VALUES ('Upgrade Working Store');
          `);
          if (previousVersion < 7) this.#database.exec(`
            INSERT INTO model_profile_kinds VALUES
              (2, 'chat-details'), (3, 'assessment-details'), (4, 'rule-issue');
            ALTER TABLE chat_view_kinds ADD COLUMN model_profile_kind_id INTEGER REFERENCES model_profile_kinds(id);
            UPDATE chat_view_kinds SET model_profile_kind_id = id + 2;
            CREATE TABLE model_reasoning_efforts (
              id INTEGER PRIMARY KEY,
              model_id INTEGER NOT NULL REFERENCES models(id),
              reasoning_effort_id INTEGER NOT NULL REFERENCES reasoning_efforts(id),
              UNIQUE (model_id, reasoning_effort_id)
            ) STRICT;
          `);
          if (previousVersion < 8) this.#database.exec(`
            CREATE TABLE model_retirement_statuses (
              id INTEGER PRIMARY KEY,
              name TEXT NOT NULL UNIQUE
            ) STRICT;
            INSERT INTO model_retirement_statuses VALUES (0, 'None'), (1, 'Retiring'), (2, 'Retired');
            ALTER TABLE models ADD COLUMN retirement_status_id INTEGER NOT NULL DEFAULT 0
              REFERENCES model_retirement_statuses(id);
          `);
          this.#database.exec(`${overlapDecisionSchema} PRAGMA user_version = 9;`);
          requireValue(this.#rows("PRAGMA foreign_key_check").length === 0,
            "The SQL working store has invalid references; no schema upgrade was performed", "invalid-schema");
          this.#audit("Upgrade Working Store", "Succeeded",
            `Schema ${previousVersion} upgraded to 9. Existing work, configuration, checks, conversations and request states preserved. No overlaps accepted by the upgrade. Earlier unknown response attribution remains unknown; no requests replayed.`,
            ["check_findings"]);
        }
        const unattributedResponses = this.#one(`SELECT COUNT(*) AS count FROM messages m
          JOIN message_roles r ON r.id = m.role_id WHERE r.name = 'assistant' AND m.model_id IS NULL`).count;
        return { upgraded: previousVersion !== 9, previousVersion, schemaVersion: 9, unattributedResponses };
      });
    } finally {
      this.#database.exec("PRAGMA foreign_keys = ON");
    }
  }

  #statement(sql) {
    let statement = this.#statements.get(sql);
    if (!statement) {
      statement = this.#database.prepare(sql);
      this.#statements.set(sql, statement);
    }
    return statement;
  }

  #one(sql, ...parameters) {
    return this.#statement(sql).get(...parameters);
  }

  #rows(sql, ...parameters) {
    return this.#statement(sql).all(...parameters);
  }

  #run(sql, ...parameters) {
    return this.#statement(sql).run(...parameters);
  }

  #transaction(action, write = true) {
    this.#database.exec(write ? "BEGIN IMMEDIATE" : "BEGIN");
    try {
      const result = action();
      this.#database.exec("COMMIT");
      return result;
    } catch (error) {
      this.#database.exec("ROLLBACK");
      throw error;
    }
  }

  #initialized() {
    const working = this.#one("SELECT * FROM working_set WHERE id = 1");
    requireValue(Boolean(working), "The SQL working store has not been initialized", "not-initialized");
    return working;
  }

  #lookup(table, name, code = "invalid-input") {
    requireText(name, "Lookup value", 200);
    const row = this.#one(`SELECT * FROM ${table} WHERE name = ?`, name);
    requireValue(Boolean(row), `The value is not registered in the ${table} lookup table`, code);
    return row;
  }

  #requireModels(values) {
    return requireUnique(values, "Implementation models", value => this.#lookup("implementation_models", value));
  }

  #modelId(name) {
    requireText(name, "Model", 200);
    requireValue(name === name.trim() && !/[\x00-\x1f\x7f]/.test(name), "Model is invalid");
    const family = this.getSupportedModelFamilies().find(row => name.startsWith(row.modelPrefix));
    this.#run("INSERT INTO models (name, family_id) VALUES (?, ?) ON CONFLICT (name) DO NOTHING", name, family?.id ?? null);
    return this.#lookup("models", name).id;
  }

  #failureCodeId(name) {
    requireValue(typeof name === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(name), "Failure code is invalid");
    this.#run("INSERT INTO failure_codes (name) VALUES (?) ON CONFLICT (name) DO NOTHING", name);
    return this.#lookup("failure_codes", name).id;
  }

  #findRuleReference(ruleId) {
    return this.#one(`SELECT r.*, s.name AS status FROM rule_references r
      JOIN rule_statuses s ON s.id = r.status_id WHERE r.rule_id = ?`, ruleId);
  }

  #ruleReference(ruleId) {
    const row = this.#findRuleReference(ruleId);
    requireValue(Boolean(row), "The rule is not in the current working set", "unknown-rule");
    return row;
  }

  #baseline(candidateKey) {
    const row = this.#one(`SELECT b.*, f.content_sha256 AS source_hash,
      r.rule_id, r.status_id, s.name AS catalog_state, a.name AS action
      FROM rule_baselines b JOIN rule_references r ON r.id = b.rule_reference_id
      JOIN source_passages f ON f.id = b.source_passage_id
      JOIN rule_statuses s ON s.id = r.status_id JOIN rule_actions a ON a.id = b.action_id
      WHERE b.candidate_key = ?`, candidateKey);
    requireValue(Boolean(row), "The candidate is not in the current working set", "unknown-candidate");
    return row;
  }

  #decisionId(candidateKey) {
    const row = this.#one(`SELECT d.id FROM decisions d
      JOIN rule_baselines b ON b.id = d.baseline_id WHERE b.candidate_key = ?`, candidateKey);
    requireValue(Boolean(row), "The candidate is not in the current working set", "unknown-candidate");
    return row.id;
  }

  #attempt(decisionId) {
    return this.#one(`SELECT a.*, s.name AS status, m.name AS model,
      e.name AS reasoning_effort, f.name AS failure_code FROM check_attempts a
      JOIN check_statuses s ON s.id = a.status_id LEFT JOIN models m ON m.id = a.model_id
      LEFT JOIN reasoning_efforts e ON e.id = a.reasoning_effort_id
      LEFT JOIN failure_codes f ON f.id = a.failure_code_id WHERE a.decision_id = ?`, decisionId);
  }

  #audit(action, outcome, comment, items) {
    const id = this.#run("INSERT INTO audits (recorded_at, action_id, outcome_id, comment) VALUES (?, ?, ?, ?)",
      new Date().toISOString(), this.#lookup("audit_actions", action).id,
      this.#lookup("audit_outcomes", outcome).id, comment).lastInsertRowid;
    items.forEach((item, position) => this.#run(
      "INSERT INTO audit_items (audit_id, position, item_key) VALUES (?, ?, ?)", id, position, String(item)));
  }

  #saveOriginalAssessment(baselineId, assessment, memberId = null) {
    requireFields(assessment, ["id", "title", "sourceMeaning", "impactDescription", "hostedApplicable",
      "applicabilityRationale", "selectionFactors", "selectionRationale", "confidence", "affectedSurfaces",
      "existingCoverage", "relatedHostedCoverage"], ["evaluatedAt", "evaluator"]);
    requireValue(typeof assessment.id === "string" && /^[A-Za-z][A-Za-z0-9-]*$/.test(assessment.id),
      "Original assessment identity is invalid");
    for (const field of ["title", "sourceMeaning", "impactDescription", "applicabilityRationale", "selectionRationale"]) {
      requireText(assessment[field], `Original assessment ${field}`, Infinity);
    }
    requireValue(typeof assessment.hostedApplicable === "boolean", "Original applicability is required");
    const factors = assessment.selectionFactors;
    const values = factors && [factors.severity, factors.frequency, factors.breadth,
      factors.hostedDetectability, factors.evidenceStrength, factors.falsePositiveRisk, factors.redundancy];
    requireValue(values && Object.keys(factors).length === values.length
      && values.every(value => Number.isInteger(value) && value >= 0 && value <= 5), "Complete original scoring factors are required");
    const confidence = assessment.confidence;
    requireFields(confidence, ["level", "rationale", "uncertainties"]);
    const level = this.#lookup("confidence_levels", confidence.level);
    requireText(confidence.rationale, "Original confidence rationale", Infinity);
    requireUnique(confidence.uncertainties, "Original uncertainties", value => requireText(value, "Uncertainty", Infinity));
    requireValue(!level.requires_uncertainty || confidence.uncertainties.length > 0, "Original confidence requires uncertainty evidence");
    requireUnique(assessment.affectedSurfaces, "Original affected surfaces", value => this.#lookup("assessment_surfaces", value));
    const coverage = assessment.existingCoverage;
    requireFields(coverage, ["score", "rationale"]);
    requireValue(coverage && Number.isInteger(coverage.score) && coverage.score >= 0 && coverage.score <= 5,
      "Original coverage score is invalid");
    requireText(coverage.rationale, "Original coverage rationale", Infinity);
    requireValue(Array.isArray(assessment.relatedHostedCoverage), "Original related coverage is required");
    if (assessment.evaluatedAt !== undefined) {
      requireText(assessment.evaluatedAt, "Original evaluation time");
      requireValue(Number.isFinite(Date.parse(assessment.evaluatedAt)), "Original evaluation time is invalid");
    }
    if (assessment.evaluator !== undefined) requireText(assessment.evaluator, "Original evaluator", Infinity);
    const id = this.#run(`INSERT INTO original_assessments
      (baseline_id, member_id, assessment_key, title, source_meaning, impact_description, hosted_applicable,
      applicability_rationale, severity, frequency, breadth, hosted_detectability, evidence_strength,
      false_positive_risk, redundancy, selection_rationale, confidence_level_id, confidence_rationale,
      existing_coverage_score, existing_coverage_rationale, evaluated_at, evaluator)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    baselineId, memberId, assessment.id, assessment.title, assessment.sourceMeaning, assessment.impactDescription,
    Number(assessment.hostedApplicable), assessment.applicabilityRationale, ...values, assessment.selectionRationale,
    level.id, confidence.rationale, coverage.score, coverage.rationale,
    assessment.evaluatedAt ?? null, assessment.evaluator ?? null).lastInsertRowid;
    confidence.uncertainties.forEach((text, position) => this.#run(
      "INSERT INTO original_assessment_uncertainties (assessment_id, position, text) VALUES (?, ?, ?)", id, position, text));
    assessment.affectedSurfaces.forEach((surface, position) => this.#run(
      "INSERT INTO original_assessment_surfaces (assessment_id, position, surface_id) VALUES (?, ?, ?)",
      id, position, this.#lookup("assessment_surfaces", surface).id));
    assessment.relatedHostedCoverage.forEach((related, position) => {
      requireFields(related, ["hostedRuleId", "relationship", "rationale"], ["suggestedConsolidatedText"]);
      requireId(related.hostedRuleId, "Original related rule");
      requireText(related.rationale, "Original relationship rationale", Infinity);
      if (related.suggestedConsolidatedText !== undefined) {
        requireText(related.suggestedConsolidatedText, "Original suggested wording", Infinity);
      }
      this.#run(`INSERT INTO original_assessment_coverage
        (assessment_id, position, rule_reference_id, relationship_kind_id, rationale, suggested_text) VALUES (?, ?, ?, ?, ?, ?)`,
      id, position, this.#ruleReference(related.hostedRuleId).id,
      this.#lookup("coverage_relationship_kinds", related.relationship).id, related.rationale,
      related.suggestedConsolidatedText ?? null);
    });
  }

  #sourceFile(sourceDefinitionId, sourceId) {
    return this.#one("SELECT * FROM source_files WHERE source_definition_id = ? AND source_id = ?",
      this.#lookup("source_definitions", sourceDefinitionId).id, requireText(sourceId, "Source identity", Infinity));
  }

  #saveSource(source) {
    requireFields(source, ["lane", "id", "title", "location", "text", "contentSha256", "provenance", "transition"],
      ["priorText", "surface", "rationale", "revision", "evidence", "sourceIds"]);
    const lane = this.#lookup("source_lanes", source.lane);
    const definition = this.#one("SELECT * FROM source_definitions WHERE lane_id = ?", lane.id);
    requireText(source.id, "Source identity", Infinity);
    for (const field of ["title", "location", "text"]) requireText(source[field], `Source ${field}`, Infinity);
    requireHash(source.contentSha256, "Source passage binding");
    const file = this.#sourceFile(definition.name, source.id);
    const transition = this.#lookup("source_transitions", source.transition);
    requireValue(file ? file.content_sha256 === source.contentSha256 : source.transition === "removed",
      "The source passage does not match an inventory binding or retained removed-source evidence");
    for (const field of ["priorText", "rationale"]) {
      if (source[field] !== undefined) requireText(source[field], `Source ${field}`, Infinity);
    }
    if (source.revision !== undefined) {
      requireFields(source.revision, ["resolvedCommit"], ["repository", "configuredRef"]);
      requireValue(source.revision && /^[a-f0-9]{40}$/.test(source.revision.resolvedCommit), "Source revision is invalid");
      requireValue((source.revision.repository === undefined) === (source.revision.configuredRef === undefined),
        "Source revision repository and configured reference must appear together");
      for (const field of ["repository", "configuredRef"]) {
        if (source.revision[field] !== undefined) requireText(source.revision[field], `Source revision ${field}`, Infinity);
      }
    }
    for (const field of ["evidence", "sourceIds"]) {
      if (source[field] !== undefined) requireUnique(source[field], `Source ${field}`, value => requireText(value, field, Infinity));
    }
    const existing = this.#rows("SELECT id FROM source_passages WHERE lane_id = ? AND source_key = ?", lane.id, source.id)
      .find(row => isDeepStrictEqual(this.#readSource(row.id), source));
    if (existing) return existing.id;
    const id = this.#run(`INSERT INTO source_passages
      (source_file_id, lane_id, source_key, title, location, text, prior_text, content_sha256, surface_id,
      provenance_id, transition_id, rationale, revision_repository, revision_ref, revision_commit, has_evidence, has_source_ids)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    file?.id ?? null, lane.id, source.id, source.title, source.location, source.text, source.priorText ?? null, source.contentSha256,
    source.surface === undefined ? null : this.#lookup("assessment_surfaces", source.surface).id,
    this.#lookup("provenance_kinds", source.provenance).id, transition.id, source.rationale ?? null,
    source.revision?.repository ?? null, source.revision?.configuredRef ?? null, source.revision?.resolvedCommit ?? null,
    Number(source.evidence !== undefined), Number(source.sourceIds !== undefined)).lastInsertRowid;
    source.evidence?.forEach((text, position) => this.#run(
      "INSERT INTO source_evidence (passage_id, position, text) VALUES (?, ?, ?)", id, position, text));
    source.sourceIds?.forEach((key, position) => this.#run(
      "INSERT INTO source_identifiers (passage_id, position, source_key) VALUES (?, ?, ?)", id, position, key));
    return id;
  }

  #readSource(id) {
    const row = this.#one(`SELECT p.*, l.name AS lane, s.name AS surface, k.name AS provenance, t.name AS transition
      FROM source_passages p JOIN source_lanes l ON l.id = p.lane_id
      LEFT JOIN assessment_surfaces s ON s.id = p.surface_id
      JOIN provenance_kinds k ON k.id = p.provenance_id JOIN source_transitions t ON t.id = p.transition_id WHERE p.id = ?`, id);
    requireValue(Boolean(row), "Source context is missing", "invalid-working-data");
    return {
      lane: row.lane, id: row.source_key, title: row.title, location: row.location, text: row.text,
      contentSha256: row.content_sha256, provenance: row.provenance, transition: row.transition,
      ...(row.prior_text === null ? {} : { priorText: row.prior_text }),
      ...(row.surface === null ? {} : { surface: row.surface }),
      ...(row.rationale === null ? {} : { rationale: row.rationale }),
      ...(row.revision_commit === null ? {} : { revision: {
        resolvedCommit: row.revision_commit,
        ...(row.revision_repository === null ? {} : { repository: row.revision_repository, configuredRef: row.revision_ref })
      } }),
      ...(row.has_evidence ? { evidence: this.#rows(
        "SELECT text FROM source_evidence WHERE passage_id = ? ORDER BY position", id).map(item => item.text) } : {}),
      ...(row.has_source_ids ? { sourceIds: this.#rows(
        "SELECT source_key FROM source_identifiers WHERE passage_id = ? ORDER BY position", id).map(item => item.source_key) } : {})
    };
  }

  #mapping(mapping) {
    requireFields(mapping, ["state", "hostedRuleId"]);
    const state = this.#lookup("catalog_mapping_states", mapping.state);
    if (state.rule_status_id === null) {
      requireValue(mapping.hostedRuleId === null, "An unmapped source cannot claim a catalog rule");
      return { stateId: state.id, referenceId: null };
    }
    const reference = this.#ruleReference(requireId(mapping.hostedRuleId, "Mapped rule"));
    requireValue(reference.status_id === state.rule_status_id, "The mapped rule does not match its catalog status");
    return { stateId: state.id, referenceId: reference.id };
  }

  #readMapping(row) {
    return {
      state: this.#one("SELECT name FROM catalog_mapping_states WHERE id = ?", row.mapping_state_id).name,
      hostedRuleId: row.mapped_rule_reference_id === null ? null
        : this.#one("SELECT rule_id FROM rule_references WHERE id = ?", row.mapped_rule_reference_id).rule_id
    };
  }

  #saveRecommendation(baselineId, recommendation) {
    requireFields(recommendation, ["action", "hostedId", "idState", "targetHostedId", "ruleText", "category",
      "placement", "rationale", "needsReview", "relatedHostedCoverage", "retireHostedRuleIds", "guardedTokenDelta",
      "provenance", "evidenceIds", "sourceRelationships"], ["implementationModels"]);
    const action = this.#lookup("rule_actions", recommendation.action);
    const category = this.#lookup("rule_categories", recommendation.category);
    for (const field of ["ruleText", "placement", "rationale"]) requireText(recommendation[field], `Recommendation ${field}`, Infinity);
    requireValue(typeof recommendation.needsReview === "boolean" && Number.isSafeInteger(recommendation.guardedTokenDelta),
      "Recommendation review and token metadata are required");
    requireValue(recommendation.targetHostedId === null || typeof recommendation.targetHostedId === "string",
      "Recommendation target is required");
    const target = recommendation.targetHostedId === null ? null
      : this.#ruleReference(requireId(recommendation.targetHostedId, "Recommendation target")).id;
    requireUnique(recommendation.provenance, "Recommendation provenance", value =>
      requireValue(Boolean(this.#lookup("provenance_kinds", value).allows_recommendation), "Recommendation provenance is unclassified"));
    requireUnique(recommendation.evidenceIds, "Recommendation evidence", value =>
      requireValue(typeof value === "string" && /^[a-z][a-z0-9-]*$/.test(value), "Recommendation evidence identity is invalid"));
    requireValue(recommendation.provenance.length > 0 && recommendation.evidenceIds.length > 0,
      "Recommendation provenance and evidence cannot be empty");
    requireUnique(recommendation.retireHostedRuleIds, "Recommendation retirements", requireId);
    requireValue(Array.isArray(recommendation.relatedHostedCoverage)
      && recommendation.relatedHostedCoverage.every((item, index, items) =>
        items.findIndex(other => isDeepStrictEqual(item, other)) === index), "Recommendation coverage must be distinct");
    requireValue(Array.isArray(recommendation.sourceRelationships) && recommendation.sourceRelationships.length > 0,
      "Recommendation source relationships are required");
    if (recommendation.implementationModels !== undefined) {
      this.#requireModels(recommendation.implementationModels);
      requireValue(recommendation.implementationModels.length > 0, "Recommendation models cannot be empty");
    }
    requireValue(category.name !== "implementation" || !["add", "exclude"].includes(action.name)
      || recommendation.implementationModels !== undefined, "Implementation recommendation models are required");
    const id = this.#run(`INSERT INTO recommendations
      (baseline_id, action_id, hosted_rule_reference_id, id_state_id, target_rule_reference_id, category_id,
      text, placement, rationale, needs_review, guarded_token_delta, has_models) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    baselineId, action.id, this.#ruleReference(requireId(recommendation.hostedId, "Recommendation rule")).id,
    this.#lookup("recommendation_id_states", recommendation.idState).id, target, category.id, recommendation.ruleText,
    recommendation.placement, recommendation.rationale, Number(recommendation.needsReview), recommendation.guardedTokenDelta,
    Number(recommendation.implementationModels !== undefined)).lastInsertRowid;
    recommendation.provenance.forEach((value, position) => this.#run(
      "INSERT INTO recommendation_provenance (recommendation_id, position, provenance_id) VALUES (?, ?, ?)",
      id, position, this.#lookup("provenance_kinds", value).id));
    recommendation.evidenceIds.forEach((value, position) => this.#run(
      "INSERT INTO recommendation_evidence (recommendation_id, position, evidence_key) VALUES (?, ?, ?)", id, position, value));
    recommendation.implementationModels?.forEach((value, position) => this.#run(
      "INSERT INTO recommendation_models (recommendation_id, position, implementation_model_id) VALUES (?, ?, ?)",
      id, position, this.#lookup("implementation_models", value).id));
    recommendation.retireHostedRuleIds.forEach((value, position) => this.#run(
      "INSERT INTO recommendation_retirements (recommendation_id, position, rule_reference_id) VALUES (?, ?, ?)",
      id, position, this.#ruleReference(value).id));
    recommendation.relatedHostedCoverage.forEach((related, position) => {
      requireFields(related, ["hostedRuleId", "relationship", "rationale"], ["suggestedConsolidatedText"]);
      requireText(related.rationale, "Recommendation coverage rationale", Infinity);
      if (related.suggestedConsolidatedText !== undefined) requireText(related.suggestedConsolidatedText, "Suggested wording", Infinity);
      this.#run(`INSERT INTO recommendation_coverage
        (recommendation_id, position, rule_reference_id, relationship_kind_id, rationale, suggested_text) VALUES (?, ?, ?, ?, ?, ?)`,
      id, position, this.#ruleReference(requireId(related.hostedRuleId, "Related rule")).id,
      this.#lookup("coverage_relationship_kinds", related.relationship).id, related.rationale, related.suggestedConsolidatedText ?? null);
    });
    recommendation.sourceRelationships.forEach((relationship, position) => {
      requireFields(relationship, ["sourceDefinitionId", "sourceId", "relationshipKind", "rationale"]);
      const definition = this.#lookup("source_definitions", relationship.sourceDefinitionId);
      requireText(relationship.sourceId, "Recommendation source", Infinity);
      requireText(relationship.rationale, "Recommendation source rationale", Infinity);
      const passage = this.#one(`SELECT p.id FROM candidate_members m
        JOIN source_passages p ON p.id = m.source_passage_id
        WHERE m.baseline_id = ? AND p.lane_id = ? AND p.source_key = ? ORDER BY m.position LIMIT 1`,
      baselineId, definition.lane_id, relationship.sourceId);
      requireValue(Boolean(passage), "Recommendation evidence must reference a source in its own candidate members");
      this.#run(`INSERT INTO recommendation_sources
        (recommendation_id, source_passage_id, relationship_kind_id, position, rationale) VALUES (?, ?, ?, ?, ?)`,
      id, passage.id, this.#lookup("source_relationship_kinds", relationship.relationshipKind).id, position, relationship.rationale);
    });
  }

  #readRecommendation(baselineId) {
    const row = this.#one(`SELECT r.*, a.name AS action, h.rule_id AS hosted_id, t.rule_id AS target_id,
      s.name AS id_state, c.name AS category FROM recommendations r
      JOIN rule_actions a ON a.id = r.action_id JOIN rule_references h ON h.id = r.hosted_rule_reference_id
      LEFT JOIN rule_references t ON t.id = r.target_rule_reference_id
      JOIN recommendation_id_states s ON s.id = r.id_state_id JOIN rule_categories c ON c.id = r.category_id
      WHERE r.baseline_id = ?`, baselineId);
    requireValue(Boolean(row), "Recommendation evidence is missing", "invalid-working-data");
    return {
      action: row.action, hostedId: row.hosted_id, idState: row.id_state, targetHostedId: row.target_id,
      ruleText: row.text, category: row.category, placement: row.placement, rationale: row.rationale,
      needsReview: Boolean(row.needs_review), guardedTokenDelta: row.guarded_token_delta,
      provenance: this.#rows(`SELECT k.name FROM recommendation_provenance p
        JOIN provenance_kinds k ON k.id = p.provenance_id WHERE p.recommendation_id = ? ORDER BY p.position`,
      row.id).map(item => item.name),
      evidenceIds: this.#rows("SELECT evidence_key FROM recommendation_evidence WHERE recommendation_id = ? ORDER BY position",
        row.id).map(item => item.evidence_key),
      retireHostedRuleIds: this.#rows(`SELECT r.rule_id FROM recommendation_retirements t
        JOIN rule_references r ON r.id = t.rule_reference_id WHERE t.recommendation_id = ? ORDER BY t.position`,
      row.id).map(item => item.rule_id),
      relatedHostedCoverage: this.#rows(`SELECT r.rule_id, k.name, c.rationale, c.suggested_text
        FROM recommendation_coverage c JOIN rule_references r ON r.id = c.rule_reference_id
        JOIN coverage_relationship_kinds k ON k.id = c.relationship_kind_id
        WHERE c.recommendation_id = ? ORDER BY c.position`, row.id).map(item => ({
        hostedRuleId: item.rule_id, relationship: item.name, rationale: item.rationale,
        ...(item.suggested_text === null ? {} : { suggestedConsolidatedText: item.suggested_text })
      })),
      sourceRelationships: this.#rows(`SELECT d.name AS definition, p.source_key, k.name AS kind, s.rationale
        FROM recommendation_sources s JOIN source_passages p ON p.id = s.source_passage_id
        JOIN source_definitions d ON d.lane_id = p.lane_id
        JOIN source_relationship_kinds k ON k.id = s.relationship_kind_id
        WHERE s.recommendation_id = ? ORDER BY s.position`, row.id).map(item => ({
        sourceDefinitionId: item.definition, sourceId: item.source_key, relationshipKind: item.kind, rationale: item.rationale
      })),
      ...(row.has_models ? { implementationModels: this.#rows(`SELECT m.name FROM recommendation_models r
        JOIN implementation_models m ON m.id = r.implementation_model_id
        WHERE r.recommendation_id = ? ORDER BY r.position`, row.id).map(item => item.name) } : {})
    };
  }

  #saveIssue(issue, position) {
    requireFields(issue, ["id", "classification", "label", "title", "bannerTitle", "bannerMessage", "blocking",
      "ruleIds", "protectedRuleIds", "candidateKeys", "rules", "relationships", "assessmentSummary", "wording", "recommendedMaintainerAction"]);
    for (const field of ["label", "title", "bannerTitle", "bannerMessage"]) requireText(issue[field], `Rule Issue ${field}`, Infinity);
    requireText(issue.assessmentSummary, "Rule Issue assessment summary", 600);
    requireValue(typeof issue.blocking === "boolean", "Rule Issue blocking metadata is required");
    requireUnique(issue.ruleIds, "Rule Issue participants", requireId);
    requireUnique(issue.protectedRuleIds, "Rule Issue protected participants", requireId);
    requireUnique(issue.candidateKeys, "Rule Issue candidates", value => requireText(value, "Rule Issue candidate", 2000));
    requireValue(issue.ruleIds.length >= 2 && issue.candidateKeys.length > 0, "Rule Issue participants and candidates are required");
    const participant = ruleId => {
      requireValue(issue.ruleIds.includes(ruleId), "A Rule Issue reference belongs to another issue");
      return this.#ruleReference(requireId(ruleId, "Rule Issue participant"));
    };
    const candidate = key => {
      requireValue(issue.candidateKeys.includes(key), "A Rule Issue candidate belongs to another issue");
      return this.#baseline(key).id;
    };
    requireValue(Array.isArray(issue.rules) && issue.rules.length === issue.ruleIds.length
      && new Set(issue.rules.map(rule => rule.id)).size === issue.rules.length
      && issue.rules.every(rule => issue.ruleIds.includes(rule.id)), "Rule Issue participant wording is incomplete");
    requireValue(Array.isArray(issue.relationships) && issue.relationships.length > 0, "Rule Issue relationships are required");
    const wording = issue.wording;
    requireValue(Boolean(wording), "Rule Issue wording is required");
    const wordingStatus = this.#lookup("issue_wording_statuses", wording.status);
    requireFields(wording, wordingStatus.has_text ? ["status", "label", "presentation", "text", "sourceRuleId"]
      : ["status", "label", "presentation", "reason"]);
    const wordingLabel = this.#lookup("issue_wording_labels", wording.label);
    const wordingPresentation = this.#lookup("issue_wording_presentations", wording.presentation);
    if (wordingStatus.has_text) {
      requireValue(wording.label !== "Consolidated Wording Unresolved" && wording.reason === undefined, "Selected wording is invalid");
      requireText(wording.text, "Rule Issue wording", Infinity);
    } else {
      requireValue(wording.label === "Consolidated Wording Unresolved" && wording.presentation === "section"
        && wording.text === undefined && wording.sourceRuleId === undefined, "Unresolved wording is invalid");
      requireText(wording.reason, "Unresolved wording reason", 400);
    }
    const action = issue.recommendedMaintainerAction;
    requireFields(action, ["summary", "operations"]);
    requireValue(Boolean(action) && Array.isArray(action.operations), "Advisory Rule Issue operations are required");
    requireText(action.summary, "Advisory Rule Issue summary", Infinity);
    const reference = this.#one("SELECT id FROM issue_references WHERE issue_key = ?", issue.id);
    requireValue(Boolean(reference), "The Rule Issue identity is missing");
    const id = this.#run(`INSERT INTO rule_issues
      (issue_reference_id, position, classification_id, label, title, banner_title, banner_message, blocking,
      assessment_summary, action_summary, wording_status_id, wording_label_id, wording_presentation_id,
      wording_text, wording_rule_reference_id, wording_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    reference.id, position, this.#lookup("issue_classifications", issue.classification).id, issue.label, issue.title,
    issue.bannerTitle, issue.bannerMessage, Number(issue.blocking), issue.assessmentSummary, action.summary,
    wordingStatus.id, wordingLabel.id, wordingPresentation.id, wordingStatus.has_text ? wording.text : null,
    wordingStatus.has_text ? participant(wording.sourceRuleId).id : null, wordingStatus.has_text ? null : wording.reason).lastInsertRowid;
    issue.protectedRuleIds.forEach(ruleId =>
      requireValue(participant(ruleId).status === "protected", "The protected participant is not a protected rule"));
    issue.ruleIds.forEach((ruleId, rulePosition) => {
      const protectedPosition = issue.protectedRuleIds.indexOf(ruleId);
      this.#run(`INSERT INTO issue_rule_ids
        (issue_id, rule_reference_id, position, protected_position) VALUES (?, ?, ?, ?)`,
      id, participant(ruleId).id, rulePosition, protectedPosition < 0 ? null : protectedPosition);
    });
    issue.candidateKeys.forEach((key, candidatePosition) => this.#run(
      "INSERT INTO issue_candidates (issue_id, baseline_id, position) VALUES (?, ?, ?)", id, candidate(key), candidatePosition));
    issue.rules.forEach((rule, rulePosition) => {
      requireFields(rule, ["id", "status", "disposition", "text", "candidateKeys"]);
      requireText(rule.text, "Rule Issue participant wording", Infinity);
      requireUnique(rule.candidateKeys, "Rule Issue participant candidates", key => candidate(key));
      const ruleId = this.#run(`INSERT INTO issue_rules
        (issue_id, rule_reference_id, status_id, disposition_id, text, position) VALUES (?, ?, ?, ?, ?, ?)`,
      id, participant(rule.id).id, this.#lookup("rule_statuses", rule.status).id,
      this.#lookup("issue_rule_dispositions", rule.disposition).id, rule.text, rulePosition).lastInsertRowid;
      rule.candidateKeys.forEach((key, candidatePosition) => this.#run(
        "INSERT INTO issue_rule_candidates (issue_rule_id, baseline_id, position) VALUES (?, ?, ?)", ruleId, candidate(key), candidatePosition));
    });
    issue.relationships.forEach((relationship, relationshipPosition) => {
      requireFields(relationship, ["sourceRuleId", "relatedRuleId", "relationship", "kind", "rationale", "candidateKey"]);
      const kind = this.#lookup("coverage_relationship_kinds", relationship.relationship);
      requireValue(Boolean(kind.allows_issue), "The relationship is not an imported Rule Issue relationship");
      requireText(relationship.rationale, "Rule Issue relationship rationale", Infinity);
      this.#run(`INSERT INTO issue_relationships
        (issue_id, source_rule_reference_id, related_rule_reference_id, relationship_kind_id, kind_id, baseline_id, position, rationale)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, id, participant(relationship.sourceRuleId).id, participant(relationship.relatedRuleId).id,
      kind.id, this.#lookup("issue_relationship_kinds", relationship.kind).id,
      candidate(relationship.candidateKey), relationshipPosition, relationship.rationale);
    });
    action.operations.forEach((operation, operationPosition) => {
      requireFields(operation, ["candidateKey", "ruleId", "action", "proposedText", "retireHostedRuleIds"]);
      requireValue(operation.action !== "no-change", "No Change is not an advisory Rule Issue operation");
      requireText(operation.proposedText, "Advisory Rule Issue wording", Infinity);
      requireUnique(operation.retireHostedRuleIds, "Advisory retirements", requireId);
      const operationId = this.#run(`INSERT INTO issue_operations
        (issue_id, baseline_id, rule_reference_id, action_id, text, position) VALUES (?, ?, ?, ?, ?, ?)`,
      id, candidate(operation.candidateKey), participant(operation.ruleId).id,
      this.#lookup("rule_actions", operation.action).id, operation.proposedText, operationPosition).lastInsertRowid;
      operation.retireHostedRuleIds.forEach((ruleId, retirementPosition) => this.#run(
        "INSERT INTO issue_operation_retirements (operation_id, rule_reference_id, position) VALUES (?, ?, ?)",
        operationId, this.#ruleReference(ruleId).id, retirementPosition));
    });
  }

  #readIssue(id) {
    const row = this.#one(`SELECT i.*, r.issue_key, c.name AS classification, s.name AS wording_status,
      l.name AS wording_label, p.name AS wording_presentation, w.rule_id AS wording_rule_id FROM rule_issues i
      JOIN issue_references r ON r.id = i.issue_reference_id JOIN issue_classifications c ON c.id = i.classification_id
      JOIN issue_wording_statuses s ON s.id = i.wording_status_id JOIN issue_wording_labels l ON l.id = i.wording_label_id
      JOIN issue_wording_presentations p ON p.id = i.wording_presentation_id
      LEFT JOIN rule_references w ON w.id = i.wording_rule_reference_id WHERE i.id = ?`, id);
    requireValue(Boolean(row), "Rule Issue evidence is missing", "invalid-working-data");
    return {
      id: row.issue_key, classification: row.classification, label: row.label, title: row.title,
      bannerTitle: row.banner_title, bannerMessage: row.banner_message, blocking: Boolean(row.blocking),
      assessmentSummary: row.assessment_summary,
      ruleIds: this.#rows(`SELECT r.rule_id FROM issue_rule_ids i JOIN rule_references r ON r.id = i.rule_reference_id
        WHERE i.issue_id = ? ORDER BY i.position`, id).map(item => item.rule_id),
      protectedRuleIds: this.#rows(`SELECT r.rule_id FROM issue_rule_ids i JOIN rule_references r ON r.id = i.rule_reference_id
        WHERE i.issue_id = ? AND i.protected_position IS NOT NULL ORDER BY i.protected_position`, id).map(item => item.rule_id),
      candidateKeys: this.#rows(`SELECT b.candidate_key FROM issue_candidates c JOIN rule_baselines b ON b.id = c.baseline_id
        WHERE c.issue_id = ? ORDER BY c.position`, id).map(item => item.candidate_key),
      rules: this.#rows(`SELECT r.*, h.rule_id, s.name AS status, d.name AS disposition FROM issue_rules r
        JOIN rule_references h ON h.id = r.rule_reference_id JOIN rule_statuses s ON s.id = r.status_id
        JOIN issue_rule_dispositions d ON d.id = r.disposition_id WHERE r.issue_id = ? ORDER BY r.position`,
      id).map(item => ({
        id: item.rule_id, status: item.status, disposition: item.disposition, text: item.text,
        candidateKeys: this.#rows(`SELECT b.candidate_key FROM issue_rule_candidates c
          JOIN rule_baselines b ON b.id = c.baseline_id WHERE c.issue_rule_id = ? ORDER BY c.position`,
        item.id).map(candidate => candidate.candidate_key)
      })),
      relationships: this.#rows(`SELECT s.rule_id AS source_rule_id, r.rule_id AS related_rule_id,
        k.name AS relationship, t.name AS kind, b.candidate_key, l.rationale FROM issue_relationships l
        JOIN rule_references s ON s.id = l.source_rule_reference_id JOIN rule_references r ON r.id = l.related_rule_reference_id
        JOIN coverage_relationship_kinds k ON k.id = l.relationship_kind_id JOIN issue_relationship_kinds t ON t.id = l.kind_id
        JOIN rule_baselines b ON b.id = l.baseline_id WHERE l.issue_id = ? ORDER BY l.position`,
      id).map(item => ({
        sourceRuleId: item.source_rule_id, relatedRuleId: item.related_rule_id, relationship: item.relationship,
        kind: item.kind, candidateKey: item.candidate_key, rationale: item.rationale
      })),
      wording: {
        status: row.wording_status, label: row.wording_label, presentation: row.wording_presentation,
        ...(row.wording_text === null ? { reason: row.wording_reason } : { text: row.wording_text, sourceRuleId: row.wording_rule_id })
      },
      recommendedMaintainerAction: {
        summary: row.action_summary,
        operations: this.#rows(`SELECT o.*, b.candidate_key, r.rule_id, a.name AS action FROM issue_operations o
          JOIN rule_baselines b ON b.id = o.baseline_id JOIN rule_references r ON r.id = o.rule_reference_id
          JOIN rule_actions a ON a.id = o.action_id WHERE o.issue_id = ? ORDER BY o.position`,
        id).map(operation => ({
          candidateKey: operation.candidate_key, ruleId: operation.rule_id, action: operation.action, proposedText: operation.text,
          retireHostedRuleIds: this.#rows(`SELECT r.rule_id FROM issue_operation_retirements t
            JOIN rule_references r ON r.id = t.rule_reference_id WHERE t.operation_id = ? ORDER BY t.position`,
          operation.id).map(item => item.rule_id)
        }))
      }
    };
  }

  initializeFromDisplay({ display, ruleIssues, modelProfiles, browserWork = null, identity = null }) {
    requireFields(display, ["$schema", "schemaVersion", "kind", "generatedAt", "readOnly", "sourceFiles",
      "reconciliation", "candidates", "catalog", "guidanceCapacity"]);
    requireFields(ruleIssues, ["$schema", "schemaVersion", "kind", "generatedAt", "readOnly", "sourceFiles", "issues"]);
    requireValue(display.$schema === "workbench-display-v4.schema.json" && display.schemaVersion === 4
      && display.kind === "hosted-rule-workbench-display" && display.readOnly === true
      && display.reconciliation?.status === "ready", "A ready version 4 display is required");
    requireValue(ruleIssues.$schema === "workbench-rule-issues-v4.schema.json" && ruleIssues.schemaVersion === 4
      && ruleIssues.kind === "hosted-rule-workbench-rule-issues" && ruleIssues.readOnly === true,
    "A version 4 Rule Issue bundle is required");
    requireFields(display.catalog, ["contentSha256", "protectedRulesContentSha256", "rules", "protectedRules", "protectedRuleFiles"]);
    requireValue(Array.isArray(display.candidates) && Array.isArray(ruleIssues.issues)
      && Array.isArray(display.catalog.rules) && Array.isArray(display.catalog.protectedRules), "Complete display collections are required");
    const rules = display.candidates.map(candidate => {
      requireFields(candidate, ["source", "assessment", "reviewState", "recommendation", "catalogMapping", "members"]);
      const recommendation = candidate.recommendation;
      const mapped = display.catalog.rules.find(rule => rule.id === candidate.catalogMapping.hostedRuleId);
      const models = recommendation.category === "implementation" ? mapped?.implementationModels ?? ["legacy", "typed"] : [];
      const definition = this.#one("SELECT name FROM source_definitions WHERE lane_id = ?",
        this.#lookup("source_lanes", candidate.source.lane).id);
      return {
        ...candidate, candidateKey: `${candidate.source.lane}:${candidate.source.id}:${candidate.assessment.id}`,
        ruleId: recommendation.hostedId, catalogState: candidate.catalogMapping.state,
        sourceDefinitionId: definition.name, sourceId: candidate.source.id,
        category: recommendation.category, guardedTokenDelta: recommendation.guardedTokenDelta,
        baseline: {
          sourceHash: candidate.source.contentSha256, catalogContentSha256: display.catalog.contentSha256,
          action: recommendation.action, proposedText: recommendation.ruleText, rationale: "",
          retireHostedRuleIds: [...recommendation.retireHostedRuleIds].sort(), implementationModels: [...models].sort()
        }
      };
    });
    return this.initializeWorkingData({
      sourceFiles: display.sourceFiles, issueSourceFiles: ruleIssues.sourceFiles, rules,
      catalogRuleStates: [...display.catalog.rules, ...display.catalog.protectedRules].map(({ id, status }) => ({ id, status })),
      issueIds: ruleIssues.issues.map(issue => issue.id), issues: ruleIssues.issues,
      generatedAt: display.generatedAt, issuesGeneratedAt: ruleIssues.generatedAt, modelProfiles,
      catalogSha256: display.catalog.contentSha256, protectedRulesSha256: display.catalog.protectedRulesContentSha256,
      browserWork, identity
    });
  }

  initializeWorkingData({ sourceFiles, issueSourceFiles, rules, catalogRuleStates, issueIds, issues, generatedAt, issuesGeneratedAt,
    modelProfiles, catalogSha256, protectedRulesSha256, browserWork = null, identity = null }) {
    requireValue(Array.isArray(sourceFiles) && sourceFiles.length > 0, "Source bindings are required");
    requireValue(Array.isArray(rules), "Original rule baselines are required");
    requireValue(Array.isArray(issueSourceFiles), "Rule Issue source bindings are required");
    const byIdentity = (left, right) => left.sourceDefinitionId.localeCompare(right.sourceDefinitionId)
      || left.sourceId.localeCompare(right.sourceId);
    requireValue(isDeepStrictEqual(sourceFiles.toSorted(byIdentity), issueSourceFiles.toSorted(byIdentity)),
      "The Rule Issue bundle must bind the same inventory as the display");
    requireValue(Array.isArray(catalogRuleStates) && catalogRuleStates.length > 0, "Catalog rule references are required");
    requireUnique(issueIds, "Rule Issue identities", value => requireText(value, "Rule Issue identity", 2000));
    requireValue(Array.isArray(issues) && isDeepStrictEqual(issueIds, issues.map(issue => issue.id)), "Complete imported Rule Issues are required");
    for (const timestamp of [generatedAt, issuesGeneratedAt]) {
      requireText(timestamp, "Evidence generation time");
      requireValue(Number.isFinite(Date.parse(timestamp)), "Evidence generation time is invalid");
    }
    requireHash(catalogSha256, "Catalog binding");
    requireHash(protectedRulesSha256, "Protected-rule binding");
    return this.#transaction(() => {
      requireValue(!this.#one("SELECT id FROM working_set"), "Existing working data must not be replaced", "conflict");
      const timestamp = new Date().toISOString();
      this.#run(`INSERT INTO working_set
        (id, created_at, catalog_sha256, protected_sha256, display_generated_at, issues_generated_at)
        VALUES (1, ?, ?, ?, ?, ?)`, timestamp, catalogSha256, protectedRulesSha256,
        generatedAt, issuesGeneratedAt);
      sourceFiles.forEach((source, position) => {
        requireFields(source, ["sourceDefinitionId", "sourceId", "contentSha256"]);
        requireText(source.sourceDefinitionId, "Source definition", 200);
        requireText(source.sourceId, "Source identity", 1000);
        requireHash(source.contentSha256, "Source binding");
        this.#run(`INSERT INTO source_files
          (working_set_id, position, source_definition_id, source_id, content_sha256) VALUES (1, ?, ?, ?, ?)`, position,
          this.#lookup("source_definitions", source.sourceDefinitionId).id, source.sourceId, source.contentSha256);
      });
      issueSourceFiles.forEach((source, position) => this.#run(
        "INSERT INTO issue_source_bindings (source_file_id, position) VALUES (?, ?)",
        this.#sourceFile(source.sourceDefinitionId, source.sourceId).id, position));
      for (const rule of catalogRuleStates) {
        requireId(rule.id, "Catalog rule reference");
        const status = this.#lookup("rule_statuses", rule.status);
        requireValue(Boolean(status.is_catalog), "Catalog reference status is invalid");
        this.#run("INSERT INTO rule_references (working_set_id, rule_id, status_id) VALUES (1, ?, ?)", rule.id, status.id);
      }
      issueIds.forEach(id => this.#run("INSERT INTO issue_references (working_set_id, issue_key) VALUES (1, ?)", id));
      for (const { ruleId, catalogState } of rules) {
        requireId(ruleId, "Rule identity");
        const mapping = this.#lookup("rule_statuses", catalogState === "unmapped" ? "proposed" : catalogState);
        requireValue(Boolean(mapping.can_map_candidate) && (catalogState === "unmapped" || mapping.is_catalog),
          "Catalog mapping is invalid");
        const reference = this.#findRuleReference(ruleId);
        requireValue(catalogState === "unmapped" ? !reference || reference.status_id === mapping.id : reference?.status_id === mapping.id,
          "The rule mapping does not match catalog references");
        if (!reference) this.#run(
          "INSERT INTO rule_references (working_set_id, rule_id, status_id) VALUES (1, ?, ?)", ruleId, mapping.id);
      }
      for (const [position, rule] of rules.entries()) {
        const { candidateKey, ruleId, sourceDefinitionId, sourceId, category, guardedTokenDelta, assessment, baseline } = rule;
        requireText(candidateKey, "Candidate identity", 2000);
        requireText(sourceDefinitionId, "Original source definition", 200);
        requireText(sourceId, "Original source identity", 1000);
        const definition = this.#lookup("source_definitions", sourceDefinitionId);
        const passageId = this.#saveSource(rule.source);
        requireValue(rule.source.id === sourceId && definition.lane_id === this.#lookup("source_lanes", rule.source.lane).id,
          "The original candidate source identity does not match its source context");
        requireValue(candidateKey === `${rule.source.lane}:${rule.source.id}:${assessment?.id}`, "The candidate identity does not match its evidence");
        requireHash(baseline.sourceHash, "Original source binding");
        requireValue(baseline.sourceHash === rule.source.contentSha256, "The original assessment source binding does not match");
        requireValue(baseline.catalogContentSha256 === catalogSha256, "Original catalog binding does not match");
        const originalAction = this.#lookup("rule_actions", baseline.action);
        requireValue(rule.recommendation && originalAction.name === rule.recommendation.action
          && baseline.proposedText === rule.recommendation.ruleText && category === rule.recommendation.category
          && guardedTokenDelta === rule.recommendation.guardedTokenDelta && ruleId === rule.recommendation.hostedId,
          "The original baseline does not match its recommendation");
        requireText(baseline.proposedText, "Original wording");
        requireText(baseline.rationale, "Original rationale", 500, true);
        requireUnique(baseline.retireHostedRuleIds, "Original retirements", requireId);
        this.#requireModels(baseline.implementationModels);
        const categoryId = this.#lookup("rule_categories", category).id;
        requireValue(Number.isSafeInteger(guardedTokenDelta), "Original token delta is required");
        const mapping = this.#mapping(rule.catalogMapping);
        const review = this.#lookup("candidate_review_states", rule.reviewState);
        requireValue(review.name === "deferred" ? originalAction.name === "defer"
          : review.name === "excluded" ? originalAction.name === "exclude" : !["defer", "exclude"].includes(originalAction.name),
        "The review state does not match its recommendation");
        requireValue(rule.catalogMapping.state === rule.catalogState, "Candidate catalog states do not match");
        const baselineId = this.#run(`INSERT INTO rule_baselines
          (working_set_id, candidate_key, rule_reference_id, source_passage_id, position, review_state_id,
          mapping_state_id, mapped_rule_reference_id, category_id, guarded_token_delta,
          catalog_sha256, action_id, proposed_text, rationale)
          VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, candidateKey, this.#ruleReference(ruleId).id, passageId,
        position, review.id, mapping.stateId, mapping.referenceId, categoryId, guardedTokenDelta,
        catalogSha256, originalAction.id, baseline.proposedText, baseline.rationale).lastInsertRowid;
        this.#saveOriginalAssessment(baselineId, assessment);
        requireValue(Array.isArray(rule.members) && rule.members.length > 0, "Candidate members are required");
        rule.members.forEach((member, memberPosition) => {
          requireFields(member, ["source", "assessment", "meaningCoverageRationale", "catalogMapping"]);
          requireText(member.meaningCoverageRationale, "Member meaning coverage", Infinity);
          const memberMapping = this.#mapping(member.catalogMapping);
          const memberId = this.#run(`INSERT INTO candidate_members
            (baseline_id, source_passage_id, position, meaning_rationale, mapping_state_id, mapped_rule_reference_id)
            VALUES (?, ?, ?, ?, ?, ?)`, baselineId, this.#saveSource(member.source), memberPosition,
          member.meaningCoverageRationale, memberMapping.stateId, memberMapping.referenceId).lastInsertRowid;
          this.#saveOriginalAssessment(null, member.assessment, memberId);
        });
        this.#saveRecommendation(baselineId, rule.recommendation);
        baseline.retireHostedRuleIds.forEach((id, position) =>
          this.#run("INSERT INTO baseline_retirements (baseline_id, position, rule_reference_id) VALUES (?, ?, ?)",
            baselineId, position, this.#ruleReference(id).id));
        baseline.implementationModels.forEach((model, position) =>
          this.#run("INSERT INTO baseline_models (baseline_id, position, implementation_model_id) VALUES (?, ?, ?)",
            baselineId, position, this.#lookup("implementation_models", model).id));
        const decisionId = this.#run(`INSERT INTO decisions
          (baseline_id, revision, has_saved_edits, action_id, proposed_text, rationale, membership_source_id, updated_at)
          VALUES (?, 0, 0, ?, ?, '', ?, ?)`, baselineId, this.#lookup("rule_actions", "no-change").id,
        baseline.proposedText, this.#lookup("membership_sources", "none").id, timestamp).lastInsertRowid;
        this.#replaceSelections(decisionId, baseline.retireHostedRuleIds, baseline.implementationModels);
      }
      issues.forEach((issue, position) => this.#saveIssue(issue, position));
      if (this.#one("SELECT id FROM tool_configuration WHERE id = 1")) {
        requireValue(isDeepStrictEqual(modelProfiles, this.getModelProfiles()),
          "Intake cannot replace the model configuration stored in SQL", "conflict");
      } else {
        this.#initializeModelConfiguration(modelProfiles);
      }
      if (browserWork !== null) this.#recoverBrowserWork(browserWork, sourceFiles, identity);
      this.#audit("Initialize Working Data", "Succeeded", "Original baselines and source bindings saved.", rules.map(rule => rule.candidateKey));
    });
  }

  #sourceFiles() {
    return this.#rows(`SELECT f.*, d.name AS definition FROM source_files f
      JOIN source_definitions d ON d.id = f.source_definition_id ORDER BY f.position`).map(row => ({
      sourceDefinitionId: row.definition, sourceId: row.source_id, contentSha256: row.content_sha256
    }));
  }

  validateContext(context) {
    return this.#transaction(() => {
      const working = this.#initialized();
      requireValue(working.catalog_sha256 === context.catalogSha256 && working.protected_sha256 === context.protectedRulesSha256,
        "The catalog changed; saved working data has not been replaced", "stale-context");
      if (context.display) {
        const ordered = sources => sources.toSorted((left, right) =>
          left.sourceDefinitionId.localeCompare(right.sourceDefinitionId) || left.sourceId.localeCompare(right.sourceId));
        requireValue(Array.isArray(context.display.sourceFiles)
          && isDeepStrictEqual(ordered(this.#sourceFiles()), ordered(context.display.sourceFiles)),
        "The intake changed; saved working data has not been replaced", "stale-context");
      }
    }, false);
  }

  loadWorkingData() {
    return this.#transaction(() => {
      const working = this.#initialized();
      const baselines = this.#rows("SELECT * FROM rule_baselines ORDER BY position");
      const sources = this.#sourceFiles();
      return {
        createdAt: working.created_at, approverName: working.approver_name,
        catalogSha256: working.catalog_sha256, protectedRulesSha256: working.protected_sha256,
        displayEvidence: {
          generatedAt: working.display_generated_at, sourceFiles: sources,
          candidates: baselines.map(baseline => ({
            source: this.#readSource(baseline.source_passage_id),
            assessment: this.getOriginalAssessment(baseline.candidate_key),
            reviewState: this.#one("SELECT name FROM candidate_review_states WHERE id = ?", baseline.review_state_id).name,
            recommendation: this.#readRecommendation(baseline.id),
            catalogMapping: this.#readMapping(baseline),
            members: this.#rows("SELECT * FROM candidate_members WHERE baseline_id = ? ORDER BY position",
              baseline.id).map(member => {
              const assessment = this.#one("SELECT id FROM original_assessments WHERE member_id = ?", member.id);
              requireValue(Boolean(assessment), "Member assessment evidence is missing", "invalid-working-data");
              return {
                source: this.#readSource(member.source_passage_id), assessment: this.#readAssessment(assessment.id),
                meaningCoverageRationale: member.meaning_rationale, catalogMapping: this.#readMapping(member)
              };
            })
          }))
        },
        ruleIssues: {
          $schema: "workbench-rule-issues-v4.schema.json", schemaVersion: 4, kind: "hosted-rule-workbench-rule-issues",
          generatedAt: working.issues_generated_at, readOnly: true,
          sourceFiles: this.#rows(`SELECT f.*, d.name AS definition FROM issue_source_bindings b
            JOIN source_files f ON f.id = b.source_file_id JOIN source_definitions d ON d.id = f.source_definition_id
            ORDER BY b.position`).map(row => ({
            sourceDefinitionId: row.definition, sourceId: row.source_id, contentSha256: row.content_sha256
          })),
          issues: this.#rows("SELECT id FROM rule_issues ORDER BY position").map(row => this.#readIssue(row.id))
        },
        modelProfiles: this.getModelProfiles(),
        modelConfiguration: this.#modelSelections(),
        decisions: baselines.map(row => this.getDecision(row.candidate_key)),
        originalBaselines: baselines.map(row => ({ candidateKey: row.candidate_key, ...this.getOriginalBaseline(row.candidate_key) })),
        applicabilityOverrides: baselines.map(row => ({
          candidateKey: row.candidate_key, override: this.getApplicabilityOverride(row.candidate_key)
        })),
        bulkOperations: this.getBulkOperations(),
        relationshipChecks: baselines.map(row => ({ candidateKey: row.candidate_key, ...this.getRelationshipCheck(row.candidate_key) })),
        conversations: this.#rows(`SELECT v.name AS view_kind, b.candidate_key, i.issue_key FROM conversations c
          JOIN chat_view_kinds v ON v.id = c.view_kind_id LEFT JOIN rule_baselines b ON b.id = c.baseline_id
          LEFT JOIN issue_references i ON i.id = c.issue_reference_id ORDER BY c.id`).map(row => ({
          viewKind: row.view_kind, targetKey: row.candidate_key ?? row.issue_key,
          ...this.getConversation(row.view_kind, row.candidate_key ?? row.issue_key)
        })),
        audits: this.#rows(`SELECT a.*, t.name AS action, o.name AS outcome FROM audits a
          JOIN audit_actions t ON t.id = a.action_id JOIN audit_outcomes o ON o.id = a.outcome_id ORDER BY a.id`).map(row => ({
          id: row.id, recordedAt: row.recorded_at, action: row.action, outcome: row.outcome, comment: row.comment,
          items: this.#rows("SELECT item_key FROM audit_items WHERE audit_id = ? ORDER BY position", row.id).map(item => item.item_key)
        }))
      };
    }, false);
  }

  #recoverBrowserWork({ session, conversations }, sourceFiles, identity) {
    requireValue(session && session.id === "current" && session.schemaVersion === 7,
      "The saved browser draft version is not supported", "invalid-migration");
    const ordered = values => values.toSorted((a, b) => a.sourceDefinitionId.localeCompare(b.sourceDefinitionId)
      || a.sourceId.localeCompare(b.sourceId));
    requireValue(Array.isArray(session.sourceFiles) && isDeepStrictEqual(ordered(session.sourceFiles), ordered(sourceFiles)),
      "Saved browser work belongs to a different intake; it has not been replaced", "invalid-migration");
    requireValue(session.decisions && session.applicabilityOverrides && Array.isArray(session.bulkOperations)
      && session.relationshipReviews && Array.isArray(conversations), "Complete saved browser work is required", "invalid-migration");
    requireText(session.approverName, "Saved approver name", 120, true);
    requireValue(Number.isFinite(Date.parse(session.createdAt)), "Saved draft creation time is invalid", "invalid-migration");
    this.#run("UPDATE working_set SET created_at = ?, approver_name = ? WHERE id = 1",
      new Date(session.createdAt).toISOString(), session.approverName);
    for (const [key, override] of Object.entries(session.applicabilityOverrides)) {
      const current = this.getDecision(key);
      requireValue(!this.getOriginalAssessment(key).hostedApplicable && override?.state === "provisional"
        && override.sourceContentSha256 === current.sourceHash && override.originalHostedApplicable === false
        && override.effectiveHostedApplicable === true && override.recordedBy?.login === identity?.login,
      "A restored override requires its original source and the authenticated author", "invalid-migration");
      requireText(override.rationale, "Override rationale", 500);
      requireValue(Number.isFinite(Date.parse(override.recordedAt)), "Override time is invalid", "invalid-migration");
      this.#run(`INSERT INTO applicability_overrides
        (baseline_id, revision, state_id, rationale, recorded_at, recorded_by_id) VALUES (?, 1, ?, ?, ?, ?)`,
      this.#baseline(key).id, this.#lookup("override_states", override.state).id, override.rationale,
      new Date(override.recordedAt).toISOString(), this.#identityId(identity));
    }
    const operations = new Map();
    for (const operation of session.bulkOperations) {
      requireRequestId(operation.id);
      requireValue(!operations.has(operation.id) && Array.isArray(operation.candidateKeys)
        && operation.candidateKeys.length > 0 && new Set(operation.candidateKeys).size === operation.candidateKeys.length
        && Number.isFinite(Date.parse(operation.createdAt)), "Saved bulk operation is invalid", "invalid-migration");
      const id = this.#run("INSERT INTO bulk_operations (operation_key, scope_id, revision, created_at) VALUES (?, ?, 0, ?)",
        operation.id, this.#lookup("bulk_scopes", operation.action).id, new Date(operation.createdAt).toISOString()).lastInsertRowid;
      operations.set(operation.id, { ...operation, storeId: id });
    }
    for (const [key, decision] of Object.entries(session.decisions)) {
      const current = this.getDecision(key);
      const hasSavedEdits = Object.hasOwn(decision, "hasSavedEdits") ? decision.hasSavedEdits : true;
      requireValue(decision.sourceHash === current.sourceHash && decision.proposedHostedRuleId === current.proposedHostedRuleId
        && typeof hasSavedEdits === "boolean" && Number.isFinite(Date.parse(decision.updatedAt)),
      "Saved decision binding is invalid", "invalid-migration");
      this.#saveWording(key, current, decision.proposedText);
      this.#saveDecisionEntry({ candidateKey: key, expectedRevision: this.getDecision(key).revision, decision }, true);
      if (decision.planMembershipSource === "bulk") {
        const operation = operations.get(decision.bulkOperationId);
        requireValue(operation?.candidateKeys.includes(key), "Saved bulk membership is invalid", "invalid-migration");
        this.#run("INSERT INTO bulk_operation_members (operation_id, decision_id, position) VALUES (?, ?, ?)",
          operation.storeId, this.#decisionId(key), operation.candidateKeys.indexOf(key));
      } else {
        requireValue(decision.bulkOperationId === null, "Unexpected saved bulk ownership", "invalid-migration");
      }
      this.#run("UPDATE decisions SET updated_at = ?, has_saved_edits = ? WHERE id = ?",
        new Date(decision.updatedAt).toISOString(), Number(hasSavedEdits), this.#decisionId(key));
    }
    for (const operation of operations.values()) {
      requireValue(operation.candidateKeys.every(key => session.decisions[key]?.bulkOperationId === operation.id
        && session.decisions[key]?.planMembershipSource === "bulk"), "Saved bulk members are inconsistent", "invalid-migration");
    }
    for (const [key, review] of Object.entries(session.relationshipReviews)) {
      requireValue(Number.isFinite(Date.parse(review?.checkedAt)), "Saved check time is invalid", "invalid-migration");
      const checkedAt = new Date(review.checkedAt).toISOString();
      if (!review?.result) {
        requireValue(review?.status === "failed" && typeof review.failure?.code === "string",
          "Saved relationship evidence is incomplete", "invalid-migration");
        const decision = this.getDecision(key);
        this.#run(`INSERT INTO check_attempts
          (decision_id, request_id, status_id, source_hash, proposed_text, catalog_sha256, protected_sha256,
          authority_sha256, snapshot_key, input_sha256, model_id, reasoning_effort_id, failure_code_id, updated_at)
          VALUES (?, NULL, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, ?, ?)`, this.#decisionId(key),
        this.#lookup("check_statuses", "failed").id, decision.sourceHash, decision.proposedText,
        this.#initialized().catalog_sha256, this.#initialized().protected_sha256,
        this.#failureCodeId(review.failure.code), checkedAt);
        continue;
      }
      let snapshot;
      try { snapshot = JSON.parse(review.snapshot); }
      catch { throw new WorkingStoreError("invalid-migration", "Saved relationship context is invalid"); }
      const result = review.result;
      requireValue(snapshot.candidateKey === key && snapshot.sourceHash === this.getDecision(key).sourceHash
        && Array.isArray(snapshot.sourceFiles) && isDeepStrictEqual(ordered(snapshot.sourceFiles), ordered(sourceFiles)),
      "Saved relationship evidence has a different source binding", "invalid-migration");
      requireRequestId(result.requestId);
      for (const hash of [result.authoritySha256, result.snapshotKey, result.inputSha256,
        snapshot.catalog?.contentSha256, snapshot.catalog?.protectedRulesContentSha256]) requireHash(hash, "Retained check binding");
      requireText(snapshot.proposedText, "Retained checked wording");
      requireValue(result.schemaVersion === 1 && result.candidateKey === key
        && result.authoritySha256 === snapshot.authoritySha256
        && isDeepStrictEqual(result.changedRuleIds, [this.#baseline(key).rule_id])
        && isDeepStrictEqual(result.removedRuleIds, []) && Array.isArray(result.comparisonRules)
        && Array.isArray(result.findings) && Number.isSafeInteger(result.elapsedMilliseconds)
        && result.elapsedMilliseconds >= 0 && result.elapsedMilliseconds <= 300000,
      "Retained checker result is invalid", "invalid-migration");
      requireUnique(result.effectiveRuleIds, "Retained effective rules", requireId);
      requireValue(isDeepStrictEqual(result.effectiveRuleIds.toSorted(), [...new Set(result.comparisonRules.map(rule => rule.id))].toSorted()),
        "Retained comparison coverage is incomplete", "invalid-migration");
      const comparisons = result.comparisonRules.map(rule => {
        requireText(rule.text, "Retained comparison wording");
        const reference = this.#ruleReference(rule.id);
        const status = reference.status === "protected" ? "protected"
          : rule.id !== this.#baseline(key).rule_id && snapshot.catalog.rules?.some(item =>
            item.id === rule.id && item.status === "active" && item.text === rule.text) ? "active" : "proposed";
        return {
          rule_id: rule.id, rule_reference_id: reference.id, text: rule.text,
          status_id: this.#lookup("comparison_statuses", status).id
        };
      });
      this.#validateFindings(key, snapshot.proposedText, result.findings, comparisons);
      const context = {
        source_hash: snapshot.sourceHash, proposed_text: snapshot.proposedText,
        catalog_sha256: snapshot.catalog.contentSha256, protected_sha256: snapshot.catalog.protectedRulesContentSha256,
        authority_sha256: result.authoritySha256, snapshot_key: result.snapshotKey, input_sha256: result.inputSha256,
        model_id: this.#modelId(result.model), reasoning_effort_id: this.#lookup("reasoning_efforts", result.reasoningEffort).id
      };
      this.#saveRelationshipEvidence(key, result.requestId, result, context, comparisons, "retained-evidence", checkedAt);
      this.#run(`INSERT INTO check_attempts
        (decision_id, request_id, status_id, source_hash, proposed_text, catalog_sha256, protected_sha256,
        authority_sha256, snapshot_key, input_sha256, model_id, reasoning_effort_id, failure_code_id, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      this.#decisionId(key), result.requestId, this.#lookup("check_statuses", review.status === "failed" ? "failed" : "stale").id, context.source_hash,
      context.proposed_text, context.catalog_sha256, context.protected_sha256, context.authority_sha256,
      context.snapshot_key, context.input_sha256, context.model_id, context.reasoning_effort_id,
      review.status === "failed" ? this.#failureCodeId(review.failure?.code) : null, checkedAt);
    }
    for (const chat of conversations) {
      requireValue(Array.isArray(chat.turns), "Saved conversation turns are required", "invalid-migration");
      requireText(chat.input, "Saved composer", 20000, true);
      const targetKey = chat.viewKind === "rule-issues" ? chat.ruleIssueId : chat.candidateKey;
      const composer = chat.input === "" && chat.active?.submittedInput !== null && chat.active?.submittedInput !== undefined
        ? chat.active.submittedInput : chat.input;
      requireText(composer, "Recovered composer", 20000, true);
      this.#createConversation(chat.viewKind, targetKey, composer, 0);
      const conversation = this.getConversation(chat.viewKind, targetKey);
      chat.turns.forEach((turn, position) => {
        requireText(turn.question, "Saved chat question");
        const wording = chat.viewKind === "rule-issues" ? "" : turn.proposedText;
        requireText(wording, "Saved chat wording", 20000, true);
        const status = turn.answer ? "accepted" : turn.failed ? "failed" : "interrupted";
        const requestId = turn.answer?.requestId ?? null;
        if (requestId !== null) requireRequestId(requestId);
        const model = turn.answer?.model;
        const reasoningEffort = turn.answer?.reasoningEffort;
        requireValue((model === undefined || model === null) === (reasoningEffort === undefined || reasoningEffort === null),
          "Saved chat model attribution is incomplete", "invalid-migration");
        const modelId = model === undefined || model === null ? null : this.#modelId(model);
        const reasoningEffortId = reasoningEffort === undefined || reasoningEffort === null
          ? null : this.#lookup("reasoning_efforts", reasoningEffort).id;
        this.#run(`INSERT INTO messages
          (conversation_id, position, role_id, content, proposed_text, status_id, error_code_id, request_id, model_id, reasoning_effort_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, conversation.id, position * 2, this.#lookup("message_roles", "user").id,
        turn.question, wording, this.#lookup("message_statuses", status).id,
        status === "accepted" ? null : this.#failureCodeId(status === "interrupted" ? "interrupted" : turn.error?.code ?? "rule-assistance-failed"),
        requestId, modelId, reasoningEffortId);
        if (turn.answer) {
          requireText(turn.answer.message, "Saved chat answer");
          requireValue(chat.viewKind !== "rule-issues" || turn.answer.suggestedWording === null,
            "Rule Issue advice cannot target ambiguous wording", "invalid-migration");
          if (turn.answer.suggestedWording !== null) requireText(turn.answer.suggestedWording, "Saved suggested wording");
          let elapsedMilliseconds = turn.answer.elapsedMilliseconds;
          if (turn.duration !== undefined) {
            const duration = /^(?:(\d+)m )?(\d+)s$/.exec(turn.duration);
            requireValue(duration && (!duration[1] || Number(duration[2]) < 60), "Saved chat duration is invalid", "invalid-migration");
            elapsedMilliseconds = (Number(duration[1] ?? 0) * 60 + Number(duration[2])) * 1000;
          }
          requireValue(Number.isSafeInteger(elapsedMilliseconds) && elapsedMilliseconds >= 0,
            "Saved chat duration is invalid", "invalid-migration");
          this.#run(`INSERT INTO messages
            (conversation_id, position, role_id, content, proposed_text, status_id, suggested_wording, request_id, elapsed_milliseconds, model_id, reasoning_effort_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, conversation.id, position * 2 + 1, this.#lookup("message_roles", "assistant").id,
          turn.answer.message, wording, this.#lookup("message_statuses", "accepted").id, turn.answer.suggestedWording,
          requestId, elapsedMilliseconds, modelId, reasoningEffortId);
        }
      });
    }
    this.#audit("Recover Browser Work", "Succeeded",
      "Saved browser decisions, conversations and retained check evidence recovered. Browser evidence is not approval proof; original browser work preserved.",
      Object.keys(session.decisions));
  }

  #replaceSelections(decisionId, retirements, models) {
    this.#run("DELETE FROM decision_retirements WHERE decision_id = ?", decisionId);
    this.#run("DELETE FROM decision_models WHERE decision_id = ?", decisionId);
    retirements.forEach((id, position) =>
      this.#run("INSERT INTO decision_retirements (decision_id, position, rule_reference_id) VALUES (?, ?, ?)",
        decisionId, position, this.#ruleReference(id).id));
    models.forEach((model, position) =>
      this.#run("INSERT INTO decision_models (decision_id, position, implementation_model_id) VALUES (?, ?, ?)",
        decisionId, position, this.#lookup("implementation_models", model).id));
  }

  getDecision(candidateKey) {
    this.#initialized();
    const row = this.#one(`SELECT d.*, f.content_sha256 AS source_hash, r.rule_id, a.name AS action,
      o.operation_key,
      m.name AS membership_source, m.is_selected AS in_plan FROM decisions d
      JOIN rule_baselines b ON b.id = d.baseline_id
      JOIN source_passages f ON f.id = b.source_passage_id
      JOIN rule_references r ON r.id = b.rule_reference_id
      LEFT JOIN rule_actions a ON a.id = d.action_id
      JOIN membership_sources m ON m.id = d.membership_source_id
      LEFT JOIN bulk_operation_members bm ON bm.decision_id = d.id
      LEFT JOIN bulk_operations o ON o.id = bm.operation_id WHERE b.candidate_key = ?`, candidateKey);
    requireValue(Boolean(row), "The candidate is not in the current working set", "unknown-candidate");
    return {
      candidateKey, revision: row.revision, sourceHash: row.source_hash, action: row.action,
      proposedText: row.proposed_text, rationale: row.rationale, proposedHostedRuleId: row.rule_id,
      inPlan: Boolean(row.in_plan), planMembershipSource: row.membership_source, updatedAt: row.updated_at,
      hasSavedEdits: Boolean(row.has_saved_edits), bulkOperationId: row.operation_key,
      retireHostedRuleIds: this.#rows(`SELECT r.rule_id FROM decision_retirements s
        JOIN rule_references r ON r.id = s.rule_reference_id WHERE s.decision_id = ? ORDER BY s.position`, row.id).map(row => row.rule_id),
      implementationModels: this.#rows(`SELECT m.name FROM decision_models d
        JOIN implementation_models m ON m.id = d.implementation_model_id
        WHERE d.decision_id = ? ORDER BY d.position`, row.id).map(row => row.name)
    };
  }

  getOriginalBaseline(candidateKey) {
    this.#initialized();
    const baseline = this.#baseline(candidateKey);
    return {
      sourceHash: baseline.source_hash, catalogContentSha256: baseline.catalog_sha256,
      action: baseline.action, proposedText: baseline.proposed_text, rationale: baseline.rationale,
      retireHostedRuleIds: this.#rows(`SELECT r.rule_id FROM baseline_retirements b
        JOIN rule_references r ON r.id = b.rule_reference_id WHERE b.baseline_id = ? ORDER BY b.position`,
      baseline.id).map(row => row.rule_id),
      implementationModels: this.#rows(`SELECT m.name FROM baseline_models b
        JOIN implementation_models m ON m.id = b.implementation_model_id
        WHERE b.baseline_id = ? ORDER BY b.position`, baseline.id).map(row => row.name)
    };
  }

  getOriginalAssessment(candidateKey) {
    this.#initialized();
    const baseline = this.#baseline(candidateKey);
    const row = this.#one("SELECT id FROM original_assessments WHERE baseline_id = ?", baseline.id);
    requireValue(Boolean(row), "The original assessment is missing", "invalid-working-data");
    return this.#readAssessment(row.id);
  }

  #readAssessment(id) {
    const row = this.#one(`SELECT a.*, c.name AS confidence FROM original_assessments a
      JOIN confidence_levels c ON c.id = a.confidence_level_id WHERE a.id = ?`, id);
    requireValue(Boolean(row), "The original assessment is missing", "invalid-working-data");
    return {
      id: row.assessment_key, title: row.title, sourceMeaning: row.source_meaning, impactDescription: row.impact_description,
      hostedApplicable: Boolean(row.hosted_applicable), applicabilityRationale: row.applicability_rationale,
      selectionFactors: {
        severity: row.severity, frequency: row.frequency, breadth: row.breadth, hostedDetectability: row.hosted_detectability,
        evidenceStrength: row.evidence_strength, falsePositiveRisk: row.false_positive_risk, redundancy: row.redundancy
      },
      selectionRationale: row.selection_rationale,
      confidence: {
        level: row.confidence, rationale: row.confidence_rationale,
        uncertainties: this.#rows(
          "SELECT text FROM original_assessment_uncertainties WHERE assessment_id = ? ORDER BY position", row.id).map(item => item.text)
      },
      affectedSurfaces: this.#rows(`SELECT s.name FROM original_assessment_surfaces a
        JOIN assessment_surfaces s ON s.id = a.surface_id WHERE a.assessment_id = ? ORDER BY a.position`,
      row.id).map(item => item.name),
      existingCoverage: { score: row.existing_coverage_score, rationale: row.existing_coverage_rationale },
      relatedHostedCoverage: this.#rows(`SELECT r.rule_id, k.name, c.rationale, c.suggested_text
        FROM original_assessment_coverage c JOIN rule_references r ON r.id = c.rule_reference_id
        JOIN coverage_relationship_kinds k ON k.id = c.relationship_kind_id
        WHERE c.assessment_id = ? ORDER BY c.position`, row.id).map(item => ({
        hostedRuleId: item.rule_id, relationship: item.name, rationale: item.rationale,
        ...(item.suggested_text === null ? {} : { suggestedConsolidatedText: item.suggested_text })
      })),
      ...(row.evaluated_at === null ? {} : { evaluatedAt: row.evaluated_at }),
      ...(row.evaluator === null ? {} : { evaluator: row.evaluator })
    };
  }

  #guardRevision(decision, expectedRevision) {
    requireValue(Number.isSafeInteger(expectedRevision) && decision.revision === expectedRevision,
      "Saved work changed; reload its saved state before retrying", "conflict");
  }

  #staleCheck(decisionId) {
    this.#run("UPDATE check_attempts SET status_id = ?, updated_at = ? WHERE decision_id = ?",
      this.#lookup("check_statuses", "stale").id, new Date().toISOString(), decisionId);
  }

  #detachBulkMember(decisionId) {
    const member = this.#one("SELECT operation_id FROM bulk_operation_members WHERE decision_id = ?", decisionId);
    if (!member) return;
    this.#run("DELETE FROM bulk_operation_members WHERE decision_id = ?", decisionId);
    if (this.#one("SELECT id FROM bulk_operation_members WHERE operation_id = ?", member.operation_id)) {
      this.#run("UPDATE bulk_operations SET revision = revision + 1 WHERE id = ?", member.operation_id);
    } else {
      this.#run("DELETE FROM bulk_operations WHERE id = ?", member.operation_id);
    }
  }

  saveWording(candidateKey, expectedRevision, proposedText) {
    requireText(proposedText, "Saved wording");
    return this.#transaction(() => {
      const current = this.getDecision(candidateKey);
      this.#guardRevision(current, expectedRevision);
      this.#saveWording(candidateKey, current, proposedText);
      this.#audit("Save Wording", "Succeeded", "Requested wording saved; unrelated work preserved.", [candidateKey]);
      return this.getDecision(candidateKey);
    });
  }

  #saveWording(candidateKey, current, proposedText) {
    requireText(proposedText, "Saved wording");
    if (proposedText === current.proposedText) return;
    const original = this.#baseline(candidateKey);
    const action = current.action === "no-change" && proposedText !== original.proposed_text ? null : current.action;
    const actionId = action === null ? null : this.#lookup("rule_actions", action).id;
    const decisionId = this.#decisionId(candidateKey);
    const membership = current.planMembershipSource === "bulk" ? "manual" : current.planMembershipSource;
    if (current.planMembershipSource === "bulk") this.#detachBulkMember(decisionId);
    this.#run(`UPDATE decisions SET proposed_text = ?, action_id = ?, membership_source_id = ?,
      has_saved_edits = 1, revision = revision + 1, updated_at = ? WHERE id = ?`,
    proposedText, actionId, this.#lookup("membership_sources", membership).id, new Date().toISOString(), decisionId);
    this.#staleCheck(decisionId);
  }

  #saveDecisionEntry({ candidateKey, expectedRevision, decision }, allowBulk = false) {
    const current = this.getDecision(candidateKey);
    this.#guardRevision(current, expectedRevision);
    requireValue(decision && typeof decision === "object", "Decision fields are required");
    const actionId = decision.action === null ? null : this.#lookup("rule_actions", decision.action).id;
    requireText(decision.rationale, "Decision rationale", 500, true);
    const baseline = this.#baseline(candidateKey);
    requireValue(actionId === null || Boolean(this.#one(
      "SELECT id FROM allowed_rule_actions WHERE rule_status_id = ? AND action_id = ?", baseline.status_id, actionId)),
    "The action does not match this rule's catalog status");
    requireValue(decision.action !== "no-change"
      || current.proposedText.replace(/\r\n/g, "\n") === baseline.proposed_text.replace(/\r\n/g, "\n"),
    "No Change is unavailable for edited wording");
    const membership = this.#lookup("membership_sources", decision.planMembershipSource);
    requireValue(typeof decision.inPlan === "boolean" && (membership.allows_decision_save || allowBulk && membership.name === "bulk")
      && decision.inPlan === Boolean(membership.is_selected), "Plan membership is invalid");
    const override = this.getApplicabilityOverride(candidateKey);
    requireValue(membership.name !== "override" || override, "Override membership requires a saved applicability override");
    requireValue(!decision.inPlan || decision.action === "exclude"
      || this.getOriginalAssessment(candidateKey).hostedApplicable || override,
      "This candidate requires an explicit applicability override");
    requireUnique(decision.retireHostedRuleIds, "Retirements", requireId);
    requireValue(decision.retireHostedRuleIds.every(id => id !== baseline.rule_id
      && this.#findRuleReference(id)?.status === "active"),
    "Retirements must reference other active, non-protected catalog rules");
    this.#requireModels(decision.implementationModels);
    const decisionId = this.#decisionId(candidateKey);
    if (current.planMembershipSource === "bulk" && membership.name !== "bulk") this.#detachBulkMember(decisionId);
    this.#run(`UPDATE decisions SET action_id = ?, rationale = ?, membership_source_id = ?,
      has_saved_edits = 1, revision = revision + 1, updated_at = ? WHERE id = ?`,
    actionId, decision.rationale, membership.id, new Date().toISOString(), decisionId);
    this.#replaceSelections(decisionId, decision.retireHostedRuleIds, decision.implementationModels);
  }

  #requireEntries(entries) {
    requireValue(Array.isArray(entries) && entries.length > 0
      && entries.every(entry => entry && typeof entry.candidateKey === "string")
      && new Set(entries.map(entry => entry.candidateKey)).size === entries.length, "Candidate changes are invalid");
  }

  saveDecisions(entries) {
    this.#requireEntries(entries);
    return this.#transaction(() => {
      entries.forEach(entry => this.#saveDecisionEntry(entry));
      this.#audit("Save Decisions", "Succeeded", "Requested decisions saved together; unrelated work preserved.", entries.map(entry => entry.candidateKey));
      return entries.map(entry => this.getDecision(entry.candidateKey));
    });
  }

  saveResolution(entries) {
    this.#requireEntries(entries);
    return this.#transaction(() => {
      for (const entry of entries) {
        const current = this.getDecision(entry.candidateKey);
        this.#guardRevision(current, entry.expectedRevision);
        this.#saveWording(entry.candidateKey, current, entry.proposedText);
        this.#saveDecisionEntry({
          ...entry, expectedRevision: this.getDecision(entry.candidateKey).revision
        });
      }
      this.#audit("Save Decisions", "Succeeded",
        "Requested resolution wording and decisions saved together; unrelated work preserved.", entries.map(entry => entry.candidateKey));
      return entries.map(entry => this.getDecision(entry.candidateKey));
    });
  }

  #resetDecision(candidateKey, membership = "none", hasSavedEdits = false) {
    const current = this.getDecision(candidateKey);
    const original = this.getOriginalBaseline(candidateKey);
    const decisionId = this.#decisionId(candidateKey);
    this.#detachBulkMember(decisionId);
    this.#run(`UPDATE decisions SET action_id = ?, proposed_text = ?, rationale = '',
      membership_source_id = ?, has_saved_edits = ?, revision = revision + 1, updated_at = ? WHERE id = ?`,
    this.#lookup("rule_actions", "no-change").id, original.proposedText,
    this.#lookup("membership_sources", membership).id, Number(hasSavedEdits), new Date().toISOString(), decisionId);
    this.#replaceSelections(decisionId, original.retireHostedRuleIds, original.implementationModels);
    if (current.proposedText !== original.proposedText) this.#staleCheck(decisionId);
  }

  restoreOriginalBaseline(candidateKey, expectedRevision) {
    return this.#transaction(() => {
      this.#guardRevision(this.getDecision(candidateKey), expectedRevision);
      this.#resetDecision(candidateKey, "none", true);
      this.#audit("Restore Original Baseline", "Succeeded",
        "Original wording and default decisions restored; this candidate's Plan and bulk membership cleared. Other work preserved.", [candidateKey]);
      return this.getDecision(candidateKey);
    });
  }

  resetCandidate(candidateKey, expectedRevision) {
    return this.#transaction(() => {
      this.#guardRevision(this.getDecision(candidateKey), expectedRevision);
      this.#resetDecision(candidateKey);
      this.#run("DELETE FROM applicability_overrides WHERE baseline_id = ?", this.#baseline(candidateKey).id);
      this.#audit("Reset Candidate", "Succeeded",
        "Candidate decisions, override and bulk membership reset; original evidence and unrelated work preserved.", [candidateKey]);
      return this.getDecision(candidateKey);
    });
  }

  #identityId(identity) {
    requireValue(identity?.status === "validated" && identity.isCodeOwner === true,
      "A backend-validated Hosted CODEOWNER identity is required", "unauthorized");
    requireText(identity.login, "Authenticated maintainer", 200);
    const typeId = this.#lookup("identity_types", "github-cli").id;
    this.#run("INSERT INTO maintainer_identities (login, identity_type_id) VALUES (?, ?) ON CONFLICT (login) DO NOTHING",
      identity.login, typeId);
    return this.#one("SELECT id FROM maintainer_identities WHERE login = ?", identity.login).id;
  }

  getApplicabilityOverride(candidateKey) {
    this.#initialized();
    const baseline = this.#baseline(candidateKey);
    const row = this.#one(`SELECT o.*, s.name AS state, i.login, t.name AS identity_type
      FROM applicability_overrides o JOIN override_states s ON s.id = o.state_id
      JOIN maintainer_identities i ON i.id = o.recorded_by_id JOIN identity_types t ON t.id = i.identity_type_id
      WHERE o.baseline_id = ?`, baseline.id);
    if (!row) return null;
    requireValue(!this.getOriginalAssessment(candidateKey).hostedApplicable,
      "An applicability override is inconsistent with its original assessment", "invalid-working-data");
    return {
      revision: row.revision, state: row.state, sourceContentSha256: baseline.source_hash,
      originalHostedApplicable: false, effectiveHostedApplicable: true, rationale: row.rationale,
      recordedAt: row.recorded_at, recordedBy: { type: row.identity_type, login: row.login }
    };
  }

  saveApplicabilityOverride({ candidateKey, expectedDecisionRevision, expectedOverrideRevision, rationale }, identity) {
    requireText(rationale, "Override rationale", 500);
    return this.#transaction(() => {
      const decision = this.getDecision(candidateKey);
      this.#guardRevision(decision, expectedDecisionRevision);
      requireValue(!this.getOriginalAssessment(candidateKey).hostedApplicable,
        "Only an originally excluded candidate can receive an applicability override");
      const current = this.getApplicabilityOverride(candidateKey);
      requireValue(current ? Number.isSafeInteger(expectedOverrideRevision) && current.revision === expectedOverrideRevision
        : expectedOverrideRevision === null, "The saved override changed", "conflict");
      const actorId = this.#identityId(identity);
      const baseline = this.#baseline(candidateKey);
      this.#run(`INSERT INTO applicability_overrides
        (baseline_id, revision, state_id, rationale, recorded_at, recorded_by_id) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (baseline_id) DO UPDATE SET revision = excluded.revision, rationale = excluded.rationale,
        recorded_at = excluded.recorded_at, recorded_by_id = excluded.recorded_by_id`,
      baseline.id, decision.revision + 1, this.#lookup("override_states", "provisional").id, rationale.trim(), new Date().toISOString(), actorId);
      if (!current) this.#resetDecision(candidateKey, "override", true);
      else this.#run("UPDATE decisions SET revision = revision + 1, updated_at = ? WHERE id = ?",
        new Date().toISOString(), this.#decisionId(candidateKey));
      this.#audit("Save Applicability Override", "Succeeded",
        "Provisional override saved separately from the unchanged original assessment. Unrelated work preserved.", [candidateKey]);
      return { override: this.getApplicabilityOverride(candidateKey), decision: this.getDecision(candidateKey) };
    });
  }

  removeApplicabilityOverride({ candidateKey, expectedDecisionRevision, expectedOverrideRevision }) {
    return this.#transaction(() => {
      this.#guardRevision(this.getDecision(candidateKey), expectedDecisionRevision);
      const current = this.getApplicabilityOverride(candidateKey);
      requireValue(current && Number.isSafeInteger(expectedOverrideRevision) && current.revision === expectedOverrideRevision,
        "The saved override changed", "conflict");
      this.#resetDecision(candidateKey);
      this.#run("DELETE FROM applicability_overrides WHERE baseline_id = ?", this.#baseline(candidateKey).id);
      this.#audit("Remove Applicability Override", "Succeeded",
        "Override removed and its candidate reset; original assessment and unrelated work preserved.", [candidateKey]);
      return this.getDecision(candidateKey);
    });
  }

  getBulkOperations() {
    this.#initialized();
    return this.#rows(`SELECT o.*, s.name AS action FROM bulk_operations o
      JOIN bulk_scopes s ON s.id = o.scope_id ORDER BY o.id`).map(row => ({
      id: row.operation_key, storeId: row.id, revision: row.revision, action: row.action, createdAt: row.created_at,
      candidateKeys: this.#rows(`SELECT b.candidate_key FROM bulk_operation_members m
        JOIN decisions d ON d.id = m.decision_id JOIN rule_baselines b ON b.id = d.baseline_id
        WHERE m.operation_id = ? ORDER BY m.position`, row.id).map(item => item.candidate_key)
    }));
  }

  saveBulkDecisions({ operationId, action, entries }, catalogContext) {
    requireRequestId(operationId);
    this.#requireEntries(entries);
    return this.#transaction(() => {
      const working = this.#initialized();
      requireValue(catalogContext?.catalogSha256 === working.catalog_sha256
        && catalogContext.protectedRulesSha256 === working.protected_sha256,
      "Bulk acceptance requires the current backend-loaded catalog context", "stale-context");
      requireValue(Array.isArray(catalogContext.rules), "Current catalog rules are required");
      const scope = this.#lookup("bulk_scopes", action);
      requireValue(!this.#one("SELECT id FROM bulk_operations WHERE operation_key = ?", operationId),
        "The bulk operation already exists", "conflict");
      const id = this.#run("INSERT INTO bulk_operations (operation_key, scope_id, revision, created_at) VALUES (?, ?, 0, ?)",
        operationId, scope.id, new Date().toISOString()).lastInsertRowid;
      entries.forEach((entry, position) => {
        requireValue(entry.decision && typeof entry.decision === "object", "Bulk decision fields are required");
        const current = this.getDecision(entry.candidateKey);
        const original = this.#baseline(entry.candidateKey);
        const assessment = this.getOriginalAssessment(entry.candidateKey);
        requireValue(!current.hasSavedEdits && !current.inPlan && assessment.hostedApplicable,
          "Bulk acceptance requires an untouched, applicable candidate", "conflict");
        const chosen = this.#lookup("rule_actions", entry.decision.action);
        requireValue(chosen.id === original.action_id && Boolean(this.#one(
          "SELECT id FROM bulk_scope_actions WHERE scope_id = ? AND action_id = ?", scope.id, chosen.id)),
        "The bulk action does not match the original recommendation");
        if (chosen.name === "update") {
          const published = catalogContext.rules.find(rule => rule.id === original.rule_id);
          requireValue(published?.status === "active", "The update target must be active in the current catalog");
          requireText(published.text, "Current catalog wording", Infinity);
          requireValue(published.text.replace(/\r\n/g, "\n") !== current.proposedText.replace(/\r\n/g, "\n"),
            "A bulk update must change the current Hosted wording");
        } else {
          requireValue(!catalogContext.rules.some(rule => rule.id === original.rule_id),
            "A bulk addition must not adopt an existing catalog rule");
        }
        requireValue(entry.decision.inPlan === true && entry.decision.planMembershipSource === "bulk"
          && entry.decision.bulkOperationId === operationId, "Bulk membership does not match its operation");
        requireText(entry.decision.rationale, "Bulk decision rationale", 500);
        requireValue(isDeepStrictEqual(entry.decision.retireHostedRuleIds, current.retireHostedRuleIds)
          && isDeepStrictEqual(entry.decision.implementationModels, current.implementationModels),
        "Bulk acceptance must preserve the candidate's existing metadata");
        this.#saveDecisionEntry(entry, true);
        this.#run("INSERT INTO bulk_operation_members (operation_id, decision_id, position) VALUES (?, ?, ?)",
          id, this.#decisionId(entry.candidateKey), position);
      });
      this.#audit("Bulk Selection", "Succeeded",
        "Selected original recommendations saved together; unrelated and previously edited candidates preserved.",
        entries.map(entry => entry.candidateKey));
      return this.getBulkOperations().find(operation => operation.id === operationId);
    });
  }

  undoBulkOperation(operationId, expectedRevision, expectedStoreId) {
    requireRequestId(operationId);
    return this.#transaction(() => {
      const operation = this.getBulkOperations().find(item => item.id === operationId);
      requireValue(operation && Number.isSafeInteger(expectedRevision) && operation.revision === expectedRevision
        && Number.isSafeInteger(expectedStoreId) && operation.storeId === expectedStoreId,
        "The bulk operation changed; review its current members before retrying", "conflict");
      for (const key of operation.candidateKeys) {
        const current = this.getDecision(key);
        requireValue(current.planMembershipSource === "bulk" && current.bulkOperationId === operationId,
          "Bulk membership is inconsistent", "invalid-working-data");
        this.#resetDecision(key);
      }
      this.#audit("Bulk Undo", "Succeeded",
        "Remaining bulk-owned candidates reset; detached manual drafts and unrelated work preserved.", operation.candidateKeys);
      return operation.candidateKeys.map(key => this.getDecision(key));
    });
  }

  undoPlan({ scope, entries }) {
    this.#requireEntries(entries);
    return this.#transaction(() => {
      const selectedScope = this.#lookup("plan_undo_scopes", scope);
      for (const { candidateKey, expectedRevision } of entries) {
        const current = this.getDecision(candidateKey);
        this.#guardRevision(current, expectedRevision);
        requireValue(current.inPlan && (selectedScope.membership_source_id === null
          || current.planMembershipSource === selectedScope.name), "The candidate is no longer in the requested Plan scope", "conflict");
        this.#resetDecision(candidateKey);
        this.#run("DELETE FROM applicability_overrides WHERE baseline_id = ?", this.#baseline(candidateKey).id);
      }
      this.#audit("Plan Undo", "Succeeded",
        "Requested Plan candidates and their overrides reset together; unrelated or newer saved work preserved.",
        entries.map(entry => entry.candidateKey));
      return entries.map(entry => this.getDecision(entry.candidateKey));
    });
  }

  getModelProfiles() {
    requireValue(Boolean(this.#one("SELECT id FROM tool_configuration WHERE id = 1")),
      "SQL model configuration has not been initialized", "not-initialized");
    return Object.fromEntries(this.#rows(`SELECT k.name, m.name AS model, e.name AS reasoning_effort FROM model_profiles p
      JOIN model_profile_kinds k ON k.id = p.profile_kind_id JOIN models m ON m.id = p.model_id
      JOIN reasoning_efforts e ON e.id = p.reasoning_effort_id ORDER BY k.name`).map(row =>
      [row.name, { model: row.model, reasoningEffort: row.reasoning_effort }]));
  }

  getModelConfiguration() {
    return this.#transaction(() => ({
      profiles: this.getModelProfiles(), revision: this.#one("SELECT revision FROM tool_configuration WHERE id = 1").revision
    }), false);
  }

  getModelSelections() {
    return this.#transaction(() => this.#modelSelections(), false);
  }

  getModelOptions() {
    return this.#transaction(() => ({
      models: this.getSupportedModelEfforts(), configuration: this.#modelSelections()
    }), false);
  }

  #modelSelections() {
      const profiles = this.getModelProfiles();
      requireValue(profiles.default && profiles.ruleEvaluation,
        "The default and ruleEvaluation SQL profiles are required", "invalid-input");
      const effectiveProfiles = Object.fromEntries(this.#rows("SELECT name FROM model_profile_kinds ORDER BY id")
        .map(({ name }) => [name, profiles[name] || profiles.default]));
      const chatProfiles = Object.fromEntries(this.#rows(`SELECT v.name AS view_kind, k.name AS profile
        FROM chat_view_kinds v JOIN model_profile_kinds k ON k.id = v.model_profile_kind_id ORDER BY v.id`)
        .map(row => [row.view_kind, {
          profile: row.profile, ...effectiveProfiles[row.profile], inherited: !Object.hasOwn(profiles, row.profile)
        }]));
      return {
        profiles, effectiveProfiles, chatProfiles,
        revision: this.#one("SELECT revision FROM tool_configuration WHERE id = 1").revision
      };
  }

  getSupportedModelFamilies() {
    return this.#rows("SELECT id, name, model_prefix FROM model_families ORDER BY id")
      .map(row => ({ id: row.id, name: row.name, modelPrefix: row.model_prefix }));
  }

  saveSupportedModelEfforts(models, retirementStatuses) {
    return this.#transaction(() => {
      this.#replaceSupportedModelEfforts(models, retirementStatuses);
      this.#audit("Save Configuration", "Succeeded",
        "Supported model and effort combinations refreshed from verified CLI metadata, together with advisory retirement statuses; configured profiles and saved work preserved.", []);
      return this.getSupportedModelEfforts();
    });
  }

  #replaceSupportedModelEfforts(models, retirementStatuses) {
    requireValue(Array.isArray(models) && models.length > 0 && models.length <= 2048,
      "A verified, bounded CLI model list is required");
    const seen = new Set();
    requireValue(Array.isArray(retirementStatuses) && retirementStatuses.length > 0 && retirementStatuses.length <= 2048,
      "A verified, bounded CLI retirement-status list is required");
    const retirementModels = new Set();
    for (const status of retirementStatuses) {
      requireFields(status, ["model", "retirementStatusId"]);
      requireText(status.model, "Retirement model", 200);
      requireValue(!retirementModels.has(status.model)
        && this.getSupportedModelFamilies().some(family => status.model.startsWith(family.modelPrefix)
          && status.model.length > family.modelPrefix.length)
        && Number.isSafeInteger(status.retirementStatusId)
        && Boolean(this.#one("SELECT id FROM model_retirement_statuses WHERE id = ?", status.retirementStatusId)),
      "Retirement model identities must be unique, supported, and have a registered status");
      retirementModels.add(status.model);
      this.#run("UPDATE models SET retirement_status_id = ? WHERE id = ?", status.retirementStatusId, this.#modelId(status.model));
    }
    this.#run("DELETE FROM model_reasoning_efforts");
    for (const model of models) {
      requireFields(model, ["model", "reasoningEfforts"]);
      requireText(model.model, "Supported model", 200);
      requireValue(!seen.has(model.model) && retirementModels.has(model.model)
        && this.getSupportedModelFamilies().some(family => model.model.startsWith(family.modelPrefix)
          && model.model.length > family.modelPrefix.length),
      "Supported model identities must be unique and belong to an allowed family");
      seen.add(model.model);
      requireValue(Array.isArray(model.reasoningEfforts) && model.reasoningEfforts.length > 0
        && model.reasoningEfforts.length <= 4 && new Set(model.reasoningEfforts).size === model.reasoningEfforts.length,
      "Supported efforts must be a nonempty unique list");
      const modelId = this.#modelId(model.model);
      for (const effort of model.reasoningEfforts) {
        this.#run("INSERT INTO model_reasoning_efforts (model_id, reasoning_effort_id) VALUES (?, ?)",
          modelId, this.#lookup("reasoning_efforts", effort).id);
      }
    }
  }

  refreshStartupModels(expectedRevision, models, retirementStatuses) {
    return this.#transaction(() => {
      const configuration = this.#modelSelections();
      requireValue(Number.isSafeInteger(expectedRevision) && expectedRevision === configuration.revision,
        "Model configuration changed; reload its saved settings before retrying", "conflict");
      this.#replaceSupportedModelEfforts(models, retirementStatuses);
      const supported = this.getSupportedModelEfforts();
      const usable = profile => supported.some(model =>
        model.model === profile.model && model.reasoningEfforts.includes(profile.reasoningEffort));
      for (const name of ["default", "ruleEvaluation"]) {
        requireValue(usable(configuration.profiles[name]),
          `The required ${name} SQL model/effort pair is unavailable; startup cannot continue`, "required-profile-unavailable");
      }
      const resetProfiles = Object.values(configuration.chatProfiles).map(({ profile }) => profile)
        .filter(name => Object.hasOwn(configuration.profiles, name) && !usable(configuration.profiles[name]));
      for (const name of resetProfiles) this.#saveModelProfile(name, null);
      if (resetProfiles.length) this.#run("UPDATE tool_configuration SET revision = revision + 1 WHERE id = 1");
      this.#audit("Save Configuration", "Succeeded",
        resetProfiles.length
          ? `CLI-supported model/effort choices refreshed; unavailable chat profiles ${resetProfiles.join(", ")} reset to inherit default for future requests; valid profiles, saved work, and in-flight attribution preserved.`
          : "CLI-supported model/effort choices refreshed at startup; all configured profiles and saved work preserved.",
        resetProfiles);
      return { configuration: this.#modelSelections(), resetProfiles };
    });
  }

  getSupportedModelEfforts() {
    const models = new Map();
    for (const row of this.#rows(`SELECT m.name AS model, m.retirement_status_id, e.name AS effort FROM model_reasoning_efforts p
      JOIN models m ON m.id = p.model_id JOIN reasoning_efforts e ON e.id = p.reasoning_effort_id
      ORDER BY m.name, e.id`)) {
      if (!models.has(row.model)) models.set(row.model, {
        model: row.model, reasoningEfforts: [], retirementStatusId: row.retirement_status_id
      });
      models.get(row.model).reasoningEfforts.push(row.effort);
    }
    return [...models.values()];
  }

  #validateModelProfiles(profiles) {
    const names = this.#rows("SELECT name FROM model_profile_kinds").map(row => row.name);
    requireValue(profiles && profiles.default && profiles.ruleEvaluation
      && Object.keys(profiles).every(name => names.includes(name)),
    "The default and ruleEvaluation profiles are required; chat profiles are optional");
    for (const profile of Object.values(profiles)) {
      requireFields(profile, ["model", "reasoningEffort"]);
      requireText(profile.model, "Model", 200);
      requireValue(this.getSupportedModelFamilies().some(family =>
        profile.model.startsWith(family.modelPrefix) && profile.model.length > family.modelPrefix.length),
      "The requested model family is not supported by this Workbench", "unsupported-model-family");
    }
  }

  #initializeModelConfiguration(profiles) {
    this.#validateModelProfiles(profiles);
    requireValue(!this.#one("SELECT id FROM tool_configuration WHERE id = 1"),
      "SQL model configuration is already initialized", "conflict");
    this.#run("INSERT INTO tool_configuration (id, revision) VALUES (1, 0)");
    for (const [name, profile] of Object.entries(profiles)) {
      this.#run(`INSERT INTO model_profiles
        (configuration_id, profile_kind_id, model_id, reasoning_effort_id) VALUES (1, ?, ?, ?)`,
      this.#lookup("model_profile_kinds", name).id, this.#modelId(profile.model),
      this.#lookup("reasoning_efforts", profile.reasoningEffort).id);
    }
  }

  initializeModelConfiguration(profiles) {
    return this.#transaction(() => {
      this.#initializeModelConfiguration(profiles);
      this.#audit("Save Configuration", "Succeeded",
        "Initial model configuration saved in SQL; imported working data has not been replaced.", []);
      return { revision: 0, profiles: this.getModelProfiles() };
    });
  }

  saveModelConfiguration(expectedRevision, profiles) {
    return this.#transaction(() => {
      this.getModelProfiles();
      const configuration = this.#one("SELECT revision FROM tool_configuration WHERE id = 1");
      requireValue(Number.isSafeInteger(expectedRevision) && expectedRevision === configuration.revision,
        "Model configuration changed; reload its saved settings before retrying", "conflict");
      this.#validateModelProfiles(profiles);
      for (const [name, profile] of Object.entries(profiles)) {
        this.#saveModelProfile(name, profile);
      }
      this.#run("UPDATE tool_configuration SET revision = revision + 1 WHERE id = 1");
      this.#audit("Save Configuration", "Succeeded",
        "Model configuration saved for future requests; persisted data and completed checks were preserved.", []);
      return { revision: configuration.revision + 1, profiles: this.getModelProfiles() };
    });
  }

  #saveModelProfile(name, settings) {
    const kind = this.#lookup("model_profile_kinds", name);
    if (settings === null) {
      requireValue(!["default", "ruleEvaluation"].includes(name),
        "Only chat profiles can inherit default");
      this.#run("DELETE FROM model_profiles WHERE profile_kind_id = ?", kind.id);
      return;
    }
    this.#validateModelProfiles({ ...this.getModelProfiles(), [name]: settings });
    this.#run(`INSERT INTO model_profiles (configuration_id, profile_kind_id, model_id, reasoning_effort_id)
      VALUES (1, ?, ?, ?) ON CONFLICT (profile_kind_id) DO UPDATE
      SET model_id = excluded.model_id, reasoning_effort_id = excluded.reasoning_effort_id`,
    kind.id, this.#modelId(settings.model), this.#lookup("reasoning_efforts", settings.reasoningEffort).id);
  }

  saveModelProfile(expectedRevision, name, settings) {
    return this.#transaction(() => {
      this.getModelProfiles();
      requireValue(Number.isSafeInteger(expectedRevision)
        && expectedRevision === this.#one("SELECT revision FROM tool_configuration WHERE id = 1").revision,
      "Model configuration changed; reload its saved settings before retrying", "conflict");
      this.#saveModelProfile(name, settings);
      const selected = this.#modelSelections().effectiveProfiles[name];
      const model = this.getSupportedModelEfforts().find(model => model.model === selected.model);
      requireValue(model,
        "The model is not in the cached supported choices; refresh the model list before retrying", "model-unavailable");
      requireValue(model.reasoningEfforts.includes(selected.reasoningEffort),
        "The effort is not supported by this cached model; refresh the model list before retrying", "reasoning-effort-unsupported");
      this.#run("UPDATE tool_configuration SET revision = revision + 1 WHERE id = 1");
      this.#audit("Save Configuration", "Succeeded",
        `Model profile ${name} ${settings === null ? "reset to inherit default" : "saved"} for future requests; saved work and in-flight attribution preserved.`,
        [name]);
      return this.#modelSelections();
    });
  }

  validateRelationshipProposals(proposals) {
    requireValue(Array.isArray(proposals) && proposals.length > 0
      && new Set(proposals.map(proposal => proposal.candidateKey)).size === proposals.length,
    "The complete saved proposal set is required", "context-changed");
    const keys = this.#rows("SELECT candidate_key FROM rule_baselines ORDER BY position").map(row => row.candidate_key);
    requireValue(proposals.length === keys.length && keys.every(key => proposals.some(proposal => proposal.candidateKey === key)),
      "The proposal set differs from saved working data", "context-changed");
    for (const proposal of proposals) {
      const current = this.getDecision(proposal.candidateKey);
      requireValue(proposal.sourceHash === current.sourceHash && proposal.proposedText === current.proposedText
        && proposal.action === current.action && proposal.inPlan === current.inPlan
        && Array.isArray(proposal.retireHostedRuleIds)
        && isDeepStrictEqual(proposal.retireHostedRuleIds.toSorted(), current.retireHostedRuleIds.toSorted()),
      "A proposal differs from its saved SQL decision", "context-changed");
    }
    return { valid: true };
  }

  beginRelationshipCheck({ candidateKey, requestId, authoritySha256, snapshotKey, inputSha256, comparisonRules, proposals }) {
    requireRequestId(requestId);
    requireHash(authoritySha256, "Checker authority");
    requireHash(snapshotKey, "Check snapshot");
    requireHash(inputSha256, "Check input binding");
    return this.#transaction(() => {
      if (proposals !== undefined) this.validateRelationshipProposals(proposals);
      const working = this.#initialized();
      const decision = this.getDecision(candidateKey);
      const ruleId = this.#baseline(candidateKey).rule_id;
      const decisionId = this.#decisionId(candidateKey);
      requireValue(Array.isArray(comparisonRules) && comparisonRules.length > 0, "Comparison inputs are required");
      requireValue(comparisonRules.filter(rule => rule.id === ruleId && rule.text === decision.proposedText).length === 1,
        "The check subject does not match saved wording", "context-changed");
      const active = this.#attempt(decisionId);
      requireValue(active?.status !== "checking", "A relationship check is already active", "conflict");
      requireValue(!this.#one(`SELECT id FROM check_attempts WHERE request_id = ?
        UNION ALL SELECT id FROM check_results WHERE request_id = ? LIMIT 1`, requestId, requestId),
      "The request identity already belongs to a saved relationship check", "conflict");
      const profile = this.getModelProfiles().ruleEvaluation;
      this.#run(`INSERT INTO check_attempts
        (decision_id, request_id, status_id, source_hash, proposed_text, catalog_sha256, protected_sha256,
        authority_sha256, snapshot_key, input_sha256, model_id, reasoning_effort_id, failure_code_id, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
        ON CONFLICT (decision_id) DO UPDATE SET request_id = excluded.request_id, status_id = excluded.status_id,
        source_hash = excluded.source_hash, proposed_text = excluded.proposed_text, catalog_sha256 = excluded.catalog_sha256,
        protected_sha256 = excluded.protected_sha256, authority_sha256 = excluded.authority_sha256,
        snapshot_key = excluded.snapshot_key, input_sha256 = excluded.input_sha256, model_id = excluded.model_id,
        reasoning_effort_id = excluded.reasoning_effort_id, failure_code_id = NULL, updated_at = excluded.updated_at`,
      decisionId, requestId, this.#lookup("check_statuses", "checking").id,
      decision.sourceHash, decision.proposedText, working.catalog_sha256, working.protected_sha256,
      authoritySha256, snapshotKey, inputSha256, this.#lookup("models", profile.model).id,
      this.#lookup("reasoning_efforts", profile.reasoningEffort).id, new Date().toISOString());
      const attemptId = this.#one("SELECT id FROM check_attempts WHERE decision_id = ?", decisionId).id;
      this.#run("DELETE FROM pending_comparisons WHERE check_attempt_id = ?", attemptId);
      comparisonRules.forEach((rule, position) => {
        requireId(rule.id, "Comparison rule");
        requireText(rule.text, "Comparison wording");
        const statusId = this.#lookup("comparison_statuses", rule.status).id;
        this.#run(`INSERT INTO pending_comparisons
          (check_attempt_id, position, rule_reference_id, status_id, text) VALUES (?, ?, ?, ?, ?)`,
        attemptId, position, this.#ruleReference(rule.id).id, statusId, rule.text);
      });
      this.#audit("Check Relationships", "Started", "Saved wording and exact comparison inputs recorded.", [candidateKey]);
      return { requestId, model: profile.model, reasoningEffort: profile.reasoningEffort };
    });
  }

  acceptRelationshipResult(candidateKey, requestId, result, currentContext) {
    requireRequestId(requestId);
    requireHash(currentContext?.authoritySha256, "Current checker authority");
    requireHash(currentContext?.catalogSha256, "Current catalog binding");
    requireHash(currentContext?.protectedRulesSha256, "Current protected-rule binding");
    return this.#transaction(() => {
      const decisionId = this.#decisionId(candidateKey);
      const attempt = this.#attempt(decisionId);
      requireValue(attempt?.status === "checking" && attempt.request_id === requestId,
        "The result does not belong to the active check", "conflict");
      const current = this.getDecision(candidateKey);
      const working = this.#initialized();
      requireValue(current.sourceHash === attempt.source_hash && current.proposedText === attempt.proposed_text
        && currentContext.authoritySha256 === attempt.authority_sha256
        && currentContext.catalogSha256 === attempt.catalog_sha256
        && currentContext.protectedRulesSha256 === attempt.protected_sha256
        && working.catalog_sha256 === attempt.catalog_sha256
        && working.protected_sha256 === attempt.protected_sha256,
      "The check context changed before its result was saved", "context-changed");
      const comparisons = this.#rows(`SELECT p.rule_reference_id, r.rule_id, p.status_id, s.name AS status, p.text
        FROM pending_comparisons p JOIN rule_references r ON r.id = p.rule_reference_id
        JOIN comparison_statuses s ON s.id = p.status_id
        WHERE p.check_attempt_id = ? ORDER BY p.position`, attempt.id);
      const ruleId = this.#baseline(candidateKey).rule_id;
      const effectiveIds = [...new Set(comparisons.map(rule => rule.rule_id))].sort();
      requireValue(result?.schemaVersion === 1 && result.requestId === requestId && result.candidateKey === candidateKey
        && result.authoritySha256 === attempt.authority_sha256 && result.snapshotKey === attempt.snapshot_key
        && result.inputSha256 === attempt.input_sha256 && result.model === attempt.model
        && result.reasoningEffort === attempt.reasoning_effort
        && isDeepStrictEqual(result.changedRuleIds, [ruleId]) && isDeepStrictEqual(result.removedRuleIds, [])
        && Array.isArray(result.effectiveRuleIds) && isDeepStrictEqual([...result.effectiveRuleIds].sort(), effectiveIds)
        && isDeepStrictEqual(result.comparisonRules, comparisons.map(rule => ({ id: rule.rule_id, text: rule.text })))
        && Number.isSafeInteger(result.elapsedMilliseconds) && result.elapsedMilliseconds >= 0
        && result.elapsedMilliseconds <= 300000 && Array.isArray(result.findings),
      "The checker result does not match its recorded input", "invalid-response");
      this.#validateFindings(candidateKey, current.proposedText, result.findings, comparisons);
      this.#saveRelationshipEvidence(candidateKey, requestId, result, attempt, comparisons, "backend-validated");
      this.#run("UPDATE check_attempts SET status_id = ?, failure_code_id = NULL, updated_at = ? WHERE id = ?",
        this.#lookup("check_statuses", "current").id, new Date().toISOString(), attempt.id);
      this.#run("DELETE FROM pending_comparisons WHERE check_attempt_id = ?", attempt.id);
      this.#audit("Check Relationships", "Succeeded", "Validated result and its approval context saved together.", [candidateKey]);
      return this.getRelationshipCheck(candidateKey);
    });
  }

  #validateFindings(candidateKey, wording, findings, comparisons) {
    const ruleId = this.#baseline(candidateKey).rule_id;
    requireValue(comparisons.filter(rule => rule.rule_id === ruleId && rule.text === wording).length === 1,
      "The evidence must contain its exact checked subject", "invalid-response");
    for (const rule of comparisons) requireText(rule.text, "Comparison wording");
    for (const finding of findings) {
      requireText(finding.ruleQuote, "Subject quote");
      requireText(finding.relatedQuote, "Related quote");
      requireText(finding.relatedText, "Related wording");
      requireText(finding.rationale, "Finding rationale");
      this.#lookup("relationship_kinds", finding.relationship, "invalid-response");
      requireValue(finding.ruleId === ruleId && finding.relatedRuleId !== ruleId && wording.includes(finding.ruleQuote)
        && comparisons.some(rule => rule.rule_id === finding.relatedRuleId && rule.text === finding.relatedText
          && rule.text.includes(finding.relatedQuote)), "Finding evidence does not match the comparison", "invalid-response");
    }
  }

  #saveRelationshipEvidence(candidateKey, requestId, result, context, comparisons, validationState, checkedAt = new Date().toISOString()) {
    const decisionId = this.#decisionId(candidateKey);
    this.#run("DELETE FROM check_results WHERE decision_id = ?", decisionId);
    const resultId = this.#run(`INSERT INTO check_results
      (decision_id, request_id, source_hash, proposed_text, catalog_sha256, protected_sha256,
      authority_sha256, snapshot_key, input_sha256, model_id, reasoning_effort_id, elapsed_milliseconds, checked_at, validation_state_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    decisionId, requestId, context.source_hash, context.proposed_text, context.catalog_sha256, context.protected_sha256,
    context.authority_sha256, context.snapshot_key, context.input_sha256, context.model_id, context.reasoning_effort_id,
    result.elapsedMilliseconds, checkedAt, this.#lookup("check_validation_states", validationState).id).lastInsertRowid;
    const saved = comparisons.map((rule, position) => ({
      ...rule, id: this.#run(`INSERT INTO check_comparisons
        (check_result_id, position, rule_reference_id, status_id, text) VALUES (?, ?, ?, ?, ?)`,
      resultId, position, rule.rule_reference_id, rule.status_id, rule.text).lastInsertRowid
    }));
    const subject = saved.find(rule => rule.rule_id === this.#baseline(candidateKey).rule_id && rule.text === context.proposed_text);
    result.findings.forEach((finding, position) => this.#run(`INSERT INTO check_findings
      (check_result_id, position, subject_comparison_id, related_comparison_id, relationship_kind_id, rule_quote, related_quote, rationale)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, resultId, position, subject.id,
    saved.find(rule => rule.rule_id === finding.relatedRuleId && rule.text === finding.relatedText).id,
    this.#lookup("relationship_kinds", finding.relationship).id, finding.ruleQuote, finding.relatedQuote, finding.rationale));
  }

  failRelationshipCheck(candidateKey, requestId, failureCode, status = "failed") {
    return this.#transaction(() => this.#failRelationshipCheck(candidateKey, requestId, failureCode, status));
  }

  #failRelationshipCheck(candidateKey, requestId, failureCode, status) {
    requireRequestId(requestId);
    requireValue(typeof failureCode === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(failureCode), "Failure code is invalid");
    const failureStatus = this.#lookup("check_statuses", status);
    requireValue(Boolean(failureStatus.is_failure), "Failure status is invalid");
      const attempt = this.#attempt(this.#decisionId(candidateKey));
      requireValue(attempt?.request_id === requestId && attempt.status === "checking",
        "The failure does not belong to an active check", "conflict");
      this.#run("UPDATE check_attempts SET status_id = ?, failure_code_id = ?, updated_at = ? WHERE id = ?",
        failureStatus.id, this.#failureCodeId(failureCode), new Date().toISOString(), attempt.id);
      this.#run("DELETE FROM pending_comparisons WHERE check_attempt_id = ?", attempt.id);
      this.#audit("Check Relationships", status === "interrupted" ? "Interrupted" : "Failed",
        `No new result accepted. Previous evidence and decisions preserved. Failure: ${failureCode}.`, [candidateKey]);
  }

  getRelationshipCheck(candidateKey) {
    this.getDecision(candidateKey);
    const decisionId = this.#decisionId(candidateKey);
    const attempt = this.#attempt(decisionId);
    if (!attempt) return null;
    const result = this.#one(`SELECT r.*, m.name AS model, e.name AS reasoning_effort, v.name AS validation_state FROM check_results r
      JOIN models m ON m.id = r.model_id JOIN reasoning_efforts e ON e.id = r.reasoning_effort_id
      JOIN check_validation_states v ON v.id = r.validation_state_id
      WHERE r.decision_id = ?`, decisionId);
    return {
      status: attempt.status, failureCode: attempt.failure_code, requestId: attempt.request_id,
      accepted: result ? {
        validationState: result.validation_state,
        requestId: result.request_id, sourceHash: result.source_hash, proposedText: result.proposed_text,
        catalogSha256: result.catalog_sha256, protectedRulesSha256: result.protected_sha256,
        authoritySha256: result.authority_sha256, snapshotKey: result.snapshot_key, inputSha256: result.input_sha256,
        model: result.model, reasoningEffort: result.reasoning_effort,
        elapsedMilliseconds: result.elapsed_milliseconds, checkedAt: result.checked_at,
        comparisonRules: this.#rows(`SELECT r.rule_id, s.name AS status, c.text FROM check_comparisons c
          JOIN rule_references r ON r.id = c.rule_reference_id JOIN comparison_statuses s ON s.id = c.status_id
          WHERE c.check_result_id = ? ORDER BY c.position`, result.id)
          .map(rule => ({ id: rule.rule_id, status: rule.status, text: rule.text })),
        findings: this.#rows(`SELECT f.*, k.name AS relationship, subject.rule_id, related.rule_id AS related_rule_id,
          c.text AS related_text, d.note AS keep_both_note
          FROM check_findings f JOIN check_comparisons s ON s.id = f.subject_comparison_id
          JOIN rule_references subject ON subject.id = s.rule_reference_id
          JOIN check_comparisons c ON c.id = f.related_comparison_id
          JOIN rule_references related ON related.id = c.rule_reference_id
          JOIN relationship_kinds k ON k.id = f.relationship_kind_id
          LEFT JOIN finding_keep_both d ON d.finding_id = f.id
          WHERE f.check_result_id = ? ORDER BY f.position`, result.id).map(row => ({
          ruleId: row.rule_id, relatedRuleId: row.related_rule_id, relationship: row.relationship,
          ruleQuote: row.rule_quote, relatedQuote: row.related_quote, relatedText: row.related_text, rationale: row.rationale,
          ...(row.keep_both_note !== null ? { keepBoth: { note: row.keep_both_note } } : {})
        }))
      } : null
    };
  }

  #currentRelationshipCheck(candidateKey, { authoritySha256, catalogSha256, protectedRulesSha256 }) {
    requireHash(authoritySha256, "Current checker authority");
    requireHash(catalogSha256, "Current catalog binding");
    requireHash(protectedRulesSha256, "Current protected-rule binding");
    const decision = this.getDecision(candidateKey);
    const check = this.getRelationshipCheck(candidateKey);
    const accepted = check?.accepted;
    requireValue(check?.status === "current" && accepted?.validationState === "backend-validated"
      && check.requestId === accepted.requestId && accepted.sourceHash === decision.sourceHash
      && accepted.proposedText === decision.proposedText && accepted.authoritySha256 === authoritySha256
      && accepted.catalogSha256 === catalogSha256 && accepted.protectedRulesSha256 === protectedRulesSha256,
    "No current backend-validated check supports approval", "stale-check");
    return { decision, accepted };
  }

  #projectedOverlapText(ruleId, rules) {
    const reference = this.#ruleReference(ruleId);
    requireValue(reference.status !== "protected", "A protected rule cannot receive an overlap exception");
    const mutations = this.#rows(`SELECT a.name AS action, d.proposed_text AS text FROM decisions d
      JOIN rule_baselines b ON b.id = d.baseline_id JOIN membership_sources m ON m.id = d.membership_source_id
      JOIN rule_actions a ON a.id = d.action_id WHERE b.rule_reference_id = ? AND m.is_selected = 1
      AND a.name IN ('add', 'update', 'restore', 'retire')
      UNION ALL SELECT 'retire', NULL FROM decision_retirements r JOIN decisions d ON d.id = r.decision_id
      JOIN membership_sources m ON m.id = d.membership_source_id WHERE r.rule_reference_id = ? AND m.is_selected = 1`,
    reference.id, reference.id);
    requireValue(mutations.length <= 1, "The projected rule has competing Plan operations", "conflict");
    if (mutations.length) return mutations[0].action === "retire" ? null : mutations[0].text;
    return rules.find(rule => rule.id === ruleId && rule.status === "active")?.text;
  }

  getApprovalChecks(proposals, receipts, context) {
    return this.#transaction(() => {
      this.validateRelationshipProposals(proposals);
      requireValue(Array.isArray(receipts), "Saved check references are required");
      const seen = new Set();
      return receipts.map(receipt => {
        requireFields(receipt, ["candidateKey", "requestId"]);
        const { candidateKey, requestId } = receipt;
        requireRequestId(requestId);
        requireValue(!seen.has(candidateKey), "A candidate has more than one approval reference");
        seen.add(candidateKey);
        const { decision, accepted } = this.#currentRelationshipCheck(candidateKey, context);
        requireValue(accepted.requestId === requestId, "The referenced check was replaced", "stale-check");
        return { candidateKey, subjectId: decision.proposedHostedRuleId,
          comparisonRules: accepted.comparisonRules, findings: accepted.findings };
      });
    }, false);
  }

  acceptOverlap(args, context) {
    requireFields(args, ["candidateKey", "requestId", "ruleId", "relatedRuleId", "relatedText"], ["note"]);
    const { candidateKey, requestId, ruleId, relatedRuleId, relatedText, note = "" } = args;
    requireText(candidateKey, "Candidate key", 2000);
    requireRequestId(requestId);
    requireId(ruleId, "Subject rule");
    requireId(relatedRuleId, "Related rule");
    requireText(relatedText, "Related wording");
    requireText(note, "Keep Both note", 500, true);
    requireValue(Array.isArray(context.rules), "The current Hosted catalog is required");
    return this.#transaction(() => {
      const { decision, accepted } = this.#currentRelationshipCheck(candidateKey, context);
      requireValue(accepted.requestId === requestId, "The saved relationship check was replaced", "conflict");
      const position = accepted.findings.findIndex(finding => finding.ruleId === ruleId && finding.relatedRuleId === relatedRuleId
        && finding.relatedText === relatedText && finding.relationship === "partial-overlap");
      requireValue(position !== -1, "The saved check has no matching partial overlap", "conflict");
      requireValue(!accepted.findings[position].keepBoth, "This overlap already has a saved decision", "conflict");
      requireValue(this.#projectedOverlapText(ruleId, context.rules) === decision.proposedText
        && this.#projectedOverlapText(relatedRuleId, context.rules) === relatedText,
      "Both compared wordings must be present in the current Plan projection", "context-changed");
      const actorId = this.#identityId(context.identity);
      const saved = this.#run(`INSERT INTO finding_keep_both (finding_id, recorded_by_id, note)
        SELECT f.id, ?, ? FROM check_findings f JOIN check_results r ON r.id = f.check_result_id
        WHERE r.decision_id = ? AND r.request_id = ? AND f.position = ?`,
      actorId, note.trim(), this.#decisionId(candidateKey), requestId, position);
      requireValue(saved.changes === 1, "The saved relationship finding changed", "conflict");
      this.#audit("Save Decisions", "Succeeded", "Keep Both as Written saved for the exact checked overlap; its evidence was preserved.",
        [candidateKey, ruleId, relatedRuleId, requestId]);
      return this.getRelationshipCheck(candidateKey);
    });
  }

  verifyRelationshipCheck({ candidateKey, requiredRules, ...context }) {
    const { decision, accepted } = this.#currentRelationshipCheck(candidateKey, context);
    requireValue(Array.isArray(requiredRules) && requiredRules.length > 0
      && new Set(requiredRules.map(rule => rule.id)).size === requiredRules.length, "Current comparison coverage is required");
    const subjectId = this.#baseline(candidateKey).rule_id;
    requireValue(requiredRules.some(rule => rule.id === subjectId && rule.text === decision.proposedText),
      "The saved subject is missing from the output projection", "context-changed");
    for (const rule of requiredRules) {
      requireId(rule.id, "Required rule");
      requireText(rule.text, "Required wording");
      if (rule.id === subjectId) {
        requireValue(rule.text === decision.proposedText, "Projected subject wording differs from saved wording", "context-changed");
        continue;
      }
      requireValue(accepted.comparisonRules.some(compared => compared.id === rule.id && compared.text === rule.text),
        "A required comparison is not covered by the saved check", "incomplete-check");
      requireValue(!accepted.findings.some(finding => finding.relatedRuleId === rule.id && finding.relatedText === rule.text
        && !(finding.relationship === "partial-overlap" && finding.keepBoth)),
        "Saved findings affect the current output", "unresolved-findings");
    }
    return { valid: true, requestId: accepted.requestId };
  }

  #conversationTarget(viewKind, targetKey) {
    this.#initialized();
    const view = this.#lookup("chat_view_kinds", viewKind);
    requireText(targetKey, "Chat target", 2000);
    if (view.is_issue) {
      const issue = this.#one("SELECT id FROM issue_references WHERE issue_key = ?", targetKey);
      requireValue(Boolean(issue), "The Rule Issue is not in the current working set", "unknown-issue");
      return { viewKindId: view.id, baselineId: null, issueId: issue.id };
    }
    this.getDecision(targetKey);
    return { viewKindId: view.id, baselineId: this.#baseline(targetKey).id, issueId: null };
  }

  #createConversation(viewKind, targetKey, input, revision) {
    const target = this.#conversationTarget(viewKind, targetKey);
    this.#run(`INSERT INTO conversations
      (working_set_id, view_kind_id, baseline_id, issue_reference_id, composer, composer_revision)
      VALUES (1, ?, ?, ?, ?, ?)`, target.viewKindId, target.baselineId, target.issueId, input, revision);
  }

  getConversation(viewKind, targetKey) {
    const target = this.#conversationTarget(viewKind, targetKey);
    const conversation = this.#one(`SELECT * FROM conversations
      WHERE view_kind_id = ? AND baseline_id IS ? AND issue_reference_id IS ?`,
    target.viewKindId, target.baselineId, target.issueId);
    if (!conversation) return null;
    return {
      id: conversation.id, viewKind, targetKey, input: conversation.composer, revision: conversation.composer_revision,
      messages: this.#rows(`SELECT m.*, r.name AS role, s.name AS status, e.name AS error_code,
        model.name AS model, effort.name AS reasoning_effort FROM messages m
        JOIN message_roles r ON r.id = m.role_id JOIN message_statuses s ON s.id = m.status_id
        LEFT JOIN failure_codes e ON e.id = m.error_code_id
        LEFT JOIN models model ON model.id = m.model_id LEFT JOIN reasoning_efforts effort ON effort.id = m.reasoning_effort_id
        WHERE m.conversation_id = ? ORDER BY m.position`, conversation.id).map(row => ({
        id: row.id, role: row.role, content: row.content, requestId: row.request_id, proposedText: row.proposed_text,
        status: row.status, suggestedWording: row.suggested_wording, errorCode: row.error_code,
        elapsedMilliseconds: row.elapsed_milliseconds, model: row.model, reasoningEffort: row.reasoning_effort
      }))
    };
  }

  saveComposer({ viewKind, targetKey, conversationId, expectedRevision, input }) {
    requireText(input, "Chat composer", 20000, true);
    return this.#transaction(() => {
      const current = this.getConversation(viewKind, targetKey);
      requireValue(Number.isSafeInteger(expectedRevision) && expectedRevision === (current?.revision ?? 0),
        "Saved composer changed; preserve the newer input", "conflict");
      requireValue(conversationId === (current?.id ?? null), "The conversation was replaced", "conflict");
      if (current) {
        this.#run("UPDATE conversations SET composer = ?, composer_revision = composer_revision + 1 WHERE id = ?", input, current.id);
      } else {
        this.#createConversation(viewKind, targetKey, input, 1);
      }
      return this.getConversation(viewKind, targetKey);
    });
  }

  beginChatRequest(conversationId, expectedComposerRevision, requestId, proposedText) {
    return this.#transaction(() => this.#beginChatRequest(conversationId, expectedComposerRevision, requestId, proposedText));
  }

  prepareChatRequest({ viewKind, targetKey, conversationId, composerRevision, requestId, proposedText, messages, sourceHash }) {
    return this.#transaction(() => {
      const conversation = this.getConversation(viewKind, targetKey);
      requireValue(conversation && conversation.id === conversationId && conversation.revision === composerRevision,
        "The conversation changed; preserve current input before retrying", "conflict");
      const history = conversation.messages.filter(message => message.status === "accepted").map(message => ({
        role: message.role,
        content: message.content + (message.role === "assistant" && message.suggestedWording
          ? `\n\nSuggested wording:\n${message.suggestedWording}` : "")
      }));
      history.push({ role: "user", content: conversation.input.trim() });
      requireValue(isDeepStrictEqual(history, messages), "The request does not match the saved conversation and composer", "conflict");
      requireValue(viewKind === "rule-issues" || this.getDecision(targetKey).sourceHash === sourceHash,
        "The chat source changed; saved history was not replaced", "context-changed");
      return {
        ...this.#beginChatRequest(conversationId, composerRevision, requestId, viewKind === "rule-issues" ? "" : proposedText),
        composerRevision: composerRevision + 1
      };
    });
  }

  #beginChatRequest(conversationId, expectedComposerRevision, requestId, proposedText) {
    requireRequestId(requestId);
    requireText(proposedText, "Chat wording context", 20000, true);
      const current = this.#one("SELECT * FROM conversations WHERE id = ?", conversationId);
      requireValue(current && current.composer_revision === expectedComposerRevision, "The conversation changed", "conflict");
      requireText(current.composer, "Chat question");
      requireValue(!this.#one("SELECT id FROM messages WHERE conversation_id = ? AND status_id = ?",
        conversationId, this.#lookup("message_statuses", "pending").id),
        "A chat request is already active", "conflict");
      const name = this.#one(`SELECT k.name FROM chat_view_kinds v
        JOIN model_profile_kinds k ON k.id = v.model_profile_kind_id WHERE v.id = ?`, current.view_kind_id)?.name;
      requireValue(Boolean(name), "The chat model profile is not registered");
      const profiles = this.getModelProfiles();
      const profile = profiles[name] || profiles.default;
      const position = this.#one("SELECT COALESCE(MAX(position), -1) + 1 AS next FROM messages WHERE conversation_id = ?", conversationId).next;
      const id = this.#run(`INSERT INTO messages
        (conversation_id, position, role_id, content, request_id, proposed_text, status_id, submitted_input, model_id, reasoning_effort_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      conversationId, position, this.#lookup("message_roles", "user").id, current.composer.trim(), requestId,
      proposedText, this.#lookup("message_statuses", "pending").id, current.composer,
      this.#modelId(profile.model), this.#lookup("reasoning_efforts", profile.reasoningEffort).id).lastInsertRowid;
      this.#run("UPDATE conversations SET composer = '', composer_revision = composer_revision + 1 WHERE id = ?", conversationId);
      return { messageId: id, requestId, conversationId, model: profile.model, reasoningEffort: profile.reasoningEffort };
  }

  acceptChatAnswer({ conversationId, requestId, message, suggestedWording, elapsedMilliseconds, model, reasoningEffort }) {
    requireText(message, "Accepted chat answer");
    if (suggestedWording !== null) requireText(suggestedWording, "Suggested wording");
    requireValue(Number.isSafeInteger(elapsedMilliseconds) && elapsedMilliseconds >= 0, "Chat duration is invalid");
    return this.#transaction(() => {
      const pending = this.#one(
        "SELECT * FROM messages WHERE conversation_id = ? AND request_id = ? AND role_id = ? AND status_id = ?",
        conversationId, requestId, this.#lookup("message_roles", "user").id, this.#lookup("message_statuses", "pending").id);
      requireValue(Boolean(pending), "The answer does not belong to the current conversation request", "conflict");
      const assignment = this.#one(`SELECT m.name AS model, e.name AS reasoning_effort FROM models m
        JOIN reasoning_efforts e ON e.id = ? WHERE m.id = ?`, pending.reasoning_effort_id, pending.model_id);
      requireValue(assignment && assignment.model === model && assignment.reasoning_effort === reasoningEffort,
        "The answer model and reasoning effort must match the captured chat request", "invalid-response");
      const conversation = this.#one("SELECT * FROM conversations WHERE id = ?", conversationId);
      requireValue(!conversation.is_issue || suggestedWording === null,
        "Rule Issue chat cannot suggest ambiguously targeted wording");
      const acceptedId = this.#lookup("message_statuses", "accepted").id;
      this.#run("UPDATE messages SET status_id = ? WHERE id = ?", acceptedId, pending.id);
      this.#run(`INSERT INTO messages
        (conversation_id, position, role_id, content, request_id, proposed_text, status_id, suggested_wording, elapsed_milliseconds, model_id, reasoning_effort_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      conversationId, pending.position + 1, this.#lookup("message_roles", "assistant").id,
      message, requestId, pending.proposed_text, acceptedId, suggestedWording, elapsedMilliseconds,
      pending.model_id, pending.reasoning_effort_id);
    });
  }

  failChatRequest(conversationId, requestId, errorCode, status = "failed") {
    return this.#transaction(() => this.#failChatRequest(conversationId, requestId, errorCode, status));
  }

  #failChatRequest(conversationId, requestId, errorCode, status) {
    requireRequestId(requestId);
    requireValue(typeof errorCode === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(errorCode), "Chat error code is invalid");
    const failureStatus = this.#lookup("message_statuses", status);
    requireValue(Boolean(failureStatus.is_failure), "Chat failure status is invalid");
      const pending = this.#one("SELECT * FROM messages WHERE conversation_id = ? AND request_id = ? AND status_id = ?",
        conversationId, requestId, this.#lookup("message_statuses", "pending").id);
      requireValue(Boolean(pending), "The failure does not belong to the active conversation request", "conflict");
      this.#run("UPDATE messages SET status_id = ?, error_code_id = ? WHERE id = ?",
        failureStatus.id, this.#failureCodeId(errorCode), pending.id);
      this.#run("UPDATE conversations SET composer = ?, composer_revision = composer_revision + 1 WHERE id = ? AND composer = ''",
        pending.submitted_input, conversationId);
      this.#audit("AI Assistance", status === "interrupted" ? "Interrupted" : "Failed",
        `No answer accepted. Conversation and newer composer input preserved. Failure: ${errorCode}.`, [conversationId]);
  }

  settleRequest(args) {
    requireRequestId(args.requestId);
    return this.#transaction(() => {
      if (args.kind === "chat") {
        const chat = this.#one(`SELECT c.id FROM conversations c
          JOIN chat_view_kinds v ON v.id = c.view_kind_id
          LEFT JOIN rule_baselines b ON b.id = c.baseline_id
          LEFT JOIN issue_references i ON i.id = c.issue_reference_id
          WHERE c.id = ? AND v.name = ? AND COALESCE(b.candidate_key, i.issue_key) = ?`,
        args.conversationId, args.viewKind, args.targetKey);
        const pending = chat && this.#one(`SELECT m.id FROM messages m
          JOIN message_statuses s ON s.id = m.status_id
          WHERE m.conversation_id = ? AND m.request_id = ? AND s.name = 'pending'`, chat.id, args.requestId);
        if (pending) this.#failChatRequest(chat.id, args.requestId, "interrupted", "interrupted");
        return { settled: true, owned: Boolean(pending) };
      }
      requireValue(args.kind === "check", "The request kind is invalid");
      const decision = this.#one(`SELECT d.id FROM decisions d JOIN rule_baselines b ON b.id = d.baseline_id
        WHERE b.candidate_key = ?`, args.candidateKey);
      const attempt = decision && this.#attempt(decision.id);
      const pending = attempt?.request_id === args.requestId && attempt.status === "checking";
      if (pending) this.#failRelationshipCheck(args.candidateKey, args.requestId, "interrupted", "interrupted");
      return { settled: true, owned: Boolean(pending) };
    });
  }

  clearConversation(viewKind, targetKey, expectedRevision, conversationId, input) {
    return this.#transaction(() => {
      const target = this.#conversationTarget(viewKind, targetKey);
      const current = this.#one(`SELECT id, composer, composer_revision FROM conversations
        WHERE view_kind_id = ? AND baseline_id IS ? AND issue_reference_id IS ?`,
      target.viewKindId, target.baselineId, target.issueId);
      requireValue(current && current.id === conversationId && current.composer_revision === expectedRevision,
        "The conversation changed", "conflict");
      requireValue(!this.#one(`SELECT id FROM messages WHERE conversation_id = ? AND status_id = ? LIMIT 1`,
        current.id, this.#lookup("message_statuses", "pending").id), "An active chat cannot be cleared", "conflict");
      const composer = input === undefined ? current.composer : input;
      requireText(composer, "Chat composer", 20000, true);
      this.#run("DELETE FROM conversations WHERE id = ?", current.id);
      this.#createConversation(viewKind, targetKey, composer, 0);
      this.#audit("New Chat", "Succeeded", "Current conversation cleared; unsent input and unrelated conversations preserved.", [targetKey]);
      return this.getConversation(viewKind, targetKey);
    });
  }

  recoverInterruptedRequests() {
    this.#transaction(() => {
      const checkingId = this.#lookup("check_statuses", "checking").id;
      const interruptedCheckId = this.#lookup("check_statuses", "interrupted").id;
      const pendingMessageId = this.#lookup("message_statuses", "pending").id;
      const interruptedMessageId = this.#lookup("message_statuses", "interrupted").id;
      const failureCodeId = this.#failureCodeId("interrupted");
      const checks = this.#rows(`SELECT b.candidate_key FROM check_attempts a
        JOIN decisions d ON d.id = a.decision_id JOIN rule_baselines b ON b.id = d.baseline_id
        WHERE a.status_id = ?`, checkingId);
      this.#run("UPDATE check_attempts SET status_id = ?, failure_code_id = ?, updated_at = ? WHERE status_id = ?",
        interruptedCheckId, failureCodeId, new Date().toISOString(), checkingId);
      this.#run("DELETE FROM pending_comparisons WHERE check_attempt_id IN (SELECT id FROM check_attempts WHERE status_id = ?)", interruptedCheckId);
      const chats = this.#rows("SELECT conversation_id, submitted_input FROM messages WHERE status_id = ?", pendingMessageId);
      for (const chat of chats) this.#run("UPDATE conversations SET composer = ?, composer_revision = composer_revision + 1 WHERE id = ? AND composer = ''",
        chat.submitted_input, chat.conversation_id);
      this.#run("UPDATE messages SET status_id = ?, error_code_id = ? WHERE status_id = ?",
        interruptedMessageId, failureCodeId, pendingMessageId);
      if (checks.length || chats.length) this.#audit("Restart Recovery", "Interrupted",
        "Interrupted requests recorded; previous evidence and saved work preserved. No requests replayed.",
        [...checks.map(row => row.candidate_key), ...chats.map(row => row.conversation_id)]);
    });
  }
}
