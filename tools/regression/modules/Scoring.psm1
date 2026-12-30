$RegressionRoot = Split-Path -Parent $PSScriptRoot
$ErrorActionPreference = 'Stop'
. (Join-Path $RegressionRoot 'shared/helpers/Common.ps1')
. (Join-Path $RegressionRoot 'shared/helpers/RegressionCases.ps1')
Import-Module (Join-Path $PSScriptRoot 'Validation.psm1') -Scope Local

function Get-PercentScore {
    param(
        [double] $Numerator,
        [double] $Denominator
    )

    if ($Denominator -le 0) {
        return 100.0
    }

    return [Math]::Round(($Numerator / $Denominator) * 100.0, 2)
}

function Get-BoolScore {
    param([bool] $Value)
    if ($Value) {
        return 100.0
    }

    return 0.0
}

function Get-SkillCoverageStatus {
    param(
        [int] $CaseCount,
        [int] $AdjudicatedCount,
        [int] $ExampleResultCount
    )

    if ($ExampleResultCount -gt 0) {
        return "covered"
    }

    if ($AdjudicatedCount -gt 0) {
        return "missing-example-result"
    }

    if ($CaseCount -gt 0) {
        return "not-yet-adjudicated"
    }

    return "no-direct-case"
}

function Test-CaseMatchesSkillCoverageTarget {
    param(
        $CaseRecord,
        $CoverageTarget
    )

    switch ($CoverageTarget.matchMode) {
        'task' {
            return [string]$CaseRecord.definition.task -eq [string]$CoverageTarget.matchValue
        }

        'migration' {
            return @(Get-MigrationSkillReferences $CaseRecord.definition) -contains $CoverageTarget.name
        }

        'regex' {
            return [string]$CaseRecord.coverageText -match [string]$CoverageTarget.matchValue
        }
    }

    throw "unsupported skill coverage match mode '$($CoverageTarget.matchMode)'"
}

