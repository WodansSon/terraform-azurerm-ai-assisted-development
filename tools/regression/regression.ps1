<#
.SYNOPSIS
Validate, score and maintain the AzureRM toolkit regression corpus.
.DESCRIPTION
Use one action per call. A full run scores stored results once and writes reports
and history. A case, group or suite-only run prints scores without writing reports.
The harness does not invoke AI skills or run provider tests.
.PARAMETER Run
Validate and score the corpus, save reports and archive a history snapshot.
.PARAMETER EnforceExpectations
Apply the CI check after a full, unfiltered run. Fail for missing adjudicated results
or when a stored passing example fails the current scoring rules.
.PARAMETER Case
Select a globally unique case ID. With -Run this limits scoring to that case.
.PARAMETER Group
Folder relative to cases, including subfolders. With -Build, choose the destination.
.PARAMETER SuiteOnly
Return the suite without writing reports or history.
.PARAMETER Task
Filter by task ID, comma-separated for multiple tasks. New and Build take one task.
.PARAMETER CaseStatus
Filter by lifecycle status. Scoring defaults to adjudicated. Build accepts one status.
.PARAMETER Validate
Check the corpus, a group, or an explicit case and optional result.
.PARAMETER Impact
Match changed runtime guidance to adjudicated cases with stored results.
Requires a Git checkout. Does not score cases or write reports or history.
.PARAMETER New
Create a contributor HCL specification for -Id.
.PARAMETER Build
Build a case, fixture and draft results from -SpecPath or interactive input.
.PARAMETER Publish
Promote reviewed drafts by -CaseId, -CasePath or -SpecPath.
.PARAMETER Draft
Create a result template from -CasePath at -OutputPath.
.PARAMETER Example
Preview a case and score its stored result. Add -ShowFixture or -ShowReview to see the inputs or output.
.PARAMETER Prepare
Snapshot a case and weights for a separate evaluation in runs.
.PARAMETER Hydrate
Replace a prepared run's outputs with stored examples. Use -Latest or -RunDirectory.
.PARAMETER Score
Score a case and result pair. Use -WeightsPath for captured weights.
.PARAMETER Snapshot
Score and save only a history snapshot, optionally at -OutputPath.
.PARAMETER History
Summarize archived results. Use -Limit to change the window (default 10, zero for all).
.PARAMETER Provenance
Report case origins. Use -JsonOutputPath or -MarkdownOutputPath to save the report.
.PARAMETER Clean
Remove prepared runs by -RunId, -Latest or -All. Preview with -WhatIf.
.PARAMETER Output
Choose text or JSON. JSON mode does not emit stage progress.
.PARAMETER Help
Show detailed command help. This is the default when no arguments are supplied.
.EXAMPLE
.\regression.ps1 -Run
.EXAMPLE
.\regression.ps1 -Run -EnforceExpectations
.EXAMPLE
.\regression.ps1 -Run -Case review-local-data-source-id
.EXAMPLE
.\regression.ps1 -Run -Group implementation/data-source -Output json
.EXAMPLE
.\regression.ps1 -Validate
.EXAMPLE
.\regression.ps1 -Impact -Output json
.EXAMPLE
.\regression.ps1 -History -Limit 5
#>
#Requires -Version 7.2
[CmdletBinding(DefaultParameterSetName = 'Help', PositionalBinding = $false)]
param(
    [Parameter(ParameterSetName='Help')] [switch] $Help,
    [Parameter(Mandatory, ParameterSetName='Run')] [switch] $Run,
    [Parameter(Mandatory, ParameterSetName='Validate')] [switch] $Validate,
    [Parameter(Mandatory, ParameterSetName='Impact')] [switch] $Impact,
    [Parameter(Mandatory, ParameterSetName='New')] [switch] $New,
    [Parameter(Mandatory, ParameterSetName='Build')] [switch] $Build,
    [Parameter(Mandatory, ParameterSetName='Publish')] [switch] $Publish,
    [Parameter(Mandatory, ParameterSetName='Draft')] [switch] $Draft,
    [Parameter(Mandatory, ParameterSetName='Example')] [switch] $Example,
    [Parameter(Mandatory, ParameterSetName='Prepare')] [switch] $Prepare,
    [Parameter(Mandatory, ParameterSetName='Hydrate')] [switch] $Hydrate,
    [Parameter(Mandatory, ParameterSetName='Score')] [switch] $Score,
    [Parameter(Mandatory, ParameterSetName='Snapshot')] [switch] $Snapshot,
    [Parameter(Mandatory, ParameterSetName='History')] [switch] $History,
    [Parameter(Mandatory, ParameterSetName='Provenance')] [switch] $Provenance,
    [Parameter(Mandatory, ParameterSetName='Clean')] [switch] $Clean,

    [Parameter(ParameterSetName='Run')] [switch] $SuiteOnly,
    [Parameter(ParameterSetName='Run')] [switch] $EnforceExpectations,
    [Parameter(ParameterSetName='Run')] [string] $LatestDirectory,
    [Parameter(ParameterSetName='Run')]
    [Parameter(ParameterSetName='Snapshot')]
    [Parameter(ParameterSetName='History')] [string] $HistoryDirectory,
    [Parameter(ParameterSetName='History')] [ValidateRange(0, 2147483647)] [int] $Limit = 10,
    [Parameter(ParameterSetName='Run')]
    [Parameter(ParameterSetName='Example')]
    [Parameter(ParameterSetName='Prepare')] [ValidateNotNullOrEmpty()] [string] $Case,
    [Parameter(ParameterSetName='Run')]
    [Parameter(ParameterSetName='Validate')]
    [Parameter(ParameterSetName='Build')]
    [Parameter(ParameterSetName='Provenance')]
    [ValidatePattern('^[a-z0-9-]+([/\\][a-z0-9-]+)*$')] [string] $Group,
    [Parameter(ParameterSetName='Run')]
    [Parameter(ParameterSetName='New')]
    [Parameter(ParameterSetName='Build')]
    [Parameter(ParameterSetName='Snapshot')]
    [Parameter(ParameterSetName='Provenance')] [string[]] $Task,
    [Parameter(ParameterSetName='Run')]
    [Parameter(ParameterSetName='Build')]
    [Parameter(ParameterSetName='Snapshot')]
    [Parameter(ParameterSetName='Provenance')] [string[]] $CaseStatus,
    [Parameter(ParameterSetName='Run')]
    [Parameter(ParameterSetName='Validate')]
    [Parameter(ParameterSetName='Score')]
    [Parameter(ParameterSetName='Snapshot')]
    [Parameter(ParameterSetName='History')]
    [Parameter(ParameterSetName='Impact')]
    [Parameter(ParameterSetName='Provenance')] [ValidateSet('text','json')] [string] $Output = 'text',
    [Parameter(ParameterSetName='Validate')]
    [Parameter(ParameterSetName='Build')]
    [Parameter(ParameterSetName='Publish')]
    [Parameter(ParameterSetName='Run')]
    [Parameter(ParameterSetName='Provenance')] [string] $CasesDirectory = (Join-Path $PSScriptRoot 'cases'),
    [Parameter(ParameterSetName='Run')]
    [Parameter(ParameterSetName='Validate')]
    [Parameter(ParameterSetName='Publish')] [string] $ExamplesDirectory,
    [Parameter(ParameterSetName='Validate')] [string] $CaseSchemaPath,
    [Parameter(ParameterSetName='Validate')] [string] $ResultSchemaPath,
    [Parameter(ParameterSetName='Validate')]
    [Parameter(ParameterSetName='Publish')]
    [Parameter(ParameterSetName='Prepare')]
    [Parameter(ParameterSetName='Example')]
    [Parameter(Mandatory, ParameterSetName='Draft')]
    [Parameter(Mandatory, ParameterSetName='Score')] [string[]] $CasePath,
    [Parameter(ParameterSetName='Validate')]
    [Parameter(ParameterSetName='Publish')]
    [Parameter(ParameterSetName='Example')]
    [Parameter(Mandatory, ParameterSetName='Score')] [string[]] $ResultPath,
    [Parameter(ParameterSetName='Score')] [string] $WeightsPath,
    [Parameter(ParameterSetName='Publish')]
    [Parameter(ParameterSetName='Example')] [string] $ReviewPath,
    [Parameter(ParameterSetName='Example')] [switch] $ShowFixture,
    [Parameter(ParameterSetName='Example')] [switch] $ShowReview,
    [Parameter(ParameterSetName='Snapshot')]
    [Parameter(Mandatory, ParameterSetName='Draft')] [string] $OutputPath,
    [Parameter(ParameterSetName='Provenance')] [string] $JsonOutputPath,
    [Parameter(ParameterSetName='Provenance')] [string] $MarkdownOutputPath,

    [Parameter(Mandatory, ParameterSetName='New')]
    [Parameter(ParameterSetName='Build')] [string] $Id,
    [Parameter(ParameterSetName='New')] [string] $SpecDirectory,
    [Parameter(ParameterSetName='New')]
    [Parameter(ParameterSetName='Build')] [string] $Title,
    [Parameter(ParameterSetName='New')]
    [Parameter(ParameterSetName='Build')]
    [Parameter(ParameterSetName='Publish')] [switch] $Force,
    [Parameter(ParameterSetName='Publish')] [string] $CaseId,
    [Parameter(ParameterSetName='Publish')] [string] $TargetStatus,
    [Parameter(ParameterSetName='Publish')]
    [Parameter(ParameterSetName='Build')] [string] $SpecPath,
    [Parameter(ParameterSetName='Publish')]
    [Parameter(ParameterSetName='Build')] [string] $ResultsDirectory,
    [Parameter(ParameterSetName='Build')] [string] $FixturesDirectory,
    [Parameter(ParameterSetName='Build')] [string] $Description,
    [Parameter(ParameterSetName='Build')] [string[]] $ChangedFiles,
    [Parameter(ParameterSetName='Build')] [string] $SourceKind,
    [Parameter(ParameterSetName='Build')] [string] $OriginKind,
    [Parameter(ParameterSetName='Build')] [string] $OriginSummary,
    [Parameter(ParameterSetName='Build')] [string] $WhyItMattered,
    [Parameter(ParameterSetName='Build')] [string] $GenericCondition,
    [Parameter(ParameterSetName='Build')] [string] $ProvenanceNotes,
    [Parameter(ParameterSetName='Build')] [string] $ScopeNotes,
    [Parameter(ParameterSetName='Build')] [string] $CaseNotes,
    [Parameter(ParameterSetName='Build')] [string[]] $MustCatchDescription,
    [Parameter(ParameterSetName='Build')] [string[]] $MustNotFlagDescription,
    [Parameter(ParameterSetName='Build')] [switch] $IncludeSampleOutput,

    [Parameter(ParameterSetName='Prepare')]
    [Parameter(ParameterSetName='Hydrate')]
    [Parameter(ParameterSetName='Clean')] [string] $RunsDirectory,
    [Parameter(ParameterSetName='Hydrate')] [string] $RunDirectory,
    [Parameter(ParameterSetName='Hydrate')]
    [Parameter(ParameterSetName='Clean')] [switch] $Latest,
    [Parameter(ParameterSetName='Draft')]
    [Parameter(ParameterSetName='Clean')] [string] $RunId,
    [Parameter(ParameterSetName='Clean')] [switch] $All,
    [Parameter(ParameterSetName='Clean')] [switch] $WhatIf,
    [Parameter(ParameterSetName='Clean')] [switch] $Confirm
)

