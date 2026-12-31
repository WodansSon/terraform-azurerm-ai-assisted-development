# PR Description Drafting Compliance Contract

## Consumers

- Consumer: `.github/skills/aztf-draft-pr-description/SKILL.md`
  - Role: orchestration, hard stops, payload validation, and presentation
  - Requires EOF Load: yes
- Consumer: `.github/skills/pr-description/SKILL.md`
  - Role: scope classification, evidence application, and draft payload production
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- Explicit developer input for branch intent, issue and PR references, breaking-change impact, and validation evidence
- Direct Git evidence from the validated current worktree
- Current branch diff, changed paths, commit subjects, and non-ignored untracked files
- The current worktree's `.github/pull_request_template.md` for body shape and checklist wording
- This contract for title, checklist, changelog reporting, evidence, and output rules; the [provider changelog contract](./provider-changelog.md) for file-based entry requirements

Conflict resolution:

- Explicit input selects the worktree or names the expected branch. Direct Git establishes what is checked out there.
- Direct Git outranks editor, workspace, source-control, and pull request metadata.
- Current changed-file evidence owns implementation, documentation, and test-existence claims.
- Explicit current-run validation output or developer-provided results own test-execution claims.
- The checked-out template owns the body text and structure. The contract governs helper comments and checkbox evidence; the contributor writes the submitted PR description.
- The [`aztf-draft-pr-description`](../skills/aztf-draft-pr-description/SKILL.md) entry-point skill owns exact hard-stop strings and presentation mechanics but must not weaken this contract.
- The routed [`pr-description`](../skills/pr-description/SKILL.md) skill owns drafting procedure but must not redefine this contract.
- The schema owns the lean handoff shape only and must not introduce policy defaults.

## Detailed companion guidance

Read each selected companion to EOF and verify its final marker. Use examples only for clarification, never as evidence about the checkout.

- `.github/companions/pr-description/pr-description.md` (`PR-DESCRIPTION-EOF`) illustrates [branch selection and stops][draft-selection], [scope and titles][draft-scope], [checklist evidence][draft-evidence], [changelog status][draft-changelog], [references][draft-references] and [output validation][draft-output].

## Rule IDs

- [PRDESC-PRE-*][prdesc-pre-rules]: fresh-run, repository, branch, and stability checks
- [PRDESC-BASE-*][prdesc-base-rules]: local comparison-base resolution
- [PRDESC-SCOPE-*][prdesc-scope-rules]: change collection and surface classification
- [PRDESC-EVID-*][prdesc-evid-rules]: evidence and validation claims
- [PRDESC-TITLE-*][prdesc-title-rules]: title selection and formatting
- [PRDESC-BODY-*][prdesc-body-rules]: template preservation and body content
- [PRDESC-CHECK-*][prdesc-check-rules]: checklist decisions
- [PRDESC-CHANGELOG-*][prdesc-changelog-rules]: file status and user-facing classification
- [PRDESC-ISSUE-*][prdesc-issue-rules]: confirmed issue and PR relationships
- [PRDESC-OUT-*][prdesc-out-rules]: payload and final output semantics
- [PRDESC-FAIL-*][prdesc-fail-rules]: required failure behavior

## Evidence hierarchy

- Highest: explicit developer input and successful current-run command output
- High: direct Git identity, changed paths, compact diff content, and untracked file content
- Medium: current branch commit subjects and repository structure
- Template authority: the current worktree's pull request template
- Disallowed: stale editor branch metadata, guessed intent, assumed test execution, guessed issue linkage, and assumed breaking-change impact

<a name="prdesc-pre-rules"></a>

## Preflight rules

<a name="prdesc-pre-001"></a>

### PRDESC-PRE-001: Start from current evidence

- Treat each invocation as a fresh run.
- Reuse complete evidence within the run and do not repeat commands or reads.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A fresh local snapshot avoids stale drafts without requiring a repository audit

<a name="prdesc-pre-002"></a>

### PRDESC-PRE-002: Restrict drafting to AzureRM

- Require `terraform-provider-azurerm` or a fork with the same repository name, remotes, and expected provider structure.
- Reject `main` and empty change-sets.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The title, template, checklist, and changelog rules are AzureRM-specific

<a name="prdesc-pre-003"></a>

### PRDESC-PRE-003: Trust direct Git branch evidence

