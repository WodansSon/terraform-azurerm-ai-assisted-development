<#
.SYNOPSIS
Launches or rebuilds the isolated New Hosted Rule Workbench.

.DESCRIPTION
Loads saved SQL working data by default. Existing display artifacts are needed only for explicit first-time initialization. Rebuild mode collects current sources, evaluates cache misses, reconciles assessments, and atomically stages a new import. Force mode performs a rebuild without reading assessment or reconciliation caches.

.PARAMETER Port
Specifies the loopback port used by the Workbench server.

.PARAMETER OwnerProcessId
Specifies a process whose exit should stop the Workbench server.

.PARAMETER SiteDirectory
Specifies the external directory that receives staged Workbench assets and validated artifacts. Defaults to `%LOCALAPPDATA%\hosted-new-workbench\site`, separate from the legacy Workbench.

.PARAMETER WorkingDatabasePath
Specifies the private SQL database owning model configuration and saved work. Models and reasoning effort can change only through a SQL configuration update.

.PARAMETER DisplaySourceDirectory
Optionally copies the two validated display artifacts into an empty site. Never copies browser drafts or runtime configuration.

.PARAMETER InventoryDirectory
Specifies the external directory that stores collected source inventories. Defaults to `%LOCALAPPDATA%\terraform-azurerm-ai-assisted-development\hosted-new-rule-intake\inventories`.

.PARAMETER AssessmentCacheDirectory
Specifies the external directory that stores validated source-assessment cache entries. Defaults to `%LOCALAPPDATA%\hosted-new-workbench\assessment-cache`.

.PARAMETER ReconciliationCacheDirectory
Specifies the external directory that stores validated hierarchical reconciliation cache entries. Defaults to `%LOCALAPPDATA%\hosted-new-workbench\reconciliation-cache`.

.PARAMETER AssessmentResumeDirectory
Specifies an exact-authority retained source-assessment run to resume during an ordinary rebuild.

.PARAMETER MaxRetries
Specifies how many times a failed evaluator batch may be retried.

.PARAMETER MaxParallelBatches
Specifies the maximum number of evaluator batches or shards that may run concurrently.

.PARAMETER EvaluatorCommand
Specifies the Copilot evaluator executable.

.PARAMETER Rebuild
Collects current sources and rebuilds the staged Workbench artifacts while reusing compatible cache entries.

.PARAMETER Force
Requires Rebuild and bypasses assessment and reconciliation cache reads while still persisting validated replacements.

.PARAMETER SkipGitHubAuthorization
Skips authenticated GitHub identity and fork authorization for supported local diagnostics.

.PARAMETER StageOnly
Stages validated assets and artifacts without starting the local server.

.PARAMETER NoLaunch
Starts the local server without opening a browser.

.PARAMETER OutputFormat
Selects human-readable text or machine-readable JSON output.

.PARAMETER Help
Displays curated Hosted command help and exits without operational side effects.

.PARAMETER Detailed
Displays curated Hosted command help and exits without operational side effects.

.EXAMPLE
pwsh -NoProfile -File ./hosted_copilot/NewTools/Start-RuleWorkbench.ps1
Reopens saved SQL working data without requiring staged display or Rule Issues artifacts.

.EXAMPLE
pwsh -NoProfile -File ./hosted_copilot/NewTools/Start-RuleWorkbench.ps1 -Rebuild
Collects current sources and rebuilds while reusing compatible semantic caches.

.EXAMPLE
pwsh -NoProfile -File ./hosted_copilot/NewTools/Start-RuleWorkbench.ps1 -Rebuild -Force
Performs a complete uncached assessment and reconciliation rebuild.

.NOTES
Ordinary launch performs no source collection or semantic evaluation. Site, inventory, and cache directories must remain outside the source repository.

.LINK
https://github.com/WodansSon/terraform-azurerm-ai-assisted-development/blob/main/hosted_copilot/NewTools/README.md
#>
[CmdletBinding(DefaultParameterSetName = 'Default')]
param(
    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [string]$DisplaySourceDirectory,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [ValidateRange(1024, 65535)]
    [int]$Port = 43157,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [ValidateRange(1, 2147483647)]
    [int]$OwnerProcessId,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [string]$SiteDirectory = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'hosted-new-workbench/site'),

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [string]$WorkingDatabasePath = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'hosted-new-workbench/working.sqlite'),

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [string]$InventoryDirectory = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'terraform-azurerm-ai-assisted-development/hosted-new-rule-intake/inventories'),

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [string]$AssessmentCacheDirectory = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'hosted-new-workbench/assessment-cache'),

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [string]$ReconciliationCacheDirectory = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'hosted-new-workbench/reconciliation-cache'),

    [Parameter(ParameterSetName = 'Default')]
    [string]$AssessmentResumeDirectory,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [ValidateRange(0, 3)]
    [int]$MaxRetries = 1,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [ValidateRange(1, 8)]
    [int]$MaxParallelBatches = 3,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [string]$EvaluatorCommand = 'copilot',

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [switch]$Rebuild,

    [Parameter(Mandatory, ParameterSetName = 'Force')]
    [switch]$Force,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [switch]$SkipGitHubAuthorization,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [switch]$StageOnly,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [switch]$NoLaunch,

    [Parameter(ParameterSetName = 'Default')]
    [Parameter(ParameterSetName = 'Force')]
    [ValidateSet('Text', 'Json')]
    [string]$OutputFormat = 'Text',

    [Parameter(Mandatory, ParameterSetName = 'Help')]
    [Alias('h')]
    [switch]$Help,

    [Parameter(Mandatory, ParameterSetName = 'Detailed')]
    [switch]$Detailed
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$commandHelpModulePath = Join-Path $PSScriptRoot 'modules/shared/HostedCommandHelp.psm1'
Import-Module -Name $commandHelpModulePath -Force
if ($Help -or $Detailed) {
    $helpParameterGroups = [ordered]@{
        'Workflow Options' = @('Rebuild', 'Force', 'StageOnly', 'NoLaunch')
        'Server And Output' = @('Port', 'OwnerProcessId', 'OutputFormat')
        'Evaluation' = @('MaxRetries', 'MaxParallelBatches', 'EvaluatorCommand')
        'Storage And Recovery' = @('SiteDirectory', 'WorkingDatabasePath', 'DisplaySourceDirectory', 'InventoryDirectory', 'AssessmentCacheDirectory', 'ReconciliationCacheDirectory', 'AssessmentResumeDirectory')
        'Authorization' = @('SkipGitHubAuthorization')
    }
    Show-HostedCommandHelp -ScriptPath $PSCommandPath -DisplayName 'New Hosted Rule Workbench Help' -ParameterGroups $helpParameterGroups
    return
}
if ($Force -and -not $Rebuild) {
    throw 'Force requires Rebuild.'
}

