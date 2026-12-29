<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../.github/architectureTitle-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="../../.github/architectureTitle-light.png">
  <img src="../../.github/architectureTitle-light.png" alt="AI-Assisted Development Architecture" width="900" height="80">
</picture>

> **Comprehensive architectural overview of the AI-powered development infrastructure**

## System Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                      Developer Workspace                         │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │               VS Code with GitHub Copilot                   │ │
│  │  ┌───────────────────────────────────────────────────────┐  │ │
│  │  │   terraform-provider-azurerm Repository               │  │ │
│  │  │                                                       │  │ │
│  │  │   ├── internal/services/                              │  │ │
│  │  │   │   └── [Your Resource Code]                        │  │ │
│  │  │   └── website/docs/                                   │  │ │
│  │  │                                                       │  │ │
│  │  │   ┌────────────────────────────────────────────────┐  │  │ │
│  │  │   │   AI Infrastructure file install locations     │  │  │ │
│  │  │   │                                                │  │  │ │
│  │  │   │  ├──.github/                                   │  │  │ │
│  │  │   │  │  ├── copilot-instructions.md (Main)         │  │  │ │
│  │  │   │  │  ├── skills/                                │  │  │ │
│  │  │   │  │  │   ├── aztf-code-review-local-changes/    │  │  │ │
│  │  │   │  │  │   ├── aztf-code-review-committed-changes │  │  │ │
│  │  │   │  │  │   ├── aztf-code-review-docs/SKILL.md     │  │  │ │
│  │  │   │  │  │   ├── aztf-draft-pr-description/SKILL.md │  │  │ │
│  │  │   │  │  │   ├── aztf-migrate/SKILL.md              │  │  │ │
│  │  │   │  │  │   ├── acceptance-testing/SKILL.md        │  │  │ │
│  │  │   │  │  │   ├── unit-testing/SKILL.md              │  │  │ │
│  │  │   │  │  │   ├── provider-changelog/SKILL.md        │  │  │ │
│  │  │   │  │  │   ├── custom-poller-migration/           │  │  │ │
│  │  │   │  │  │   ├── docs-writer/SKILL.md               │  │  │ │
│  │  │   │  │  │   ├── function-docs-writer/SKILL.md      │  │  │ │
│  │  │   │  │  │   ├── docs-review-presentation/SKILL.md  │  │  │ │
│  │  │   │  │  │   ├── migration-presentation/SKILL.md    │  │  │ │
│  │  │   │  │  │   ├── pr-description/SKILL.md            │  │  │ │
│  │  │   │  │  │   ├── resource-migration/SKILL.md        │  │  │ │
│  │  │   │  │  │   ├── resource-implementation/           │  │  │ │
│  │  │   │  │  │   ├── review-advocate/SKILL.md           │  │  │ │
│  │  │   │  │  │   ├── review-architect/SKILL.md          │  │  │ │
│  │  │   │  │  │   ├── review-moderator/SKILL.md          │  │  │ │
│  │  │   │  │  │   ├── review-presentation/SKILL.md       │  │  │ │
│  │  │   │  │  │   └── review-skeptic/SKILL.md            │  │  │ │
│  │  │   │  │  ├── companions/documentation/              │  │  │ │
│  │  │   │  │  ├── rules/documentation/                   │  │  │ │
│  │  │   │  │  └── instructions/                          │  │  │ │
│  │  │   │  │      ├── code-review-compliance-contract... │  │  │ │
│  │  │   │  │      ├── implementation-compliance-contr... │  │  │ │
│  │  │   │  │      ├── documentation-compliance-contr...  │  │  │ │
│  │  │   │  │      ├── docs-review-presentation-contr...  │  │  │ │
│  │  │   │  │      ├── docs-review-presentation-input...  │  │  │ │
│  │  │   │  │      ├── migration-presentation-contr...    │  │  │ │
│  │  │   │  │      ├── migration-presentation-input...    │  │  │ │
│  │  │   │  │      ├── pr-description-compliance...       │  │  │ │
│  │  │   │  │      ├── pr-description-draft.schema.json   │  │  │ │
│  │  │   │  │      ├── resource-migration-compliance...   │  │  │ │
│  │  │   │  │      ├── resource-migration.instructions.md │  │  │ │
│  │  │   │  │      ├── review-advocate-compliance...      │  │  │ │
│  │  │   │  │      ├── review-moderator-compliance...     │  │  │ │
│  │  │   │  │      ├── review-presentation-compliance...  │  │  │ │
│  │  │   │  │      ├── review-presentation-input.schem... │  │  │ │
│  │  │   │  │      ├── review-workflow-handoff.schema...  │  │  │ │
│  │  │   │  │      ├── testing-compliance-contract...     │  │  │ │
│  │  │   │  │      ├── ai-skill-routing-*.instructions... │  │  │ │
│  │  │   │  │      └── [40 instruction/schema files]      │  │  │ │
│  │  │   │  └── .vscode/settings.json                     │  │  │ │
│  │  │   └────────────────────────────────────────────────┘  │  │ │
│  │  └───────────────────────────────────────────────────────┘  │ │
│  │                                                             │ │
│  │  ┌───────────────────────────────────────────────────────┐  │ │
│  │  │          VS Code GitHub Copilot AI Engine             │  │ │
│  │  │                                                       │  │ │
│  │  │  - Reads instruction files automatically              │  │ │
│  │  │  - Loads Agent Skills from .github/skills/            │  │ │
│  │  │  - Applies context-aware patterns                     │  │ │
│  │  │  - Generates code following HashiCorp standards       │  │ │
│  │  │  - Provides intelligent code reviews                  │  │ │
│  │  └───────────────────────────────────────────────────────┘  │ │
│  └─────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                  Installation & Distribution                     │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  terraform-azurerm-ai-assisted-development Repository       │ │
│  │                                                             │ │
│  │  installer/                                                 │ │
│  │  ├── install-copilot-setup.ps1 (Windows)                    │ │
│  │  ├── install-copilot-setup.sh (Cross-platform)              │ │
│  │  ├── file-manifest.config                                   │ │
│  │  ├── aii/ (payload root - populated in bundles/bootstrap)   │ │
│  │  └── modules/                                               │ │
│  │      ├── powershell/                                        │ │
│  │      └── bash/                                              │ │
│  └─────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