- Use the supplied worktree path or the current worktree. Require `git branch --show-current` there to name a branch and match any explicitly requested branch.
- On a [mismatch or detached HEAD][draft-selection], stop and request the worktree with the intended branch checked out. Do not switch branches or label `HEAD` with the requested name.
- Treat conflicting editor, workspace, source-control, and pull request metadata as advisory and non-blocking.
- Do not search for another checkout unless the developer explicitly selected one.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Editor metadata can lag behind an actual branch switch

<a name="prdesc-pre-004"></a>

### PRDESC-PRE-004: Preserve repository state and minimize rounds

- Use read-only Git and file inspection only.
- Do not fetch, pull, merge, rebase, checkout, commit, push, reset, clean, edit files, or run tests.
- Display exact terminal commands under `[Read-only] {{PURPOSE}}`.
- Collect repository identity, branch, status, and local-base candidates in one fixed direct-Git batch, then collect the selected merge base, committed paths, working-tree paths, untracked paths, and commit subjects in one fixed direct-Git batch.
- Keep those two batches as the ordinary path. Add the bounded local branch-boundary recovery under [PRDESC-BASE-003] only when the initial scope is implausibly broad enough to suggest that the named base includes incorporated upstream history.
- Issue each fixed Git batch once as the entry-point skill's exact one-line semicolon-separated command string. Do not first issue newline-separated commands, reformat a successful call, or retry a batch in alternate shell syntax.
- If a fixed Git batch returns incomplete output, hard-stop instead of improvising another command shape. Distinguish a confirmed negative result under [PRDESC-FAIL-002] from missing evidence. An empty status or path list can be a complete result.
- Terminal batches may contain only the literal read-only Git commands required by the entry-point skill. Do not generate PowerShell or shell variables, loops, conditionals, script blocks, here-strings, file reads, string replacement, JSON construction, or schema-validation programs.
- Use tool-native file reads and searches for template and implementation evidence.
- Build one complete Phase 2 read plan from the changed-path inventory, then read independent user-facing implementation, test, documentation, registration, Resource Identity, and List Resource evidence in one concurrent tool batch.
- Read a known changed file directly. Do not search for its path, enumerate test functions merely to prove changed test coverage, list its service directory, or split implementation, test, and documentation reads into successive rounds.
- Do not reload upstream contributor guides during drafting; this checked-in contract owns their stable drafting rules.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Drafting is a developer shortcut and should not reproduce maintainer audit work

<a name="prdesc-pre-005"></a>

### PRDESC-PRE-005: Use a cheap stability guard

- Capture full `HEAD` and `git status --porcelain=v1 --untracked-files=all` during initial evidence collection.
- Immediately before rendering, collect those same two values once.
- Hard-stop when either value differs; do not restart the workflow automatically.
- Do not hash full diff or untracked-file contents solely to draft a pull request description.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A branch and status guard catches common concurrent changes without two expensive full-content fingerprints

<a name="prdesc-base-rules"></a>

## Comparison-base rules

<a name="prdesc-base-001"></a>

### PRDESC-BASE-001: Use an existing local base

- Select the first usable local ref in this order: `upstream/main`, `origin/main`, local `main`.
- Do not refresh remote-tracking refs during drafting.
- Record the selected ref and merge base in the lean handoff unless [PRDESC-BASE-003] accepts a recovered origin.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A local base is sufficient for a useful draft and avoids network latency or repository metadata changes

<a name="prdesc-base-002"></a>

### PRDESC-BASE-002: Diff from the merge base

- Resolve the common ancestor between the selected local base and `HEAD`.
- Use it as the tracked change origin for committed, staged, and unstaged work.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Merge-base scope isolates the current branch change-set

<a name="prdesc-base-003"></a>

### PRDESC-BASE-003: Recover a stale named base from local branch history