$ErrorActionPreference = 'Stop'
$action = $PSCmdlet.ParameterSetName
if ($action -eq 'Help') {
    Write-Output 'Check stored results:  -Run, -Validate, -Example, -Score'
    Write-Output 'Author cases:          -New, -Build, -Publish, -Draft'
    Write-Output 'Manage captured runs:  -Prepare, -Hydrate, -Clean'
    Write-Output 'Inspect guidance:      -Impact'
    Write-Output 'Inspect reports:       -Snapshot, -History, -Provenance'
    Get-Help $PSCommandPath -Examples
    Write-Output 'Use Get-Help .\regression.ps1 -Detailed for all actions and options.'
    return
}
if (-not $PSBoundParameters[$action]) { throw "specify -$action without a false switch value" }

. (Join-Path $PSScriptRoot 'shared/helpers/Common.ps1')
. (Join-Path $PSScriptRoot 'shared/helpers/RegressionCases.ps1')
foreach ($module in 'Validation','Scoring','Authoring','Execution','Reporting') {
    Import-Module (Join-Path $PSScriptRoot "modules/$module.psm1") -Scope Local
}

$options = @{} + $PSBoundParameters
$options.Remove($action)
$options.Remove('Output')
$singleValues = switch ($action) {
    { $_ -in 'New','Build' } { 'Task','CaseStatus' }
    { $_ -in 'Publish','Draft','Prepare','Example','Score' } { 'CasePath','ResultPath' }
}
foreach ($key in $singleValues) {
    if ($options.ContainsKey($key)) {
        if ($options[$key].Count -ne 1) { throw "specify one -$key for -$action" }
        $options[$key] = $options[$key][0]
    }
}
if ($action -in 'Run','Snapshot','Provenance') {
    $Task = @(Expand-ListParameter $Task)
    $CaseStatus = @(Expand-ListParameter $CaseStatus)
    if (-not $CaseStatus -and $action -ne 'Provenance') { $CaseStatus = @('adjudicated') }
    $options.Task = $Task
    $options.CaseStatus = $CaseStatus
}
if ($Group -and $action -ne 'Build') {
    if ($Case -or $CasePath) { throw 'specify a case or a group, not both' }
    $CasesDirectory = Join-Path $CasesDirectory $Group
    $options.CasesDirectory = $CasesDirectory
    $options.Remove('Group')
}

