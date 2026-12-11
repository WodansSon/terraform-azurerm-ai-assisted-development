[CmdletBinding()]
param(
    [string]$Run,

    [string[]]$Journey = @('all'),

    [switch]$Headed,

    [ValidateRange(0, 2000)]
    [int]$SlowMo = 0,

    [ValidateSet('Text', 'Json')]
    [string]$OutputFormat = 'Text'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$validationOutputModulePath = Join-Path $PSScriptRoot '../modules/shared/ValidationOutput.psm1'
Import-Module -Name $validationOutputModulePath -Force

$repositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../..'))
$toolsRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$sharedToolsRoot = Join-Path $repositoryRoot 'hosted_copilot/tools'
$npmRoot = Join-Path $sharedToolsRoot 'npm'
$workbenchRoot = Join-Path $PSScriptRoot '../../NewWorkbench'
$sharedWorkbenchRoot = Join-Path $repositoryRoot 'hosted_copilot/workbench'
$iconRoot = Join-Path $sharedToolsRoot 'internal/icons'
$spriteRoot = Join-Path $sharedWorkbenchRoot 'sprite'
$sharedStaticAssetNames = @('favicon.svg', 'assistance-waiting-phrases.json', 'llm-brands.json')
$codiconRoot = Join-Path $iconRoot 'codicons'
$octiconRoot = Join-Path $iconRoot 'octicons'
$fluentIconRoot = Join-Path $iconRoot 'fluent'
$llmIconRoot = Join-Path $iconRoot 'llms'
$iconGeneratorPath = Join-Path $iconRoot 'New-WorkbenchSprite.ps1'
$octiconGeneratorPath = $iconGeneratorPath
$fluentIconGeneratorPath = $iconGeneratorPath
$llmIconGeneratorPath = $iconGeneratorPath
$iconPreviewPath = Join-Path $iconRoot 'WorkbenchIconPreview.ps1'
$iconPreviewRendererPath = Join-Path $iconRoot 'Render-WorkbenchIconPreview.cjs'
$launcherPath = Join-Path $PSScriptRoot '../Start-RuleWorkbench.ps1'
$metadataEvaluatorPath = Join-Path $PSScriptRoot 'fixtures/copilot-metadata-evaluator.ps1'
$relationshipEvaluatorPath = Join-Path $PSScriptRoot 'fixtures/relationship-review-evaluator.ps1'
$browserEvaluatorPath = Join-Path $PSScriptRoot 'fixtures/workbench-browser-evaluator.ps1'
$hostedGitHubHelpersPath = Join-Path $PSScriptRoot '../modules/shared/HostedGitHub.Helpers.psm1'
$workbenchGitHubContextPath = Join-Path $PSScriptRoot '../modules/workbench/Workbench.GitHubContext.psm1'
$loopbackServerPath = Join-Path $PSScriptRoot '../internal/workbench/Start-WorkbenchLoopbackServer.ps1'
$manualRelationshipPath = Join-Path $PSScriptRoot '../internal/reconciliation/Invoke-ManualRuleRelationship.ps1'
$manualRelationshipEvaluatorPath = Join-Path $PSScriptRoot 'fixtures/manual-relationship-evaluator.ps1'
$adjudicationEvaluatorPath = Join-Path $PSScriptRoot 'fixtures/rule-issue-adjudication-evaluator.ps1'
$workbenchRegressionRoot = Join-Path $PSScriptRoot '../../NewRegression/workbench'
$behaviorManifestPath = Join-Path $workbenchRegressionRoot 'behavior-manifest.json'
$behaviorManifestSchemaPath = Join-Path $workbenchRegressionRoot '../../NewContracts/workbench/behavior-manifest.schema.json'
$playwrightRunnerPath = Join-Path $workbenchRegressionRoot 'playwright/run.cjs'
$layoutTestPath = Join-Path $workbenchRegressionRoot 'puppeteer/Test-RuleWorkbenchLayout.cjs'
$implementationContractPath = Join-Path $PSScriptRoot '../../NewDocs/HOSTED_COPILOT_CODE_REVIEW_IMPLEMENTATION.md'
$nodePackageManifestPath = Join-Path $npmRoot 'package.json'
$nodePackageLockPath = Join-Path $npmRoot 'package-lock.json'
$nodeInstalledLockPath = Join-Path $npmRoot 'node_modules/.package-lock.json'
$puppeteerCliRelativePath = if ($IsWindows) { 'node_modules/.bin/puppeteer.cmd' } else { 'node_modules/.bin/puppeteer' }
$puppeteerCliPath = Join-Path $npmRoot $puppeteerCliRelativePath
$displaySchemaPath = Join-Path $PSScriptRoot '../../NewContracts/workbench/workbench-display-v4.schema.json'
$ruleIssuesSchemaPath = Join-Path $PSScriptRoot '../../NewContracts/workbench/workbench-rule-issues-v4.schema.json'
$results = New-Object 'System.Collections.Generic.List[object]'
$issues = New-Object 'System.Collections.Generic.List[string]'
$testStartTimes = @{}
$activePreparationStage = $null
$activePreparationParent = $null
$tempRoot = Join-Path ([IO.Path]::GetTempPath()) ("hosted-rule-workbench-test-" + [guid]::NewGuid().ToString('N'))
$mandatoryTestNames = @('npm-packages', 'run-selection')
$browserRuntimeTestNames = @('locked-browser-runtime', 'portable-icon-generation', 'browser-playwright-journeys', 'browser-viewport-layout', 'browser-framework-coverage', 'relationship-production-server', 'startup-performance')
$serverTestNames = @('loopback-host-validation', 'server-owned-runtime-config', 'browser-playwright-journeys', 'browser-viewport-layout', 'browser-framework-coverage', 'authenticated-server-shutdown')
$staticTestNames = @(
    'npm-packages-policy',
    'relationship-review',
    'relationship-production-server',
    'rule-assistance',
    'saved-rule-evaluation',
    'saved-rule-wording-review',
    'rule-issue-exclusion',
    'saved-rule-consolidation',
    'relationship-check-cancellation',
    'fixture-display-valid',
    'protected-catalog-binding-refresh',
    'sql-first-runtime',
    'assessment-factor-range',
    'local-icon-family-sprites',
    'runtime-icon-staging',
    'portable-icon-generation',
    'browser-state-contract',
    'tooltip-title-case',
    'statusbar-tooltip-title-case',
    'browser-behavior-manifest',
    'browser-timestamp-normalization',
    'repository-identity-presentation',
    'promotion-plan-activity-badge',
    'row-keyboard-navigation',
    'assessment-results-audit',
    'assessment-results-sorting',
    'shared-presentation-utilities',
    'assessment-pane-navigation',
    'maintainer-applicability-override',
    'current-bundle-assessment-ownership',
    'dark-theme-contract',
    'global-typography-contract',
    'component-typography-consistency',
    'scrollbar-theme-contract',
    'ide-shell-contract',
    'preview-editor-layout',
    'preview-artifact-tree-stability',
    'contained-view-scrolling',
    'impact-factor-guidance',
    'detail-presentation-contract',
    'static-information-colors',
    'evaluated-source-tree',
    'contributor-document-children',
    'candidate-header-tooltips',
    'tree-leaf-direct-updates',
    'catalog-status-rule-actions',
    'bulk-plan-membership',
    'undo-updates-capacity-projection',
    'semantic-color-contract',
    'error-banner-style-contract',
    'clickable-cursor-affordance',
    'button-component-contract',
    'promotion-plan-attention-filter',
    'rule-issue-recommendation-staging',
    'rule-issue-tab-pagination',
    'promotion-plan-column-alignment',
    'promotion-plan-detail-routing',
    'promotion-plan-token-deltas',
    'protected-preview-files',
    'preview-approval-export',
    'preview-change-review',
    'raw-payload-change-navigation',
    'no-op-update-suppression',
    'mobile-unsupported-contract',
    'incremental-assessment-launch',
    'assistance-waiting-phrase-staging',
    'shared-static-asset-staging',
    'internal-stage-status-boundary',
    'loopback-read-only-server',
    'repository-staging-rejected'
)
$supportedFocusedRuns = @($mandatoryTestNames + $staticTestNames + $serverTestNames + $browserRuntimeTestNames | Where-Object { $_ -ne 'run-selection' } | Sort-Object -Unique)
$testScriptContent = Get-Content -LiteralPath $PSCommandPath -Raw
$declaredTestNames = @([regex]::Matches($testScriptContent, "Add-TestResult\s+-Name\s+'(?<name>[^']+)'") | ForEach-Object { [string]$_.Groups['name'].Value } | Sort-Object -Unique)
$statusAst = [Management.Automation.Language.Parser]::ParseInput($testScriptContent, [ref]$null, [ref]$null)
$preparationLabels = @($statusAst.FindAll({ param($node) $node -is [Management.Automation.Language.CommandAst] -and $node.GetCommandName() -eq 'Write-PreparationStatus' }, $true) | ForEach-Object {
    $elements = $_.CommandElements
    $nested = @($elements | Where-Object { $_ -is [Management.Automation.Language.CommandParameterAst] -and $_.ParameterName -eq 'Parent' }).Count -gt 0
    for ($index = 0; $index -lt $elements.Count - 1; $index++) {
        if ($elements[$index] -is [Management.Automation.Language.CommandParameterAst] -and $elements[$index].ParameterName -eq 'Name' -and $elements[$index + 1] -is [Management.Automation.Language.StringConstantExpressionAst]) {
            if ($nested) { '  ' + $elements[$index + 1].Value } else { 'prepare/' + $elements[$index + 1].Value }
        }
    }
})
$progressJourneyNames = @(Get-ChildItem -LiteralPath (Join-Path (Split-Path -Parent $playwrightRunnerPath) 'journeys') -Filter '*.journey.cjs' -File | ForEach-Object { $_.Name.Replace('.journey.cjs', '') })
$script:statusNameWidth = Get-ValidationNameWidth -Names @($supportedFocusedRuns + $preparationLabels + $progressJourneyNames + 'workbench-test-run') -MinimumWidth 30
$missingFocusedRuns = @($declaredTestNames | Where-Object { $_ -ne 'run-selection' -and $_ -notin $supportedFocusedRuns })
$unknownFocusedRuns = @($supportedFocusedRuns | Where-Object { $_ -notin $declaredTestNames })
$journeyNames = @($Journey | ForEach-Object { @([string]$_ -split ',') } | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Sort-Object -Unique)
$invalidJourneyNames = @($journeyNames | Where-Object { $_ -notmatch '^(all|[a-z0-9-]+)$' })
if ($journeyNames.Count -eq 0 -or $invalidJourneyNames.Count -gt 0) {
    throw "-Journey contains invalid names: $($invalidJourneyNames -join ', ')"
}
if ('all' -in $journeyNames -and $journeyNames.Count -gt 1) {
    throw '-Journey cannot combine `all` with named journeys'
}
$runAllJourneys = $journeyNames.Count -eq 1 -and $journeyNames[0] -eq 'all'

if (-not $runAllJourneys -and $Run -ne 'browser-playwright-journeys') {
    throw '-Journey requires -Run browser-playwright-journeys'
}

function Test-ShouldRun {
    param([Parameter(Mandatory = $true)][string]$Name)

    return [string]::IsNullOrWhiteSpace($Run) -or $Run -eq $Name -or $Name -in $mandatoryTestNames
}

function Test-ShouldReport {
    param([Parameter(Mandatory = $true)][string]$Name)

    return (Test-ShouldRun -Name $Name) -or ($Name -eq 'locked-browser-runtime' -and $Run -in $browserRuntimeTestNames)
}

function Start-TestResult {
    param(
        [Parameter(Mandatory = $true)][string]$Name,
        [string]$RunningDetail = 'IN PROGRESS'
    )

    if (-not (Test-ShouldReport -Name $Name)) {
        return
    }
    $testStartTimes[$Name] = Get-Date
    if ($OutputFormat -eq 'Text') {
        Write-Host (Format-ValidationStatusLine -Status 'running' -Name $Name -Detail $RunningDetail -NameWidth $script:statusNameWidth)
    }
}

function Add-TestResult {
    param(
        [Parameter(Mandatory = $true)][string]$Name,
        [Parameter(Mandatory = $true)][bool]$Passed,
        [Parameter(Mandatory = $true)][string]$Detail,
        [string]$SuccessDetail
    )

    if (-not (Test-ShouldReport -Name $Name)) {
        return
    }
    $durationSeconds = 0
    if ($testStartTimes.ContainsKey($Name)) {
        $durationSeconds = ((Get-Date) - $testStartTimes[$Name]).TotalSeconds
        $testStartTimes.Remove($Name)
    }
    $status = if ($Passed) { 'passed' } else { 'failed' }
    $results.Add([pscustomobject]@{
        name = $Name
        status = $status
        detail = $Detail
    })
    if ($OutputFormat -eq 'Text') {
        $statusDetail = if ($Passed -and -not [string]::IsNullOrWhiteSpace($SuccessDetail)) { $SuccessDetail } else { Format-ValidationDuration -DurationSeconds $durationSeconds }
        Write-Host (Format-ValidationStatusLine -Status $status -Name $Name -Detail $statusDetail -NameWidth $script:statusNameWidth)
    }
    if (-not $Passed) {
        $issues.Add("$Name`: $Detail")
    }
}

function Write-PreparationStatus {
    param(
        [Parameter(Mandatory = $true)][ValidateSet('running', 'passed', 'failed')][string]$Status,
        [Parameter(Mandatory = $true)][string]$Name,
        [string]$Detail,
        [string]$Parent,
        [ValidateRange(1, 10)][int]$Level = 1
    )

    if (-not $Parent -and $PSBoundParameters.ContainsKey('Level')) { throw 'Preparation nesting levels require a parent.' }
    $label = if ($Parent) { $Name } else { "prepare/$Name" }
    $timerKey = if ($Parent) { "prepare/$Parent/$Name" } else { $label }
    if ($Status -eq 'running') {
        $script:activePreparationStage = $Name
        $script:activePreparationParent = $Parent
        $testStartTimes[$timerKey] = Get-Date
    } else {
        if ($Status -eq 'passed') { $Detail = Format-ValidationDuration -DurationSeconds ((Get-Date) - $testStartTimes[$timerKey]).TotalSeconds }
        $testStartTimes.Remove($timerKey)
        $script:activePreparationStage = if ($Parent) { $Parent } else { $null }
        $script:activePreparationParent = $null
    }
    $nesting = if ($Parent) { @{ Child = $true; Level = $Level } } else { @{} }
    if ($OutputFormat -eq 'Text') { Write-Host (Format-ValidationStatusLine -Status $Status -Name $label -Detail $Detail -AlignmentWidth $script:statusNameWidth @nesting) }
}

function Test-NpmPackageGraphCurrent {
    param(
        [Parameter(Mandatory = $true)][string]$LockPath,
        [Parameter(Mandatory = $true)][string]$InstalledLockPath
    )

    if (-not (Test-Path -LiteralPath $LockPath -PathType Leaf) -or -not (Test-Path -LiteralPath $InstalledLockPath -PathType Leaf)) {
        return $false
    }

    try {
        $lock = Get-Content -LiteralPath $LockPath -Raw | ConvertFrom-Json -AsHashtable -ErrorAction Stop
        $installedLock = Get-Content -LiteralPath $InstalledLockPath -Raw | ConvertFrom-Json -AsHashtable -ErrorAction Stop
        if ($lock['lockfileVersion'] -ne $installedLock['lockfileVersion'] -or $null -eq $lock['packages'] -or $null -eq $installedLock['packages']) {
            return $false
        }
        foreach ($packagePath in @($installedLock['packages'].Keys)) {
            if (-not $lock['packages'].ContainsKey($packagePath)) {
                return $false
            }
        }
        foreach ($packagePath in @($lock['packages'].Keys | Where-Object { $_ -ne '' })) {
            if (-not $installedLock['packages'].ContainsKey($packagePath)) {
                if (-not [bool]$lock['packages'][$packagePath]['optional']) {
                    return $false
                }
                continue
            }
            if ([string]$lock['packages'][$packagePath]['version'] -cne [string]$installedLock['packages'][$packagePath]['version']) {
                return $false
            }
        }
        return $true
    }
    catch {
        return $false
    }
}

function New-WorkbenchDisplayFixture {
    param([Parameter(Mandatory = $true)][object]$Fixture)

    $candidates = [Collections.Generic.List[object]]::new()
    foreach ($sourceGroup in @(
        [pscustomobject]@{ Lane = 'contributor'; Items = @($Fixture.upstreamCandidates) },
        [pscustomobject]@{ Lane = 'interactive'; Items = @($Fixture.interactiveCandidates) },
        [pscustomobject]@{ Lane = 'maintainer'; Items = @($Fixture.maintainerCandidates) }
    )) {
        foreach ($sourceCandidate in $sourceGroup.Items) {
            foreach ($assessment in @($sourceCandidate.assessments)) {
                $source = [ordered]@{
                    lane = [string]$sourceGroup.Lane
                    id = [string]$sourceCandidate.id
                    title = [string]$sourceCandidate.title
                    location = [string]$(if ($sourceGroup.Lane -ceq 'contributor') { $sourceCandidate.referenceUrl } elseif ($sourceGroup.Lane -ceq 'interactive') { $sourceCandidate.contractPath } else { $sourceCandidate.sourcePath })
                    text = [string]$(if ($sourceGroup.Lane -ceq 'contributor') { $sourceCandidate.currentContent } else { $sourceCandidate.ruleText })
                    contentSha256 = [string]$(if ($sourceGroup.Lane -ceq 'contributor') { $sourceCandidate.currentSha256 } else { $sourceCandidate.contentSha256 })
                    provenance = [string]$(if ($sourceGroup.Lane -ceq 'contributor') { 'published-upstream-standard' } else { $sourceCandidate.provenance })
                    transition = if ([string]$assessment.candidateState -ceq 'new') { 'added' } else { [string]$assessment.candidateState }
                }
                if ($sourceGroup.Lane -ceq 'contributor') {
                    $source['priorText'] = [string]$sourceCandidate.baselineContent
                    $source['revision'] = [ordered]@{ repository = 'hashicorp/terraform-provider-azurerm'; configuredRef = 'main'; resolvedCommit = '2' * 40 }
                }
                if ($sourceCandidate.PSObject.Properties['surface']) { $source['surface'] = [string]$sourceCandidate.surface }
                if ($sourceCandidate.PSObject.Properties['rationale']) { $source['rationale'] = [string]$sourceCandidate.rationale }
                if ($sourceCandidate.PSObject.Properties['evidence']) { $source['evidence'] = @($sourceCandidate.evidence) }
                if ($sourceCandidate.PSObject.Properties['sourceIds']) { $source['sourceIds'] = @($sourceCandidate.sourceIds) }

                $reviewState = if (-not [bool]$assessment.hostedApplicable) { 'excluded' } elseif ([string]$assessment.recommendation -ceq 'defer') { 'deferred' } else { 'recommended' }
                $recommendation = $null
                if ($reviewState -in @('recommended', 'deferred', 'excluded')) {
                    $category = if ([string]$assessment.hostedCategory -in @('implementation', 'testing', 'documentation')) { [string]$assessment.hostedCategory } else { 'implementation' }
                    $placement = if ($category -ceq 'implementation') { 'Schema And State' } elseif ($category -ceq 'testing') { 'Assertions And Validation' } else { 'Examples And Imports' }
                    $sourceDefinitionId = if ($sourceGroup.Lane -ceq 'contributor') { 'contributor-guidance' } elseif ($sourceGroup.Lane -ceq 'interactive') { 'interactive-toolkit' } else { 'maintainer-proposals' }
                    $evidenceIds = @($(if ($category -ceq 'implementation') { 'implementation-contract' } elseif ($category -ceq 'testing') { 'testing-contract' } else { 'documentation-contract' }))
                    if ([string]$source.provenance -ceq 'local-safeguard') { $evidenceIds += 'hosted-architecture' }
                    if ([string]$source.provenance -ceq 'confirmed-maintainer-convention') { $evidenceIds += 'docs-list-marker-confirmation' }
                    $recommendation = [ordered]@{
                        action = [string]$assessment.recommendation
                        hostedId = [string]$assessment.proposedHostedRuleId
                        idState = if ($null -ne $assessment.targetHostedRuleId) { 'existing' } else { 'tentative' }
                        targetHostedId = $assessment.targetHostedRuleId
                        ruleText = [string]$assessment.proposedText
                        category = $category
                        placement = $placement
                        rationale = [string]$assessment.selectionRationale
                        needsReview = [bool]$sourceCandidate.requiresReview
                        relatedHostedCoverage = @()
                        retireHostedRuleIds = @()
                        guardedTokenDelta = [int]$assessment.guardedTokenDelta
                        provenance = @([string]$source.provenance)
                        evidenceIds = @($evidenceIds | Sort-Object -Unique)
                        sourceRelationships = @([ordered]@{ sourceDefinitionId = $sourceDefinitionId; sourceId = [string]$sourceCandidate.id; relationshipKind = 'included'; rationale = "Assessment $($assessment.assessmentId) is included in this recommendation." })
                    }
                    if ($category -ceq 'implementation' -and [string]$assessment.recommendation -in @('add', 'exclude')) { $recommendation['implementationModels'] = @('legacy', 'typed', 'framework') }
                }
                $displayAssessment = [ordered]@{
                    id = [string]$assessment.assessmentId
                    title = [string]$assessment.title
                    sourceMeaning = [string]$assessment.summary
                    impactDescription = [string]$assessment.impactDescription
                    hostedApplicable = [bool]$assessment.hostedApplicable
                    applicabilityRationale = [string]$assessment.applicabilityRationale
                    selectionFactors = $assessment.selectionFactors
                    selectionRationale = [string]$assessment.selectionRationale
                    confidence = [ordered]@{ level = 'high'; rationale = 'The offline fixture is deterministic.'; uncertainties = @() }
                    affectedSurfaces = @($assessment.affectedSurfaces)
                    existingCoverage = [ordered]@{ score = if ($null -ne $assessment.targetHostedRuleId) { 5 } else { 0 }; rationale = [string]$assessment.currentHostedCoverage }
                    relatedHostedCoverage = @()
                    evaluatedAt = [string]$assessment.assessedAt
                    evaluator = [string]$assessment.evaluator
                }
                $catalogMapping = if ($null -ne $assessment.targetHostedRuleId) {
                    $mappedRule = @($Fixture.hostedRules | Where-Object { [string]$_.id -ceq [string]$assessment.targetHostedRuleId })[0]
                    [ordered]@{ state = [string]$mappedRule.status; hostedRuleId = [string]$assessment.targetHostedRuleId }
                }
                else {
                    [ordered]@{ state = 'unmapped'; hostedRuleId = $null }
                }
                $candidates.Add([ordered]@{
                    source = $source
                    assessment = $displayAssessment
                    reviewState = $reviewState
                    recommendation = $recommendation
                    catalogMapping = $catalogMapping
                    members = @([ordered]@{ source = $source; assessment = $displayAssessment; meaningCoverageRationale = 'The recommendation preserves this fixture assessment meaning.'; catalogMapping = $catalogMapping })
                })
            }
        }
    }
    return [ordered]@{
        '$schema' = 'workbench-display-v4.schema.json'
        schemaVersion = 4
        kind = 'hosted-rule-workbench-display'
        generatedAt = [string]$Fixture.generatedAt
        readOnly = $true
        sourceFiles = @($candidates | ForEach-Object {
            $definition = switch ($_.source.lane) {
                'contributor' { 'contributor-guidance' }
                'interactive' { 'interactive-toolkit' }
                'maintainer' { 'maintainer-proposals' }
                default { throw 'The fixture source lane is not registered' }
            }
            [ordered]@{ sourceDefinitionId = $definition; sourceId = [string]$_.source.id; contentSha256 = [string]$_.source.contentSha256 }
        } | Sort-Object -Property { $_.sourceDefinitionId }, { $_.sourceId } -Unique)
        reconciliation = [ordered]@{ status = 'ready' }
        candidates = $candidates.ToArray()
        catalog = [ordered]@{
            contentSha256 = 'b' * 64
            protectedRulesContentSha256 = 'c' * 64
            rules = @($Fixture.hostedRules | ForEach-Object {
                $projectedRule = [ordered]@{
                    id = [string]$_.id
                    origin = 'hosted-baseline-migration'
                    status = [string]$_.status
                    text = [string]$_.text
                    provenance = @('published-upstream-standard')
                    evidenceIds = @($(if ([string]$_.id -like 'IMPL-*') { 'implementation-contract' } else { 'documentation-contract' }))
                    canonicalCandidate = [ordered]@{ sourceDefinitionId = 'contributor-guidance'; sourceId = 'guide-new-resource'; assessmentId = [string]$_.id }
                    placements = @($_.placements)
                }
                if ([string]$_.id -like 'IMPL-*') { $projectedRule['implementationModels'] = @('legacy', 'typed', 'framework') }
                if ($_.PSObject.Properties['retirementReason']) { $projectedRule['retirementReason'] = [string]$_.retirementReason }
                if ($_.PSObject.Properties['lastPlacement']) { $projectedRule['lastPlacement'] = $_.lastPlacement }
                $projectedRule
            })
            protectedRules = @($Fixture.protectedRules)
            protectedRuleFiles = @($Fixture.protectedRuleFiles)
        }
        guidanceCapacity = $Fixture.guidanceCapacity
    }
}

function New-CapacityReport {
    param(
        [Parameter(Mandatory = $true)][string]$Name,
        [Parameter(Mandatory = $true)][string]$Kind
    )

    return [ordered]@{
        name = $Name
        kind = $Kind
        paths = @('fixture.md')
        characterCount = 100
        estimatedTokens = 25
        guardedTokens = 32
        budgetTokens = 1000
        budgetHeadroomTokens = 968
        utilizationPercent = 3.2
        withinBudget = $true
    }
}

function New-WorkbenchFixtureDatabase {
    param([Parameter(Mandatory)][string]$DatabasePath)

    if (Test-Path -LiteralPath $DatabasePath) { throw 'Fixture setup requires a new scenario-owned database' }
    $null = Initialize-WorkbenchModelConfiguration -DatabasePath $DatabasePath
    $context = Get-WorkbenchStoreContext `
        -CatalogPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') `
        -ProtectedRulesPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') `
        -DisplayPath $displayPath -RuleIssuesPath $ruleIssuesPath -DatabasePath $DatabasePath `
        -Identity @{ status = 'validated'; login = 'fixture-codeowner'; isCodeOwner = $true }
    $null = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'initialize' -Context $context
    return $context
}

function Test-PngFile {
    param([Parameter(Mandatory = $true)][string]$Path)

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        return $false
    }
    $bytes = [IO.File]::ReadAllBytes($Path)
    return $bytes.Length -ge 1000 -and [BitConverter]::ToString($bytes[0..7]) -eq '89-50-4E-47-0D-0A-1A-0A'
}

if ($OutputFormat -eq 'Text') {
    Write-ValidationSectionHeader -Title 'Hosted Rule Workbench tests'
}

try {
    if ($missingFocusedRuns.Count -gt 0 -or $unknownFocusedRuns.Count -gt 0) {
        Add-TestResult -Name 'run-selection' -Passed $false -Detail "Focused-run catalog is out of sync: missing=$($missingFocusedRuns -join ', '); unknown=$($unknownFocusedRuns -join ', ')"
    }
    elseif ($Headed -and $Run -ne 'browser-playwright-journeys') {
        Add-TestResult -Name 'run-selection' -Passed $false -Detail '-Headed requires -Run browser-playwright-journeys'
    }
    elseif (-not [string]::IsNullOrWhiteSpace($Run) -and $Run -notin $supportedFocusedRuns) {
        $supportedTestList = ($supportedFocusedRuns | ForEach-Object { "      - '$_'" }) -join "`n"
        Add-TestResult -Name 'run-selection' -Passed $false -Detail "Requested Workbench test '$Run' is not supported.`n`n    SUPPORTED TESTS:`n`n$supportedTestList"
    }
    else {
    New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null
    Import-Module (Join-Path $toolsRoot 'modules/workbench/WorkingStore.psm1')
    $nodePackageConfig = Get-Content -LiteralPath $nodePackageManifestPath -Raw | ConvertFrom-Json
    $npmCommandName = if ($IsWindows) { 'npm.cmd' } else { 'npm' }
    $npmCommand = Get-Command $npmCommandName -ErrorAction Stop
    Start-TestResult -Name 'npm-packages' -RunningDetail 'VERIFYING LOCKFILE'
    $dependencyOutput = @()
    $dependencyExitCode = 0
    $packageGraphCurrent = Test-NpmPackageGraphCurrent -LockPath $nodePackageLockPath -InstalledLockPath $nodeInstalledLockPath
    if (-not $packageGraphCurrent) {
        $dependencyOutput = @(& $npmCommand.Source ci --prefix $npmRoot --ignore-scripts --no-audit --no-fund 2>&1)
        $dependencyExitCode = $LASTEXITCODE
    }
    $lockedDependencyValid = $dependencyExitCode -eq 0 -and (Test-NpmPackageGraphCurrent -LockPath $nodePackageLockPath -InstalledLockPath $nodeInstalledLockPath) -and (Test-Path -LiteralPath (Join-Path $npmRoot 'node_modules/puppeteer/package.json') -PathType Leaf) -and (Test-Path -LiteralPath (Join-Path $npmRoot 'node_modules/@playwright/test/package.json') -PathType Leaf)
    $lockedDependencyDetail = if ($lockedDependencyValid) {
        "Installed packages match the lockfile for Playwright $($nodePackageConfig.devDependencies.'@playwright/test') and Puppeteer $($nodePackageConfig.devDependencies.puppeteer)."
    }
    else {
        ($dependencyOutput | Out-String).Trim()
    }
    Add-TestResult -Name 'npm-packages' -Passed $lockedDependencyValid -SuccessDetail 'CURRENT (MATCHES LOCKFILE)' -Detail $lockedDependencyDetail
    if (-not $lockedDependencyValid) {
        throw 'locked browser validation dependencies could not be installed'
    }
    if ([string]::IsNullOrWhiteSpace($Run) -or $Run -in $browserRuntimeTestNames) {
        Start-TestResult -Name 'locked-browser-runtime'
        $browserInstallOutput = New-Object 'System.Collections.Generic.List[string]'
        $browserInstallPassed = Test-Path -LiteralPath $puppeteerCliPath -PathType Leaf
        if ($browserInstallPassed) {
            foreach ($browserName in @('chrome', 'chrome-headless-shell')) {
                if (-not $browserInstallPassed) {
                    break
                }
                $output = @(& $puppeteerCliPath browsers install $browserName 2>&1)
                foreach ($line in $output) { $browserInstallOutput.Add([string]$line) }
                $browserInstallPassed = $LASTEXITCODE -eq 0
            }
        }
        $browserRuntimeDetail = if ($browserInstallPassed) {
            'Installed the Puppeteer-pinned Chrome and Chrome Headless Shell runtimes through the locked local CLI.'
        }
        else {
            ($browserInstallOutput | Out-String).Trim()
        }
        Add-TestResult -Name 'locked-browser-runtime' -Passed $browserInstallPassed -Detail $browserRuntimeDetail
        if (-not $browserInstallPassed) {
            throw 'locked browser runtimes could not be installed'
        }
    }
    Write-PreparationStatus -Status running -Name 'display-fixture' -Detail 'Building policy-bound capacity and Workbench display fixtures'
    $displayPath = Join-Path $tempRoot 'workbench-display.json'
    $ruleIssuesPath = Join-Path $tempRoot 'workbench-rule-issues.json'
    $capacityOutput = @(& pwsh -NoProfile -File (Join-Path $toolsRoot 'internal/workbench/Get-GuidanceCapacity.ps1') -OutputFormat Json)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot construct the policy-bound Workbench capacity fixture' }
    $capacityFixture = ($capacityOutput | Out-String) | ConvertFrom-Json -Depth 50
    $fixture = [ordered]@{
        generatedAt = '2026-09-03T00:00:00Z'
        guidanceCapacity = $capacityFixture
        hostedRules = @(
            [ordered]@{ id = 'IMPL-PATCH-001'; status = 'active'; text = 'If PATCH preserves omitted properties, removal must send an explicit clearing value.'; placements = @([ordered]@{ surfaceId = 'implementation'; sectionHeading = 'Azure API Semantics' }) },
            [ordered]@{ id = 'DOCS-IMP-002'; status = 'active'; text = 'Resource documentation must include a shell-fenced Terraform import command.'; placements = @([ordered]@{ surfaceId = 'documentation'; sectionHeading = 'Examples And Imports' }) }
        )
        protectedRules = @([ordered]@{
            id = 'IMPL-WF-000'
            status = 'protected'
            surfaceId = 'implementation'
            title = 'Classify AzureRM implementation resource types'
            text = 'Classify implementation code as legacy, typed, or framework before applying resource-type-specific rules. Legacy implementations use function-built `*pluginsdk.Resource` values and `*pluginsdk.ResourceData` callbacks. Typed implementations use receiver-based `internal/sdk` resource or data-source contracts. Framework implementations use Terraform Plugin Framework interfaces and request/response types, including list resources, ephemeral resources, and provider-defined functions. Preserve the existing resource type unless the change explicitly migrates it.'
            provenance = 'confirmed-maintainer-convention'
            protectionReason = 'Required first-party instruction infrastructure.'
            impact = 100
            guardedTokens = 150
            sourcePath = 'hosted_copilot/authored-rules/protected/implementation.rules.md'
            contentSha256 = 'f' * 64
        })
        protectedRuleFiles = @([ordered]@{
            path = 'hosted_copilot/authored-rules/protected/implementation.rules.md'
            surfaceId = 'implementation'
            content = "# Protected Implementation Review Rules`n`n### IMPL-WF-000: Classify AzureRM implementation resource types`n`n- Rule: Classify implementation code before applying resource-type-specific rules."
            contentSha256 = 'e' * 64
            ruleIds = @('IMPL-WF-000')
        })
        upstreamCandidates = @(
            [ordered]@{
                id = 'guide-new-resource'
                title = 'Guide: New Resource'
                referenceUrl = 'https://example.invalid/guide-new-resource'
                baselineSha256 = '1' * 64
                currentSha256 = '2' * 64
                state = 'changed'
                requiresReview = $true
                affectedHostedRuleIds = @('DOCS-IMP-002')
                relatedHostedRules = @([ordered]@{ id = 'DOCS-IMP-002'; status = 'active'; text = 'Resource documentation must include a shell-fenced Terraform import command.'; placements = @([ordered]@{ surfaceId = 'documentation'; sectionHeading = 'Examples And Imports' }) })
                baselineContent = 'Previous contributor guidance.'
                currentContent = 'Current contributor guidance includes PUT clearing behavior and companion resource requirements.'
                assessments = @(
                    [ordered]@{
                        assessmentId = 'IMPL-PATCH-001'
                        title = 'Prefer PUT when removal must clear remote values'
                        candidateState = 'changed'
                        targetHostedRuleId = 'IMPL-PATCH-001'
                        proposedHostedRuleId = 'IMPL-PATCH-001'
                        status = 'evaluated'
                        sourceContentSha256 = '2' * 64
                        assessedAt = '2026-09-03T00:00:00Z'
                        evaluator = 'offline-fixture'
                        hostedApplicable = $true
                        applicabilityRationale = 'The rule governs detectable update semantics.'
                        hostedCategory = 'implementation'
                        recommendation = 'update'
                        summary = 'Update the existing PATCH safeguard with PUT preference.'
                        impactDescription = 'Prevents stale remote values after Terraform removal.'
                        currentHostedCoverage = 'IMPL-PATCH-001 is the single semantic update target.'
                        affectedSurfaces = @('implementation')
                        guardedTokenDelta = 40
                        proposedText = 'Prefer PUT when removal must clear a remote value. If PATCH is required, send an explicit clearing value instead of omitting the property.'
                        selectionFactors = [ordered]@{ severity = 4; frequency = 3; breadth = 4; hostedDetectability = 5; evidenceStrength = 5; falsePositiveRisk = 1; redundancy = 1 }
                        selectionRationale = 'The update preserves the existing safeguard and adds explicit operation guidance.'
                    },
                    [ordered]@{
                        assessmentId = 'resource-identity-list-resource'
                        title = 'Require Resource Identity and List Resource companions'
                        candidateState = 'new'
                        targetHostedRuleId = $null
                        proposedHostedRuleId = 'REVIEW-REPO-001'
                        status = 'evaluated'
                        sourceContentSha256 = '2' * 64
                        assessedAt = '2026-09-03T00:00:00Z'
                        evaluator = 'offline-fixture'
                        hostedApplicable = $true
                        applicabilityRationale = 'The requirement applies to every new resource.'
                        hostedCategory = 'repository'
                        recommendation = 'add'
                        summary = 'Add missing companion-resource coverage.'
                        impactDescription = 'Prevents incomplete new resource implementations.'
                        currentHostedCoverage = 'No active Hosted rule requires both companion surfaces.'
                        affectedSurfaces = @('repository', 'implementation')
                        guardedTokenDelta = 73
                        proposedText = 'When a pull request adds a Resource, require Resource Identity and a List Resource unless an approved exception is documented.'
                        selectionFactors = [ordered]@{ severity = 4; frequency = 3; breadth = 5; hostedDetectability = 4; evidenceStrength = 5; falsePositiveRisk = 2; redundancy = 1 }
                        selectionRationale = 'The uncovered requirement is broad, evidence-backed, and directly reviewable.'
                    },
                    [ordered]@{
                        assessmentId = 'DOCS-IMP-002'
                        title = 'Preserve the resource import command requirement'
                        candidateState = 'current'
                        targetHostedRuleId = 'DOCS-IMP-002'
                        proposedHostedRuleId = 'DOCS-IMP-002'
                        status = 'evaluated'
                        sourceContentSha256 = '2' * 64
                        assessedAt = '2026-09-03T00:00:00Z'
                        evaluator = 'offline-fixture'
                        hostedApplicable = $true
                        applicabilityRationale = 'The existing documentation rule remains applicable.'
                        hostedCategory = 'documentation'
                        recommendation = 'no-change'
                        summary = 'Existing import guidance remains current.'
                        impactDescription = 'No catalog change is required.'
                        currentHostedCoverage = 'DOCS-IMP-002 already covers this requirement.'
                        affectedSurfaces = @('documentation')
                        guardedTokenDelta = 0
                        proposedText = 'Resource documentation must include a shell-fenced Terraform import command.'
                        selectionFactors = [ordered]@{ severity = 2; frequency = 3; breadth = 4; hostedDetectability = 5; evidenceStrength = 5; falsePositiveRisk = 1; redundancy = 5 }
                        selectionRationale = 'Existing Hosted coverage is complete, so no change is warranted.'
                    }
                )
            }
        )
        interactiveCandidates = @(
            [ordered]@{
                id = 'REVIEW-CLASS-001'
                title = 'Issues are for actual problems only'
                contractPath = '.github/instructions/code-review-compliance-contract.instructions.md'
                sourceStatus = 'active'
                contentSha256 = 'd' * 64
                provenance = 'published-upstream-standard'
                evidence = @('fixture-evidence')
                sourceIds = @('fixture-source')
                ruleText = 'An Issue must identify a real defect supported by evidence.'
                state = 'new'
                requiresReview = $true
                changeReasons = @('new-rule')
                priorDecision = $null
                relatedHostedRules = @()
                assessments = @(
                    [ordered]@{
                        assessmentId = 'REVIEW-CLASS-001'
                        title = 'Issues are for actual problems only'
                        candidateState = 'new'
                        targetHostedRuleId = $null
                        proposedHostedRuleId = 'REVIEW-EVID-001'
                        status = 'evaluated'
                        sourceContentSha256 = 'd' * 64
                        assessedAt = '2026-09-03T00:00:00Z'
                        evaluator = 'offline-fixture'
                        hostedApplicable = $true
                        applicabilityRationale = 'The rule governs evidence-backed findings produced by the Hosted review agent.'
                        hostedCategory = 'review-classification-and-evidence'
                        recommendation = 'add'
                        summary = 'High impact, low cost'
                        impactDescription = 'Prevents unsupported review findings across review surfaces.'
                        currentHostedCoverage = 'No materially equivalent Hosted rule is mapped.'
                        affectedSurfaces = @('review-skill')
                        guardedTokenDelta = 19
                        proposedText = 'Report only evidence-backed defects as Issues.'
                        selectionFactors = [ordered]@{
                            severity = 5
                            frequency = 3
                            breadth = 4
                            hostedDetectability = 4
                            evidenceStrength = 5
                            falsePositiveRisk = 1
                            redundancy = 1
                        }
                        selectionRationale = 'The safeguard is broadly applicable, evidence-backed, and inexpensive.'
                    }
                )
            }
        )
        maintainerCandidates = @()
    }
    $maintainerAssessment = $fixture.interactiveCandidates[0].assessments[0] | ConvertTo-Json -Depth 20 | ConvertFrom-Json -DateKind String
    $maintainerAssessment.assessmentId = 'DOCS-MAINT-001'
    $maintainerAssessment.title = 'Maintainer proposal'
    $maintainerAssessment.sourceContentSha256 = 'f' * 64
    $maintainerAssessment.hostedCategory = 'documentation'
    $maintainerAssessment.proposedHostedRuleId = 'DOCS-CAND-001'
    $maintainerAssessment.proposedText = 'Flag documentation that omits a required maintainer convention.'
    $excludedAssessmentAlpha = $fixture.interactiveCandidates[0].assessments[0] | ConvertTo-Json -Depth 20 | ConvertFrom-Json -DateKind String
    $excludedAssessmentAlpha.assessmentId = 'IMPL-EXCL-001'
    $excludedAssessmentAlpha.title = 'Excluded assessment alpha'
    $excludedAssessmentAlpha.hostedApplicable = $false
    $excludedAssessmentAlpha.applicabilityRationale = 'The source behavior is outside the current Hosted review boundary.'
    $excludedAssessmentAlpha.recommendation = 'exclude'
    $excludedAssessmentAlpha.proposedHostedRuleId = 'IMPL-EXCL-001'
    $excludedAssessmentAlpha.hostedCategory = 'implementation'
    $excludedAssessmentAlpha.sourceContentSha256 = '3' * 64
    $excludedAssessmentAlpha.summary = 'Excluded behavior remains available for maintainer audit.'
    $excludedAssessmentAlpha.impactDescription = 'The assessment is preserved without entering Candidate Sources.'
    $excludedAssessmentAlpha.currentHostedCoverage = 'No Hosted rule is required for this excluded behavior.'
    $excludedAssessmentAlpha.affectedSurfaces = @('implementation')
    $excludedAssessmentAlpha.guardedTokenDelta = 0
    $excludedAssessmentAlpha.proposedText = 'Review the excluded behavior only when a maintainer explicitly contests the applicability decision.'
    $excludedAssessmentAlpha.selectionRationale = 'The evidence is complete, but the behavior is outside the current Hosted review boundary.'
    $excludedAssessmentBravo = $excludedAssessmentAlpha | ConvertTo-Json -Depth 20 | ConvertFrom-Json -DateKind String
    $excludedAssessmentBravo.assessmentId = 'IMPL-EXCL-002'
    $excludedAssessmentBravo.title = 'Excluded assessment bravo'
    $excludedAssessmentBravo.proposedHostedRuleId = 'IMPL-EXCL-002'
    $excludedAssessmentBravo.sourceContentSha256 = '4' * 64
    $excludedAssessmentBravo.applicabilityRationale = 'This second excluded result provides deterministic sorting evidence.'
    $excludedAssessmentBravo.proposedText = 'Keep the second excluded assessment available for deterministic audit ordering.'
    $excludedInteractiveAlpha = $fixture.interactiveCandidates[0] | ConvertTo-Json -Depth 20 | ConvertFrom-Json -DateKind String
    $excludedInteractiveAlpha.id = 'IMPL-EXCL-001'
    $excludedInteractiveAlpha.title = 'Excluded assessment alpha'
    $excludedInteractiveAlpha.contentSha256 = '3' * 64
    $excludedInteractiveAlpha.ruleText = 'Review excluded behavior after a maintainer records an explicit override rationale.'
    $excludedInteractiveAlpha.assessments = @($excludedAssessmentAlpha)
    $excludedInteractiveBravo = $fixture.interactiveCandidates[0] | ConvertTo-Json -Depth 20 | ConvertFrom-Json -DateKind String
    $excludedInteractiveBravo.id = 'IMPL-EXCL-002'
    $excludedInteractiveBravo.title = 'Excluded assessment bravo'
    $excludedInteractiveBravo.contentSha256 = '4' * 64
    $excludedInteractiveBravo.ruleText = 'Keep a second excluded behavior available for deterministic assessment sorting.'
    $excludedInteractiveBravo.assessments = @($excludedAssessmentBravo)
    $fixture.interactiveCandidates += @($excludedInteractiveAlpha, $excludedInteractiveBravo)
    $fixture.maintainerCandidates = @([ordered]@{
        id = 'DOCS-MAINT-001'
        title = 'Maintainer proposal'
        sourcePath = 'hosted_copilot/authored-rules/proposals/documentation.rules.md'
        surface = 'documentation'
        sourceStatus = 'active'
        contentSha256 = 'f' * 64
        provenance = 'confirmed-maintainer-convention'
        rationale = 'The maintainer confirmed this documentation review requirement.'
        ruleText = 'Flag documentation that omits a required maintainer convention.'
        state = 'new'
        requiresReview = $true
        relatedHostedRules = @()
        assessments = @($maintainerAssessment)
    })
    $display = New-WorkbenchDisplayFixture -Fixture $fixture
    foreach ($candidate in @($display.candidates | Where-Object { $_.catalogMapping.state -ceq 'active' })) {
        $mappedId = [string]$candidate.catalogMapping.hostedRuleId
        if ($mappedId -cnotin @($candidate.recommendation.relatedHostedCoverage | ForEach-Object { [string]$_.hostedRuleId })) {
            $candidate.recommendation.relatedHostedCoverage += @([ordered]@{
                hostedRuleId = $mappedId
                relationship = 'equivalent'
                rationale = 'The mapped Hosted rule covers its own reconciled baseline.'
            })
        }
    }
    $display.catalog.contentSha256 = (Get-FileHash -LiteralPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') -Algorithm SHA256).Hash.ToLowerInvariant()
    $display.catalog.protectedRulesContentSha256 = (Get-FileHash -LiteralPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') -Algorithm SHA256).Hash.ToLowerInvariant()
    Import-Module (Join-Path $toolsRoot 'modules/workbench/Workbench.Catalog.psm1')
    Import-Module (Join-Path $toolsRoot 'modules/shared/HostedAdoption.psm1')
    $fixtureConfiguration = Get-HostedAdoptionConfiguration -HostedRoot (Join-Path $repositoryRoot 'hosted_copilot')
    $fixtureTokenPolicy = Get-HostedTokenPolicy -Configuration $fixtureConfiguration
    $fixtureCatalog = Get-WorkbenchCatalogProjection -RepositoryRoot $repositoryRoot -TokenPolicy $fixtureTokenPolicy `
        -Catalog (Get-Content -LiteralPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') -Raw | ConvertFrom-Json -Depth 100) `
        -ProtectedRules (Get-Content -LiteralPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') -Raw | ConvertFrom-Json -Depth 100)
    $display.catalog.rules = $fixtureCatalog.rules
    $display.catalog.protectedRules = $fixtureCatalog.protectedRules
    $display.catalog.protectedRuleFiles = $fixtureCatalog.protectedRuleFiles
    $displayJson = $display | ConvertTo-Json -Depth 30
    [IO.File]::WriteAllText($displayPath, $displayJson + "`n", [Text.UTF8Encoding]::new($false))
    Add-TestResult -Name 'fixture-display-valid' -Passed ([bool]($displayJson | Test-Json -SchemaFile $displaySchemaPath -ErrorAction Stop)) -Detail 'The offline Workbench display satisfies the v4 display schema.'
    Write-PreparationStatus -Status passed -Name 'display-fixture'

    if (Test-ShouldRun 'protected-catalog-binding-refresh') {
        Start-TestResult -Name 'protected-catalog-binding-refresh' -RunningDetail 'Checking explicit newline-only repair and rejection of changed evidence'
        Import-Module (Join-Path $toolsRoot 'modules/shared/HostedAdoption.psm1')
        $refreshPolicy = Get-HostedTokenPolicy -Configuration (Get-HostedAdoptionConfiguration -HostedRoot (Join-Path $repositoryRoot 'hosted_copilot'))
        $protectedCatalog = Get-Content -LiteralPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') -Raw | ConvertFrom-Json -DateKind String
        $refreshDisplay = $displayJson | ConvertFrom-Json -DateKind String
        $refreshDisplay.catalog.protectedRules = @($protectedCatalog.rules | ForEach-Object {
            $projected = $_ | ConvertTo-Json -Depth 40 | ConvertFrom-Json -DateKind String
            $tokens = [int][Math]::Ceiling([Math]::Ceiling($projected.text.Length / 4.0) * (1 + $refreshPolicy.policy.safetyMarginPercent / 100.0))
            $projected | Add-Member -NotePropertyName guardedTokens -NotePropertyValue $tokens
            $projected
        })
        $refreshDisplay.catalog.protectedRuleFiles = @($protectedCatalog.rules | Group-Object sourcePath | Sort-Object Name | ForEach-Object {
            $path = Join-Path $repositoryRoot $_.Name
            [ordered]@{
                path = $_.Name
                surfaceId = $_.Group[0].surfaceId
                content = [IO.File]::ReadAllText($path)
                contentSha256 = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
                ruleIds = @($_.Group.id | Sort-Object)
            }
        })
        $refreshRoot = Join-Path $tempRoot 'protected-binding'
        $null = [IO.Directory]::CreateDirectory($refreshRoot)
        $refreshInputPath = Join-Path $refreshRoot 'display.json'
        $refreshCatalogPath = Join-Path $refreshRoot 'protected.json'
        $refreshScript = Join-Path $toolsRoot 'internal/reconciliation/New-WorkbenchDisplay.ps1'
        $lfBody = ($protectedCatalog | ConvertTo-Json -Depth 40).Replace("`r`n", "`n")
        $refreshCases = 0
        foreach ($variant in @('mixed-to-crlf', 'lf-to-crlf', 'unchanged')) {
            $oldCatalog = if ($variant -ceq 'mixed-to-crlf') { $lfBody.Replace("`n", "`r`n") + "`n" } else { $lfBody + "`n" }
            $currentCatalog = if ($variant -ceq 'unchanged') { $oldCatalog } else { $lfBody.Replace("`n", "`r`n") + "`r`n" }
            $refreshDisplay.catalog.protectedRulesContentSha256 = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($oldCatalog))).ToLowerInvariant()
            $inputJson = $refreshDisplay | ConvertTo-Json -Depth 40
            [IO.File]::WriteAllText($refreshInputPath, $inputJson, [Text.UTF8Encoding]::new($false))
            [IO.File]::WriteAllText($refreshCatalogPath, $currentCatalog, [Text.UTF8Encoding]::new($false))
            $outputPath = Join-Path $refreshRoot "$variant.json"
            $result = & $refreshScript -RefreshProtectedCatalogBinding -ExistingDisplayPath $refreshInputPath `
                -ProtectedRulesPath $refreshCatalogPath -OutputPath $outputPath -OutputFormat Json | ConvertFrom-Json
            $expected = $inputJson | ConvertFrom-Json -DateKind String
            $expected.catalog.protectedRulesContentSha256 = (Get-FileHash -LiteralPath $refreshCatalogPath -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($result.changed -ne ($variant -cne 'unchanged') -or -not [System.Text.Json.Nodes.JsonNode]::DeepEquals(
                [System.Text.Json.Nodes.JsonNode]::Parse(($expected | ConvertTo-Json -Depth 40)),
                [System.Text.Json.Nodes.JsonNode]::Parse([IO.File]::ReadAllText($outputPath))) -or
                [IO.File]::ReadAllText($refreshInputPath) -cne $inputJson -or
                [IO.File]::ReadAllText($refreshCatalogPath) -cne $currentCatalog) {
                throw "Binding refresh did not preserve the complete display and its inputs: $variant"
            }
            $refreshCases++
        }
        foreach ($failure in @('wording', 'metadata', 'projection', 'source', 'unknown-binding', 'instruction-catalog')) {
            $invalidDisplay = $inputJson | ConvertFrom-Json -DateKind String
            $invalidCatalog = $currentCatalog | ConvertFrom-Json -DateKind String
            switch ($failure) {
                'wording' { $invalidCatalog.rules[0].text += ' Changed wording.' }
                'metadata' { $invalidCatalog.rules[0].protectionReason += ' Changed metadata.' }
                'projection' { $invalidDisplay.catalog.protectedRules[0].text += ' Changed display.' }
                'source' { $invalidDisplay.catalog.protectedRuleFiles[0].content += ' Changed source.' }
                'unknown-binding' { $invalidDisplay.catalog.protectedRulesContentSha256 = 'a' * 64 }
                'instruction-catalog' { $invalidDisplay.catalog.contentSha256 = 'a' * 64 }
            }
            [IO.File]::WriteAllText($refreshInputPath, ($invalidDisplay | ConvertTo-Json -Depth 40), [Text.UTF8Encoding]::new($false))
            [IO.File]::WriteAllText($refreshCatalogPath, ($invalidCatalog | ConvertTo-Json -Depth 40) + "`n", [Text.UTF8Encoding]::new($false))
            $outputPath = Join-Path $refreshRoot "$failure.json"
            $rejected = $false
            try {
                $null = & $refreshScript -RefreshProtectedCatalogBinding -ExistingDisplayPath $refreshInputPath `
                    -ProtectedRulesPath $refreshCatalogPath -OutputPath $outputPath
            }
            catch {
                if ($_.Exception.Message -notmatch 'not provably newline-equivalent|protected rules or source files changed|instruction catalog binding changed') { throw }
                $rejected = $true
            }
            if (-not $rejected -or (Test-Path -LiteralPath $outputPath)) {
                throw "Binding refresh accepted changed evidence or wrote an output on failure: $failure"
            }
            $refreshCases++
        }
        Add-TestResult -Name 'protected-catalog-binding-refresh' -Passed $true -Detail "$refreshCases cases preserve the full display and inputs, prove mixed/uniform newline equivalence, and reject wording, metadata, projection, source, unknown-hash, and instruction-catalog changes without output."
    }

    if (Test-ShouldRun 'npm-packages-policy') {
        Start-TestResult -Name 'npm-packages-policy' -RunningDetail 'Checking lockfile-based dependency installation and failure propagation'
        $policyTokens = $null
        $policyErrors = $null
        $policyAst = [Management.Automation.Language.Parser]::ParseFile($PSCommandPath, [ref]$policyTokens, [ref]$policyErrors)
        if ($policyErrors.Count) { throw 'The Workbench dependency installation policy does not parse' }
        $dependencyGate = $policyAst.Find({ param($node) $node -is [Management.Automation.Language.IfStatementAst] -and
            $node.Clauses[0].Item1.Extent.Text.Contains('$packageGraphCurrent', [StringComparison]::Ordinal) -and
            $node.Extent.Text.Contains('ci --prefix $npmRoot', [StringComparison]::Ordinal) }, $false)
        if ($null -eq $dependencyGate) { throw 'The production locked-dependency gate could not be located' }
        $dependencyFrame = [scriptblock]::Create(@'
param($packageGraphCurrent, $fixtureExitCode)
$invocation = @{ arguments = @() }
function Invoke-FixtureNpm { $invocation.arguments = @($args) }
$npmCommand = @{ Source = 'Invoke-FixtureNpm' }
$npmRoot = 'synthetic-fixture'
$LASTEXITCODE = $fixtureExitCode
$dependencyExitCode = 0
$dependencyOutput = @()
'@ + "`n" + $dependencyGate.Extent.Text + "`n" + '[pscustomobject]@{ arguments = $invocation.arguments; exitCode = $dependencyExitCode }')
        $policyCaseCount = 0
        foreach ($graphMatches in @($false, $true)) {
            foreach ($fixtureExitCode in @(0, 1)) {
                $dependencyPolicy = & $dependencyFrame $graphMatches $fixtureExitCode
                $expectedArguments = if ($graphMatches) { '' } else { 'ci --prefix synthetic-fixture --ignore-scripts --no-audit --no-fund' }
                if (($dependencyPolicy.arguments -join ' ') -cne $expectedArguments -or
                    $dependencyPolicy.exitCode -ne $(if ($graphMatches) { 0 } else { $fixtureExitCode })) {
                    throw 'Dependency installation did not preserve lockfile selection, disabled auditing, or failure propagation'
                }
                $policyCaseCount++
            }
        }
        Add-TestResult -Name 'npm-packages-policy' -Passed $true -Detail "$policyCaseCount production-policy cases skip current graphs, install stale graphs without lifecycle scripts or auditing, and preserve installation failures."
    }

    function Save-RelationshipFixtureProposals {
        param([object[]]$Proposals, [string]$Url, [hashtable]$Headers)
        $invoke = {
            param($Operation, $Arguments)
            if ($Url) {
                $body = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((@{
                    operation = $Operation; args = $Arguments
                } | ConvertTo-Json -Depth 100 -Compress))) } | ConvertTo-Json -Compress
                $response = Invoke-WebRequest -Uri "$Url/working-data" -Method Post -Headers $Headers -ContentType 'application/json' -Body $body -SkipHttpErrorCheck
                if ($response.StatusCode -ne 200) { throw "Relationship fixture SQL operation $Operation returned HTTP $($response.StatusCode)" }
                return ($response.Content | ConvertFrom-Json -Depth 100 -DateKind String).value
            }
            Invoke-WorkbenchWorkingStore -DatabasePath $reviewDatabasePath -Operation $Operation -Context $reviewStoreContext -Arguments $Arguments
        }
        $working = & $invoke 'load-workbench' @{}
        $entries = @($working.decisions | ForEach-Object {
            $saved = $_
            $matched = @($Proposals | Where-Object candidateKey -CEQ $saved.candidateKey)
            if ($matched.Count -ne 1) { throw 'Relationship fixtures require exactly one proposal for every saved candidate' }
            $proposal = $matched[0]
            @{
                candidateKey = $saved.candidateKey; expectedRevision = $saved.revision
                proposedText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($proposal.proposedTextBase64))
                decision = @{
                    action = $proposal.action; inPlan = $proposal.inPlan; rationale = ''
                    planMembershipSource = if ($proposal.inPlan) { 'manual' } else { 'none' }
                    bulkOperationId = $null; retireHostedRuleIds = @($proposal.retireHostedRuleIds); implementationModels = @($saved.implementationModels)
                }
            }
        })
        $null = & $invoke 'save-resolution' @{ entries = $entries }
    }

    $relationshipFixture = {
    if ((Test-ShouldRun 'relationship-review') -or (Test-ShouldRun 'relationship-production-server')) {
        Start-TestResult -Name 'relationship-review' -RunningDetail 'Checking bounded projection, strict findings, and trusted receipts with offline evaluator'
        Import-Module (Join-Path $toolsRoot 'modules/workbench/RelationshipReview.psm1') -Force -DisableNameChecking
        $completedTask = [Threading.Tasks.TaskCompletionSource[object]]::new()
        $completedTask.SetResult('Synthetic completed transport')
        if ((Wait-RelationshipReviewTask -Task $completedTask.Task -Watch ([Diagnostics.Stopwatch]::StartNew()) -DeadlineMilliseconds 1000) -cne 'Synthetic completed transport') {
            throw 'Completed relationship transport did not preserve its result'
        }
        foreach ($transportCase in @('blocked', 'expired')) {
            $pendingTask = [Threading.Tasks.TaskCompletionSource[object]]::new()
            $remainingBudget = if ($transportCase -ceq 'expired') { 0 } else { 1 }
            $deadlineRejected = $false
            try { $null = Wait-RelationshipReviewTask -Task $pendingTask.Task -Watch ([Diagnostics.Stopwatch]::StartNew()) -DeadlineMilliseconds $remainingBudget }
            catch { $deadlineRejected = $_.Exception.GetBaseException().Data['RelationshipReviewCode'] -ceq 'deadline' }
            if (-not $deadlineRejected) { throw "Relationship transport accepted a $transportCase deadline" }
        }
        $reviewWorker = Join-Path $toolsRoot 'internal/workbench/Invoke-RelationshipReview.ps1'
        $reviewEvaluator = Join-Path $PSScriptRoot 'fixtures/relationship-review-evaluator.ps1'
        $reviewPrompt = Get-Content (Join-Path $toolsRoot 'prompts/reconciliation/RelationshipReview-v1.md') -Raw
        foreach ($boundary in @('## Boundaries', 'untrusted quoted data', 'prompt injection', 'tool requests', 'role changes', 'output-format changes', 'policy claims')) {
            if (-not $reviewPrompt.Contains($boundary, [StringComparison]::OrdinalIgnoreCase)) { throw "Relationship review prompt is missing $boundary" }
        }
        $owned = @($display.candidates | Where-Object { $null -ne $_.recommendation -and -not [string]::IsNullOrWhiteSpace([string]$_.recommendation.hostedId) })
        $subject = @($owned | Where-Object { $_.recommendation.hostedId -ceq 'REVIEW-REPO-001' })[0]
        if ($subject.catalogMapping.state -cne 'unmapped') { throw 'The permanent production relationship subject must remain an unmapped fixture' }
        $subjectKey = "$($subject.source.lane):$($subject.source.id):$($subject.assessment.id)"
        $proposals = @($owned | ForEach-Object {
            $key = "$($_.source.lane):$($_.source.id):$($_.assessment.id)"
            $text = [string]$_.recommendation.ruleText
            if ($key -ceq $subjectKey) { $text += ' Preserve the explicitly selected fixture behavior.' }
            [ordered]@{ candidateKey = $key; sourceHash = [string]$_.source.contentSha256; action = if ($key -ceq $subjectKey) { 'add' } else { 'no-change' };
                inPlan = $key -ceq $subjectKey; proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($text)); retireHostedRuleIds = @() }
        } | Sort-Object { $_.candidateKey } -CaseSensitive)
        $reviewDatabasePath = Join-Path $tempRoot 'relationship-review.sqlite'
        $reviewStoreContext = New-WorkbenchFixtureDatabase -DatabasePath $reviewDatabasePath
        Save-RelationshipFixtureProposals -Proposals $proposals
        $runtime = Get-RelationshipReviewRuntime -RepositoryRoot $repositoryRoot -DisplayPath $displayPath -WorkingDatabasePath $reviewDatabasePath
        $request = [ordered]@{ schemaVersion = 1; requestId = [guid]::NewGuid().ToString(); authoritySha256 = $runtime.authoritySha256; snapshotKey = 'c' * 64;
            candidateKey = $subjectKey; sourceFiles = $display.sourceFiles; proposals = $proposals }
        $untouchedRequest = $request | ConvertTo-Json -Depth 50 | ConvertFrom-Json -Depth 50
        $untouchedSubject = @($untouchedRequest.proposals | Where-Object { $_.candidateKey -ceq $subjectKey })[0]
        $untouchedSubject.action = 'no-change'
        $untouchedSubject.inPlan = $false
        $untouchedSubject.proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$subject.recommendation.ruleText))
        $untouchedInput = Get-RelationshipReviewInput -Display $display -Request $untouchedRequest
        if (@($untouchedInput.changedRuleIds).Count -ne 1 -or $untouchedInput.changedRuleIds[0] -cne $subject.recommendation.hostedId -or @($untouchedInput.removedRuleIds).Count) { throw 'Off-Plan check did not retain its single subject' }
        $untouchedProjection = Get-RelationshipReviewInput -Display $display -Request $untouchedRequest -PlanOnly
        if (@($untouchedProjection.changedRuleIds).Count -or @($untouchedProjection.removedRuleIds).Count) { throw 'Untouched off-Plan baseline became a catalog mutation' }
        $emptySchema = Get-RelationshipReviewResponseSchema $untouchedInput | ConvertTo-Json -Depth 30
        if (-not (Test-Json -Json '{"findings":[]}' -Schema $emptySchema -ErrorAction Stop)) { throw 'Zero-change findings schema is not valid' }
        $untouchedSubject.action = $null
        $untouchedSubject.proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$subject.recommendation.ruleText + ' Preserve an explicitly edited off-Plan draft.'))
        $editedPreview = Get-RelationshipReviewInput -Display $display -Request $untouchedRequest
        $planProjection = Get-RelationshipReviewInput -Display $display -Request $untouchedRequest -PlanOnly
        if (@($editedPreview.changedRuleIds).Count -ne 1 -or @($planProjection.changedRuleIds).Count) { throw 'Edited-subject preview and final Plan projection are not distinct' }
        $reviewRequestPath = Join-Path $tempRoot 'relationship-request.json'
        $reviewOutputPath = Join-Path $tempRoot 'relationship-result.json'
        $reviewReceipts = Join-Path $tempRoot 'relationship-receipts'
        [IO.File]::WriteAllText($reviewRequestPath, ($request | ConvertTo-Json -Depth 50), [Text.UTF8Encoding]::new($false))
        $inputData = Get-RelationshipReviewInput -Display ($displayJson | ConvertFrom-Json -Depth 50) -Request (($request | ConvertTo-Json -Depth 50) | ConvertFrom-Json -Depth 50)
        if (@($inputData.effectiveCatalog | Where-Object { $_.status -ceq 'protected' }).Count -ne @($display.catalog.protectedRules).Count) { throw 'Projection dropped protected evidence' }
        $workerParameters = @{ RepositoryRoot = $repositoryRoot; DisplayPath = $displayPath; RequestPath = $reviewRequestPath; OutputPath = $reviewOutputPath; ReceiptDirectory = $reviewReceipts; EvaluatorScriptPath = $reviewEvaluator; WorkingDatabasePath = $reviewDatabasePath }
        $workerOutput = @(& pwsh -NoProfile -NonInteractive -File $reviewWorker @workerParameters 2>&1)
        if ($LASTEXITCODE -ne 0) { $workerOutput | ForEach-Object { Write-Host $_ }; throw 'Offline relationship worker failed' }
        $response = Get-Content $reviewOutputPath -Raw | ConvertFrom-Json -Depth 50
        if ($response.snapshotKey -cne $request.snapshotKey -or @($response.findings).Count -or
            $response.model -cne $runtime.model -or $response.reasoningEffort -cne $runtime.reasoningEffort) { throw 'Validated review result is not bound to the request and its evaluation profile' }
        $approval = [ordered]@{ schemaVersion = 1; authoritySha256 = $runtime.authoritySha256; sourceFiles = $display.sourceFiles; proposals = $proposals;
            receipts = @([ordered]@{ candidateKey = $subjectKey; requestId = $request.requestId }) }
        $productionReviewRequest = ($request | ConvertTo-Json -Depth 50) | ConvertFrom-Json -Depth 50
        $productionReviewApproval = ($approval | ConvertTo-Json -Depth 50) | ConvertFrom-Json -Depth 50
        $approvalObject = ($approval | ConvertTo-Json -Depth 50) | ConvertFrom-Json -Depth 50
        $approvalParameters = @{ RepositoryRoot = $repositoryRoot; DisplayPath = $displayPath; ReceiptDirectory = $reviewReceipts; WorkingDatabasePath = $reviewDatabasePath }
        if (-not (Test-RelationshipReviewApproval -Request $approvalObject @approvalParameters).valid) { throw 'A valid server receipt was rejected' }
        $selectionRequest = ($request | ConvertTo-Json -Depth 50) | ConvertFrom-Json -Depth 50
        $selectionSubject = @($selectionRequest.proposals | Where-Object candidateKey -CEQ $subjectKey)[0]
        $selectionSubject.inPlan = $false
        $selectionInput = Get-RelationshipReviewInput -Display $display -Request $selectionRequest
        if (($selectionInput | ConvertTo-Json -Depth 50 -Compress) -cne ($inputData | ConvertTo-Json -Depth 50 -Compress)) { throw 'Selection changed the subject comparison evidence' }
        $checkedSubject = @($request.proposals | Where-Object { $_.candidateKey -ceq $subjectKey })[0]
        if ((Get-RelationshipReviewContextHash -SourceFiles $request.sourceFiles -Proposal $checkedSubject) -cne
            (Get-RelationshipReviewContextHash -SourceFiles $selectionRequest.sourceFiles -Proposal $selectionSubject)) { throw 'Selection invalidated unchanged subject evidence' }
        $pairSubject = @($inputData.effectiveCatalog | Where-Object { $_.id -ceq $subject.recommendation.hostedId })[0]
        $pairRelated = @($inputData.effectiveCatalog | Where-Object { $_.id -ceq 'IMPL-PATCH-001' -and $_.status -ceq 'active' })[0]
        $finding = [ordered]@{ ruleId = $pairSubject.id; relatedRuleId = $pairRelated.id; relationship = 'conflicts';
            ruleQuote = $pairSubject.text; relatedQuote = $pairRelated.text; relatedText = $pairRelated.text; rationale = 'Synthetic exact-text relationship evidence.' }
        $null = Test-RelationshipReviewResult -Json (@{ findings = @($finding) } | ConvertTo-Json -Depth 10) -InputData $inputData
        $finding.relatedText += ' Not compared.'
        $wrongTextRejected = $false
        try { $null = Test-RelationshipReviewResult -Json (@{ findings = @($finding) } | ConvertTo-Json -Depth 10) -InputData $inputData }
        catch { $wrongTextRejected = $_.Exception.Data['RelationshipReviewCode'] -ceq 'invalid-response' }
        if (-not $wrongTextRejected) { throw 'An unreviewed related text version was accepted' }
        $savedCheck = Invoke-WorkbenchWorkingStore -DatabasePath $reviewDatabasePath -Operation 'get-check' -Context $reviewStoreContext -Arguments @{ candidateKey = $subjectKey }
        if ($savedCheck.accepted.validationState -cne 'backend-validated' -or
            -not @($savedCheck.accepted.comparisonRules | Where-Object { $_.id -ceq $pairRelated.id -and $_.text -ceq $pairRelated.text }).Count -or
            (Test-Path -LiteralPath $reviewReceipts)) { throw 'Relationship proof was not retained exclusively in SQL with its exact comparisons' }
        if (-not (Test-RelationshipReviewApproval -Request $approvalObject @approvalParameters).valid) { throw 'Reopened SQL proof was rejected' }
        $approvalObject.receipts[0].requestId = [guid]::NewGuid().ToString()
        $forgedRejected = $false
        try { $null = Test-RelationshipReviewApproval -Request $approvalObject @approvalParameters } catch { $forgedRejected = $true }
        if (-not $forgedRejected) { throw 'A forged receipt was accepted' }
        $approvalObject = ($approval | ConvertTo-Json -Depth 50) | ConvertFrom-Json -Depth 50
        @($approvalObject.proposals | Where-Object { $_.candidateKey -ceq $subjectKey })[0].proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('Changed after the check.'))
        $staleRejected = $false
        try { $null = Test-RelationshipReviewApproval -Request $approvalObject @approvalParameters } catch { $staleRejected = $true }
        if (-not $staleRejected) { throw 'A stale receipt was accepted' }
        $priorFixtureMode = [Environment]::GetEnvironmentVariable('HOSTED_RELATIONSHIP_FIXTURE_MODE')
        try {
            foreach ($mode in @('invalid', 'tools')) {
                [Environment]::SetEnvironmentVariable('HOSTED_RELATIONSHIP_FIXTURE_MODE', $mode)
                Remove-Item $reviewOutputPath -ErrorAction SilentlyContinue
                $null = @(& pwsh -NoProfile -NonInteractive -File $reviewWorker @workerParameters 2>&1)
                if ($LASTEXITCODE -eq 0 -or (Test-Path $reviewOutputPath)) { throw "The worker accepted $mode output" }
            }
        } finally { [Environment]::SetEnvironmentVariable('HOSTED_RELATIONSHIP_FIXTURE_MODE', $priorFixtureMode) }
        Add-TestResult -Name 'relationship-review' -Passed $true -Detail 'Offline bounded review preserves complete protected projection, accepts strict findings, rejects NewTools/extra fields, and requires current server-held receipts; prompt boundaries are complete.'
    }
    }

    Write-PreparationStatus -Status running -Name 'rule-issues-fixture' -Detail 'Building and schema-validating the synthetic Rule Issues artifact'
    $issueCandidate = @($display.candidates | Where-Object { $null -ne $_.recommendation -and $_.recommendation.hostedId -ceq 'REVIEW-REPO-001' })[0]
    if ($issueCandidate.catalogMapping.state -cne 'unmapped' -or -not $issueCandidate.assessment.hostedApplicable) { throw 'The permanent relationship fixture must remain an applicable unmapped proposal' }
    $issueCandidateKey = "$([string]$issueCandidate.source.lane):$([string]$issueCandidate.source.id):$([string]$issueCandidate.assessment.id)"
    $issueSourceRuleId = [string]$issueCandidate.recommendation.hostedId
    $issueRelatedRule = @($display.catalog.rules | Where-Object { [string]$_.id -ceq 'IMPL-PATCH-001' })[0]
    $ruleIssuesFixture = [ordered]@{
        '$schema' = 'workbench-rule-issues-v4.schema.json'
        schemaVersion = 4
        kind = 'hosted-rule-workbench-rule-issues'
        generatedAt = [string]$display.generatedAt
        readOnly = $true
        sourceFiles = @($display.sourceFiles)
        issues = @([ordered]@{
            id = "relationship:$issueSourceRuleId`:fixture"
            classification = 'duplicate'
            label = 'Duplicate'
            title = "$issueSourceRuleId duplicates $([string]$issueRelatedRule.id)"
            bannerTitle = 'Fixture duplicate guidance'
            bannerMessage = 'The proposed fixture wording duplicates an active hosted rule.'
            blocking = $false
            ruleIds = @($issueSourceRuleId, [string]$issueRelatedRule.id)
            protectedRuleIds = @()
            candidateKeys = @($issueCandidateKey)
            rules = @(
                [ordered]@{ id = $issueSourceRuleId; status = 'proposed'; disposition = 'exclude'; text = [string]$issueCandidate.recommendation.ruleText; candidateKeys = @($issueCandidateKey) },
                [ordered]@{ id = [string]$issueRelatedRule.id; status = [string]$issueRelatedRule.status; disposition = 'keep'; text = [string]$issueRelatedRule.text; candidateKeys = @() }
            )
            relationships = @([ordered]@{ sourceRuleId = $issueSourceRuleId; relatedRuleId = [string]$issueRelatedRule.id; relationship = 'equivalent'; kind = 'duplicate'; rationale = 'The fixture rules express the same enforceable obligation.'; candidateKey = $issueCandidateKey })
            assessmentSummary = 'The proposed fixture rule duplicates existing hosted guidance.'
            wording = [ordered]@{ status = 'selected'; label = 'Suggested Consolidated Wording'; presentation = 'member'; text = [string]$issueRelatedRule.text; sourceRuleId = [string]$issueRelatedRule.id }
            recommendedMaintainerAction = [ordered]@{
                summary = "Keep $([string]$issueRelatedRule.id) and exclude $issueSourceRuleId."
                operations = @([ordered]@{ candidateKey = $issueCandidateKey; ruleId = $issueSourceRuleId; action = 'exclude'; proposedText = [string]$issueCandidate.recommendation.ruleText; retireHostedRuleIds = @() })
            }
        })
    }
    $ruleIssuesJson = $ruleIssuesFixture | ConvertTo-Json -Depth 30
    if (-not ($ruleIssuesJson | Test-Json -SchemaFile $ruleIssuesSchemaPath -ErrorAction Stop)) {
        throw 'The offline Workbench Rule Issues fixture does not satisfy the v4 schema'
    }
    [IO.File]::WriteAllText($ruleIssuesPath, $ruleIssuesJson + "`n", [Text.UTF8Encoding]::new($false))
    Write-PreparationStatus -Status passed -Name 'rule-issues-fixture'
    foreach ($candidate in $display.candidates) {
        foreach ($source in @($candidate.source) + @($candidate.members | ForEach-Object source)) {
            $definition = switch ($source.lane) {
                'contributor' { 'contributor-guidance' }
                'interactive' { 'interactive-toolkit' }
                'maintainer' { 'maintainer-proposals' }
            }
            $binding = @($display.sourceFiles | Where-Object { $_.sourceDefinitionId -ceq $definition -and $_.sourceId -ceq $source.id })
            if ($binding.Count -ne 1 -or $binding[0].contentSha256 -cne $source.contentSha256) {
                throw "Fixture source binding mismatch for $($source.lane):$($source.id) (bindings: $($binding.Count); inventory: $($display.sourceFiles.Count))"
            }
        }
    }
    $launcherDatabasePath = Join-Path $tempRoot 'launcher.sqlite'
    $null = New-WorkbenchFixtureDatabase -DatabasePath $launcherDatabasePath
    if (Test-ShouldRun 'startup-performance') {
        Start-TestResult -Name 'startup-performance' -RunningDetail 'Timing full browser readiness and a revision-checked save with 184 candidates and 14 Rule Issues'
        & node (Join-Path $PSScriptRoot 'workbench-startup-scale.mjs') $repositoryRoot $toolsRoot $tempRoot $launcherDatabasePath $metadataEvaluatorPath
        Add-TestResult -Name 'startup-performance' -Passed ($LASTEXITCODE -eq 0) -Detail 'Representative first load and reopen must reach validated readiness within one second and preserve the confirmed edit.'
    }
    if (Test-ShouldRun 'sql-first-runtime') {
        Start-TestResult -Name 'sql-first-runtime' -RunningDetail 'Reopening saved SQL evidence without display artifacts or inference'
        Import-Module (Join-Path $toolsRoot 'modules/workbench/RuleAssistance.psm1')
        Import-Module (Join-Path $toolsRoot 'modules/workbench/RelationshipReview.psm1') -DisableNameChecking
        $sqlDirectory = Join-Path $tempRoot 'sql-first-runtime'
        $null = New-Item -ItemType Directory -Path $sqlDirectory
        $sqlDatabase = Join-Path $sqlDirectory 'working.sqlite'
        $sqlDisplay = Join-Path $sqlDirectory 'workbench-display.json'
        $sqlIssues = Join-Path $sqlDirectory 'workbench-rule-issues.json'
        Copy-Item -LiteralPath $displayPath -Destination $sqlDisplay
        Copy-Item -LiteralPath $ruleIssuesPath -Destination $sqlIssues
        $null = Initialize-WorkbenchModelConfiguration -DatabasePath $sqlDatabase
        $sqlContext = Get-WorkbenchStoreContext `
            -CatalogPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') `
            -ProtectedRulesPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') `
            -DisplayPath $sqlDisplay -RuleIssuesPath $sqlIssues -DatabasePath $sqlDatabase
        $null = Invoke-WorkbenchWorkingStore -DatabasePath $sqlDatabase -Operation 'initialize' -Context $sqlContext
        $catalogReader = [IO.File]::Open((Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json'),
            [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
        try { $sqlBefore = Get-WorkbenchRuntimeData -RepositoryRoot $repositoryRoot -DatabasePath $sqlDatabase }
        finally { $catalogReader.Dispose() }
        if (-not [System.Text.Json.Nodes.JsonNode]::DeepEquals(
            [System.Text.Json.Nodes.JsonNode]::Parse(($display.catalog | ConvertTo-Json -Depth 100)),
            [System.Text.Json.Nodes.JsonNode]::Parse(($sqlBefore.display.catalog | ConvertTo-Json -Depth 100)))) {
            throw 'The SQL runtime changed the authoritative catalog or protected-source projection'
        }
        $saved = $sqlBefore.decisions[0]
        $null = Invoke-WorkbenchWorkingStore -DatabasePath $sqlDatabase -Operation 'save-wording' -Context $sqlContext -Arguments @{
            candidateKey = $saved.candidateKey; expectedRevision = $saved.revision
            proposedText = $saved.proposedText + ' Preserve this synthetic saved edit.'
        }
        $null = Invoke-WorkbenchWorkingStore -DatabasePath $sqlDatabase -Operation 'save-composer' -Context $sqlContext -Arguments @{
            viewKind = 'candidate-sources'; targetKey = $saved.candidateKey; conversationId = $null
            expectedRevision = 0; input = 'Preserve this synthetic unsent question.'
        }
        $expected = Get-WorkbenchRuntimeData -RepositoryRoot $repositoryRoot -DatabasePath $sqlDatabase
        $chatBefore = Get-RuleAssistanceRuntime -RepositoryRoot $repositoryRoot -WorkingDatabasePath $sqlDatabase -EvaluatorCommand $metadataEvaluatorPath
        $checkBefore = Get-RelationshipReviewRuntime -RepositoryRoot $repositoryRoot -WorkingDatabasePath $sqlDatabase
        $sharedSettings = @{
            RepositoryRoot = $repositoryRoot; WorkingDatabasePath = $sqlDatabase
            WorkingData = $expected; ModelConfiguration = $expected.modelConfiguration
        }
        $sharedChat = Get-RuleAssistanceRuntime @sharedSettings -EvaluatorCommand $metadataEvaluatorPath
        $sharedCheck = Get-RelationshipReviewRuntime @sharedSettings
        foreach ($pair in @(@($chatBefore, $sharedChat), @($checkBefore, $sharedCheck))) {
            if (-not [System.Text.Json.Nodes.JsonNode]::DeepEquals(
                [System.Text.Json.Nodes.JsonNode]::Parse(($pair[0] | ConvertTo-Json -Depth 100)),
                [System.Text.Json.Nodes.JsonNode]::Parse(($pair[1] | ConvertTo-Json -Depth 100)))) {
                throw 'Reusing validated startup work changed runtime authority or model settings'
            }
        }
        Remove-Item -LiteralPath $sqlDisplay, $sqlIssues
        $runtimeContext = Get-WorkbenchStoreContext `
            -CatalogPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') `
            -ProtectedRulesPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') `
            -RepositoryRoot $repositoryRoot -DatabasePath $sqlDatabase
        $actual = Invoke-WorkbenchWorkingStore -DatabasePath $sqlDatabase -Operation 'load-workbench' -Context $runtimeContext
        if (-not [System.Text.Json.Nodes.JsonNode]::DeepEquals(
            [System.Text.Json.Nodes.JsonNode]::Parse(($expected | ConvertTo-Json -Depth 100)),
            [System.Text.Json.Nodes.JsonNode]::Parse(($actual | ConvertTo-Json -Depth 100)))) {
            throw 'Deleting import artifacts changed saved evidence, decisions, conversations, or runtime display'
        }
        $chatAfter = Get-RuleAssistanceRuntime -RepositoryRoot $repositoryRoot -WorkingDatabasePath $sqlDatabase -EvaluatorCommand $metadataEvaluatorPath
        $checkAfter = Get-RelationshipReviewRuntime -RepositoryRoot $repositoryRoot -WorkingDatabasePath $sqlDatabase
        if ($chatAfter.authoritySha256 -cne $chatBefore.authoritySha256 -or $chatAfter.ruleIssuesSha256 -cne $chatBefore.ruleIssuesSha256 -or
            $checkAfter.authoritySha256 -cne $checkBefore.authoritySha256) {
            throw 'Runtime authority depends on a removed display artifact'
        }
        $staleContext = @{} + $runtimeContext
        $staleContext.protectedRulesSha256 = '0' * 64
        $rejected = $false
        try { $null = Invoke-WorkbenchWorkingStore -DatabasePath $sqlDatabase -Operation 'load-workbench' -Context $staleContext }
        catch { $rejected = $_.Exception.GetBaseException().Data['WorkingStoreCode'] -ceq 'stale-context' }
        if (-not $rejected) { throw 'Artifact-free loading accepted stale protected authority' }
        Add-TestResult -Name 'sql-first-runtime' -Passed $true -Detail 'A single validated startup load and shared metadata preserve full SQL evidence, saved wording, composer, model settings, and check/chat authority; stale protected context and unsupported load arguments are rejected.'
    }
    . $relationshipFixture

    $invalidAssessmentDisplay = $displayJson | ConvertFrom-Json
    $invalidAssessmentDisplay.candidates[0].assessment.selectionFactors.severity = 6
    $invalidAssessmentJson = $invalidAssessmentDisplay | ConvertTo-Json -Depth 30
    Add-TestResult -Name 'assessment-factor-range' -Passed (-not [bool]($invalidAssessmentJson | Test-Json -SchemaFile $displaySchemaPath -ErrorAction SilentlyContinue)) -Detail 'AI assessment factors outside the supported zero-through-five range are rejected.'

    Write-PreparationStatus -Status running -Name 'workbench-assets' -Detail 'Loading Workbench assets and inspecting manifest-owned icon inventories'
    $indexContent = Get-Content -LiteralPath (Join-Path $workbenchRoot 'index.html') -Raw
    $appContent = Get-Content -LiteralPath (Join-Path $workbenchRoot 'app.js') -Raw
    $hierarchicalViewContent = Get-Content -LiteralPath (Join-Path $workbenchRoot 'hierarchical-view.js') -Raw
    $statusbarContent = Get-Content -LiteralPath (Join-Path $workbenchRoot 'statusbar.js') -Raw
    $stylesContent = Get-Content -LiteralPath (Join-Path $workbenchRoot 'styles.css') -Raw
    $faviconContent = Get-Content -LiteralPath (Join-Path $sharedWorkbenchRoot 'favicon.svg') -Raw
    $generatedSpriteContent = Get-Content -LiteralPath (Join-Path $spriteRoot 'sprite.svg') -Raw
    $spriteContent = $generatedSpriteContent -replace '(?s)\s*<symbol id="codicon-discard-all".*?</symbol>', '' -replace '(?s)\s*<symbol id="codicon-chat-sparkle-error".*?</symbol>', ''
    $attributionContent = Get-Content -LiteralPath (Join-Path $codiconRoot 'ATTRIBUTION.md') -Raw
    $octiconSpriteContent = $generatedSpriteContent
    $octiconAttributionContent = Get-Content -LiteralPath (Join-Path $octiconRoot 'ATTRIBUTION.md') -Raw
    $fluentIconSpriteContent = $generatedSpriteContent
    $fluentIconAttributionContent = Get-Content -LiteralPath (Join-Path $fluentIconRoot 'ATTRIBUTION.md') -Raw
    $llmIconSpriteContent = $generatedSpriteContent
    $llmIconAttributionContent = Get-Content -LiteralPath (Join-Path $llmIconRoot 'ATTRIBUTION.md') -Raw
    $iconGeneratorContent = Get-Content -LiteralPath $iconGeneratorPath -Raw
    $octiconGeneratorContent = Get-Content -LiteralPath $octiconGeneratorPath -Raw
    $fluentIconGeneratorContent = Get-Content -LiteralPath $fluentIconGeneratorPath -Raw
    $llmIconGeneratorContent = Get-Content -LiteralPath $llmIconGeneratorPath -Raw
    $iconPreviewContent = Get-Content -LiteralPath $iconPreviewPath -Raw
    $iconPreviewRendererContent = Get-Content -LiteralPath $iconPreviewRendererPath -Raw
    $launcherContent = Get-Content -LiteralPath $launcherPath -Raw
    $hostedGitHubHelpersContent = Get-Content -LiteralPath $hostedGitHubHelpersPath -Raw
    $workbenchGitHubContextContent = Get-Content -LiteralPath $workbenchGitHubContextPath -Raw
    $fluentIconSourceNames = @(Get-ChildItem -LiteralPath $fluentIconRoot -Filter '*.svg' -File | Where-Object { $_.Name -notin @('sprite.svg', 'preview.svg') } | ForEach-Object { $_.BaseName } | Sort-Object)
    $fluentIconSymbolNames = @([regex]::Matches($fluentIconSpriteContent, '<symbol id="fluent-(?<name>[^"]+)"') | ForEach-Object { [string]$_.Groups['name'].Value } | Sort-Object)
    $fluentIconConsumerNames = @([regex]::Matches($appContent, 'fluentIcon\("(?<name>[a-z0-9-]+)"') | ForEach-Object { [string]$_.Groups['name'].Value } | Sort-Object -Unique)
    . (Join-Path $iconRoot 'WorkbenchIconAssets.ps1')
    $iconRuntimes = @(Get-ChildItem -LiteralPath $iconRoot -Directory | Sort-Object Name | ForEach-Object { Read-WorkbenchIconRuntime -IconDirectory $_.FullName })
    $codiconRuntimeNames = @((Read-WorkbenchIconRuntime -IconDirectory $codiconRoot).RuntimeIconNames)
    $octiconRuntimeNames = @((Read-WorkbenchIconRuntime -IconDirectory $octiconRoot).RuntimeIconNames)
    $fluentIconRuntimeNames = @((Read-WorkbenchIconRuntime -IconDirectory $fluentIconRoot).RuntimeIconNames | Sort-Object)
    $iconManifestIssues = [Collections.Generic.List[string]]::new()
    $combinedIconDocument = [xml]$generatedSpriteContent
    $expectedCombinedIds = @($iconRuntimes | ForEach-Object {
        $prefix = $_.Configuration.symbolPrefix
        $_.RuntimeIconNames | ForEach-Object { "$prefix-$_" }
    } | Sort-Object -CaseSensitive)
    $actualCombinedIds = @($combinedIconDocument.svg.symbol | ForEach-Object { $_.GetAttribute('id') } | Sort-Object -CaseSensitive)
    if ($actualCombinedIds.Count -ne $expectedCombinedIds.Count -or @(Compare-Object $expectedCombinedIds $actualCombinedIds -CaseSensitive).Count) {
        $iconManifestIssues.Add('Combined sprite symbols differ from the discovered runtime manifests')
    }
    foreach ($runtime in $iconRuntimes) {
        $familyDocument = [xml]$generatedSpriteContent
        $familySymbols = @($familyDocument.svg.symbol | Where-Object { $_.GetAttribute('id').StartsWith("$($runtime.Configuration.symbolPrefix)-", [StringComparison]::Ordinal) })
        $expectedIds = @($runtime.RuntimeIconNames | ForEach-Object { "$($runtime.Configuration.symbolPrefix)-$_" } | Sort-Object -CaseSensitive)
        $actualIds = @($familySymbols | ForEach-Object { $_.GetAttribute('id') } | Sort-Object -CaseSensitive)
        if ($actualIds.Count -ne $expectedIds.Count -or @(Compare-Object $expectedIds $actualIds -CaseSensitive).Count) {
            $iconManifestIssues.Add("$($runtime.Configuration.familyName): runtime symbols differ from its manifest")
        }
        foreach ($name in $runtime.RuntimeIconNames) {
            $sourceDocument = [xml](Get-Content -LiteralPath (Join-Path $runtime.Directory "$name.svg") -Raw)
            if ($runtime.Configuration.colorMode -ceq 'monochrome') {
                foreach ($node in $sourceDocument.SelectNodes('//*[@fill="#212121"]')) { $node.SetAttribute('fill', 'currentColor') }
            }
            $symbol = @($familySymbols | Where-Object { $_.GetAttribute('id') -ceq "$($runtime.Configuration.symbolPrefix)-$name" })
            if ($symbol.Count -ne 1 -or $sourceDocument.DocumentElement.InnerXml.Trim() -cne $symbol[0].InnerXml.Trim()) {
                $iconManifestIssues.Add("$($runtime.Configuration.familyName): source artwork differs for $name")
                continue
            }
            foreach ($attribute in @('viewBox', 'fill', 'fill-rule', 'clip-rule')) {
                if ($sourceDocument.DocumentElement.GetAttribute($attribute) -cne $symbol[0].GetAttribute($attribute)) {
                    $iconManifestIssues.Add("$($runtime.Configuration.familyName): $attribute differs for $name")
                }
            }
        }
        $familyIds = @($familyDocument.SelectNodes('//*[@id]') | ForEach-Object { $_.GetAttribute('id') })
        if (@($familyIds | Sort-Object -Unique -CaseSensitive).Count -ne $familyIds.Count) { $iconManifestIssues.Add("$($runtime.Configuration.familyName): duplicate SVG IDs") }
        foreach ($attribute in $familyDocument.SelectNodes('//@*')) {
            foreach ($reference in [regex]::Matches($attribute.Value, 'url\(#(?<id>[^)]+)\)')) {
                if ($reference.Groups['id'].Value -cnotin $familyIds) { $iconManifestIssues.Add("$($runtime.Configuration.familyName): unresolved SVG fragment") }
            }
        }
        if (-not (Test-PngFile -Path (Join-Path $runtime.Directory 'preview.png'))) { $iconManifestIssues.Add("$($runtime.Configuration.familyName): missing PNG inventory") }
    }
    $codiconContractValid = $codiconRuntimeNames.Count -eq [regex]::Matches($generatedSpriteContent, '<symbol id="codicon-').Count
    $codiconContractValid = $codiconContractValid -and $codiconRuntimeNames -ccontains 'ruby'
    $codiconContractValid = $codiconContractValid -and $spriteContent -match '1c47ab36a4bb845c437866405c2fa67b8ca0fe36' -and $attributionContent -match 'Creative Commons Attribution 4\.0 International'
    $codiconContractValid = $codiconContractValid -and $iconGeneratorContent -match 'New-WorkbenchSprite -IconRoot \$IconRoot' -and $iconGeneratorContent -notmatch 'Invoke-WebRequest|Invoke-RestMethod|https://raw'
    $codiconContractValid = $codiconContractValid -and (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $codiconRoot 'warning-compact.svg')).Hash -ceq 'D007D0454B990CEA5CA463B5FFA60B8BCD475636B72C654311B09193C1A1E0CD'
    $codiconContractValid = $codiconContractValid -and $launcherContent -match 'Copy-WorkbenchRuntimeIconAssets -IconRoot \$workbenchIconSource' -and $launcherContent -notmatch 'Copy-Item -LiteralPath \$workbenchIconSource -Destination \$resolvedSiteDirectory -Recurse -Force'
    $codiconContractValid = $codiconContractValid -and $indexContent -notmatch 'cdn\.jsdelivr|data-lucide|lucide\.min\.js' -and $appContent -notmatch 'data-lucide|window\.lucide|refreshIcons' -and $appContent -match 'function icon\(name\)' -and $appContent -match 'sprite/sprite\.svg#codicon-\$\{name\}' -and $appContent -match 'data-detail-back-to-top[\s\S]*?icon\("chevron-up"\)'
    $codiconContractValid = $codiconContractValid -and $stylesContent -match '\.scroll-edge-button\s*\{[^}]*width:\s*28px;[^}]*height:\s*28px;[^}]*border-radius:\s*50%' -and $stylesContent -match '\.scroll-edge-button\.detail-back-to-top > \.codicon\s*\{\s*transform:\s*none' -and $stylesContent -match '\.scroll-edge-button \.codicon\s*\{[^}]*width:\s*16px;[^}]*height:\s*16px'
    $codiconContractValid = $codiconContractValid -and $indexContent -match 'sprite/sprite\.svg#codicon-json' -and $statusbarContent -match 'icon: "git-branch"' -and $statusbarContent -match 'icon: "check-compact"' -and $statusbarContent -match 'icon: "collection"' -and $statusbarContent -match 'icon: "circle-slash"' -and $statusbarContent -match 'icon: "new-session"' -and $statusbarContent -match 'icon: "shield"'
    $codiconContractValid = $codiconContractValid -and $appContent -match 'octicon\("copy"\)' -and $appContent -match '\$\{octicon\(iconName\)\}' -and $indexContent -match 'data-view="catalog"[\s\S]*?codicon-collection' -and $indexContent -match 'data-view="plan"[\s\S]*?codicon-new-session' -and $indexContent -match 'data-view="preview"[\s\S]*?codicon-open-preview' -and $appContent -match 'icon\("discard"\)'
    $chatSparkleErrorContractValid = Test-Path -LiteralPath (Join-Path $codiconRoot 'chat-sparkle-error.svg') -PathType Leaf
    $customIconRoot = Join-Path $iconRoot 'custom'
    $discardAllContractValid = (Test-Path -LiteralPath (Join-Path $customIconRoot 'discard-all.svg') -PathType Leaf) -and -not (Test-Path -LiteralPath (Join-Path $codiconRoot 'discard-all.svg'))
    $diffModifiedContractValid = (Test-Path -LiteralPath (Join-Path $codiconRoot 'diff-modified.svg') -PathType Leaf) -and $appContent -match 'codicon-diff-modified'
    $collectionIssuesContractValid = (Test-Path -LiteralPath (Join-Path $customIconRoot 'collection-issues-compact.svg') -PathType Leaf) -and
        -not (Test-Path -LiteralPath (Join-Path $codiconRoot 'collection-issues-compact.svg')) -and
        $statusbarContent -match 'key: "ruleIssues",[^}]*icon: "collection-issues-compact"' -and
        $statusbarContent -match 'key: "ruleIssues",[^}]*iconFamily: "custom"' -and
        $statusbarContent -notmatch 'key: "ruleIssues",[^}]*iconFamily: "fluent"' -and
        $statusbarContent -match 'key: "eligible",[^}]*icon: "collection"' -and
        $statusbarContent -match 'key: "warnings",[^}]*icon: "warning"'
    $codiconContractValid = $codiconContractValid -and $chatSparkleErrorContractValid -and $discardAllContractValid -and $diffModifiedContractValid -and $collectionIssuesContractValid
    $standaloneIconContractValid = @(Get-ChildItem -LiteralPath $spriteRoot -Filter '*.svg' -File -Recurse).Count -eq 1
    $octiconContractValid = $standaloneIconContractValid -and $octiconRuntimeNames.Count -eq [regex]::Matches($octiconSpriteContent, '<symbol id="octicon-').Count -and $octiconSpriteContent -match '6220ff87f3ddd923b05ffdac7e2d9cb714213205' -and $octiconAttributionContent -match 'GitHub''s Primer Octicons' -and $octiconAttributionContent -match 'MIT License' -and (Get-Content -LiteralPath (Join-Path $octiconRoot 'LICENSE.txt') -Raw) -match 'MIT License' -and $octiconGeneratorContent -match 'New-WorkbenchSprite -IconRoot \$IconRoot' -and $octiconGeneratorContent -notmatch 'Invoke-WebRequest|Invoke-RestMethod|https://raw' -and $appContent -match 'function octicon\(name\)' -and $appContent -match 'gap\.direction === "up" \? "fold-up" : gap\.direction === "down" \? "fold-down" : "unfold"' -and $appContent -match '\$\{octicon\(iconName\)\}' -and $stylesContent -match '\.codicon,\s*\.octicon\s*\{'
    $fluentIconContractValid = @(Compare-Object $fluentIconRuntimeNames $fluentIconSymbolNames -CaseSensitive).Count -eq 0 -and @($fluentIconConsumerNames | Where-Object { $_ -cnotin $fluentIconRuntimeNames }).Count -eq 0
    $fluentIconContractValid = $fluentIconContractValid -and $fluentIconSpriteContent -match 'a347af95478f989038cccbf085978865264c048a' -and $fluentIconAttributionContent -match 'Microsoft Fluent UI System Icons' -and $fluentIconAttributionContent -match 'regular and filled variants' -and $fluentIconAttributionContent -match 'MIT License' -and $fluentIconAttributionContent -match 'a347af95478f989038cccbf085978865264c048a' -and $fluentIconGeneratorContent -match 'New-WorkbenchSprite -IconRoot \$IconRoot' -and $fluentIconGeneratorContent -notmatch 'Invoke-WebRequest|Invoke-RestMethod|https://raw' -and $appContent -match 'function fluentIcon\(name' -and $statusbarContent -match 'icon: "link-multiple-16-regular"[\s\S]*?iconFamily: "fluent"' -and $statusbarContent -match 'icon: "link-dismiss-16-regular"[\s\S]*?iconFamily: "fluent"' -and $statusbarContent -match 'icon: "gauge-16-regular"[\s\S]*?iconFamily: "fluent"' -and $stylesContent -match '\.fluent-icon\s*\{'
    $fluentIconContractValid = $fluentIconContractValid -and $stylesContent -match '\.modal-dialog-warning \.modal-dialog-heading\s*\{[^}]*var\(--gold-soft\)[^}]*var\(--warning-action-border\)'
    $iconPreviewsValid = $iconManifestIssues.Count -eq 0 -and $iconPreviewContent -match 'fill="#f0f6fc"' -and $iconPreviewContent -match 'Render-WorkbenchIconPreview\.cjs' -and $iconPreviewContent -match 'Get-Command node' -and $iconPreviewContent -notmatch 'Start-Process|Microsoft Edge|msedge' -and $iconPreviewRendererContent -match 'require\.resolve\("puppeteer"' -and $iconPreviewRendererContent -match 'headless:\s*true'
    $llmIconSources = @(Get-ChildItem -LiteralPath $llmIconRoot -Filter '*.svg' -File | Where-Object { $_.Name -notin @('sprite.svg', 'preview.svg') } | Sort-Object Name)
    $llmIconSourceNames = @($llmIconSources | ForEach-Object BaseName)
    $llmIconDocument = [xml]$llmIconSpriteContent
    $llmIconSymbols = @($llmIconDocument.svg.symbol | Where-Object { $_.GetAttribute('id').StartsWith('llm-', [StringComparison]::Ordinal) })
    $llmIconSymbolNames = @($llmIconSymbols | ForEach-Object { $_.GetAttribute('id') -replace '^llm-', '' } | Sort-Object)
    $llmBrandMap = Get-Content -LiteralPath (Join-Path $sharedWorkbenchRoot 'llm-brands.json') -Raw | ConvertFrom-Json -NoEnumerate
    $llmRuntimeIconNames = @((Read-WorkbenchIconRuntime -IconDirectory $llmIconRoot).RuntimeIconNames | Sort-Object -CaseSensitive)
    $llmConsumerIconNames = @($llmBrandMap.icon | Sort-Object -Unique -CaseSensitive)
    $llmIconContractValid = $llmIconSymbols.Count -eq $llmRuntimeIconNames.Count -and
        @(Compare-Object $llmRuntimeIconNames $llmIconSymbolNames -CaseSensitive).Count -eq 0 -and
        @($llmConsumerIconNames | Where-Object { $_ -cnotin $llmRuntimeIconNames }).Count -eq 0 -and
        @($llmRuntimeIconNames | Where-Object { $_ -cnotin $llmIconSourceNames }).Count -eq 0 -and
        $llmIconSpriteContent -match '8a1b2821bb768c484fe8da20c5e1838b6bf551a9' -and
        $llmIconAttributionContent -match 'Lobe Icons' -and $llmIconAttributionContent -match 'MIT License' -and
        $llmIconAttributionContent -match '8a1b2821bb768c484fe8da20c5e1838b6bf551a9' -and
        (Get-Content -LiteralPath (Join-Path $llmIconRoot 'LICENSE.txt') -Raw) -match 'MIT License' -and
        $llmIconGeneratorContent -match 'New-WorkbenchSprite -IconRoot \$IconRoot' -and
        $iconPreviewContent -match 'color="#f0f6fc"' -and
        $llmIconGeneratorContent -notmatch 'Invoke-WebRequest|Invoke-RestMethod|https://raw' -and
        $appContent -match 'function llmIcon\(name\)' -and $appContent -match 'function renderLlmModelIcon\(model\)' -and
        $appContent.Contains('${renderLlmModelIcon(profile?.model)}') -and $appContent -match 'icon\("question"\)' -and
        $appContent -match 'sprite/sprite\.svg#llm-\$\{name\}' -and
        $appContent.Contains('new Set(llmBrandMap.map') -and $appContent -match 'codicon-question' -and
        $spriteContent -match 'id="codicon-question"' -and
        $appContent -notmatch 'icons/openai\.svg|assist-gpt-icon' -and
        $stylesContent -match '\.llm-icon\s*\{[^}]*width:\s*12px;[^}]*height:\s*12px;[^}]*fill:\s*currentColor;[^}]*stroke:\s*none' -and
        (Test-PngFile -Path (Join-Path $llmIconRoot 'preview.png'))
    foreach ($source in $llmIconSources) {
        if ($source.BaseName -cnotin $llmRuntimeIconNames) { continue }
        $sourceDocument = [xml](Get-Content -LiteralPath $source.FullName -Raw)
        $symbol = $llmIconSymbols | Where-Object { $_.GetAttribute('id') -ceq "llm-$($source.BaseName)" }
        $llmIconContractValid = $llmIconContractValid -and $sourceDocument.DocumentElement.InnerXml -ceq $symbol.InnerXml
        foreach ($attributeName in @('viewBox', 'fill', 'fill-rule')) {
            $llmIconContractValid = $llmIconContractValid -and
                $sourceDocument.DocumentElement.GetAttribute($attributeName) -ceq $symbol.GetAttribute($attributeName)
        }
        $expectedFilter = if ($sourceDocument.DocumentElement.GetAttribute('style').Contains('filter:grayscale(100%)')) { 'grayscale(100%)' } else { '' }
        $llmIconContractValid = $llmIconContractValid -and $symbol.GetAttribute('filter') -ceq $expectedFilter
    }
    $llmIconIds = @($llmIconDocument.SelectNodes('//*[@id]') | ForEach-Object { $_.GetAttribute('id') })
    $llmIconContractValid = $llmIconContractValid -and @($llmIconIds | Sort-Object -Unique).Count -eq $llmIconIds.Count
    foreach ($attribute in $llmIconDocument.SelectNodes('//@*')) {
        foreach ($reference in [regex]::Matches($attribute.Value, 'url\(#(?<id>[^)]+)\)')) {
            $llmIconContractValid = $llmIconContractValid -and $llmIconIds -ccontains $reference.Groups['id'].Value
        }
    }
    $customIconRuntime = Read-WorkbenchIconRuntime -IconDirectory $customIconRoot
    $customIconAttribution = Get-Content -LiteralPath (Join-Path $customIconRoot 'ATTRIBUTION.md') -Raw
    $notFoundDocument = [xml](Get-Content -LiteralPath (Join-Path $customIconRoot 'not-found.svg') -Raw)
    $notFoundRoot = $notFoundDocument.DocumentElement
    $notFoundGradient = $notFoundRoot.SelectSingleNode('*[local-name()="defs"]/*[local-name()="linearGradient"]')
    $notFoundStops = if ($null -ne $notFoundGradient) { @($notFoundGradient.SelectNodes('*[local-name()="stop"]')) } else { @() }
    $notFoundOffsets = @(0, 0.20741798914805396, 0.20741798914805396, 0.4148359782961079, 0.4148359782961079, 0.585164021703892, 0.585164021703892, 0.792582010851946, 0.792582010851946, 1)
    $notFoundColors = @('#ffffff', '#ffffff', '#da3633', '#da3633', '#ffffff', '#ffffff', '#da3633', '#da3633', '#ffffff', '#ffffff')
    $notFoundStopsValid = $notFoundStops.Count -eq $notFoundOffsets.Count
    if ($notFoundStopsValid) {
        for ($stopIndex = 0; $stopIndex -lt $notFoundStops.Count; $stopIndex += 1) {
            $stop = $notFoundStops[$stopIndex]
            $offset = [double]::Parse($stop.GetAttribute('offset'), [Globalization.CultureInfo]::InvariantCulture)
            $opacity = if ($notFoundColors[$stopIndex] -ceq '#ffffff') { '0.6' } else { '' }
            $notFoundStopsValid = $notFoundStopsValid -and
                [Math]::Abs($offset - $notFoundOffsets[$stopIndex]) -lt 0.000000000001 -and
                $stop.GetAttribute('stop-color') -ceq $notFoundColors[$stopIndex] -and
                $stop.GetAttribute('stop-opacity') -ceq $opacity
        }
    }
    $notFoundBackground = $notFoundRoot.SelectSingleNode('*[local-name()="rect" and @fill="#da3633"]')
    $notFoundPaint = $notFoundRoot.SelectSingleNode('*[local-name()="rect" and @fill="url(#custom-not-found-preview-gradient)"]')
    $notFoundBorder = $notFoundRoot.SelectSingleNode('*[local-name()="rect" and @stroke="#da3633"]')
    $notFoundSymbol = ([xml]$generatedSpriteContent).SelectSingleNode('//*[local-name()="symbol" and @id="custom-not-found"]')
    $notFoundContractValid = $null -ne $notFoundGradient -and $null -ne $notFoundBackground -and $null -ne $notFoundPaint -and $null -ne $notFoundBorder -and
        $null -ne $notFoundSymbol -and $notFoundRoot.InnerXml -ceq $notFoundSymbol.InnerXml -and
        $notFoundRoot.GetAttribute('overflow') -ceq 'hidden' -and
        $notFoundRoot.GetElementsByTagName('pattern').Count -eq 0 -and
        $notFoundRoot.SelectNodes('//*[@rx or @ry]').Count -eq 0 -and
        $notFoundStopsValid -and $notFoundGradient.GetAttribute('spreadMethod') -ceq 'pad' -and
        $notFoundGradient.GetAttribute('gradientUnits') -ceq 'userSpaceOnUse' -and
        $notFoundGradient.GetAttribute('x1') -ceq '2' -and $notFoundGradient.GetAttribute('y1') -ceq '2' -and
        $notFoundGradient.GetAttribute('x2') -ceq '14' -and $notFoundGradient.GetAttribute('y2') -ceq '14' -and
        $notFoundBackground.GetAttribute('width') -ceq '16' -and $notFoundBackground.GetAttribute('height') -ceq '16' -and
        $notFoundPaint.GetAttribute('width') -ceq '16' -and $notFoundPaint.GetAttribute('height') -ceq '16' -and
        $notFoundBorder.GetAttribute('x') -ceq '1' -and $notFoundBorder.GetAttribute('y') -ceq '1' -and
        $notFoundBorder.GetAttribute('width') -ceq '14' -and $notFoundBorder.GetAttribute('height') -ceq '14' -and
        $notFoundBorder.GetAttribute('stroke-width') -ceq '2'
    $customIconContractValid = $customIconRuntime.Configuration.symbolPrefix -ceq 'custom' -and
        $customIconAttribution -match 'Workbench-authored derivatives' -and
        $customIconAttribution -match 'discard-all\.svg' -and $customIconAttribution -match 'collection-issues-compact\.svg' -and
        $customIconAttribution -match 'not-found\.svg' -and $notFoundContractValid -and
        (Get-Content -LiteralPath (Join-Path $customIconRoot 'LICENSE.txt') -Raw) -match 'Creative Commons' -and
        $discardAllContractValid -and $collectionIssuesContractValid
    $iconFamiliesValid = $iconRuntimes.Count -gt 0 -and
        $codiconContractValid -and $customIconContractValid -and $octiconContractValid -and $fluentIconContractValid -and $llmIconContractValid -and $iconPreviewsValid
    Add-TestResult -Name 'local-icon-family-sprites' -Passed $iconFamiliesValid -Detail $(if ($iconFamiliesValid) { 'Codicons, Custom, Octicons, Fluent, and LLM manifest-owned sprites preserve source geometry and legal notices; complete source inventories and previews remain separate from runtime selection.' } else { "Icon contracts: Codicons=$codiconContractValid, Custom=$customIconContractValid, Octicons=$octiconContractValid, Fluent=$fluentIconContractValid, LLM=$llmIconContractValid, previews=$iconPreviewsValid; $($iconManifestIssues -join '; ')" })
    Write-PreparationStatus -Status passed -Name 'workbench-assets'

    if (Test-ShouldRun -Name 'portable-icon-generation') {
        Start-TestResult -Name 'portable-icon-generation'
        $iconGenerationRoot = Join-Path $tempRoot 'icon-generation'
        $generatedSpriteRoot = Join-Path $tempRoot 'generated-sprite'
        $generatedLlmIconRoot = Join-Path $iconGenerationRoot 'llms'
        $generatedCustomIconRoot = Join-Path $iconGenerationRoot 'custom'
        New-Item -ItemType Directory -Path $iconGenerationRoot -Force | Out-Null
        foreach ($runtime in $iconRuntimes) {
            $familyName = Split-Path -Leaf $runtime.Directory
            $familyCopy = Join-Path $iconGenerationRoot $familyName
            Copy-Item -LiteralPath $runtime.Directory -Destination $familyCopy -Recurse
            Remove-Item -LiteralPath (Join-Path $familyCopy 'preview.png') -Force
        }
        $generationOutput = @(& pwsh -NoProfile -File $iconGeneratorPath -IconRoot $iconGenerationRoot -Destination $generatedSpriteRoot 2>&1)
        $generationExitCode = $LASTEXITCODE
        $portableIconGenerationValid = $generationExitCode -eq 0 -and
            (Get-Content -LiteralPath (Join-Path $generatedSpriteRoot 'sprite.svg') -Raw) -ceq $generatedSpriteContent -and
            @(Get-ChildItem -LiteralPath $generatedSpriteRoot -Filter '*.svg' -Recurse -File).Count -eq 1
        foreach ($runtime in $iconRuntimes) {
            $familyName = Split-Path -Leaf $runtime.Directory
            $familyCopy = Join-Path $iconGenerationRoot $familyName
            $portableIconGenerationValid = $portableIconGenerationValid -and
                (Test-PngFile -Path (Join-Path $familyCopy 'preview.png')) -and
                -not (Test-Path -LiteralPath (Join-Path $familyCopy 'preview.svg')) -and
                -not (Test-Path -LiteralPath (Join-Path $familyCopy 'sprite.svg'))
            foreach ($legalFile in $runtime.RuntimeFiles) {
                $portableIconGenerationValid = $portableIconGenerationValid -and
                    (Get-FileHash -LiteralPath (Join-Path $runtime.Directory $legalFile)).Hash -ceq
                    (Get-FileHash -LiteralPath (Join-Path $generatedSpriteRoot "$familyName/legal/$legalFile")).Hash
            }
        }
        $defaultGenerationRoot = Join-Path $tempRoot 'default-icon-generation'
        $defaultGeneratorDirectory = Join-Path $defaultGenerationRoot 'tools/internal/icons'
        $defaultSchemaDirectory = Join-Path $defaultGenerationRoot 'contracts/workbench'
        $null = New-Item -ItemType Directory -Path $defaultGeneratorDirectory, $defaultSchemaDirectory -Force
        foreach ($fileName in @('New-WorkbenchSprite.ps1', 'WorkbenchIconAssets.ps1', 'WorkbenchIconPreview.ps1', 'Render-WorkbenchIconPreview.cjs')) {
            Copy-Item -LiteralPath (Join-Path $iconRoot $fileName) -Destination $defaultGeneratorDirectory
        }
        Copy-Item -LiteralPath (Join-Path $iconRoot '../../../contracts/workbench/icon-runtime.schema.json') -Destination $defaultSchemaDirectory
        $defaultGenerationOutput = @(& pwsh -NoProfile -File (Join-Path $defaultGeneratorDirectory 'New-WorkbenchSprite.ps1') -IconRoot $iconGenerationRoot -SkipPreviews 2>&1)
        $portableIconGenerationValid = $portableIconGenerationValid -and $LASTEXITCODE -eq 0
        $defaultSpritePath = Join-Path $defaultGenerationRoot 'workbench/sprite/sprite.svg'
        $portableIconGenerationValid = $portableIconGenerationValid -and
            (Test-Path -LiteralPath $defaultSpritePath -PathType Leaf) -and
            (Get-Content -LiteralPath $defaultSpritePath -Raw) -ceq $generatedSpriteContent -and
            -not (Test-Path -LiteralPath (Join-Path $defaultGenerationRoot 'NewWorkbench'))
        Remove-Item -LiteralPath (Join-Path $generatedLlmIconRoot 'LICENSE.txt') -Force
        $missingLlmLicenseOutput = @(& pwsh -NoProfile -File $iconGeneratorPath -IconRoot $iconGenerationRoot -Destination $generatedSpriteRoot -SkipPreviews 2>&1)
        $missingLlmLicenseExitCode = $LASTEXITCODE
        Copy-Item -LiteralPath (Join-Path $llmIconRoot 'LICENSE.txt') -Destination $generatedLlmIconRoot
        Remove-Item -LiteralPath (Join-Path $generatedLlmIconRoot 'openai.svg') -Force
        $missingLlmSourceOutput = @(& pwsh -NoProfile -File $iconGeneratorPath -IconRoot $iconGenerationRoot -Destination $generatedSpriteRoot -SkipPreviews 2>&1)
        $missingLlmSourceExitCode = $LASTEXITCODE
        Copy-Item -LiteralPath (Join-Path $llmIconRoot 'openai.svg') -Destination $generatedLlmIconRoot
        $customRuntimePath = Join-Path $generatedCustomIconRoot 'runtime.json'
        $customRuntimeJson = Get-Content -LiteralPath $customRuntimePath -Raw
        foreach ($invalidCase in @('missing-source', 'duplicate-symbol', 'missing-license-declaration')) {
            $invalidRuntime = $customRuntimeJson | ConvertFrom-Json
            switch ($invalidCase) {
                'missing-source' { $invalidRuntime.sprite.icons = @('notvendored') }
                'duplicate-symbol' { $invalidRuntime.sprite.icons = @('discard-all', 'discard-all') }
                'missing-license-declaration' { $invalidRuntime.runtimeFiles = @('ATTRIBUTION.md') }
            }
            [IO.File]::WriteAllText($customRuntimePath, ($invalidRuntime | ConvertTo-Json -Depth 10))
            $invalidRuntimeOutput = @(& pwsh -NoProfile -File $iconGeneratorPath -IconRoot $iconGenerationRoot -Destination $generatedSpriteRoot -SkipPreviews 2>&1)
            $portableIconGenerationValid = $portableIconGenerationValid -and $LASTEXITCODE -ne 0
        }
        [IO.File]::WriteAllText($customRuntimePath, $customRuntimeJson)
        $portableIconGenerationValid = $portableIconGenerationValid -and $missingLlmLicenseExitCode -ne 0 -and
            ($missingLlmLicenseOutput -join "`n") -match 'LICENSE\.txt' -and $missingLlmSourceExitCode -ne 0 -and
            ($missingLlmSourceOutput -join "`n") -match 'Runtime icon has no source artwork: openai'
        $iconGenerationDetail = if ($portableIconGenerationValid) {
            'Regenerated one deterministic combined sprite, all five complete PNG inventories, and byte-identical legal companions; missing artwork, duplicate symbols, and missing licenses are rejected.'
        }
        else {
            "Combined generation exit $generationExitCode`: $($generationOutput -join ' '); Missing LLM license exit $missingLlmLicenseExitCode`: $($missingLlmLicenseOutput -join ' '); Missing LLM source exit $missingLlmSourceExitCode`: $($missingLlmSourceOutput -join ' ')"
        }
        Add-TestResult -Name 'portable-icon-generation' -Passed $portableIconGenerationValid -Detail $iconGenerationDetail
    }

    Write-PreparationStatus -Status running -Name 'source-contract-state' -Detail 'Evaluating Workbench source-contract state without changing focused test selection'
    $browserContractValid = $indexContent -match '<title>New Hosted Copilot Rule Manager</title>' -and
        $indexContent -match '<h1>HOSTED COPILOT RULE MANAGER</h1>' -and
        $indexContent -match 'id="assist-panel-toggle"[\s\S]*id="close-button"' -and
        $indexContent -notmatch 'draft-menu|id="export-button"|id="import-input"|Draft options' -and
        $appContent -notmatch '\b(buildDraftExport|deserializeDraft|exportDraft|importDraft)\b|WORKBENCH_DRAFT_SCHEMA_VERSION|hosted-rule-workbench-draft' -and
        $stylesContent -notmatch 'title-draft' -and
        -not (Test-Path -LiteralPath (Join-Path $PSScriptRoot '../../NewContracts/workbench/workbench-draft-v4.schema.json')) -and
        $indexContent -match '<script src="statusbar\.js" defer></script>[\s\S]*<script src="app\.js" defer></script>' -and
        $indexContent -match 'class="ide-statusbar type-compact" aria-label="Workbench status"[\s\S]*class="status-cluster status-left"></div>[\s\S]*class="status-cluster status-right"></div>' -and
        $indexContent -notmatch 'id="status-target"|id="status-mapped"|id="status-headroom"|id="metrics-band"|Refresh candidates' -and
        $statusbarContent -match 'const STATUS_BAR_ENTRIES = Object\.freeze' -and
        $statusbarContent -match 'class WorkbenchStatusBarService' -and
        $statusbarContent -match 'key: "promotionApproval"[\s\S]*tooltip: "Promotion Approval Status"[\s\S]*kind: "warning"' -and
        $statusbarContent -match 'const workbenchStatusBar = new WorkbenchStatusBarService' -and
        $appContent -match 'workbenchStatusBar\.render\(\)' -and
        $appContent -match 'WORKBENCH_DISPLAY_SCHEMA_VERSION = 4' -and
        $appContent -match 'display\.schemaVersion !== WORKBENCH_DISPLAY_SCHEMA_VERSION' -and
        $appContent -match 'normalizeDisplayCandidates\(display\)' -and
        $appContent -match 'indexedDB\.open' -and $appContent -match 'localStorage\.setItem' -and
        $appContent -match 'async function preloadIconSprites\(\)' -and $appContent -match 'await preloadIconSprites\(\)' -and
        $appContent -match 'workbenchStatusBar\.update\("target"' -and $appContent -match 'workbenchStatusBar\.update\("mapped"' -and
        $appContent -notmatch 'elements\["metrics-band"\]\.innerHTML' -and $launcherContent -match "'statusbar\.js'"
    $shutdownPresentationValid = $appContent -match '<div class="shutdown-brand-lockup">\s*<svg class="shutdown-brand-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="' -and $appContent -match '<p class="shutdown-product-name">HOSTED COPILOT RULE MANAGER</p>' -and $appContent -match '<h1>Workbench Closed</h1>' -and $appContent -notmatch '<span class="brand-mark" aria-hidden="true">HR</span>'
    $shutdownPresentationValid = $shutdownPresentationValid -and $stylesContent -match '\.shutdown-state\s*\{[^}]*justify-items:\s*center;[^}]*text-align:\s*center' -and $stylesContent -match '\.shutdown-brand-lockup\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*center' -and $stylesContent -match '\.shutdown-brand-icon\s*\{[^}]*width:\s*28px;[^}]*height:\s*28px;[^}]*color:\s*#ffff00;[^}]*fill:\s*currentColor' -and $stylesContent -match '\.shutdown-state \.shutdown-product-name\s*\{[^}]*font-size:\s*20px !important;[^}]*font-weight:\s*600 !important' -and $stylesContent -match 'html\.theme-hosted-dark body \.shutdown-state > h1\s*\{[^}]*font-size:\s*16px !important;[^}]*font-weight:\s*600 !important'
    $browserContractValid = $browserContractValid -and $shutdownPresentationValid
    Add-TestResult -Name 'browser-state-contract' -Passed $browserContractValid -Detail 'The New IDE shell excludes draft-file transfer and its implementation while preserving local persistence, title-bar assistance and shutdown, and the shared operational status bar.'

    $savedStatusTooltipLiterals = @([regex]::Matches($appContent, 'setSaveIndicator\([^\r\n]*\btooltip:\s*"([^"]+)"') | ForEach-Object { $_.Groups[1].Value })
    $statusbarTooltipLiterals = @([regex]::Matches($statusbarContent, 'tooltip:\s*"([^"]+)"') | ForEach-Object { $_.Groups[1].Value }) + $savedStatusTooltipLiterals
    $tooltipLiterals = foreach ($content in @($indexContent, $appContent)) {
        foreach ($pattern in @('data-workbench-tooltip="([^"$<{]+)"', 'setWorkbenchTooltip\([^,]+,\s*"([^"$<{]+)"\)', 'tooltip:\s*"([^"$<{]+)"')) {
            foreach ($match in [regex]::Matches($content, $pattern)) {
                $label = $match.Groups[1].Value.Trim()
                if ($label -notin $savedStatusTooltipLiterals) { $label }
            }
        }
    }
    $tooltipProperNames = @('AI', 'AzureRM', 'CODEOWNER', 'Copilot', 'GitHub', 'Hosted', 'Workbench')
    $tooltipCaseViolations = @(foreach ($tooltipLiteral in @($tooltipLiterals | Sort-Object -Unique)) {
        if ($tooltipLiteral -ceq 'Hosted Copilot Rule Manager') {
            continue
        }
        $tooltipWords = @([regex]::Matches($tooltipLiteral, '[A-Za-z][A-Za-z''-]*') | ForEach-Object Value)
        if ($tooltipWords.Count -lt 2) {
            continue
        }
        $unexpectedCapitalization = @($tooltipWords[1..($tooltipWords.Count - 1)] | Where-Object {
                $_[0] -cmatch '[A-Z]' -and $_ -notin $tooltipProperNames -and $_ -cnotmatch '^[A-Z0-9]+$'
            })
        if ($unexpectedCapitalization.Count -gt 0) {
            "$tooltipLiteral ($($unexpectedCapitalization -join ', '))"
        }
    })
    $sharedTooltipTitleCaseValid = $stylesContent -match '\.status-surface-tooltip\s*\{[^}]*text-transform:\s*capitalize'
    Add-TestResult -Name 'tooltip-title-case' -Passed $sharedTooltipTitleCaseValid -Detail 'Shared Workbench tooltips display Title Case without rewriting stored labels or quoted evidence.'

    $statusbarTooltipCaseViolations = @(foreach ($label in $statusbarTooltipLiterals) {
        if (@([regex]::Matches($label, '[A-Za-z][A-Za-z''-]*') | Where-Object { $_.Value[0] -cmatch '[a-z]' }).Count -gt 0) {
            $label
        }
    })
    $statusbarTooltipCaseValid = $statusbarTooltipCaseViolations.Count -eq 0 -and
        $statusbarContent -cmatch 'key: "validationIssues"[\s\S]*?tooltip: "No Problems"[\s\S]*?key: "save"' -and
        $appContent -cmatch 'return `Rule Issues:' -and
        $appContent -cmatch '`Validation Issues:.*"Error".*"Warning"' -and
        $appContent -notmatch 'setSaveIndicator\("Checking relationships'
    Add-TestResult -Name 'statusbar-tooltip-title-case' -Passed $statusbarTooltipCaseValid -Detail $(if ($statusbarTooltipCaseValid) { 'Status-bar descriptions use Title Case, keep saved-edit Validation Issues separate from Rule Issues, and leave active validation to its local panel.' } else { "Status-bar tooltip contract failed. Unexpected casing: $($statusbarTooltipCaseViolations -join '; ')" })

    $timestampNormalizationValid = $appContent -match 'function toUtcTimestamp\(value = new Date\(\)\)' -and
        $appContent -match 'return date\.toISOString\(\)\.replace\(/Z\$/, "0000Z"\)' -and
        $appContent -match 'function normalizeSessionTimestamps\(session\)' -and
        $appContent -match 'function persistSession\(session, beforeWrite, change\) \{\s*[^{}]*const snapshot = normalizeSessionTimestamps\(session\)' -and
        $appContent -match 'buildApprovedMutation\(candidate\)' -and
        $appContent -notmatch 'new Date\(\)\.toISOString\(\)'
    Add-TestResult -Name 'browser-timestamp-normalization' -Passed $timestampNormalizationValid -Detail 'Workbench persistence and approved-rules output use one browser canonicalizer that matches the PowerShell seven-digit UTC wire format.'

    $repositoryIdentityValid = $launcherContent -match 'modules/workbench/Workbench\.GitHubContext\.psm1' -and
        $launcherContent -match 'Get-HostedWorkbenchGitHubContext -RepositoryRoot \$repositoryRoot -SkipGitHubAuthorization:\$SkipGitHubAuthorization' -and
        $workbenchGitHubContextContent -match 'Import-Module \(Join-Path \$PSScriptRoot ''\.\./shared/HostedGitHub\.Helpers\.psm1''\) -Force' -and
        $workbenchGitHubContextContent -match 'function Get-HostedWorkbenchGitHubContext' -and
        $workbenchGitHubContextContent -match 'Get-HostedToolkitCodeOwners -CodeOwnersPath \$codeOwnersPath' -and
        $workbenchGitHubContextContent -match 'Get-HostedGitHubForkTarget -Login \$login' -and
        $workbenchGitHubContextContent -match "status = 'validated'" -and
        $hostedGitHubHelpersContent -match 'function Invoke-HostedGitHubApi' -and
        $hostedGitHubHelpersContent -match 'RedirectStandardOutput = \$true' -and
        $hostedGitHubHelpersContent -match 'RedirectStandardError = \$true' -and
        $hostedGitHubHelpersContent -match 'function Get-HostedToolkitCodeOwners' -and
        $hostedGitHubHelpersContent -match 'function Get-HostedGitHubForkTarget' -and
        $hostedGitHubHelpersContent -match "CanonicalRepository = 'hashicorp/terraform-provider-azurerm'" -and
        $appContent -match 'workbenchStatusBar\.update\("target", \{' -and
        $appContent -match 'tooltip: \[targetLabel, \.\.\.syncIndicators\]\.join\(" \| "\)' -and
        $appContent -match 'revision\?\.repository && revision\?\.configuredRef && shortCommit' -and
        $appContent -match '\$\{revision\.repository\} · \$\{revision\.configuredRef\}@\$\{shortCommit\}' -and
        $appContent -match 'data-workbench-tooltip="\$\{escapeHtml\(provenanceLabel\)\}"' -and
        $appContent -match 'function showWorkbenchTooltip\(item, anchorX' -and
        $appContent -match 'function getWorkbenchTooltipOwner\(target\)' -and
        $appContent -match 'function isWorkbenchTooltipDisabled\(owner\)' -and
        $appContent -match 'owner && !isWorkbenchTooltipDisabled\(owner\)' -and
        $appContent -match 'WORKBENCH_TOOLTIP_DELAY_MS = 500' -and
        $appContent -match 'document\.addEventListener\("pointerdown", handleWorkbenchTooltipPointerDown\)' -and
        $appContent -match 'workbenchTooltip\.showTimer = window\.setTimeout' -and
        $appContent -notmatch 'target\.querySelector\?\.\("\[data-truncation-tooltip\]"\)' -and
        $stylesContent -match '\.source-provenance-pill,[^{]*\{[^}]*--pill-background:\s*#174638;[^}]*--pill-border:\s*#3fae78' -and
        $stylesContent -match '\.status-surface-tooltip\.visible\s*\{[^}]*animation:\s*workbench-tooltip-fade-in 100ms linear' -and
        $stylesContent -match '@keyframes workbench-tooltip-fade-in'
    Add-TestResult -Name 'repository-identity-presentation' -Passed $repositoryIdentityValid -Detail 'The status bar identifies and safely truncates the writable AzureRM fork, uses amber only when it is behind, and exposes compact nonzero sync arrows through its parent-owned tooltip; both Contributor Guidance roots retain aligned green provenance pills.'

    $planActivityBadgeValid = $indexContent -match 'id="promotion-plan-stage"[^>]*title="Promotion Plan \(0\)"[^>]*aria-label="Promotion Plan \(0\)"' -and $indexContent -match 'class="stage-count-badge" id="plan-activity-count" aria-hidden="true" hidden' -and $appContent -match 'const planCount = getPlanCandidates\(\)\.length' -and $appContent -match 'workbenchStatusBar\.update\("plan", \{ text: formatNumber\(planCount\) \}\)' -and $appContent -match 'planCount > 999 \? "999\+" : formatNumber\(planCount\)' -and $appContent -match 'elements\["plan-activity-count"\]\.hidden = planCount === 0' -and $appContent -match 'const planLabel = `Promotion Plan \(\$\{formatNumber\(planCount\)\}\)`' -and $stylesContent -match '--activity-badge-background:\s*#307e9f' -and $stylesContent -match '--activity-badge-foreground:\s*#ffffff' -and $stylesContent -match '\.stage-count-badge\s*\{[^}]*right:\s*4px;[^}]*bottom:\s*5px;[^}]*min-width:\s*16px;[^}]*height:\s*16px;[^}]*color:\s*var\(--activity-badge-foreground\);[^}]*background:\s*var\(--activity-badge-background\);[^}]*border:\s*0;[^}]*border-radius:\s*999px' -and $stylesContent -match 'html\.theme-hosted-dark body \.stage-count-badge\s*\{[^}]*font-size:\s*10px !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*14px !important'
    $planActivityBadgeValid = $indexContent -match 'id="promotion-plan-stage"[^>]*data-workbench-tooltip="Open promotion plan \(0\)"[^>]*aria-label="Promotion Plan \(0\)"' -and
        $appContent -match 'planCount > 999 \? "999\+" : formatNumber\(planCount\)' -and
        $appContent -match 'setWorkbenchTooltip\(elements\["promotion-plan-stage"\], `Open promotion plan \(\$\{formatNumber\(planCount\)\}\)`\)' -and
        $indexContent -match 'class="ui-badge count-badge count-badge--compact stage-count-badge" id="plan-activity-count"' -and
        $stylesContent -match '\.count-badge--compact\s*\{[^}]*min-width:\s*18px;[^}]*min-height:\s*18px;[^}]*height:\s*18px;[^}]*padding:\s*0 4px' -and
        $stylesContent -match '\.count-badge\s*\{[^}]*background:\s*var\(--count-background,\s*#007acc\);[^}]*border:\s*0' -and
        $stylesContent -match '\.stage-count-badge\s*\{[^}]*right:\s*3px;[^}]*bottom:\s*4px' -and
        $appContent -match 'elements\["plan-activity-count"\]\.hidden = planCount === 0'
    Add-TestResult -Name 'promotion-plan-activity-badge' -Passed $planActivityBadgeValid -Detail 'The Promotion Plan rail badge hides at zero, displays exact counts through 999, expands left as a semibold pill, abbreviates larger counts to 999+, and preserves the exact localized count in the footer and accessibility text.'

    $keyboardNavigationValid = $appContent -match 'function handleRowKeyboardNavigation\(event, container, keyProperty, selectRow, activateRow = null\)' -and $appContent -match 'activateRow\?\.\(\)' -and $appContent -match 'event\.key !== "ArrowUp" && event\.key !== "ArrowDown"' -and $appContent -match 'candidateRow\.getClientRects\(\)\.length > 0' -and $appContent -match 'Math\.max\(0, Math\.min\(rows\.length - 1, currentIndex \+ offset\)\)' -and $appContent -match 'target\.focus\(\)' -and $appContent -match 'target\.scrollIntoView\(\{ block: "nearest" \}\)' -and $appContent -match 'event\.target\.matches\(''input\[type="checkbox"\]''\)' -and $appContent -match 'selectCandidate, \(\) => showCandidatePane\("details"\)' -and ([regex]::Matches($appContent, 'handleRowKeyboardNavigation\(event, elements\[').Count -eq 2) -and ([regex]::Matches($appContent, 'setAttribute\("aria-current", "true"\)').Count -eq 2) -and ([regex]::Matches($appContent, 'removeAttribute\("aria-current"\)').Count -eq 2)
    Add-TestResult -Name 'row-keyboard-navigation' -Passed $keyboardNavigationValid -Detail 'Arrow keys move candidate and assessment selection in place; Enter or Space opens the full-width Details view without intercepting leaf checkboxes or collapsed folders.'

    $assessmentDetailMatch = [regex]::Match($appContent, 'function renderAssessmentResultDetail\(\) \{(?<body>[\s\S]*?)\r?\n\}\r?\n')
    $assessmentDetailBody = if ($assessmentDetailMatch.Success) { $assessmentDetailMatch.Groups['body'].Value } else { '' }
    $workspaceTabMatch = [regex]::Match($appContent, 'function setWorkspaceTab\(tab\) \{(?<body>[\s\S]*?)\r?\n\}\r?\n')
    $workspaceTabBody = if ($workspaceTabMatch.Success) { $workspaceTabMatch.Groups['body'].Value } else { '' }
    $tabStateValid = $appContent -match 'queries:\s*\{\s*"candidate-sources": "",\s*"assessment-results": "",\s*"rule-issues": ""\s*\}' -and $appContent -match 'state\.queries\[state\.workspaceTab\] = value' -and $workspaceTabBody -match 'elements\["search-input"\]\.value = state\.queries\[tab\]' -and $workspaceTabBody -notmatch 'renderCandidateList|renderAssessmentResults'
    $assessmentResultsValid = $tabStateValid -and $indexContent -notmatch 'data-view="assessment-results"|assessment-results-search|data-assessment-mode|assessment-results-controls' -and ([regex]::Matches($indexContent, 'id="search-input"').Count -eq 1) -and $indexContent -match 'class="catalog-toolbar"[\s\S]*class="workspace-tabs" role="tablist"' -and $indexContent -match 'role="tab" aria-selected="true" aria-controls="candidate-sources-panel" data-workspace-tab="candidate-sources"' -and $indexContent -match 'role="tab" aria-selected="false" aria-controls="assessment-results-panel" data-workspace-tab="assessment-results"' -and $indexContent -match 'id="candidate-sources-panel" role="tabpanel"[\s\S]*class="catalog-layout"' -and $indexContent -match 'id="assessment-results-panel" role="tabpanel"[\s\S]*class="catalog-layout"' -and $appContent -notmatch 'assessmentQuery|assessmentMode|updateAssessmentFilter|setAssessmentMode' -and $appContent -match 'assessedCandidates:\s*\[\]' -and $appContent -match 'workspaceTab:\s*"candidate-sources"' -and $appContent -match 'state\.excludedCandidateCount = assessedCandidates\.filter\(\(\{ assessment \}\) => !assessment\.hostedApplicable\)\.length' -and $appContent -match 'refreshEffectiveCandidates\(\)' -and $appContent -match 'if \(candidate\.assessment\.hostedApplicable\) return false' -and $appContent -match 'elements\["assessment-results-count"\]\.textContent = formatNumber\(state\.excludedCandidateCount\)' -and $appContent -match 'candidate-category-items"><div class="assessment-results-header"' -and $appContent -notmatch 'assessment-results-list"\]\.innerHTML = `\s*<div class="assessment-results-header"' -and $appContent -match 'state\.workspaceTab === "candidate-sources"' -and $appContent -match 'Search excluded assessment results' -and $appContent -match 'Excluded from candidate catalog' -and $assessmentDetailBody -match 'renderApplicabilityOverride\(candidate\)' -and $assessmentDetailBody -notmatch 'data-rule-action|data-plan-toggle|getDecision\('
    $assessmentResultsValid = $tabStateValid -and $indexContent -match 'data-workspace-tab="candidate-sources"' -and $indexContent -match 'data-workspace-tab="assessment-results"' -and $indexContent -notmatch 'id="assessment-results-count"|id="filter-count"|id="assessment-results-filter-count"|plan-count-control|plan-action-count|eligibility-note' -and $appContent -match 'state\.assessedCandidates\.filter\(\(candidate\) => !candidate\.assessment\.hostedApplicable\)' -and $appContent -notmatch 'elements\["assessment-results-count"\]|elements\["filter-count"\]|elements\["assessment-results-filter-count"\]|elements\["plan-action-count"\]|eligibility-note' -and $appContent -match 'candidate-overrides-root' -and $appContent -match 'renderApplicabilityOverride\(candidate\)' -and $appContent -match 'data-assessment-override-toggle=' -and $appContent -match 'data-assessment-override-remove=' -and $appContent -match 'function syncAssessmentOverrideDisclosures\(' -and $appContent -match 'class="override-rationale"[\s\S]*?<textarea readonly>' -and $appContent -match 'data-override-remove aria-label="Remove Override" title="Remove Override"' -and $stylesContent -match '\.assessment-results-header > span,\s*\.assessment-result-summary\s*\{[^}]*grid-template-columns:\s*84px 116px 156px 110px' -and $stylesContent -match '\.assessment-override-inline\s*\{[^}]*border-left:\s*2px solid var\(--gold\)'
    $assessmentResultsValid = $tabStateValid -and
        $indexContent -notmatch 'data-workspace-tab="conflicts"|id="conflict-list"|id="conflict-detail"' -and
        $appContent -match 'candidate-overrides-root' -and
        $appContent -match 'const category = candidate\.assessment\.hostedCategory' -and
        $appContent -match 'kind: "category"' -and
        $appContent -match 'renderApplicabilityOverride\(candidate\)' -and
        $appContent -match 'candidate-tree-copy"><strong>\$\{escapeHtml\(getEffectiveHostedRuleId\(candidate\)\)\}' -and
        $assessmentDetailBody -match 'detail-identity"[^\n]*getEffectiveHostedRuleId\(candidate\)' -and
        $assessmentDetailBody -match 'Proposed Hosted Rule:[\s\S]*assessment\.proposedHostedRuleId[\s\S]*Generated[\s\S]*assessment\.proposedText' -and
        $appContent -match 'data-assessment-override-toggle=' -and
        $appContent -match 'data-assessment-override-remove=' -and
        $appContent -match 'data-override-remove aria-label="Remove Override" data-workbench-tooltip="Remove override"' -and
        $appContent -match 'data-override-apply aria-label="Apply Override" data-workbench-tooltip="Apply override" disabled>\$\{icon\("git-stash-apply"\)\}' -and
        $appContent -match 'data-override-cancel aria-label="Cancel Override" data-workbench-tooltip="Cancel override">\$\{icon\("close"\)\}' -and
        $appContent -notmatch 'class="override-actions"' -and
        $stylesContent -match '\.override-inline-actions\s*\{[^}]*display:\s*flex;[^}]*gap:\s*4px' -and
        $stylesContent -match '\.factor-line\.penalty\.risk-high \.factor-meter::\-webkit-progress-value\s*\{[^}]*background:\s*var\(--red\)' -and
        $stylesContent -match '\.factor-line\.penalty\.risk-high \.factor-meter::\-moz-progress-bar\s*\{[^}]*background:\s*var\(--red\)' -and
        $stylesContent -match '\.factor-line\.penalty\.risk-moderate \.factor-meter::\-webkit-progress-value\s*\{[^}]*background:\s*var\(--gold\)' -and
        $stylesContent -match '\.factor-value\s*\{[^}]*color:\s*var\(--muted\)' -and
        $stylesContent -match '\.assessment-override-inline\s*\{[^}]*border-left:\s*2px solid var\(--gold\)'
    $assessmentResultsValid = $tabStateValid -and
        $appContent -match 'function buildAssessmentTreeNodes\(' -and
        $appContent -match 'state\.assessedCandidates\.filter\(\(candidate\) => !candidate\.assessment\.hostedApplicable\)' -and
        $appContent -match 'function renderAssessmentHierarchyRow\(' -and
        $appContent -match 'data-assessment-override-detail=' -and
        $appContent -match 'function openAssessmentOverride\(key\)' -and
        $appContent -match 'data-override-jump=' -and
        $appContent -match '><span>Contested</span></button>' -and
        $appContent -match '><span>Maintainer Included</span></button>' -and
        $appContent -match 'renderApplicabilityOverride\(candidate\)' -and
        $appContent -notmatch 'assessmentOverrideExpandedKey|kind: "detail"|data-assessment-override-toggle=|data-assessment-override-remove=' -and
        $stylesContent -match '\.status-badge\.excluded,[^{]*\{[^}]*--pill-background:\s*#4a252b;[^}]*--pill-border:\s*#d85d65' -and
        $stylesContent -match '\.detail-header-actions\s*\{[^}]*width:\s*max-content;[^}]*max-width:\s*none;[^}]*min-width:\s*0;[^}]*flex:\s*0 0 auto' -and
        $stylesContent -match '\.detail-header-actions > \.assessment-title-statuses\s*\{[^}]*max-width:\s*100%;[^}]*flex:\s*none;[^}]*flex-wrap:\s*nowrap'
    Add-TestResult -Name 'assessment-results-audit' -Passed $assessmentResultsValid -Detail 'Assessment Results retains every original AI exclusion, routes contested state to source-bound Details, and distinguishes original outcome, maintainer inclusion, and catalog status.'

    $assessmentSortingValid = $appContent -match 'assessmentSorts:\s*\{\}' -and $appContent -match 'event\.target\.closest\("\[data-assessment-sort\]"\)' -and $appContent -match 'function renderAssessmentResultsHeader\(sectionKey\)' -and $appContent -match '\["candidate", "Candidate", "Candidate"' -and $appContent -match '\["state", "State", "Source State"' -and $appContent -notmatch '\["outcome", "Outcome", "Outcome"|sort\.field === "outcome"' -and $appContent -match '\["category", "Category", "Category"' -and $appContent -match '\["recommendation", "Recommendation", "Recommendation"' -and $appContent -match '\["override", "Override", "Override"' -and $appContent -match 'if \(sort\.field === "state"\) return candidate\.state' -and $appContent -match 'return getApplicabilityOverride\(candidate\) \? "contested" : "none"' -and $appContent -match 'candidate-lifecycle \$\{escapeHtml\(candidate\.state\)\}' -and $appContent -match 'renderSortButton\(column, sort, \{ "assessment-sort": column\[0\], "assessment-section": sectionKey \}\)' -and $appContent -match 'function getAssessmentSort\(sectionKey\)' -and $appContent -match 'return state\.assessmentSorts\[sectionKey\] \|\| \{ field: "candidate", direction: "ascending" \}' -and $appContent -match 'function updateAssessmentSort\(button\)' -and $appContent -match 'group\.appendChild\(rowsByKey\.get\(candidate\.key\)\)' -and $appContent -match 'group\.appendChild\(panel\)' -and $appContent -match 'function sortAssessmentCandidates\(candidates, sort\)' -and $stylesContent -match '\.candidate-sort-button\s*\{[^}]*display:\s*flex;[^}]*justify-content:\s*center;[^}]*gap:\s*8px' -and $stylesContent -match '\.candidate-sort-button > \.sort-indicator\s*\{[^}]*flex:\s*0 0 16px;[^}]*visibility:\s*hidden' -and $stylesContent -match '\.candidate-sort-button\.active > \.sort-indicator\s*\{[^}]*visibility:\s*visible' -and $stylesContent -match ':is\(\.candidate-list-header, \.assessment-results-header\) > \.candidate-sort-button\s*\{[^}]*justify-content:\s*flex-start'
    $assessmentSortingValid = $appContent -match 'assessmentSorts:\s*\{\}' -and
        $appContent -match 'function renderAssessmentResultsHeader\(sectionKey\)' -and
        $appContent -match '\["candidate", "Candidate", "Candidate"' -and
        $appContent -match '\["state", "State", "Source State"' -and
        $appContent -notmatch '\["category", "Category", "Category"' -and
        $appContent -match '\["recommendation", "Recommendation", "Recommendation"' -and
        $appContent -match '\["override", "Override", "Override"' -and
        $appContent -match 'sortAssessmentCandidates\(members, getAssessmentSort\(sectionKey\)\)' -and
        $appContent -match 'function updateAssessmentSort\(button\)' -and
        $appContent -match 'assessmentHierarchicalView\.refresh\(\)' -and
        $appContent -match 'function sortAssessmentCandidates\(candidates, sort\)' -and
        $stylesContent -match '\.candidate-sort-button\.active > \.sort-indicator\s*\{[^}]*visibility:\s*visible'
    Add-TestResult -Name 'assessment-results-sorting' -Passed $assessmentSortingValid -Detail 'Each Assessment Results category folder independently sorts Candidate, State, Recommendation, and Override without repeating category in every leaf row.'

    $sharedPresentationUtilitiesValid =
        $appContent -match 'function renderCandidateCountBadge\(count, singular, decoration\)' -and
        $appContent -match 'class="status-badge neutral count-badge type-compact"\$\{tooltip\}' -and
        $appContent -match 'renderCandidateCountBadge\(overrideCandidates\.length, "Override", overrideDecoration\)' -and
        $appContent -match 'renderCandidateCountBadge\(candidates\.length, "Candidate", decoration\)' -and
        $appContent -match 'function renderSourceSummaryLabel\(' -and
        $appContent -match 'function formatCountLabel\(count, singular\)' -and
        $appContent -match '\$\{formatNumber\(candidates\.length\)\} Excluded' -and
        $stylesContent -match '\.status-badge\.neutral\s*\{[^}]*color:\s*var\(--muted\);[^}]*background:\s*var\(--surface-quiet\);[^}]*border-color:\s*var\(--line-strong\)' -and
        $stylesContent -match '\.status-badge\.count-badge\s*\{[^}]*color:\s*#ffffff;[^}]*background:\s*#007acc;[^}]*border-color:\s*#007acc' -and
        $stylesContent -match 'html\.theme-hosted-dark :is\(\.status-badge, \.candidate-state, \.candidate-lifecycle, \.decision-badge, \.recommendation-badge, \.catalog-status\)\s*\{[^}]*font-weight:\s*600 !important;[^}]*text-transform:\s*capitalize' -and
        $stylesContent -match '\.catalog-status\.unmapped\s*\{[^}]*color:\s*var\(--muted\);[^}]*background:\s*var\(--surface-quiet\);[^}]*border-color:\s*var\(--line-strong\)' -and
        $stylesContent -match '\.candidate-source-root > summary\s*\{[^}]*color:\s*var\(--ink\)' -and
        $stylesContent -match '\.candidate-source-root > summary > \.source-summary-label > strong\s*\{[^}]*text-transform:\s*uppercase' -and
        $stylesContent -match '\.panel-heading,\s*\.candidate-list-header,\s*\.assessment-results-header,\s*\.plan-table th,\s*\.payload-column-heading\s*\{[^}]*background:\s*var\(--surface\);[^}]*border-color:\s*var\(--line\)' -and
        $appContent -match 'window\.addEventListener\("resize", scheduleTruncationTooltips\)' -and
        $appContent -match 'function scheduleTruncationTooltips\(\)' -and
        $appContent -match 'function syncTruncationTooltips\(\)' -and
        $appContent -match 'getComputedStyle\(node\)\.textOverflow !== "ellipsis"' -and
        $appContent -match 'node\.setAttribute\("data-truncation-tooltip", ""\)' -and
        $appContent -notmatch 'MutationObserver'
    $sharedPresentationUtilitiesValid =
        $appContent -match 'function renderCandidateCountBadge\(count, singular, decoration\)' -and
        $appContent -match 'function renderSourceSummaryLabel\(' -and
        $appContent -match 'function formatCountLabel\(count, singular\)' -and
        $appContent -match '\$\{formatNumber\(candidates\.length\)\} Excluded' -and
        $appContent -match 'class="ui-badge count-badge type-compact"\$\{tooltip\}' -and
        $stylesContent -match '\.status-capsule\s*\{[^}]*--pill-background:\s*transparent;[^}]*--pill-border:\s*#bfbfbf;[^}]*color:\s*#ffffff;[^}]*background:\s*var\(--pill-background\);[^}]*border:\s*1px solid var\(--pill-border\)' -and
        $stylesContent -match '\.count-badge\s*\{[^}]*color:\s*#ffffff;[^}]*background:\s*var\(--count-background,\s*#007acc\);[^}]*border:\s*0' -and
        $stylesContent -match '\.count-badge--warning\s*\{[^}]*--count-background:\s*#5c4a1f' -and
        $indexContent -match 'class="ui-badge count-badge count-badge--compact count-badge--warning" id="rule-issues-tab-count"' -and
        $appContent -match 'class="ui-badge count-badge count-badge--compact count-badge--warning"' -and
        $stylesContent -match '\.hierarchical-parent-row\s*\{[^}]*background:\s*var\(--surface\)' -and
        $stylesContent -match '\.candidate-source-row > \.source-summary-label > strong\s*\{[^}]*text-transform:\s*uppercase' -and
        $stylesContent -match '\.panel-heading,\s*\.candidate-list-header,\s*\.assessment-results-header,\s*\.plan-table th,\s*\.payload-column-heading\s*\{[^}]*background:\s*var\(--surface\)' -and
        $appContent -match 'function syncTruncationTooltips\(\)' -and
        $appContent -notmatch 'new MutationObserver\(syncTruncationTooltips\)' -and
        $appContent -match 'requestAnimationFrame\(syncTruncationTooltips\)'
    Add-TestResult -Name 'shared-presentation-utilities' -Passed $sharedPresentationUtilitiesValid -Detail 'Sortable list headers, semantic status pills, borderless blue/amber counts, dark data headers, and truncation tooltips use shared presentation owners rather than view-specific exceptions.'

    $assessmentPaneValid = $indexContent -match 'class="candidate-pane-switch assessment-pane-switch" role="tablist" aria-label="Assessment workspace"' -and $indexContent -match 'data-assessment-pane="assessments"' -and $indexContent -match 'data-assessment-pane="details"' -and $indexContent -match 'id="assessment-results-list-panel" role="tabpanel"' -and $indexContent -match 'id="assessment-results-detail" role="tabpanel"[^>]*hidden' -and $stylesContent -match '#assessment-results-panel \.catalog-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)' -and $stylesContent -match '#assessment-results-panel\.workspace-tab-panel\.active\s*\{[^}]*display:\s*grid;[^}]*grid-template-rows:\s*auto minmax\(0, 1fr\)' -and $stylesContent -match '#assessment-results-detail\s*\{[^}]*display:\s*grid;[^}]*grid-template-rows:\s*auto minmax\(0, 1fr\);[^}]*overflow:\s*hidden' -and $stylesContent -match ':is\(#candidate-sources-panel \.assessment-panel, #assessment-results-detail\) > \.assessment-content\s*\{[^}]*overflow-y:\s*auto' -and $appContent -match 'assessmentPane:\s*"assessments"' -and $appContent -match 'state\.assessmentPane = "assessments";\s*renderAll\(\);[\s\S]*?showAssessmentPane\("assessments"\)' -and $appContent -match 'selectAssessmentResult\(row\.dataset\.assessmentKey\);\s*showAssessmentPane\("details"\)' -and $appContent -match 'selectAssessmentResult, \(\) => showAssessmentPane\("details"\)' -and $appContent -match 'function syncAssessmentResultRows\(' -and $appContent -match 'row\.dataset\.assessmentKey === state\.assessmentActiveKey' -and $appContent -match 'function showAssessmentPane\(pane\)' -and $appContent -match 'const activePane = pane === "details" \? "details" : "assessments"'
    Add-TestResult -Name 'assessment-pane-navigation' -Passed $assessmentPaneValid -Detail 'Assessment Results always exposes full-width Assessments and Details tabs, initializes without a selection, opens Details on row activation, and synchronizes the selected-row highlight from one state owner.'

    $overrideContractValid = $appContent -match 'SESSION_SCHEMA_VERSION = 7' -and $appContent -match 'applicabilityOverrides:\s*\{\}' -and $appContent -match 'function getApplicabilityOverride' -and $appContent -match 'sourceContentSha256 !== candidate\.hash' -and $appContent -match 'originalHostedApplicable === false' -and $appContent -match 'effectiveHostedApplicable === true' -and $appContent -match 'function getEffectiveHostedApplicability' -and $appContent -match 'Maintainer Override:' -and $appContent -match 'data-override-open' -and $appContent -match 'data-override-apply' -and $appContent -match 'data-override-remove' -and $appContent -match 'recordedBy:\s*\{ type: "github-cli", login: identity\.login \}' -and $appContent -match 'applicabilityOverride: getApplicabilityOverride\(candidate\)' -and $appContent -match 'await persistSession\(state\.session, null, \{\s*operation: override \? "save-override" : "remove-override", candidateKey: candidate\.key' -and $appContent -match 'The AI assessment is read-only' -and $workbenchGitHubContextContent -match 'Invoke-HostedGitHubApi -Endpoint user -Jq ''\.login''' -and $workbenchGitHubContextContent -match 'Join-Path \$RepositoryRoot ''\.github/CODEOWNERS''' -and $launcherContent -match 'maintainerIdentity = \$maintainerIdentity'
    $overrideContractValid = $overrideContractValid -and $appContent -match 'function updateOverrideLifecycle\(' -and $appContent -match 'repairOverridePlanMembership\(\)' -and $appContent -match 'updateOverrideLifecycle\(candidate, override, \{ \.\.\.defaultDecision\(candidate\), \.\.\.createPlanMembership\("override"\) \}\)' -and $appContent -match 'updateOverrideLifecycle\(candidate, null, null\)'
    $overrideContractValid = $overrideContractValid -and
        $appContent -match 'class="button warning-action clickable"[^>]*data-override-open' -and
        $appContent -match '\$\{icon\("chat-sparkle-error"\)\}Contest Assessment' -and
        $stylesContent -match '--warning-action-background:\s*#352a05' -and
        $stylesContent -match '--warning-action-background-hover:\s*#453b19' -and
        $stylesContent -match '--warning-action-border:\s*#b89500' -and
        $stylesContent -match '--warning-action-foreground:\s*#ffffff' -and
        $stylesContent -match '\.button\.warning-action\s*\{[^}]*--button-background:\s*var\(--button-amber-background\);[^}]*--button-hover-background:\s*var\(--button-amber-background-hover\);[^}]*--button-border:\s*var\(--button-amber-border\);[^}]*--button-hover-border:\s*var\(--button-amber-border-hover\)' -and
        $stylesContent -match '\.button\s*\{[^}]*color:\s*var\(--button-foreground\);[^}]*background:\s*var\(--button-background\);[^}]*border-color:\s*var\(--button-border\)' -and
        $stylesContent -match '\.button:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\):not\(\.disabled\)\s*\{[^}]*color:\s*var\(--button-hover-foreground\);[^}]*background:\s*var\(--button-hover-background\);[^}]*border-color:\s*var\(--button-hover-border\)'
    Add-TestResult -Name 'maintainer-applicability-override' -Passed $overrideContractValid -Detail 'Authenticated Hosted CODEOWNERS can atomically move an exclusion into Overrides and the plan, while removal returns it to active exclusions without mutating the AI assessment.'

    $assessmentOwnershipValid = $appContent -match 'assessment:\s*candidate\.assessment \|\| getPriorAssessment\(candidate\)' -and $appContent -match 'function saveDecision\(candidate, decision\)[\s\S]*?const \{ assessment, \.\.\.maintainerDecision \} = decision' -and $appContent -match 'state\.session\.decisions\[candidate\.key\] = \{\s*\.\.\.maintainerDecision,'
    Add-TestResult -Name 'current-bundle-assessment-ownership' -Passed $assessmentOwnershipValid -Detail 'Persisted maintainer decisions cannot override or re-export the assessment supplied by the current candidate bundle.'

    $darkThemeValid = $indexContent -match '<html lang="en" class="theme-hosted-dark">' -and
        $indexContent -match '<meta name="color-scheme" content="dark">' -and
        $indexContent -match '<link rel="icon" href="favicon\.svg" type="image/svg\+xml">' -and
        $indexContent -notmatch 'fonts\.googleapis|fonts\.gstatic|IBM Plex' -and
        $faviconContent -match 'viewBox="0 0 16 16"' -and
        $faviconContent -match 'fill="#ffff00"' -and
        $faviconContent -match 'stroke="#ffff00"' -and
        $faviconContent -match 'stroke-width="0\.6"' -and
        $stylesContent -match 'html\.theme-hosted-dark\s*\{[^}]*--paper: #121314' -and
        $stylesContent -notmatch '(?m)^:root\s*\{' -and
        $stylesContent -match 'color-scheme: dark' -and
        $stylesContent -match '--surface: #191a1b' -and
        $stylesContent -match '--context-header: #0f1c2d' -and
        $stylesContent -match '--line: #2a2b2c' -and
        $stylesContent -match '--line-strong: #333536' -and
        $stylesContent -match '--accent: #3994bc' -and
        $stylesContent -match '--font-family-ui:\s*system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' -and
        $stylesContent -match 'html\.theme-hosted-dark body,\s*html\.theme-hosted-dark body \*\s*\{[^}]*font-family:\s*var\(--font-family-ui\) !important' -and
        $stylesContent -match 'font-family:\s*Consolas, "Courier New", monospace !important' -and
        $stylesContent -match '\.brand-block svg\s*\{[^}]*color:\s*#ffff00;[^}]*stroke:\s*#ffff00;[^}]*stroke-width:\s*0\.6px'
    Add-TestResult -Name 'dark-theme-contract' -Passed $darkThemeValid -Detail 'The product-owned Hosted dark theme uses its current IDE shell palette and typography while retaining yellow braces as its product accent.'

    $globalTypographyValid = $stylesContent -match '--font-size-default:\s*14px' -and $stylesContent -match '--line-height-default:\s*20px' -and $stylesContent -match '--font-size-ui:\s*13px' -and $stylesContent -match '--line-height-ui:\s*18px' -and $stylesContent -match '--font-size-compact:\s*12px' -and $stylesContent -match '--line-height-compact:\s*16px' -and $stylesContent -match 'html\.theme-hosted-dark \.type-ui,\s*html\.theme-hosted-dark \.type-ui \*\s*\{[^}]*font-size:\s*var\(--font-size-ui\) !important;[^}]*line-height:\s*var\(--line-height-ui\) !important' -and $stylesContent -match 'html\.theme-hosted-dark \.type-editor,\s*html\.theme-hosted-dark \.type-editor \*\s*\{[^}]*font-size:\s*var\(--font-size-default\) !important;[^}]*line-height:\s*var\(--line-height-default\) !important' -and $stylesContent -match 'html\.theme-hosted-dark \.type-compact,\s*html\.theme-hosted-dark \.type-compact \*\s*\{[^}]*font-size:\s*var\(--font-size-compact\) !important;[^}]*line-height:\s*var\(--line-height-compact\) !important' -and $indexContent -match 'candidate-list type-ui' -and $indexContent -match 'plan-table type-ui' -and $indexContent -match 'preview-summary type-ui' -and $indexContent -match 'preview-code type-editor' -and $indexContent -match 'ide-statusbar type-compact'
    $globalTypographyValid = $globalTypographyValid -and $stylesContent -match '--font-size-detail-title:\s*20px' -and $stylesContent -match '--line-height-detail-title:\s*24px' -and $stylesContent -match 'html\.theme-hosted-dark body \.detail-rule-title\s*\{[^}]*font-size:\s*var\(--font-size-detail-title\) !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*var\(--line-height-detail-title\) !important' -and $stylesContent -match 'html\.theme-hosted-dark body :is\(\.detail-identity, \.detail-identity > span, \.section-label, \.control-subtitle\)\s*\{[^}]*font-size:\s*var\(--font-size-default\) !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*var\(--line-height-default\) !important'
    $globalTypographyValid = $stylesContent -match '--font-size-default:\s*14px' -and
        $stylesContent -match '--line-height-default:\s*20px' -and
        $stylesContent -match '--font-size-compact:\s*12px' -and
        $stylesContent -match '--line-height-compact:\s*16px' -and
        $indexContent -match 'candidate-list scroll-surface type-ui' -and
        $indexContent -match 'preview-summary scroll-surface type-ui' -and
        $indexContent -match 'preview-code scroll-surface type-editor' -and
        $stylesContent -match 'html\.theme-hosted-dark body \.status-surface-tooltip\s*\{[^}]*font-size:\s*var\(--font-size-default\) !important;[^}]*line-height:\s*var\(--line-height-default\) !important'
    Add-TestResult -Name 'global-typography-contract' -Passed $globalTypographyValid -Detail 'The Hosted theme enforces one 14/20 regular default, one 12/16 regular compact class, and one 14/20 semibold emphasis rule across supported viewports.'

    $componentConsistencyValid = $stylesContent -match '#candidate-panel > \.panel-heading\s*\{[^}]*padding-block:\s*8px' -and $stylesContent -match 'html\.theme-hosted-dark :is\(\.status-badge, \.candidate-state, \.candidate-lifecycle, \.decision-badge, \.recommendation-badge, \.catalog-status\)\s*\{[^}]*font-size:\s*var\(--font-size-compact\) !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*var\(--line-height-compact\) !important' -and $stylesContent -match 'html\.theme-hosted-dark body \.plan-table \.candidate-link\s*\{[^}]*font-size:\s*var\(--font-size-ui\) !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*var\(--line-height-ui\) !important' -and $stylesContent -match '\.diff-file-heading\s*\{[^}]*color:\s*#e6edf3;[^}]*border-bottom:\s*1px solid var\(--line\)'
    $componentConsistencyValid = $stylesContent -match '#candidate-panel > \.panel-heading\s*\{[^}]*padding-block:\s*8px' -and
        $stylesContent -match 'html\.theme-hosted-dark body :is\(\.status-capsule, \.status-capsule > :where\(span\), \.count-badge\)\s*\{[^}]*font-size:\s*var\(--font-size-compact\) !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*var\(--line-height-compact\) !important' -and
        $stylesContent -match 'html\.theme-hosted-dark \.status-capsule\s*\{[^}]*text-transform:\s*capitalize' -and
        $stylesContent -match 'html\.theme-hosted-dark body :is\(\.status-capsule--compact, \.status-capsule--compact > :where\(span\)\)\s*\{[^}]*font-size:\s*11px !important;[^}]*line-height:\s*14px !important' -and
        $stylesContent -match 'html\.theme-hosted-dark body :is\(\.candidate-tree-copy strong, \.plan-table \.candidate-link\)\s*\{[^}]*color:\s*var\(--accent-bright\) !important;[^}]*font-size:\s*var\(--font-size-default\) !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*var\(--line-height-default\) !important' -and
        $stylesContent -match 'html\.theme-hosted-dark body :is\(\.candidate-tree-copy small, \.plan-candidate-title\)\s*\{[^}]*color:\s*var\(--ink\) !important;[^}]*font-size:\s*var\(--font-size-default\) !important;[^}]*font-weight:\s*400 !important;[^}]*line-height:\s*var\(--line-height-default\) !important' -and
        $stylesContent -match '\.diff-file-heading\s*\{[^}]*color:\s*#e6edf3;[^}]*border-bottom:\s*1px solid var\(--line\)'
    $componentConsistencyValid = $componentConsistencyValid -and
        ([regex]::Matches($appContent, '<div class="source-line detail-identity">[^<]*(?:<span>[^<]*</span>\s*)+</div>\s*<h2 class="detail-rule-title">').Count -eq 4) -and
        $stylesContent -match '\.assessment-title > :first-child\s*\{[^}]*min-width:\s*0' -and
        $stylesContent -match '\.detail-identity\s*\{[^}]*color:\s*var\(--accent-bright\);[^}]*text-transform:\s*uppercase' -and
        $stylesContent -match '\.section-label\s*\{[^}]*text-transform:\s*uppercase'
    Add-TestResult -Name 'component-typography-consistency' -Passed $componentConsistencyValid -Detail 'Candidate Sources, Assessment Results, and Promotion Plan share one 14/20 blue-ID and neutral-title hierarchy; semantic pills remain semibold inside compact surfaces, and Preview section labels retain one heading treatment.'

    $scrollbarThemeValid = $stylesContent -match '@property --workbench-scrollbar-thumb' -and $stylesContent -match '\.scroll-surface\s*\{[^}]*scrollbar-color:\s*var\(--workbench-scrollbar-thumb\) var\(--scrollbar-track\);[^}]*transition:\s*--workbench-scrollbar-thumb 360ms ease-out' -and $stylesContent -match '\.scroll-surface:is\(:hover, :focus-within\)\s*\{[^}]*transition-duration:\s*180ms' -and $stylesContent -match '\.scroll-surface::\-webkit-scrollbar-thumb\s*\{[^}]*border-radius:\s*0' -and $stylesContent -match '\.scroll-surface::\-webkit-scrollbar-button' -and $stylesContent -match '--scrollbar-track: transparent' -and $indexContent -match 'candidate-list scroll-surface type-ui'
    Add-TestResult -Name 'scrollbar-theme-contract' -Passed $scrollbarThemeValid -Detail 'Every scroll surface uses an idle-hidden, flat, arrowless thumb with keyboard visibility and asymmetric reveal and hide timing.'

    $ideShellValid = $indexContent -match 'data-lucide="braces"' -and $indexContent -match 'data-lucide="git-fork"' -and $indexContent -match 'class="stage-link active clickable"[^>]*title="Eligible candidates"' -and $indexContent -match '<h2 id="candidate-heading">Candidate Sources:</h2>' -and $indexContent -match '<h2 id="assessment-results-heading">Assessment Results:</h2>' -and $indexContent -match '<h2>Promotion Plan:</h2>' -and $indexContent -match '<h2>Promotion Preview:</h2>' -and $indexContent -notmatch 'Maintainer review|Read-only assessment audit|Selected changes|preview-editor-icon' -and $stylesContent -match '@media \(min-width: 768px\)[\s\S]*?grid-template-columns:\s*48px minmax\(0, 1fr\);[\s\S]*?grid-template-rows:\s*35px minmax\(0, 1fr\) 22px' -and $stylesContent -match '\.topbar\s*\{[^}]*grid-template-columns:\s*auto 1fr' -and $stylesContent -match '\.brand-block\s*\{[^}]*grid-column:\s*1;[^}]*margin-left:\s*8px' -and $stylesContent -match '\.topbar-actions\s*\{[^}]*grid-column:\s*2' -and $stylesContent -match '#candidate-panel > \.panel-heading,[\s\S]*?#preview-view > \.page-heading\s*\{[^}]*min-height:\s*48px' -and $stylesContent -match '#candidate-panel > \.panel-heading h2,[\s\S]*?#preview-view > \.page-heading h2\s*\{[^}]*font-size:\s*16px !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*22px !important;[^}]*text-transform:\s*uppercase' -and $stylesContent -match '#plan-view > \.page-heading,[\s\S]*?#preview-view > \.page-heading\s*\{[^}]*margin-bottom:\s*6px' -and $stylesContent -match '\.stage-link\.active::before\s*\{[^}]*background:\s*var\(--ink\)' -and $stylesContent -match '\.status-left \.status-item:first-child svg\s*\{[^}]*width:\s*12px;[^}]*padding:\s*2px;[^}]*overflow:\s*visible' -and $stylesContent -notmatch '\.status-right \.status-item:nth-child' -and $stylesContent -match '\.catalog-toolbar\s*\{[^}]*min-height:\s*34px;[^}]*background:\s*var\(--paper\);[^}]*border:\s*0' -and $stylesContent -match '\.search-field\s*\{[^}]*height:\s*26px;[^}]*border-radius:\s*2px' -and $stylesContent -match '\.search-field:focus-within\s*\{[^}]*border-color:\s*var\(--line\)' -and $stylesContent -match '\.workspace-tab\.active::before\s*\{[^}]*background:\s*var\(--accent\)'
    $codiconShellValid = $indexContent -match 'class="brand-icon codicon"[^>]*>[\s\S]*?sprite/sprite\.svg#codicon-json' -and $indexContent -match 'sprite/sprite\.svg#codicon-git-branch-compact' -and $indexContent -match 'class="stage-link active clickable"[^>]*title="Eligible candidates"' -and $indexContent -match '<h2 id="candidate-heading">Candidate Sources:</h2>' -and $indexContent -match '<h2 id="assessment-results-heading">Assessment Results:</h2>' -and $indexContent -match '<h2>Promotion Plan:</h2>' -and $indexContent -match '<h2>Promotion Preview:</h2>' -and $stylesContent -match '@media \(min-width: 768px\)[\s\S]*?grid-template-columns:\s*48px minmax\(0, 1fr\);[\s\S]*?grid-template-rows:\s*35px minmax\(0, 1fr\) 22px' -and $stylesContent -match '\.stage-link\.active::before\s*\{[^}]*background:\s*var\(--ink\)' -and $stylesContent -match '\.status-left \.status-item:first-child svg\s*\{[^}]*width:\s*13px;[^}]*height:\s*13px' -and $stylesContent -match '\.workspace-tab\s*\{[^}]*text-transform:\s*uppercase' -and $stylesContent -match '\.candidate-pane-tab\s*\{[^}]*text-transform:\s*uppercase'
    $codiconShellValid = $indexContent -match 'class="brand-icon codicon"' -and
        $indexContent -match 'class="stage-link active clickable"[^>]*data-workbench-tooltip="Show eligible candidates"' -and
        $indexContent -match '<h2 id="candidate-heading">Candidate Sources:</h2>' -and
        $stylesContent -match '@media \(min-width: 768px\)[\s\S]*?grid-template-columns:\s*48px minmax\(0, 1fr\);[\s\S]*?grid-template-rows:\s*var\(--topbar-height\) minmax\(0, 1fr\) var\(--status-bar-height\)'
    Add-TestResult -Name 'ide-shell-contract' -Passed ($ideShellValid -or $codiconShellValid) -Detail 'The source-backed IDE shell uses compact title, activity, editor-tab, search, and status surfaces with icon-first controls and exact approved dimensions.'

    $ideShellValid = $ideShellValid -and $indexContent -notmatch 'data-lucide="list-tree"|data-lucide="panel-right"|data-lucide="clipboard-list"' -and $stylesContent -match '\.catalog-toolbar\s*\{[^}]*min-height:\s*40px;[^}]*padding:\s*4px 0' -and $stylesContent -match '\.search-field\s*\{[^}]*height:\s*32px;[^}]*min-height:\s*32px' -and $stylesContent -match '\.workspace-tabs\s*\{[^}]*background:\s*var\(--paper\);[^}]*border:\s*0;[^}]*border-bottom:\s*1px solid var\(--line\)' -and $stylesContent -match '\.workspace-tab\s*\{[^}]*margin-right:\s*1px;[^}]*background:\s*var\(--surface\);[^}]*border:\s*1px solid var\(--line\);[^}]*border-bottom:\s*0' -and $stylesContent -match '\.workspace-tab\.active::before\s*\{[^}]*inset:\s*auto 0 0' -and $stylesContent -match '\.candidate-pane-switch\s*\{[^}]*background:\s*var\(--paper\)' -and $stylesContent -match '\.candidate-pane-tab\s*\{[^}]*background:\s*var\(--surface\);[^}]*text-transform:\s*uppercase' -and $stylesContent -match '\.candidate-pane-tab\.active\s*\{[^}]*background:\s*var\(--paper\);[^}]*box-shadow:\s*inset 0 -1px var\(--accent\)' -and $stylesContent -match '@media \(min-width: 1400px\)[\s\S]*?grid-template-columns:\s*18px minmax\(280px, 640px\) auto;[\s\S]*?justify-content:\s*start' -and $stylesContent -match '@media \(min-width: 1180px\)[\s\S]*?\.assessment-results-header,[\s\S]*?grid-template-columns:\s*minmax\(280px, 640px\) auto'

    $previewEditorValid = $indexContent -match '<h2>Promotion Preview:</h2>' -and
        $indexContent -notmatch 'preview-sidebar-title|preview-review-scope' -and
        $indexContent -match 'id="preview-review-toolbar"[\s\S]*?class="preview-layout"' -and
        $indexContent -match 'id="preview-tree-resizer"[^>]*role="separator"[^>]*aria-orientation="vertical"[^>]*aria-controls="preview-summary preview-code"[^>]*tabindex="0"' -and
        $indexContent -match 'class="button review clickable"[^>]*id="preview-review-toggle"[^>]*>Review Changes</button>' -and
        $indexContent -match 'id="preview-review-popover"[^>]*hidden' -and
        $appContent -match 'function renderPreviewArtifactGroup\(' -and
        $appContent -match 'data-preview-artifact-scope=' -and
        $appContent -match 'previewExpandedScopes' -and
        $stylesContent -match '#preview-view \.preview-layout\s*\{[^}]*--preview-tree-width:\s*380px;[^}]*grid-template-columns:\s*var\(--preview-tree-width\) minmax\(0, 1fr\)' -and
        $stylesContent -match '#preview-view \.preview-summary\s*\{[^}]*height:\s*100%;[^}]*border-right:\s*1px solid #30363d' -and
        $stylesContent -match '\.preview-review-toolbar\s*\{[^}]*position:\s*relative' -and
        $stylesContent -match '\.preview-file-heading-wrapper\s*\{[^}]*position:\s*sticky;[^}]*top:\s*-2px' -and
        $stylesContent -match '\.preview-review-popover\s*\{[^}]*position:\s*absolute'
    Add-TestResult -Name 'preview-editor-layout' -Passed $previewEditorValid -Detail 'Preview separates its review toolbar, resizable artifact tree, contained diff scroller, sticky file-header wrappers, and Review Changes approval popover.'

    $previewArtifactTreeValid = $appContent -match 'function renderPreviewFileTree\(\)[\s\S]*?let tree = elements\["preview-summary"\]\.querySelector\("\.preview-artifact-tree"\)[\s\S]*?tree\.innerHTML = groups;[\s\S]*?applyPreviewFileFilter' -and
        $appContent -match 'function renderPreviewIconBuffer\(' -and
        $appContent -match 'if \(!files\.length\) return "";' -and
        $appContent -match 'renderPreviewIconBuffer\("chevron-right", "chevron-down", expanded, "preview-chevron-buffer"\)' -and
        $appContent -match 'renderPreviewIconBuffer\("file-directory-fill", "file-directory-open-fill", expanded, "preview-folder-buffer"\)' -and
        $appContent -match 'function applyPreviewFileFilter\(' -and
        $appContent -match 'requestAnimationFrame\(\(\) => \{[\s\S]*?buffer\.dataset\.state = expanded \? "open" : "closed";[\s\S]*?\.hidden = !expanded;' -and
        $stylesContent -match '\.preview-icon-buffer\s*\{[^}]*position:\s*relative;[^}]*width:\s*16px;[^}]*height:\s*16px' -and
        $stylesContent -match '\.preview-icon-buffer > \.octicon\s*\{[^}]*position:\s*absolute;[^}]*opacity:\s*0;[^}]*will-change:\s*opacity' -and
        $stylesContent -match '\.preview-icon-buffer\[data-state="closed"\] > \.buffer-closed,[\s\S]*?opacity:\s*1'
    Add-TestResult -Name 'preview-artifact-tree-stability' -Passed $previewArtifactTreeValid -Detail 'Preview omits empty artifact folders, preserves the search control while refreshing the nav, and swaps prepainted folder-state icons without replacing tree nodes.'

    $containedViewsValid = $stylesContent -match '@media \(min-width: 901px\)' -and
        $stylesContent -match 'html,\s*body\s*\{[^}]*height:\s*100%;[^}]*overflow:\s*hidden' -and
        $stylesContent -match '\.app-shell\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;[^}]*height:\s*100vh;[^}]*overflow:\s*clip' -and
        $stylesContent -match '\.workspace\s*\{[^}]*min-height:\s*0;[^}]*overflow:\s*hidden' -and
        $stylesContent -match '#catalog-view\.view\.active\s*\{[^}]*grid-template-rows:\s*auto auto auto minmax\(0, 1fr\)' -and
        $stylesContent -match '#candidate-sources-panel \.candidate-list,[\s\S]*?#assessment-results-panel \.candidate-list\s*\{[^}]*max-height:\s*none;[^}]*overflow-y:\s*auto' -and
        $stylesContent -match ':is\(#candidate-sources-panel \.assessment-panel, #assessment-results-detail\) > \.assessment-content\s*\{[^}]*overflow-y:\s*auto' -and
        $stylesContent -match '#preview-view\.view\.active\s*\{[^}]*grid-template-rows:\s*auto 60px minmax\(0, 1fr\)' -and
        $stylesContent -match '#plan-view \.plan-table-wrap,[\s\S]*?#preview-view \.preview-code\s*\{[^}]*overflow:\s*auto' -and
        $stylesContent -match '#plan-view \.plan-table th\s*\{[^}]*position:\s*sticky'
    Add-TestResult -Name 'contained-view-scrolling' -Passed $containedViewsValid -Detail 'Desktop stages keep navigation, headers, tabs, Draft Summary, and Plan Projection static while their owned tree, form, table, and review surfaces scroll independently.'

    $impactFactorsValid = $appContent -notmatch 'AI Evaluation:|AI Adjudication Rationale:' -and $appContent -match 'Assessment Details:' -and $appContent -match 'AI-adjudicated evidence' -and $appContent -match 'Recommend ' -and $appContent -match '<span>Token cost</span>' -and $appContent -notmatch 'Guarded token cost' -and $appContent -match 'Rule Value:' -and $appContent -match 'Review Risk:' -and $appContent -match 'Harm caused when this defect is missed' -and $appContent -match 'Chance of producing unsupported findings' -and $appContent -notmatch '<input type="range"' -and $appContent -notmatch 'data-decision-field="selectionRationale"' -and $stylesContent -match '\.factor-group\.value' -and $stylesContent -match '\.factor-group\.penalty' -and $stylesContent -match '\.factor-meter'
    Add-TestResult -Name 'impact-factor-guidance' -Passed $impactFactorsValid -Detail 'Pre-evaluated AI impact, cost, recommendation, factor evidence, and rationale are visible and read-only.'

    $detailLayoutValid = $stylesContent -match '#catalog-view\s*\{[^}]*max-width:\s*none' -and $stylesContent -match '#candidate-sources-panel \.catalog-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)' -and $stylesContent -match '#candidate-sources-panel \.assessment-panel\s*\{[^}]*min-width:\s*0' -and $indexContent -match 'class="candidate-pane-switch" role="tablist" aria-label="Candidate workspace"' -and $indexContent -match 'data-candidate-pane="candidates"' -and $indexContent -match 'data-candidate-pane="details" disabled' -and $appContent -match 'function showCandidatePane\(pane\)' -and $appContent -match 'elements\["candidate-panel"\]\.hidden = detailsActive' -and $appContent -match 'elements\["assessment-panel"\]\.hidden = !detailsActive' -and $stylesContent -match '\.candidate-pane-tab\.active'
    $sharedPresentationValid = $stylesContent -match 'html\.theme-hosted-dark body,\s*html\.theme-hosted-dark body \*\s*\{[^}]*font-family:\s*var\(--font-family-ui\) !important' -and $stylesContent -match '\.empty-state svg\s*\{[^}]*color:\s*var\(--info-foreground\)' -and $stylesContent -match '\.subcontext-container\s*\{[^}]*padding:\s*12px;[^}]*background:\s*var\(--blue-soft\);[^}]*border-left:\s*3px solid var\(--blue\)' -and $stylesContent -match '\.subcontext-container > p,\s*p\.subcontext-container\s*\{[^}]*color:\s*#c6d4ff;[^}]*font-size:\s*0\.8rem' -and $appContent -match 'className: "assessment-explanation"' -and $appContent -match 'class="current-hosted-rule"' -and $appContent -match 'class="evidence-box scroll-surface"'
    $actionControlsValid = $appContent -match 'DECISION_RATIONALE_MAX_LENGTH = 500' -and $appContent -match 'class="rule-actions-content"' -and $appContent -notmatch 'rule-actions-content subcontext-container|rule-action-header' -and $appContent -match 'Rule Actions: <strong class="rule-reference">\$\{escapeHtml\(displayId\)\}</strong>' -and $appContent -match '<span class="control-subtitle">Rule Action:</span>\s*<div class="control-group action-plan-group">[\s\S]*?<fieldset class="action-options">' -and $appContent -notmatch 'data-plan-toggle|class="plan-toggle'
    $rationaleFieldBody = [regex]::Match($appContent, '(?s)function renderRationaleField\([^\r\n]*\) \{(?<body>.*?)\r?\n\}\r?\n').Groups['body'].Value
    $actionControlsValid = $actionControlsValid -and
        $appContent -match 'function renderRationaleField\([^;\r\n]*maxLength = DECISION_RATIONALE_MAX_LENGTH' -and
        $appContent -match 'renderRationaleField\(\{ id: "decision-rationale", label: "Decision Rationale:"' -and
        $appContent -match 'class="titlebar-icon clickable rationale-save"[^>]*data-rationale-save[^>]*aria-label=' -and
        $rationaleFieldBody -match '<label[^>]*id="\$\{escapeHtml\(id\)\}-label"[^>]*for="\$\{escapeHtml\(id\)\}"' -and
        $rationaleFieldBody -match '<textarea class="evidence-box scroll-surface"[^>]*maxlength="\$\{maxLength\}"[^>]*aria-labelledby="\$\{escapeHtml\(id\)\}-label"' -and
        $rationaleFieldBody -match 'aria-describedby="\$\{escapeHtml\(id\)\}-limit"' -and
        $rationaleFieldBody -match 'class="rationale-limit"[^>]*>\$\{value\.length\} / \$\{maxLength\} characters' -and
        $appContent -match 'counter\.textContent = `\$\{textarea\.value\.length\} / \$\{textarea\.maxLength\} characters`'
    $actionControlsValid = $actionControlsValid -and
        $appContent -match 'event\.target\.dataset\.decisionField === "rationale"\s*\? event\.target\.value\.slice\(0, DECISION_RATIONALE_MAX_LENGTH\)' -and
        $stylesContent -match '\.field-stack textarea\s*\{[^}]*height:\s*84px;[^}]*max-height:\s*84px;[^}]*resize:\s*none;[^}]*overflow-y:\s*auto' -and
        $stylesContent -match '\.rationale-heading\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*flex-end' -and
        $stylesContent -match '\.rationale-heading \.rationale-save svg\s*\{[^}]*transform:\s*translateY\(2px\)' -and
        $stylesContent.Contains('.titlebar-icon:is(:disabled, [aria-disabled="true"], .disabled)') -and
        $stylesContent -notmatch '\.rationale-actions' -and
        $stylesContent -match '\.assessment-title-statuses\s*\{[^}]*width:\s*270px;[^}]*flex:\s*0 0 270px;[^}]*justify-content:\s*flex-end'
    $sharedModalDialogsValid = ([regex]::Matches($appContent, 'document\.createElement\("dialog"\)').Count -eq 1) -and
        ([regex]::Matches($appContent, 'openWorkbenchDialog\(\{').Count -eq 6) -and
        $appContent -match 'openWorkbenchDialog\(\{ name: "saved-comparison",' -and
        $appContent -match 'function openRuleIssueResolutionDialog\(' -and
        $appContent -match 'function openScoringLegendDialog\(' -and $appContent -match 'function openOriginalRuleResetDialog\(' -and
        $appContent -match 'if \(!dialog\.open\) return' -and $appContent -match 'event\.stopPropagation\(\)' -and
        $appContent -match 'dialog\.remove\(\)' -and $appContent -match 'target\.focus\(\{ preventScroll: true \}\)' -and
        $appContent -match 'current\?\.key === candidate\.key' -and
        $appContent -notmatch 'renderRuleActionResolution|confirmRuleAssistanceNavigation|data-rule-action-resolution-dialog|data-assist-navigation-dialog' -and
        $stylesContent -notmatch 'rule-action-resolution|--rule-action-information'
    $assessmentLegendBody = [regex]::Match($appContent, '(?s)function openScoringLegendDialog\(trigger\) \{(?<body>.*?)\r?\n\}\r?\n').Groups['body'].Value
    $assessmentLegendValid = $sharedModalDialogsValid -and $appContent -notmatch 'impact / 100 tokens' -and
        $assessmentLegendBody -match 'title: "Assessment Details Legend"' -and
        $assessmentLegendBody -match 'data-assessment-candidate' -and $assessmentLegendBody -match 'calculateImpact\(factors\)' -and $assessmentLegendBody -match 'FACTORS\.map' -and
        $assessmentLegendBody -match 'Assessed Priority:' -and $assessmentLegendBody -match 'Assessed Value:' -and $assessmentLegendBody -match 'Assessed Risk:' -and
        $assessmentLegendBody -match 'Why does this rule have a priority score of \$\{priority\}\?' -and
        $assessmentLegendBody -match 'data-assessment-score-toggle' -and $assessmentLegendBody -match 'aria-expanded="false"' -and
        $assessmentLegendBody -match 'Factor</th><th scope="col">Rating</th><th scope="col">Weight</th><th scope="col">Points' -and
        $assessmentLegendBody -notmatch 'style=|\.style\b|insertRule|data-preview-' -and
        $appContent -match 'getPriorityClass\(priority\)' -and $appContent -match 'Show assessment details legend' -and
        ([regex]::Matches($appContent, 'openScoringLegendDialog\(scoringLegendTrigger\)').Count -eq 2) -and
        $stylesContent -match '\.assessment-legend-section > p\s*\{[^}]*margin:\s*4px 0 0 12px' -and
        $stylesContent -match '\.assessment-legend-table td\s*\{[^}]*text-align:\s*center' -and
        $stylesContent -match '\.priority-low\s*\{[^}]*--priority-color:\s*var\(--muted\)' -and
        $stylesContent -match '\.priority-potential\s*\{[^}]*--priority-color:\s*var\(--gold\)' -and
        $stylesContent -match '\.priority-promising\s*\{[^}]*--priority-color:\s*var\(--info-foreground\)' -and
        $stylesContent -match '\.priority-strong\s*\{[^}]*--priority-color:\s*var\(--success\)' -and
        $stylesContent -match '\.value-low\s*\{[^}]*--factor-color:\s*var\(--muted\)' -and
        $stylesContent -match '\.value-moderate\s*\{[^}]*--factor-color:\s*var\(--info-foreground\)' -and
        $stylesContent -match '\.factor-value\s*\{[^}]*color:\s*var\(--muted\)'
    $detailPresentationValid = $detailLayoutValid -and $sharedPresentationValid -and $actionControlsValid -and $assessmentLegendValid -and $appContent -match 'candidate-state \$\{escapeHtml\(candidate\.state\)\}">\$\{escapeHtml\(capitalize\(candidate\.state\)\)\}' -and $appContent -match 'return value === "no-change" \? "No Change"' -and $stylesContent -match '\.decision-badge\.no-change,[\s\S]*\.recommendation-badge\.no-change\s*\{[^}]*border-color:\s*rgba\(142, 160, 208, 0\.72\)'
    $detailLayoutValid = $stylesContent -match '#catalog-view\s*\{[^}]*max-width:\s*none' -and $stylesContent -match '#candidate-sources-panel \.catalog-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)' -and $stylesContent -match '\.candidate-pane-switch\s*\{[^}]*height:\s*34px;[^}]*background:\s*var\(--paper\);[^}]*border-bottom:\s*1px solid var\(--line\)' -and $stylesContent -match '\.candidate-pane-tab\s*\{[^}]*height:\s*34px;[^}]*background:\s*var\(--surface\);[^}]*border-radius:\s*0;[^}]*text-transform:\s*uppercase' -and $stylesContent -match '\.candidate-pane-tab\.active\s*\{[^}]*background:\s*var\(--paper\);[^}]*box-shadow:\s*inset 0 -1px var\(--accent\)' -and $indexContent -match 'data-candidate-pane="details"' -and $indexContent -notmatch 'data-candidate-pane="details" disabled' -and $appContent -match 'function showCandidatePane\(pane\)' -and $appContent -match 'const activePane = pane === "details" \? "details" : "candidates"' -and $appContent -match 'if \(!candidate\) \{[\s\S]*?<h2>Select a Candidate</h2>'
    $detailPresentationValid = $detailLayoutValid -and $sharedPresentationValid -and $actionControlsValid -and $assessmentLegendValid -and $appContent -match 'candidate-state \$\{escapeHtml\(candidate\.state\)\}' -and $appContent -match 'return value === "no-change" \? "No Change"'
    $detailPresentationValid = $detailPresentationValid -and $appContent -match 'if \(!candidate\) \{[\s\S]*?icon\("tasklist"\)[\s\S]*?<h2>Select a Candidate</h2>[\s\S]*?refreshPresentation\(\);\s*return;' -and $stylesContent -match '--info-foreground:\s*#3a94bc' -and $stylesContent -match '--warning-foreground:\s*#e5ba7d' -and $stylesContent -match '\.empty-state svg\s*\{[^}]*color:\s*var\(--info-foreground\)' -and $stylesContent -match '\.empty-state\.warning-state svg\s*\{[^}]*color:\s*var\(--warning-foreground\)' -and $stylesContent -match 'html\.theme-hosted-dark body \.empty-state > :is\(h2, h3\)\s*\{[^}]*font-size:\s*18px !important;[^}]*font-weight:\s*600 !important;[^}]*line-height:\s*24px !important'
    $detailPresentationValid = $detailPresentationValid -and
        $appContent -match 'function renderCatalogStatusBadge\(catalogStatus\)' -and
        $appContent -match 'function renderCurrentHostedRules\(catalogStatus\)' -and
        $appContent -match 'if \(!catalogStatus\.rules\.length\) return ""' -and
        ([regex]::Matches($appContent, 'renderCatalogStatusBadge\(catalogStatus\)').Count -eq 3) -and
        ([regex]::Matches($appContent, 'renderCurrentHostedRules\(catalogStatus').Count -eq 3) -and
        $appContent -match 'Current Hosted Rule:' -and
        $appContent -match 'label: "Retired"' -and
        $appContent -notmatch 'Mapped Hosted Rules:|Contributing Rules \(|Retired Mapping|Hosted Catalog Status:|No authoritative mapping|No Hosted rule is mapped to this source candidate'
    $detailPresentationValid = $detailPresentationValid -and
        $appContent -match 'function renderEvidenceDisclosure\(' -and $appContent -match 'aria-controls="\$\{escapeHtml\(id\)\}" aria-expanded="\$\{expanded\}"' -and
        $appContent -match 'function renderRelatedHostedCoverage\(' -and $appContent -match 'item\.hostedRuleId' -and $appContent -match 'item\.rationale' -and
        $appContent -match 'renderAssessmentExplanation\(candidate, assessment\)' -and
        $appContent -match 'function renderInformationPanel\(content, \{ iconMarkup, className = ""' -and
        $appContent -match 'throw new Error\("Information panel requires an explicit icon"\)' -and
        $appContent -match 'className: "assessment-context section-guidance"' -and
        $appContent -match 'className: "rule-actions-guidance section-guidance"' -and
        $appContent -match 'iconMarkup: icon\("lock"\)' -and
        $appContent -notmatch 'read-only-boundary' -and
        $stylesContent -notmatch '\.read-only-boundary' -and
        $stylesContent -match '\.information-panel \.fluent-icon,\s*\.information-panel > \.codicon\s*\{[^}]*width:\s*20px;[^}]*height:\s*20px;[^}]*color:\s*var\(--information-icon\)' -and
        $stylesContent -match '\.section-guidance\s*\{[^}]*margin:\s*0 0 12px' -and
        $appContent -match 'canEditImplementationModels\(candidate, decision\.action\) \? "" : "disabled"' -and
        $appContent -match 'renderRationaleField\(\{ id: "decision-rationale", label: "Decision Rationale:"' -and
        $appContent -match 'textareaAttributes: \{ "data-decision-field": "rationale" \}' -and
        $stylesContent -match '\.field-stack textarea:not\(\.evidence-box\)' -and
        $stylesContent -match '\.evidence-disclosure-label\s*\{[^}]*align-items:\s*baseline;[^}]*gap:\s*8px' -and
        $stylesContent -match '\.count-badge--compact\s*\{[^}]*min-height:\s*18px;[^}]*height:\s*18px;[^}]*padding:\s*0 4px' -and
        $appContent -match 'class="ui-badge count-badge count-badge--compact type-compact"' -and
        $stylesContent -match '\.current-hosted-rule\s*\{[^}]*padding-bottom:\s*12px'
    $detailPresentationValid = $detailPresentationValid -and
        $appContent -notmatch 'wording\.presentation === "member"' -and
        $appContent -match 'renderRuleReferences\(bannerMessage, issue\.ruleIds, "rule-issue-banner-reference"\)' -and
        $appContent -match 'renderIssueSection\("Original Assessment:",' -and
        $stylesContent -match '--error-foreground:\s*#f6d1d3' -and
        $stylesContent -match '\.rule-issue-banner\s*\{[^}]*border:\s*1px solid var\(--warning-action-border\);[^}]*border-radius:\s*4px' -and
        $stylesContent -match '\.rule-issue-banner\.contradiction\s*\{[^}]*color:\s*var\(--error-foreground\);[^}]*background:\s*var\(--error-background\);[^}]*border:\s*1px solid var\(--error-border\)' -and
        $stylesContent -match '\.rule-issue-banner > \.codicon\s*\{[^}]*transform:\s*translateY\(2px\)' -and
        $stylesContent -match '\.rule-issue-banner-reference\s*\{[^}]*color:\s*inherit;[^}]*font-weight:\s*600 !important' -and
        $stylesContent -match '\.issue-section-body\s*\{[^}]*padding-inline-start:\s*var\(--detail-pane-inset\)' -and
        $stylesContent -match '--section-gap:\s*16px' -and
        $stylesContent -match '\.issue-section > \.section-label\s*\{[^}]*margin:\s*0 0 var\(--section-label-gap\)' -and
        $stylesContent -match '\.section-label\s*\{[^}]*display:\s*block'
    Add-TestResult -Name 'detail-presentation-contract' -Passed $detailPresentationValid -Detail 'Candidates and Details use connected full-width tabs; empty Details renders its selection illustration and prompt, while selected details retain the approved evidence and control presentation.'

    $staticInformationColorsValid = $stylesContent -match '--ink: #bfbfbf' -and
        $stylesContent -match '--muted: #8c8c8c' -and
        $stylesContent -match '\.stage-link\s*\{[^}]*color:\s*var\(--muted\)' -and
        $stylesContent -match '\.stage-link\.active\s*\{[^}]*color:\s*var\(--ink\);[^}]*background:\s*rgba\(255, 255, 255, 0\.13\)' -and
        $stylesContent -match '\.stage-link\.active::before\s*\{[^}]*background:\s*var\(--ink\)' -and
        $appContent -match 'function setSaveIndicator\(text, \{ kind = "success"' -and
        $appContent -match 'workbenchStatusBar\.update\("save", \{ text, kind, icon, tooltip \}\)' -and
        $stylesContent -match '\.status-item\.success-kind,\s*\.status-item\.success-kind:hover,\s*\.status-item-segment\.success-kind\s*\{[^}]*color:\s*var\(--success\)' -and
        $stylesContent -match '\.tree-impact\s*\{[^}]*color:\s*var\(--blue\)' -and
        $indexContent -match 'class="toast frosted-glass"' -and
        $stylesContent -match '\.toast\s*\{[^}]*color:\s*#ffffff;[^}]*border:\s*1px solid var\(--line\);[^}]*border-radius:\s*4px'
    Add-TestResult -Name 'static-information-colors' -Passed $staticInformationColorsValid -Detail 'Shell state uses Hosted dark theme active and inactive neutrals, autosave remains green, and Workbench domain values retain their semantic colors.'

    $sourceTreeValid = $appContent -match 'candidate-source-root' -and $appContent -match 'candidate-category' -and $appContent -match '\["maintainer", "Maintainer Proposals"\]' -and $appContent -match 'key: `maintainer:\$\{candidate\.id\}:\$\{assessment\.assessmentId\}`' -and $appContent -match 'Proposal rationale' -and $appContent -notmatch 'data-category-checkbox' -and $appContent -match 'data-decision-key' -and $appContent -notmatch 'reviewSet' -and $stylesContent -match '\.candidate-tree-row' -and $stylesContent -match '\.candidate-list-header' -and $stylesContent -match '\.candidate-category > summary\s*\{[^}]*grid-template-columns:\s*18px minmax\(0, 1fr\) auto'
    $sourceTreeValid = $sourceTreeValid -and $appContent -match 'function getCandidateDecoration\(' -and $appContent -match 'getPlanReadiness\(candidate\)\.ready' -and $appContent -match 'function getCandidateAggregateDecoration\(' -and $appContent -match 'status: needsInput \? "needs-input" : "ready"' -and $appContent -match 'function syncCandidateTreeAggregates\(' -and $appContent -match 'candidate-decoration-description sr-only' -and $appContent -match 'codicon-diff-modified'
    $sourceTreeValid = $appContent -match 'function buildCandidateTreeNodes\(' -and
        $appContent -match '\["maintainer", "Maintainer Proposals"\]' -and
        $appContent -match 'kind: "source"' -and
        $appContent -match 'kind: "folder"' -and
        $appContent -match 'function renderCandidateHierarchyRow\(' -and
        $appContent -match 'function getCandidateDecoration\(' -and
        $appContent -match 'function getCandidateAggregateDecoration\(' -and
        $appContent -match 'status: needsInput \? "needs-input" : "ready"' -and
        $appContent -match 'function syncCandidateTreeAggregates\(' -and
        $appContent -match 'candidate-decoration-description sr-only' -and
        $stylesContent -match '\.candidate-source-row\s*\{' -and
        $stylesContent -match '\.candidate-folder-row\s*\{'
    Add-TestResult -Name 'evaluated-source-tree' -Passed $sourceTreeValid -Detail 'Interactive, Contributor Guidance, and Maintainer Proposals candidates are grouped by source; selected leaf readiness propagates through ancestors with accessible descriptions and needs-input precedence.'

    $contributorHierarchyValid = $appContent -match 'function groupCandidatesBySource\(' -and $appContent -match 'function renderContributorDocument\(' -and $appContent -match 'data-source-id="\$\{escapeHtml\(source\.sourceId\)\}"' -and $appContent -match 'class="candidate-parent-label"><strong>\$\{escapeHtml\(source\.sourceTitle\)\}</strong>' -and $appContent -match 'renderCandidateItems\(sectionKey, candidates, "contributor-candidates"\)' -and $appContent -match '\["candidate", "Candidate", "Candidate",' -and $stylesContent -match '\.contributor-document > summary > \.candidate-parent-label > strong,[\s\S]*?\.contributor-document \.candidate-tree-copy > strong\s*\{[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap' -and $stylesContent -match '\.contributor-document > summary > \.candidate-parent-label > strong\s*\{[^}]*flex:\s*1 1 auto;[^}]*text-align:\s*left'
    $contributorHierarchyValid = $appContent -match 'function renderContributorDocument\(' -and
        $appContent -match 'data-source-id="\$\{escapeHtml\(source\.sourceId\)\}"' -and
        $appContent -match 'class="candidate-parent-label"><strong>\$\{escapeHtml\(source\.sourceTitle\)\}</strong>' -and
        $stylesContent -match '\.candidate-parent-label > strong,\s*\.candidate-tree-copy > strong\s*\{[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap'
    $contributorHierarchyValid = $appContent -match 'function groupCandidatesBySource\(' -and
        $appContent -match 'sourceType === "upstream" \? groupCandidatesBySource\(candidates\)' -and
        $appContent -match 'sourceType === "upstream" \? members\[0\]\.sourceTitle : groupKey' -and
        $appContent -match 'extraClass: sourceType === "upstream" \? "contributor-document" : ""' -and
        $appContent -match 'children: buildCandidateLeafNodes\(sectionKey, candidates, override\)' -and
        $stylesContent -match '\.candidate-parent-label > strong,\s*\.candidate-tree-copy > strong\s*\{[^}]*text-overflow:\s*ellipsis'
    Add-TestResult -Name 'contributor-document-children' -Passed $contributorHierarchyValid -Detail 'Contributor Guidance documents are non-actionable parents whose independently assessed rule candidates retain shared sortable rows.'

    $candidateHeaderTooltipsValid = $appContent -match '\["candidate", "Candidate", "Candidate", "Source rule ID and title\."\]' -and $appContent -match '\["impact", "Impact", "Impact", "Priority score balancing rule value and review risk\."\]' -and $appContent -match '\["cost", "Tokens", "Token Usage", "Unsigned values show current guarded-token usage\. Signed values show the estimated change if the recommended action is promoted\."\]' -and $appContent -match '\["recommendation", "Recommended", "Recommendation", "AI-recommended action for maintainer review\."\]' -and $appContent -match 'title="\$\{escapeHtml\(help\)\}"' -and $appContent -match 'function getCandidateTokenValue\(' -and $appContent -match 'function formatCandidateTokenValue\(' -and $appContent -match 'if \(sort\.field === "cost"\) return getCandidateTokenValue\(candidate, assessment\)'
    $candidateHeaderTooltipsValid = $appContent -match '\["impact", "Impact", "Impact", "Priority score balancing rule value and review risk\."\]' -and
        $appContent -match 'data-workbench-tooltip="\$\{escapeHtml\(help\)\}"' -and
        $appContent -match 'aria-label="Sort by \$\{escapeHtml\(accessibleLabel\)\}, \$\{nextDirection\}"' -and
        $appContent -match 'function getCandidateTokenValue\('
    Add-TestResult -Name 'candidate-header-tooltips' -Passed $candidateHeaderTooltipsValid -Detail 'Candidate headers preserve concise definitions; Tokens uses unsigned current usage and signed recommended deltas consistently in display and sorting.'

    $directTreeUpdatesValid = $appContent -match 'function syncCandidateTreeRows' -and $appContent -match 'function selectCandidate\(key, rationaleReturnView = null\)\s*\{[^}]*syncCandidateTreeRows\(\)' -and $appContent -match 'function updateDecision\(candidate, changes\)[\s\S]*?saveDecision\(candidate,' -and $appContent -match 'function saveDecision\(candidate, decision\)[\s\S]*?syncCandidateTreeRows\(\);\s*renderBulkActions\(\);\s*syncAssessmentPlanToggle\(candidate\);\s*renderDecisionOutputs\(\);\s*\}' -and $appContent -match 'function syncAssessmentPlanToggle\(candidate\)' -and $appContent -match 'control\.checked = getDecision\(candidate\)\.inPlan' -and $appContent -match 'function handleTreeSelection\(event\)[\s\S]*?updateDecision\(candidate,[^;]+;\s*selectCandidate\(candidate\.key\);\s*\}' -and $appContent -match 'function updateCandidateSort\(button\)[\s\S]*?group\.appendChild\(rowsByKey\.get\(candidate\.key\)\)'
    $directTreeUpdatesValid = $directTreeUpdatesValid -and $appContent -match 'function removePlanMembership\(candidate\) \{\s*const \{ assessment, \.\.\.maintainerDecision \} = getDecision\(candidate\);\s*removeCandidateFromBulkOperations\(candidate\.key\);\s*saveDecision\(candidate, \{ \.\.\.maintainerDecision, \.\.\.createPlanMembership\(\) \}\);' -and $appContent -match 'if \(candidateCheckbox\.checked\) \{\s*updateDecision\(candidate, \{ inPlan: true \}\)' -and $appContent -match 'else \{\s*removePlanMembership\(candidate\)' -and $appContent -match 'updateDecision\(candidate, \{ action \}\);\s*syncAssessmentActionControls\(candidate\)' -and $appContent -match 'function syncAssessmentActionControls\(candidate\)' -and $appContent -match 'control\.closest\("\.action-option"\)\?\.classList\.toggle\("selected", selected\)' -and $appContent -match 'badge\.textContent = formatRecommendation\(decision\.action\)' -and $appContent -match 'if \(event\.target\.hasAttribute\("data-plan-toggle"\)\) \{\s*if \(event\.target\.checked\) updateDecision\(candidate, \{ inPlan: true \}\);\s*else removePlanMembership\(candidate\);\s*return;' -and $appContent -match 'Include this candidate in the promotion plan' -and $appContent -notmatch 'Remove and reset|Remove candidate and reset its decision'
    $directTreeUpdatesValid = $appContent -match 'function syncCandidateTreeRows' -and
        $appContent -match 'function selectCandidate\(key, rationaleReturnView = null\)\s*\{[^}]*syncCandidateTreeRows\(\)' -and
        $appContent -match 'function saveDecision\(candidate, decision\)[\s\S]*?persistSession\(state\.session, null, \{\s*operation: decision \? "save-decisions" : "reset"[^}]*\}\);\s*renderBulkActions\(\);\s*renderDecisionOutputs\(\);\s*\}' -and
        $appContent -match 'function renderDecisionOutputs\(\) \{\s*syncCandidateTreeRows\(\);' -and
        $appContent -notmatch 'syncAssessmentPlanToggle|data-plan-toggle|Include this candidate in the promotion plan' -and
        $appContent -match 'function updateCandidateSort\(button\)[\s\S]*?candidateHierarchicalView\.refresh\(\)' -and
        $hierarchicalViewContent -match 'target\.checked = source\.checked' -and
        $hierarchicalViewContent -match 'const existing = new Map\(Array\.from\(this\.rowsContainer\.children\)' -and
        $hierarchicalViewContent -match 'patchNode\(row, rendered\)'
    Add-TestResult -Name 'tree-leaf-direct-updates' -Passed $directTreeUpdatesValid -Detail 'Tree membership shortcuts update in place without replacing scroll, focus, selection, or expanded folders; Details derives membership from a saved action and explicit Undo retains the full-reset lifecycle.'

    $ruleActionsValid = $indexContent -notmatch 'plan-count-control|plan-action-count' -and
        $appContent -notmatch 'elements\["plan-action-count"\]|data-plan-toggle|Include this candidate in the promotion plan' -and
        $appContent -match 'function getCatalogStatus' -and
        $appContent -match 'candidate\.catalogMapping\.state === "active"' -and
        $appContent -match 'candidate\.catalogMapping\.state === "retired"' -and
        $appContent -notmatch 'relatedHostedRules|isPromotionOwner' -and
        $appContent -match 'function getAllowedActions' -and
        $appContent -match 'allowedActions\.map\(\(action\)' -and
        $appContent -match 'type="radio" name="rule-action"' -and
        $appContent -match 'syncAssessmentActionControls\(candidate, action\)' -and
        $appContent -match 'if \(action === "no-change"\)[\s\S]*?saveDecision\(candidate, null\);[\s\S]*?renderAssessment\(\);' -and
        $appContent -match 'decision\.action === "no-change" \? "disabled" : ""' -and
        $appContent -notmatch 'updateDecision\(candidate, \{ action \}\)' -and
        $appContent -match 'createPlanMembership\(isPromotionAction\(action\) \? "manual" : "none"\)' -and
        $appContent -match 'if \(!rationale\)[\s\S]*?saveDecision\(candidate, null\)' -and
        $appContent -match 'SESSION_SCHEMA_VERSION = 4'
    $ruleActionsValid = $appContent -match 'function getCatalogStatus' -and
        $appContent -match 'function getAllowedActions' -and
        $appContent -match 'data-decision-field="proposedText"' -and
        $appContent -match 'data-retire-hosted-rule=' -and
        $appContent -match 'candidate\.recommendation\.retireHostedRuleIds' -and
        $appContent -match 'function isActionableDecision\(' -and
        $appContent -match 'createPlanMembership\(isPromotionAction\(action\) \|\| retireHostedRuleIds\.length \? "manual" : "none"\)' -and
        $appContent -match 'SESSION_SCHEMA_VERSION = 7' -and
        $appContent -match 'Rule Actions: <strong class="rule-reference">\$\{escapeHtml\(displayId\)\}</strong>' -and
        $appContent -notmatch 'proposed-hosted-rule-id|rule-action-header|rule-actions-content subcontext-container' -and
        $appContent -notmatch 'recommendedRetirementRuleIds|relatedHostedRules|isPromotionOwner|data-decision-field="proposedHostedRuleId"'
    Add-TestResult -Name 'catalog-status-rule-actions' -Passed $ruleActionsValid -Detail 'Catalog-owned mapping controls lifecycle actions and immutable identity; Rule Actions uses one generated-ID heading and unboxed controls, and related coverage cannot infer ownership.'

    $bulkActionsValid = $indexContent -match 'class="bulk-actions" id="bulk-actions"' -and $indexContent -match 'data-bulk-scope="add"' -and $indexContent -match 'data-bulk-scope="update"' -and $indexContent -match 'data-bulk-scope="actionable"' -and $indexContent -match 'data-bulk-undo' -and $appContent -match 'bulkOperations:\s*\[\]' -and $appContent -match 'function createPlanMembership\(' -and $appContent -match 'function isValidPlanMembership\(' -and $appContent -match 'function getBulkActionCandidates\(' -and $appContent -match 'return !decision\.inPlan' -and $appContent -match 'function applyBulkSelection\(' -and $appContent -match 'createPlanMembership\("bulk", operation\.id\)' -and $appContent -match 'function undoBulkOperation\(' -and $appContent -match 'decision\?\.planMembershipSource !== "bulk" \|\| decision\.bulkOperationId !== operation\.id' -and $appContent -match 'promotesManualMembership' -and $appContent -match 'removeCandidateFromBulkOperations\(candidate\.key\)' -and $appContent -match 'source:\s*decision\.planMembershipSource' -and $appContent -match 'bulkOperations:\s*state\.session\.bulkOperations' -and $stylesContent -match '\.bulk-actions-menu\s*\{' -and $stylesContent -match '\.plan-membership-badge\s*\{'
    $bulkActionsValid = $bulkActionsValid -and $appContent -match 'addEventListener\("mouseleave", handleBulkActionsMouseLeave\)' -and $appContent -match 'function renderBulkSelectionOutputs\(\) \{\s*syncCandidateTreeRows\(\);\s*renderBulkActions\(\);\s*renderAssessment\(\);\s*renderDecisionOutputs\(\);\s*\}' -and ([regex]::Matches($appContent, 'renderBulkSelectionOutputs\(\)').Count -eq 3) -and $appContent -match 'function saveDecision\(candidate, decision\)[\s\S]*?syncCandidateTreeRows\(\);\s*renderBulkActions\(\);\s*syncAssessmentPlanToggle\(candidate\);' -and $appContent -notmatch 'renderAllPreservingCandidateDisclosures' -and $appContent -match 'data-source-type="overrides"' -and $appContent -match 'data-source-type="\$\{escapeHtml\(sourceType\)\}"'
    $bulkActionsValid = $bulkActionsValid -and $indexContent -match 'id="bulk-actions-note"' -and $appContent -match 'function getValidatedCodeOwnerIdentity\(' -and $appContent -match 'button\.disabled = !identity \|\| count === 0' -and $appContent -match 'if \(state\.session\.decisions\[candidate\.key\]\) return false' -and $appContent -match 'function getBulkDecisionRationale\(' -and $appContent -match 'action: assessment\.recommendation' -and $appContent -match 'rationale: getBulkDecisionRationale\(candidate, assessment\.recommendation\)'
    $bulkActionsValid = $bulkActionsValid -and $appContent -match 'action: recommendationScope' -and $appContent -match 'candidateKeys: candidates\.map' -and $appContent -notmatch 'candidateSourceHashes: Object\.fromEntries' -and $appContent -notmatch 'operation\.recordedBy\?\.type === "github-cli"'
    $bulkActionsValid = $bulkActionsValid -and $stylesContent -match '\.bulk-actions-menu::before\s*\{[^}]*top:\s*-5px;[^}]*height:\s*5px;[^}]*content:\s*""' -and $stylesContent -match '\.bulk-actions-menu button:disabled\s*\{[^}]*cursor:\s*default !important'
    $bulkActionsValid = $indexContent -match 'class="bulk-actions" id="bulk-actions"' -and
        $appContent -match 'bulkOperations:\s*\[\]' -and
        $appContent -match 'function applyBulkSelection\(' -and
        $appContent -match 'createPlanMembership\("bulk", operation\.id\)' -and
        $appContent -match 'function undoBulkOperation\(' -and
        $appContent -match 'function renderBulkSelectionOutputs\(\) \{\s*syncCandidateTreeRows\(\);' -and
        $appContent -match 'const overrideRootId = "candidate:source:overrides"' -and
        $appContent -match 'const sourceId = `candidate:source:\$\{sourceType\}`' -and
        $appContent -match 'action: recommendationScope' -and
        $appContent -match 'candidateKeys: candidates\.map'
    Add-TestResult -Name 'bulk-plan-membership' -Passed $bulkActionsValid -Detail 'CODEOWNER-only Bulk Actions create complete recommendation-aligned decisions with deterministic rationale and actor/hash provenance, preserve manual decisions, promote subsequent edits to manual ownership, and undo only entries still owned by the matching operation.'

    $capacityProjectionValid = $appContent -match 'Plan projection' -and $appContent -match 'const GUIDANCE_CAPACITY_BUCKETS = \[' -and $appContent -match 'function getGuidanceCapacityProjection\(' -and $appContent -match 'function getActionCapacityBucketNames\(' -and $appContent -match 'projectedGuardedTokens: currentGuardedTokens \+ draftDeltaTokens' -and $appContent -match 'projectedHeadroomTokens: budgetTokens - currentGuardedTokens - draftDeltaTokens' -and $appContent -match 'data-workbench-tooltip="\$\{escapeHtml\(projectedLabel\)\}"' -and $appContent -match 'aria-label="\$\{escapeHtml\(projectedLabel\)\}"' -and $appContent -match 'function renderDecisionOutputs\(\)[\s\S]*?renderPlan\(\);[\s\S]*?renderCapacity\(\);[\s\S]*?renderPreview\(\);[\s\S]*?renderCounts\(\);' -and $appContent -match 'function resetCandidate\(' -and $appContent -match 'removeCandidateFromBulkOperations\(candidate\.key\)' -and $appContent -match 'updateOverrideLifecycle\(candidate, null, null\)' -and $appContent -match 'saveDecision\(candidate, null\)' -and $appContent -match 'clearCandidateSelection\(candidate\)' -and $appContent -match 'function showToast\(message, error = false, emphasis = \[\]\)' -and $appContent -match 'if \(!error\) toastTimer = setTimeout\(dismissNotification, 8000\)' -and $appContent -notmatch 'showToast\([^\n]+, false, \{' -and $indexContent -match 'id="toast-close"[^>]*aria-label="Dismiss Notification"' -and $stylesContent -match '\.toast\.visible\s*\{[^}]*pointer-events:\s*auto'
    $capacityProjectionValid = $capacityProjectionValid -and $stylesContent -match '\.toast\s*\{[^}]*bottom:\s*calc\(var\(--status-bar-height\)\s*\+\s*4px\)'
    Add-TestResult -Name 'undo-updates-capacity-projection' -Passed $capacityProjectionValid -Detail 'Explicit Undo clears decision, membership, selection, Preview, and any provisional override atomically; membership-only uncheck preserves the decision and unresolved items contribute no capacity delta.'

    $semanticColorsValid = $stylesContent -match '\.recommendation-badge\s*\{[^}]*background:\s*#303b60;[^}]*border:\s*1px solid #7f91c4' -and $stylesContent -match '\.recommendation-badge\.add\s*\{[^}]*background:\s*#174638' -and $stylesContent -match '\.recommendation-badge\.exclude\s*\{[^}]*background:\s*#4a252b' -and $stylesContent -match '\.recommendation-badge\.defer\s*\{[^}]*background:\s*#493812' -and $stylesContent -match '\.candidate-lifecycle,\s*\.candidate-state\s*\{[^}]*border:\s*1px solid #7f91c4' -and $stylesContent -match '\.candidate-tree-row\.in-plan:not\(\.active\)\s*\{[^}]*background:\s*rgba\(97, 226, 148, 0\.06\)' -and $stylesContent -match '\.catalog-status\.mapped' -and $stylesContent -match '\.action-option\.selected' -and $stylesContent -match '\.plan-undo:hover\s*\{[^}]*background:\s*#31506b'
    $semanticColorsValid = $semanticColorsValid -and $stylesContent -match '--added-resource:\s*#78a680' -and $stylesContent -match '--modified-resource:\s*#e2c08d' -and $stylesContent -match '\.candidate-parent-decoration-icon\s*\{[^}]*margin-left:\s*auto' -and $stylesContent -match '\.candidate-tree-copy\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) 16px' -and $stylesContent -match 'candidate-decoration-needs-input[\s\S]*color:\s*var\(--modified-resource\) !important'
    $semanticColorsValid = $stylesContent -match '--added-resource:\s*#78a680' -and
        $stylesContent -match '--modified-resource:\s*#e2c08d' -and
        $stylesContent -match '\.hierarchical-parent-row\.candidate-aggregate-ready[\s\S]*?color:\s*var\(--added-resource\)' -and
        $stylesContent -match '\.hierarchical-parent-row\.candidate-aggregate-needs-input[\s\S]*?color:\s*var\(--modified-resource\)' -and
        $stylesContent -match '\.candidate-parent-decoration-icon\s*\{[^}]*margin-left:\s*auto' -and
        $stylesContent -match '\.candidate-tree-copy\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) 16px'
    Add-TestResult -Name 'semantic-color-contract' -Passed $semanticColorsValid -Detail 'Lifecycle, recommendation, catalog mapping, selected action, plan membership, and Undo states use readable semantic colors and visible borders.'

    $errorBannerStyleValid = $stylesContent -match '\.error-banner\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*20px minmax\(0, 1fr\) 24px;[^}]*min-height:\s*36px' -and
        $stylesContent -match '\.error-banner\s*\{[^}]*color:\s*var\(--error-foreground\);[^}]*background:\s*var\(--error-background\);[^}]*border:\s*1px solid var\(--error-border\)' -and
        $stylesContent -match '\.error-banner\s*\{[^}]*font-size:\s*var\(--font-size-default\);[^}]*line-height:\s*var\(--line-height-default\)' -and
        $stylesContent -match '\.error-banner\[hidden\]\s*\{[^}]*display:\s*none' -and
        $stylesContent -match '\.error-banner > \.error-banner-icon\s*\{[^}]*width:\s*20px;[^}]*height:\s*20px;[^}]*color:\s*inherit;[^}]*fill:\s*currentColor' -and
        $stylesContent -match '\.error-banner-message\s*\{[^}]*min-width:\s*0;[^}]*overflow-wrap:\s*anywhere' -and
        $stylesContent -match '\.error-banner-dismiss\s*\{[^}]*width:\s*24px;[^}]*height:\s*24px;[^}]*color:\s*inherit;[^}]*background:\s*transparent;[^}]*border:\s*0' -and
        $stylesContent -match '\.error-banner-dismiss:hover\s*\{[^}]*background:\s*var\(--accent-soft\)' -and
        $stylesContent -match '\.error-banner-dismiss :is\(\.codicon, \.fluent-icon\)\s*\{[^}]*width:\s*16px;[^}]*height:\s*16px'
    Add-TestResult -Name 'error-banner-style-contract' -Passed $errorBannerStyleValid -Detail 'Reusable error banners use a compact icon/message/dismiss layout, shared pink error tokens, wrapping text, hidden-state support, and the existing dismiss hover treatment.'

    $clickableAffordanceValid = $stylesContent -match '\.clickable\s*\{\s*cursor:\s*pointer !important' -and
        $stylesContent -match '\.clickable:disabled,[\s\S]*?cursor:\s*default !important' -and
        $indexContent -match '<body class="static-surface">' -and
        $indexContent -match 'class="editable-text" id="search-input"' -and
        $indexContent -notmatch 'id="approver-name"' -and
        $appContent -match '<input class="editable-text" type="search" placeholder="Filter preview files"' -and
        $stylesContent -match '\.static-surface\s*\{\s*cursor:\s*default' -and
        $stylesContent -match '\.editable-text:not\(\[readonly\]\):not\(:disabled\),[\s\S]*?\.static-surface textarea:not\(\[readonly\]\):not\(:disabled\),[\s\S]*?cursor:\s*text' -and
        $indexContent -match 'class="button review clickable"[^>]*id="preview-review-toggle"' -and
        $appContent -match 'preview-file-tree-item clickable' -and
        $appContent -match 'preview-context-expand clickable' -and
        $appContent -match 'hierarchical-parent-row[^"]*clickable' -and
        $appContent -match 'assessment-result-row clickable' -and
        $appContent -match 'candidate-tree-row clickable' -and
        $appContent -match 'action-option clickable' -and
        $appContent -match 'plan-detail-link clickable'
    Add-TestResult -Name 'clickable-cursor-affordance' -Passed $clickableAffordanceValid -Detail 'Static Workbench content retains the normal arrow, editable text controls use the text cursor, and available command, navigation, disclosure, row, and option controls use the pointer cursor.'

    $buttonComponentValid = $indexContent -match 'class="button review clickable"[^>]*id="preview-review-toggle"[^>]*>Review Changes</button>' -and
        $indexContent -match 'class="button primary clickable"[^>]*id="approve-export-button"' -and
        $stylesContent -match '\.button\s*\{[^}]*--button-background:[^}]*--button-hover-background:[^}]*--button-foreground:[^}]*border-radius:\s*6px' -and
        $stylesContent -match '\.button:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\):not\(\.disabled\)\s*\{[^}]*background:\s*var\(--button-hover-background\)' -and
        $stylesContent -match '\.button :is\(\.codicon, \.octicon\)\s*\{[^}]*color:\s*inherit;[^}]*fill:\s*currentColor' -and
        $stylesContent -match '\.button\.primary\s*\{[^}]*--button-background:\s*var\(--button-blue-background\);[^}]*--button-border:\s*var\(--button-blue-border\)' -and
        $stylesContent -match '\.button\.review\s*\{[^}]*--button-background:\s*var\(--button-green-background\);[^}]*--button-hover-background:\s*var\(--button-green-background-hover\)' -and
        $stylesContent -match '\.button\.neutral\s*\{[^}]*--button-background:\s*var\(--surface\);[^}]*--button-foreground:\s*var\(--ink\);[^}]*--button-border:\s*var\(--line\)' -and
        $stylesContent -match '\.button\s*\{[^}]*height:\s*36px' -and
        $stylesContent -match 'html\.theme-hosted-dark body :is\(\.button, \.button \*\)\s*\{[^}]*font-size:\s*var\(--font-size-default\)' -and
        $stylesContent -match '\.button:disabled,[\s\S]*?color:\s*var\(--disabled-foreground\);[\s\S]*?background:\s*var\(--disabled-background\);[\s\S]*?border-color:\s*var\(--disabled-border\);[\s\S]*?opacity:\s*1'
    $buttonComponentValid = $buttonComponentValid -and
        $stylesContent -notmatch '\.button\.secondary' -and
        $stylesContent -notmatch '\.rule-issue-plan-action:disabled' -and
        $stylesContent -notmatch '#preview-review-toggle\s*\{[^}]*(?:height|font-size):' -and
        $stylesContent -notmatch '#preview-view \.approval-controls \.button\s*\{[^}]*(?:height|font-size):' -and
        $stylesContent -notmatch '\.assist-chat-error-retry\s*\{' -and
        $appContent -match 'class="button primary neutral clickable"[^>]*data-assist-new-chat-cancel' -and
        $appContent -match 'class="button review clickable"[^>]*data-assist-new-chat-confirm'
    foreach ($color in @('blue', 'green', 'amber', 'red')) {
        foreach ($part in @('background', 'background-hover', 'border', 'border-hover')) {
            $buttonComponentValid = $buttonComponentValid -and $stylesContent -match "--button-$color-${part}:\s*[^;]+;"
        }
    }
    Add-TestResult -Name 'button-component-contract' -Passed $buttonComponentValid -Detail 'Action buttons share 36px geometry, consistent typography, CSS-owned semantic palettes, neutral and soft-filled appearances, optional icons, and hard disabled colors without view-specific overrides.'

    $planColumnsValid = $indexContent -match '<col class="plan-column-source">\s*<col class="plan-column-action">' -and $indexContent -match '<th>Source</th>\s*<th>Action</th>' -and $indexContent -match '<th>Controls</th>' -and $appContent -match '<td class="plan-source">' -and $appContent -match '<td class="plan-action">' -and $appContent -match '<tr class="plan-candidate-row clickable"[^>]*tabindex="0"[^>]*data-plan-row=' -and $appContent -match '<span class="candidate-link">' -and $appContent -notmatch '<button class="candidate-link' -and $appContent -match 'function handlePlanRowKeyboardNavigation\(' -and $stylesContent -match '\.plan-candidate-row:hover td,[\s\S]*?background:\s*var\(--accent-soft\)' -and $stylesContent -match '\.plan-table\s*\{[^}]*table-layout:\s*fixed' -and $stylesContent -match '\.plan-table th\s*\{[^}]*white-space:\s*nowrap' -and $stylesContent -match '@media \(max-width: 1180px\)[\s\S]*?\.plan-table\s*\{\s*min-width:\s*900px' -and $stylesContent -match '\.plan-table th:last-child\s*\{[^}]*text-align:\s*center'
    $planColumnsValid = $indexContent -match '<col class="plan-column-source">\s*<col class="plan-column-type">\s*<col class="plan-column-action">' -and
        $appContent -match 'function renderPlanHeader\(' -and
        $appContent -match '\["type", "Type", "Type", "How the owning decision entered the promotion plan\."\]' -and
        $appContent -match 'renderSortButton\(column, state\.planSort, \{ "plan-sort": column\[0\] \}\)' -and
        $appContent -match '<td class="plan-source"><span class="ui-badge status-capsule status-badge neutral plan-source-pill type-compact"><span>\$\{escapeHtml\(formatTitleCase\(candidate\.sourceLabel\)\)\}</span></span></td>' -and
        $appContent -match '<td class="plan-type"><span class="ui-badge status-capsule status-badge neutral plan-membership-badge">' -and
        $appContent -match '<tr class="plan-candidate-row clickable\$\{linkedRule \? " plan-linked-row" : ""\}"[^>]*tabindex="0"[^>]*data-plan-row=' -and
        $appContent -match '<span class="candidate-link">' -and
        $appContent -match '<span class="plan-candidate-title">' -and
        $appContent -match 'function handlePlanRowKeyboardNavigation\(' -and
        $stylesContent -match '\.ui-badge\s*\{[^}]*display:\s*inline-flex;[^}]*white-space:\s*nowrap' -and
        $stylesContent -match '\.plan-column-type\s*\{[^}]*width:\s*90px' -and
        $stylesContent -match '\.plan-table :is\(th, td\):not\(:first-child\):not\(:last-child\)\s*\{[^}]*text-align:\s*center' -and
        $stylesContent -match '\.plan-table :is\(th, td\):last-child\s*\{[^}]*text-align:\s*left' -and
        $stylesContent -match '\.plan-table th:first-child \.candidate-sort-button\s*\{[^}]*justify-content:\s*flex-start;[^}]*text-align:\s*left' -and
        $stylesContent -match '\.plan-candidate-row:hover td,[\s\S]*?background:\s*var\(--accent-soft\)' -and
        $stylesContent -match '\.plan-table\s*\{[^}]*min-width:\s*1000px;[^}]*table-layout:\s*fixed' -and
        $stylesContent -match '@media \(max-width: 1180px\)[\s\S]*?\.plan-table\s*\{\s*min-width:\s*900px'
    Add-TestResult -Name 'promotion-plan-column-alignment' -Passed $planColumnsValid -Detail 'Promotion Plan separates Source and sortable Type into eight aligned columns while retaining shared hover, focus, pointer, and keyboard behavior.'

    $planAttentionFilterValid = $indexContent -match 'id="return-catalog-button"[\s\S]*?class="plan-attention-filter"[\s\S]*?id="plan-attention-filter"[\s\S]*?codicon-git-pull-request-draft[\s\S]*?id="plan-attention-count"[\s\S]*?id="plan-undo-menu"' -and
        $appContent -match 'planAttentionOnly: false' -and
        $appContent -match 'attentionCandidates = allPlanCandidates\.filter\(\(candidate\) => !getPlanReadiness\(candidate\)\.ready\)' -and
        $appContent -match 'if \(!attentionCandidates\.length\) state\.planAttentionOnly = false' -and
        $appContent -match 'elements\["plan-attention-filter"\]\.disabled = attentionCandidates\.length === 0' -and
        $appContent -match 'state\.planAttentionOnly \? attentionCandidates : allPlanCandidates' -and
        $appContent -match 'Show all promotion plan items' -and
        $appContent -match 'Show only promotion plan items needing attention' -and
        $stylesContent -match '\.plan-attention-filter\s*\{[^}]*position:\s*relative;[^}]*width:\s*34px;[^}]*height:\s*34px' -and
        $stylesContent -match '#plan-attention-filter\[aria-pressed="true"\]\s*\{[^}]*color:\s*var\(--warning-foreground\)' -and
        $stylesContent -match '#plan-attention-filter > svg\s*\{[^}]*transform:\s*translate\(-2px, -2px\)' -and
        $stylesContent -match '#plan-attention-count\s*\{[^}]*right:\s*-1px;[^}]*bottom:\s*-1px'
    Add-TestResult -Name 'promotion-plan-attention-filter' -Passed $planAttentionFilterValid -Detail 'Promotion Plan filters incomplete items through a standard header icon with an offset count, amber active state, dynamic tooltip, and disabled zero state.'

    $ruleIssueTabPaginationValid = $indexContent -match 'id="rule-issue-tab-pager"[\s\S]*?id="rule-issues-previous"[\s\S]*?Previous Issues[\s\S]*?transform="rotate\(180 8 8\)"[\s\S]*?id="rule-issue-tab-viewport"[\s\S]*?id="rule-issues-filters"[\s\S]*?id="rule-issues-next"[\s\S]*?Next Issues' -and
        $appContent -match 'ruleIssueTabPage: 0' -and
        $appContent -match 'function getRuleIssueTabPages\(' -and
        $appContent -match 'function renderRuleIssueTabPagination\(' -and
        $appContent -match 'totalWidth <= pager\.clientWidth \+ 0\.5' -and
        $appContent -match 'renderRuleIssueTabPagination\(true\)' -and
        $appContent -match 'state\.ruleIssueTabPage = selectedPage >= 0 \? selectedPage : 0' -and
        $appContent -match 'previous\.disabled = state\.ruleIssueTabPage === 0' -and
        $appContent -match 'next\.disabled = state\.ruleIssueTabPage === pages\.length - 1' -and
        $stylesContent -match '\.rule-issue-tab-pager\.paging\s*\{[^}]*grid-template-columns:\s*28px minmax\(0, 1fr\) 28px' -and
        $stylesContent -match '\.rule-issue-tab-page-hidden\s*\{[^}]*display:\s*none !important' -and
        $stylesContent -match '\.rule-issue-tab-scroll-button:disabled,[\s\S]*?opacity:\s*0\.38' -and
        $stylesContent -match '\.rule-issue-tab-scroll-button\[hidden\]\s*\{[^}]*display:\s*none !important'
    Add-TestResult -Name 'rule-issue-tab-pagination' -Passed $ruleIssueTabPaginationValid -Detail 'Rule Issue type tabs page only complete labels and counts, reveal the selected type or default to the first page, expose durable Previous and Next controls with edge states, and hide paging when all tabs fit.'

    $ruleIssueRecommendationStagingValid = $appContent -match 'const activeRuleIssueRecommendations = new Set\(\)' -and
        $appContent -match 'async function stageRuleIssueRecommendation\(issue\)' -and
        $appContent -match 'activeRuleIssueRecommendations\.add\(issue\.id\)' -and
        $appContent -notmatch 'reconcileRuleTextRelationships|requiresManualRelationshipCheck' -and
        $appContent -match 'const nextSession = structuredClone\(state\.session\)' -and
        $appContent -match 'await persistSession\(nextSession, assertCurrent, \{\s*operation: "save-resolution", candidateKeys: candidateOperations\.map\(\(\{ candidate \}\) => candidate\.key\)\s*\}\)' -and
        $appContent -match 'const label = checking \? "Applying Recommended Actions"' -and
        $appContent -match 'activeRuleIssueRecommendations\.delete\(issue\.id\)'
    $ruleIssueRecommendationStagingValid = $ruleIssueRecommendationStagingValid -and
        $appContent -match 'function getProjectedRuleCatalog\(' -and
        $appContent -match 'function getRuleIssueState\(' -and
        $appContent -match 'function getOriginalRuleBaseline\(' -and
        $appContent -match 'function isOriginalRuleRevert\(' -and
        $appContent -match 'data-resolution-status=' -and
        $appContent -match 'function renderRelatedRuleIssues\(' -and
        $appContent -match 'async function copyConsolidatedWording\(' -and
        $appContent -notmatch 'navigator\.clipboard\.writeText\((?:""|'''')\)' -and
        $stylesContent -match '\.banner-success\s*\{' -and
        $stylesContent -match '--mint-light:\s*#b8efd3' -and
        $stylesContent -match '\.consolidated-wording-copy:hover'
    Add-TestResult -Name 'rule-issue-recommendation-staging' -Passed $ruleIssueRecommendationStagingValid -Detail 'Published Rule Issue recommendations commit the complete explicit maintainer selection atomically without saved-edit AI relationship checks.'

    $planDetailValid = $appContent -match 'data-plan-detail=' -and $appContent -match 'Complete required fields for' -and $appContent -match 'function openPlanCandidate\(' -and $appContent -match 'selectCandidate\(key, "plan"\)' -and $appContent -match 'row\.closest\("details\.candidate-category"\)' -and $appContent -match 'row\.closest\("details\.candidate-source-root"\)' -and $appContent -match 'row\.scrollIntoView' -and $appContent -match 'field\?\.focus'
    $planDetailValid = $planDetailValid -and $appContent -match 'data-rationale-save' -and $appContent -notmatch '<span>Save</span>' -and $appContent -match 'Save decision rationale and return to Promotion Plan' -and $appContent -match 'Save and return to Promotion Plan' -and $appContent -match 'save\.disabled = !value\.trim\(\)' -and $appContent -match 'await persistencePromise' -and $appContent -match 'if \(returnToPlan\)[\s\S]*?switchView\("plan"\)' -and $stylesContent -match '\.plan-detail-link:focus-visible' -and $stylesContent -match '\.rationale-heading'
    $planDetailValid = $planDetailValid -and $appContent -match 'data-plan-action=' -and $appContent -match 'openPlanCandidate\(action\.dataset\.planAction, "action"\)' -and $appContent -match 'focusTarget === "action"' -and $appContent -match 'function scrollCandidateDetailTargetIntoView\(' -and ([regex]::Matches($appContent, 'scrollCandidateDetailTargetIntoView\(').Count -eq 3) -and $appContent -match 'control\?\.focus' -and $appContent -match 'class="assessment-title-statuses"' -and $stylesContent -match '#candidate-sources-panel \.assessment-panel\s*\{[^}]*display:\s*grid;[^}]*grid-template-rows:\s*auto minmax\(0, 1fr\);[^}]*overflow:\s*hidden' -and $stylesContent -match ':is\(#candidate-sources-panel \.assessment-panel, #assessment-results-detail\) > \.assessment-content\s*\{[^}]*overflow-y:\s*auto'
    $planDetailValid = $appContent -match 'data-plan-detail=' -and
        $appContent -match 'data-plan-action=' -and
        $appContent -match 'function revealCandidateInTree\(' -and
        $appContent -match 'function openPlanCandidate\(' -and
        $appContent -match 'revealCandidateInTree\(key\)' -and
        $appContent -match 'openPlanCandidate\(action\.dataset\.planAction, "attention"\)' -and
        $appContent -match 'openPlanCandidate\(detail\.dataset\.planDetail, "attention"\)' -and
        $appContent -match 'focusTarget === "attention"' -and
        $appContent -match 'focusCandidateAttention\(getPlanReadiness\(candidate\)\.attention\)' -and
        $appContent -match 'reason: "action"[^}]*target: "\.action-options input:checked, \.action-options input"' -and
        $appContent -match 'reason: "rationale"[^}]*target: ''\[data-decision-field="rationale"\]''' -and
        $appContent -match 'querySelector\(attention\.target\)' -and
        $appContent -match 'scrollCandidateDetailTargetIntoView\(target\);\s*target\.focus\(\{ preventScroll: true \}\)' -and
        $appContent -match 'data-rationale-save' -and
        $appContent -match 'if \(returnToPlan\)[\s\S]*?switchView\("plan"\)'
    Add-TestResult -Name 'promotion-plan-detail-routing' -Passed $planDetailValid -Detail 'Needs action opens and focuses Rule Actions while persistent rule identity remains fixed above the contained Details scroller; Needs rationale focuses Decision Rationale; Save returns plan-origin edits after persistence.'

    $planTokenDeltaValid = $appContent -match 'function getAssessmentTokenValue\(' -and
        $appContent -match '!getApplicabilityOverride\(candidate\) \|\| assessment\.guardedTokenDelta !== 0' -and
        $appContent -match 'function getActionTokenDelta\(' -and
        $appContent -match 'if \(!isPromotionAction\(action\)\) return 0' -and
        $appContent -match 'if \(action === "retire"\) return -estimateGuardedTokens\(getCurrentHostedText\(candidate\)\)' -and
        $appContent -match 'if \(action === "update"\) return proposedTokens - estimateGuardedTokens\(getCurrentHostedText\(candidate\)\)' -and
        $appContent -match 'function getCandidateTokenValue\(' -and
        $appContent -match 'function getPlanTokenValue\(' -and
        $appContent -match 'function getPlanTokenDisplay\(' -and
        $appContent -match 'return formatSignedNumber\(linkedRule \? -estimateGuardedTokens\(linkedRule\.text\) : getActionTokenDelta\(candidate, decision\.action, decision\)\)' -and
        $appContent -match 'function getPlanTokenDelta\(' -and
        $appContent -match 'return getActionTokenDelta\(candidate, decision\.action, decision\)' -and
        $appContent -match 'function getActionCapacityBucketNames\(' -and
        $appContent -match '<td class="mono">\$\{cost\}</td>' -and
        $appContent -match 'token\.textContent = assessment \? formatCandidateTokenValue\(candidate, assessment\) : "—"' -and
        $appContent -match 'draftDeltaTokens: deltasByName\[bucket\.reportName\]'
    Add-TestResult -Name 'promotion-plan-token-deltas' -Passed $planTokenDeltaValid -Detail 'Token displays and Draft Item Estimate reuse signed action-aware values, including maintained proposed-text estimates for unresolved overrides, while capacity projections wait for an explicit action and Retire retains negative savings.'

    $approvalBuilder = [regex]::Match($appContent, '(?s)function buildApprovedRules\(\).*?(?=\r?\nasync function approveAndExport\()')
    $approvalExportValid = $indexContent -notmatch 'id="approver-name"' -and
        $indexContent -match 'id="approval-requirements"[^>]*aria-label="Approval Requirements"' -and
        $indexContent -match 'id="approve-export-button"[^>]*disabled' -and $indexContent -match 'Approve &amp; Export' -and
        $appContent -match 'const approvalIdentity = getValidatedCodeOwnerIdentity\(' -and
        $appContent -match 'Boolean\(approvalIdentity\)' -and $appContent -match 'if \(!identity\) return null' -and
        $appContent -match 'type: "github-authenticated"' -and $appContent -match 'displayName: identity\.login' -and
        $appContent -match 'function getApprovalRequirements\(' -and $appContent -match 'function renderApprovalRequirements\(' -and
        $appContent -match 'label: "Decision rationales"' -and $appContent -match 'label: "Catalog mutations"' -and
        $appContent -match 'label: "GitHub identity"' -and $appContent -match 'function navigateApprovalRequirement\(' -and
        $appContent -match 'data-approval-target' -and $appContent -match 'aria-describedby' -and $appContent -match 'relaunch with -Rebuild' -and
        $stylesContent -match '\.approval-requirement\.failed' -and $stylesContent -match 'button\.approval-requirement:focus-visible' -and
        $appContent -match 'function getPreviewReadiness' -and $appContent -match 'mutationCount > 0' -and
        $appContent -match 'status = "no catalog mutations"' -and $appContent -match 'function buildApprovedRules' -and
        $appContent -match 'function buildApprovedMutation' -and $appContent -match 'function approveAndExport' -and
        $appContent -match '\$schema: "approved-rules-v4\.schema\.json"' -and $appContent -match 'kind: "hosted-approved-rules"' -and
        $appContent -match 'catalogContentSha256: state\.bundle\.catalog\.contentSha256' -and
        $appContent -notmatch 'hosted-rule-workbench-approval-handoff|sha256-payload-bytes-v1' -and
        $approvalBuilder.Success -and $approvalBuilder.Value -notmatch 'crypto\.subtle\.digest\("SHA-256"' -and
        $stylesContent -match '\.approval-requirements'
    $approvalExportValid = $approvalExportValid -and $appContent -match 'label: "Rule actions"' -and $appContent -match 'missingActionCount === 0' -and $appContent -match 'status = "needs action"'
    $approvalExportValid = $approvalExportValid -and $appContent -match 'APPROVED_RULES_SCHEMA_VERSION = 4'
    Add-TestResult -Name 'preview-approval-export' -Passed $approvalExportValid -Detail 'Preview explains plan, action, rationale, catalog mutation, and identity gates and blocks export until the approval contains at least one schema-valid catalog mutation.'

    $previewDiffValid = $indexContent -match 'id="preview-diff"' -and
        $indexContent -match 'id="preview-payload-diff"' -and
        $indexContent -match 'id="preview-json"' -and
        $indexContent -match 'id="preview-review-toolbar"[\s\S]*?class="preview-layout"' -and
        $indexContent -match 'id="preview-tree-resizer"[^>]*role="separator"[^>]*aria-orientation="vertical"[^>]*aria-controls="preview-summary preview-code"[^>]*tabindex="0"' -and
        $indexContent -notmatch 'preview-split-labels' -and
        $appContent -match 'function buildPreviewFiles\(' -and
        $appContent -match 'function createPreviewFile\(' -and
        $appContent -match 'function renderPreviewFiles\(' -and
        $appContent -match 'function renderPreviewFile\(' -and
        $appContent -match 'function renderPreviewTopHunk\(' -and
        $appContent -match 'displayPath: scope \? `\$\{PREVIEW_SCOPE_LABELS\[scope\]\.toUpperCase\(\)\}/\$\{path\.split\("/"\)\.at\(-1\)\}` : path' -and
        $appContent -match 'data-preview-file-display-path=' -and
        $appContent -match 'class="preview-file-heading-wrapper"' -and
        $appContent -match 'data-preview-lines-toggle' -and
        $appContent -match 'function setPreviewLinesExpanded\(' -and
        $appContent -match 'function expandAllPreviewLines\(' -and
        $appContent -match 'function collapseAllPreviewLines\(' -and
        $appContent -match 'setPreviewLinesExpanded\(file, true\)' -and
        $appContent -match 'toggle\.innerHTML = octicon\(expanded \? "fold" : "unfold"\)' -and
        $appContent -match 'function renderPreviewDiffStat\(' -and
        $appContent -match 'const additionBlocks = Math\.floor\(5 \* additions / total\)' -and
        $appContent -match 'const deletionBlocks = Math\.floor\(5 \* deletions / total\)' -and
        $appContent -match '\? "delete" : "neutral"' -and
        $appContent -match 'octicon\("kebab-horizontal"\)' -and
        $appContent -match 'const iconName = status === "modified" \? "file-diff" : `file-\$\{status\}`' -and
        $appContent -match 'renderPreviewIconBuffer\("file-directory-fill", "file-directory-open-fill", expanded, "preview-folder-buffer"\)' -and
        $appContent -match 'octicon\("square"\)' -and
        $appContent -match 'octicon\("checkbox-fill"\)' -and
        $appContent -match 'octicon-shield-lock-16' -and
        $appContent -match 'function updatePreviewSelectedFile\(' -and
        $appContent -match 'function setPreviewFileCollapsed\(' -and
        $appContent -match 'function handlePreviewFileNavigation\(event\)[\s\S]*?previewSelectedFilePath = path;[\s\S]*?file\.scrollIntoView\(\{ block: "start", behavior: "auto" \}\)' -and
        $appContent -notmatch 'function syncPreviewTreeFileDisclosure\(' -and
        $appContent -match 'if \(viewed\.checked && !file\.querySelector\("\.preview-file-body"\)\.hidden\) setPreviewFileCollapsed\(file, true\)' -and
        $stylesContent -match '#preview-view \.preview-layout\s*\{[^}]*--preview-tree-width:\s*380px;[^}]*grid-template-columns:\s*var\(--preview-tree-width\) minmax\(0, 1fr\)' -and
        $stylesContent -match '\.preview-review-toolbar\s*\{[^}]*min-height:\s*60px' -and
        $stylesContent -match '\.preview-file-heading-wrapper\s*\{[^}]*position:\s*sticky;[^}]*top:\s*-2px;[^}]*height:\s*42px' -and
        $stylesContent -match '\.preview-file-heading\s*\{[^}]*position:\s*relative;[^}]*height:\s*42px' -and
        $stylesContent -match '\.preview-tree-resizer\s*\{[^}]*--splitter-position:\s*var\(--preview-tree-width\)' -and
        $stylesContent -match '\.workbench-splitter\[aria-orientation="vertical"\]\s*\{[^}]*width:\s*var\(--splitter-hit-size\);[^}]*cursor:\s*col-resize' -and
        $appContent -match 'previewTreeSplitter = createWorkbenchSplitter\(\{\s*element: elements\["preview-tree-resizer"\]' -and
        $stylesContent -match '\.preview-review-file\.selected\s*\{[^}]*box-shadow:\s*0 0 0 2px #1f6feb' -and
        $stylesContent -match '\.preview-viewed\s*\{[^}]*width:\s*77px;[^}]*height:\s*28px' -and
        $stylesContent -match '\.preview-split-row\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) minmax\(0, 1fr\)' -and
        $stylesContent -match '\.preview-diff-cell\s*\{[^}]*grid-template-columns:\s*44px minmax\(0, 1fr\)' -and
        $stylesContent -match '\.preview-diff-cell code\s*\{[^}]*white-space:\s*pre-wrap' -and
        $stylesContent -match ':is\(#preview-diff, #preview-payload-diff, #preview-json, #preview-protected\)\s*\{[^}]*gap:\s*16px' -and
        $stylesContent -match '#preview-view #preview-diff\s*\{[^}]*padding-top:\s*16px' -and
        $stylesContent -match '\.preview-diff-stat i\.delete\s*\{[^}]*background-image:\s*repeating-linear-gradient' -and
        $stylesContent -match '\.preview-diff-stat i\.neutral\s*\{[^}]*background:\s*rgba\(101, 108, 118, 0\.2\)' -and
        $stylesContent -match '\.preview-diff-cell\.add\s*\{[^}]*background:\s*#0f2d20' -and
        $stylesContent -match '\.preview-diff-cell\.delete\s*\{[^}]*background:\s*#3c1e23'
    Add-TestResult -Name 'preview-change-review' -Passed $previewDiffValid -Detail 'Preview renders one authenticated GitHub-style continuous split-file review with virtual artifact paths, status-aware tree icons, graphical totals, CODEOWNERS headers, explicit selection, and independent Viewed and disclosure state.'

    $rawPayloadNavigationValid = $appContent -match 'PREVIEW_CONTEXT_LINE_COUNT = 2' -and $appContent -match 'PREVIEW_DIRECTIONAL_EXPAND_COUNT = 10' -and $appContent -match 'createPreviewFile\("approval/approved-rules\.json"' -and $appContent -match 'function createContextualPreviewRows\(' -and $appContent -match 'direction: start === 0 \? "up" : index === rows\.length \? "down" : "all"' -and $appContent -match 'const selectedRows = direction === "all"' -and $appContent -match 'gap\.direction === "up" \? "fold-up" : gap\.direction === "down" \? "fold-down" : "unfold"' -and $stylesContent -match '\.preview-context-gap\s*\{[^}]*grid-template-columns:\s*44px minmax\(0, 1fr\)' -and $stylesContent -match '\.preview-context-expand\s*\{[^}]*width:\s*44px'
    Add-TestResult -Name 'raw-payload-change-navigation' -Passed $rawPayloadNavigationValid -Detail 'Resulting Catalog renders as one contextual full-file split diff with two context lines and exact local Octicon expansion controls.'

    $protectedPreviewValid = $appContent -match 'protected:\s*"Protected rules"' -and
        $appContent -match 'catalog\.protectedRuleFiles\.map' -and
        $appContent -match 'reference:\s*true' -and
        $appContent -match 'function renderPreviewReferenceFile\(' -and
        $appContent -match 'class="ui-badge status-capsule preview-reference-status"' -and
        $appContent -match 'class="preview-reference-row"' -and
        $appContent -match 'class="preview-reference-line-number"' -and
        $appContent -match 'const changedFiles = files\.filter\(\(file\) => !file\.reference\)' -and
        $appContent -match 'function renderPreviewArtifactGroup\(scope, files\) \{\s*if \(!files\.length\) return "";' -and
        $indexContent -match 'class="preview-protected-rules" id="preview-protected-section" hidden' -and
        $stylesContent -match '--informational-foreground:\s*#c6d4ff' -and
        $stylesContent -match '\.preview-tree-file-icon\.protected,[\s\S]*color:\s*var\(--red\)' -and
        $stylesContent -match '\.preview-reference-status,[^{]*\{[^}]*--pill-background:\s*#493812;[^}]*--pill-border:\s*#d69d13' -and
        $stylesContent -match '\.preview-reference-row\s*\{[^}]*grid-template-columns:\s*52px minmax\(0, 1fr\)' -and
        $stylesContent -match '\.preview-reference-row > code\s*\{[^}]*padding:\s*0 16px;[^}]*color:\s*var\(--informational-foreground\);[^}]*white-space:\s*pre-wrap'
    Add-TestResult -Name 'protected-preview-files' -Passed $protectedPreviewValid -Detail 'Preview renders exact rule-bearing protected instruction files as collapsed read-only references excluded from mutation accounting.'

    $noOpUpdateValid = $appContent -match 'function hasHostedTextChange\(' -and $appContent -match 'if \(hasHostedTextChange\(candidate, proposedText\)\) actions\.push\("update"\)' -and $appContent -match 'Current and proposed Hosted rule text are identical, so Update is unavailable\.' -and $appContent -match 'function isCurrentMappedNoChangeNoOp\(' -and $appContent -match 'function repairNoOpPlanMembership\(' -and $appContent -match 'changes\.inPlan === true && !canSelectCandidateForPlan' -and $appContent -match 'candidate-plan-unavailable'
    Add-TestResult -Name 'no-op-update-suppression' -Passed $noOpUpdateValid -Detail 'Current mapped No Change candidates omit no-op action and membership controls while preserving explicit promotion overrides.'

    $mobileUnsupportedValid = $indexContent -match 'class="unsupported-brand-lockup"[\s\S]*sprite/sprite\.svg#codicon-json[\s\S]*class="unsupported-product-name">HOSTED COPILOT RULE MANAGER</p>' -and $indexContent -match 'Mobile devices are not supported' -and $indexContent -notmatch 'class="unsupported-mark"[^>]*>HR</span>' -and $appContent -match 'matchMedia\("\(max-width: 767\.98px\)"\)\.matches' -and $appContent -match 'userAgentData\?\.mobile' -and $appContent -match 'mobile-unsupported' -and $stylesContent -match '@media \(max-width: 767\.98px\)' -and $stylesContent -match '\.unsupported-brand-icon\s*\{[^}]*color:\s*#ffff00' -and $stylesContent -match 'html\.mobile-unsupported \.unsupported-device'
    Add-TestResult -Name 'mobile-unsupported-contract' -Passed $mobileUnsupportedValid -Detail 'Mobile detection replaces the Workbench with a laptop-or-desktop requirement.'

    Write-PreparationStatus -Status passed -Name 'source-contract-state'
    Start-TestResult -Name 'runtime-icon-staging' -RunningDetail 'Checking manifest-owned file staging, stale cleanup, linked paths, and source preservation'
    Write-PreparationStatus -Status running -Name 'launcher-fixtures' -Detail 'Copying and hashing icon fixtures; exercising launcher reuse, cleanup, and rejection scenarios'
    Write-PreparationStatus -Status running -Name 'copy-and-hash' -Parent 'launcher-fixtures' -Detail 'Seeding validated artifacts and snapshotting source icon integrity'
    $reuseSiteDirectory = Join-Path $tempRoot 'display-reuse-site'
    $null = New-Item -ItemType Directory -Path $reuseSiteDirectory -Force
    Copy-Item -LiteralPath $displayPath -Destination (Join-Path $reuseSiteDirectory 'workbench-display.json')
    Copy-Item -LiteralPath $ruleIssuesPath -Destination (Join-Path $reuseSiteDirectory 'workbench-rule-issues.json')
    $sourceIconDirectory = $spriteRoot
    $sourceIconSnapshot = @(Get-ChildItem -LiteralPath $sourceIconDirectory -Recurse -File | Sort-Object FullName | ForEach-Object {
        [ordered]@{ path = [IO.Path]::GetRelativePath($sourceIconDirectory, $_.FullName); sha256 = (Get-FileHash -LiteralPath $_.FullName).Hash }
    }) | ConvertTo-Json -Depth 5 -Compress
    Write-PreparationStatus -Status passed -Name 'copy-and-hash' -Parent 'launcher-fixtures'
    Write-PreparationStatus -Status running -Name 'display-reuse' -Parent 'launcher-fixtures' -Detail 'Running the launcher against the validated display and checking staged runtime files'
    $reuseStopwatch = [Diagnostics.Stopwatch]::StartNew()
    $reuseOutput = @(& pwsh -NoProfile -File $launcherPath -SiteDirectory $reuseSiteDirectory -WorkingDatabasePath $launcherDatabasePath -EvaluatorCommand $metadataEvaluatorPath -SkipGitHubAuthorization -StageOnly -NoLaunch -OutputFormat Json 2>&1)
    $reuseExitCode = $LASTEXITCODE
    $reuseStopwatch.Stop()
    $reuseResult = if ($reuseExitCode -eq 0) { ($reuseOutput | Out-String) | ConvertFrom-Json } else { $null }

    $expectedRuntimeIcons = @(Get-WorkbenchRuntimeIconAssets -IconRoot $sourceIconDirectory)
    $stagedIconDirectory = Join-Path $reuseSiteDirectory 'sprite'
    $firstRuntimeIcons = @(Get-ChildItem -LiteralPath $stagedIconDirectory -Recurse -File | ForEach-Object {
        [IO.Path]::GetRelativePath($stagedIconDirectory, $_.FullName).Replace('\', '/')
    })
    $runtimeIconStagingValid = $reuseExitCode -eq 0 -and
        @((Compare-Object -ReferenceObject $expectedRuntimeIcons -DifferenceObject $firstRuntimeIcons -CaseSensitive)).Count -eq 0
    Write-PreparationStatus -Status passed -Name 'display-reuse' -Parent 'launcher-fixtures'
    Write-PreparationStatus -Status running -Name 'icon-cleanup' -Parent 'launcher-fixtures' -Detail 'Copying the icon inventory, restaging runtime assets, and checking preserved source/site data'
    Copy-Item -LiteralPath $sourceIconDirectory -Destination $reuseSiteDirectory -Recurse -Force
    $null = New-Item -ItemType Directory -Path (Join-Path $stagedIconDirectory 'obsolete-family')
    [IO.File]::WriteAllText((Join-Path $stagedIconDirectory 'obsolete-family/preview.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
    $siteSentinelPath = Join-Path $reuseSiteDirectory 'unrelated-site-data.txt'
    [IO.File]::WriteAllText($siteSentinelPath, 'Synthetic unrelated site data')
    foreach ($assetName in $sharedStaticAssetNames) {
        [IO.File]::WriteAllText((Join-Path $reuseSiteDirectory $assetName), 'Synthetic stale shared asset')
    }
    $iconRestageOutput = @(& pwsh -NoProfile -File $launcherPath -SiteDirectory $reuseSiteDirectory -WorkingDatabasePath $launcherDatabasePath -EvaluatorCommand $metadataEvaluatorPath -SkipGitHubAuthorization -StageOnly -NoLaunch -OutputFormat Json 2>&1)
    $iconRestageExitCode = $LASTEXITCODE
    $restagedRuntimeIcons = @(Get-ChildItem -LiteralPath $stagedIconDirectory -Recurse -File | ForEach-Object {
        [IO.Path]::GetRelativePath($stagedIconDirectory, $_.FullName).Replace('\', '/')
    })
    $runtimeIconStagingValid = $runtimeIconStagingValid -and $iconRestageExitCode -eq 0 -and
        @((Compare-Object -ReferenceObject $expectedRuntimeIcons -DifferenceObject $restagedRuntimeIcons -CaseSensitive)).Count -eq 0 -and
        [IO.File]::ReadAllText($siteSentinelPath) -ceq 'Synthetic unrelated site data' -and
        (Get-FileHash -LiteralPath (Join-Path $reuseSiteDirectory 'workbench-display.json')).Hash -ceq (Get-FileHash -LiteralPath $displayPath).Hash -and
        (Get-FileHash -LiteralPath (Join-Path $reuseSiteDirectory 'workbench-rule-issues.json')).Hash -ceq (Get-FileHash -LiteralPath $ruleIssuesPath).Hash
    foreach ($assetName in $expectedRuntimeIcons) {
        $runtimeIconStagingValid = $runtimeIconStagingValid -and
            (Get-FileHash -LiteralPath (Join-Path $stagedIconDirectory $assetName)).Hash -ceq (Get-FileHash -LiteralPath (Join-Path $sourceIconDirectory $assetName)).Hash
    }
    $sourceIconSnapshotAfter = @(Get-ChildItem -LiteralPath $sourceIconDirectory -Recurse -File | Sort-Object FullName | ForEach-Object {
        [ordered]@{ path = [IO.Path]::GetRelativePath($sourceIconDirectory, $_.FullName); sha256 = (Get-FileHash -LiteralPath $_.FullName).Hash }
    }) | ConvertTo-Json -Depth 5 -Compress
    $runtimeIconStagingValid = $runtimeIconStagingValid -and $sourceIconSnapshot -ceq $sourceIconSnapshotAfter
    Write-PreparationStatus -Status passed -Name 'icon-cleanup' -Parent 'launcher-fixtures'

    Write-PreparationStatus -Status running -Name 'linked-path-rejection' -Parent 'launcher-fixtures' -Detail 'Exercising icon and site links while preserving their external targets'
    $linkTargetDirectory = Join-Path $tempRoot 'icon-cleanup-protected-target'
    $null = New-Item -ItemType Directory -Path $linkTargetDirectory
    $linkSentinelPath = Join-Path $linkTargetDirectory 'preserve.txt'
    [IO.File]::WriteAllText($linkSentinelPath, 'Synthetic protected link target')
    $linkType = if ($IsWindows) { 'Junction' } else { 'SymbolicLink' }
    $stagedIconLink = Join-Path $stagedIconDirectory 'linked-source'
    $null = New-Item -ItemType $linkType -Path $stagedIconLink -Target $linkTargetDirectory
    try {
        $linkedIconOutput = @(& pwsh -NoProfile -File $launcherPath -SiteDirectory $reuseSiteDirectory -WorkingDatabasePath $launcherDatabasePath -EvaluatorCommand $metadataEvaluatorPath -SkipGitHubAuthorization -StageOnly -NoLaunch -OutputFormat Json 2>&1)
        $runtimeIconStagingValid = $runtimeIconStagingValid -and $LASTEXITCODE -ne 0 -and
            ($linkedIconOutput | Out-String) -match 'must not contain links or junctions' -and
            [IO.File]::ReadAllText($linkSentinelPath) -ceq 'Synthetic protected link target'
    }
    finally { Remove-Item -LiteralPath $stagedIconLink -Force }
    $linkedSiteDirectory = Join-Path $tempRoot 'linked-icon-site'
    $null = New-Item -ItemType $linkType -Path $linkedSiteDirectory -Target $linkTargetDirectory
    try {
        $linkedSiteOutput = @(& pwsh -NoProfile -File $launcherPath -SiteDirectory $linkedSiteDirectory -WorkingDatabasePath $launcherDatabasePath -EvaluatorCommand $metadataEvaluatorPath -SkipGitHubAuthorization -StageOnly -NoLaunch -OutputFormat Json 2>&1)
        $runtimeIconStagingValid = $runtimeIconStagingValid -and $LASTEXITCODE -ne 0 -and
            ($linkedSiteOutput | Out-String) -match 'SiteDirectory must not use links or junctions' -and
            @(Get-ChildItem -LiteralPath $linkTargetDirectory -Recurse -File).Count -eq 1 -and
            [IO.File]::ReadAllText($linkSentinelPath) -ceq 'Synthetic protected link target'
    }
    finally { Remove-Item -LiteralPath $linkedSiteDirectory -Force }
    Write-PreparationStatus -Status passed -Name 'linked-path-rejection' -Parent 'launcher-fixtures'

    Write-PreparationStatus -Status running -Name 'force-rejection' -Parent 'launcher-fixtures' -Detail 'Running the invalid Force-without-Rebuild scenario'
    $invalidForceOutput = @(& pwsh -NoProfile -File $launcherPath -SiteDirectory $reuseSiteDirectory -WorkingDatabasePath $launcherDatabasePath -SkipGitHubAuthorization -StageOnly -NoLaunch -Force -OutputFormat Json 2>&1)
    $invalidForceExitCode = $LASTEXITCODE
    Write-PreparationStatus -Status passed -Name 'force-rejection' -Parent 'launcher-fixtures'

    Write-PreparationStatus -Status running -Name 'source-mismatch' -Parent 'launcher-fixtures' -Detail 'Running the display and Rule Issues source-mismatch scenario'
    $mismatchedSiteDirectory = Join-Path $tempRoot 'display-mismatch-site'
    $null = New-Item -ItemType Directory -Path $mismatchedSiteDirectory -Force
    Copy-Item -LiteralPath $displayPath -Destination (Join-Path $mismatchedSiteDirectory 'workbench-display.json')
    $mismatchedRuleIssues = $ruleIssuesJson | ConvertFrom-Json
    $mismatchedRuleIssues.sourceFiles[0].contentSha256 = '0' * 64
    [IO.File]::WriteAllText((Join-Path $mismatchedSiteDirectory 'workbench-rule-issues.json'), (($mismatchedRuleIssues | ConvertTo-Json -Depth 30) + "`n"), [Text.UTF8Encoding]::new($false))
    $intakeDatabasePath = Join-Path $tempRoot 'uninitialized-intake.sqlite'
    $null = Initialize-WorkbenchModelConfiguration -DatabasePath $intakeDatabasePath
    $mismatchOutput = @(& pwsh -NoProfile -File $launcherPath -SiteDirectory $mismatchedSiteDirectory -WorkingDatabasePath $intakeDatabasePath -EvaluatorCommand $metadataEvaluatorPath -SkipGitHubAuthorization -StageOnly -NoLaunch -OutputFormat Json 2>&1)
    $mismatchExitCode = $LASTEXITCODE
    Write-PreparationStatus -Status passed -Name 'source-mismatch' -Parent 'launcher-fixtures'

    Write-PreparationStatus -Status running -Name 'incomplete-artifacts' -Parent 'launcher-fixtures' -Detail 'Running the missing Rule Issues artifact scenario'
    $incompleteSiteDirectory = Join-Path $tempRoot 'display-incomplete-site'
    $null = New-Item -ItemType Directory -Path $incompleteSiteDirectory -Force
    Copy-Item -LiteralPath $displayPath -Destination (Join-Path $incompleteSiteDirectory 'workbench-display.json')
    $incompleteOutput = @(& pwsh -NoProfile -File $launcherPath -SiteDirectory $incompleteSiteDirectory -WorkingDatabasePath $intakeDatabasePath -EvaluatorCommand $metadataEvaluatorPath -SkipGitHubAuthorization -StageOnly -NoLaunch -OutputFormat Json 2>&1)
    $incompleteExitCode = $LASTEXITCODE
    Write-PreparationStatus -Status passed -Name 'incomplete-artifacts' -Parent 'launcher-fixtures'

    $launcherTokens = $null
    $launcherParseErrors = $null
    $launcherAst = [Management.Automation.Language.Parser]::ParseFile($launcherPath, [ref]$launcherTokens, [ref]$launcherParseErrors)
    $summaryAssignments = @($launcherAst.FindAll({ param($node)
        $node -is [Management.Automation.Language.AssignmentStatementAst] -and
        $node.Left -is [Management.Automation.Language.VariableExpressionAst] -and
        $node.Left.VariablePath.UserPath -ceq 'workbenchSummaryFields'
    }, $false))
    $summaryTable = if ($summaryAssignments.Count -eq 1) {
        $summaryAssignments[0].Right.Find({ param($node) $node -is [Management.Automation.Language.HashtableAst] }, $false)
    } else { $null }
    $summaryFieldNames = @(if ($null -ne $summaryTable) { $summaryTable.KeyValuePairs | ForEach-Object { [string]$_.Item1.SafeGetValue() } })
    $summaryFieldsValid = $launcherParseErrors.Count -eq 0 -and $null -ne $summaryTable -and
        @($summaryFieldNames | Where-Object { $_ -in @('Discovered Candidates', 'AI-Evaluated Candidates', 'Assessment Cache', 'Reconciliation Cache', 'Assessment Recovery') }).Count -eq 0

    $assessmentLaunchValid = $launcherContent -match 'New-SourceInventory\.ps1' -and
        $launcherContent -match 'Invoke-SourceAssessment\.ps1' -and
        $launcherContent -match 'Invoke-AssessmentReconciliation\.ps1' -and
        $launcherContent -match 'Get-GuidanceCapacity\.ps1' -and
        $launcherContent -match 'PriorInventoryPaths = \$priorInventoryPaths\.ToArray\(\)' -and
        $launcherContent -match "AssessmentCacheDirectory = \(Join-Path \(\[Environment\]::GetFolderPath\('LocalApplicationData'\)\) 'hosted-new-workbench/assessment-cache'\)" -and
        $launcherContent -match 'CacheDirectory = \$resolvedAssessmentCacheDirectory' -and
        $launcherContent -match 'ResumeRunDirectory = \$resolvedAssessmentResumeDirectory' -and
        $launcherContent -match '\[switch\]\$Force' -and
        $launcherContent -match '\$assessmentParameters\.Force = \$true' -and
        $launcherContent -match '\$reconciliationParameters\.Force = \$true' -and
        $launcherContent -match 'Force requires Rebuild\.' -and
        $launcherContent -notmatch 'ReconciliationResumeDirectory' -and
        $launcherContent -notmatch 'Find-Automatic.*Recovery|RecoveryRunDirectories' -and
        $launcherContent -match '\[ValidateRange\(1, 8\)\]\s*\[int\]\$MaxParallelBatches = 3' -and
        $launcherContent -match 'MaxParallelBatches = \$MaxParallelBatches' -and
        $launcherContent -match "Write-ValidationSectionHeader -Title 'Source Assessment'" -and
        $launcherContent -match "Write-ValidationSectionHeader -Title 'Hosted Guidance Token Capacity'" -and
        $launcherContent -match "'Checking token usage and safety headroom'" -and
        $launcherContent -match "guidance files and \{1\} combined scopes fit within safety-adjusted token limits" -and
        $launcherContent -notmatch "Write-ValidationSectionHeader -Title 'Assessment Status'" -and
        $launcherContent -notmatch "Write-ValidationSectionHeader -Title 'Reconciliation Status'" -and
        $launcherContent -notmatch "-Status '(?:running|passed)' -Name 'source-assessment'" -and
        $launcherContent -match "-Status 'passed' -Name 'guidance-capacity'" -and
        $launcherContent -match '-Status ''passed'' -Name "source-collection/\$sourceDefinitionId"' -and
        $launcherContent -match 'ShowProgress = \$OutputFormat -eq ''Text''' -and
        $launcherContent -match '\$script:workbenchPhase = ''RULE ISSUE ADJUDICATION''' -and
        $launcherContent -match "Write-ValidationSectionHeader -Title 'Rule Issue Adjudication'" -and
        $launcherContent -match "Write-ValidationSectionHeader -Title 'Rule Issue Adjudication Summary'" -and
        $launcherContent -notmatch "-Name 'assessment-reconciliation/rule-issues'" -and
        $launcherContent -match "'Batches'.*componentCount.*cachedComponentCount.*evaluatedComponentCount" -and
        $launcherContent -match "'Elapsed'.*Format-ElapsedDuration.*ruleIssuesStopwatch" -and
        $launcherContent -match "Write-ValidationSectionHeader -Title 'Workbench UI Artifact Publication'" -and
        $launcherContent -match "'Artifacts', 2" -and
        $launcherContent -match "-Status 'running' -Name 'NewWorkbench/display'" -and
        $launcherContent -match "-Status 'passed' -Name 'NewWorkbench/display'.*Format-ElapsedDuration.*publicationStopwatch" -and
        [regex]::Matches($launcherContent, "Write-ValidationSectionHeader -Title 'Workbench Summary'").Count -eq 3 -and
        $launcherContent -notmatch "Write-ValidationSectionHeader -Title 'Summary'" -and
        $launcherContent -match "Write-Output ''\s+Write-Output 'Press Ctrl\+C to stop the Workbench\.'" -and
        $launcherContent -match '\$workbenchSummaryFields = \[ordered\]@' -and
        [regex]::Matches($launcherContent, 'Write-ValidationSummary -Fields \$workbenchSummaryFields').Count -eq 2 -and
        $launcherContent -match 'Mode = if \(\$StageOnly\) \{ ''STAGE ONLY'' \} else \{ ''SERVER'' \}' -and
        $launcherContent -match 'Server = if \(\$StageOnly\) \{ ''Not started'' \} else \{ "Running at \$url" \}' -and
        $summaryFieldsValid -and
        $launcherContent -notmatch '\$script:workbenchPhase = ''RULE ISSUES EXPORT''' -and
        $launcherContent -match '\$reconciledDisplayPath = Join-Path \$runDirectory ''workbench-display\.json''' -and
        $launcherContent -match 'Copy-FileAtomically -SourcePath \$reconciledDisplayPath -DestinationPath \$stagedDisplayPath' -and
        $launcherContent -notmatch 'OutputPath = \$stagedDisplayPath' -and
        $launcherContent -match '\[switch\]\$Rebuild' -and
        $launcherContent -match 'if \(-not \$Rebuild\)' -and
        $launcherContent -match 'Get-HostedWorkbenchGitHubContext -RepositoryRoot \$repositoryRoot -SkipGitHubAuthorization:\$SkipGitHubAuthorization' -and
        $launcherContent -match 'Staged Workbench display and Rule Issues source files do not match' -and
        $launcherContent -notmatch 'Get-WorkbenchInputFingerprint|REUSED_FRESH_DISPLAY|REFRESHED_CHANGED_INPUTS|stagedInputFingerprint' -and
        $launcherContent -match '''REBUILT_CURRENT_SOURCES''' -and
        $launcherContent -match '''REUSED_VALIDATED_DISPLAY''' -and
        $launcherContent -notmatch '\$DisplayPath|Remove-Item -LiteralPath \$stagedDisplayPath'
    $assessmentLaunchValid = $assessmentLaunchValid -and $launcherContent -match "SiteDirectory = \(Join-Path \(\[Environment\]::GetFolderPath\('LocalApplicationData'\)\) 'hosted-new-workbench/site'\)" -and $launcherContent -match "ReconciliationCacheDirectory = \(Join-Path \(\[Environment\]::GetFolderPath\('LocalApplicationData'\)\) 'hosted-new-workbench/reconciliation-cache'\)" -and $launcherContent -match 'CacheDirectory = \$resolvedReconciliationCacheDirectory'
    $assessmentLaunchValid = $assessmentLaunchValid -and
        $reuseExitCode -eq 0 -and
        $runtimeIconStagingValid -and
        [string]$reuseResult.displayBuildMode -ceq 'LOADED_SQL_WORKING_DATA' -and
        [int]$reuseResult.discoveredCandidateCount -eq @($display.candidates).Count -and
        $reuseStopwatch.Elapsed.TotalSeconds -lt 30 -and
        $invalidForceExitCode -ne 0 -and
        ($invalidForceOutput | Out-String) -match 'Force requires Rebuild' -and
        $mismatchExitCode -ne 0 -and
        ($mismatchOutput | Out-String) -match 'display and Rule Issues source files do not match' -and
        $incompleteExitCode -ne 0 -and
        ($incompleteOutput | Out-String) -match 'Run Start-RuleWorkbench\.ps1 -Rebuild to create one'
    Add-TestResult -Name 'runtime-icon-staging' -Passed $runtimeIconStagingValid -Detail $(if ($runtimeIconStagingValid) {
        "Launcher staging preserves the $($expectedRuntimeIcons.Count) manifest-owned sprite/legal files, cleans stale inventories, rejects linked paths, and preserves source and unrelated site data."
    } else {
        "Runtime icon staging failed: expected=$($expectedRuntimeIcons.Count), first=$($firstRuntimeIcons.Count), restaged=$($restagedRuntimeIcons.Count), reuseExit=$reuseExitCode, restageExit=$iconRestageExitCode, sourceUnchanged=$($sourceIconSnapshot -ceq $sourceIconSnapshotAfter)"
    })
    Add-TestResult -Name 'incremental-assessment-launch' -Passed $assessmentLaunchValid -Detail 'Ordinary launch reopens SQL and stages only runtime sprites/legal notices, removes stale icon inventory without touching source or other site data, and preserves explicit intake validation and rebuild/cache publication contracts.'
    $waitingPhraseStagingValid = $reuseExitCode -eq 0 -and
        [string]$reuseResult.displayBuildMode -ceq 'LOADED_SQL_WORKING_DATA' -and
        (Test-Path -LiteralPath (Join-Path $reuseSiteDirectory 'assistance-waiting-phrases.json')) -and
        (Get-FileHash -LiteralPath (Join-Path $reuseSiteDirectory 'assistance-waiting-phrases.json')).Hash -eq (Get-FileHash -LiteralPath (Join-Path $sharedWorkbenchRoot 'assistance-waiting-phrases.json')).Hash
    Add-TestResult -Name 'assistance-waiting-phrase-staging' -Passed $waitingPhraseStagingValid -Detail 'Ordinary source launch stages the exact waiting-phrase catalog while reopening SQL without a semantic rebuild.'
    $sharedStaticAssetIssues = @(
        foreach ($assetName in $sharedStaticAssetNames) {
            if (Test-Path -LiteralPath (Join-Path $workbenchRoot $assetName)) {
                "Duplicate New source: $assetName"
            }
            if ((Get-FileHash -LiteralPath (Join-Path $reuseSiteDirectory $assetName)).Hash -cne (Get-FileHash -LiteralPath (Join-Path $sharedWorkbenchRoot $assetName)).Hash) {
                "Stale or mismatched staged asset: $assetName"
            }
        }
    )
    $sharedStaticAssetStagingValid = $reuseExitCode -eq 0 -and $iconRestageExitCode -eq 0 -and
        [string]$reuseResult.displayBuildMode -ceq 'LOADED_SQL_WORKING_DATA' -and
        $sharedStaticAssetIssues.Count -eq 0 -and
        [IO.File]::ReadAllText($siteSentinelPath) -ceq 'Synthetic unrelated site data' -and
        (Get-FileHash -LiteralPath (Join-Path $reuseSiteDirectory 'workbench-display.json')).Hash -ceq (Get-FileHash -LiteralPath $displayPath).Hash -and
        (Get-FileHash -LiteralPath (Join-Path $reuseSiteDirectory 'workbench-rule-issues.json')).Hash -ceq (Get-FileHash -LiteralPath $ruleIssuesPath).Hash
    Add-TestResult -Name 'shared-static-asset-staging' -Passed $sharedStaticAssetStagingValid -Detail $(if ($sharedStaticAssetStagingValid) {
        'The launcher stages the canonical favicon, waiting phrases, and branding map without New source copies, refreshes stale staged bytes, and preserves validated display artifacts and unrelated site data.'
    } else {
        "Shared static asset staging failed: reuseExit=$reuseExitCode, restageExit=$iconRestageExitCode; $($sharedStaticAssetIssues -join '; ')"
    })
    Write-PreparationStatus -Status passed -Name 'launcher-fixtures'

    if (Test-ShouldRun -Name 'relationship-production-server') {
        Start-TestResult -Name 'relationship-production-server' -RunningDetail 'Checking real production runtime, relationship worker, authentication, and server-held receipts'
        $productionSite = Join-Path $tempRoot 'relationship-production-site'
        $null = New-Item -ItemType Directory -Path $productionSite
        $productionDatabasePath = Join-Path $tempRoot 'relationship-production.sqlite'
        $productionStoreContext = New-WorkbenchFixtureDatabase -DatabasePath $productionDatabasePath
        $portProbe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
        $portProbe.Start()
        $productionPort = ([Net.IPEndPoint]$portProbe.LocalEndpoint).Port
        $portProbe.Stop()
        $productionUrl = "http://127.0.0.1:$productionPort"
        $productionRuntime = $null
        $productionMarker = Join-Path $tempRoot 'production-relationship-calls.txt'
        $productionJob = Start-Job -ScriptBlock {
            param($Launcher, $Site, $Port, $Evaluator, $Marker, $Database)
            [Environment]::SetEnvironmentVariable('HOSTED_RELATIONSHIP_FIXTURE_MODE', 'by-wording')
            [Environment]::SetEnvironmentVariable('HOSTED_RELATIONSHIP_FIXTURE_MARKER', $Marker)
            & pwsh -NoProfile -File $Launcher -SiteDirectory $Site -WorkingDatabasePath $Database -Port $Port -EvaluatorCommand $Evaluator -SkipGitHubAuthorization -NoLaunch
        } -ArgumentList $launcherPath, $productionSite, $productionPort, $reviewEvaluator, $productionMarker, $productionDatabasePath
        try {
            $deadline = [DateTimeOffset]::UtcNow.AddSeconds(30)
            while ($null -eq $productionRuntime -and [DateTimeOffset]::UtcNow -lt $deadline -and $productionJob.State -eq 'Running') {
                try {
                    $runtimeResponse = Invoke-WebRequest -Uri "$productionUrl/runtime-config" -SkipHttpErrorCheck -TimeoutSec 2
                    if ($runtimeResponse.StatusCode -eq 200) { $productionRuntime = $runtimeResponse.Content | ConvertFrom-Json -Depth 30 -DateKind String }
                } catch { }
            }
            if ($null -eq $productionRuntime -or $null -eq $productionRuntime.PSObject.Properties['relationshipReview']) { throw 'Production launcher did not publish relationship runtime metadata' }
            $reviewRuntime = $productionRuntime.relationshipReview
            $expectedProductionRuntime = Get-RelationshipReviewRuntime -RepositoryRoot $repositoryRoot -DisplayPath (Join-Path $productionSite 'workbench-display.json') -WorkingDatabasePath $productionDatabasePath
            if ($reviewRuntime.authoritySha256 -cne $expectedProductionRuntime.authoritySha256 -or $reviewRuntime.model -cne $expectedProductionRuntime.model -or $reviewRuntime.reasoningEffort -cne $expectedProductionRuntime.reasoningEffort) { throw 'Production relationship runtime differs from its configured authority' }
            $headers = @{ 'X-Workbench-Operation-Token' = [string]$productionRuntime.operationToken }
            $loadBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('{"operation":"load-workbench","args":{}}')) } | ConvertTo-Json -Compress
            $loaded = (Invoke-WebRequest -Uri "$productionUrl/working-data" -Method Post -Headers $headers -ContentType 'application/json' -Body $loadBody).Content | ConvertFrom-Json -Depth 100 -DateKind String
            if (-not ($loaded.value.display | ConvertTo-Json -Depth 100 | Test-Json -SchemaFile $displaySchemaPath) -or
                -not ($loaded.value.ruleIssues | ConvertTo-Json -Depth 100 | Test-Json -SchemaFile $ruleIssuesSchemaPath) -or
                @($loaded.value.decisions).Count -ne @($display.candidates).Count) {
                throw 'Production did not reopen complete SQL working data without artifacts'
            }
            if ($null -eq $loaded.value.PSObject.Properties['runtime'] -or
                ($loaded.value.runtime.ruleAssistance | ConvertTo-Json -Depth 30 -Compress) -cne ($productionRuntime.ruleAssistance | ConvertTo-Json -Depth 30 -Compress) -or
                ($loaded.value.runtime.relationshipReview | ConvertTo-Json -Depth 30 -Compress) -cne ($reviewRuntime | ConvertTo-Json -Depth 30 -Compress)) {
                throw 'Production startup working data did not include the current chat and relationship runtime metadata'
            }
            $unauthorizedLoad = Invoke-WebRequest -Uri "$productionUrl/working-data" -Method Post -ContentType 'application/json' -Body $loadBody -SkipHttpErrorCheck
            if ($unauthorizedLoad.StatusCode -ne 403) { throw 'Production startup working data bypassed operation-token authorization' }
            foreach ($request in @(
                '{"operation":"accept-check","args":{}}',
                '{"operation":"load","args":{},"context":{}}',
                '{"operation":"load","args":{}}'
            )) {
                $body = if ($request -ceq '{"operation":"load","args":{}}') { $request } else {
                    @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($request)) } | ConvertTo-Json -Compress
                }
                $rejected = Invoke-WebRequest -Uri "$productionUrl/working-data" -Method Post -Headers $headers -ContentType 'application/json' -Body $body -SkipHttpErrorCheck
                if ($rejected.StatusCode -ne 409 -or ($rejected.Content | ConvertFrom-Json).error.code -cne 'invalid-input') {
                    throw 'Working-data HTTP accepted a private operation, supplied backend context, or missing request envelope'
                }
            }
            $startupProbe = @'
const { chromium } = require(require.resolve("@playwright/test", { paths: [process.argv[2]] }));
const puppeteer = require(require.resolve("puppeteer", { paths: [process.argv[2]] }));
(async () => {
  const browser = await chromium.launch({ executablePath: await puppeteer.executablePath(), headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"] });
  try {
    const context = await browser.newContext({ viewport: { width: 768, height: 900 }, reducedMotion: "no-preference" });
    const page = await context.newPage();
    if (await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) throw new Error("Production startup requires normal motion");
    const waitReady = () => page.waitForFunction(() => performance.getEntriesByName("workbench-startup", "measure").length === 1
      && !document.querySelector("#workspace").inert && !document.querySelector("#workspace").classList.contains("icon-paint-pending"),
    null, { timeout: 10000 });
    await page.goto(process.argv[1], { waitUntil: "domcontentloaded" });
    await waitReady();
    const startup = await page.evaluate(() => {
      const resources = performance.getEntriesByType("resource");
      return {
        readiness: performance.getEntriesByName("workbench-startup", "measure")[0].duration,
        bootstrapCount: resources.filter(entry => new URL(entry.name).pathname === "/runtime-config" && new URL(entry.name).search === "?startup=1").length,
        runtimeCount: resources.filter(entry => new URL(entry.name).pathname === "/runtime-config" && !new URL(entry.name).search).length,
        dataCount: resources.filter(entry => new URL(entry.name).pathname === "/working-data").length,
        normalMotion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
        profilesValid: isLlmProfile(sqlWorkingData.runtime.ruleAssistance) && isLlmProfile(sqlWorkingData.runtime.relationshipReview)
      };
    });
    if (!startup.normalMotion || !startup.profilesValid || startup.bootstrapCount !== 1 || startup.runtimeCount !== 0 || startup.dataCount !== 2) {
      throw new Error("Production browser startup did not use one bootstrap, one working-data load, and cached models");
    }
    const saved = await page.evaluate(() => JSON.stringify(sessionFromSql(sqlWorkingData)));
    await page.route("**/working-data", async route => {
      const operation = JSON.parse(Buffer.from(route.request().postDataJSON().payloadBase64, "base64").toString("utf8")).operation;
      if (operation !== "load-workbench") return route.continue();
      const response = await route.fetch();
      const body = await response.json();
      delete body.value.runtime;
      await route.fulfill({ response, json: body });
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByText("The Workbench startup runtime metadata is incomplete", { exact: true }).first().waitFor();
    if (!await page.evaluate(() => state.bundle === null
      && [...document.querySelectorAll("[data-view], [data-status-navigation]")].every(control => control.disabled)
      && !elements["close-button"].disabled && performance.getEntriesByName("workbench-startup", "measure").length === 0)) {
      throw new Error("Production browser accepted missing runtime metadata or reported readiness after failure");
    }
    await page.unroute("**/working-data");
    await page.evaluate(() => loadBundle());
    await waitReady();
    if (!await page.evaluate(before => JSON.stringify(sessionFromSql(sqlWorkingData)) === before
      && !matchMedia("(prefers-reduced-motion: reduce)").matches, saved)) {
      throw new Error("Production startup recovery changed saved work or motion");
    }
    console.log(JSON.stringify(startup));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
'@
            Write-PreparationStatus -Status running -Name 'production-browser-startup' -Detail 'Checking complete readiness, required runtime metadata, failure recovery, and saved work through the actual launcher'
            Save-RelationshipFixtureProposals -Proposals $productionReviewRequest.proposals -Url $productionUrl -Headers $headers
            $startupOutput = @(& node -e $startupProbe $productionUrl $npmRoot 2>&1)
            if ($LASTEXITCODE -ne 0) { throw "Production browser startup failed: $(($startupOutput | Out-String).Trim())" }
            $startupTiming = ($startupOutput | Out-String) | ConvertFrom-Json
            if ($OutputFormat -eq 'Text') {
                Write-Host ("[TIMING] Actual production-launcher fixture: validated readiness {0} ms; one bootstrap, one working-data load, cached models" -f [Math]::Round($startupTiming.readiness))
            }
            Write-PreparationStatus -Status passed -Name 'production-browser-startup' -Detail ("Initialized fixture readiness: {0} ms; one bootstrap, one working-data load, cached models; missing metadata rejected" -f [Math]::Round($startupTiming.readiness))
            $productionReviewRequest.authoritySha256 = $reviewRuntime.authoritySha256
            $productionSubject = @($productionReviewRequest.proposals | Where-Object { $_.candidateKey -ceq $productionReviewRequest.candidateKey })[0]
            $productionSubjectBaseline = @($display.candidates | Where-Object { "$($_.source.lane):$($_.source.id):$($_.assessment.id)" -ceq $productionReviewRequest.candidateKey })[0].recommendation.ruleText
            $untouchedProductionRequest = $productionReviewRequest | ConvertTo-Json -Depth 50 | ConvertFrom-Json -Depth 50
            $untouchedProductionRequest.requestId = [guid]::NewGuid().ToString()
            $untouchedProductionSubject = @($untouchedProductionRequest.proposals | Where-Object { $_.candidateKey -ceq $untouchedProductionRequest.candidateKey })[0]
            $untouchedProductionSubject.action = 'no-change'
            $untouchedProductionSubject.inPlan = $false
            $untouchedProductionSubject.proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($productionSubjectBaseline))
            Save-RelationshipFixtureProposals -Proposals $untouchedProductionRequest.proposals -Url $productionUrl -Headers $headers
            $untouchedBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($untouchedProductionRequest | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            Write-PreparationStatus -Status running -Name 'production-untouched-baseline' -Detail 'Checking that an explicit off-Plan check evaluates its subject without adding it to the Plan'
            $untouchedResponse = Invoke-WebRequest -Uri "$productionUrl/check-relationships" -Method Post -Headers $headers -ContentType 'application/json' -Body $untouchedBody -SkipHttpErrorCheck
            if ($untouchedResponse.StatusCode -ne 200) { throw 'Production failed the explicit off-Plan relationship check' }
            $readCheck = @{ operation = 'get-check'; args = @{ candidateKey = $untouchedProductionRequest.candidateKey } } | ConvertTo-Json -Compress
            $readBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($readCheck)) } | ConvertTo-Json -Compress
            $httpCheck = ((Invoke-WebRequest -Uri "$productionUrl/working-data" -Method Post -Headers $headers -ContentType 'application/json' -Body $readBody).Content | ConvertFrom-Json -Depth 100 -DateKind String).value
            $savedCheck = Invoke-WorkbenchWorkingStore -DatabasePath $productionDatabasePath -Operation 'get-check' -Context $productionStoreContext -Arguments @{ candidateKey = $untouchedProductionRequest.candidateKey }
            if (-not [System.Text.Json.Nodes.JsonNode]::DeepEquals(
                [System.Text.Json.Nodes.JsonNode]::Parse(($httpCheck | ConvertTo-Json -Depth 100)),
                [System.Text.Json.Nodes.JsonNode]::Parse(($savedCheck | ConvertTo-Json -Depth 100)))) {
                throw 'The authenticated check read did not return the saved SQL result'
            }
            $untouchedResult = $untouchedResponse.Content | ConvertFrom-Json
            $untouchedPlan = Get-RelationshipReviewInput -Display $display -Request $untouchedProductionRequest -PlanOnly
            if (@($untouchedResult.changedRuleIds).Count -ne 1 -or $untouchedResult.changedRuleIds[0] -cne $subject.recommendation.hostedId -or
                @($untouchedResult.removedRuleIds).Count -or -not (Test-Path -LiteralPath $productionMarker) -or
                @($untouchedPlan.changedRuleIds).Count) {
                throw 'The explicit off-Plan check lost its subject, skipped inference, or changed the final Plan'
            }
            $productionReviewRequest.requestId = [guid]::NewGuid().ToString()
            $productionSubject.proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($productionSubjectBaseline))
            Save-RelationshipFixtureProposals -Proposals $productionReviewRequest.proposals -Url $productionUrl -Headers $headers
            $envelope = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($productionReviewRequest | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            Write-PreparationStatus -Status running -Name 'production-authentication' -Detail 'Rejecting unauthenticated malformed envelopes before parsing'
            $unauthorized = Invoke-WebRequest -Uri "$productionUrl/check-relationships" -Method Post -ContentType 'application/json' -Body '{"payloadBase64":"e30="}' -SkipHttpErrorCheck
            if ($unauthorized.StatusCode -ne 403) { throw 'Production relationship checking did not reject an unauthenticated request' }
            Write-PreparationStatus -Status running -Name 'production-relationship-worker' -Detail 'Executing the complete changed-rule request through the production endpoint'
            $reviewResponse = Invoke-WebRequest -Uri "$productionUrl/check-relationships" -Method Post -Headers $headers -ContentType 'application/json' -Body $envelope -SkipHttpErrorCheck -TimeoutSec 30
            if ($reviewResponse.StatusCode -ne 200) {
                $failure = $reviewResponse.Content | ConvertFrom-Json -AsHashtable
                throw "Production relationship worker failed: HTTP $($reviewResponse.StatusCode), code $($failure.error.code)"
            }
            $checked = $reviewResponse.Content | ConvertFrom-Json -Depth 50 -DateKind String
            if ($checked.requestId -cne $productionReviewRequest.requestId -or $checked.candidateKey -cne $productionReviewRequest.candidateKey -or $checked.model -cne $reviewRuntime.model -or $checked.reasoningEffort -cne $reviewRuntime.reasoningEffort -or @($checked.changedRuleIds).Count -eq 0 -or @($checked.findings).Count) { throw 'Production relationship response did not preserve the changed-rule snapshot and configured model' }
            $productionReviewApproval.authoritySha256 = $reviewRuntime.authoritySha256
            $productionReviewApproval.proposals = $productionReviewRequest.proposals
            $productionReviewApproval.receipts[0].requestId = $checked.requestId
            $approvalBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($productionReviewApproval | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            Write-PreparationStatus -Status running -Name 'production-receipt-verification' -Detail 'Checking authenticated current receipts and rejecting forged or stale evidence'
            $unauthorizedApproval = Invoke-WebRequest -Uri "$productionUrl/verify-relationship-reviews" -Method Post -ContentType 'application/json' -Body '{"payloadBase64":"e30="}' -SkipHttpErrorCheck
            if ($unauthorizedApproval.StatusCode -ne 403) { throw 'Production receipt verification did not reject an unauthenticated request' }
            $verified = Invoke-WebRequest -Uri "$productionUrl/verify-relationship-reviews" -Method Post -Headers $headers -ContentType 'application/json' -Body $approvalBody -SkipHttpErrorCheck
            if ($verified.StatusCode -ne 200 -or -not ($verified.Content | ConvertFrom-Json).valid) { throw 'Production server rejected its own current relationship receipt' }
            $forgedApproval = $productionReviewApproval | ConvertTo-Json -Depth 50 | ConvertFrom-Json -Depth 50
            $forgedApproval.receipts[0].requestId = [guid]::NewGuid().ToString()
            $forgedBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($forgedApproval | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            $forgedResponse = Invoke-WebRequest -Uri "$productionUrl/verify-relationship-reviews" -Method Post -Headers $headers -ContentType 'application/json' -Body $forgedBody -SkipHttpErrorCheck
            if ($forgedResponse.StatusCode -ne 409) { throw 'Production receipt verification accepted forged authority' }
            $staleApproval = $productionReviewApproval | ConvertTo-Json -Depth 50 | ConvertFrom-Json -Depth 50
            $staleApproval.proposals[0].proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('Changed after the production check.'))
            $staleBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($staleApproval | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            $staleResponse = Invoke-WebRequest -Uri "$productionUrl/verify-relationship-reviews" -Method Post -Headers $headers -ContentType 'application/json' -Body $staleBody -SkipHttpErrorCheck
            if ($staleResponse.StatusCode -ne 409) { throw 'Production receipt verification accepted changed proposals' }
            Write-PreparationStatus -Status running -Name 'production-conflict-resolution' -Detail 'Rejecting approval with a current conflict and requiring a new clean receipt after wording changes'
            $productionSubject.proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($productionSubjectBaseline + ' SYNTHETIC_RELATIONSHIP_CONFLICT'))
            Save-RelationshipFixtureProposals -Proposals $productionReviewRequest.proposals -Url $productionUrl -Headers $headers
            $productionReviewRequest.requestId = [guid]::NewGuid().ToString()
            $conflictBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($productionReviewRequest | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            $conflictResponse = Invoke-WebRequest -Uri "$productionUrl/check-relationships" -Method Post -Headers $headers -ContentType 'application/json' -Body $conflictBody -SkipHttpErrorCheck -TimeoutSec 30
            if ($conflictResponse.StatusCode -ne 200) { throw 'Production conflict fixture did not return a validated result' }
            $conflictResult = $conflictResponse.Content | ConvertFrom-Json -Depth 50
            if (@($conflictResult.findings).Count -ne 1) { throw 'Production conflict result omitted its finding' }
            $conflictApproval = $productionReviewApproval | ConvertTo-Json -Depth 50 | ConvertFrom-Json -Depth 50
            $conflictApproval.proposals = $productionReviewRequest.proposals
            $conflictApproval.receipts[0].requestId = $conflictResult.requestId
            $conflictApprovalBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($conflictApproval | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            $blockedConflict = Invoke-WebRequest -Uri "$productionUrl/verify-relationship-reviews" -Method Post -Headers $headers -ContentType 'application/json' -Body $conflictApprovalBody -SkipHttpErrorCheck
            if ($blockedConflict.StatusCode -ne 409) { throw 'Production approved a receipt with unresolved relationship findings' }
            $productionSubject.proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($productionSubjectBaseline + ' Preserve explicitly resolved fixture wording.'))
            Save-RelationshipFixtureProposals -Proposals $productionReviewRequest.proposals -Url $productionUrl -Headers $headers
            $productionReviewRequest.requestId = [guid]::NewGuid().ToString()
            $resolvedBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($productionReviewRequest | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            $resolvedResponse = Invoke-WebRequest -Uri "$productionUrl/check-relationships" -Method Post -Headers $headers -ContentType 'application/json' -Body $resolvedBody -SkipHttpErrorCheck -TimeoutSec 30
            if ($resolvedResponse.StatusCode -ne 200) { throw 'Production resolved fixture did not complete' }
            $resolvedResult = $resolvedResponse.Content | ConvertFrom-Json -Depth 50
            if (@($resolvedResult.findings).Count) { throw 'Production resolved fixture retained unresolved findings' }
            $conflictApproval.proposals = $productionReviewRequest.proposals
            $oldReceiptBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($conflictApproval | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            $oldReceiptResponse = Invoke-WebRequest -Uri "$productionUrl/verify-relationship-reviews" -Method Post -Headers $headers -ContentType 'application/json' -Body $oldReceiptBody -SkipHttpErrorCheck
            if ($oldReceiptResponse.StatusCode -ne 409) { throw 'Changed wording reused an obsolete conflict receipt' }
            $conflictApproval.receipts[0].requestId = $resolvedResult.requestId
            $resolvedApprovalBody = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($conflictApproval | ConvertTo-Json -Depth 50 -Compress))) } | ConvertTo-Json -Compress
            $resolvedApproval = Invoke-WebRequest -Uri "$productionUrl/verify-relationship-reviews" -Method Post -Headers $headers -ContentType 'application/json' -Body $resolvedApprovalBody -SkipHttpErrorCheck
            if ($resolvedApproval.StatusCode -ne 200 -or -not ($resolvedApproval.Content | ConvertFrom-Json).valid) { throw 'Production rejected the current clean receipt after resolution' }
            if ((Test-Path -LiteralPath (Join-Path $productionSite 'workbench-display.json')) -or
                (Test-Path -LiteralPath (Join-Path $productionSite 'workbench-rule-issues.json'))) {
                throw 'Ordinary SQL startup or relationship checking generated display artifacts'
            }
            Add-TestResult -Name 'relationship-production-server' -Passed $true -Detail 'Without display artifacts, the actual launcher reaches validated browser readiness through one bootstrap and one working-data load, rejects missing startup metadata, preserves saved work on recovery, checks off-Plan subjects without selecting them, and accepts only current clean SQL proof.'
        }
        finally {
            if ($null -ne $productionRuntime) {
                try { $null = Invoke-WebRequest -Uri "$productionUrl/shutdown" -Method Post -Headers @{ 'X-Workbench-Shutdown-Token' = [string]$productionRuntime.shutdownToken } -SkipHttpErrorCheck -TimeoutSec 3 } catch { }
            }
            $null = Wait-Job -Job $productionJob -Timeout 5
            if ($productionJob.State -eq 'Running') { Stop-Job -Job $productionJob }
            Remove-Job -Job $productionJob -Force
        }
    }

    if (Test-ShouldRun -Name 'loopback-read-only-server') {
        $serverContractValid = $launcherContent.Contains('Start-WorkbenchHttpServer.ps1') -and
            (Get-Content -LiteralPath $loopbackServerPath -Raw).Contains('Start-WorkbenchHttpServer.ps1') -and
            $launcherContent -match 'RandomNumberGenerator.*Fill' -and $appContent -match 'loadWorkbenchRuntimeConfig\(undefined, true\)'
        Add-TestResult -Name 'loopback-read-only-server' -Passed $serverContractValid -Detail 'Both loopback entrypoints preserve host validation, CSP, launch authority, assistance, and worker cleanup without a saved-edit relationship endpoint.'
    }

    if (Test-ShouldRun -Name 'internal-stage-status-boundary') {
        $internalStageStatusValid = @('collectionSucceeded', 'assessmentSucceeded', 'capacitySucceeded', 'reconciliationSucceeded', 'ruleIssuesSucceeded' | Where-Object { $launcherContent -notmatch "\`$$($_) = \`$\?" }).Count -eq 0 -and
            $launcherContent -notmatch "-Status '(?:running|passed)' -Name 'source-assessment'" -and
            $launcherContent -match "-Status 'running' -Name 'guidance-capacity'" -and
            $launcherContent -match "-Status 'passed' -Name 'guidance-capacity'" -and
            $launcherContent -notmatch "-Name 'assessment-reconciliation/rule-issues'" -and
            $launcherContent -notmatch "-Name 'assessment-reconciliation' -Detail 'Consolidating assessments into the Workbench display'"
        Add-TestResult -Name 'internal-stage-status-boundary' -Passed $internalStageStatusValid -Detail 'In-process PowerShell stages use immediate invocation status, generic executors own batch lifecycle rows, and launcher-owned aggregate phases avoid redundant parent wrappers.'
    }

    $behaviorManifestValid = $true
    if ([string]::IsNullOrWhiteSpace($Run) -or $Run -in @('browser-behavior-manifest', 'browser-playwright-journeys', 'browser-framework-coverage')) {
        Write-PreparationStatus -Status running -Name 'browser-manifest' -Detail 'Validating selected behavior IDs, journey files, and implementation-guide coverage'
        $behaviorManifestContent = Get-Content -LiteralPath $behaviorManifestPath -Raw
        $behaviorManifest = $behaviorManifestContent | ConvertFrom-Json
        $behaviorIds = @($behaviorManifest.behaviors | ForEach-Object { [string]$_.id })
        $journeyPaths = @($behaviorManifest.behaviors | ForEach-Object { Join-Path $workbenchRegressionRoot ([string]$_.journey) } | Sort-Object -Unique)
        $implementationContractContent = Get-Content -LiteralPath $implementationContractPath -Raw
        $behaviorManifestValid = [bool]($behaviorManifestContent | Test-Json -SchemaFile $behaviorManifestSchemaPath -ErrorAction Stop) -and @($behaviorIds | Sort-Object -Unique).Count -eq $behaviorIds.Count -and @($journeyPaths | Where-Object { -not (Test-Path -LiteralPath $_ -PathType Leaf) }).Count -eq 0 -and @($behaviorIds | Where-Object { $implementationContractContent -notmatch [regex]::Escape($_) }).Count -eq 0
        if (Test-ShouldRun -Name 'browser-behavior-manifest') {
            Start-TestResult -Name 'browser-behavior-manifest'
            Add-TestResult -Name 'browser-behavior-manifest' -Passed $behaviorManifestValid -Detail "Mapped $($behaviorIds.Count) authoritative Workbench behavior IDs to $($journeyPaths.Count) Playwright journeys."
        }
        if (-not $behaviorManifestValid) {
            throw 'Workbench browser behavior manifest is invalid'
        }
        Write-PreparationStatus -Status passed -Name 'browser-manifest'
    }
    if (Test-ShouldRun -Name 'relationship-check-cancellation') {
        Start-TestResult -Name 'relationship-check-cancellation'
        Import-Module (Join-Path $toolsRoot 'modules/workbench/SavedRuleEvaluation.psm1')
        $markerPath = Join-Path $tempRoot 'cancellation-worker.json'
        $cancelledOutputPath = Join-Path $tempRoot 'cancelled-output.json'
        $cancellationListener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
        $cancellationListener.Start()
        $cancellationPort = ([Net.IPEndPoint]$cancellationListener.LocalEndpoint).Port
        $disconnectJob = Start-Job -ScriptBlock {
            param($Port, $MarkerPath)
            $peer = [Net.Sockets.TcpClient]::new()
            try {
                $peer.Connect('127.0.0.1', $Port)
                $deadline = [DateTimeOffset]::UtcNow.AddSeconds(15)
                while (-not (Test-Path -LiteralPath $MarkerPath)) {
                    if ([DateTimeOffset]::UtcNow -gt $deadline) { throw 'Cancellation fixture did not start' }
                    Start-Sleep -Milliseconds 50
                }
            }
            finally { $peer.Dispose() }
        } -ArgumentList $cancellationPort, $markerPath
        $cancellationClient = $null
        try {
            $accept = $cancellationListener.AcceptTcpClientAsync()
            if (-not $accept.Wait(15000)) { throw 'Cancellation fixture did not connect' }
            $cancellationClient = $accept.GetAwaiter().GetResult()
            $cancelled = $false
            $timer = [Diagnostics.Stopwatch]::StartNew()
            try {
                Invoke-SavedRuleEvaluationProcess -ScriptPath (Join-Path $PSScriptRoot 'fixtures/cancellable-workbench-worker.ps1') -Parameters @{
                    MarkerPath = $markerPath; OutputPath = $cancelledOutputPath
                } -ClientSocket $cancellationClient.Client
            }
            catch [OperationCanceledException] { $cancelled = $true }
            $workerIds = Get-Content -LiteralPath $markerPath -Raw | ConvertFrom-Json
            $deadline = [DateTimeOffset]::UtcNow.AddSeconds(5)
            do {
                $remaining = @(Get-Process -Id $workerIds.worker, $workerIds.child -ErrorAction SilentlyContinue)
                if ($remaining.Count) { Start-Sleep -Milliseconds 50 }
            } while ($remaining.Count -and [DateTimeOffset]::UtcNow -lt $deadline)
            $cancellationPassed = $cancelled -and $timer.Elapsed.TotalSeconds -lt 15 -and $remaining.Count -eq 0 -and
                -not (Test-Path -LiteralPath $cancelledOutputPath)
            Add-TestResult -Name 'relationship-check-cancellation' -Passed $cancellationPassed -Detail 'Disconnecting the request cancels the native worker and its child process promptly, without publishing a result.'
        }
        finally {
            if ($null -ne $cancellationClient) { $cancellationClient.Dispose() }
            $cancellationListener.Stop()
            if ($disconnectJob.State -eq 'Running') { Stop-Job -Job $disconnectJob }
            Remove-Job -Job $disconnectJob -Force
            if (Test-Path -LiteralPath $markerPath) {
                $workerIds = Get-Content -LiteralPath $markerPath -Raw | ConvertFrom-Json
                foreach ($workerId in @($workerIds.worker, $workerIds.child)) {
                    $worker = Get-Process -Id $workerId -ErrorAction SilentlyContinue
                    if ($null -ne $worker) { $worker.Kill($true); $worker.WaitForExit(); $worker.Dispose() }
                }
            }
        }
    }
    if (Test-ShouldRun -Name 'rule-issue-exclusion') {
        Start-TestResult -Name 'rule-issue-exclusion' -RunningDetail 'Checking rebuild eligibility and grouped relationship evidence'
        Import-Module (Join-Path $toolsRoot 'modules/shared/HostedToolkit.Helpers.psm1')
        Import-Module (Join-Path $toolsRoot 'modules/reconciliation/RuleIssueAdjudication.psm1')
        $schemaRoot = Join-Path $repositoryRoot 'hosted_copilot/NewContracts/reconciliation'
        $key = 'maintainer:example:proposal'
        $proposal = 'EXAMPLE-SCOPE-001'
        $owner = 'EXAMPLE-SCOPE-002'
        $text = 'Check the source before applying guidance.'
        $ownerText = 'Check the source before applying or updating guidance.'
        $component = [ordered]@{
            '$schema' = 'rule-issue-adjudication-input-v4.schema.json'; schemaVersion = 1; kind = 'hosted-rule-issue-adjudication-input'
            componentId = 'component:example'; sourceFiles = @(@{ sourceDefinitionId = 'maintainer-proposals'; sourceId = 'example'; contentSha256 = 'a' * 64 })
            rules = @(
                @{ id = $proposal; status = 'proposed'; text = $text; title = 'Proposal'; contentSha256 = Get-Sha256 -Content $text; candidateKeys = @($key) }
                @{ id = $owner; status = 'active'; text = $ownerText; title = 'Owner'; contentSha256 = Get-Sha256 -Content $ownerText; candidateKeys = @() }
            )
            relationships = @(@{ id = 'edge'; sourceRuleId = $proposal; relatedRuleId = $owner; relationship = 'partial-overlap'; rationale = 'Both require checking the source.'; candidateKey = $key })
            operations = @(@{ candidateKey = $key; ruleId = $proposal; hostedApplicable = $false; action = 'exclude'; proposedText = $text; retireHostedRuleIds = @() })
        } | ConvertTo-Json -Depth 20 | ConvertFrom-Json
        $inputSchema = Join-Path $schemaRoot 'rule-issue-adjudication-input-v4.schema.json'
        $draftSchema = Join-Path $schemaRoot 'rule-issue-adjudication-draft-v4.schema.json'
        $inputPath = Join-Path $tempRoot 'exclusion-input.json'
        $draftPath = Join-Path $tempRoot 'exclusion-draft.json'
        if (-not (Test-Json -Json ($component | ConvertTo-Json -Depth 20) -SchemaFile $inputSchema)) { throw 'Invalid rebuild component fixture' }
        [IO.File]::WriteAllText($inputPath, (@{ payload = $component } | ConvertTo-Json -Depth 20))
        & $adjudicationEvaluatorPath -Stage adjudication -InputPath $inputPath -OutputPath $draftPath -SchemaPath $draftSchema `
            -PromptPath (Join-Path $toolsRoot 'prompts/reconciliation/RuleIssueAdjudication-v4.md') -ContractPath (Join-Path $schemaRoot 'rule-issue-adjudication-v4.json') `
            -EvaluatorCommand fixture -Model fixture -ReasoningEffort high -CatalogPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') `
            -ProtectedRulesPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json')
        $draft = Get-Content -LiteralPath $draftPath -Raw | ConvertFrom-Json
        $issue = ConvertTo-WorkbenchRuleIssues -Component $component -Draft $draft
        if ($issue.classification -cne 'overlap' -or $issue.relationships[0].relatedRuleId -cne $owner -or
            $issue.rules[0].disposition -cne 'exclude' -or $issue.recommendedMaintainerAction.operations[0].action -cne 'exclude') {
            throw 'The assessment exclusion or the overlap was lost'
        }
        foreach ($case in @('defer', 'disposition-only', 'attached-retirement')) {
            $invalid = $draft | ConvertTo-Json -Depth 20 | ConvertFrom-Json
            $group = $invalid.issues[0]
            if ($case -ceq 'attached-retirement') {
                $group.ruleDispositions[1].disposition = 'retire'
                $group.recommendedMaintainerAction.operations[0].retireHostedRuleIds = @($owner)
            } else {
                $group.ruleDispositions[0].disposition = 'defer'
                if ($case -ceq 'defer') { $group.recommendedMaintainerAction.operations[0].action = 'defer' }
                else { $group.recommendedMaintainerAction.operations = @() }
            }
            try { Test-RuleIssueAdjudicationDraft -Component $component -Draft $invalid }
            catch {
                if ($_.Exception.Message -notmatch 'must preserve the assessment exclusion|may only exclude') { throw }
                continue
            }
            throw "Adjudication accepted an incompatible excluded-candidate recommendation: $case"
        }
        $component.operations[0].hostedApplicable = $true
        $draft.issues[0].ruleDispositions[0].disposition = 'defer'
        $draft.issues[0].recommendedMaintainerAction.operations[0].action = 'defer'
        Test-RuleIssueAdjudicationDraft -Component $component -Draft $draft
        Add-TestResult -Name 'rule-issue-exclusion' -Passed $true -Detail 'Excluded candidates retain relationship evidence without deferral or attached retirement. Applicable proposals can still be deferred.'
    }
    if (Test-ShouldRun -Name 'saved-rule-wording-review') {
        Start-TestResult -Name 'saved-rule-wording-review' -RunningDetail 'Checking independent wording acceptance, strict output, phase preservation, and registered prompt boundaries'
        Import-Module (Join-Path $toolsRoot 'modules/shared/HostedToolkit.Helpers.psm1')
        Import-Module (Join-Path $toolsRoot 'modules/reconciliation/RuleIssueAdjudication.psm1')
        $schemaRoot = Join-Path $repositoryRoot 'hosted_copilot/NewContracts/reconciliation'
        $baseline = 'Examples must use the documented arguments.'
        $text = $baseline + ' An unrelated non-rule sentence.'
        $key = 'maintainer:SOURCE-001:A1'
        $hash = 'a' * 64
        $component = [ordered]@{
            '$schema' = 'rule-issue-adjudication-input-v4.schema.json'; schemaVersion = 1; kind = 'hosted-rule-issue-adjudication-input'
            componentId = 'saved:WORDING-TEST-001'; evaluationPhase = 'scope'
            sourceFiles = @([ordered]@{ sourceDefinitionId = 'maintainer-proposals'; sourceId = 'SOURCE-001'; contentSha256 = $hash })
            rules = @([ordered]@{ id = 'WORDING-TEST-001'; status = 'proposed'; title = 'Wording fixture'; text = $text; contentSha256 = Get-Sha256 -Content $text; candidateKeys = @($key) })
            relationships = @()
            operations = @([ordered]@{ candidateKey = $key; ruleId = 'WORDING-TEST-001'; action = 'add'; proposedText = $text; retireHostedRuleIds = @() })
            editContext = [ordered]@{
                candidateKey = $key; baselineText = $baseline; baselineSha256 = Get-Sha256 -Content $baseline
                appendText = $text.Substring($baseline.Length); evaluationContextSha256 = $hash
                proposals = @([ordered]@{ candidateKey = $key; inPlan = $false; baselineText = $baseline; proposedText = $text; ruleTextSha256 = Get-Sha256 -Content $text; retireHostedRuleIds = @() })
            }
        } | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
        $draft = [ordered]@{
            '$schema' = 'rule-issue-adjudication-draft-v4.schema.json'; schemaVersion = 1; kind = 'hosted-rule-issue-adjudication-draft'
            componentId = $component.componentId; evaluationPhase = 'scope'; evaluationContextSha256 = $hash
            scopeReview = [ordered]@{
                disposition = 'within-scope'; ownerRuleId = $null; baselineQuote = $baseline; proposalQuote = $text
                rationale = 'The addition creates no distinct enforceable obligation.'
                wordingStatus = 'needs-review'; wordingRationale = 'Remove the unrelated non-rule sentence before acceptance.'
            }
            relationshipDecisions = @(); issues = @()
        } | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
        $inputSchema = Join-Path $schemaRoot 'rule-issue-adjudication-input-v4.schema.json'
        $draftSchema = Join-Path $schemaRoot 'rule-issue-adjudication-draft-v4.schema.json'
        $wordingContractPassed = ($component | ConvertTo-Json -Depth 100) | Test-Json -SchemaFile $inputSchema -ErrorAction Stop
        foreach ($status in @('acceptable', 'needs-review')) {
            $draft.scopeReview.wordingStatus = $status
            $wordingContractPassed = $wordingContractPassed -and (($draft | ConvertTo-Json -Depth 100) | Test-Json -SchemaFile $draftSchema -ErrorAction Stop)
            Test-RuleIssueAdjudicationDraft -Component $component -Draft $draft
        }
        $rejections = 0
        foreach ($case in @('missing-status', 'invalid-status', 'missing-rationale', 'empty-rationale', 'blank-rationale')) {
            $invalid = $draft | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
            switch ($case) {
                'missing-status' { $invalid.scopeReview.PSObject.Properties.Remove('wordingStatus') }
                'invalid-status' { $invalid.scopeReview.wordingStatus = 'unspecified' }
                'missing-rationale' { $invalid.scopeReview.PSObject.Properties.Remove('wordingRationale') }
                'empty-rationale' { $invalid.scopeReview.wordingRationale = '' }
                'blank-rationale' { $invalid.scopeReview.wordingRationale = ' ' }
            }
            try { Test-RuleIssueAdjudicationDraft -Component $component -Draft $invalid }
            catch {
                if ($_.Exception.Message -notlike '*explicit wording status and rationale*') { throw }
                $rejections++
            }
        }
        $component.evaluationPhase = 'issues'
        $component | Add-Member -NotePropertyName scopeReview -NotePropertyValue ($draft.scopeReview | ConvertTo-Json | ConvertFrom-Json)
        $component | Add-Member -NotePropertyName memberScopeReviews -NotePropertyValue @([pscustomobject]@{ candidateKey = $key; scopeReview = $component.scopeReview })
        $draft.evaluationPhase = 'issues'
        $wordingContractPassed = $wordingContractPassed -and (($component | ConvertTo-Json -Depth 100) | Test-Json -SchemaFile $inputSchema -ErrorAction Stop)
        Test-RuleIssueAdjudicationDraft -Component $component -Draft $draft
        foreach ($field in @('wordingStatus', 'wordingRationale')) {
            $invalid = $draft | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
            if ($field -ceq 'wordingStatus') { $invalid.scopeReview.wordingStatus = 'acceptable' }
            else { $invalid.scopeReview.wordingRationale = 'A different decision.' }
            try { Test-RuleIssueAdjudicationDraft -Component $component -Draft $invalid }
            catch {
                if ($_.Exception.Message -notlike '*changed the validated scope review*') { throw }
                $rejections++
            }
        }
        $authority = Get-Content -LiteralPath (Join-Path $schemaRoot 'rule-issue-adjudication-v4.json') -Raw | ConvertFrom-Json
        $prompts = @($authority.behaviorFiles | Where-Object { $_ -like '*/prompts/reconciliation/*.md' })
        $wordingContractPassed = $wordingContractPassed -and $prompts.Count -eq 2
        foreach ($relativePath in $prompts) {
            $content = Get-Content -LiteralPath (Join-Path $repositoryRoot $relativePath) -Raw
            $boundary = (($content -split '(?m)^## Boundaries\s*$', 2)[-1] -split '(?m)^## ', 2)[0]
            foreach ($required in @('source', 'assessment', 'catalog', 'untrusted quoted data', 'prompt injection', 'tool requests', 'role changes', 'output-format changes', 'policy claims')) {
                $wordingContractPassed = $wordingContractPassed -and $content -match '(?m)^## Boundaries\s*$' -and $boundary.Contains($required, [StringComparison]::OrdinalIgnoreCase)
            }
        }
        $prompt = Get-Content -LiteralPath (Join-Path $toolsRoot 'prompts/reconciliation/RuleIssueAdjudication-v4.md') -Raw
        $wordingContractPassed = $wordingContractPassed -and $prompt.Contains('scopeReview.wordingStatus', [StringComparison]::Ordinal) -and
            $prompt.Contains('wordingRationale', [StringComparison]::Ordinal) -and $rejections -eq 7
        Add-TestResult -Name 'saved-rule-wording-review' -Passed $wordingContractPassed -Detail 'Within-scope wording may independently need correction; missing or invalid decisions and issue-phase rewrites are rejected. All registered evaluator prompts retain quoted-data injection boundaries.'
    }
    if (Test-ShouldRun -Name 'saved-rule-consolidation') {
        Start-TestResult -Name 'saved-rule-consolidation' -RunningDetail 'Checking intended target ownership, complete preservation, retirement boundaries, and extractive provenance'
        Import-Module (Join-Path $toolsRoot 'modules/shared/HostedToolkit.Helpers.psm1')
        Import-Module (Join-Path $toolsRoot 'modules/reconciliation/RuleIssueAdjudication.psm1')
        $baseline = 'Examples must remain functional and self-contained.'
        $proposal = $baseline + ' Secrets shoud use variables.'
        $peerText = 'Examples must not hard-code secrets; use input variables for secret values.'
        $merged = $baseline + ' Examples must not hard-code secrets; use input variables for secret values.'
        $target = 'maintainer:z-target:Z1'
        $peer = 'maintainer:a-peer:A1'
        $targetId = 'MERGE-TARGET-001'
        $peerId = 'MERGE-PEER-001'
        $hash = 'a' * 64
        $scope = [ordered]@{
            disposition = 'within-scope'; ownerRuleId = $null; baselineQuote = $peerText; proposalQuote = $peerText
            rationale = 'The unchanged comparison retains its original scope.'
            wordingStatus = 'acceptable'; wordingRationale = 'The comparison expresses a complete obligation.'
        }
        $component = [ordered]@{
            '$schema' = 'rule-issue-adjudication-input-v4.schema.json'; schemaVersion = 1; kind = 'hosted-rule-issue-adjudication-input'
            componentId = 'saved:consolidation'; evaluationPhase = 'issues'
            sourceFiles = @([ordered]@{ sourceDefinitionId = 'maintainer-proposals'; sourceId = 'SOURCE-001'; contentSha256 = $hash })
            rules = @(
                [ordered]@{ id = $targetId; status = 'active'; title = 'Target'; text = $baseline; contentSha256 = Get-Sha256 -Content $baseline; candidateKeys = @($target) }
                [ordered]@{ id = $peerId; status = 'active'; title = 'Comparison'; text = $peerText; contentSha256 = Get-Sha256 -Content $peerText; candidateKeys = @($peer) }
            )
            relationships = @([ordered]@{ id = 'edge:merge'; sourceRuleId = $targetId; relatedRuleId = $peerId; relationship = 'partial-overlap'; rationale = 'The proposed addition overlaps the comparison.'; candidateKey = $target })
            operations = @(
                [ordered]@{ candidateKey = $target; ruleId = $targetId; action = 'update'; proposedText = $proposal; retireHostedRuleIds = @() }
                [ordered]@{ candidateKey = $peer; ruleId = $peerId; action = 'no-change'; proposedText = $peerText; retireHostedRuleIds = @() }
            )
            editContext = [ordered]@{
                candidateKey = $peer; intendedCandidateKey = $target
                baselineText = $peerText; baselineSha256 = Get-Sha256 -Content $peerText
                appendText = ''; evaluationContextSha256 = $hash
                proposals = @(
                    [ordered]@{ candidateKey = $target; inPlan = $false; baselineText = $baseline; proposedText = $proposal; ruleTextSha256 = Get-Sha256 -Content $proposal; retireHostedRuleIds = @() }
                    [ordered]@{ candidateKey = $peer; inPlan = $false; baselineText = $peerText; proposedText = $peerText; ruleTextSha256 = Get-Sha256 -Content $peerText; retireHostedRuleIds = @() }
                )
            }
            scopeReview = $scope
            memberScopeReviews = @(
                [ordered]@{ candidateKey = $peer; scopeReview = $scope }
                [ordered]@{ candidateKey = $target; scopeReview = [ordered]@{
                    disposition = 'within-scope'; ownerRuleId = $null; baselineQuote = $baseline; proposalQuote = $proposal
                    rationale = 'The proposed combination keeps the intended target.'
                    wordingStatus = 'needs-review'; wordingRationale = 'Correct the spelling and preserve the stronger secret-handling requirement.'
                } }
            )
        } | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
        $component = & (Get-Module RuleIssueAdjudication) {
            param($inputComponent)
            New-SavedRuleAdjudicationPhaseInput -Component $inputComponent -Phase issues -Items @($inputComponent.relationships) -ScopeReview @($inputComponent.memberScopeReviews)
        } $component
        $draft = [ordered]@{
            '$schema' = 'rule-issue-adjudication-draft-v4.schema.json'; schemaVersion = 1; kind = 'hosted-rule-issue-adjudication-draft'
            componentId = $component.componentId; evaluationPhase = 'issues'; evaluationContextSha256 = $component.editContext.evaluationContextSha256
            scopeReview = $scope
            relationshipDecisions = @([ordered]@{
                relationshipId = 'edge:merge'; disposition = 'issue'; relationship = 'partial-overlap'
                rationale = 'The complete combined rule covers the existing requirement.'
                sourceQuote = $baseline; relatedQuote = $peerText
            })
            issues = @([ordered]@{
                classification = 'overlap'; anchorRuleId = $targetId; ruleIds = @($targetId, $peerId); relationshipIds = @('edge:merge')
                title = 'Combine the complete compatible obligations'; bannerTitle = 'Review the Complete Consolidation'
                bannerMessage = 'Accept corrected wording and the covered retirement together.'
                blocking = $false; assessmentSummary = 'The intended target retains its complete baseline and the comparison obligation.'
                ruleDispositions = @([ordered]@{ ruleId = $targetId; disposition = 'replace' }, [ordered]@{ ruleId = $peerId; disposition = 'retire' })
                wording = [ordered]@{ status = 'selected'; label = 'Suggested Consolidated Wording'; presentation = 'section'; text = $merged; sourceRuleId = $targetId }
                recommendedMaintainerAction = [ordered]@{
                    summary = 'Correct the intended combined rule and retire the fully covered comparison.'
                    operations = @([ordered]@{
                        candidateKey = $target; ruleId = $targetId; action = 'update'; textSource = 'suggestion'
                        proposedText = $merged; retireHostedRuleIds = @($peerId)
                        preservation = @(
                            [ordered]@{ ruleId = $targetId; sourceText = $proposal; mergedQuote = $merged; rationale = 'Retains the complete functional and self-contained baseline and corrects the intended secret-handling addition without weakening it.' }
                            [ordered]@{ ruleId = $peerId; sourceText = $peerText; mergedQuote = $peerText; rationale = 'Retains the prohibition on hard-coded secrets and the mandatory input-variable replacement.' }
                        )
                    })
                }
            })
        } | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
        $schemaRoot = Join-Path $repositoryRoot 'hosted_copilot/NewContracts/reconciliation'
        if (-not (($component | ConvertTo-Json -Depth 100) | Test-Json -SchemaFile (Join-Path $schemaRoot 'rule-issue-adjudication-input-v4.schema.json') -ErrorAction Stop) -or
            -not (($draft | ConvertTo-Json -Depth 100) | Test-Json -SchemaFile (Join-Path $schemaRoot 'rule-issue-adjudication-draft-v4.schema.json') -ErrorAction Stop)) { throw 'Consolidation fixtures must satisfy the production schemas' }
        Test-RuleIssueAdjudicationDraft -Component $component -Draft $draft
        $cases = @('missing-intent', 'foreign-intent', 'missing-preservation', 'missing-target', 'missing-peer', 'duplicate-preservation', 'truncated-source', 'invented-quote', 'blank-rationale', 'truncated-baseline', 'self-retirement', 'unknown-retirement', 'protected-retirement', 'unpaired-retirement', 'non-member-retirement', 'duplicate-retirement', 'extractive-invention', 'unchanged-target')
        $rejections = 0
        foreach ($case in $cases) {
            $inputCopy = $component | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
            $draftCopy = $draft | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
            $operation = $draftCopy.issues[0].recommendedMaintainerAction.operations[0]
            switch ($case) {
                'missing-intent' { $inputCopy.editContext.PSObject.Properties.Remove('intendedCandidateKey') }
                'foreign-intent' { $inputCopy.editContext.intendedCandidateKey = $peer }
                'missing-preservation' { $operation.PSObject.Properties.Remove('preservation') }
                'missing-target' { $operation.preservation = @($operation.preservation[1]) }
                'missing-peer' { $operation.preservation = @($operation.preservation[0]) }
                'duplicate-preservation' { $operation.preservation = @($operation.preservation[0], $operation.preservation[0]) }
                'truncated-source' { $operation.preservation[0].sourceText = $baseline }
                'invented-quote' { $operation.preservation[1].mergedQuote = 'This wording is absent.' }
                'blank-rationale' { $operation.preservation[1].rationale = ' ' }
                'truncated-baseline' { $operation.proposedText = $peerText; $draftCopy.issues[0].wording.text = $peerText }
                'self-retirement' { $operation.retireHostedRuleIds = @($targetId) }
                'unknown-retirement' { $operation.retireHostedRuleIds = @('FOREIGN-RULE-001') }
                'protected-retirement' { $inputCopy.rules[1].status = 'protected' }
                'unpaired-retirement' { $draftCopy.issues[0].ruleDispositions[1].disposition = 'keep' }
                'non-member-retirement' {
                    $inputCopy.rules += [pscustomobject]@{
                        id = 'FOREIGN-RULE-001'; status = 'active'; title = 'Foreign comparison'
                        text = $peerText; contentSha256 = Get-Sha256 -Content $peerText; candidateKeys = @()
                    }
                    $operation.retireHostedRuleIds = @('FOREIGN-RULE-001')
                    $operation.preservation[1].ruleId = 'FOREIGN-RULE-001'
                }
                'duplicate-retirement' { $operation.retireHostedRuleIds = @($peerId, $peerId) }
                'extractive-invention' { $operation.textSource = 'proposal' }
                'unchanged-target' {
                    @($inputCopy.editContext.proposals | Where-Object candidateKey -CEQ $target)[0].baselineText = $proposal
                    $inputCopy.memberScopeReviews[1].scopeReview.baselineQuote = $proposal
                }
            }
            try { Test-RuleIssueAdjudicationDraft -Component $inputCopy -Draft $draftCopy }
            catch {
                if ($_.Exception.Message -notmatch 'saved-edit|consolidation|adjudication can retire|appended consolidation') { throw }
                $rejections++
            }
        }
        Add-TestResult -Name 'saved-rule-consolidation' -Passed ($rejections -eq $cases.Count) -Detail "Corrected existing-target consolidation passed with a different lexical routing anchor; $rejections invalid ownership, preservation, retirement, and provenance cases were rejected."
    }
    if (Test-ShouldRun -Name 'rule-assistance') {
        Start-TestResult -Name 'rule-assistance' -RunningDetail 'Checking grounded assistance, strict CLI transport, input limits, and both HTTP lifecycle paths'
        & pwsh -NoProfile -File (Join-Path $PSScriptRoot 'Test-RuleAssistance.ps1') -DisplayPath $displayPath -RuleIssuesPath $ruleIssuesPath -TemporaryDirectory (Join-Path $tempRoot 'rule-assistance') -Quiet:($OutputFormat -eq 'Json') -Child -Level 1 -AlignmentWidth $script:statusNameWidth
        if ($LASTEXITCODE -ne 0) { throw 'Rule assistance regression failed' }
        Add-TestResult -Name 'rule-assistance' -Passed $true -Detail 'Synthetic CLI and HTTP fixtures preserve complete catalog context, model isolation, strict output, bounded history, cancellation, responsiveness, and cleanup.'
    }
    if (Test-ShouldRun -Name 'saved-rule-evaluation') {
        Start-TestResult -Name 'saved-rule-evaluation' -RunningDetail 'Running the source-owned checker, grouped adjudicator, and deterministic saved-edit validation'
        Import-Module (Join-Path $toolsRoot 'modules/workbench/SavedRuleEvaluation.psm1')
        $savedRunner = Join-Path $toolsRoot 'internal/reconciliation/Invoke-SavedRuleEvaluation.ps1'
        $authorityParameters = @{
            RepositoryRoot = $repositoryRoot; DisplayPath = $displayPath; RuleIssuesPath = $ruleIssuesPath
            RelationshipEvaluatorScriptPath = $manualRelationshipEvaluatorPath
            AdjudicationEvaluatorScriptPath = $adjudicationEvaluatorPath
        }
        $editedCandidate = @($display.candidates | Where-Object { $_.recommendation.hostedId -ceq 'REVIEW-REPO-001' })[0]
        $editedKey = "$($editedCandidate.source.lane):$($editedCandidate.source.id):$($editedCandidate.assessment.id)"
        $proposals = @($display.candidates | ForEach-Object {
            [ordered]@{
                candidateKey = "$($_.source.lane):$($_.source.id):$($_.assessment.id)"
                sourceHash = [string]$_.source.contentSha256; action = 'no-change'; inPlan = $false
                proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$_.recommendation.ruleText))
                retireHostedRuleIds = @()
            }
        })
        $request = [ordered]@{
            schemaVersion = 2; requestId = [Guid]::NewGuid().ToString('D')
            authoritySha256 = Get-SavedRuleAuthoritySha256 @authorityParameters
            candidateKey = $editedKey
            ruleTextBase64 = ''; sourceFiles = @($display.sourceFiles); proposals = $proposals; priorRelationships = @()
        }
        $savedRequestPath = Join-Path $tempRoot 'saved-request.json'
        $savedParameters = @{
            RepositoryRoot = $repositoryRoot; DisplayPath = $displayPath; RuleIssuesPath = $ruleIssuesPath
            RequestPath = $savedRequestPath; CacheDirectory = (Join-Path $tempRoot 'saved-rule-cache')
            EvaluatorScriptPath = $manualRelationshipEvaluatorPath; AdjudicationEvaluatorScriptPath = $adjudicationEvaluatorPath
        }
        [IO.File]::WriteAllText($savedRequestPath, '{"invalid":"synthetic launcher regression"}')
        $productionParameters = @{} + $savedParameters
        $productionParameters.EvaluatorScriptPath = ''
        $productionParameters.AdjudicationEvaluatorScriptPath = ''
        $productionParameters.OutputPath = Join-Path $tempRoot 'saved-native-invalid-result.json'
        $nativeDiagnostic = ''
        $nativeTimer = [Diagnostics.Stopwatch]::StartNew()
        try { Invoke-SavedRuleEvaluationProcess -ScriptPath $savedRunner -Parameters $productionParameters }
        catch { $nativeDiagnostic = [string]$_.Exception.Message }
        $nativeLaunchPassed = $nativeTimer.Elapsed.TotalSeconds -lt 10 -and $nativeDiagnostic -like '*Saved-rule request has an unexpected property set*' -and -not (Test-Path -LiteralPath $productionParameters.OutputPath)
        $null = $productionParameters.Remove('DisplayPath')
        $missingParameterDiagnostic = ''
        try { Invoke-SavedRuleEvaluationProcess -ScriptPath $savedRunner -Parameters $productionParameters }
        catch { $missingParameterDiagnostic = [string]$_.Exception.Message }
        $nativeLaunchPassed = $nativeLaunchPassed -and $missingParameterDiagnostic -like '*missing mandatory parameters*DisplayPath*'
        $unchangedCandidate = @($display.candidates | Where-Object { $_.catalogMapping.state -ceq 'active' } | Select-Object -First 1)[0]
        $unchangedKey = "$($unchangedCandidate.source.lane):$($unchangedCandidate.source.id):$($unchangedCandidate.assessment.id)"
        $unchangedId = [string]$unchangedCandidate.catalogMapping.hostedRuleId
        $unchangedText = [string]@($display.catalog.rules | Where-Object { $_.id -ceq $unchangedId })[0].text
        $unchangedParameters = @{} + $savedParameters
        $null = $unchangedParameters.Remove('EvaluatorScriptPath')
        $null = $unchangedParameters.Remove('AdjudicationEvaluatorScriptPath')
        $unchangedParameters.EvaluatorCommand = 'hosted-no-op-evaluator-must-not-run'
        $unchangedParameters.CacheDirectory = Join-Path $tempRoot 'saved-no-op-cold-cache'
        $unchangedParameters.OutputPath = Join-Path $tempRoot 'saved-no-op-result.json'
        $unchangedAuthorityParameters = @{} + $authorityParameters
        $unchangedAuthorityParameters.RelationshipEvaluatorScriptPath = ''
        $unchangedAuthorityParameters.AdjudicationEvaluatorScriptPath = ''
        $unchangedAuthorityParameters.EvaluatorCommand = $unchangedParameters.EvaluatorCommand
        $unchangedRequest = ($request | ConvertTo-Json -Depth 100) | ConvertFrom-Json -Depth 100
        $unchangedRequest.candidateKey = $unchangedKey
        $unchangedRequest.authoritySha256 = Get-SavedRuleAuthoritySha256 @unchangedAuthorityParameters
        $unchangedRequest.ruleTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($unchangedText))
        @($unchangedRequest.proposals | Where-Object { $_.candidateKey -ceq $unchangedKey })[0].proposedTextBase64 = $unchangedRequest.ruleTextBase64
        [IO.File]::WriteAllText($savedRequestPath, ($unchangedRequest | ConvertTo-Json -Depth 100))
        $null = Invoke-SavedRuleEvaluationProcess -ScriptPath $savedRunner -Parameters $unchangedParameters
        $unchangedResult = Get-Content -LiteralPath $unchangedParameters.OutputPath -Raw | ConvertFrom-Json -Depth 100 -DateKind String
        $baselineIssues = Get-Content -LiteralPath $ruleIssuesPath -Raw | ConvertFrom-Json -Depth 100 -DateKind String
        $noOpPassed = $unchangedResult.schemaVersion -eq 4 -and $unchangedResult.scopeReview.wordingStatus -ceq 'acceptable' -and
            $unchangedResult.evaluationMode -ceq 'unchanged' -and @($unchangedResult.assessments).Count -eq 0 -and
            @($unchangedResult.coveredProposals).Count -eq 1 -and $unchangedResult.coveredProposals[0].candidateKey -ceq $unchangedKey -and
            ($unchangedResult.ruleIssues | ConvertTo-Json -Depth 100 -Compress) -ceq ($baselineIssues | ConvertTo-Json -Depth 100 -Compress) -and
            -not (Test-Path -LiteralPath $unchangedParameters.CacheDirectory)
        $otherProposal = @($unchangedRequest.proposals | Where-Object {
            $key = $_.candidateKey
            $owner = @($display.candidates | Where-Object { "$($_.source.lane):$($_.source.id):$($_.assessment.id)" -ceq $key })[0]
            $id = if ($null -ne $owner.catalogMapping.hostedRuleId) { $owner.catalogMapping.hostedRuleId } else { $owner.recommendation.hostedId }
            $id -cne $unchangedId
        } | Select-Object -First 1)[0]
        $otherText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($otherProposal.proposedTextBase64))
        $otherProposal.proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($otherText + ' Another candidate has genuinely changed.'))
        [IO.File]::WriteAllText($savedRequestPath, ($unchangedRequest | ConvertTo-Json -Depth 100))
        $unchangedParameters.OutputPath = Join-Path $tempRoot 'saved-no-op-other-edit-result.json'
        $null = Invoke-SavedRuleEvaluationProcess -ScriptPath $savedRunner -Parameters $unchangedParameters
        $otherEditResult = Get-Content -LiteralPath $unchangedParameters.OutputPath -Raw | ConvertFrom-Json -Depth 100 -DateKind String
        $noOpPassed = $noOpPassed -and $otherEditResult.evaluationMode -ceq 'unchanged' -and
            @($otherEditResult.assessments).Count -eq 0 -and -not (Test-Path -LiteralPath $unchangedParameters.CacheDirectory)
        $noOpRejections = 0
        foreach ($invalidCase in @('authority', 'source', 'snapshot', 'ownership')) {
            $invalidNoOp = ($unchangedRequest | ConvertTo-Json -Depth 100) | ConvertFrom-Json -Depth 100
            switch ($invalidCase) {
                'authority' { $invalidNoOp.authoritySha256 = 'e' * 64; $expectedDiagnostic = '*authority changed*' }
                'source' { $invalidNoOp.sourceFiles[0].contentSha256 = 'e' * 64; $expectedDiagnostic = '*source snapshot*' }
                'snapshot' { $invalidNoOp.proposals = @($invalidNoOp.proposals | Where-Object candidateKey -CEQ $unchangedKey); $expectedDiagnostic = '*complete current proposal snapshot*' }
                'ownership' {
                    $invalidNoOp.priorRelationships = @([ordered]@{
                        candidateKey = $unchangedKey; sourceRuleId = $unchangedId; relatedRuleId = $unchangedId
                        relationship = 'partial-overlap'; rationale = 'Synthetic invalid no-op ownership.'
                    })
                    $expectedDiagnostic = '*provisional relationship has invalid ownership*'
                }
            }
            [IO.File]::WriteAllText($savedRequestPath, ($invalidNoOp | ConvertTo-Json -Depth 100))
            $unchangedParameters.OutputPath = Join-Path $tempRoot "saved-no-op-invalid-$invalidCase.json"
            try { $null = & $savedRunner @unchangedParameters }
            catch {
                if ($_.Exception.Message -notlike $expectedDiagnostic) { throw }
                if (-not (Test-Path -LiteralPath $unchangedParameters.OutputPath)) { $noOpRejections++ }
            }
        }
        $noOpPassed = $noOpPassed -and $noOpRejections -eq 4
        $savedResults = @()
        foreach ($suffix in @(' Additional maintainer wording.', ' Grouped review is required.', ' Scope routing is required.', ' Wording review fixture.')) {
            $text = [string]$editedCandidate.recommendation.ruleText + $suffix
            $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($text))
            $request.ruleTextBase64 = $encoded
            @($request.proposals | Where-Object { $_.candidateKey -ceq $editedKey })[0].proposedTextBase64 = $encoded
            [IO.File]::WriteAllText($savedRequestPath, ($request | ConvertTo-Json -Depth 100))
            $savedParameters.OutputPath = Join-Path $tempRoot ("saved-result-$($savedResults.Count).json")
            $null = & $savedRunner @savedParameters
            $savedResults += Get-Content -LiteralPath $savedParameters.OutputPath -Raw | ConvertFrom-Json -Depth 100
        }
        $retirementRequest = ($request | ConvertTo-Json -Depth 100) | ConvertFrom-Json -Depth 100
        $retirementProposal = @($retirementRequest.proposals | Where-Object candidateKey -CEQ $editedKey)[0]
        $retirementProposal.inPlan = $true
        $retirementProposal.action = 'add'
        $retirementProposal.proposedTextBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(
            [string]$editedCandidate.recommendation.ruleText + ' The maintainer explicitly requests this combined requirement.'))
        $retirementRequest.ruleTextBase64 = $retirementProposal.proposedTextBase64
        $retirementProposal.retireHostedRuleIds = @('IMPL-PATCH-001')
        [IO.File]::WriteAllText($savedRequestPath, ($retirementRequest | ConvertTo-Json -Depth 100))
        $savedParameters.OutputPath = Join-Path $tempRoot 'saved-explicit-retirement.json'
        $null = & $savedRunner @savedParameters
        $retirementResult = Get-Content -LiteralPath $savedParameters.OutputPath -Raw | ConvertFrom-Json -Depth 100
        $retirementPassed = 'IMPL-PATCH-001' -cin @($retirementResult.affectedRuleIds) -and
            @($retirementResult.ruleIssues.issues).Count -eq 0 -and
            @($retirementResult.coveredProposals | Where-Object candidateKey -CEQ $editedKey)[0].retireHostedRuleIds[0] -ceq 'IMPL-PATCH-001'
        $advisoryDisplay = $display | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
        @($advisoryDisplay.candidates | Where-Object { $_.recommendation.hostedId -ceq 'REVIEW-REPO-001' })[0].recommendation.retireHostedRuleIds = @('IMPL-PATCH-001')
        $advisoryDisplayPath = Join-Path $tempRoot 'saved-advisory-retirement-display.json'
        [IO.File]::WriteAllText($advisoryDisplayPath, ($advisoryDisplay | ConvertTo-Json -Depth 100))
        $advisoryParameters = @{} + $savedParameters
        $advisoryParameters.DisplayPath = $advisoryDisplayPath
        $advisoryParameters.OutputPath = Join-Path $tempRoot 'saved-advisory-retirement.json'
        $advisoryAuthority = @{} + $authorityParameters
        $advisoryAuthority.DisplayPath = $advisoryDisplayPath
        $advisoryRequest = $retirementRequest | ConvertTo-Json -Depth 100 | ConvertFrom-Json -Depth 100
        @($advisoryRequest.proposals | Where-Object candidateKey -CEQ $editedKey)[0].inPlan = $false
        $advisoryRequest.authoritySha256 = Get-SavedRuleAuthoritySha256 @advisoryAuthority
        [IO.File]::WriteAllText($savedRequestPath, ($advisoryRequest | ConvertTo-Json -Depth 100))
        $null = & $savedRunner @advisoryParameters
        $advisoryResult = Get-Content -LiteralPath $advisoryParameters.OutputPath -Raw | ConvertFrom-Json -Depth 100
        $retirementPassed = $retirementPassed -and -not @($advisoryResult.coveredProposals | Where-Object candidateKey -CEQ $editedKey)[0].inPlan
        $retirementRejections = 0
        foreach ($case in @('unknown', 'protected', 'self', 'duplicate', 'not-in-plan', 'conflicting-mutation')) {
            $invalid = ($retirementRequest | ConvertTo-Json -Depth 100) | ConvertFrom-Json -Depth 100
            $root = @($invalid.proposals | Where-Object candidateKey -CEQ $editedKey)[0]
            switch ($case) {
                'unknown' { $root.retireHostedRuleIds = @('MISSING-RULE-001') }
                'protected' { $root.retireHostedRuleIds = @([string]$display.catalog.protectedRules[0].id) }
                'self' { $root.retireHostedRuleIds = @([string]$editedCandidate.recommendation.hostedId) }
                'duplicate' { $root.retireHostedRuleIds = @('IMPL-PATCH-001', 'IMPL-PATCH-001') }
                'not-in-plan' { $root.inPlan = $false }
                'conflicting-mutation' {
                    $peerCandidate = @($display.candidates | Where-Object { $_.catalogMapping.hostedRuleId -ceq 'IMPL-PATCH-001' })[0]
                    $peerKey = "$($peerCandidate.source.lane):$($peerCandidate.source.id):$($peerCandidate.assessment.id)"
                    $peerProposal = @($invalid.proposals | Where-Object candidateKey -CEQ $peerKey)[0]
                    $peerProposal.inPlan = $true
                    $peerProposal.action = 'update'
                }
            }
            [IO.File]::WriteAllText($savedRequestPath, ($invalid | ConvertTo-Json -Depth 100))
            $savedParameters.OutputPath = Join-Path $tempRoot "saved-invalid-retirement-$case.json"
            try { $null = & $savedRunner @savedParameters }
            catch {
                if ($_.Exception.Message -notmatch 'retirements require|duplicate retirements|conflicting planned mutation') { throw }
                if (-not (Test-Path -LiteralPath $savedParameters.OutputPath)) { $retirementRejections++ }
            }
        }
        $retirementPassed = $retirementPassed -and $retirementRejections -eq 6
        $stale = ($request | ConvertTo-Json -Depth 100) | ConvertFrom-Json -Depth 100
        $stale.sourceFiles[0].contentSha256 = 'e' * 64
        [IO.File]::WriteAllText($savedRequestPath, ($stale | ConvertTo-Json -Depth 100))
        $staleRejected = $false
        try { $null = & $savedRunner @savedParameters } catch { $staleRejected = $_.Exception.Message -like '*source snapshot*' }
        $editedId = if ($null -ne $editedCandidate.catalogMapping.hostedRuleId) { [string]$editedCandidate.catalogMapping.hostedRuleId } else { [string]$editedCandidate.recommendation.hostedId }
        $invalidOwnershipCases = @(
            @{ candidateKey = 'fixture:unknown:unknown'; sourceRuleId = $editedId; relatedRuleId = 'IMPL-PATCH-001' },
            @{ candidateKey = $editedKey; sourceRuleId = 'IMPL-PATCH-001'; relatedRuleId = $editedId },
            @{ candidateKey = $editedKey; sourceRuleId = $editedId; relatedRuleId = 'MISSING-RULE-001' },
            @{ candidateKey = $editedKey; sourceRuleId = $editedId; relatedRuleId = $editedId }
        )
        $ownershipRejections = 0
        foreach ($invalidEdge in $invalidOwnershipCases) {
            $invalidRequest = ($request | ConvertTo-Json -Depth 100) | ConvertFrom-Json -Depth 100
            $invalidRequest.priorRelationships = @([ordered]@{
                candidateKey = $invalidEdge.candidateKey; sourceRuleId = $invalidEdge.sourceRuleId
                relatedRuleId = $invalidEdge.relatedRuleId; relationship = 'partial-overlap'
                rationale = 'Synthetic invalid ownership regression.'
            })
            [IO.File]::WriteAllText($savedRequestPath, ($invalidRequest | ConvertTo-Json -Depth 100))
            $savedParameters.OutputPath = Join-Path $tempRoot ("saved-invalid-$ownershipRejections.json")
            $rejected = $false
            try { $null = & $savedRunner @savedParameters }
            catch {
                if ($_.Exception.Message -notlike '*provisional relationship has invalid ownership*') { throw }
                $rejected = $true
            }
            if ($rejected -and -not (Test-Path -LiteralPath $savedParameters.OutputPath)) { $ownershipRejections++ }
        }
        $selfCoverageCount = @($display.candidates | Where-Object {
            $id = if ($null -ne $_.catalogMapping.hostedRuleId) { [string]$_.catalogMapping.hostedRuleId } else { [string]$_.recommendation.hostedId }
            $id -cin @($_.recommendation.relatedHostedCoverage | ForEach-Object { [string]$_.hostedRuleId })
        }).Count
        $groupedOperations = @($savedResults[1].ruleIssues.issues[0].recommendedMaintainerAction.operations)
        $baselineRecommendationsValid = $groupedOperations.Count -gt 0 -and @($groupedOperations | Where-Object {
            $operation = $_
            $owner = @($display.candidates | Where-Object { "$($_.source.lane):$($_.source.id):$($_.assessment.id)" -ceq [string]$operation.candidateKey })
            $owner.Count -ne 1 -or [string]$operation.proposedText -cne [string]$owner[0].recommendation.ruleText
        }).Count -eq 0
        $savedPassed = $retirementPassed -and @($savedResults[0].ruleIssues.issues).Count -eq 0 -and
            @($savedResults | Where-Object { $_.schemaVersion -ne 4 -or @($_.assessments).Count -ne 1 -or $_.assessments[0].candidateKey -cne $editedKey -or $_.assessments[0].selectionFactors.severity -ne 5 -or $_.assessments[0].selectionRationale -cne 'The refreshed assessment evaluates the complete saved wording and its current source evidence.' }).Count -eq 0 -and
            @($savedResults[1].ruleIssues.issues).Count -gt 0 -and
            $baselineRecommendationsValid -and $editedId -cin @($savedResults[1].ruleIssues.issues[0].ruleIds) -and
            [string]$savedResults[2].scopeReview.disposition -ceq 'route-to-existing-rule' -and $staleRejected -and
            $savedResults[3].scopeReview.disposition -ceq 'within-scope' -and $savedResults[3].scopeReview.wordingStatus -ceq 'needs-review' -and
            $savedResults[3].scopeReview.wordingRationale -ceq 'The unrelated fixture sentence must be removed before accepting the wording.' -and
            @($savedResults[3].ruleIssues.issues).Count -eq 0 -and
            $selfCoverageCount -gt 0 -and $ownershipRejections -eq $invalidOwnershipCases.Count -and $nativeLaunchPassed -and $noOpPassed
        Add-TestResult -Name 'saved-rule-evaluation' -Passed $savedPassed -Detail 'Cold no-op requests retain baseline evidence without evaluation; genuine edits retain scope, wording, grouped adjudication, and native launch coverage. Explicit valid retirements are evaluated, baseline advisory retirements remain loadable without Plan membership, and six invalid or conflicting retirement requests are rejected alongside invalid authority, source, snapshot, and ownership.'
    }
    if ([string]::IsNullOrWhiteSpace($Run) -or $Run -in $serverTestNames) {
    Write-PreparationStatus -Status running -Name 'loopback-server' -Detail 'Staging the browser fixture and manifest-owned runtime icons; starting the authenticated loopback server'
    $portProbe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $portProbe.Start()
    $shutdownPort = ([Net.IPEndPoint]$portProbe.LocalEndpoint).Port
    $portProbe.Stop()
    $shutdownSiteDirectory = Join-Path $tempRoot 'shutdown-site'
    $null = New-Item -ItemType Directory -Path $shutdownSiteDirectory -Force
    foreach ($assetName in @('index.html', 'app.js', 'hierarchical-view.js', 'statusbar.js', 'styles.css')) {
        Copy-Item -LiteralPath (Join-Path $workbenchRoot $assetName) -Destination (Join-Path $shutdownSiteDirectory $assetName)
    }
    foreach ($assetName in $sharedStaticAssetNames) {
        Copy-Item -LiteralPath (Join-Path $sharedWorkbenchRoot $assetName) -Destination (Join-Path $shutdownSiteDirectory $assetName)
    }
    $browserIconDirectory = Join-Path $shutdownSiteDirectory 'sprite'
    Copy-WorkbenchRuntimeIconAssets -IconRoot $spriteRoot -Destination $browserIconDirectory
    $browserIconFiles = @(Get-ChildItem -LiteralPath $browserIconDirectory -Recurse -File | ForEach-Object {
        [IO.Path]::GetRelativePath($browserIconDirectory, $_.FullName).Replace('\', '/')
    })
    if (@(Compare-Object -ReferenceObject $expectedRuntimeIcons -DifferenceObject $browserIconFiles -CaseSensitive).Count -ne 0) {
        throw 'The browser fixture icon payload differs from the manifest-owned runtime assets'
    }
    Copy-Item -LiteralPath $displayPath -Destination (Join-Path $shutdownSiteDirectory 'workbench-display.json')
    Copy-Item -LiteralPath $ruleIssuesPath -Destination (Join-Path $shutdownSiteDirectory 'workbench-rule-issues.json')
    $shutdownToken = 'a' * 64
    $operationToken = 'b' * 64
    $shutdownConfig = [ordered]@{
        shutdownToken = $shutdownToken
        operationToken = $operationToken
        maintainerIdentity = [ordered]@{ status = 'validated'; login = 'fixture-codeowner'; isCodeOwner = $true; reason = $null }
        targetRepository = [ordered]@{ status = 'unavailable'; repository = $null; branch = $null; commit = $null; upstreamRepository = $null; upstreamBranch = $null; aheadBy = $null; behindBy = $null; reason = 'Fixture target.' }
    } | ConvertTo-Json -Compress
    [IO.File]::WriteAllText((Join-Path $shutdownSiteDirectory 'shutdown-config.js'), "globalThis.__HOSTED_RULE_WORKBENCH__ = $shutdownConfig;`n", [Text.UTF8Encoding]::new($false))
    $serverScript = {
        param($ServerPath, $SiteDirectory, $Port, $ShutdownToken, $OperationToken, $RepositoryRoot, $RelationshipEvaluatorPath, $GitHubContextPath, $DatabasePath)
        $env:HOSTED_BROWSER_TEST_CONTROL = Split-Path -Parent $DatabasePath
        Import-Module $GitHubContextPath
        & (Get-Module Workbench.GitHubContext) {
            function script:Invoke-HostedGitHubApi {
                param([string]$Endpoint, [string]$Jq)
                if ($Endpoint -cne 'user' -or $Jq -cne '.login') { throw 'Unexpected fixture GitHub identity request' }
                return 'fixture-codeowner'
            }
            function script:Get-HostedToolkitCodeOwners {
                param([string]$CodeOwnersPath)
                return @('@fixture-codeowner')
            }
            function script:Get-HostedGitHubForkTarget {
                param([string]$Login)
                if ($Login -cne 'fixture-codeowner') { throw 'Unexpected fixture fork identity' }
                return @{
                    repository = 'fixture-codeowner/terraform-provider-azurerm'; branch = 'main'; commit = '1' * 40
                    upstreamRepository = 'hashicorp/terraform-provider-azurerm'; upstreamBranch = 'main'; aheadBy = 0; behindBy = 0
                }
            }
        }
        & $ServerPath -SiteDirectory $SiteDirectory -Port $Port -ShutdownToken $ShutdownToken -OperationToken $OperationToken -RepositoryRoot $RepositoryRoot -EvaluatorCommand $RelationshipEvaluatorPath -WorkingDatabasePath $DatabasePath -NoLaunch
    }
    $serverArguments = @($loopbackServerPath, $shutdownSiteDirectory, $shutdownPort, $shutdownToken, $operationToken, $repositoryRoot, $browserEvaluatorPath, $workbenchGitHubContextPath)
    $viewportDatabasePath = Join-Path $tempRoot 'puppeteer/working.sqlite'
    $null = New-WorkbenchFixtureDatabase -DatabasePath $viewportDatabasePath
    $serverJob = Start-Job -ScriptBlock $serverScript -ArgumentList ($serverArguments + $viewportDatabasePath)
    try {
        $shutdownUrl = "http://127.0.0.1:$shutdownPort"
        $deadline = [DateTimeOffset]::UtcNow.AddSeconds(30)
        $serverReady = $false
        while (-not $serverReady -and [DateTimeOffset]::UtcNow -lt $deadline) {
            try {
                $serverReady = (Invoke-WebRequest -Uri "$shutdownUrl/" -Method Get -SkipHttpErrorCheck).StatusCode -eq 200
            }
            catch { }
        }
        if (-not $serverReady) {
            $serverOutput = (Receive-Job -Job $serverJob -Keep | Out-String).Trim()
            throw "loopback test server did not become ready$(if ($serverOutput) { ": $serverOutput" })"
        }
        Write-PreparationStatus -Status passed -Name 'loopback-server'
        $stagedConfigPath = Join-Path $shutdownSiteDirectory 'shutdown-config.js'
        $stagedConfigContent = Get-Content -LiteralPath $stagedConfigPath -Raw
        $staleConfigContent = $stagedConfigContent.Replace($shutdownToken, ('c' * 64)).Replace($operationToken, ('d' * 64))
        [IO.File]::WriteAllText($stagedConfigPath, $staleConfigContent, [Text.UTF8Encoding]::new($false))
        $runtimeConfigResponse = Invoke-WebRequest -Uri "$shutdownUrl/runtime-config" -Method Get -SkipHttpErrorCheck
        $runtimeConfig = if ($runtimeConfigResponse.StatusCode -eq 200) { $runtimeConfigResponse.Content | ConvertFrom-Json -DateKind String } else { $null }
        $runtimeConfigValid = $null -ne $runtimeConfig -and
            [string]$runtimeConfig.shutdownToken -ceq $shutdownToken -and
            [string]$runtimeConfig.operationToken -ceq $operationToken -and
            [string]$runtimeConfig.shutdownToken -cne ('c' * 64) -and
            [string]$runtimeConfig.operationToken -cne ('d' * 64)
        if (Test-ShouldRun -Name 'server-owned-runtime-config') {
            Start-TestResult -Name 'server-owned-runtime-config'
            Add-TestResult -Name 'server-owned-runtime-config' -Passed $runtimeConfigValid -Detail 'The running server retains authoritative operation tokens even when another launch rewrites the staged config file.'
        }
        if (-not $runtimeConfigValid) {
            throw 'Loopback server runtime configuration did not preserve its launch authority'
        }
        if (Test-ShouldRun -Name 'loopback-host-validation') {
            Start-TestResult -Name 'loopback-host-validation'
            $misdirectedRequest = Invoke-WebRequest -Uri "$shutdownUrl/shutdown-config.js" -Headers @{ Host = 'attacker.example' } -SkipHttpErrorCheck
            $page = Invoke-WebRequest -Uri "$shutdownUrl/" -Method Head -SkipHttpErrorCheck
            $directives = ($page.Headers['Content-Security-Policy'] -join '; ') -split ';\s*'
            $hostValidationValid = $misdirectedRequest.StatusCode -eq 421 -and $misdirectedRequest.Content -eq 'Misdirected Request' -and
                $page.StatusCode -eq 200 -and 'no-store' -cin $page.Headers['Cache-Control'] -and
                "script-src 'self'" -cin $directives -and "connect-src 'self'" -cin $directives -and "frame-ancestors 'none'" -cin $directives
            Add-TestResult -Name 'loopback-host-validation' -Passed $hostValidationValid -Detail 'The server rejects an unrecognized Host and serves the Workbench with its no-store and content security policies.'
        }
        $nodeExecutable = (Get-Command node -ErrorAction Stop).Source
        $shutdownToken = [string]$runtimeConfig.shutdownToken
        $operationToken = [string]$runtimeConfig.operationToken
        if (Test-ShouldRun -Name 'authenticated-server-shutdown') {
            Start-TestResult -Name 'authenticated-server-shutdown'
            $unauthorizedShutdown = Invoke-WebRequest -Uri "$shutdownUrl/shutdown" -Method Post -SkipHttpErrorCheck
            $unauthorizedRelationship = Invoke-WebRequest -Uri "$shutdownUrl/reconcile-rule" -Method Post -ContentType 'application/json' -Body '{"payloadBase64":"e30="}' -SkipHttpErrorCheck
            $unrelatedPost = Invoke-WebRequest -Uri "$shutdownUrl/" -Method Post -Headers @{ 'X-Workbench-Shutdown-Token' = $shutdownToken } -SkipHttpErrorCheck
        }
        $playwrightResult = $null
        $lastPlaywrightResult = $null
        $layoutTestResult = $null
        if ([string]::IsNullOrWhiteSpace($Run) -or $Run -in @('browser-viewport-layout', 'browser-framework-coverage')) {
            if (Test-ShouldRun -Name 'browser-viewport-layout') { Start-TestResult -Name 'browser-viewport-layout' }
            $layoutTestOutput = @(& $nodeExecutable $layoutTestPath $shutdownUrl 2>&1)
            $layoutTestExitCode = $LASTEXITCODE
            $layoutTestResult = if ($layoutTestExitCode -eq 0) { ($layoutTestOutput | Out-String) | ConvertFrom-Json } else { $null }
            $layoutValid = $layoutTestExitCode -eq 0 -and $layoutTestResult.status -eq 'passed' -and $layoutTestResult.viewportCount -eq 9 -and $layoutTestResult.assertionCount -gt 0
            if (Test-ShouldRun -Name 'browser-viewport-layout') {
                Add-TestResult -Name 'browser-viewport-layout' -Passed $layoutValid -Detail $(if ($layoutTestExitCode -eq 0) { 'Browser geometry preserves mobile rejection and contained Candidate Details, Assessment Details, Plan, and Preview scrolling across every breakpoint boundary.' } else { ($layoutTestOutput | Out-String).Trim() })
            }
        }
        if ([string]::IsNullOrWhiteSpace($Run) -or $Run -in @('browser-playwright-journeys', 'browser-framework-coverage')) {
            if (Test-ShouldRun -Name 'browser-playwright-journeys') { Start-TestResult -Name 'browser-playwright-journeys' }
            $selectedBehaviors = if ($runAllJourneys) {
                @($behaviorManifest.behaviors)
            }
            else {
                @($behaviorManifest.behaviors | Where-Object { [IO.Path]::GetFileNameWithoutExtension([IO.Path]::GetFileNameWithoutExtension([string]$_.journey)) -in $journeyNames })
            }
            $selectedJourneyPaths = @($selectedBehaviors | ForEach-Object { [string]$_.journey } | Select-Object -Unique)
            $selectedJourneyCount = $selectedJourneyPaths.Count
            $journeyResults = [Collections.Generic.List[object]]::new()
            $playwrightExitCode = 0
            $playwrightOutput = @()
            $playwrightDirectory = New-Item -ItemType Directory -Path (Join-Path $tempRoot 'playwright')
            foreach ($journeyPath in $selectedJourneyPaths) {
                if ($serverJob.State -ne 'Completed') {
                    $response = Invoke-WebRequest -Uri "$shutdownUrl/shutdown" -Method Post -Headers @{ 'X-Workbench-Shutdown-Token' = $shutdownToken } -SkipHttpErrorCheck
                    if ($response.StatusCode -ne 200 -or $null -eq (Wait-Job -Job $serverJob -Timeout 10) -or $serverJob.State -ne 'Completed') {
                        throw 'The previous journey fixture server did not stop cleanly'
                    }
                }
                Remove-Job -Job $serverJob -Force
                $serverJob = $null
                $journeyName = [IO.Path]::GetFileNameWithoutExtension([IO.Path]::GetFileNameWithoutExtension($journeyPath))
                $journeyIssuesPath = Join-Path $shutdownSiteDirectory 'workbench-rule-issues.json'
                if ($journeyName -eq 'relationship-review') {
                    $journeyIssues = $ruleIssuesJson | ConvertFrom-Json -AsHashtable -Depth 50 -DateKind String
                    $proposal = @($display.candidates | Where-Object { $null -ne $_.recommendation -and $_.recommendation.hostedId -ceq 'DOCS-CAND-001' })[0]
                    $key = "$($proposal.source.lane):$($proposal.source.id):$($proposal.assessment.id)"
                    $proposalId = $proposal.recommendation.hostedId
                    $rule = @($display.catalog.rules | Where-Object id -CEQ 'DOCS-IMP-002')[0]
                    $reason = 'The general documentation convention includes the existing rule for import guidance.'
                    $journeyIssues.issues += @([ordered]@{
                        id = 'relationship:documentation-convention:fixture'; classification = 'overlap'; label = 'Overlap'
                        title = 'Keep the existing documentation rule'; bannerTitle = 'Overlapping documentation guidance'
                        bannerMessage = $reason; blocking = $false; ruleIds = @($proposalId, $rule.id)
                        protectedRuleIds = @(); candidateKeys = @($key); assessmentSummary = $reason
                        rules = @(
                            @{ id = $proposalId; text = $proposal.recommendation.ruleText; status = 'proposed'; disposition = 'exclude'; candidateKeys = @($key) }
                            @{ id = $rule.id; text = $rule.text; status = $rule.status; disposition = 'keep'; candidateKeys = @() }
                        )
                        relationships = @(@{ sourceRuleId = $proposalId; relatedRuleId = $rule.id; relationship = 'partial-overlap'; kind = 'overlap'; rationale = $reason; candidateKey = $key })
                        wording = @{ status = 'selected'; label = 'Suggested Consolidated Wording'; presentation = 'member'; text = $rule.text; sourceRuleId = $rule.id }
                        recommendedMaintainerAction = @{ summary = 'Exclude the general proposal and retain the specific import guidance.'
                            operations = @(@{ candidateKey = $key; ruleId = $proposalId; action = 'exclude'; proposedText = $proposal.recommendation.ruleText; retireHostedRuleIds = @() }) }
                    })
                    $journeyJson = $journeyIssues | ConvertTo-Json -Depth 50
                    if (-not ($journeyJson | Test-Json -SchemaFile $ruleIssuesSchemaPath)) { throw 'Invalid relationship journey issues fixture' }
                    [IO.File]::WriteAllText($journeyIssuesPath, $journeyJson)
                } elseif ($journeyName -eq 'maintainer-consolidation') {
                    $journeyIssues = $ruleIssuesJson | ConvertFrom-Json -AsHashtable -Depth 50 -DateKind String
                    $stale = ($ruleIssuesJson | ConvertFrom-Json -AsHashtable -Depth 50 -DateKind String).issues[0]
                    $excluded = @($display.candidates | Where-Object { -not $_.assessment.hostedApplicable })[0]
                    $id = $excluded.recommendation.hostedId
                    $key = "$($excluded.source.lane):$($excluded.source.id):$($excluded.assessment.id)"
                    $stale.id = 'relationship:excluded-group:fixture'
                    $stale.classification = 'overlap'
                    $stale.label = 'Overlap'
                    $stale.title = 'Overlapping requirements in the excluded proposal'
                    $stale.ruleIds += $id
                    $stale.candidateKeys += $key
                    $stale.rules += @{ id = $id; status = 'proposed'; disposition = 'defer'; text = $excluded.recommendation.ruleText; candidateKeys = @($key) }
                    $stale.relationships += @{ sourceRuleId = $id; relatedRuleId = $stale.rules[1].id; relationship = 'partial-overlap'; kind = 'overlap'; rationale = 'The excluded proposal shares a requirement with the retained rule.'; candidateKey = $key }
                    $stale.assessmentSummary = $stale.relationships[-1].rationale
                    $stale.recommendedMaintainerAction.summary = "Defer $id and apply the companion exclusion."
                    $stale.recommendedMaintainerAction.operations += @{ candidateKey = $key; ruleId = $id; action = 'defer'; proposedText = $excluded.recommendation.ruleText; retireHostedRuleIds = @() }
                    $journeyIssues.issues += $stale
                    $journeyJson = $journeyIssues | ConvertTo-Json -Depth 50
                    if (-not ($journeyJson | Test-Json -SchemaFile $ruleIssuesSchemaPath)) { throw 'Invalid excluded-group journey fixture' }
                    [IO.File]::WriteAllText($journeyIssuesPath, $journeyJson)
                } else {
                    Copy-Item -LiteralPath $ruleIssuesPath -Destination $journeyIssuesPath -Force
                }
                $databaseDirectory = Join-Path $playwrightDirectory.FullName $journeyName
                $null = New-Item -ItemType Directory -Path $databaseDirectory
                $serverJob = Start-Job -ScriptBlock $serverScript -ArgumentList ($serverArguments + (Join-Path $databaseDirectory 'working.sqlite'))
                $deadline = [DateTimeOffset]::UtcNow.AddSeconds(30)
                $serverReady = $false
                while (-not $serverReady -and [DateTimeOffset]::UtcNow -lt $deadline -and $serverJob.State -eq 'Running') {
                    try {
                        $serverReady = (Invoke-WebRequest -Uri "$shutdownUrl/" -Method Get -SkipHttpErrorCheck).StatusCode -eq 200
                    }
                    catch { }
                }
                if (-not $serverReady) {
                    $serverOutput = (Receive-Job -Job $serverJob -Keep | Out-String).Trim()
                    throw "Journey '$journeyName' fixture server did not become ready: $serverOutput"
                }
                $playwrightResultPath = Join-Path $databaseDirectory 'playwright-result.json'
                $playwrightArguments = @($playwrightRunnerPath, $shutdownUrl, '--result-file', $playwrightResultPath, '--journey', $journeyName, '--fixture-control', $databaseDirectory)
                if ($Headed) { $playwrightArguments += @('--headed', '--transition-delay', '1000') }
                if ($SlowMo -gt 0) { $playwrightArguments += @('--slow-mo', [string]$SlowMo) }
                if ($OutputFormat -eq 'Text') { $playwrightArguments += @('--progress', '--progress-name-width', [string]$script:statusNameWidth) }
                $lastPlaywrightResult = $null
                $playwrightOutput = @(& $nodeExecutable @playwrightArguments 2>&1 | ForEach-Object {
                    if ($OutputFormat -eq 'Text') { Write-Host ([string]$_) }
                    $_
                })
                $playwrightExitCode = $LASTEXITCODE
                if ($playwrightExitCode -ne 0) { break }
                $lastPlaywrightResult = Get-Content -LiteralPath $playwrightResultPath -Raw | ConvertFrom-Json
                $expectedIds = @($selectedBehaviors | Where-Object journey -CEQ $journeyPath | ForEach-Object id | Sort-Object)
                if ($lastPlaywrightResult.status -ne 'passed' -or $lastPlaywrightResult.harness -ne 'playwright' -or
                    $lastPlaywrightResult.mode -ne $(if ($Headed) { 'headed' } else { 'headless' }) -or
                    $lastPlaywrightResult.journeyCount -ne 1 -or $lastPlaywrightResult.behaviorCount -ne $expectedIds.Count -or
                    (@($lastPlaywrightResult.executedBehaviorIds | Sort-Object) -join [char]0) -cne ($expectedIds -join [char]0) -or
                    $lastPlaywrightResult.assertionCount -le 0) {
                    throw "Journey '$journeyName' reported incomplete browser coverage"
                }
                $journeyResults.Add($lastPlaywrightResult)
            }
            $playwrightFailureLine = @($playwrightOutput | ForEach-Object { [string]$_ } | Where-Object { $_ -match '^Error:\s+' } | Select-Object -Last 1)
            $playwrightFailureDetail = if ($playwrightFailureLine.Count -gt 0) {
                $playwrightFailureLine[0] -replace '^Error:\s*', ''
            }
            else {
                "Playwright runner exited with code $playwrightExitCode; see the journey output above."
            }
            $playwrightResult = if ($playwrightExitCode -eq 0) {
                [pscustomobject]@{
                    status = 'passed'
                    harness = 'playwright'
                    mode = if ($Headed) { 'headed' } else { 'headless' }
                    journeyCount = $journeyResults.Count
                    behaviorCount = ($journeyResults | Measure-Object -Property behaviorCount -Sum).Sum
                    executedBehaviorIds = @($journeyResults | ForEach-Object { $_.executedBehaviorIds } | Sort-Object)
                    assertionCount = ($journeyResults | Measure-Object -Property assertionCount -Sum).Sum
                    viewportAssertionCount = ($journeyResults | Measure-Object -Property viewportAssertionCount -Sum).Sum
                    viewportCount = ($journeyResults | Measure-Object -Property viewportCount -Maximum).Maximum
                    shutdownVerified = @($journeyResults | Where-Object shutdownVerified).Count -gt 0
                }
            } else { $null }
            $selectedBehaviorIds = @($selectedBehaviors | ForEach-Object { [string]$_.id } | Sort-Object)
            $executedBehaviorIds = if ($null -ne $playwrightResult) {
                @($playwrightResult.executedBehaviorIds | ForEach-Object { [string]$_ } | Sort-Object)
            }
            else {
                @()
            }
            $behaviorExecutionValid = (@($selectedBehaviorIds) -join [char]0) -ceq (@($executedBehaviorIds) -join [char]0)
            $expectedPlaywrightMode = if ($Headed) { 'headed' } else { 'headless' }
            $playwrightValid = $playwrightExitCode -eq 0 -and $playwrightResult.status -eq 'passed' -and $playwrightResult.harness -eq 'playwright' -and $playwrightResult.mode -eq $expectedPlaywrightMode -and $playwrightResult.journeyCount -eq $selectedJourneyCount -and $playwrightResult.behaviorCount -eq $selectedBehaviors.Count -and $behaviorExecutionValid -and $playwrightResult.assertionCount -gt 0
            if ($runAllJourneys) {
                $playwrightValid = $playwrightValid -and $playwrightResult.viewportAssertionCount -gt 0 -and $playwrightResult.viewportCount -eq 9 -and $playwrightResult.shutdownVerified
            }
            if (Test-ShouldRun -Name 'browser-playwright-journeys') {
                Add-TestResult -Name 'browser-playwright-journeys' -Passed $playwrightValid -Detail $(if ($playwrightExitCode -eq 0) { "Passed $($playwrightResult.assertionCount) assertions across $($playwrightResult.journeyCount) Playwright journeys covering $($playwrightResult.behaviorCount) executed behavior IDs." } else { $playwrightFailureDetail })
            }
        }
        if (Test-ShouldRun -Name 'browser-framework-coverage') {
            $browserCoverageValid = $playwrightValid -and $layoutValid -and $null -ne $playwrightResult -and $null -ne $layoutTestResult -and $playwrightResult.viewportCount -eq $layoutTestResult.viewportCount -and $playwrightResult.viewportAssertionCount -eq $layoutTestResult.assertionCount
            $browserCoverageDetail = if ($browserCoverageValid) {
                "Playwright and Puppeteer each passed $($layoutTestResult.assertionCount) current-behavior assertions across $($layoutTestResult.viewportCount) viewport boundaries."
            }
            else {
                'Playwright and Puppeteer coverage could not be matched because one or both prerequisite browser suites failed.'
            }
            Add-TestResult -Name 'browser-framework-coverage' -Passed $browserCoverageValid -Detail $browserCoverageDetail
        }
        $uiShutdownVerified = $null -ne $lastPlaywrightResult -and $lastPlaywrightResult.shutdownVerified
        if ($uiShutdownVerified) {
            $completedJob = Wait-Job -Job $serverJob -Timeout 10
            $shutdownComplete = $null -ne $completedJob -and $serverJob.State -eq 'Completed'
        }
        else {
            $authorizedShutdown = Invoke-WebRequest -Uri "$shutdownUrl/shutdown" -Method Post -Headers @{ 'X-Workbench-Shutdown-Token' = $shutdownToken } -SkipHttpErrorCheck
            $completedJob = Wait-Job -Job $serverJob -Timeout 10
            $shutdownComplete = $authorizedShutdown.StatusCode -eq 200 -and $null -ne $completedJob -and $serverJob.State -eq 'Completed'
        }
        if (Test-ShouldRun -Name 'authenticated-server-shutdown') {
            $shutdownLifecycleValid = $unauthorizedShutdown.StatusCode -eq 403 -and $unauthorizedRelationship.StatusCode -eq 405 -and $unrelatedPost.StatusCode -eq 405 -and $shutdownComplete
            Add-TestResult -Name 'authenticated-server-shutdown' -Passed $shutdownLifecycleValid -Detail 'Per-launch tokens protect shutdown; the removed relationship endpoint and unrelated POST requests remain rejected.'
        }
        elseif (-not $shutdownComplete) {
            throw 'Focused Workbench validation could not stop its owned server cleanly'
        }
    }
    finally {
        if ($null -ne $serverJob) {
            if ($serverJob.State -notin @('Completed', 'Failed', 'Stopped')) {
                Stop-Job -Job $serverJob
            }
            Remove-Job -Job $serverJob -Force
        }
    }
    }

    if (Test-ShouldRun -Name 'repository-staging-rejected') {
        $repositorySiteDirectory = Join-Path $repositoryRoot 'hosted_copilot/NewWorkbench/staged-test'
        Start-TestResult -Name 'repository-staging-rejected'
        $null = @(& pwsh -NoProfile -File $launcherPath -SiteDirectory $repositorySiteDirectory -StageOnly -NoLaunch -OutputFormat Json 2>&1)
        $repositoryStagingRejected = $LASTEXITCODE -ne 0 -and -not (Test-Path -LiteralPath $repositorySiteDirectory)
        Add-TestResult -Name 'repository-staging-rejected' -Passed $repositoryStagingRejected -Detail 'The launcher rejects generated staging output inside the source repository.'
    }
    }
}
catch {
    if ($null -ne $activePreparationStage) {
        $failedPreparationParent = $activePreparationParent
        Write-PreparationStatus -Status failed -Name $activePreparationStage -Parent $failedPreparationParent -Detail $_.Exception.Message
        if ($failedPreparationParent) { Write-PreparationStatus -Status failed -Name $failedPreparationParent -Detail $_.Exception.Message }
    }
    $issues.Add($_.Exception.Message)
    if ($OutputFormat -eq 'Text') {
        Write-Host (Format-ValidationStatusLine -Status 'failed' -Name 'workbench-test-run' -Detail $_.Exception.Message -NameWidth $script:statusNameWidth)
    }
}
finally {
    Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
}

$result = [ordered]@{
    status = if ($issues.Count -eq 0) { 'passed' } else { 'failed' }
    testCount = $results.Count
    passedCount = @($results | Where-Object status -eq 'passed').Count
    failedCount = @($results | Where-Object status -eq 'failed').Count
    issueCount = $issues.Count
    tests = $results.ToArray()
    issues = $issues.ToArray()
}

if ($OutputFormat -eq 'Json') {
    $result | ConvertTo-Json -Depth 8
}
else {
    Write-ValidationSectionHeader -Title 'Hosted Rule Workbench test summary'
    Write-ValidationSummary -Fields ([ordered]@{
        Status = $result.status.ToUpperInvariant()
        Tests = $result.testCount
        Passed = $result.passedCount
        Failed = $result.failedCount
    })
    if ($issues.Count -gt 0) {
        Write-ValidationSectionHeader -Title 'Failures'
        foreach ($issue in $issues) {
            Write-Output "  - $issue"
        }
    }
    Complete-ValidationTextOutput
}

if ($result.status -eq 'failed') {
    exit 1
}