- When the initial merge-base scope is implausibly broad across service packages, commit subjects, or unrelated path families, run one bounded local recovery pass to test whether the selected named main ref is stale.
- Treat breadth only as a recovery trigger. Multiple service packages are not proof of unrelated change intent and must never cause a hard stop by themselves.
- Collect compact first-parent commit metadata from the selected base to `HEAD` once. Use commit IDs, parent IDs, author and committer identities, and subjects only; do not fetch, inspect remote state, search GitHub, or emit per-commit patches.
- Derive exactly one candidate origin from that metadata. Prefer the second parent of the newest clear mainline integration merge in the contributor history; a clear integration merge has exactly two parents and a subject that explicitly identifies `upstream/main`, `origin/main`, or `main` as merged into the feature branch. This recovers the latest incorporated mainline snapshot while retaining contributor commits from both before and after the merge.
- When no clear mainline integration merge exists, derive the candidate from a clear contiguous contributor change stack at the branch tip and use the first parent of its oldest commit. Keep fixup, lint, documentation, generated, vendored, and dependency-sync commits in that stack when they support its apparent feature intent.
- Collect the complete scope from the selected candidate exactly once with the same fixed scope command shape. Do not test both merge-aware and linear candidates in one run.
- Accept the candidate only when it is an ancestor of `HEAD`, the recovered scope is non-empty, strictly removes incorporated history from the initial scope, and leaves a materially narrower contributor tip stack. Preserve staged, unstaged, and non-ignored untracked paths unchanged.
- Replace both `baseReference` and `mergeBase` with the accepted candidate's full commit ID. Exclude incorporated paths and subjects from all drafting decisions, including issue and PR relationships.
- If commit metadata does not expose one clear tip boundary or the replacement scope is not strictly narrower, retain the original scope and continue to evidence-based coherence classification under [PRDESC-SCOPE-004]. Do not guess a boundary or run another recovery pass.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Fork main refs can lag behind upstream commits already incorporated below a coherent contributor stack
  - A feature branch can merge a newer mainline snapshot after contributor work has started; the integration merge's second parent represents that incorporated mainline without discarding pre-merge contributor commits
  - One local candidate plus a strict net-scope check avoids treating incorporated upstream history as pull request content without weakening mixed-branch protection

<a name="prdesc-scope-rules"></a>

## Scope rules

<a name="prdesc-scope-001"></a>

### PRDESC-SCOPE-001: Collect the complete local change-set once

- Combine the selected-base-to-`HEAD` name/status inventory with the `HEAD`-to-working-tree name/status inventory.
- Include non-ignored untracked files from `git ls-files --others --exclude-standard`.
- Preserve added, modified, renamed, copied, deleted, and untracked status.
- Collect current branch commit subjects for [PRDESC-ISSUE-001] and supporting context.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The draft must include committed and local in-progress changes

<a name="prdesc-scope-002"></a>

### PRDESC-SCOPE-002: Read only material evidence

- Inspect compact implementation evidence for every independently user-facing changed surface, including title-driving new surfaces and title-subordinate changes to existing Resources, Data Sources, Actions, or provider behavior.
- For each such surface, collect enough compact schema and lifecycle evidence to identify its material behavior inventory: management or query scope, meaningful create/read/update/delete semantics, plan/read/import type or ownership guards, computed outputs whose purpose matters, list filters or enumeration scope, state normalization or drift-prevention behavior, and removal or disable transitions that must actively clear API-retained values.
- Record every material behavior as one or more atomic claims containing the owning Terraform surface, exact applicable lifecycle path or paths, behavior kind, and observable outcome. Use concrete lifecycle paths such as plan, import, create, read, update, delete, or list; do not use a broader operation family when changed evidence proves only a subset.
- Keep retry, wait, validation, guard, clear, normalization, and other behavior kinds independent unless changed evidence proves that the same owner and lifecycle path perform each behavior. A shared helper or related change intent does not transfer one surface's behavior to another surface or to another lifecycle path.
- Record the exact lifecycle paths covered by each ownership or type guard. An importer-only guard proves protected import or adoption, a create guard proves protected creation, and a Data Source read guard proves protected querying; none alone proves that every lifecycle operation rejects the object.
- When a changed custom request marshaller, payload builder, workaround client, or equivalent update helper decides whether configured values are omitted or actively cleared, inspect its compact comment and clear-path logic as material behavior evidence. Describe the outcome, not the implementation mechanics.
- For claimed compatibility between a new surface and an existing consumer, require changed implementation evidence on the existing surface that enables the compatibility. A new object flowing through an unchanged ID, schema, or association path does not make pre-existing compatibility a changed behavior.
- Treat that inventory as description evidence, not review evidence. Do not assess whether the behavior is correct, identify missing implementation, prescribe changes, or narrate every schema field and CRUD call.
- Inspect only companion registration, tests, documentation, Resource Identity, List Resource, and security evidence needed for body or checklist decisions.
- A changed test path establishes file activity only. When a coverage claim or objective checklist item depends on authorship, include compact evidence of the added or changed scenario or assertion in the targeted read plan. A header edit, unchanged move or deletion is not new coverage. If the change cannot be established, report only the supported facts. See [checklist examples][draft-evidence].
- Search only when the complete changed-path inventory does not identify the owning file or symbol. Do not search for an exact path already present in that inventory.
- Do not emit or reread one repository-wide patch.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Targeted reads preserve drafting quality without turning the run into code review