try {
    $workbenchConfiguration = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'config/workbench.json') -Raw | ConvertFrom-Json
    $requirements = $workbenchConfiguration.prerequisites
    foreach ($field in @('powerShellMinimumVersion', 'nodeMinimumVersion', 'gitHubCliMinimumVersion')) {
        if ($requirements.$field -isnot [string] -or $requirements.$field -cnotmatch '^\d{1,6}\.\d{1,6}\.\d{1,6}$') {
            throw 'Invalid minimum version'
        }
    }
}
catch { throw 'Workbench prerequisite configuration is missing or invalid; restore prerequisites in config/workbench.json' }
if ($PSVersionTable.PSVersion -lt [version]$requirements.powerShellMinimumVersion) {
    throw "PowerShell $($requirements.powerShellMinimumVersion) or newer is required; found $($PSVersionTable.PSVersion). Relaunch with a supported pwsh."
}

$validationOutputModulePath = Join-Path $PSScriptRoot 'modules/shared/ValidationOutput.psm1'
$hostedToolkitHelpersModulePath = Join-Path $PSScriptRoot 'modules/shared/HostedToolkit.Helpers.psm1'
$sourceEvidenceModulePath = Join-Path $PSScriptRoot 'modules/shared/SourceEvidenceValidation.psm1'
$workbenchGitHubContextModulePath = Join-Path $PSScriptRoot 'modules/workbench/Workbench.GitHubContext.psm1'
Import-Module -Name $validationOutputModulePath -Force
Import-Module -Name $sourceEvidenceModulePath -Force
Import-Module -Name $workbenchGitHubContextModulePath -Force
Import-Module -Name $hostedToolkitHelpersModulePath -Force
Import-Module (Join-Path $PSScriptRoot 'modules/shared/HostedCli.psm1') -Force