## Installation Flow

### Option 1: Release Bundle (Recommended - No Repo Clone Needed)

```
┌─────────────────────────────────────────────────────────────┐
│ Download Installer Bundle from GitHub Releases (Latest)     │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  Extract to User Profile (One-Time)                         │
│  - Windows: %USERPROFILE%\.terraform-azurerm-ai-installer   │
│  - MacOS/Unix: ~/.terraform-azurerm-ai-installer            │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  Run Installer with Target Repository                       │
│  PowerShell: -RepoDirectory "path"                          │
│  Bash: -repo-directory "path"                               │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────┐
│  Installer Copies AI Files from Bundled Payload                  │
│  (offline, no GitHub/raw downloads at runtime):                  │
│                                                                  │
│  ├── .github/copilot-instructions.md                             │
│  ├── .github/companions/documentation/ [15 examples]             │
│  ├── .github/rules/documentation/ [109 rules]                    │
│  ├── .github/instructions/                                       │
│  │   ├── code-review-compliance-contract.instructions.md         │
│  │   ├── review-linter-compliance-contract.instructions.md       │
│  │   ├── implementation-compliance-contract.instructions.md      │
│  │   ├── documentation-compliance-contract.instructions.md       │
│  │   ├── documentation-shared-compliance-contract.instr...       │
│  │   ├── function-documentation-compliance-contract.instr...     │
│  │   ├── docs-review-presentation-compliance-contract.instr...   │
│  │   ├── docs-review-presentation-input.schema.json              │
│  │   ├── migration-presentation-compliance-contract.instr...     │
│  │   ├── migration-presentation-input.schema.json                │
│  │   ├── pr-description-compliance-contract.instructions.md      │
│  │   ├── pr-description-draft.schema.json                        │
│  │   ├── resource-migration-compliance-contract.instructions.md  │
│  │   ├── resource-migration.instructions.md                      │
│  │   ├── review-advocate-compliance-contract.instructions.md     │
│  │   ├── review-moderator-compliance-contract.instructions.md    │
│  │   ├── review-presentation-compliance-contract.instructions.md │
│  │   ├── review-presentation-input.schema.json                   │
│  │   ├── review-workflow-handoff.schema.json                     │
│  │   ├── testing-compliance-contract.instructions.md             │
│  │   ├── ai-skill-routing-*.instructions.md                      │
│  │   └── [40 instruction/schema files total]                     │
│  ├── .github/skills/                                             │
│  │   ├── aztf-code-review-local-changes/SKILL.md                 │
│  │   ├── aztf-code-review-committed-changes/SKILL.md             │
│  │   ├── aztf-code-review-docs/SKILL.md                          │
│  │   ├── aztf-draft-pr-description/SKILL.md                      │
│  │   ├── aztf-migrate/SKILL.md                                   │
│  │   ├── acceptance-testing/SKILL.md                             │
│  │   ├── unit-testing/SKILL.md                                   │
│  │   ├── provider-changelog/SKILL.md                             │
│  │   ├── custom-poller-migration/SKILL.md                        │
│  │   ├── docs-writer/SKILL.md                                    │
│  │   ├── function-docs-writer/SKILL.md                           │
│  │   ├── docs-review-presentation/SKILL.md                       │
│  │   ├── migration-presentation/SKILL.md                         │
│  │   ├── pr-description/SKILL.md                                 │
│  │   ├── resource-migration/SKILL.md                             │
│  │   ├── resource-implementation/SKILL.md                        │
│  │   ├── review-advocate/SKILL.md                                │
│  │   ├── review-architect/SKILL.md                               │
│  │   ├── review-moderator/SKILL.md                               │
│  │   ├── review-presentation/SKILL.md                            │
│  │   └── review-skeptic/SKILL.md                                 │
│  └── .vscode/settings.json                                       │
└────────────────────────────┬─────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  Success: GitHub Copilot Ready!                             │
│  - Files copied from local payload                          │
│  - AI development environment active                        │
└─────────────────────────────────────────────────────────────┘
```