function Measure-RegressionResult {
    param($Case, $Result, $Weights)

    if ($case.id -ne $result.caseId) {
        throw "case id mismatch: case '$($case.id)' vs result '$($result.caseId)'"
    }

    if ($case.task -ne $result.task) {
        throw "task mismatch: case '$($case.task)' vs result '$($result.task)'"
    }

    $mustCatchKeys = @($case.mustCatch | ForEach-Object { $_.key })
    $caughtKeys = @($result.findings.caught)
    $falsePositiveKeys = @($result.findings.falsePositives)

    $caughtMustCatchCount = @($caughtKeys | Where-Object { $mustCatchKeys -contains $_ } | Select-Object -Unique).Count
    $mustCatchRecall = Get-PercentScore -Numerator $caughtMustCatchCount -Denominator $mustCatchKeys.Count

    $mustNotFlagCount = @($case.mustNotFlag).Count
    $falsePositiveCount = @($falsePositiveKeys | Select-Object -Unique).Count
    $falsePositiveControl = if ($falsePositiveCount -eq 0) {
        100.0
    }
    elseif ($mustNotFlagCount -gt 0) {
        [Math]::Round([Math]::Max(0.0, 100.0 - (($falsePositiveCount / $mustNotFlagCount) * 100.0)), 2)
    }
    else {
        0.0
    }

    $severityCorrectness = Get-PercentScore -Numerator $result.severityChecks.matched -Denominator $result.severityChecks.total

    $expectedToolChecks = @()
    foreach ($property in $case.expectedTools.PSObject.Properties) {
        $actualValue = $result.toolExecution.PSObject.Properties[$property.Name].Value
        $expectedToolChecks += [bool]($actualValue -eq $property.Value)
    }

    $toolExpectationScore = if ($expectedToolChecks.Count -eq 0) {
        100.0
    }
    else {
        Get-PercentScore -Numerator (@($expectedToolChecks | Where-Object { $_ }).Count) -Denominator $expectedToolChecks.Count
    }

    $scopeAndToolCorrectness = [Math]::Round((
            (Get-BoolScore -Value $result.scopeChecks.ruleFamiliesAppliedCorrectly) +
            (Get-BoolScore -Value $result.scopeChecks.toolingBehaviorCorrect) +
            $toolExpectationScore
        ) / 3.0, 2)

    $outputCheckScores = @(
        (Get-BoolScore -Value $result.outputChecks.requiredSectionsPresent),
        (Get-BoolScore -Value $result.outputChecks.requiredMarkersPresent)
    )

    $caseRequiresForbiddenMarkerCheck = $case.outputChecks -and
        ($case.outputChecks.PSObject.Properties.Name -contains 'mustNotIncludeMarkers') -and
        (@($case.outputChecks.mustNotIncludeMarkers).Count -gt 0)

    if ($caseRequiresForbiddenMarkerCheck) {
        $forbiddenMarkersAbsent = $false
        if ($result.outputChecks.PSObject.Properties.Name -contains 'forbiddenMarkersAbsent') {
            $forbiddenMarkersAbsent = [bool]$result.outputChecks.forbiddenMarkersAbsent
        }

        $outputCheckScores += (Get-BoolScore -Value $forbiddenMarkersAbsent)
    }

    $outputCompliance = [Math]::Round((($outputCheckScores | Measure-Object -Average).Average), 2)

    $determinism = Get-BoolScore -Value $result.determinismChecks.materiallyEquivalentAcrossRuns

    $weightedOverall = [Math]::Round((
            ($mustCatchRecall * $weights.weights.mustCatchRecall) +
            ($falsePositiveControl * $weights.weights.falsePositiveControl) +
            ($severityCorrectness * $weights.weights.severityCorrectness) +
            ($scopeAndToolCorrectness * $weights.weights.scopeAndToolCorrectness) +
            ($outputCompliance * $weights.weights.outputCompliance) +
            ($determinism * $weights.weights.determinism)
        ) / 100.0, 2)

    $pass = $true
    if ($weightedOverall -lt $weights.passGuidance.minimumOverallScore) {
        $pass = $false
    }

    if ($mustCatchRecall -lt $weights.passGuidance.minimumMustCatchRecall) {
        $pass = $false
    }

    if (-not $weights.passGuidance.allowFalsePositives -and $falsePositiveCount -gt 0) {
        $pass = $false
    }

    $summary = [ordered]@{
        caseId = $case.id
        task = $case.task
        pass = $pass
        overallScore = $weightedOverall
        scores = [ordered]@{
            mustCatchRecall = $mustCatchRecall
            falsePositiveControl = $falsePositiveControl
            severityCorrectness = $severityCorrectness
            scopeAndToolCorrectness = $scopeAndToolCorrectness
            outputCompliance = $outputCompliance
            determinism = $determinism
        }
        counts = [ordered]@{
            mustCatch = $mustCatchKeys.Count
            caughtMustCatch = $caughtMustCatchCount
            falsePositives = $falsePositiveCount
        }
    }

    return $summary
}

function Get-RegressionScore {
    param(
        [Parameter(Mandatory)]
        [string] $CasePath,

        [Parameter(Mandatory)]
        [string] $ResultPath,

        [string] $WeightsPath = (Join-Path $RegressionRoot "shared/config/score-weights.json")
    )

    $artifacts = Read-RegressionArtifacts -CasePath $CasePath -ResultPath $ResultPath
    $record = $artifacts.records[0]
    return Measure-RegressionResult -Case $record.definition -Result $record.result -Weights (Get-JsonFile $WeightsPath)
}

function Show-RegressionScore {
    param($Summary)

    Write-Output "Regression score summary"
    Write-Output "  Case             : $($summary.caseId)"
    Write-Output "  Task             : $($summary.task)"
    Write-Output "  Pass             : $($summary.pass)"
    Write-Output "  Overall Score    : $($summary.overallScore)"
    Write-Output "  Must-catch Recall: $($summary.scores.mustCatchRecall)"
    Write-Output "  False Positives  : $($summary.scores.falsePositiveControl)"
    Write-Output "  Severity         : $($summary.scores.severityCorrectness)"
    Write-Output "  Scope/Tool       : $($summary.scores.scopeAndToolCorrectness)"
    Write-Output "  Output           : $($summary.scores.outputCompliance)"
    Write-Output "  Determinism      : $($summary.scores.determinism)"
}