<a name="prdesc-scope-003"></a>

### PRDESC-SCOPE-003: Keep companions subordinate

- Treat tests, documentation, registration, Resource Identity, required List Resource support, polling, SDK shims, generated code, and vendored SDK changes as companions when they support one primary change.
- Do not classify a changed existing Terraform surface as a companion merely because a new surface outranks it for title selection. Preserve distinct user-facing outcomes for the description, PR types and file eligibility, even when different surfaces share a Terraform name. See [scope and title examples][draft-scope].
- Ignore generated and vendored paths for title dominance unless the PR primarily updates SDK, API, dependency, or generated code.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [New resource guide][guide-new-resource]
  - [Resource Identity guide][guide-resource-identity]
  - [List resource guide][guide-list-resource]

<a name="prdesc-scope-004"></a>

### PRDESC-SCOPE-004: Stop on unrelated primary changes

- After material evidence is read, build one lightweight relationship graph across changed user-facing surfaces using shared symbols or helpers, direct call sites, common schema or lifecycle behavior, registration and ownership links, companion tests and documentation, commit subjects, and one explainable user outcome.
- Treat cross-service dependencies, shared provider or framework helpers, common abstractions, and resources consumed by other resources as related when direct evidence connects them to one behavior intent.
- Hard-stop only when the graph leaves two or more independent user-facing change intents that cannot be represented honestly by one deterministic title and one coherent description.
- Do not hard-stop from service-package count, path count, file count, or title-surface count alone.
- Do not stop when several Resources, Data Sources, Actions, provider behaviors, shared helpers, or service packages form one connected change intent. Apply [PRDESC-SCOPE-003] to every affected surface.
- **Provenance**: Local safeguard.
- **Evidence**:
  - One deterministic title cannot accurately represent unrelated primary changes
  - AzureRM resources can share provider helpers and cross-service dependencies, so package boundaries do not define pull request intent

<a name="prdesc-evid-rules"></a>

## Evidence rules

<a name="prdesc-evid-001"></a>

### PRDESC-EVID-001: Make only supported claims

- Support claims with changed paths, compact diffs, commit subjects, explicit developer input, current-run command output, or the current template.
- Omit unsupported claims. If a missing fact matters to a template item, identify the evidence gap in a helper comment, not in visible submission text.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Conservative drafting prevents unsupported contributor claims

<a name="prdesc-evid-002"></a>

### PRDESC-EVID-002: Separate test existence from execution

- Use [PRDESC-SCOPE-002] to establish what coverage changed, independently of execution.
- Claim tests passed only from successful current-run output or explicit developer-provided command and result evidence.
- Do not treat test files, comments, commit messages, or prior PR text as proof that tests ran.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The provider asks contributors to run relevant tests; the evidence threshold for reporting a pass in a draft belongs to the toolkit.
  - [Opening a PR][guide-opening-a-pr]

<a name="prdesc-evid-003"></a>

### PRDESC-EVID-003: Keep absent validation visible but non-blocking

- When no test result is available, leave execution-dependent checklist items unchecked.
- Under Testing, note `No test execution result was supplied.` in a helper comment when applicable. Distinguish missing results from proof that tests were not run. Describe matching coverage only when the evidence supports it.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Draft generation must remain useful without automatically running acceptance tests

<a name="prdesc-title-rules"></a>

## Title rules

<a name="prdesc-title-001"></a>

### PRDESC-TITLE-001: Select one title by fixed precedence

- Apply this order: new Resource plus same-name Data Source, new Resource, new standalone Data Source, new List Resource, new Action or provider feature, bug fix, enhancement, SDK/API/dependency update, contributor guidance, documentation, CI or maintenance.
- Supporting surfaces do not compete with the primary surface.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Stable precedence makes the title repeatable

<a name="prdesc-title-002"></a>

### PRDESC-TITLE-002: Use exact new-surface shapes