Import-Module (Join-Path $PSScriptRoot 'modules/workbench/WorkingStore.psm1') -Force
$resolvedWorkingDatabasePath = [IO.Path]::GetFullPath($WorkingDatabasePath)
$configuredProfiles = $null
$repositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$workbenchSource = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../NewWorkbench'))
$sharedWorkbenchSource = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../workbench'))
$workbenchIconSource = Join-Path $sharedWorkbenchSource 'sprite'
$catalogRoot = Join-Path $PSScriptRoot '../copilot-rule-catalog'
$hostedCatalogPath = Join-Path $catalogRoot 'instruction-catalog.json'
$protectedRulesPath = Join-Path $catalogRoot 'protected-rules.json'
$displaySchemaPath = Join-Path $catalogRoot '../NewContracts/workbench/workbench-display-v4.schema.json'
$ruleIssuesSchemaPath = Join-Path $catalogRoot '../NewContracts/workbench/workbench-rule-issues-v4.schema.json'
$sourceDefinitionRoot = Join-Path $PSScriptRoot '../NewCopilotRuleCatalog/source-definitions'
$sourceDefinitionSetPath = Join-Path $sourceDefinitionRoot 'source-definition-set.json'
$inventoryCollectorPath = Join-Path $PSScriptRoot 'internal/collection/New-SourceInventory.ps1'
$sourceAssessmentPath = Join-Path $PSScriptRoot 'internal/assessment/Invoke-SourceAssessment.ps1'
$assessmentReconciliationPath = Join-Path $PSScriptRoot 'internal/reconciliation/Invoke-AssessmentReconciliation.ps1'
$ruleIssuesExporterPath = Join-Path $PSScriptRoot 'internal/reconciliation/Export-WorkbenchRuleIssues.ps1'
$guidanceCapacityPath = Join-Path $PSScriptRoot 'internal/workbench/Get-GuidanceCapacity.ps1'
$resolvedSiteDirectory = [IO.Path]::GetFullPath($SiteDirectory)
$resolvedAssessmentCacheDirectory = [IO.Path]::GetFullPath($AssessmentCacheDirectory)
$resolvedReconciliationCacheDirectory = [IO.Path]::GetFullPath($ReconciliationCacheDirectory)
$resolvedAssessmentResumeDirectory = if ([string]::IsNullOrWhiteSpace($AssessmentResumeDirectory)) { $null } else { [IO.Path]::GetFullPath($AssessmentResumeDirectory) }
$assessmentRecoveryMode = if ($null -eq $resolvedAssessmentResumeDirectory) { 'NONE' } else { 'EXPLICIT' }
$cacheMode = if ($Force) { 'FORCE-REFRESH' } else { 'REUSE' }
$repositoryPrefix = $repositoryRoot.TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
if ($resolvedWorkingDatabasePath.StartsWith($repositoryPrefix, [StringComparison]::OrdinalIgnoreCase) -or
    $resolvedWorkingDatabasePath.Equals($repositoryRoot, [StringComparison]::OrdinalIgnoreCase) -or
    $resolvedWorkingDatabasePath.Equals($resolvedSiteDirectory, [StringComparison]::OrdinalIgnoreCase) -or
    $resolvedWorkingDatabasePath.StartsWith($resolvedSiteDirectory.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'WorkingDatabasePath must remain outside the source repository and the publicly served site'
}
for ($ancestor = [IO.DirectoryInfo]::new([IO.Path]::GetDirectoryName($resolvedWorkingDatabasePath)); $null -ne $ancestor; $ancestor = $ancestor.Parent) {
    if ($ancestor.Exists -and ($ancestor.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'WorkingDatabasePath must not use links or junctions'
    }
}
if ($resolvedSiteDirectory.Equals($repositoryRoot, [StringComparison]::OrdinalIgnoreCase) -or $resolvedSiteDirectory.StartsWith($repositoryPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'SiteDirectory must be outside the source repository'
}
$siteAncestor = [IO.DirectoryInfo]::new($resolvedSiteDirectory)
while ($null -ne $siteAncestor) {
    if ($siteAncestor.Exists -and ($siteAncestor.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'SiteDirectory must not use links or junctions'
    }
    $siteAncestor = $siteAncestor.Parent
}
if ($resolvedAssessmentCacheDirectory.StartsWith($repositoryPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'AssessmentCacheDirectory must be outside the source repository'
}
if ($resolvedReconciliationCacheDirectory.StartsWith($repositoryPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'ReconciliationCacheDirectory must be outside the source repository'
}
foreach ($requiredPath in @($workbenchSource, $workbenchIconSource, $hostedCatalogPath, $protectedRulesPath, $displaySchemaPath, $ruleIssuesSchemaPath, $sourceDefinitionSetPath, $inventoryCollectorPath, $sourceAssessmentPath, $assessmentReconciliationPath, $ruleIssuesExporterPath, $guidanceCapacityPath)) {
    if (-not (Test-Path -LiteralPath $requiredPath)) {
        throw "Required Workbench source was not found: $requiredPath"
    }
}
if ($OutputFormat -eq 'Text') { Write-ValidationSectionHeader -Title 'Prerequisites' | Write-Host }

function Get-WorkbenchPrerequisiteVersion {
    param([string]$Command, [string]$Minimum, [string]$Pattern)

    $application = Get-Command $Command -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $application) { throw "$Command $Minimum or newer is required but was not found. Install it and add it to PATH." }
    $PSNativeCommandUseErrorActionPreference = $false
    $lines = @(& $application.Source --version 2>$null)
    if ($LASTEXITCODE -ne 0 -or -not $lines.Count -or $lines[0] -cnotmatch $Pattern) {
        throw "$Command --version did not return a usable version. Repair the installation or PATH."
    }
    $version = $Matches.version
    if ([version]$version -lt [version]$Minimum) { throw "$Command $Minimum or newer is required; found $version. Upgrade $Command." }
    return $version
}

function Test-WorkbenchNodeRuntime {
    param([string]$NodeVersion)

    $nodePath = (Get-Command node -CommandType Application | Select-Object -First 1).Source
    $runtimeProbe = @'
import { pathToFileURL } from 'node:url';
try {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(':memory:');
    if (db.prepare('SELECT 1 AS ok').get().ok !== 1) throw Error();
    db.close();
} catch { process.exit(2); }
try {
    const { createWorkbenchValidator } = await import(pathToFileURL(process.argv[1]));
    const valid = createWorkbenchValidator().compile({ type: 'string', format: 'date' });
    if (!valid('2024-01-01') || valid('not-a-date')) throw Error();
} catch { process.exit(3); }
'@
    $PSNativeCommandUseErrorActionPreference = $false
    $null = & $nodePath --input-type=module --eval $runtimeProbe (Join-Path $PSScriptRoot 'internal/workbench/WorkbenchRuntime.mjs') 2>$null
    switch ($LASTEXITCODE) {
        0 { }
        2 { throw "Node $NodeVersion cannot run an in-memory node:sqlite query. Install Node with working built-in SQLite; a sqlite3 executable is not used." }
        3 { throw 'Workbench runtime validation could not load or use ajv and ajv-formats. Restore the locked dependencies with npm ci --prefix hosted_copilot/tools/npm --ignore-scripts --no-audit --no-fund.' }
        default { throw "Node $NodeVersion failed to execute the Workbench runtime probe. Check the Node installation and PATH." }
    }
}

$nodeVersion = Get-WorkbenchPrerequisiteVersion node $requirements.nodeMinimumVersion '^v(?<version>\d+\.\d+\.\d+)$'
Test-WorkbenchNodeRuntime -NodeVersion $nodeVersion
$ghVersion = Get-WorkbenchPrerequisiteVersion gh $requirements.gitHubCliMinimumVersion '^gh version (?<version>\d+\.\d+\.\d+)(?:\s|$)'
if ($Rebuild) {
    Import-Module (Join-Path $PSScriptRoot 'modules/shared/HostedGitHub.Helpers.psm1')
    $owner, $name = $workbenchConfiguration.adoption.reviewUpstream.Split('/')
    try {
        $access = Invoke-HostedGitHubGraphQL -Request @{
            query = 'query($owner:String!,$name:String!){repository(owner:$owner,name:$name){__typename}}'
            variables = @{ owner = $owner; name = $name }
        }
        if ($access.data.repository.__typename -cne 'Repository' -or $access.PSObject.Properties['errors']) { throw 'Repository read not confirmed' }
    }
    catch { throw 'Rebuild requires authenticated GitHub GraphQL read access to the upstream repository. Check network access and sign in with gh or configure the source collection token.' }
}
$githubContext = Get-HostedWorkbenchGitHubContext -RepositoryRoot $repositoryRoot -SkipGitHubAuthorization:$SkipGitHubAuthorization
if ($OutputFormat -eq 'Text') {
    Format-ValidationStatusLine -Status passed -Name 'PowerShell' -Detail "$($PSVersionTable.PSVersion)" | Write-Host
    Format-ValidationStatusLine -Status passed -Name 'Node' -Detail "$nodeVersion; in-memory SQLite and runtime packages verified" | Write-Host
    $githubAccess = if ($SkipGitHubAuthorization) { 'skipped' } else { $githubContext.maintainerIdentity.status }
    Format-ValidationStatusLine -Status passed -Name 'GitHub CLI' -Detail "$ghVersion; CODEOWNER authorization: $githubAccess" | Write-Host
}
$cliLaunch = Resolve-HostedCliLaunch -EvaluatorCommand $EvaluatorCommand
$startupModels = Update-WorkbenchStartupModelConfiguration -DatabasePath $resolvedWorkingDatabasePath -Launch $cliLaunch -ValidateOnly:$StageOnly
$profiles = $startupModels.configuration.effectiveProfiles
$configuredProfiles = [ordered]@{}
foreach ($entry in $profiles.PSObject.Properties) { $configuredProfiles[$entry.Name] = $entry.Value }
$defaultProfile = Resolve-HostedLlmProfile -Profile default -Profiles $configuredProfiles
$Model = $defaultProfile.model
$AssessmentReasoningEffort = $defaultProfile.reasoningEffort
$cliAvailability = $startupModels.availability
$EvaluatorCommand = $cliLaunch.commandPath
if ($OutputFormat -eq 'Text') {
    Format-ValidationStatusLine -Status passed -Name 'Copilot CLI' -Detail "$($cliAvailability.version); protocol $($cliAvailability.protocolVersion); authenticated; $($cliAvailability.catalogEntryCount) catalog entries" | Write-Host
    Write-ValidationSectionHeader -Title 'LLM Availability' | Write-Host
    foreach ($name in $startupModels.resetProfiles) {
        Write-Warning "Chat profile '$name' reset in SQL to inherit default; its saved model/effort pair is unavailable"
    }
    foreach ($entry in $profiles.PSObject.Properties) {
        Format-ValidationStatusLine -Status 'passed' -Name $entry.Name -Detail "$($entry.Value.model)/$($entry.Value.reasoningEffort); CLI $($cliAvailability.version)" | Write-Host
    }
    Write-ValidationSectionHeader -Title 'LLM Discovery' | Write-Host
    $modelNameWidth = Get-ValidationNameWidth -Names $cliAvailability.models.model -MinimumWidth 30
    $displayModels = [Collections.Generic.List[object]]::new($cliAvailability.models)
    $displayModels.Sort([Comparison[object]]{
        param($left, $right)
        [string]::CompareOrdinal($left.model, $right.model)
    })
    foreach ($choice in $displayModels) {
        Format-ValidationStatusLine -Status 'found' -Name $choice.model -NameWidth $modelNameWidth -Detail "$($choice.reasoningEfforts -join '/'); CLI $($cliAvailability.version)" | Write-Host
    }
}

if (-not (Test-Path -LiteralPath $resolvedSiteDirectory -PathType Container)) {
    New-Item -ItemType Directory -Path $resolvedSiteDirectory -Force | Out-Null
}

$ownedAssetNames = @('index.html', 'app.js', 'hierarchical-view.js', 'statusbar.js', 'styles.css')
foreach ($assetName in $ownedAssetNames) {
    Copy-Item -LiteralPath (Join-Path $workbenchSource $assetName) -Destination (Join-Path $resolvedSiteDirectory $assetName) -Force
}
foreach ($assetName in @('favicon.svg', 'assistance-waiting-phrases.json', 'llm-brands.json')) {
    Copy-Item -LiteralPath (Join-Path $sharedWorkbenchSource $assetName) -Destination (Join-Path $resolvedSiteDirectory $assetName) -Force
}
. (Join-Path $PSScriptRoot '../tools/internal/icons/WorkbenchIconAssets.ps1')
$stagedIconDirectory = Join-Path $resolvedSiteDirectory 'sprite'
Copy-WorkbenchRuntimeIconAssets -IconRoot $workbenchIconSource -Destination $stagedIconDirectory

$legacyIconDirectory = Join-Path $resolvedSiteDirectory 'icons'
if (Test-Path -LiteralPath $legacyIconDirectory) {
    $legacyIconItem = Get-Item -LiteralPath $legacyIconDirectory -Force
    if (-not $legacyIconItem.PSIsContainer -or ($legacyIconItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -or @(Get-ChildItem -LiteralPath $legacyIconDirectory -Recurse -Force -Attributes ReparsePoint).Count) {
        throw 'Legacy staged icons must not contain links or junctions'
    }
    Remove-Item -LiteralPath $legacyIconDirectory -Recurse -Force
}

$shutdownTokenBytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Fill($shutdownTokenBytes)
$shutdownToken = [Convert]::ToHexString($shutdownTokenBytes).ToLowerInvariant()
$operationTokenBytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Fill($operationTokenBytes)
$operationToken = [Convert]::ToHexString($operationTokenBytes).ToLowerInvariant()
$maintainerIdentity = $githubContext.maintainerIdentity
$targetRepository = $githubContext.targetRepository
$shutdownConfig = [ordered]@{
    shutdownToken = $shutdownToken
    operationToken = $operationToken
    maintainerIdentity = $maintainerIdentity
    targetRepository = $targetRepository
} | ConvertTo-Json -Compress
[IO.File]::WriteAllText((Join-Path $resolvedSiteDirectory 'shutdown-config.js'), "globalThis.__HOSTED_RULE_WORKBENCH__ = $shutdownConfig;`n", [Text.UTF8Encoding]::new($false))
$bootstrapConfig = $shutdownConfig | ConvertFrom-Json
$bootstrapConfig | Add-Member -NotePropertyName workingStorage -NotePropertyValue 'sqlite'

$stagedDisplayPath = Join-Path $resolvedSiteDirectory 'workbench-display.json'
$stagedRuleIssuesPath = Join-Path $resolvedSiteDirectory 'workbench-rule-issues.json'
$sqlRuntimeData = $null
$assessmentResult = $null
$ruleIssuesResult = $null
$script:workbenchPhase = 'INITIALIZATION'
$workbenchStages = [Collections.Generic.List[object]]::new()
$workbenchStages.Add([pscustomobject]@{ status = 'passed'; name = 'PREREQUISITES' })
$workbenchStages.Add([pscustomobject]@{ status = 'passed'; name = 'LLM AVAILABILITY' })

function Complete-WorkbenchStage {
    param([Parameter(Mandatory = $true)][string]$Name)

    $script:workbenchStages.Add([pscustomobject]@{ status = 'passed'; name = $Name })
}

function Copy-FileAtomically {
    param(
        [Parameter(Mandatory = $true)][string]$SourcePath,
        [Parameter(Mandatory = $true)][string]$DestinationPath
    )

    $directory = Split-Path -Parent $DestinationPath
    if (-not (Test-Path -LiteralPath $directory -PathType Container)) {
        $null = New-Item -ItemType Directory -Path $directory -Force
    }
    $temporaryPath = Join-Path $directory ('.' + [IO.Path]::GetFileName($DestinationPath) + '.' + [guid]::NewGuid().ToString('N') + '.tmp')
    try {
        [IO.File]::WriteAllBytes($temporaryPath, [IO.File]::ReadAllBytes($SourcePath))
        [IO.File]::Move($temporaryPath, $DestinationPath, $true)
    }
    finally {
        Remove-Item -LiteralPath $temporaryPath -Force -ErrorAction SilentlyContinue
    }
}

function Read-StagedWorkbenchDisplay {
    $script:workbenchPhase = 'EXISTING DISPLAY VALIDATION'
    if ($DisplaySourceDirectory -and
        -not (Test-Path -LiteralPath $stagedDisplayPath) -and -not (Test-Path -LiteralPath $stagedRuleIssuesPath)) {
        $sourceDisplay = Join-Path $DisplaySourceDirectory 'workbench-display.json'
        $sourceIssues = Join-Path $DisplaySourceDirectory 'workbench-rule-issues.json'
        if (-not (Test-Path -LiteralPath $sourceDisplay -PathType Leaf) -or -not (Test-Path -LiteralPath $sourceIssues -PathType Leaf)) {
            throw 'DisplaySourceDirectory must contain both existing Workbench display artifacts'
        }
        Copy-Item -LiteralPath $sourceDisplay -Destination $stagedDisplayPath
        Copy-Item -LiteralPath $sourceIssues -Destination $stagedRuleIssuesPath
    }
    if (-not (Test-Path -LiteralPath $stagedDisplayPath -PathType Leaf) -or -not (Test-Path -LiteralPath $stagedRuleIssuesPath -PathType Leaf)) {
        throw "A complete staged Workbench display was not found in $resolvedSiteDirectory. Run Start-RuleWorkbench.ps1 -Rebuild to create one."
    }
    $stagedDisplayContent = Get-Content -LiteralPath $stagedDisplayPath -Raw
    $stagedRuleIssuesContent = Get-Content -LiteralPath $stagedRuleIssuesPath -Raw
    if (-not ($stagedDisplayContent | Test-Json -SchemaFile $displaySchemaPath -ErrorAction Stop)) {
        throw 'Staged Workbench display does not satisfy its schema'
    }
    if (-not ($stagedRuleIssuesContent | Test-Json -SchemaFile $ruleIssuesSchemaPath -ErrorAction Stop)) {
        throw 'Staged Workbench Rule Issues do not satisfy their schema'
    }
    $validatedDisplay = $stagedDisplayContent | ConvertFrom-Json -DateKind String
    $validatedRuleIssues = $stagedRuleIssuesContent | ConvertFrom-Json -DateKind String
    $displaySourceFiles = @($validatedDisplay.sourceFiles | ForEach-Object { "$($_.sourceDefinitionId)`0$($_.sourceId)`0$($_.contentSha256)" } | Sort-Object -CaseSensitive)
    $ruleIssueSourceFiles = @($validatedRuleIssues.sourceFiles | ForEach-Object { "$($_.sourceDefinitionId)`0$($_.sourceId)`0$($_.contentSha256)" } | Sort-Object -CaseSensitive)
    if (@(Compare-Object $displaySourceFiles $ruleIssueSourceFiles -SyncWindow 0).Count -ne 0) {
        throw 'Staged Workbench display and Rule Issues source files do not match'
    }
    Complete-WorkbenchStage -Name $script:workbenchPhase
    return $validatedDisplay
}

function Update-StagedDisplay {
    if ($Rebuild) {
        $display = Invoke-WorkbenchRebuild
        $context = Get-WorkbenchStoreContext -CatalogPath $hostedCatalogPath -ProtectedRulesPath $protectedRulesPath `
            -DisplayPath $stagedDisplayPath -RuleIssuesPath $stagedRuleIssuesPath -DatabasePath $resolvedWorkingDatabasePath
        try {
            $null = Invoke-WorkbenchWorkingStore -DatabasePath $resolvedWorkingDatabasePath -Operation 'load-workbench' -Context $context
        }
        catch {
            if ($_.Exception.GetBaseException().Data['WorkingStoreCode'] -cne 'not-initialized') { throw }
        }
        return $display
    }
    try {
        $script:workbenchPhase = 'SQL WORKING DATA VALIDATION'
        $script:sqlRuntimeData = Invoke-WorkbenchWorkingStore -DatabasePath $resolvedWorkingDatabasePath -Operation runtime-summary -Arguments @{ repositoryRoot = $repositoryRoot }
        Complete-WorkbenchStage -Name $script:workbenchPhase
        return
    }
    catch {
        if ($_.Exception.GetBaseException().Data['WorkingStoreCode'] -cne 'not-initialized') { throw }
    }
    return Read-StagedWorkbenchDisplay
}

function Invoke-WorkbenchRebuild {
    if (-not $Rebuild) {
        throw 'Source collection and assessment require an explicit -Rebuild request.'
    }

    $runDirectory = Join-Path ([IO.Path]::GetTempPath()) ('hosted-rule-workbench/run-' + [guid]::NewGuid().ToString('N'))
    $currentInventoryDirectory = Join-Path $runDirectory 'inventories'
    $null = New-Item -ItemType Directory -Path $currentInventoryDirectory -Force
    try {
        if ($OutputFormat -eq 'Text') {
            Write-ValidationSectionHeader -Title 'Source Collection' | Write-Host
        }
        $script:workbenchPhase = 'SOURCE COLLECTION'
        $sourceDefinitionSet = Get-Content -LiteralPath $sourceDefinitionSetPath -Raw | ConvertFrom-Json
        $currentInventoryPaths = [Collections.Generic.List[string]]::new()
        $priorInventoryPaths = [Collections.Generic.List[string]]::new()
        foreach ($sourceDefinitionId in @($sourceDefinitionSet.sourceDefinitionIds)) {
            $inventoryPath = Join-Path $currentInventoryDirectory "$sourceDefinitionId.json"
            if ($OutputFormat -eq 'Text') {
                Write-Host (Format-ValidationStatusLine -Status 'running' -Name "source-collection/$sourceDefinitionId" -Detail 'Building current source inventory' -NameWidth 42)
            }
            $collectionOutput = @(& $inventoryCollectorPath -RepositoryRoot $repositoryRoot -SourceDefinitionPath (Join-Path $sourceDefinitionRoot "$sourceDefinitionId.json") -OutputPath $inventoryPath -OutputFormat Json 2>&1)
            $collectionSucceeded = $?
            if (-not $collectionSucceeded) {
                throw "Source inventory collection failed for $sourceDefinitionId`: $(($collectionOutput | Out-String).Trim())"
            }
            if ($OutputFormat -eq 'Text') {
                Write-Host (Format-ValidationStatusLine -Status 'passed' -Name "source-collection/$sourceDefinitionId" -Detail 'Current source inventory built' -NameWidth 42)
            }
            $currentInventoryPaths.Add($inventoryPath)
            $priorInventoryPath = Join-Path ([IO.Path]::GetFullPath($InventoryDirectory)) "$sourceDefinitionId.json"
            if (Test-Path -LiteralPath $priorInventoryPath -PathType Leaf) {
                $priorInventoryPaths.Add($priorInventoryPath)
            }
        }
        Complete-WorkbenchStage -Name $script:workbenchPhase

            $assessmentSetPath = Join-Path $runDirectory 'assessment-set.json'
            $script:workbenchPhase = 'SOURCE ASSESSMENT'
            if ($OutputFormat -eq 'Text') {
                Write-ValidationSectionHeader -Title 'Source Assessment' | Write-Host
            }
            $assessmentParameters = @{
                RepositoryRoot = $repositoryRoot
                InventoryPaths = $currentInventoryPaths.ToArray()
                PriorInventoryPaths = $priorInventoryPaths.ToArray()
                OutputPath = $assessmentSetPath
                EvaluatorCommand = $EvaluatorCommand
                Model = $Model
                ReasoningEffort = $AssessmentReasoningEffort
                MaxRetries = $MaxRetries
                MaxParallelBatches = $MaxParallelBatches
                CacheDirectory = $resolvedAssessmentCacheDirectory
                ShowProgress = $OutputFormat -eq 'Text'
                OutputFormat = 'Json'
            }
            if ($null -ne $resolvedAssessmentResumeDirectory) {
                $assessmentParameters.ResumeRunDirectory = $resolvedAssessmentResumeDirectory
            }
            if ($Force) {
                $assessmentParameters.Force = $true
            }
            $assessmentOutput = @(& $sourceAssessmentPath @assessmentParameters 2>&1)
            $assessmentSucceeded = $?
            if (-not $assessmentSucceeded) {
                throw "Source assessment failed: $(($assessmentOutput | Out-String).Trim())"
            }
            $script:assessmentResult = ($assessmentOutput | Out-String) | ConvertFrom-Json
            Complete-WorkbenchStage -Name $script:workbenchPhase

            $capacityPath = Join-Path $runDirectory 'guidance-capacity.json'
            $script:workbenchPhase = 'HOSTED GUIDANCE TOKEN CAPACITY'
            if ($OutputFormat -eq 'Text') {
                Write-ValidationSectionHeader -Title 'Hosted Guidance Token Capacity' | Write-Host
                Write-Host (Format-ValidationStatusLine -Status 'running' -Name 'guidance-capacity' -Detail 'Checking token usage and safety headroom' -NameWidth 42)
            }
            $capacityOutput = @(& $guidanceCapacityPath -HostedRoot (Join-Path $repositoryRoot 'hosted_copilot') -OutputFormat Json 2>&1)
            $capacitySucceeded = $?
            if (-not $capacitySucceeded) {
                throw "Guidance capacity calculation failed: $(($capacityOutput | Out-String).Trim())"
            }
            $capacityContent = ($capacityOutput | Out-String).Trim()
            [IO.File]::WriteAllText($capacityPath, ($capacityContent + "`n"), [Text.UTF8Encoding]::new($false))
            if ($OutputFormat -eq 'Text') {
                $capacityResult = $capacityContent | ConvertFrom-Json -DateKind String
                $guidanceFileCount = @($capacityResult.reports | Where-Object { [string]$_.kind -ceq 'file' }).Count
                $combinedScopeCount = @($capacityResult.reports | Where-Object { [string]$_.kind -ceq 'combined' }).Count
                Write-Host (Format-ValidationStatusLine -Status 'passed' -Name 'guidance-capacity' -Detail ("{0} guidance files and {1} combined scopes fit within safety-adjusted token limits" -f $guidanceFileCount, $combinedScopeCount) -NameWidth 42)
            }
            Complete-WorkbenchStage -Name $script:workbenchPhase

            $script:workbenchPhase = 'ASSESSMENT RECONCILIATION'
            $reconciledDisplayPath = Join-Path $runDirectory 'workbench-display.json'
            $reconciliationParameters = @{
                RepositoryRoot = $repositoryRoot
                AssessmentBaselinePath = $assessmentSetPath
                InventoryPaths = $currentInventoryPaths.ToArray()
                GuidanceCapacityPath = $capacityPath
                OutputPath = $reconciledDisplayPath
                EvaluatorCommand = $EvaluatorCommand
                Model = $Model
                ReasoningEffort = $AssessmentReasoningEffort
                MaxRetries = $MaxRetries
                MaxParallelBatches = $MaxParallelBatches
                CacheDirectory = $resolvedReconciliationCacheDirectory
                OutputFormat = 'Json'
            }
            if ($Force) {
                $reconciliationParameters.Force = $true
            }
            $reconciliationOutput = @(& $assessmentReconciliationPath @reconciliationParameters 2>&1)
            $reconciliationSucceeded = $?
            if (-not $reconciliationSucceeded) {
                throw "Assessment reconciliation failed: $(($reconciliationOutput | Out-String).Trim())"
            }
            $reconciledDisplayContent = Get-Content -LiteralPath $reconciledDisplayPath -Raw
            if (-not ($reconciledDisplayContent | Test-Json -SchemaFile $displaySchemaPath -ErrorAction Stop)) {
                throw 'Reconciled Workbench display does not satisfy its schema'
            }
            Complete-WorkbenchStage -Name $script:workbenchPhase
            $script:workbenchPhase = 'CANDIDATE PROJECTION'
            Complete-WorkbenchStage -Name $script:workbenchPhase

            $script:workbenchPhase = 'RULE ISSUE ADJUDICATION'
            if ($OutputFormat -eq 'Text') {
                Write-ValidationSectionHeader -Title 'Rule Issue Adjudication' | Write-Host
            }
            $reconciledRuleIssuesPath = Join-Path $runDirectory 'workbench-rule-issues.json'
            $ruleIssuesParameters = @{
                RepositoryRoot = $repositoryRoot
                DisplayPath = $reconciledDisplayPath
                OutputPath = $reconciledRuleIssuesPath
                DisplaySchemaPath = $displaySchemaPath
                RuleIssuesSchemaPath = $ruleIssuesSchemaPath
                EvaluatorCommand = $EvaluatorCommand
                Model = $Model
                ReasoningEffort = $AssessmentReasoningEffort
                MaxRetries = $MaxRetries
                MaxParallelShards = $MaxParallelBatches
                OutputFormat = 'Json'
                ShowProgress = $OutputFormat -eq 'Text'
            }
            $ruleIssuesStopwatch = [Diagnostics.Stopwatch]::StartNew()
            $ruleIssuesOutput = @(& $ruleIssuesExporterPath @ruleIssuesParameters 2>&1)
            $ruleIssuesSucceeded = $?
            if (-not $ruleIssuesSucceeded) {
                throw "Rule Issues export failed: $(($ruleIssuesOutput | Out-String).Trim())"
            }
            $script:ruleIssuesResult = ($ruleIssuesOutput | Out-String) | ConvertFrom-Json
            $reconciledRuleIssuesContent = Get-Content -LiteralPath $reconciledRuleIssuesPath -Raw
            if (-not ($reconciledRuleIssuesContent | Test-Json -SchemaFile $ruleIssuesSchemaPath -ErrorAction Stop)) {
                throw 'Reconciled Workbench Rule Issues do not satisfy their schema'
            }
            $reconciledDisplay = $reconciledDisplayContent | ConvertFrom-Json -DateKind String
            $reconciledRuleIssues = $reconciledRuleIssuesContent | ConvertFrom-Json -DateKind String
            $displaySourceFiles = @($reconciledDisplay.sourceFiles | ForEach-Object { "$($_.sourceDefinitionId)`0$($_.sourceId)`0$($_.contentSha256)" } | Sort-Object -CaseSensitive)
            $ruleIssueSourceFiles = @($reconciledRuleIssues.sourceFiles | ForEach-Object { "$($_.sourceDefinitionId)`0$($_.sourceId)`0$($_.contentSha256)" } | Sort-Object -CaseSensitive)
            if (@(Compare-Object $displaySourceFiles $ruleIssueSourceFiles -SyncWindow 0).Count -ne 0) {
                throw 'Workbench display and Rule Issues source files do not match'
            }
            $ruleIssuesStopwatch.Stop()
            if ($OutputFormat -eq 'Text') {
                Write-ValidationSectionHeader -Title 'Rule Issue Adjudication Summary' | Write-Host
                Write-Host ("  {0,-17}: {1} grouped" -f 'Rule Issues', @($reconciledRuleIssues.issues).Count)
                Write-Host ("  {0,-17}: {1} total | {2} cached | {3} evaluated" -f 'Batches', [int]$ruleIssuesResult.componentCount, [int]$ruleIssuesResult.cachedComponentCount, [int]$ruleIssuesResult.evaluatedComponentCount)
                Write-Host ("  {0,-17}: {1}" -f 'Elapsed', (Format-ElapsedDuration -Milliseconds ([long]$ruleIssuesStopwatch.ElapsedMilliseconds)))
            }
            Complete-WorkbenchStage -Name $script:workbenchPhase

            $script:workbenchPhase = 'WORKBENCH DISPLAY'
            if ($OutputFormat -eq 'Text') {
                Write-ValidationSectionHeader -Title 'Workbench UI Artifact Publication' | Write-Host
                Write-Host ("  {0,-17}: {1} total" -f 'Artifacts', 2)
                Write-Host ''
                Write-Host (Format-ValidationStatusLine -Status 'running' -Name 'NewWorkbench/display' -Detail 'Validating and publishing Workbench artifacts' -NameWidth 42)
            }
            $publicationStopwatch = [Diagnostics.Stopwatch]::StartNew()
            if (-not ($reconciledDisplayContent | Test-Json -SchemaFile $displaySchemaPath -ErrorAction Stop)) {
                throw 'Staged Workbench display does not satisfy its schema'
            }
            if (-not ($reconciledRuleIssuesContent | Test-Json -SchemaFile $ruleIssuesSchemaPath -ErrorAction Stop)) {
                throw 'Staged Workbench Rule Issues do not satisfy their schema'
            }
            foreach ($inventoryPath in $currentInventoryPaths) {
                Copy-FileAtomically -SourcePath $inventoryPath -DestinationPath (Join-Path ([IO.Path]::GetFullPath($InventoryDirectory)) ([IO.Path]::GetFileName($inventoryPath)))
            }
            Copy-FileAtomically -SourcePath $reconciledRuleIssuesPath -DestinationPath $stagedRuleIssuesPath
            Copy-FileAtomically -SourcePath $reconciledDisplayPath -DestinationPath $stagedDisplayPath
            $publicationStopwatch.Stop()
            if ($OutputFormat -eq 'Text') {
                Write-Host (Format-ValidationStatusLine -Status 'passed' -Name 'NewWorkbench/display' -Detail ("Candidate and Rule Issues artifacts published : [Elapsed: {0}]" -f (Format-ElapsedDuration -Milliseconds ([long]$publicationStopwatch.ElapsedMilliseconds))) -NameWidth 42)
            }
            Complete-WorkbenchStage -Name $script:workbenchPhase
        return ($reconciledDisplayContent | ConvertFrom-Json)
    }
    finally {
        Remove-Item -LiteralPath $runDirectory -Recurse -Force -ErrorAction SilentlyContinue
    }
}

if ($OutputFormat -eq 'Text') {
    Write-ValidationSectionHeader -Title 'New Hosted Rule Workbench'
    Write-ValidationSummary -Fields ([ordered]@{
        'Cache Directory' = $resolvedAssessmentCacheDirectory
        'Reconciliation Cache' = $resolvedReconciliationCacheDirectory
    })
}
try {
    $stagedDisplay = Update-StagedDisplay
}
catch {
    $failureMessage = ($_.Exception.Message -replace '\s+', ' ').Trim()
    $failure = [ordered]@{
        status = 'failed'
        phase = $script:workbenchPhase
        error = $failureMessage
        assessmentCacheDirectory = $resolvedAssessmentCacheDirectory
        reconciliationCacheDirectory = $resolvedReconciliationCacheDirectory
        assessmentResumeDirectory = $resolvedAssessmentResumeDirectory
        assessmentRecoveryMode = $assessmentRecoveryMode
        cacheMode = $cacheMode
    }
    if ($OutputFormat -eq 'Json') {
        $failure | ConvertTo-Json -Depth 5
    }
    else {
        $failureStages = @($workbenchStages.ToArray()) + @([pscustomobject]@{ status = 'failed'; name = $failure.phase })
        Write-ValidationSectionHeader -Title 'Workbench Summary'
        Write-ValidationSummary -Fields ([ordered]@{
            Status = 'FAILED'
            Stages = $failureStages.Count
            Passed = @($failureStages | Where-Object status -eq 'passed').Count
            Failed = 1
        })
        Write-ValidationSectionHeader -Title 'Workbench Stages'
        Write-ValidationTwoColumnTable -Rows $failureStages -FirstHeader 'Status' -FirstProperty 'status' -SecondHeader 'Stage' -SecondProperty 'name' -UppercaseFirst
        Write-ValidationSectionHeader -Title 'Failures'
        Write-Output ("  - {0}: {1}" -f $failure.phase, $failure.error)
        Complete-ValidationTextOutput
    }
    exit 1
}
$summary = $sqlRuntimeData
if ($null -eq $summary) {
    $issues = (Get-Content -LiteralPath $stagedRuleIssuesPath -Raw | ConvertFrom-Json -DateKind String).issues
    $summary = @{ candidateCount = $stagedDisplay.candidates.Count; issueCount = $issues.Count
        protectedIssueCount = @($issues | Where-Object { $_.protectedRuleIds.Count }).Count
        blockingIssueCount = @($issues | Where-Object blocking).Count; reconciliationStatus = $stagedDisplay.reconciliation.status
        capacityReportCount = $stagedDisplay.guidanceCapacity.reports.Count }
}
$url = "http://127.0.0.1:$Port/"
$result = [ordered]@{
    status = 'ready'
    url = $url
    siteDirectory = $resolvedSiteDirectory
    displayPath = if ($null -eq $sqlRuntimeData) { $stagedDisplayPath } else { $null }
    ruleIssuesPath = if ($null -eq $sqlRuntimeData) { $stagedRuleIssuesPath } else { $null }
    ruleIssueCount = $summary.issueCount
    protectedRuleIssueCount = $summary.protectedIssueCount
    blockingRuleIssueCount = $summary.blockingIssueCount
    assessmentCacheDirectory = $resolvedAssessmentCacheDirectory
    reconciliationCacheDirectory = $resolvedReconciliationCacheDirectory
    assessmentResumeDirectory = $resolvedAssessmentResumeDirectory
    assessmentRecoveryMode = $assessmentRecoveryMode
    cacheMode = $cacheMode
    discoveredCandidateCount = $summary.candidateCount
    evaluatedCandidateCount = $summary.candidateCount
    ruleCandidateCount = $summary.candidateCount
    reconciliationStatus = $summary.reconciliationStatus
    capacityReportCount = $summary.capacityReportCount
    assessment = $assessmentResult
    displayBuildMode = if ($Rebuild) { 'REBUILT_CURRENT_SOURCES' } elseif ($null -ne $sqlRuntimeData) { 'LOADED_SQL_WORKING_DATA' } else { 'REUSED_VALIDATED_DISPLAY' }
    startupModelResets = @($startupModels.resetProfiles)
    readOnly = $true
    allowedMethods = @('GET', 'HEAD', 'POST')
    shutdownEndpoint = 'POST /shutdown'
    relationshipEndpoint = 'POST /check-relationships'
    assistanceEndpoint = 'POST /assist-rule'
    serving = -not $StageOnly
}
$workbenchSummaryFields = [ordered]@{
    Status = 'PASSED'
    Mode = if ($StageOnly) { 'STAGE ONLY' } else { 'SERVER' }
    Stages = "{0}/{0} passed" -f $workbenchStages.Count
    Candidates = "{0} evaluated" -f $result.evaluatedCandidateCount
    'Rule Issues' = "{0} total | {1} protected | {2} blocking" -f $result.ruleIssueCount, $result.protectedRuleIssueCount, $result.blockingRuleIssueCount
    Assessment = if ($Force) { 'Forced rebuild from current sources' } elseif ($Rebuild) { 'Rebuilt from current sources' } else { 'Reused validated display' }
    'Cache Mode' = if ($Force) { 'Force refresh' } else { 'Reuse compatible results' }
    Capacity = "{0} reports" -f $result.capacityReportCount
    'Workbench Site' = $result.siteDirectory
    Server = if ($StageOnly) { 'Not started' } else { "Running at $url" }
}

if ($StageOnly) {
    if ($OutputFormat -eq 'Json') {
        $result | ConvertTo-Json -Depth 5
    }
    else {
        Write-ValidationSectionHeader -Title 'Workbench Summary'
        Write-ValidationSummary -Fields $workbenchSummaryFields
        Write-ValidationSectionHeader -Title 'Workbench Stages'
        Write-ValidationTwoColumnTable -Rows $workbenchStages.ToArray() -FirstHeader 'Status' -FirstProperty 'status' -SecondHeader 'Stage' -SecondProperty 'name' -UppercaseFirst
        Complete-ValidationTextOutput
    }
    return
}

$configuration = @{
    port = $Port; repositoryRoot = $repositoryRoot; siteDirectory = $resolvedSiteDirectory
    databasePath = $resolvedWorkingDatabasePath; evaluatorCommand = $EvaluatorCommand; bootstrap = $bootstrapConfig
    invalidInputStatus = 409
}
& (Join-Path $PSScriptRoot 'internal/workbench/Start-WorkbenchHttpServer.ps1') -Configuration $configuration -OwnerProcessId $OwnerProcessId -OnReady {
    if (-not $NoLaunch) {
        Start-Process $url
    }
    if ($OutputFormat -eq 'Json') {
        $result | ConvertTo-Json -Depth 5
    }
    else {
        Write-ValidationSectionHeader -Title 'Workbench Summary'
        Write-ValidationSummary -Fields $workbenchSummaryFields
        Write-ValidationSectionHeader -Title 'Workbench Stages'
        Write-ValidationTwoColumnTable -Rows $workbenchStages.ToArray() -FirstHeader 'Status' -FirstProperty 'status' -SecondHeader 'Stage' -SecondProperty 'name' -UppercaseFirst
        Write-Output ''
        Write-Output 'Press Ctrl+C to stop the Workbench.'
        Complete-ValidationTextOutput
    }
}