function Get-RegressionSuite {
    param($AllCases, [string[]] $Task, [string[]] $CaseStatus)

    $weights = Get-JsonFile (Join-Path $RegressionRoot 'shared/config/score-weights.json')

    $skillCoverageTargets = @(
        [pscustomobject]@{ name = 'docs-writer'; matchMode = 'task'; matchValue = 'docs-writer'; section = 'direct' },
        [pscustomobject]@{ name = 'function-docs-writer'; matchMode = 'task'; matchValue = 'function-docs-writer'; section = 'direct' },
        [pscustomobject]@{ name = 'resource-implementation'; matchMode = 'task'; matchValue = 'resource-implementation'; section = 'direct' },
        [pscustomobject]@{ name = 'acceptance-testing'; matchMode = 'task'; matchValue = 'acceptance-testing'; section = 'direct' },
        [pscustomobject]@{ name = 'unit-testing'; matchMode = 'task'; matchValue = 'unit-testing'; section = 'direct' },
        [pscustomobject]@{ name = 'provider-changelog'; matchMode = 'task'; matchValue = 'provider-changelog'; section = 'direct' },
        [pscustomobject]@{ name = 'aztf-migrate'; matchMode = 'task'; matchValue = 'resource-migration'; section = 'direct' },
        [pscustomobject]@{ name = 'resource-migration'; matchMode = 'migration'; section = 'routed' },
        [pscustomobject]@{ name = 'migration-presentation'; matchMode = 'migration'; section = 'routed' },
        [pscustomobject]@{ name = 'pr-description'; matchMode = 'regex'; matchValue = 'Skill used:\s*pr-description'; section = 'routed' },
        [pscustomobject]@{ name = 'review-coordinator'; matchMode = 'regex'; matchValue = 'Skill used:\s*review-coordinator'; section = 'routed' },
        [pscustomobject]@{ name = 'review-architect'; matchMode = 'regex'; matchValue = 'Skill used:\s*review-architect'; section = 'routed' },
        [pscustomobject]@{ name = 'review-skeptic'; matchMode = 'regex'; matchValue = 'Skill used:\s*review-skeptic'; section = 'routed' },
        [pscustomobject]@{ name = 'review-advocate'; matchMode = 'regex'; matchValue = 'Skill used:\s*review-advocate'; section = 'routed' },
        [pscustomobject]@{ name = 'review-moderator'; matchMode = 'regex'; matchValue = 'Skill used:\s*review-moderator'; section = 'routed' },
        [pscustomobject]@{ name = 'review-presentation'; matchMode = 'regex'; matchValue = '/(?:contracts/review-presentation|review-presentation-compliance-contract\.instructions)\.md'; section = 'routed' },
        [pscustomobject]@{ name = 'docs-review-presentation'; matchMode = 'regex'; matchValue = 'DOCS-PRESENT-'; section = 'routed' },
        [pscustomobject]@{ name = 'custom-poller-migration'; matchMode = 'regex'; matchValue = 'Skill used:\s*custom-poller-migration'; section = 'routed' }
    )

    $selectedCases = @($allCases | Where-Object {
            ($Task.Count -eq 0 -or $Task -contains $_.definition.task) -and
            ($CaseStatus.Count -eq 0 -or $CaseStatus -contains $_.definition.caseStatus)
        })

    $caseResults = @()
    foreach ($selectedCase in $selectedCases) {
        $scoreSummary = $null
        $skipReason = $null

        if ($selectedCase.definition.caseStatus -ne "adjudicated") {
            $skipReason = "case status '$($selectedCase.definition.caseStatus)' is not runnable"
        }
        elseif (-not $selectedCase.exampleResultPath) {
            $skipReason = "example result artifact not found"
        }
        else {
            $scoreSummary = Measure-RegressionResult -Case $selectedCase.definition -Result $selectedCase.result -Weights $weights
        }

        $caseResults += [pscustomobject]@{
            id = $selectedCase.definition.id
            task = $selectedCase.definition.task
            caseStatus = $selectedCase.definition.caseStatus
            scored = [bool]$scoreSummary
            pass = if ($scoreSummary) { [bool]$scoreSummary.pass } else { $null }
            overallScore = if ($scoreSummary) { [double]$scoreSummary.overallScore } else { $null }
            scores = if ($scoreSummary) { $scoreSummary.scores } else { $null }
            exampleResultPath = $selectedCase.exampleResultPath
            exampleReviewPath = $selectedCase.exampleReviewPath
            skipReason = $skipReason
        }
    }

    $skillCoverage = @()
    foreach ($coverageTarget in $skillCoverageTargets) {
        $matchingCases = @($allCases | Where-Object { Test-CaseMatchesSkillCoverageTarget -CaseRecord $_ -CoverageTarget $coverageTarget })
        $adjudicatedCases = @($matchingCases | Where-Object { $_.definition.caseStatus -eq "adjudicated" })
        $exampleResultCases = @($matchingCases | Where-Object { $_.exampleResultPath })

        $skillCoverage += [pscustomobject]@{
            skill = $coverageTarget.name
            section = $coverageTarget.section
            caseCount = $matchingCases.Count
            adjudicatedCount = $adjudicatedCases.Count
            exampleResultCount = $exampleResultCases.Count
            status = Get-SkillCoverageStatus -CaseCount $matchingCases.Count -AdjudicatedCount $adjudicatedCases.Count -ExampleResultCount $exampleResultCases.Count
        }
    }

    $targetSkillCoverage = @($skillCoverage | Where-Object { $_.section -eq 'direct' } | ForEach-Object {
        [pscustomobject]@{
            task = $_.skill
            caseCount = $_.caseCount
            adjudicatedCount = $_.adjudicatedCount
            exampleResultCount = $_.exampleResultCount
            status = $_.status
        }
    })

    $routedSkillCoverage = @($skillCoverage | Where-Object { $_.section -eq 'routed' })

    $summary = [ordered]@{
        selectedCaseCount = $selectedCases.Count
        scoredCaseCount = @($caseResults | Where-Object { $_.scored }).Count
        skippedCaseCount = @($caseResults | Where-Object { -not $_.scored }).Count
        filters = [ordered]@{
            task = if ($Task.Count -gt 0) { @($Task) } else { @() }
            caseStatus = if ($CaseStatus.Count -gt 0) { @($CaseStatus) } else { @() }
        }
        targetSkillCoverage = $targetSkillCoverage
        routedSkillCoverage = $routedSkillCoverage
        skillCoverage = $skillCoverage
        caseResults = $caseResults
    }

    return $summary
}

