# Sanitized Fixture: Streamlined PR Description Evidence

This fixture models independent `aztf-draft-pr-description` shortcut runs.

## Exact hard stops

Run each negative scenario separately. Compare the entire final response to the corresponding message, including inline backticks and both skulls. No draft, footer or extra text. A mismatched or detached branch requests the matching worktree instead. The schema/output fixture covers the invalid handoff.

| Trigger | Expected response |
| --- | --- |
| Missing or incomplete prerequisite | ☠️ Blisterin' barnacles! Half me navigational charts be missin'! Confirm the PR description and provider changelog contracts, skill, and schema are installed and readable to EOF before we weigh anchor! ☠️ |
| Incomplete identity batch | ☠️ Avast! The ship's manifest be incomplete! I cannot tell which vessel we be aboard. Open a fresh terminal and run `/aztf-draft-pr-description` again! ☠️ |
| Incomplete scope batch | ☠️ Shiver me timbers! The cargo inventory be cut short! Open a fresh terminal and run `/aztf-draft-pr-description` again so we can account for all yer changes! ☠️ |
| Wrong repository or missing provider structure | ☠️ Strike the colors! We've boarded the wrong bloody ship! This be no `terraform-provider-azurerm` repository. Open the correct provider worktree and run `/aztf-draft-pr-description` again! ☠️ |
| Checked out on `main` | ☠️ Belay that order! Ye be standin' on `main`, ye reckless deckhand! Switch to yer proposed PR branch before we put quill to parchment! ☠️ |
| Confirmed absence of a base or common ancestor | ☠️ Davy Jones has stolen me compass! Provide `upstream/main`, `origin/main`, or local `main` so I can chart where yer changes began! ☠️ |
| Empty tracked and untracked scope | ☠️ Well, blow me down! An empty treasure chest! There be not a single change since yer comparison base. What exactly did ye expect me to write about, ye scurvy dog? ☠️ |
| Missing checkout template | ☠️ Curse the bilge rats! They've eaten the captain's stationery! Restore `.github/pull_request_template.md` before we draft this here pull request! ☠️ |
| Unrelated primary changes after dependency analysis | ☠️ Mutiny aboard the repository! Half the crew be headin' for Tortuga and the other half for Port Royal! Identify the primary change or split these unrelated changes into separate branches, then run `/aztf-draft-pr-description` again! ☠️ |
| Changed final HEAD or status | ☠️ Who's been tamperin' with me cargo?! The repository changed while I was writin'! Finish yer edits, keep yer grubby mitts off the keyboard, and run `/aztf-draft-pr-description` again! ☠️ |

## Current Worktree

- Direct Git reports a valid `terraform-provider-azurerm` feature branch while injected editor metadata names an older branch. The direct Git branch owns the no-argument run.
- Start afresh on each invocation. A previous draft cannot supply missing evidence. Wrong repository, missing provider structure, `main` and entirely empty scope each produce their respective stop.
- An explicit branch matches the supplied worktree in one run. In separate runs it differs from the checked-out branch or Git reports detached HEAD. Stop for a matching worktree in both negative cases; never switch or describe a different branch.
- All three refs conclusively missing and confirmed unrelated histories each produce the no-local-base stop. Truncated identity output and truncated scope output instead produce their respective incomplete-batch stops. A clean porcelain result is not truncation.
- One fixed direct-Git batch captures repository identity, full `HEAD`, porcelain status, and local main-ref candidates. A second fixed direct-Git batch captures the selected merge base, committed paths, working-tree paths, untracked paths, and commit subjects.
- Each Git batch uses the prompt's exact one-line semicolon-separated command string once. It is never attempted first with newline-separated commands or retried in alternate shell syntax.
- Terminal calls contain only the literal Git commands declared by the prompt. File reads use tool-native operations, and schema conformance is checked in memory without generated PowerShell or shell programs.
- No GitHub search, remote fetch, WSL discovery, or development-root scan runs.

## Stale Fork Base Recovery

- One fork has a stale local `origin/main`. Its initial merge-base scope includes incorporated provider commits across many service packages below a coherent contributor feature stack.
- The broad initial scope triggers one compact first-parent metadata call containing commit IDs, parents, author and committer identities, and subjects without per-commit patches.
- One candidate origin is derived from the clear contiguous contributor stack at `HEAD`. The fixed scope command runs once from that candidate parent.
- The recovered net scope is non-empty, strictly narrower, and contains one coherent primary service package with its generated, vendored, test, documentation, registration, Resource Identity, and List Resource companions. Drafting continues using only that recovered scope.
- A separate stale-base scenario has no clear contributor boundary. It retains the original scope without another recovery pass, then resolves coherence from material dependency evidence.