### Option 2: Bootstrap from Cloned Repo

```
┌──────────────────────────────────────────────────────────────┐
│  Clone Repository (Contributors)                             │
│  - git checkout branch                                       │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│  Run Bootstrap from Cloned Repo Branch                       │
│  PowerShell: -Bootstrap                                      │
│  Bash: -bootstrap                                            │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│  Copies Installer from Source Repo to User Profile           │
│  - Windows: %USERPROFILE%\.terraform-azurerm-ai-installer    │
│  - MacOS/Unix: ~/.terraform-azurerm-ai-installer             │
│                                                              │
│  installer/                                                  │
│  ├── install-copilot-setup.ps1 (Windows)                     │
│  ├── install-copilot-setup.sh (Cross-platform)               │
│  ├── file-manifest.config                                    │
│  ├── aii/ (offline payload built from manifest)              │
│  └── modules/                                                │
│      ├── powershell/                                         │
│      └── bash/                                               │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│  Run Installer from User Profile with Target Repository      │
│  Same execution location as Option 1 (payload is local).     │
│  -LocalPath / -local-path is a contributor override to       │
│  source AI files from a working tree instead of the payload. │
└──────────────────────────────────────────────────────────────┘
```


#### Source Model Summary

- Default source: bundled offline payload in `aii/` next to the installer you are running.
- Override source: `-LocalPath` / `-local-path` (copies from a local working tree; useful for contributors).
- Runtime network access: not required (after you have the release bundle or have bootstrapped from a clone).

## GitHub Copilot Integration

### How Instructions Are Applied