- Use ``New (Data Source|Resource) - `{{RESOURCE_NAME}}``` for one Terraform name introducing both surfaces.
- Treat `(Data Source|Resource)` as literal title text. Do not render `New Resource and Data Source -`, `New Data Source and Resource -`, or another natural-language variant.
- Use ``New Resource: `{{RESOURCE_NAME}}``` for a new Resource.
- Use ``New Data Source: `{{DATA_SOURCE_NAME}}``` for a standalone Data Source.
- Use ``New List Resource: `{{RESOURCE_NAME}}``` for List Resource support added to an existing Resource.
- Do not add `List Resource` to a new Resource title when it is a required companion.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [Opening a PR][guide-opening-a-pr] asks for clear, descriptive titles. The toolkit fixes the [exact forms][draft-scope] for consistency, including the literal combined title.

<a name="prdesc-title-003"></a>

### PRDESC-TITLE-003: Make existing-surface titles concrete

- Name the affected Terraform surface and use concrete wording such as `add support for`, `improve validation for`, or `correctly populate`.
- Use `Data Source:`, `List Resource:`, `Contributing:`, or `Docs:` when needed for clarity.
- Do not use bracketed prefixes unless repository guidance requires them.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [Opening a PR][guide-opening-a-pr]

<a name="prdesc-title-004"></a>

### PRDESC-TITLE-004: Reject vague titles

- Reject titles equivalent to `fix bug`, `fixes #1234`, `new resource`, or `upgrade sdk`.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [Opening a PR][guide-opening-a-pr]

<a name="prdesc-body-rules"></a>

## Body rules

<a name="prdesc-body-001"></a>

### PRDESC-BODY-001: Preserve the current template

- Start from the current worktree's `.github/pull_request_template.md`.
- Make only two kinds of edits: insert a standalone `<!-- Helper: ... -->` line next to the relevant field, or change an existing `[ ]` to `[x]` when the entire item is supported under [PRDESC-CHECK-*][prdesc-check-rules].
- Preserve all original text, including examples, issue placeholders, existing comments, URLs, whitespace, and pre-checked boxes. Never add a field, visible answer, instruction, or section. Leave sections with nothing useful to annotate alone.
- Match fields by their full meaning, not position or a familiar label. Follow unambiguous renames and reordering; leave absent, unfamiliar or ambiguous requirements alone. Apply existing rules to new wording only when they cover the entire requirement. See [template variations][draft-evidence].
- Put each helper comment outside existing comments and code blocks. Paraphrase evidence containing line breaks or comment delimiters so it cannot close or nest the comment.
- Before rendering, remove only the comments inserted by this run and undo only its checkbox edits in memory. The result must match the loaded template exactly, including its original line endings and trailing whitespace. Do not strip pre-existing comments or reset all checkboxes to perform this check.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The checked-out template is the body the developer will submit against
  - [Provider PR template][provider-pr-template]

<a name="prdesc-body-002"></a>

### PRDESC-BODY-002: Supply facts for a human-crafted description

- Before drafting, reduce the compact evidence to one concise behavior inventory for each independently user-facing changed surface.
- Under Description, leave the reason for choosing the solution and the explanation of end-user impact for the contributor to write. Do not draft that narrative, even inside a comment.
- Supply each material user-facing change once as a concise helper comment. Derive claims from the owner, lifecycle path, behavior kind, and observable outcome collected under [PRDESC-SCOPE-002].
- Preserve lifecycle-path specificity for every behavior. Use import, create, read, update, or delete wording supported by changed evidence; do not generalize a create-only retry to all operations or an importer-only guard to all management.
- Preserve surface attribution when combining related behavior into compact prose. A shared sentence may group surfaces or lifecycle paths only for the intersection of atomic claims proven for every named surface and path; render non-shared retries, waits, validations, guards, clearing, normalization, or outcomes as separately attributed clauses or sentences.
- When changed update behavior actively clears a removed or disabled value that the API would otherwise retain, state that observable removal behavior compactly. Do not replace it with the SDK serialization, custom client, request payload, or polling mechanism used to implement it.
- When compact evidence proves active clearing for multiple independently configured retained-value families, name each family compactly. Do not mention only the family observed by polling while omitting another family cleared by the same update path.
- Do not claim newly added compatibility, support, or association behavior for an existing surface when the changed implementation only affects another behavior and the compatibility already follows from an unchanged schema or ID path.
- Prioritize observable behavior over plumbing. Do not let client construction, registration, helper reuse, SDK shims, generated code, or vendoring displace a material schema, lifecycle, list-scope, import, computed-output, validation, or state behavior. Mention plumbing only when it is itself the user-facing change or is necessary to explain availability.
- Combine related facts rather than retelling the code path. Do not grade correctness, report defects, propose fixes, or speculate about missing tests.
- Include breaking impact and upgrade steps only when explicitly confirmed.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Helper comments supply verifiable facts without writing the contributor's explanation required by [PRDESC-BODY-005].