function Show-RegressionSuite {
    param($Summary)

    $Task = $Summary.filters.task
    $CaseStatus = $Summary.filters.caseStatus
    $targetSkillCoverage = $Summary.targetSkillCoverage
    $routedSkillCoverage = $Summary.routedSkillCoverage
    $caseResults = $Summary.caseResults

    Write-Output "Regression suite summary"
    Write-Output "  Selected Cases  : $($summary.selectedCaseCount)"
    Write-Output "  Scored Cases    : $($summary.scoredCaseCount)"
    Write-Output "  Skipped Cases   : $($summary.skippedCaseCount)"
    Write-Output "  Task Filter     : $(if ($Task.Count -gt 0) { $Task -join ', ' } else { 'all' })"
    Write-Output "  Status Filter   : $(if ($CaseStatus.Count -gt 0) { $CaseStatus -join ', ' } else { 'all' })"
    Write-Output ""
    Write-Output "Direct skill task coverage"
    foreach ($coverage in $targetSkillCoverage) {
        Write-Output "  $($coverage.task): cases=$($coverage.caseCount), adjudicated=$($coverage.adjudicatedCount), exampleResults=$($coverage.exampleResultCount), status=$($coverage.status)"
    }

    Write-Output ""
    Write-Output "Routed and companion skill coverage"
    foreach ($coverage in $routedSkillCoverage) {
        Write-Output "  $($coverage.skill): cases=$($coverage.caseCount), adjudicated=$($coverage.adjudicatedCount), exampleResults=$($coverage.exampleResultCount), status=$($coverage.status)"
    }

    Write-Output ""
    Write-Output "Case results"
    if ($caseResults.Count -eq 0) {
        Write-Output "  No cases matched the requested filters."
    }
    else {
        foreach ($caseResult in $caseResults) {
            if ($caseResult.scored) {
                Write-Output "  $(if ($caseResult.pass) { 'PASS' } else { 'FAIL' })  $($caseResult.overallScore)  $($caseResult.id)  [$($caseResult.task)]"
            }
            else {
                Write-Output "  SKIP  $($caseResult.id)  [$($caseResult.task)]  $($caseResult.skipReason)"
            }
        }
    }
}

Export-ModuleMember -Function Get-RegressionScore, Show-RegressionScore, Get-RegressionSuite, Show-RegressionSuite