```
┌──────────────────────────────────────────────────────────────────────┐
│  1. Developer Opens File in VS Code                                  │
│     internal/services/cdn/cdn_frontdoor_profile_resource.go          │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│  2. Copilot Loads Applicable Instructions                            │
│                                                                      │
│     Matches file pattern: internal/**/*.go                           │
│     Loads: copilot-instructions.md                                   │
│     Loads: .github/instructions/azure-patterns.instructions.md       │
│     Loads: .github/instructions/implementation-guide.instructions.md │
│     Loads: .github/instructions/error-patterns.instructions.md       │
│     Loads: .github/skills/*/SKILL.md (when invoked)                  │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│  3. Developer Types or Prompts Copilot                               │
│     "Create PATCH update operation for this resource"                │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│  4. Copilot Generates Code Using Instructions                        │
│                                                                      │
│     - Uses fmt.Errorf with %+v (error-patterns)                      │
│     - Implements PATCH pattern (azure-patterns)                      │
│     - Adds proper timeouts (implementation-guide)                    │
│     - Includes metadata tracking (implementation-guide)              │
│     - Uses skill rules when invoked (skills)                         │
│     - Follows HashiCorp code style (copilot-instructions)            │
└──────────────────────────────────────────────────────────────────────┘
```

### Instruction File Hierarchy

```
.github/copilot-instructions.md (Root runtime guidance)
│
├── Workspace-First Knowledge Policy
├── Risk-Based Safety Guidelines
├── Partnership Standards
└── Core Development Patterns
    │
    ▼
instructions/*.instructions.md (Specialized - Applied by file pattern)
│
├── *-compliance-contract.instructions.md
│   └── Shared rule authority and stable rule IDs
│
├── ai-skill-routing-*.instructions.md
│   └── Route authoring tasks to the applicable specialists
│
├── implementation/testing/provider changelog companion guides
│   └── Examples, heuristics, and companion patterns
│
└── See installer/file-manifest.config for the shipped inventory
    │
    ├── rules/documentation/ (required when applicable)
    ├── companions/documentation/ (clarification only)
    │   └── Worked examples linked from documentation rules
    ▼
skills/*/SKILL.md (Slash commands and automatically routed skills)
│
├── Runtime skills shipped to target repos
│   ├── acceptance-testing
│   ├── unit-testing
│   ├── provider-changelog
│   ├── custom-poller-migration
│   ├── docs-writer
│   ├── function-docs-writer
│   ├── resource-implementation
│   ├── migration-presentation (internal)
│   ├── resource-migration (internal)
│   └── review-advocate
│
└── Repo-only maintainer skills in this repository
  ├── aztf-maintainer-toolkit
  └── aztf-maintainer-changelog
```

### Context Awareness Flow

```
Developer Action  ->  Copilot Processing  ->  Output with Instructions Applied
────────────────     ──────────────────       ─────────────────────────────────
Write test        ->  Loads testing-      ->  Generates test using
function             guidelines.md            - ImportStep() pattern
                                              - ExistsInAzure() only
                                              - No redundant checks

Implement PATCH   ->  Loads azure-        ->  Generates PATCH with
operation            patterns.md              - GET existing state
                                              - Build update payload
                                              - Proper error wrapping

Add schema field  ->  Loads schema-       ->  Generates schema with
                     patterns.md              - Correct type
                                              - Validation functions
                                              - Required/Optional/Computed

Write docs        ->  Applies contracts   ->  Generates docs with
                     and checks evidence      - Proper frontmatter
                     Examples on demand       - Example usage
                                              - Argument reference
                                              - Skill rules when invoked (skills)
```

## File Organization

### Repository Structure