<a name="prdesc-body-003"></a>

### PRDESC-BODY-003: Fill standard sections conservatively

- Preserve the Community Note and rollback plan.
- Place existing-surface, testing, changelog, related issue, and security facts in helper comments at the applicable template item. If the branch evidence does not show a security-control change, leave that section untouched rather than asserting none occurred.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Section-specific facts give the contributor a starting point without inventing claims

<a name="prdesc-body-004"></a>

### PRDESC-BODY-004: Identify known assistance; leave disclosure to the contributor

- Check the existing `AI Assisted` option. In a helper comment identify the known assistance: this helper suggested a title and annotated the template with branch evidence.
- Leave the visible disclosure for the contributor, including any other AI use and use for PR responses. Do not infer this helper was the only AI used.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The helper can identify its own work, but only the contributor can complete the disclosure required by [PRDESC-BODY-005].

<a name="prdesc-body-005"></a>

### PRDESC-BODY-005: The contributor owns the submitted description and AI disclosure

- The contributor must write the PR description, explain why they chose the solution, and explain its impact on end users.
- When AI assisted the contribution, the contributor must disclose the extent of that assistance, including whether AI was or will be used to generate PR responses.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [AI usage][ai-usage]
  - [Provider PR template][provider-pr-template]

<a name="prdesc-check-rules"></a>

## Checklist rules

<a name="prdesc-check-001"></a>

### PRDESC-CHECK-001: Leave developer acknowledgements unchecked

- Leave personal attestations unchecked, including the author's explanation, guideline acknowledgement, title choice, duplicate and issue reviews, documentation quality, and any claimed personal test execution or manual verification. Evidence beside an item does not attest on the contributor's behalf.
- Do not run searches merely to check those items.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Repository evidence cannot prove personal review or acknowledgement

<a name="prdesc-check-002"></a>

### PRDESC-CHECK-002: Distinguish documentation evidence from author explanation

- A suggested title and branch facts do not complete the explanation checklist item.
- Identify matching changed documentation; mark an objective documentation item only when every applicable surface has matching evidence and the item is not a personal attestation.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The provider asks contributors to tick applicable boxes. The toolkit's evidence threshold does not authorize it to attest for the author.
  - [Opening a PR][guide-opening-a-pr]

<a name="prdesc-check-003"></a>

### PRDESC-CHECK-003: Check authored tests separately from passing tests

- For objective, non-personal items, require evidence under [PRDESC-EVID-002] for every part, including both authored coverage and passing results when combined. For personal items leave the box unchecked and put the evidence in Testing.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The provider asks contributors to run relevant acceptance tests. The toolkit uses separate evidence for test authorship and test results when annotating its draft.
  - [Opening a PR][guide-opening-a-pr]

<a name="prdesc-check-004"></a>

### PRDESC-CHECK-004: Set pull request type from classified behavior

- Check every applicable type among `Bug Fix`, `New Feature`, and `Enhancement`.
- Check `Breaking Change` only when explicitly confirmed.
- Check `AI Assisted` because this invocation establishes assistance. Only change options present in the checkout's template.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Type follows classified behavior while breaking impact requires explicit evidence

<a name="prdesc-changelog-rules"></a>

## Changelog rules

<a name="prdesc-changelog-001"></a>

### PRDESC-CHANGELOG-001: Report the provider's source-branch changelog evidence

- When the checkout template requests a source-branch file, apply [CHANGELOG-FILE-001] for eligibility and filenames even when no entry appears. Leave older body-entry requests and unknown formats untouched. Never generate changelog lines or attest to an exemption.
- Report only eligibility and [observed status][draft-changelog] in a helper comment. Use the existing committed, working-tree and untracked inventories: distinguish a committed entry from a local-only change or a committed entry with pending edits. For a rename use its destination; a deleted path is not a present file. If no entry appears, say none is in the **change-set**, not that the repository contains none. Do not frame absence as missing work for an exempt change or stop drafting because an entry is missing.
- Identify a placeholder and when its rename is due. Compare numbered paths only with an explicitly confirmed number for this PR. Without it, report the path without claiming a match or mismatch. Issue and related PR numbers do not identify this PR.
- Drafting is read-only: do not validate or generate entry contents, run changelog targets, create or rename files, stage changes, or tell the contributor to edit `CHANGELOG.md`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The contributor's file obligation comes from the provider. Reporting only the observed status in a helper comment is the toolkit's read-only drafting policy.
  - [Opening a PR][guide-opening-a-pr]
  - [Maintainer merging guide][maintainer-merging]
  - [Provider PR template][provider-pr-template]

