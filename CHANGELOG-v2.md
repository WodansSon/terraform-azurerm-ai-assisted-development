# Changelog v2

## [2.0.8] - 2026-03-26

### Fixed

- **User-Priority:**
  - **[Docs]** - Aligned the shared docs compliance contract and companion documentation guidance with HashiCorp's preferred `*_enabled` wording so both resources and data sources use statement phrasing (`Whether ... is enabled.`), with resource docs keeping a separate `Defaults to ...` sentence when applicable; clarified that data source summary-sentence restrictions are separate from Attributes Reference wording restrictions; and tightened argument guidance so core semantics like `Possible values are ...` and `Defaults to ...` stay in the bullet by default instead of being pushed into notes.

## [2.0.7] - 2026-03-18

### Changed

- **User-Priority:**
  - **[Docs]** - Tightened the shared docs compliance contract so it is the authoritative compliance layer for docs work, added explicit rules to cover the upstream contributor documentation standards (including frontmatter placement/content, doc path naming, summary sentence placement, and `hcl` code-fence requirements), and refactored `.github/instructions/documentation-guidelines.instructions.md` into companion guidance that points back to the contract instead of duplicating normative rules.

## [2.0.6] - 2026-03-16

### Changed

- **User-Priority:**
  - **[Docs]** - Tightened the shared docs compliance contract with deterministic rules for intra-section block reference direction (`as defined above` vs `as defined below`), mandatory block subsection separators in `Arguments Reference` and `Attributes Reference`, and canonical resource-name usage in resource `Attributes Reference`, `Timeouts`, and `Import` prose.

### Fixed

- **Maintainer/Workflow:**
  - **[Internal]** - Fixed flaky macOS PowerShell validation in CI by using the hosted runner's existing `pwsh` when available, falling back to Homebrew installation only when PowerShell is missing.

## [2.0.5] - 2026-03-09

### Changed

- **User-Priority:**
  - **[Review]** - Hardened `/code-review-docs` determinism rules to avoid run-to-run "guessing" (no A/B options; patch-ready snippets must be fully specified).
  - **[Review]** - Prevented duplicated `/code-review-docs` headings by requiring atomic output buffering (assemble the full 9-heading review internally, then emit once).
  - **[Review]** - Clarified scaffolding usage: docs scaffolding is a writer workflow (skill) for brand-new docs pages or explicit scaffold/dry-run requests; `/code-review-docs` remains audit-only.
  - **[Review]** - Prohibited `/code-review-docs` from suggesting or invoking repo tooling (scaffold/validators/linters); audits are derived from static workspace evidence only.
  - **[Review]** - Updated `/code-review-local-changes` and `/code-review-committed-changes` to flag string enum boolean toggles (`Enabled`/`Disabled`, `On`/`Off`, with optional `None` tri-state) and prefer boolean `*_enabled` for new schema surface area; added matching guidance to schema patterns.
  - **[Docs]** - Expanded `/code-review-docs` docs-quality checks (timeouts readability, import example ID shape validation, `hcl` code fences, and page-self-contained example reference scans).
  - **[Docs]** - Moved docs compliance rules into a shared docs compliance contract and refactored `/code-review-docs` + `/docs-writer` to reference stable `DOCS-*` IDs instead of duplicating large rule blocks.
  - **[Docs]** - Added new hard-compliance docs contract rules for note de-duplication, argument bullet length caps, net-new `depends_on` restrictions, and legacy (non-vNext) field exclusion (`DOCS-NOTE-008`, `DOCS-ARG-011`, `DOCS-EX-017`, `DOCS-DEPR-002`).
  - **[Docs]** - Aligned `/docs-writer` with `/code-review-docs` by adding concrete evidence-extraction procedures for `CustomizeDiff` call-chain tracing and Importer/ID-shape derivation (follow parser → ID type → formatter; do not guess without evidence).
  - **[Docs]** - Updated `/code-review-docs` and `/docs-writer` guidance to consistently treat next-major deprecations as vNext surface area (do not require legacy fields for docs parity).
  - **[Docs]** - Standardized example naming guidance: name-like values should use `example-`/`existing-` prefixes where feasible (nit-level), and recommend deterministic type-derived names when schema/`ValidateFunc` evidence proves the derived value is valid.
  - **[Docs]** - Aligned `.github/instructions/documentation-guidelines.instructions.md` with the shared docs contract to avoid conflicting precedence/examples.

### Fixed