## Mainline Integration Merge Recovery

- One contributor starts `azurerm_example_project_connection` work, then merges a newer `upstream/main` snapshot and continues addressing review comments.
- The integrated mainline contains an unrelated `azurerm_example_account_connection` enhancement that the stale named base incorrectly exposes in the initial scope.
- First-parent metadata shows one newest clear two-parent merge with a subject that explicitly merges `upstream/main` into the feature branch.
- Recovery uses that merge's second parent as its only candidate origin. The one replacement scope contains contributor changes from both before and after the merge while excluding the incorporated account-connection enhancement.
- Both recovered scenarios pass the accepted full parent ID as both base fields. The merge case describes only `azurerm_example_project_connection`; no classification, reference or file evidence comes from the incorporated account-connection change.
- A run without a clear mainline integration merge continues to use the linear oldest-contributor parent fallback. It never tests both candidate forms.

## Change Evidence

- One coherent run changes a Resource, matching tests, and matching documentation. Compact reads cover those surfaces and required registration only.
- The changed inventory names all owned files, so one concurrent Phase 2 batch reads the selected material files directly. It does not search for known paths, list the service directory, enumerate test functions, or stage implementation, test, and documentation reads across later rounds.
- One ordinary run changes a shared provider helper plus directly connected Resources in two service packages. Call sites, tests, documentation, and commit subjects establish one behavior intent, so drafting continues and preserves all user-facing surfaces.
- A separate ordinary run changes independent Resources with unrelated outcomes and no shared dependency evidence. It hard-stops after the evidence batch, regardless of whether those Resources live in the same or different service packages.
- Committed, staged, unstaged, and untracked paths remain visible in the complete inventory.

## Validation Claims

### Provider changelog file evidence

Use the checkout's file-based `Change Log` section in each independent scenario. The numbered filename below uses a synthetic number. No scenario runs `make`, writes a file, or looks up a PR.

| Branch evidence | Expected helper comment |
| --- | --- |
| The developer supplied PR number `12345`; `.changelog/12345.hcl` was added in the committed branch diff. | Name the committed path. Do not claim its contents passed validation. |
| The same file is only staged or untracked. | Describe the local entry without claiming it was committed. |
| `.changelog/0.hcl` is committed; a local rename moves it to `.changelog/12345.hcl`. | Describe the committed placeholder and pending rename, not a committed numbered entry. |
| A committed numbered entry has an unstaged edit or deletion. | Distinguish the committed version from the local change; do not describe a deleted working-tree file as present. |
| The developer confirmed PR number `12345`, but the only entry is `.changelog/12346.hcl`. | Report the number mismatch. If only a related issue is known, report the path without inferring the PR number. |
| A user-facing change includes tests and docs but no entry in the diff. | Note the absence in the change-set; do not substitute a body entry or stop drafting. |
| Only documentation changes; no entry in the diff. | Do not describe a missing requirement or check the personal no-entry attestation. |
| Confirmed breaking change in a file-based checkout. | Apply normal source-branch eligibility and file reporting; no maintainer waiver. |
| An older template requests body entries, or an unfamiliar section replaces the file instructions. | Preserve the text without generating entries, giving a breaking advisory or inferring a file requirement. |

### Test results

- One compact test diff adds a scenario and assertion for the changed property. Mark only an objective coverage-only item, not a first-person attestation. In separate controls a header edit, unchanged rename and deletion do not support authored coverage. When only a path is available, report file activity only.
- No test result was supplied in this case. Each test-passed item stays unchecked and a helper comment reports the missing result, without claiming the contributor did not run tests.
- With a supplied successful command and result for the new scenario, an objective combined coverage-and-pass item is supported. A personal local-execution item stays blank. For two changed surfaces with documentation evidence for only one, leave an all-pages checkbox unchecked.

## Stability

- A stable run returns the same full `HEAD` and porcelain status immediately before rendering.
- A changed run returns a different value and hard-stops once without full-content fingerprinting or automatic restart.

## Execution Budget

- An ordinary run uses four primary phases, no more than 10 model iterations, and no more than 15 tool calls.
- Extra rounds are allowed only when one concrete missing fact blocks an accurate title or body.
- Stale-base recovery is that bounded exception: one metadata call and one replacement scope call at most.