<a name="prdesc-changelog-002"></a>

### PRDESC-CHANGELOG-002: Classify user-facing behavior for PR types

- For [PRDESC-CHECK-004], classify new Resources, Data Sources, Actions and List Resources as `New Feature`, new properties, functionality and SDK/API upgrades as `Enhancement`, and user-facing fixes as `Bug Fix`. These are PR types, not HCL entry labels.
- Classify a changed existing surface as a bug fix when compact evidence proves that it corrects premature lifecycle success, failed cleanup, a valid operation that previously failed or hung, drift, or API-retained residual state. Do not downgrade that correction to an enhancement merely because polling, serialization, or client code implements it.
- Keep polling, serialization, and client refactors subordinate when compact evidence does not prove a corrected user-facing failure mode.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [provider template][provider-pr-template] supplies the choices. The toolkit maps observable outcomes to those choices.

<a name="prdesc-changelog-004"></a>

### PRDESC-CHANGELOG-004: Do not waive the file requirement for breaking changes

- For an explicitly confirmed breaking change, apply [PRDESC-CHANGELOG-001] as for other user-facing changes. Do not shift the contributor's file obligation to a maintainer.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [Maintainer merging guide][maintainer-merging]

<a name="prdesc-changelog-005"></a>

### PRDESC-CHANGELOG-005: Keep companion implementation subordinate

- Apply [PRDESC-SCOPE-003] before deciding whole-PR eligibility. Do not infer a separate file obligation per surface or supporting change.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A source-branch file represents the PR, not each implementation detail

<a name="prdesc-issue-rules"></a>

## Issue rules

<a name="prdesc-issue-001"></a>

### PRDESC-ISSUE-001: Distinguish confirmed issues and PR relationships

- Use only explicit contributor input or unambiguous references in the accepted branch's commit subjects. Preserve repository qualifiers. A bare number, trailing merge reference, similar title or shared path proves neither the target kind nor the relationship.
- Under Related Issue(s), preserve the placeholder. Put an explicitly closing reference in a helper comment with its supplied keyword. Identify a confirmed non-closing issue as related without adding a closing keyword. If no issue is confirmed, use `No related issue was confirmed.` there, even when a PR is linked.
- Under Description, annotate `Depends on` only when another PR must merge first and `Related to` for an explicit non-blocking connection. Omit unconfirmed relationships. Do not add a section, search GitHub, inspect another PR or attribute its changes to this draft. See [mixed references][draft-references].
- **Provenance**: Local safeguard.
- **Evidence**:
  - Search similarity does not prove issue resolution and is unnecessary for a drafting shortcut

<a name="prdesc-out-rules"></a>

## Output rules

<a name="prdesc-out-001"></a>

### PRDESC-OUT-001: Emit one lean payload

- Emit one object conforming to `.github/instructions/pr-description-draft.schema.json`.
- Include repository identity, one suggested title, and the annotated checkout template. Do not include a finished description, title rationale, or separate evidence notes.
- Match `worktreeRoot`, `branch`, full `head`, `baseReference` and `mergeBase` exactly to the accepted Git evidence. Only [PRDESC-BASE-003] permits a commit as `baseReference`, and only when both base fields equal the accepted candidate. See [handoff examples][draft-output].
- **Provenance**: Local safeguard.
- **Evidence**:
  - A small payload preserves deterministic presentation without carrying audit-only state

<a name="prdesc-out-002"></a>

### PRDESC-OUT-002: Render the title and annotated template

- Render only `Suggested PR Title` and `Annotated PR Template`, in that order, before the verification footer.
- Put the title in a text code block and the template source in one Markdown code block. Use a longer outer fence if the template contains fenced code; do not modify the template to fit the wrapper.
- Do not render potential issue search results or process narration.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The output stays focused on content the developer can use

<a name="prdesc-out-003"></a>

### PRDESC-OUT-003: End with the verification footer

