<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/mainTitle-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/mainTitle-light.png">
  <img src=".github/mainTitle-light.png" alt="Terraform AzureRM AI-Assisted Development" width="900" height="80">
</picture>

<big><strong>AI-Powered Development Tools for the Terraform AzureRM Provider</strong></big>

> **🎯 Mission**: Supercharge your Terraform AzureRM Provider development with AI-powered "Vibe Coding" - Generate Resources, Tests, and Documentation that follow HashiCorp's standards automatically.

[![License: MPL 2.0](https://img.shields.io/badge/License-MPL%202.0-brightgreen.svg)](https://opensource.org/licenses/MPL-2.0)
[![Community Maintained](https://img.shields.io/badge/Community-Maintained-blue.svg)](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development)
[![PowerShell](https://img.shields.io/badge/PowerShell-5391FE.svg?logo=powershell&logoColor=white)](https://docs.microsoft.com/powershell/)
[![Bash](https://img.shields.io/badge/Bash-4EAA25.svg?logo=gnu-bash&logoColor=white)](https://www.gnu.org/software/bash/)
[![Platform: Windows](https://img.shields.io/badge/Platform-Windows-0078D6.svg?logo=windows)](https://www.microsoft.com/windows)
[![Platform: macOS](https://img.shields.io/badge/Platform-macOS-000000.svg?logo=apple)](https://www.apple.com/macos)
[![Platform: Linux](https://img.shields.io/badge/Platform-Linux-FCC624.svg?logo=linux&logoColor=black)](https://www.linux.org/)

## 🌟 What Is This?

This is a **community-maintained AI enhancement** for developers working on the [Terraform AzureRM Provider](https://github.com/hashicorp/terraform-provider-azurerm). It provides:

- ✅ **AI-Powered Code Generation** - Generate Azure resources following HashiCorp patterns
- ✅ **Intelligent Code Review** - Automated reviews using provider-specific guidelines
- ✅ **Test Generation** - Create comprehensive acceptance tests automatically
- ✅ **Documentation Generation** - Generate docs that match provider standards with a deterministic audit→apply→re-audit workflow (including nested block ordering, Example section self-containment, and ForceNew phrasing)
- ✅ **Best Practice Enforcement** - Real-time guidance on Azure API integration

**AI-assisted review complements human review.** Reviewers bring architectural judgment, service knowledge and an understanding of developer intent. The toolkit helps them gather evidence that takes time to uncover, such as whether an SDK upgrade changes the Azure resource a request targets even when the calling code stays the same. See [how review coverage works][how-review-coverage-works].

### 🎯 Who Is This For?

- **Contributing to terraform-provider-azurerm**: Speed up your contributions with AI assistance
- **Learning provider development**: Get real-time guidance on HashiCorp patterns
- **Building custom providers**: Learn proven patterns from the AzureRM provider
- **Code reviews**: Automated checks against provider standards

<a name="model-guidance"></a>

### Model Guidance

For development and reviews in GitHub Copilot Chat, we recommend `GPT-6.3 Astra high`<!-- {{LLM}} -->.

That matters most for the stricter workflows in this repository, especially:

- explicitly invoked review and audit skills
- contract-driven documentation work
- implementation and acceptance testing guidance that depends on exact output structure

Other models may follow instructions or format reviews differently. The current recommendation is separate from the [regression baseline][model-baseline].


### 📖 Origin Story

This project originated from [PR #29907](https://github.com/hashicorp/terraform-provider-azurerm/pull/29907) submitted to the HashiCorp Terraform AzureRM Provider repository on `June 19, 2025`. To help move the merge forward and make these AI-powered development tools more accessible to the community, the installation infrastructure was moved to this standalone repository on `October 19, 2025`. The tools and patterns here are designed to work seamlessly with the official provider repository while being maintained independently.


## 🚀 Quick Start

### Prerequisites

**Required VS Code Extensions:**
- [GitHub Copilot](https://marketplace.visualstudio.com/items?itemName=GitHub.copilot) - AI code generation
- [GitHub Copilot Chat](https://marketplace.visualstudio.com/items?itemName=GitHub.copilot-chat) - Interactive AI assistance
- [HashiCorp Terraform](https://marketplace.visualstudio.com/items?itemName=HashiCorp.terraform) - Terraform support
- [Go](https://marketplace.visualstudio.com/items?itemName=golang.Go) - Go language support

### Installation

> [!IMPORTANT]
> **The installer MUST be extracted to your user profile directory** (`$env:USERPROFILE\.terraform-azurerm-ai-installer\` on `Windows` or `~/.terraform-azurerm-ai-installer/` on `macOS`/`Linux`). Running from other locations (like Downloads or Desktop) will cause directory traversal errors. See [Troubleshooting][troubleshoot-parameters] for details.

### Security And Trust

Before downloading or running the installer, understand the trust boundary:

- The canonical repository identity is `WodansSon/terraform-azurerm-ai-assisted-development`.
- Official release provenance should be verified against `.github/workflows/release.yml` in that repository.
- `checksums.txt` and `aii.checksum` are integrity checks only. They do not, by themselves, prove publisher authenticity.
- A spoofed or cloned repository can publish its own docs, checksums, and attestations for its own identity.
- That means users still need to start from the real canonical repository and verify against that exact pinned repo and workflow.

For pinned release assets, verify provenance before extraction:

PowerShell:

```powershell
gh attestation verify "$env:TEMP\terraform-azurerm-ai-installer.zip" --repo WodansSon/terraform-azurerm-ai-assisted-development --signer-workflow WodansSon/terraform-azurerm-ai-assisted-development/.github/workflows/release.yml --source-ref refs/tags/vX.Y.Z
```

Bash:

```bash
gh attestation verify /tmp/terraform-azurerm-ai-installer.tar.gz \
    --repo WodansSon/terraform-azurerm-ai-assisted-development \
    --signer-workflow WodansSon/terraform-azurerm-ai-assisted-development/.github/workflows/release.yml \
    --source-ref refs/tags/vX.Y.Z
```

Verification prerequisites:

- Verify the downloaded archive file itself, not the extracted installer directory.
- Use GitHub CLI authenticated to `github.com` before running `gh attestation verify`.
- If `gh attestation verify` returns `HTTP 401: Bad credentials`, run `gh auth status`, clear stale `GH_TOKEN` / `GITHUB_TOKEN` environment variables if they are overriding your login, and reauthenticate with `gh auth login -h github.com -w`.
- In PowerShell, verify the same stable-name ZIP you downloaded with `Invoke-WebRequest`.
- In Bash, verify the same archive file you downloaded with `curl`.

Successful verification pattern:

- The local archive digest loads successfully.
- GitHub loads one or more attestations from the API.
- The command ends with `Verification succeeded!`.
- Matching attestations reference `.github/workflows/release.yml@refs/tags/vX.Y.Z`.
- Multiple matches can be expected when the stable-name and versioned release assets share the same digest.

**Choose your platform:**

#### Windows (PowerShell)
```powershell
# Download and extract installer directly to user profile
Invoke-WebRequest -Uri "https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/latest/download/terraform-azurerm-ai-installer.zip" -OutFile "$env:TEMP\terraform-azurerm-ai-installer.zip"
Expand-Archive -Path "$env:TEMP\terraform-azurerm-ai-installer.zip" -DestinationPath "$env:USERPROFILE" -Force

# Verify installation
& "$env:USERPROFILE\.terraform-azurerm-ai-installer\install-copilot-setup.ps1" -Help
```

#### macOS/Linux (Bash)
```bash
# Download and extract installer directly to user profile
curl -L -o /tmp/terraform-azurerm-ai-installer.tar.gz "https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/latest/download/terraform-azurerm-ai-installer.tar.gz"
mkdir -p ~/.terraform-azurerm-ai-installer
tar -xzf /tmp/terraform-azurerm-ai-installer.tar.gz -C ~/.terraform-azurerm-ai-installer --strip-components=1

# Verify installation
~/.terraform-azurerm-ai-installer/install-copilot-setup.sh -help
```

> [!TIP]
> **Support / provenance command**: the installer exposes a standalone version command that prints the installer version, manifest composite, and bundle source without running a full install flow.
>
> PowerShell:
> ```powershell
> & "$env:USERPROFILE\.terraform-azurerm-ai-installer\install-copilot-setup.ps1" -Version
> ```
>
> Bash:
> ```bash
> ~/.terraform-azurerm-ai-installer/install-copilot-setup.sh --version
> ```
>
> Ask users to include that output in help tickets when they are reporting installer issues.
<!-- -->
> [!NOTE]
> **About `-Verify` / `-verify`:** verification has two modes:
> - **Bundle self-check (no repo directory):** when run from the user-profile installer directory *without* `-RepoDirectory` / `-repo-directory`, it verifies the installer bundle itself (manifest/modules/payload/checksum).
> - **Target repo verification:** when run *with* `-RepoDirectory` / `-repo-directory`, it checks whether the target repository has all required AI files.
> - `-Verify -RepoDirectory` / `-verify -repo-directory` hard-fails if the repo directory points at the installer source repository, to prevent false-positive verification.
> - If it reports **"Manifest file mismatch"**, your local installer manifest is out of date (or from a different release/branch).
>   Re-extract the latest release bundle (recommended), or re-run `-Bootstrap` from a local git clone (contributors only), then run verify again.
> - `-Verify` is offline-only and checks against the local `file-manifest.config` and bundled payload in the installer directory.
> - Verification summaries include both files and directories checked.
<!-- -->
> [!NOTE]
> **Offline-only operations**: install, verify, and clean use the bundled payload (`aii/`) and local manifest. No network downloads occur during these operations.
> Install and verify also validate the bundled payload checksum (`aii.checksum`). If it fails, re-extract the release bundle or re-run `-Bootstrap`.
> This bundle self-check verifies extracted bundle integrity only. It does not prove that the downloaded release asset came from the official release workflow.
<!-- -->
> [!NOTE]
> Target installs require a `terraform-provider-azurerm` clone with an origin remote configured.
> The AI development repository is a source-only workspace and is not a valid install target.
<!-- -->
> [!NOTE]
> **Verify official release provenance**: for pinned release assets, prefer verifying the GitHub artifact attestation before extraction:
> ```bash
> gh attestation verify terraform-azurerm-ai-installer-v1.0.1.tar.gz \
>   --repo WodansSon/terraform-azurerm-ai-assisted-development \
>   --signer-workflow WodansSon/terraform-azurerm-ai-assisted-development/.github/workflows/release.yml \
>   --source-ref refs/tags/v1.0.1
> ```
> This requires GitHub CLI authentication to `github.com` and should be run against the downloaded archive file, not the extracted installer directory.
> `checksums.txt` and `aii.checksum` are still useful, but they are integrity checks, not publisher-authenticity checks.
<!-- -->
> [!NOTE]
> **Install a specific version (pinning)**: replace `latest/download` with a tagged release URL (`download/vX.Y.Z`).
>
> The version is the `vX.Y.Z` segment in the URL path. The filename can be either the stable (unversioned) asset name or the versioned asset name.
>
> - Example pinned URL (stable filename):
>   - `https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/download/v1.0.1/terraform-azurerm-ai-installer.tar.gz`
> - Example pinned URL (versioned filename):
>   - `https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/releases/download/v1.0.1/terraform-azurerm-ai-installer-v1.0.1.tar.gz`
<!-- -->
> [!TIP]
> **For Contributors**: If you're contributing to this AI infrastructure project itself and have the repository cloned locally, the most reliable workflow is:
> 1) **From your local clone**, run Bootstrap to refresh the user-profile installer, then
> 2) run installs from your user profile using `-LocalPath` / `-local-path` to source AI files from your working tree.
> ```bash
> # Step 1 (Bootstrap) - run from your local clone
> cd terraform-azurerm-ai-assisted-development/installer
> ./install-copilot-setup.sh -bootstrap
> # PowerShell:
> #   cd terraform-azurerm-ai-assisted-development\installer
> #   .\install-copilot-setup.ps1 -Bootstrap
>
> # Step 2 (Install) - run from your user profile, sourcing AI files from your working tree
> # PowerShell:
> #   cd "$env:USERPROFILE\.terraform-azurerm-ai-installer"
> #   .\install-copilot-setup.ps1 -LocalPath "C:\path\to\terraform-azurerm-ai-assisted-development" -RepoDirectory "C:\path\to\terraform-provider-azurerm"
> # Bash:
> #   cd ~/.terraform-azurerm-ai-installer
> #   ./install-copilot-setup.sh -local-path "/path/to/terraform-azurerm-ai-assisted-development" -repo-directory "/path/to/terraform-provider-azurerm"
> ```
>
> **Why use Bootstrap instead of the release package?**
> - Tests your uncommitted changes to instruction files, installer scripts, and skills
> - Copies your local working copy to the user profile installer location
> - Perfect for testing improvements before submitting a PR
>
> Normal users should use the release package download (above) - Bootstrap is only for contributors working on the AI infrastructure itself.

### What the Installer Does

- 🔧 **Installs AI instruction files** to your target repository's `.github/` directory
- 🔧 **Installs Agent Skills** to your target repository's `.github/skills/` directory for slash commands like `/aztf-code-review-local-changes` and automatic assistance with authoring tasks
- 🔧 **Configures Copilot commit message generation** in `.vscode/settings.json`
- 🔧 **Works per-repository** - each repo gets its own AI infrastructure
- 🔧 **Non-invasive** - doesn't modify your personal VS Code settings

For detailed installation options, see **[installer/README.md](installer/README.md)**

## Maintainer Utilities

### Project Readiness Attribution

Clone this repository and run the utility from its root directory:

```powershell
git clone https://github.com/WodansSon/terraform-azurerm-ai-assisted-development.git
Set-Location .\terraform-azurerm-ai-assisted-development
pwsh -NoProfile -File .\tools\Get-PRReady.ps1 12345
```

Pass a comma-separated list to query multiple pull requests sequentially. Successful JSON objects are written to standard output in input order, duplicate PR numbers are queried once, and contextual failures are written to standard error without preventing later lookups. The command exits with status `1` when any lookup fails.

```powershell
pwsh -NoProfile -File .\tools\Get-PRReady.ps1 12345,23456,34567
```

Run the following command for authentication requirements and limitations:

```powershell
pwsh -NoProfile -File .\tools\Get-PRReady.ps1 -Help
```

## ⚠️ Important: Development Workflow

**These AI infrastructure files are TEMPORARY development aids and should NOT be committed to the terraform-provider-azurerm repository.**

### Recommended Workflow

```powershell
# 1. Install AI infrastructure on your feature branch
cd ~/.terraform-azurerm-ai-installer
.\install-copilot-setup.ps1 -RepoDirectory "C:\path\to\terraform-provider-azurerm"

# 2. Develop with AI assistance
# (Work on your feature, use GitHub Copilot, get AI guidance)

# 3. BEFORE committing your code changes
.\install-copilot-setup.ps1 -RepoDirectory "C:\path\to\terraform-provider-azurerm" -Clean

# 4. Now commit only your actual code changes
cd C:\path\to\terraform-provider-azurerm
git add <your-files>
git commit -m "Your feature changes"
git push
```

### Why Clean Before Committing?

- ✅ Keeps the terraform-provider-azurerm repo clean
- ✅ Prevents accidental commits of AI instruction files
- ✅ Maintains HashiCorp's repository structure
- ✅ AI files are for YOUR local development only

**📌 Remember**: The AI infrastructure files live in `.github/` directory and other locations. They're meant to enhance your local development experience, not to be pushed to HashiCorp's repository.


## 💡 Usage Examples

### Generate a New Azure Resource
```
AI Chat: "Create a new Azure CDN Front Door Profile resource using typed implementation"
```

### Review Your Changes
```
/aztf-code-review-local-changes
```

### Review Committed Branch Changes
```
/aztf-code-review-committed-changes
```

### Annotate A Pull Request Template
```
/aztf-draft-pr-description
```

This skill suggests a title and returns your checked-out AzureRM PR template with branch facts in HTML comments and evidence-backed boxes checked. The comments are visible while editing but hidden in GitHub's rendered description. You write the rationale, end-user impact, and AI disclosure yourself. The command does not change the branch or open a pull request.

For a user-facing provider change, commit `.changelog/<PR number>.hcl` to your PR branch. In the provider checkout, `make changelog-types` lists the accepted types; `make changelog TYPE=<type> BODY='<body>' PR=<number>` adds an entry. Before opening the PR, omit `PR` and rename the resulting `.changelog/0.hcl` once the number is available. The helper reports file status; it does not generate or commit the entry. See [AzureRM's changelog guidance](https://github.com/hashicorp/terraform-provider-azurerm/blob/main/contributing/topics/maintainer-merging.md#adding-a-changelog-entry) for exemptions and formatting.

### How the Review Commands Handle Findings

Both review commands run `review-advocate` automatically. It challenges findings and records evidence for `review-moderator`, which decides their final classification. You do not need to invoke either stage yourself.

Only **Issues** block merge readiness. **Observations** are optional suggestions. For each **Concern**, follow the recommended investigation and either address the risk or explain why the behavior is appropriate. See [how to respond to a review][review-response].

Both generic review skills now report the count of vendored files under `vendor/**` when they are in scope, but treat them as skipped non-actionable files rather than asking contributors to edit vendored third-party content directly.

If Copilot does not already have PR context for your branch, pass the PR number explicitly:

```
/aztf-code-review-committed-changes PR 12345
```

> [!NOTE]
> WSL is required on Windows **only for provider linting**, not to install the toolkit or run a code review. For eligible Go changes on a supported revision, both review skills check that WSL can access the provider checkout. If it cannot, the review explains why lint was skipped and continues.
>
> Both Git reviews reuse the checkout's verified [azproviderlint](https://github.com/katbyte/azproviderlint) driver. If it is missing or has the wrong plugin version, the review can ask once to download dependencies, build the pinned driver and place it where the provider expects it. Setup uses WSL on Windows or your native Go shell on Linux or macOS. The same review continues without a restart. If you decline or setup cannot run safely, the review continues without lint coverage. See [troubleshooting][troubleshoot-lint].

If you want to reduce approval prompts for the harmless repo-root lookup used by the review skills, you can allow just that command in your VS Code user settings:

```jsonc
"chat.tools.terminal.autoApprove": {
    "/^git rev-parse --show-toplevel$/": true
}
```

This only auto-approves the read-only repo-root command. It does not broadly allow other `git` commands.

### Generate Tests
```
AI Chat: "Create comprehensive acceptance tests for azurerm_cdn_frontdoor_profile"
```

### Generate Documentation
```
AI Chat: "Create documentation following provider standards for azurerm_cdn_frontdoor_profile"
```

> [!TIP]
> For doc pages under `website/docs/**`, use `/aztf-code-review-docs` as a tight loop:
> 1) run the audit
> 2) apply the patch-ready fixes
> 3) rerun the audit and expect no repeated Issues
>
> `/aztf-code-review-docs` also enforces deterministic doc-quality checks such as `hcl` fences in examples, self-contained resource examples, existing-object lookup data source examples, list-resource query examples, ephemeral-resource example shape, provider-defined function example shape, import example ID shape validation, and human-readable timeout defaults.


## 🎬 See It In Action

### AI-Powered Resource Generation

Watch as GitHub Copilot generates complete Azure resources following HashiCorp standards:

```go
// Just describe what you want, and Copilot generates the implementation
// Example: "Create an azurerm_cdn_frontdoor_profile resource with typed SDK"

type CdnFrontDoorProfileResource struct{}

var _ sdk.Resource = CdnFrontDoorProfileResource{}

func (r CdnFrontDoorProfileResource) ResourceType() string {
    return "azurerm_cdn_frontdoor_profile"
}

func (r CdnFrontDoorProfileResource) ModelObject() interface{} {
    return &CdnFrontDoorProfileModel{}
}

func (r CdnFrontDoorProfileResource) Arguments() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{ /* Complete schema */ }
}

func (r CdnFrontDoorProfileResource) Create() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 30 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            // Typed resource implementation
            var model CdnFrontDoorProfileModel
            if err := metadata.Decode(&model); err != nil {
                return fmt.Errorf("decoding: %+v", err)
            }
            // ... implementation
        },
    }
}
```

**What You Get:**
- ✅ Complete CRUD operations following HashiCorp patterns
- ✅ Proper error handling with formatted errors
- ✅ Schema with correct types and validation
- ✅ Timeout configurations
- ✅ State management with metadata
- ✅ Azure API integration patterns

### Intelligent Code Reviews

Get instant feedback on your changes:

```
You: /aztf-code-review-local-changes

Copilot: Analyzing your changes...

✅ Schema design follows provider patterns
✅ Error handling uses fmt.Errorf with wrapping
✅ CRUD operations properly structured
⚠️  Consider adding validation for 'sku' field
⚠️  CustomizeDiff may be needed for 'tags'
```

Review modes:
- `/aztf-code-review-local-changes` reports lint findings on the selected local diff, including reviewed untracked Go files.
- `/aztf-code-review-committed-changes` reports lint findings on the authoritative PR diff when available, otherwise on the selected branch diff. A PR number selects review context, not a linter mode.
- If you want to decode rule citations such as `REVIEW-SCOPE-005` or `DOCS-ARG-001`, see [Code Review Rule Reference](docs/CODE_REVIEW_RULES.md).

### Test Generation Made Easy

```
You: "Generate acceptance tests for this resource"

Copilot generates:
- Basic test configuration
- Complete test cases
- Check functions with proper validations
- Import tests
- Update scenarios
```

### Real-Time Best Practice Guidance

As you type, Copilot suggests:
- Correct Azure SDK usage patterns
- Proper state management
- Error handling patterns
- Schema design improvements
- Documentation formatting


## 📚 What's Included?

### 🎓 Contracts and Companion Guides

Only the four [routing instructions](.github/instructions/) use file patterns to select authoring workflows. Skills read the applicable [contracts](.github/contracts/) and required [guides](.github/companions/) explicitly. Opening a Go file to verify documentation does not start an implementation task.

| File | Purpose |
| ---- | ------- |
| [Implementation examples](.github/companions/implementation/) | Follow individual rules to registration, lifecycle, schema and SDK examples. |
| [Testing examples](.github/companions/testing/) | Select examples by the scenario, runner or assertion that needs clarification. |
| [Documentation contracts](.github/contracts/documentation-shared.md) | Writers and reviewers read the applicable contract indexes, follow links to the [required rules](.github/rules/documentation/), and verify provider behavior. They consult [worked examples](.github/companions/documentation/) only for clarification. |
| [Implementation contract](.github/contracts/implementation.md) | Authors and reviewers use the index to select [individual rules](.github/rules/implementation/), including requirements for missing deliverables. File header checks also apply to edits outside Go workflows. |
| [Testing contract](.github/contracts/testing.md) | Authors and reviewers select [individual rules](.github/rules/testing/) by the behavior under test, including missing coverage and changes to shared helpers. |
| [Code review contract](.github/contracts/code-review.md) | Local and committed reviews select [checks](.github/rules/code-review/) for the full change, including affected callers and missing files. Each review stage selects its own rules before using them. |
| [Resource migration contract](.github/contracts/resource-migration.md) | An eligibility check stops after classification. Only an authorized migration continues to the [execution and reporting rules](.github/rules/resource-migration/). |
| **error-patterns** | Error handling patterns and debugging guidelines |
| **code-clarity-enforcement** | Code quality and comment policy standards |
| **provider-guidelines** | Azure Resource Manager integration best practices |
| **migration-guide** | Migration patterns and upgrade procedures |
| **api-evolution-patterns** | API evolution and versioning patterns |
| **security-compliance** | Security and compliance patterns |
| **performance-optimization** | Performance patterns and efficiency guidelines |
| **troubleshooting-decision-trees** | Diagnostic workflows and common issues |

### 🤖 Explicit Workflow Skills

All user-facing slash commands in the toolkit now start with `/aztf-`. After upgrading, open a new Copilot Chat and type `/aztf-` to find them. These workflows run only when explicitly invoked:

- **/aztf-code-review-committed-changes** - Review commits and PRs for standards
- **/aztf-code-review-docs** - Review a `website/docs/**` page for docs standards + schema parity
- **/aztf-code-review-local-changes** - Review uncommitted changes for compliance
- **/aztf-draft-pr-description** - Suggest a title and annotate the current PR template with evidence from your branch
- **/aztf-migrate** - Convert a packaged untyped managed resource, move an eligible historical implementation or check eligibility without editing

Ordinary implementation supports both typed and untyped resources in dedicated packages. Maintenance preserves the registered SDK. New ordinary managed resources and data sources use the Typed SDK. Service registration stays at the service root.

`/aztf-migrate azurerm_example` converts a packaged untyped managed resource to the Typed SDK in place. For a flat managed resource, explicitly request `/aztf-migrate azurerm_example layout only`. This moves the resource and its tests without changing Terraform SDKs. Both the PR and its flat implementation must predate that service's package move. Missing evidence stops the move. The command does not migrate data sources.

Both requests preserve local work. If the checkout requires approval and you have not already given it, the command explains which migration applies and asks before proceeding. The report separates confirmed regressions, outstanding verification and optional improvements. Its verification footer identifies the executor and specialists actually used. Live acceptance tests still require permission.

For a read-only check, use `/aztf-migrate azurerm_example check eligibility only`.

### 🧠 Agent Skills

#### Automatic contributor skills

Describe the work in chat. Copilot selects the relevant specialists automatically. They do not appear in the slash menu.

- `acceptance-testing` - Write or troubleshoot AzureRM acceptance tests.
- `unit-testing` - Check whether a unit test is justified, then write or repair focused coverage of provider behavior.
- `provider-changelog` - Check eligibility and write, rename, or validate AzureRM `.changelog/*.hcl` entries against the checkout's `.changeloggy.hcl`.
- `docs-writer` - Write resource, data source, upgrade guide and other non-function website pages. Resource and data source scaffolds support dry runs in `website_scaffold_tmp`.
- `function-docs-writer` - Write function reference pages and standalone Terraform examples manually. A function call on another page stays with that page's writer.
- `resource-implementation` - Implement or update AzureRM provider resources using provider patterns.
- `custom-poller-migration` - Replace legacy polling logic with a custom poller.

Unit tests alone do not start acceptance testing. Drafting a PR description reports changelog status without editing the entry.

**Examples:**

```text
Fix missing ImportStep coverage in internal/services/example/example_resource_test.go.
Update the existing docs page for azurerm_example_resource and keep the example self-contained.
Add list-resource support for the existing example resource and include the required companion surfaces.
Replace the legacy wait in internal/services/example/example_resource.go with a custom poller, preserving pending, success and terminal error behavior.
```

#### Internal Workflow Stages:

> [!WARNING]
> These skills are hidden from the slash menu. The review, migration and PR drafting commands invoke them with the required workflow data.

- **review-advocate** - Challenges findings and records evidence-backed commentary for the moderator
- **review-architect** - Design-direction review pass for structural fit, schema direction, and long-term maintainability
- **review-coordinator** - Deterministic coverage-routing layer that builds review scope from authoritative changed-file context before routed analysis begins
- **review-reviewer** - Checks the selected changes and records findings for the other review stages
- **review-moderator** - Final moderation pass that merges duplicates and freezes the normalized finding set
- **review-presentation** - Render frozen local and committed reviews
- **docs-review-presentation** - Render the standalone documentation audit automatically when you run `/aztf-code-review-docs`
- **review-skeptic** - Adversarial review pass that stress-tests a change for missed defects
- **pr-description** - Prepares the suggested title and annotated template for `/aztf-draft-pr-description`
- **resource-migration** - Classifies and executes a managed resource migration for `/aztf-migrate`
- **migration-presentation** - Renders the migration report

#### Repository-Maintenance-Only Skills:

> [!WARNING]
> Type `/aztf-maintainer-` in Copilot Chat while working in the toolkit source repository to find these commands. The installer does not copy them into provider checkouts.

- **/aztf-maintainer-toolkit** - Maintain the repository's AI toolkit scaffolding, contracts, alignment, and shipped bundle boundaries
- **/aztf-maintainer-changelog** - Write, consolidate and preview [LoggyPad entries][changelog-workflow]. Use `/aztf-maintainer-changelog validate` to check the notes against branch changes without editing them.

#### Practical Usage Boundaries:

Request a custom poller in chat. Use `/aztf-migrate` only for a managed resource SDK conversion or package move.

For review work, start with `/aztf-code-review-local-changes`, `/aztf-code-review-committed-changes`, or `/aztf-code-review-docs`. The internal review stages above consume workflow-produced structured state and should not be invoked ad hoc.

The repository-maintenance-only skills are available only when working directly in this AI toolkit repository and are not part of the published runtime toolkit installed into target provider repos.

### ⚙️ Configuration Templates

- VS Code workspace instructions for Copilot-generated commit messages
- Copilot configuration for context-aware code generation


## 🎯 Key Features

### 🧠 Context-Aware AI

The instruction system provides AI with deep understanding of:
- ✅ HashiCorp's coding standards and patterns
- ✅ Azure API integration requirements
- ✅ Terraform Plugin SDK patterns
- ✅ Provider-specific best practices
- ✅ Testing and documentation standards

### 🔄 Continuous Learning

Instructions are based on actual HashiCorp provider patterns:
- Extracted from production code
- Validated against merged PRs
- Updated with new patterns
- Community-driven improvements

### 🛡️ Quality Enforcement

Automated checks for:
- Comment policy (zero tolerance for unnecessary comments)
- Error handling patterns
- Schema design standards
- CustomizeDiff validation
- Azure API integration


## 🤝 Contributing

This is a community project! Contributions are welcome:

1. **Report issues** - Found a bug or have a suggestion?
2. **Improve instructions** - Know a better pattern?
3. **Add examples** - Share your experience
4. **Test and provide feedback** - Help make it better
5. **Local source testing** - Test your AI instruction changes before publishing by installing from your working tree using `-LocalPath` / `-local-path` ([see installer docs](installer/README.md))

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.


## 📖 Documentation

- **[Installation Guide](installer/README.md)** - Detailed setup instructions
- **[Usage Examples](docs/EXAMPLES.md)** - Real-world usage scenarios
- **[Code Review Rule Reference](docs/CODE_REVIEW_RULES.md)** - Explains `REVIEW-*` and `DOCS-*` citations used in review output
- **[Troubleshooting](docs/TROUBLESHOOTING.md)** - Common issues and solutions


## ⚖️ License

This project is licensed under the **Mozilla Public License 2.0 (MPL-2.0)** - the same license as the Terraform AzureRM Provider.

See [LICENSE](LICENSE) for details.


## 🙏 Acknowledgments

- **HashiCorp Team** - For building an amazing Terraform provider ecosystem
- **terraform-provider-azurerm contributors** - For establishing the patterns we codify
- **GitHub Copilot** - For making AI-assisted development possible


## 📣 Disclaimer

**This is a community-maintained project and is NOT officially supported by HashiCorp.**

This tool is designed to assist developers working with the [official Terraform AzureRM Provider](https://github.com/hashicorp/terraform-provider-azurerm) by providing AI-powered development assistance based on established provider patterns.


## 🔗 Related Projects

- [Terraform AzureRM Provider](https://github.com/hashicorp/terraform-provider-azurerm) - The official provider
- [Terraform Plugin SDK](https://github.com/hashicorp/terraform-plugin-sdk) - Plugin development framework
- [GitHub Copilot](https://github.com/features/copilot) - AI pair programmer


## 📞 Support

- **GitHub Issues**: [Report bugs or request features](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/issues)
- **Discussions**: [Ask questions and share experiences](https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/discussions)


**Made with ❤️ by the Terraform community**

<!-- Cross-Document Section Anchors -->

[changelog-workflow]: CONTRIBUTING.md#changelog-workflow
[how-review-coverage-works]: docs/CODE_REVIEW_RULES.md#how-review-coverage-works
[model-baseline]: docs/maintainers/AI_REGRESSION_HARNESS.md#model-baseline
[review-response]: docs/CODE_REVIEW_RULES.md#review-response
[troubleshoot-lint]: docs/TROUBLESHOOTING.md#troubleshoot-lint
[troubleshoot-parameters]: docs/TROUBLESHOOTING.md#troubleshoot-parameters