```
terraform-azurerm-ai-assisted-development/
│
├── .github/
│   ├── .markdownlint.json
│   ├── copilot-instructions.md
│   ├── companions/
│   │   └── documentation/
│   │       ├── shared/ (common examples)
│   │       └── Topic guides for pages, fields and upgrades
│   ├── rules/documentation/ (individual and grouped rules)
│   ├── instructions/
│   │   ├── ai-skill-routing-docs.instructions.md
│   │   ├── ai-skill-routing-provider-changelog.instructions.md
│   │   ├── ai-skill-routing-resource-implementation.instructions.md
│   │   ├── ai-skill-routing-tests.instructions.md
│   │   ├── api-evolution-patterns.instructions.md
│   │   ├── azure-patterns.instructions.md
│   │   ├── code-clarity-enforcement.instructions.md
│   │   ├── code-review-compliance-contract.instructions.md
│   │   ├── review-linter-compliance-contract.instructions.md
│   │   ├── documentation-compliance-contract.instructions.md
│   │   ├── docs-review-presentation-compliance-contract.instructions.md
│   │   ├── docs-review-presentation-input.schema.json
│   │   ├── documentation-shared-compliance-contract.instructions.md
│   │   ├── function-documentation-compliance-contract.instructions.md
│   │   ├── error-patterns.instructions.md
│   │   ├── implementation-compliance-contract.instructions.md
│   │   ├── implementation-guide.instructions.md
│   │   ├── migration-guide.instructions.md
│   │   ├── migration-presentation-compliance-contract.instructions.md
│   │   ├── migration-presentation-input.schema.json
│   │   ├── performance-optimization.instructions.md
│   │   ├── provider-changelog-compliance-contract.instructions.md
│   │   ├── provider-changelog.instructions.md
│   │   ├── provider-guidelines.instructions.md
│   │   ├── resource-migration-compliance-contract.instructions.md
│   │   ├── resource-migration.instructions.md
│   │   ├── review-advocate-compliance-contract.instructions.md
│   │   ├── review-architect-compliance-contract.instructions.md
│   │   ├── review-moderator-compliance-contract.instructions.md
│   │   ├── review-skeptic-compliance-contract.instructions.md
│   │   ├── review-workflow-handoff.schema.json
│   │   ├── schema-patterns.instructions.md
│   │   ├── security-compliance.instructions.md
│   │   ├── testing-compliance-contract.instructions.md
│   │   ├── testing-guidelines.instructions.md
│   │   └── troubleshooting-decision-trees.instructions.md
│   │
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   ├── feature_request.md
│   │   └── instruction_improvement.md
│   │
│   ├── skills/
│   │   ├── aztf-code-review-local-changes/SKILL.md
│   │   ├── aztf-code-review-committed-changes/SKILL.md
│   │   ├── aztf-code-review-docs/SKILL.md
│   │   ├── aztf-draft-pr-description/SKILL.md
│   │   ├── aztf-migrate/SKILL.md
│   │   ├── acceptance-testing/SKILL.md
│   │   ├── unit-testing/SKILL.md
│   │   ├── provider-changelog/SKILL.md
│   │   ├── aztf-maintainer-toolkit/SKILL.md
│   │   ├── aztf-maintainer-changelog/SKILL.md
│   │   ├── custom-poller-migration/SKILL.md
│   │   ├── docs-writer/SKILL.md
│   │   ├── function-docs-writer/SKILL.md
│   │   ├── docs-review-presentation/SKILL.md
│   │   ├── migration-presentation/SKILL.md
│   │   ├── resource-implementation/SKILL.md
│   │   ├── resource-migration/SKILL.md
│   │   ├── review-advocate/SKILL.md
│   │   ├── review-architect/SKILL.md
│   │   ├── review-moderator/SKILL.md
│   │   ├── review-presentation/SKILL.md
│   │   └── review-skeptic/SKILL.md
│   │
│   ├── workflows/
│   │   ├── contracts-validation.yml
│   │   ├── docs-validation.yml
│   │   ├── installer-validation.yml
│   │   ├── regression-harness-validation.yml
│   │   ├── release.yml
│   │   └── validate.yml
│   │
│   └── pull_request_template.md
│
├── installer/
│   ├── aii/
│   ├── file-manifest.config
│   ├── install-copilot-setup.ps1
│   ├── install-copilot-setup.sh
│   ├── modules/
│   │   ├── powershell/
│   │   │   ├── CommonUtilities.psm1
│   │   │   ├── ConfigParser.psm1
│   │   │   ├── FileOperations.psm1
│   │   │   ├── UI.psm1
│   │   │   └── ValidationEngine.psm1
│   │   │
│   │   └── bash/
│   │       ├── configparser.sh
│   │       ├── fileoperations.sh
│   │       ├── ui.sh
│   │       └── validationengine.sh
│   │
│   ├── README.md
│   └── VERSION
│
├── docs/
│   ├── maintainers/
│   │   ├── AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md
│   │   ├── AI_CUSTOMIZATION_MIGRATION_INVENTORY.md
│   │   ├── AI_REGRESSION_HARNESS.md
│   │   ├── AI_TOOLKIT_ALIGNMENT_CHECKLIST.md
│   │   ├── ARCHITECTURE.md
│   │   ├── PR_DESCRIPTION_WORKFLOW_DESIGN.md
│   │   ├── REVIEW_WORKFLOW_ROADMAP.md
│   │   └── UPSTREAM_RECONCILIATION.md
│   ├── CODE_REVIEW_RULES.md
│   ├── EXAMPLES.md
│   └── TROUBLESHOOTING.md
│
├── tools/
│   ├── check-upstream-contributor-drift.ps1
│   ├── Get-UpstreamDocumentChanges.ps1
│   ├── Get-PRReady.ps1
│   ├── LoggyPad.ps1
│   ├── Sync-AIModel.ps1
│   ├── Test-LoggyPad.ps1
│   ├── Test-PRReady.ps1
│   ├── validate-architecture-layout.ps1
│   ├── validate-ai-toolkit.ps1
│   ├── validate-copied-markdown-links.ps1
│   ├── validate-contracts.ps1
│   ├── verify-bundle-checksum.ps1
│   ├── config/
│   ├── BashAnalyzer/
│   ├── PSAnalyzer/
│   └── regression/
│       ├── cases/
│       ├── modules/
│       │   ├── Authoring.psm1
│       │   ├── Execution.psm1
│       │   ├── Reporting.psm1
│       │   ├── Scoring.psm1
│       │   └── Validation.psm1
│       ├── results/
│       │   ├── drafts/
│       │   ├── history/
│       │   └── latest/
│       ├── runs/
│       ├── shared/
│       │   ├── config/
│       │   ├── fixtures/
│       │   ├── helpers/
│       │   └── schema/
│       ├── test/
│       └── regression.ps1
│
├── .vscode/
│   └── settings.json
│
├── README.md
├── .changelog/
├── CHANGELOG.md
├── CHANGELOG-vN.md (one archive per completed major)
├── CONTRIBUTING.md
└── LICENSE
```