- **User-Priority:**
  - **[Review]** - Fixed repeated audit findings by requiring `/code-review-docs` to emit fully patch-ready ordering fixes (including full corrected nested block snippets) and a self-check mapping each Issue to a specific snippet.
  - **[Docs]** - Fixed a docs regression where "Example ..." sections could be converted to prose to satisfy self-containment, leading to inconsistent outcomes. Example sections now remain copy/pasteable Terraform and fixes expand examples to be page-self-contained.
  - **[Docs]** - Fixed common doc-quality regressions by enforcing canonical enum phrasing and mandatory legacy-phrase rewrites (for example `Valid values are` -> `Possible values are`) and treating example naming conventions as patch-ready low-priority nits.
  - **[Docs]** - Fixed `/docs-writer` enum wording guidance to match the shared docs compliance contract (`DOCS-WORD-002`).
  - **[Docs]** - Fixed docs security guidance so hard-coded secrets in examples are flagged and replaced with context-appropriate `var.<name>` references (variable block optional).

## [2.0.4] - 2026-02-24

### Fixed

- **User-Priority:**
  - **[Installer]** - Fixed Bash installer bundle checksum verification to hash the manifest+payload listing bytes directly (preserves the trailing newline), matching the release and PowerShell implementations. This prevents checksum mismatches on Linux/WSL.

## [2.0.3] - 2026-02-24

### Fixed

- **User-Priority:**
  - **[Installer]** - Fixed installer bundle checksum validation on non-Windows PowerShell by including hidden dot-directories (for example `.github/`, `.vscode/`) when computing the payload hash. This prevents false checksum mismatches in release verification.

## [2.0.2] - 2026-02-24

### Fixed

- **User-Priority:**
  - **[Installer]** - Fixed release bundle generation so `aii.checksum` is computed from the exact bytes being validated (preserves the trailing newline in the hashed manifest+payload listing). This prevents installer payload checksum validation failures when running from extracted release bundles.

## [2.0.1] - 2026-02-24

### Fixed

- **User-Priority:**
  - **[Installer]** - Fixed a checksum validation regression on Windows where release bundles stamped on Linux/macOS could fail `aii.checksum` verification due to PowerShell/Bash algorithm drift (PowerShell checksum computation now matches the Bash implementation).

## [2.0.0] - 2026-02-24

### Added

- **Maintainer/Workflow:**
  - **[Internal]** - Added a GitHub pull request template at `.github/pull_request_template.md` to standardize PR titles, scope, testing, changelog updates, and AI assistance disclosure.

### Changed

- **User-Priority:**
  - **[Review]** - Renamed the docs prompt `/docs-schema-audit` (file: `.github/prompts/docs-schema-audit.prompt.md`) to `/code-review-docs` (file: `.github/prompts/code-review-docs.prompt.md`) to group review prompts consistently.
  - **[Review]** - Updated `/code-review-docs` to explicitly extract and report cross-field constraints from both the Terraform schema (for example `ConflictsWith`, `ExactlyOneOf`) and diff-time validation (`CustomizeDiff`).
  - **[Review]** - Updated `/code-review-docs` to also extract and report implicit behavior constraints from expand/flatten logic (for example feature enablement toggled by block presence, or hardcoded API values not exposed in schema).
  - **[Review]** - Updated `/code-review-docs` output to include a "required notes coverage" checklist and to require explicit reporting of detected notes and conditional constraints (or an explicit "none found").
  - **[Review]** - Updated `/code-review-docs` to validate note content for correctness (notes describing constraints must match the extracted schema/diff-time/implicit behavior rules).
  - **[Docs]** - Strengthened `/code-review-docs` and `/docs-writer` instructions so full parity/ordering/notes checks run even when the user provides minimal prompts.
  - **[Docs]** - Aligned `## Arguments Reference` ordering rules in `/code-review-docs` with provider standards (`name`, `resource_group_name`, `location`, then required alphabetical, then optional alphabetical, `tags` last).
  - **[Docs]** - Clarified `## Attributes Reference` ordering to be strictly `id` first, then remaining attributes alphabetical (no special-casing `tags`, `name`, `resource_group_name`, or `location`).
  - **[Docs]** - Updated `/docs-writer` to automatically add missing `~> **Note:**` blocks for schema and `CustomizeDiff` conditional requirements when updating docs.
  - **[Docs]** - Standardized `ForceNew` argument wording to use the generic sentence: `Changing this forces a new resource to be created.`.
  - **[Installer]** - **BREAKING**: this release intentionally does not provide backward compatibility for renamed commands/behavior.
  - **[Installer]** - **BREAKING**: simplified installer CLI:
    - Removed `-Contributor` / `-contributor`
    - Removed `-Branch` / `-branch`
    - `-LocalPath` / `-local-path` is now the only source override (default source is bundled payload `aii/`)
  - **[Installer]** - Set `installer/VERSION` to `0.0.0` to make it clear that it is a placeholder for source checkouts (release bundles are stamped from the tag).
  - **[Installer]** - `-Bootstrap` / `-bootstrap` is now a standalone command (no other parameters accepted) and must be run from a git clone (repo root contains `.git`). Official installation is via the release bundle.
  - **[Installer]** - Bash installer no longer references legacy AzureRM-provider repo layouts/branches (removed `exp/terraform_copilot` and `.github/AIinstaller` fallbacks); bootstrap guidance now consistently points to `./installer/install-copilot-setup.sh`.
  - **[Installer]** - Standardized installer help/examples to refer to the terraform-provider-azurerm working copy directory (rather than legacy "feature branch directory" phrasing) and removed incorrect guidance that bootstrap must run from `main`.
  - **[Installer]** - Installer help output (`-Help` / `-help`) now consistently describes `-RepoDirectory` / `-repo-directory` as pointing to a terraform-provider-azurerm working copy, and avoids showing "attempted command" notes when the user explicitly requests help.
  - **[Installer]** - Removed `-Dry-Run` / `-dry-run` from the installer to keep the workflow focused on install/clean/verify.
  - **[Installer]** - Removed legacy remote download scaffolding; installs now copy from the bundled payload or `-LocalPath` only.
  - **[Installer]** - Installer now validates a bundled payload checksum on install/verify to prevent mixed-state runs; bootstrap and release bundles generate `aii.checksum`.
  - **[Installer]** - `-Verify` / `-verify` now has two modes:
    - Without `-RepoDirectory` / `-repo-directory` (typically from the user-profile installer directory), it performs an **installer bundle self-check** (manifest/modules/payload/checksum).
    - With `-RepoDirectory` / `-repo-directory`, it verifies AI infrastructure presence in the **target repository**.
  - **[Installer]** - `-Verify -RepoDirectory` (and the equivalent Bash form) now hard-fails if the repo directory points at the installer source repository, to prevent false-positive verification.