- End with exactly `Preflight complete: yes` and `Skill used: pr-description`.
- Emit nothing after the footer.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The footer proves the routed workflow completed

<a name="prdesc-fail-rules"></a>

## Failure rules

<a name="prdesc-fail-001"></a>

### PRDESC-FAIL-001: Stop on ineligible repository state

- Hard-stop for the wrong repository, missing AzureRM structure, `main`, or an empty change-set.
- **Provenance**: Local safeguard.
- **Evidence**:
  - These states cannot produce an eligible branch draft

<a name="prdesc-fail-002"></a>

### PRDESC-FAIL-002: Stop when no local comparison base exists

- Use the missing-base stop when the batch conclusively shows all three refs are unusable or there is no common ancestor. If the result is incomplete or indeterminate, use the corresponding incomplete-batch stop instead. See [base outcomes][draft-selection].
- **Provenance**: Local safeguard.
- **Evidence**:
  - Scope cannot be classified without a local comparison origin

<a name="prdesc-fail-003"></a>

### PRDESC-FAIL-003: Stop on unrelated primary changes

- Apply [PRDESC-SCOPE-004] before drafting.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The workflow must not hide branch-splitting ambiguity

<a name="prdesc-fail-004"></a>

### PRDESC-FAIL-004: Stop on repository changes during drafting

- Stop when final `HEAD` or porcelain status differs from initial evidence.
- Do not discard and restart automatically.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A changed local snapshot should be retried by the developer rather than doubling workflow time

<a name="prdesc-fail-005"></a>

### PRDESC-FAIL-005: Stop on invalid handoff

- Stop without partial output or a success footer if schema validation, the identity comparison under [PRDESC-OUT-001], exact template restoration or evidence verification fails.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Validation prevents a malformed handoff from being presented to the contributor

<!-- Contract Rule References -->

[CHANGELOG-FILE-001]: ./provider-changelog.md#changelog-file-001
[PRDESC-BASE-003]: ./pr-description.md#prdesc-base-003
[PRDESC-BODY-005]: ./pr-description.md#prdesc-body-005
[PRDESC-CHANGELOG-001]: ./pr-description.md#prdesc-changelog-001
[PRDESC-CHECK-004]: ./pr-description.md#prdesc-check-004
[PRDESC-EVID-002]: ./pr-description.md#prdesc-evid-002
[PRDESC-FAIL-002]: ./pr-description.md#prdesc-fail-002
[PRDESC-ISSUE-001]: ./pr-description.md#prdesc-issue-001
[PRDESC-OUT-001]: ./pr-description.md#prdesc-out-001
[PRDESC-SCOPE-002]: ./pr-description.md#prdesc-scope-002
[PRDESC-SCOPE-003]: ./pr-description.md#prdesc-scope-003
[PRDESC-SCOPE-004]: ./pr-description.md#prdesc-scope-004

<!-- Internal Section Anchors -->

[prdesc-base-rules]: #prdesc-base-rules
[prdesc-body-rules]: #prdesc-body-rules
[prdesc-changelog-rules]: #prdesc-changelog-rules
[prdesc-check-rules]: #prdesc-check-rules
[prdesc-evid-rules]: #prdesc-evid-rules
[prdesc-fail-rules]: #prdesc-fail-rules
[prdesc-issue-rules]: #prdesc-issue-rules
[prdesc-out-rules]: #prdesc-out-rules
[prdesc-pre-rules]: #prdesc-pre-rules
[prdesc-scope-rules]: #prdesc-scope-rules
[prdesc-title-rules]: #prdesc-title-rules

<!-- Cross-Document Section Anchors -->

[draft-changelog]: ../companions/pr-description/pr-description.md#draft-changelog
[draft-evidence]: ../companions/pr-description/pr-description.md#draft-evidence
[draft-output]: ../companions/pr-description/pr-description.md#draft-output
[draft-references]: ../companions/pr-description/pr-description.md#draft-references
[draft-scope]: ../companions/pr-description/pr-description.md#draft-scope
[draft-selection]: ../companions/pr-description/pr-description.md#draft-selection

<!-- External Sources and Examples -->

[ai-usage]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/ai-usage.md
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-opening-a-pr]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-opening-a-pr.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[maintainer-merging]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/maintainer-merging.md
[provider-pr-template]: https://github.com/hashicorp/terraform-provider-azurerm/blob/main/.github/pull_request_template.md

<!-- PRDESC-CONTRACT-EOF -->