### Runtime Payload Vs. Repo-Only Maintenance

The repository contains both shipped runtime guidance and repo-only maintainer tooling.

- Runtime payload is defined by `installer/file-manifest.config` and installed into target repositories.
- Runtime payload includes `.github/copilot-instructions.md`, manifest-listed instructions, schemas and skills, and `.vscode/settings.json`.
- The shipped `pr-description` workflow is a four-phase local drafting shortcut: two canonical one-line direct-Git evidence batches issued once each, one concurrent direct-read plan that extracts a concise material behavior inventory from changed paths, one skill draft that represents each user-facing behavior once while preserving immutable template lines verbatim, an in-memory schema conformance check, and one cheap final `HEAD` and status check. The behavior inventory covers meaningful scope, lifecycle, ownership guards, computed outputs, list behavior, and state normalization without performing correctness assessment or defect discovery. When a stale named main ref produces an implausibly broad scope, one bounded local first-parent metadata pass and one replacement scope pass can isolate a narrower contributor stack; the second parent of the newest clear mainline integration merge takes precedence over the linear contributor-boundary fallback so merged mainline history is not drafted as PR content. Unsuccessful recovery retains the original scope for dependency analysis. Cross-service Resources and shared helpers remain one intent when direct evidence connects them, and only multiple independent user-facing intents that cannot share one honest title hard-stop. It does not retry Git batches in alternate syntax, search for known changed paths, enumerate tests merely to prove authored coverage, regenerate template prose or URLs, generate terminal scripts, fetch, search GitHub, reload upstream policy, run tests, scan alternate environments, or compute full-content fingerprints.
- Repo-only maintenance surfaces stay in this repository and are not installed into target repos.
- Repo-only surfaces include maintainer skills such as `aztf-maintainer-toolkit` and `aztf-maintainer-changelog`, the `docs/` architecture and alignment references, and the validation and regression tooling under `tools/`.

### Validation And Regression Surfaces

The current repository architecture includes deterministic validation and benchmark tooling alongside the runtime payload:

- `tools/Get-PRReady.ps1`: repo-only reporting of the current HashiCorp AzureRM Project readiness value, contributor, and timestamps for a pull request.
- `tools/Test-PRReady.ps1`: deterministic offline regression coverage for project-readiness argument handling, help, output, and errors.
- [LoggyPad](../../tools/LoggyPad.ps1) uses one renderer for previews and releases, following the [approved changelog layout][changelog-layout]. The [catalog](../../tools/config/loggypad.json) controls audience and category order. LoggyPad sorts capability labels alphabetically within each category. CI runs mechanical checks on [pending JSON notes][changelog-workflow]. The maintainer skill can write notes or independently [check them against branch evidence][changelog-validation] without editing them. Release preparation generates the current major's Markdown and archives earlier majors. Publication extracts approved notes from the tagged checkout.
- `tools/validate-ai-toolkit.ps1`: one-shot maintainer validation for changelog, contracts, project-readiness behavior, markdown, architecture layout, copied-template links, regression harness, and upstream drift.
- `tools/validate-architecture-layout.ps1`: fixed-width and border-padding validation for the System Architecture diagram.
- `tools/validate-copied-markdown-links.ps1`: absolute HTTPS link validation for Markdown copied from the pull request template into pull request bodies.
- `tools/validate-contracts.ps1`: contract structure and consumer wiring validation.
- `tools/check-upstream-contributor-drift.ps1`: deterministic upstream contributor drift detection. Only `-ShowUpstreamChanges` invokes `tools/Get-UpstreamDocumentChanges.ps1` to compare hash-verified Git history with a pinned contributor snapshot. The maintenance skill explains the changes; [reconciliation](UPSTREAM_RECONCILIATION.md) is a separate decision.
- The [regression harness](../../tools/regression/README.md) owns stored cases, scoring and reports. CI uses the toolkit validator directly without Copilot.
- `docs/maintainers/AI_REGRESSION_HARNESS.md`: the benchmark model and scoring philosophy behind the regression suite.

### Slash-command skills

The three review commands, `/aztf-draft-pr-description` and `/aztf-migrate` are explicitly invoked skills, not automatically selected workflows. `/aztf-migrate` first requests read-only classification from `resource-migration`. An eligibility-only request stops there. The pirate response is reserved for a confirmed no-op.

For a supported migration, the command resumes the same executor with the original scope. The executor compares against the starting worktree, including local changes. It checks affected callers and leaves provider-wide unused-code analysis to HashiCorp CI. File routing keeps the migration in charge and specialists return evidence to it. For work that reaches baseline, including stopped and partial work, the executor freezes the comparisons, List and Resource Identity status, focused checks and remaining work against the [migration input schema](../../.github/instructions/migration-presentation-input.schema.json). The command passes that evidence once to `migration-presentation`, which formats it under the [presentation contract](../../.github/instructions/migration-presentation-compliance-contract.instructions.md) without running a review or changing the assessment.

Docs components (quick links):
- [Shared contract](../../.github/instructions/documentation-shared-compliance-contract.instructions.md) and [shared examples](../../.github/companions/documentation/shared/)
- [Resource and upgrade contract](../../.github/instructions/documentation-compliance-contract.instructions.md) and [worked examples](../../.github/companions/documentation/)
- [Function contract](../../.github/instructions/function-documentation-compliance-contract.instructions.md) and [function examples](../../.github/companions/documentation/functions.md)
- Auditor skill: `.github/skills/aztf-code-review-docs/SKILL.md`
- [Documentation router](../../.github/instructions/ai-skill-routing-docs.instructions.md), [website writer](../../.github/skills/docs-writer/SKILL.md) and [function writer](../../.github/skills/function-docs-writer/SKILL.md)
- Rule reference: `docs/CODE_REVIEW_RULES.md`