switch ($action) {
    'New'      { New-RegressionSpec @options; return }
    'Build'    { New-RegressionTest @options; return }
    'Publish'  { Publish-RegressionTest @options; return }
    'Draft'    { New-RegressionResult @options; return }
    'Prepare'  { New-RegressionRun @options; return }
    'Example'  { Show-RegressionExample @options; return }
    'Hydrate'  { Restore-RegressionExample @options; return }
    'Clean'    { Remove-RegressionRun @options; return }
    'Validate' { $summary = (Read-RegressionArtifacts @options).summary }
    'Impact' {
        $repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
        $repositorySnapshot = Get-RepositorySnapshot -RepoRoot $repoRoot
        $summary = Get-RegressionGuidanceImpact -RepoRoot $repoRoot -RepositorySnapshot $repositorySnapshot -Records (Read-RegressionArtifacts).records
    }
    'Score'    { $summary = Get-RegressionScore @options }
    'History'  {
        $options.Remove('Limit')
        $summary = Get-RegressionHistory -Latest $Limit @options
    }
    'Provenance' {
        $options.Remove('CasesDirectory')
        $records = (Read-RegressionArtifacts -CasesDirectory $CasesDirectory).records
        $summary = Write-RegressionProvenance -Records $records @options
    }
    'Run' {
        $focused = $Case -or $Group -or $SuiteOnly -or $ExamplesDirectory -or $PSBoundParameters.ContainsKey('CasesDirectory')
        if ($EnforceExpectations -and ($focused -or $Task.Count -or $PSBoundParameters.ContainsKey('CaseStatus'))) {
            throw '-EnforceExpectations requires a full run without case, group, task or status filters'
        }
        if (-not $focused) {
            $options.Remove('SuiteOnly')
            Invoke-RegressionHarness -Output $Output @options
            return
        }
        if ($LatestDirectory -or $HistoryDirectory) { throw 'focused runs do not write reports or history' }
        $selection = @{ CasesDirectory = $CasesDirectory; ExamplesDirectory = $ExamplesDirectory }
        if ($Case) {
            $selection.CasePath = (Resolve-RegressionCaseFile -Case $Case -CasesDirectory $CasesDirectory).Path
        }
        $records = (Read-RegressionArtifacts @selection).records
        $summary = Get-RegressionSuite -AllCases $records -Task $Task -CaseStatus $CaseStatus
    }
    'Snapshot' {
        $options.Remove('Task')
        $options.Remove('CaseStatus')
        $suite = Get-RegressionSuite -AllCases (Read-RegressionArtifacts).records -Task $Task -CaseStatus $CaseStatus
        $summary = Write-RegressionSnapshot -SuiteSummary $suite @options
    }
}

if ($Output -eq 'json') {
    $summary | ConvertTo-Json -Depth 20
    return
}
switch ($action) {
    'Validate'   { Show-RegressionValidation $summary }
    'Impact'     { Show-RegressionGuidanceImpact $summary }
    'Score'      { Show-RegressionScore $summary }
    'Run'        { Show-RegressionSuite $summary }
    'History'    { Show-RegressionHistory $summary }
    'Snapshot'   { Show-RegressionSnapshot $summary @options }
    'Provenance' { Show-RegressionProvenance $summary $JsonOutputPath $MarkdownOutputPath }
}