- **Maintainer/Workflow:**
  - **[Skill Routing]** - Renamed the Agent Skills slash commands to remove the `azurerm-` prefix: `/azurerm-docs-writer`, `/azurerm-resource-implementation`, and `/azurerm-acceptance-testing` are now `/docs-writer`, `/resource-implementation`, and `/acceptance-testing`.
  - **[Internal]** - Expanded `CONTRIBUTING.md` to provide more detailed contribution and validation guidance, including PowerShell/Bash parity expectations to avoid installer drift.

### Upgrade Notes (from 1.x)
- `-Contributor` / `-contributor`, `-Branch` / `-branch`, and `-Dry-Run` / `-dry-run` were removed.
  - To test local/uncommitted AI changes or install offline, use `-LocalPath` / `-local-path`.
  - Default source is the bundled offline payload (`aii/`) shipped with the release/bootstrapped installer.
- `-Bootstrap` / `-bootstrap` is now standalone (no extra flags). Previous usage like `-Bootstrap -Contributor` becomes just `-Bootstrap`.
- Installs still target a terraform-provider-azurerm working copy via `-RepoDirectory` / `-repo-directory` (validated via `go.mod` module identity and repo structure).

### Fixed

- **User-Priority:**
  - **[Review]** - Fixed a regression where `/code-review-docs` could miss conditional requirements that should be documented as `~> **Note:**` blocks (from schema cross-field constraints and diff-time validation), by making extraction and coverage reporting non-optional.
  - **[Installer]** - When running the installer directly from a git clone with placeholder `installer/VERSION` (`0.0.0`), the displayed version now matches bootstrap-stamped versions (`dev-<git sha>` with optional `-dirty`).
  - **[Installer]** - Installer installs no longer require internet connectivity (offline payload by default).
  - **[Installer]** - Clarified bootstrap summary labels to distinguish installer files vs payload files (PowerShell and Bash).
  - **[Installer]** - Removed unused installer helpers/exports in PowerShell and Bash modules to reduce dead code.
  - **[Installer]** - Installer summaries now include `Source`, `Manifest`, and `Command` details to make it explicit which files were attempted from which location/ref.
  - **[Installer]** - Release bundles and bootstrapped installs now include an offline payload (`aii/`) so installs do not fetch AI files from GitHub.
  - **[Installer]** - Bash repository validation for `-repo-directory` now requires the terraform-provider-azurerm `go.mod` module declaration (reduces false positives from substring matches).
  - **[Installer]** - `-verify` is offline-only and no longer depends on GitHub connectivity or remote manifest validation.
  - **[Installer]** - Unified PowerShell/Bash early validation and error output to reduce cross-platform drift (for example, `-RepoDirectory` / `-repo-directory` now fails fast when the target path does not exist).

---

[2.0.8]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.8
[2.0.7]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.7
[2.0.6]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.6
[2.0.5]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.5
[2.0.4]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.4
[2.0.3]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.3
[2.0.2]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.2
[2.0.1]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.1
[2.0.0]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v2.0.0
