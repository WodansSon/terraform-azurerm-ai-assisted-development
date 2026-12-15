# Changelog v1

## [1.0.5] - 2026-02-18

### Fixed

- **User-Priority:**
  - **[Installer]** - Release bundles now set executable permissions on the bundled Bash installer scripts (with a `chmod +x` fallback note for environments that drop execute bits).

## [1.0.4] - 2026-02-18

### Changed

- **User-Priority:**
  - **[Docs]** - Updated the `.github/prompts/docs-review.prompt.md` prompt to reflect proposed upstream contributor documentation standards (based on [hashicorp/terraform-provider-azurerm PR #31772](https://github.com/hashicorp/terraform-provider-azurerm/pull/31772)) for nested block field ordering (arguments and attributes) and ForceNew wording guidance.
  - **[Docs]** - Updated the `/docs-writer` skill to enforce nested block field ordering and align ForceNew wording guidance (legacy vs descriptive phrasing), while keeping the skill under the 500-line limit.
  - **[Docs]** - Removed empty `##` spacer headings from README files to avoid bogus headings and keep GitHub Markdown rendering consistent.
  - **[Installer]** - Centralized the installer version into `installer/VERSION` (PowerShell + Bash now read from that file) and updated the release workflow to write the tagged version into the bundled installer.
  - **[Installer]** - Updated `-Bootstrap` to stamp a contributor-friendly version in the user profile installer (`dev-<git sha>` with optional `-dirty`) to clearly indicate a local, bootstrapped build.

## [1.0.3] - 2026-02-17

### Changed

- **User-Priority:**
  - **[Docs]** - Clarified the `/docs-writer` skill final checklist to explicitly restate canonical `## Arguments Reference` argument ordering.
  - **[Docs]** - Audited and clarified the `/docs-writer` skill instructions to remove duplicated/contradictory rules and improve example clarity.
  - **[Docs]** - GitHub Release notes now correctly include the version-specific `CHANGELOG.md` section (previously blank due to extraction logic).
  - **[Docs]** - Standardized GitHub Release notes headings to plain text (removed emojis).

## [1.0.2] - 2026-02-15

### Added

- **User-Priority:**
  - **[Installer]** - Agent Skill files under `.github/skills/` (for example `/docs-writer`) are now distributed by the installer.

### Changed

- **User-Priority:**
  - **[Installer]** - Installer now installs, verifies, and cleans `.github/skills` alongside instructions and prompts, including automated deprecation removal based on the manifest.

- **Maintainer/Workflow:**
  - **[Internal]** - CI markdownlint configuration now disables `MD007` (unordered list indentation) to avoid false positives with HashiCorp-style indentation.

### Fixed

- **User-Priority:**
  - **[Docs]** - Fixed markdownlint failures in `.github/skills/docs-writer/SKILL.md` (for example `MD029` ordered list numbering).

## [1.0.1] - 2026-02-12

### Added

- **User-Priority:**
  - **[Review]** - New optional documentation audit prompt:
    - `.github/prompts/docs-review.prompt.md`
  - **[Installer]** - Release assets with stable (unversioned) filenames to support `releases/latest/download/*` install URLs:
    - `terraform-azurerm-ai-installer.zip`
    - `terraform-azurerm-ai-installer.tar.gz`

### Changed

- **User-Priority:**
  - **[Installer]** - Documentation now clearly distinguishes installing the latest release (`releases/latest/download/...`) from pinning a specific version (`releases/download/vX.Y.Z/...`)

## [1.0.0] - 2025-10-22

### Added

- **User-Priority:**
  - **[Review]** - Code review prompts for local and committed changes
  - **[Docs]** - Release documentation and procedures (RELEASING.md)
  - **[Installer]** - Initial public release of the Terraform AzureRM AI-Assisted Development toolkit
  - **[Installer]** - Cross-platform installer (PowerShell and Bash)
  - **[Installer]** - VS Code integration and configuration
  - **[Installer]** - Bootstrap mode for automatic detection of terraform-provider-azurerm repository
  - **[Installer]** - **Contributor mode** (`-Contributor`/`-contributor`) for working with local AI dev repo changes before pushing
  - **[Installer]** - **Local source path** (`-LocalPath`/`-local-path`) parameter for testing uncommitted changes from local AI dev repository
  - **[Installer]** - **Repository directory** (`-RepoDirectory`/`-repo-directory`) parameter requirement when running from user profile for proper git repository detection

- **Maintainer/Workflow:**
  - **[Implementation]** - Comprehensive Copilot instructions for Terraform AzureRM Provider development
  - **[Implementation]** - 12+ instruction modules covering Azure patterns, testing, security, and more
  - **[Internal]** - Release process automation with GitHub Actions workflow

### Changed

- **User-Priority:**
  - **[Docs]** - Updated README structure with improved section breaks and readability
  - **[Docs]** - **Parameter documentation**: Significantly improved descriptions for `-Contributor`/`-contributor` and `-LocalPath`/`-local-path` parameters
  - **[Docs]** - **User experience**: Updated all documentation to clearly distinguish between normal user workflow (download release package) and contributor workflow (bootstrap from local clone)
  - **[Installer]** - Improved installer validation messages for better clarity and user feedback
  - **[Installer]** - Enhanced error handling in validation engine with consolidated error functions
  - **[Installer]** - Refactored installer scripts for better maintainability with region-based organization
  - **[Installer]** - **Installation workflow**: Clarified two-step process (download/extract → install) for normal users vs bootstrap workflow for contributors
  - **[Installer]** - **Version control**: Centralized version management with single update point (`$script:InstallerVersion` in PowerShell, `INSTALLER_VERSION` in Bash)
  - **[Installer]** - **Installation source clarity**: Updated messages to clearly show source (GitHub branch, local path) and action (Installing, Downloading)
  - **[Installer]** - **Help system**: Context-aware help display based on execution location (source branch vs user profile)
  - **[Installer]** - **Help completeness**: Added all contributor options to help display with explicit requirement indicators
  - **[Installer]** - **Validation improvements**:
    - Consolidated 5 error types into reusable `Show-EarlyValidationError` function (PowerShell) and `show_early_validation_error` (Bash)
    - Early validation for empty and non-existent `-LocalPath`/`-local-path` parameters
    - Fail-fast architecture with consistent error formatting
  - **[Installer]** - **Output formatting**: Consistent spacing between output sections across all UI functions
  - **[Installer]** - **Bootstrap reliability**: Fixed branch detection to use current git branch instead of defaulting to empty string
  - **[Installer]** - **Bash color support**: Moved color definitions before module loading for proper error message display

- **Maintainer/Workflow:**
  - **[Implementation]** - Reorganized instruction files to .github/instructions directory
  - **[Internal]** - Enhanced markdownlint configuration for better documentation quality

### Fixed

- **User-Priority:**
  - **[Installer]** - ShellCheck exclusions for bash scripts to prevent false positives
  - **[Installer]** - Markdownlint configuration compatibility with cli2
  - **[Installer]** - Validation workflow to properly skip section headers in manifest checks
  - **[Installer]** - Function call references in installer scripts
  - **[Installer]** - Duplicate function definitions in bash UI module
  - **[Installer]** - Release workflow to correctly bundle installer files with proper directory structure
  - **[Installer]** - Corrected release installation instructions to use hidden directory `.terraform-azurerm-ai-installer`
  - **[Installer]** - Fixed installation paths to properly reference nested `terraform-azurerm-ai-installer` directory structure
  - **[Installer]** - Clarified that `-Bootstrap` flag is only needed for contributors, not end users
  - **[Installer]** - PowerShell 5.1 compatibility: Fixed "positional parameter" error by using nested `Join-Path` calls instead of three-argument syntax
  - **[Installer]** - Removed confusing automatic verification after `-Clean` operation that reported cleaned files as "MISSING"
  - **[Installer]** - **CRITICAL**: Updated bash installer to use correct directory name `.terraform-azurerm-ai-installer` instead of old `.terraform-ai-installer` (bash installer was completely broken)
  - **[Installer]** - **Error messaging improvements**: Added `-Branch` and `-LocalPath` / `-local-path` detection to `attempted_command` variable in both PowerShell and Bash installers for better contextual error messages
  - **[Installer]** - **PowerShell help system bug**: Fixed `Show-UnknownBranchHelp` function missing `$AttemptedCommand` parameter, which prevented proper command-specific error guidance
  - **[Installer]** - **Documentation consistency**: Updated all references to user profile installer directory to use correct path `~/.terraform-azurerm-ai-installer` (with leading dot for hidden directory)
  - **[Installer]** - **Bootstrap branch detection**: Fixed `-Bootstrap` failing with "Branch '' does not exist" error by properly detecting current git branch
  - **[Installer]** - **LocalPath file resolution**: Removed incorrect path stripping logic that caused file lookups to fail
  - **[Installer]** - **Success counting**: Fixed "Copied" action not being counted as successful in `-LocalPath` installations
  - **[Installer]** - **PowerShell edge cases**: Graceful handling of `-` and `--` parameters consumed by PowerShell runtime
  - **[Installer]** - **Bash empty parameter**: Fixed empty `-local-path ""` validation to properly detect and reject empty strings
  - **[Installer]** - **Bash color codes**: Fixed literal color code text appearing in early validation errors

### Documentation
- Complete README with installation instructions and feature overview
- Detailed installer documentation with troubleshooting guides
- Contributing guidelines for community contributions
- Reference to original HashiCorp PR #29907
- Theme-aware headers for all README files (automatic light/dark mode support)
- Descriptive subtitles for architecture, examples, and troubleshooting documentation
- **Critical installation requirement**: Added prominent warnings that installer must be extracted to user profile directory
- **Troubleshooting guide**: Added "Positional Parameter Error" section explaining directory traversal issues
- **Installation examples**: Updated all installation examples to show correct extraction to user profile directory
- **Contributor mode documentation**: Added comprehensive explanation of contributor mode workflow with clear examples
- **Parameter reference tables**: Enhanced with detailed descriptions, use cases, and examples for all installer parameters
- **Installation workflow clarity**: Documented the distinction between "Option 1: Download Release Package" (99% of users) vs "Option 2: Bootstrap from Local Clone" (contributors only)
- **Repository directory requirement**: Added detailed section explaining when and why `-RepoDirectory`/`-repo-directory` parameter is required
- **Contributing section**: Added bullet point about contributor mode availability with link to installer documentation
- **Architecture documentation**: Fixed PowerShell module ordering to match actual alphabetical directory structure

### Infrastructure
- Set up GitHub repository with proper description and topics
- Added MPL 2.0 license
- Created initial project structure

---

[1.0.5]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v1.0.5
[1.0.4]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v1.0.4
[1.0.3]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v1.0.3
[1.0.2]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v1.0.2
[1.0.1]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v1.0.1
[1.0.0]: https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/tag/v1.0.0