- `/aztf-code-review-local-changes`: reviews local workspace changes and uses local-diff linting.
- `/aztf-code-review-committed-changes`: prefers authoritative PR scope when available, otherwise reviews the branch diff against `origin/main`. Lint reporting uses the same selected diff. Users can select PR scope explicitly, for example `/aztf-code-review-committed-changes PR 12345`.
- `/aztf-code-review-docs`: deterministic docs review for `website/docs/**` pages (enforces `hcl` code fences in Terraform examples, self-contained resource examples, existing-object lookup data source examples, list-resource query examples, ephemeral-resource doc shape, function doc shape, import example ID shape validation, and human-readable timeout defaults).
- `review-architect`: internal workflow skill. The generic code review entry points invoke it as a workflow-governed design-direction pass before final moderation is frozen.
- `review-skeptic`: internal workflow skill. The generic code review entry points invoke it as a workflow-governed adversarial pass before final moderation is frozen.
- `review-advocate`: internal workflow skill. The generic code review entry points invoke it as the false-positive-defense commentary pass after the primary, architect, and skeptic passes have populated the shared findings set.
- `review-moderator`: internal workflow skill. After advocate commentary it merges duplicates, decides visibility, classifies findings as Issues, Concerns or Observations, and freezes the moderated findings.
- `review-presentation`: internal workflow skill. The generic code review entry points invoke it after moderation as a render-only final step so local and committed review share one presentation template.
- Rule citations such as `REVIEW-SCOPE-005` and `DOCS-EX-003` are explained in `docs/CODE_REVIEW_RULES.md`.

### Docs governance (contract, auditor, writer)

This repository intentionally separates docs *rules* from docs *workflows*:

- **Contracts (rules)**: Writers and reviewers read the shared index and the resource or function indexes applicable to the content. Each [linked rule](../../.github/rules/documentation/) belongs to one contract. Read each selected file in full once and verify its marker. Apply only the relevant rules, including checks for omissions. Inspect the checkout whether or not a worked example is needed. Only clarification triggers a companion read and marker check.
  - The shared contract covers evidence, prose, Markdown, and Terraform examples. Markdown rules do not apply to standalone Terraform files.
  - The resource contract covers managed resources, data sources, list resources, ephemeral resources, and versioned upgrade entries. Upgrade guides are not reference pages.
  - The function contract covers function pages, standalone examples, and the public call and result.
  - Mixed examples need both families. For example, verify a function call against its definition and the receiving resource argument against its schema. Only the documented object determines the page structure.
- **Skill (auditor)**: `.github/skills/aztf-code-review-docs/SKILL.md`
  - Audit-only validation of the currently-open `website/docs/**` page.
  - Does not run repo tooling; derives findings from static workspace evidence.
  - Freezes the verdict, evidence and fixes against `.github/instructions/docs-review-presentation-input.schema.json`.
- **Skill (renderer)**: `.github/skills/docs-review-presentation/SKILL.md`
  - Renders that frozen audit using `.github/instructions/docs-review-presentation-compliance-contract.instructions.md`. No separate user command is needed.
- **Writers**: One router selects the writer by edit target, not by the contents of an example.
  - `function-docs-writer` edits function pages and standalone Terraform examples manually, including handoffs from `resource-implementation`.
  - `docs-writer` edits all other website pages, including upgrade guides. Only managed resource and data source pages support scaffolding.
  - For edits spanning both families, complete both preflights before editing and report the writers once each in first-use order in one footer. Checking supporting evidence alone does not invoke the other writer.

## Design Principles

### 1. Workspace-First Approach
- Instructions are loaded from the workspace, not hardcoded
- Context-aware suggestions based on file type and location
- Allows for custom overrides and extensions

### 2. Modular Instruction Files
- Each instruction file focuses on specific domain
- Files can be independently updated
- `applyTo` patterns ensure correct context

### 3. Cross-Platform Compatibility
- PowerShell Core works on all platforms
- Traditional Bash for Unix-like systems
- Consistent experience regardless of OS

### 4. Non-Intrusive Installation
- Backs up existing configuration
- Can be easily uninstalled
- Doesn't modify original repository structure

### 5. Community-Driven
- Open source and forkable
- Encourages contributions
- Maintained separately from HashiCorp repos

---

**Related Documentation:**
- [README](../../README.md)
- [Examples](../EXAMPLES.md)
- [Troubleshooting](../TROUBLESHOOTING.md)
- [Contributing](../../CONTRIBUTING.md)

<!-- Cross-Document Section Anchors -->

[changelog-layout]: ../../CONTRIBUTING.md#changelog-layout
[changelog-validation]: ../../.github/skills/aztf-maintainer-changelog/SKILL.md#changelog-validation
[changelog-workflow]: ../../CONTRIBUTING.md#changelog-workflow
