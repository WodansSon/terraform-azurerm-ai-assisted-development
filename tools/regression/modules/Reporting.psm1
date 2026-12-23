$RegressionRoot = Split-Path -Parent $PSScriptRoot
$ErrorActionPreference = 'Stop'
. (Join-Path $RegressionRoot 'shared/helpers/Common.ps1')
. (Join-Path $RegressionRoot 'shared/helpers/RegressionPaths.ps1')
Import-Module (Join-Path $PSScriptRoot 'Validation.psm1') -Scope Local
Import-Module (Join-Path $PSScriptRoot 'Scoring.psm1') -Scope Local

function Get-SnapshotFiles {
    param([string] $HistoryDirectory)

    if (-not (Test-Path -LiteralPath $HistoryDirectory)) {
        return @()
    }

    return @(Get-ChildItem -LiteralPath $HistoryDirectory -File -Recurse -Filter *.json | Sort-Object Name)
}

function Convert-ToCaseResultMap {
    param($CaseResults)

    $map = @{}
    foreach ($caseResult in @($CaseResults)) {
        $map[$caseResult.id] = $caseResult
    }

    return $map
}

function Format-HarnessStatusLine {
    param(
        [Parameter(Mandatory = $true)]
        [string] $Status,

        [Parameter(Mandatory = $true)]
        [string] $Name,

        [Parameter(Mandatory = $true)]
        [string] $Detail
    )

    $statusLabel = "[{0}]" -f $Status.ToUpperInvariant()

    return ("{0,-11}{1,-52}: {2}" -f $statusLabel, $Name, $Detail)
}

function Invoke-HarnessStage {
    param(
        [Parameter(Mandatory = $true)]
        [string] $Name,

        [Parameter(Mandatory = $true)]
        [scriptblock] $Command
    )

    if ($Output -eq "text") {
        Write-Host (Format-HarnessStatusLine -Status "running" -Name ("regression-harness/{0}" -f $Name) -Detail "IN PROGRESS")
    }

    $started = Get-Date

    try {
        $result = & $Command
    }
    catch {
        if ($Output -eq "text") {
            $durationSeconds = [Math]::Round(((Get-Date) - $started).TotalSeconds, 2)
            Write-Host (Format-HarnessStatusLine -Status "failed" -Name ("regression-harness/{0}" -f $Name) -Detail ("{0}s" -f $durationSeconds))
        }

        throw
    }

    if ($Output -eq "text") {
        $durationSeconds = [Math]::Round(((Get-Date) - $started).TotalSeconds, 2)
        Write-Host (Format-HarnessStatusLine -Status "passed" -Name ("regression-harness/{0}" -f $Name) -Detail ("{0}s" -f $durationSeconds))
    }

    return $result
}

function Write-RegressionSnapshot {
    param($SuiteSummary, [string] $HistoryDirectory = (Join-Path $RegressionRoot 'results/history'), [string] $OutputPath)

    $repoRoot = Split-Path -Parent (Split-Path -Parent $RegressionRoot)

    $repositorySnapshot = Get-RepositorySnapshot -RepoRoot $repoRoot

    $scoredCases = @($suiteSummary.caseResults | Where-Object { $_.scored })
    $passCount = @($scoredCases | Where-Object { $_.pass }).Count
    $failCount = @($scoredCases | Where-Object { -not $_.pass }).Count
    $scoreValues = @($scoredCases | ForEach-Object { [double]$_.overallScore })
    $averageOverallScore = if ($scoreValues.Count -gt 0) { [Math]::Round((($scoreValues | Measure-Object -Average).Average), 2) } else { 0.0 }
    $minimumOverallScore = if ($scoreValues.Count -gt 0) { [Math]::Round((($scoreValues | Measure-Object -Minimum).Minimum), 2) } else { 0.0 }
    $maximumOverallScore = if ($scoreValues.Count -gt 0) { [Math]::Round((($scoreValues | Measure-Object -Maximum).Maximum), 2) } else { 0.0 }
    $passRate = if ($scoredCases.Count -gt 0) { [Math]::Round(($passCount / $scoredCases.Count) * 100.0, 2) } else { 0.0 }
    $coveredSkillCount = @($suiteSummary.skillCoverage | Where-Object { $_.status -eq "covered" }).Count

    $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $commitSuffix = if (-not [string]::IsNullOrWhiteSpace($repositorySnapshot.headCommit)) {
        $repositorySnapshot.headCommit.Substring(0, [Math]::Min(8, $repositorySnapshot.headCommit.Length))
    }
    else {
        "local"
    }
    $snapshotId = "$timestamp-$commitSuffix"

    $archive = [string]::IsNullOrWhiteSpace($OutputPath)
    if ($archive) {
        $OutputPath = Get-RegressionSnapshotPath -HistoryDirectory $HistoryDirectory -SnapshotId $snapshotId
    }
    $outputDirectory = Split-Path -Parent $OutputPath
    if ($outputDirectory) {
        Initialize-Directory -Path $outputDirectory
    }

    $snapshot = [ordered]@{
        version = 1
        snapshotId = $snapshotId
        createdUtc = [DateTime]::UtcNow.ToString("o")
        repositorySnapshot = $repositorySnapshot
        filters = [ordered]@{
            task = @($SuiteSummary.filters.task)
            caseStatus = @($SuiteSummary.filters.caseStatus)
        }
        metrics = [ordered]@{
            selectedCaseCount = [int]$suiteSummary.selectedCaseCount
            scoredCaseCount = [int]$suiteSummary.scoredCaseCount
            passCount = $passCount
            failCount = $failCount
            skippedCaseCount = [int]$suiteSummary.skippedCaseCount
            passRate = $passRate
            averageOverallScore = $averageOverallScore
            minimumOverallScore = $minimumOverallScore
            maximumOverallScore = $maximumOverallScore
            coveredSkillCount = $coveredSkillCount
        }
        suite = $suiteSummary
    }

    $content = $snapshot | ConvertTo-Json -Depth 20
    $schemaPath = Join-Path $RegressionRoot "shared/schema/history-snapshot.schema.json"
    $isValid = $content | Test-Json -SchemaFile $schemaPath
    if (-not $isValid) {
        throw "generated regression history snapshot failed schema validation: $OutputPath"
    }
    if ($archive) {
        New-Item -Path $OutputPath -ItemType File -Value ($content + [Environment]::NewLine) | Out-Null
    }
    else {
        Set-Content -LiteralPath $OutputPath -Value $content
    }

    return $snapshot
}

function Show-RegressionSnapshot {
    param($Snapshot, $OutputPath, [string] $HistoryDirectory = (Join-Path $RegressionRoot 'results/history'))
    $snapshotId = $Snapshot.snapshotId
    if (-not $OutputPath) {
        $OutputPath = Get-RegressionSnapshotPath -HistoryDirectory $HistoryDirectory -SnapshotId $snapshotId
    }

    Write-Output "Regression history snapshot created"
    Write-Output "  Snapshot ID      : $snapshotId"
    Write-Output "  Output Path      : $OutputPath"
    Write-Output "  Selected Cases   : $($snapshot.metrics.selectedCaseCount)"
    Write-Output "  Scored Cases     : $($snapshot.metrics.scoredCaseCount)"
    Write-Output "  Pass Count       : $($snapshot.metrics.passCount)"
    Write-Output "  Fail Count       : $($snapshot.metrics.failCount)"
    Write-Output "  Average Score    : $($snapshot.metrics.averageOverallScore)"
}

function Get-RegressionHistory {
    param(
        [string] $HistoryDirectory = (Join-Path $RegressionRoot "results/history"),

        [int] $Latest = 10
    )

    $snapshotFiles = Get-SnapshotFiles -HistoryDirectory $HistoryDirectory
    if ($snapshotFiles.Count -eq 0) {
        throw "no regression history snapshots found under $HistoryDirectory"
    }

    $schemaPath = Join-Path $RegressionRoot "shared/schema/history-snapshot.schema.json"
    $snapshots = @()
    $invalidSnapshots = @()
    foreach ($snapshotFile in $snapshotFiles) {
        $content = Get-Content -LiteralPath $snapshotFile.FullName -Raw
        try {
            $isValid = $content | Test-Json -SchemaFile $schemaPath -ErrorAction Stop
            if (-not $isValid) {
                $invalidSnapshots += [pscustomobject]@{
                    path = $snapshotFile.FullName
                    reason = 'schema validation returned false'
                }
                continue
            }
        }
        catch {
            $invalidSnapshots += [pscustomobject]@{
                path = $snapshotFile.FullName
                reason = $_.Exception.Message
            }
            continue
        }

        $snapshot = $content | ConvertFrom-Json
        $snapshots += [pscustomobject]@{
            path = $snapshotFile.FullName
            data = $snapshot
        }
    }

    if ($snapshots.Count -eq 0) {
        throw "no valid regression history snapshots found under $HistoryDirectory"
    }

    $orderedSnapshots = @($snapshots | Sort-Object { [DateTime]$_.data.createdUtc })
    $windowSnapshots = if ($Latest -gt 0 -and $orderedSnapshots.Count -gt $Latest) {
        @($orderedSnapshots | Select-Object -Last $Latest)
    }
    else {
        $orderedSnapshots
    }

    $latestSnapshot = $windowSnapshots[-1]
    $previousSnapshot = if ($windowSnapshots.Count -gt 1) { $windowSnapshots[-2] } else { $null }

    $regressions = @()
    $improvements = @()
    $selection = $null

    if ($previousSnapshot) {
        $previousCaseResults = Convert-ToCaseResultMap -CaseResults $previousSnapshot.data.suite.caseResults
        $latestCaseResults = Convert-ToCaseResultMap -CaseResults $latestSnapshot.data.suite.caseResults
        $selection = [ordered]@{
            added = @($latestCaseResults.Keys | Where-Object { -not $previousCaseResults.ContainsKey($_) } | Sort-Object)
            removed = @($previousCaseResults.Keys | Where-Object { -not $latestCaseResults.ContainsKey($_) } | Sort-Object)
            compared = 0
        }

        $caseIds = @($previousCaseResults.Keys + $latestCaseResults.Keys | Sort-Object -Unique)
        foreach ($caseId in $caseIds) {
            if (-not $previousCaseResults.ContainsKey($caseId) -or -not $latestCaseResults.ContainsKey($caseId)) {
                continue
            }

            $previousCase = $previousCaseResults[$caseId]
            $latestCase = $latestCaseResults[$caseId]
            $previousScore = if ($null -ne $previousCase.overallScore) { [double]$previousCase.overallScore } else { 0.0 }
            $latestScore = if ($null -ne $latestCase.overallScore) { [double]$latestCase.overallScore } else { 0.0 }
            $delta = [Math]::Round(($latestScore - $previousScore), 2)

            if ($previousCase.scored -and $latestCase.scored) {
                $selection.compared++
                if (($previousCase.pass -and -not $latestCase.pass) -or $delta -lt 0) {
                    $regressions += [pscustomobject]@{
                        caseId = $caseId
                        previousPass = [bool]$previousCase.pass
                        latestPass = [bool]$latestCase.pass
                        previousScore = $previousScore
                        latestScore = $latestScore
                        delta = $delta
                    }
                }
                elseif ((-not $previousCase.pass -and $latestCase.pass) -or $delta -gt 0) {
                    $improvements += [pscustomobject]@{
                        caseId = $caseId
                        previousPass = [bool]$previousCase.pass
                        latestPass = [bool]$latestCase.pass
                        previousScore = $previousScore
                        latestScore = $latestScore
                        delta = $delta
                    }
                }
            }
        }
    }

    $summary = [ordered]@{
        snapshotCount = $orderedSnapshots.Count
        invalidSnapshotCount = $invalidSnapshots.Count
        windowCount = $windowSnapshots.Count
        latestSnapshot = [ordered]@{
            snapshotId = $latestSnapshot.data.snapshotId
            createdUtc = $latestSnapshot.data.createdUtc
            filters = $latestSnapshot.data.filters
            headBranch = $latestSnapshot.data.repositorySnapshot.headBranch
            headCommit = $latestSnapshot.data.repositorySnapshot.headCommit
            metrics = $latestSnapshot.data.metrics
        }
        previousSnapshot = if ($previousSnapshot) {
            [ordered]@{
                snapshotId = $previousSnapshot.data.snapshotId
                createdUtc = $previousSnapshot.data.createdUtc
                filters = $previousSnapshot.data.filters
                headBranch = $previousSnapshot.data.repositorySnapshot.headBranch
                headCommit = $previousSnapshot.data.repositorySnapshot.headCommit
                metrics = $previousSnapshot.data.metrics
            }
        }
        else {
            $null
        }
        deltas = if ($previousSnapshot) {
            [ordered]@{
                averageOverallScore = [Math]::Round(([double]$latestSnapshot.data.metrics.averageOverallScore - [double]$previousSnapshot.data.metrics.averageOverallScore), 2)
                passRate = [Math]::Round(([double]$latestSnapshot.data.metrics.passRate - [double]$previousSnapshot.data.metrics.passRate), 2)
                selectedCaseCount = [int]$latestSnapshot.data.metrics.selectedCaseCount - [int]$previousSnapshot.data.metrics.selectedCaseCount
            }
        }
        else {
            $null
        }
        selection = $selection
        regressions = $regressions
        improvements = $improvements
        latestCoverage = $latestSnapshot.data.suite.targetSkillCoverage
        invalidSnapshots = $invalidSnapshots
    }

    return $summary
}

function Show-RegressionHistory {
    param($Summary)

    Write-Output "Regression history summary"
    Write-Output "  Snapshot Count   : $($summary.snapshotCount)"
    Write-Output "  Invalid Snapshots: $($summary.invalidSnapshotCount)"
    Write-Output "  Window Count     : $($summary.windowCount)"
    Write-Output "  Latest Snapshot  : $($summary.latestSnapshot.snapshotId)"
    Write-Output "  Latest Avg Score : $($summary.latestSnapshot.metrics.averageOverallScore)"
    Write-Output "  Latest Pass Rate : $($summary.latestSnapshot.metrics.passRate)"
    if ($summary.previousSnapshot) {
        Write-Output "  Previous Snapshot: $($summary.previousSnapshot.snapshotId)"
        Write-Output "  Avg Score Delta  : $($summary.deltas.averageOverallScore)"
        Write-Output "  Pass Rate Delta  : $($summary.deltas.passRate)"
        Write-Output "  Added to selection: $($summary.selection.added.Count)"
        Write-Output "  Left selection    : $($summary.selection.removed.Count)"
        Write-Output "  Scored in both    : $($summary.selection.compared)"
    }
    else {
        Write-Output "  Previous Snapshot: none"
    }

    Write-Output ""
    Write-Output "Regressions"
    if ($summary.regressions.Count -eq 0) {
        Write-Output "  None"
    }
    else {
        foreach ($regression in $summary.regressions) {
            Write-Output "  $($regression.caseId): $($regression.previousScore) -> $($regression.latestScore)"
        }
    }

    Write-Output ""
    Write-Output "Improvements"
    if ($summary.improvements.Count -eq 0) {
        Write-Output "  None"
    }
    else {
        foreach ($improvement in $summary.improvements) {
            Write-Output "  $($improvement.caseId): $($improvement.previousScore) -> $($improvement.latestScore)"
        }
    }

    Write-Output ""
    Write-Output "Invalid Snapshots"
    if ($summary.invalidSnapshots.Count -eq 0) {
        Write-Output "  None"
    }
    else {
        foreach ($invalidSnapshot in $summary.invalidSnapshots) {
            Write-Output "  $($invalidSnapshot.path): $($invalidSnapshot.reason)"
        }
    }
}

function Write-RegressionProvenance {
    param($Records, [string[]] $Task, [string[]] $CaseStatus, [string] $JsonOutputPath, [string] $MarkdownOutputPath)


    $cases = @()
    foreach ($record in $Records) {
        $case = $record.definition
        if ($Task.Count -gt 0 -and $Task -notcontains [string]$case.task) {
            continue
        }
        if ($CaseStatus.Count -gt 0 -and $CaseStatus -notcontains [string]$case.caseStatus) {
            continue
        }

        $cases += [pscustomobject]@{
            id = [string]$case.id
            title = [string]$case.title
            task = [string]$case.task
            caseStatus = [string]$case.caseStatus
            originKind = [string]$case.provenance.originKind
            originSummary = [string]$case.provenance.originSummary
            whyItMattered = [string]$case.provenance.whyItMattered
            genericCondition = [string]$case.provenance.genericCondition
            notes = [string]$case.provenance.notes
            casePath = $record.casePath
        }
    }

    $originKindSummary = @(
        $cases |
            Group-Object -Property originKind |
            Sort-Object Name |
            ForEach-Object {
                [pscustomobject]@{
                    originKind = [string]$_.Name
                    caseCount = $_.Count
                }
            }
    )

    $taskSummary = @(
        $cases |
            Group-Object -Property task |
            Sort-Object Name |
            ForEach-Object {
                [pscustomobject]@{
                    task = [string]$_.Name
                    caseCount = $_.Count
                }
            }
    )

    $report = [ordered]@{
        generatedUtc = [DateTime]::UtcNow.ToString("o")
        filters = [ordered]@{
            task = @($Task)
            caseStatus = @($CaseStatus)
        }
        summary = [ordered]@{
            caseCount = $cases.Count
            originKinds = $originKindSummary
            tasks = $taskSummary
        }
        cases = @($cases)
    }

    if (-not [string]::IsNullOrWhiteSpace($JsonOutputPath)) {
        $jsonDirectory = Split-Path -Parent $JsonOutputPath
        if ($jsonDirectory) { Initialize-Directory -Path $jsonDirectory }
        $report | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $JsonOutputPath
    }

    if (-not [string]::IsNullOrWhiteSpace($MarkdownOutputPath)) {
        $markdownDirectory = Split-Path -Parent $MarkdownOutputPath
        if ($markdownDirectory) { Initialize-Directory -Path $markdownDirectory }

        $markdownLines = @(
            '# Regression Provenance Report',
            '',
            ('Generated: {0}' -f $report.generatedUtc),
            '',
            '## Summary',
            '',
            ('- Cases: {0}' -f $report.summary.caseCount),
            ('- Task Filter: {0}' -f $(if ($Task.Count -gt 0) { $Task -join ', ' } else { 'all' })),
            ('- Status Filter: {0}' -f $(if ($CaseStatus.Count -gt 0) { $CaseStatus -join ', ' } else { 'all' })),
            '',
            '## Origin Kinds',
            ''
        )

        foreach ($origin in $report.summary.originKinds) {
            $markdownLines += ('- `{0}`: {1}' -f $origin.originKind, $origin.caseCount)
        }

        $markdownLines += @(
            '',
            '## Cases',
            ''
        )

        foreach ($case in $report.cases) {
            $markdownLines += @(
                ('### {0}' -f $case.id),
                '',
                ('- Title: {0}' -f $case.title),
                ('- Task: `{0}`' -f $case.task),
                ('- Status: `{0}`' -f $case.caseStatus),
                ('- Origin Kind: `{0}`' -f $case.originKind),
                ('- Origin Summary: {0}' -f $case.originSummary),
                ('- Why It Mattered: {0}' -f $case.whyItMattered),
                ('- Generic Condition: {0}' -f $case.genericCondition)
            )

            if (-not [string]::IsNullOrWhiteSpace($case.notes)) {
                $markdownLines += ('- Notes: {0}' -f $case.notes)
            }

            $markdownLines += ''
        }

        $markdownLines | Set-Content -LiteralPath $MarkdownOutputPath
    }

    return $report
}

function Show-RegressionProvenance {
    param($Report, $JsonOutputPath, $MarkdownOutputPath)

    Write-Output 'Regression provenance report generated'
    Write-Output "  Cases Included   : $($report.summary.caseCount)"
    if (-not [string]::IsNullOrWhiteSpace($JsonOutputPath)) {
        Write-Output "  JSON Output      : $JsonOutputPath"
    }
    if (-not [string]::IsNullOrWhiteSpace($MarkdownOutputPath)) {
        Write-Output "  Markdown Output  : $MarkdownOutputPath"
    }
}

function Invoke-RegressionHarness {
    param(
        [switch] $EnforceExpectations,

        [string[]] $Task,

        [string[]] $CaseStatus = @("adjudicated"),

        [string] $LatestDirectory = (Join-Path $RegressionRoot "results/latest"),

        [string] $HistoryDirectory = (Join-Path $RegressionRoot "results/history"),

        [ValidateSet("text", "json")]
        [string] $Output = "text"
    )

    Initialize-Directory -Path $LatestDirectory

    $validationJsonPath = Join-Path $LatestDirectory "validation.json"
    $suiteTextPath = Join-Path $LatestDirectory "regression-suite.txt"
    $suiteJsonPath = Join-Path $LatestDirectory "regression-suite.json"
    $historySnapshotLatestPath = Join-Path $LatestDirectory "regression-history-snapshot.json"
    $historySummaryTextPath = Join-Path $LatestDirectory "regression-history-summary.txt"
    $historySummaryJsonPath = Join-Path $LatestDirectory "regression-history-summary.json"
    $provenanceTextPath = Join-Path $LatestDirectory "regression-provenance-report.md"
    $provenanceJsonPath = Join-Path $LatestDirectory "regression-provenance-report.json"
    $harnessSummaryJsonPath = Join-Path $LatestDirectory "regression-harness-summary.json"

    $artifacts = Invoke-HarnessStage -Name 'validate-artifacts' -Command {
        Read-RegressionArtifacts
    }
    $validationJson = $artifacts.summary
    $suiteJson = Invoke-HarnessStage -Name 'score-suite' -Command {
        Get-RegressionSuite -AllCases $artifacts.records -Task $Task -CaseStatus $CaseStatus
    }
    $historySnapshotJson = Invoke-HarnessStage -Name 'write-history-snapshot' -Command {
        Write-RegressionSnapshot -SuiteSummary $suiteJson -HistoryDirectory $HistoryDirectory
    }
    $archivePath = Get-RegressionSnapshotPath -HistoryDirectory $HistoryDirectory -SnapshotId $historySnapshotJson.snapshotId
    $createdHistorySnapshotPath = (Resolve-Path -LiteralPath $archivePath).Path
    $historySummaryJson = Invoke-HarnessStage -Name 'summarize-history' -Command {
        Get-RegressionHistory -HistoryDirectory $HistoryDirectory
    }
    $provenanceJson = Invoke-HarnessStage -Name 'write-provenance-report' -Command {
        Write-RegressionProvenance -Records $artifacts.records -Task $Task -CaseStatus $CaseStatus -JsonOutputPath $provenanceJsonPath -MarkdownOutputPath $provenanceTextPath
    }
    $validationJson | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $validationJsonPath
    Show-RegressionSuite $suiteJson | Set-Content -LiteralPath $suiteTextPath
    $suiteJson | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $suiteJsonPath
    $historySnapshotJson | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $historySnapshotLatestPath
    Show-RegressionHistory $historySummaryJson | Set-Content -LiteralPath $historySummaryTextPath
    $historySummaryJson | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $historySummaryJsonPath

    $summary = [ordered]@{
        validation = [ordered]@{
            path = $validationJsonPath
            caseFileCount = [int]$validationJson.caseFileCount
            resultFileCount = [int]$validationJson.resultFileCount
        }
        suite = [ordered]@{
            textPath = $suiteTextPath
            jsonPath = $suiteJsonPath
            selectedCaseCount = [int]$suiteJson.selectedCaseCount
            scoredCaseCount = [int]$suiteJson.scoredCaseCount
            skippedCaseCount = [int]$suiteJson.skippedCaseCount
        }
        history = [ordered]@{
            snapshotPath = $historySnapshotLatestPath
            persistedSnapshotPath = $createdHistorySnapshotPath
            summaryTextPath = $historySummaryTextPath
            summaryJsonPath = $historySummaryJsonPath
            snapshotId = $historySnapshotJson.snapshotId
            snapshotCount = [int]$historySummaryJson.snapshotCount
        }
        provenance = [ordered]@{
            markdownPath = $provenanceTextPath
            jsonPath = $provenanceJsonPath
            caseCount = [int]$provenanceJson.summary.caseCount
        }
        filters = [ordered]@{
            task = @($Task)
            caseStatus = @($CaseStatus)
        }
    }

    Invoke-HarnessStage -Name "write-summary" -Command {
        $summary | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $harnessSummaryJsonPath
    }

    if ($EnforceExpectations) {
        Invoke-HarnessStage -Name 'check-expectations' -Command {
            if ($suiteJson.selectedCaseCount -eq 0) {
                throw 'no adjudicated regression cases selected'
            }

            $expectedPass = @{}
            foreach ($record in $artifacts.records) {
                if ($record.result) {
                    $expectedPass[$record.definition.id] = $record.result.pass
                }
            }

            $failures = foreach ($case in $suiteJson.caseResults) {
                if (-not $case.scored) {
                    "$($case.id): $($case.skipReason)"
                }
                elseif ($expectedPass[$case.id] -and -not $case.pass) {
                    "$($case.id): expected PASS, scored FAIL ($($case.overallScore))"
                }
            }
            if ($failures) {
                throw ("regression expectations failed:`n" + ($failures -join "`n"))
            }
        }
    }

    if ($Output -eq "json") {
        $summary | ConvertTo-Json -Depth 20
        return
    }

    Write-Output "Regression harness run complete"
    Write-Output "  Latest Directory : $LatestDirectory"
    Write-Output "  Validation JSON  : $validationJsonPath"
    Write-Output "  Suite Text       : $suiteTextPath"
    Write-Output "  Suite JSON       : $suiteJsonPath"
    Write-Output "  History Snapshot : $historySnapshotLatestPath"
    if (-not [string]::IsNullOrWhiteSpace($createdHistorySnapshotPath)) {
        Write-Output "  History Archive  : $createdHistorySnapshotPath"
    }
    Write-Output "  History Summary  : $historySummaryTextPath"
    Write-Output "  Provenance Report: $provenanceTextPath"
    Write-Output ""
    Write-Output "Latest metrics"
    Write-Output "  Cases Selected   : $($summary.suite.selectedCaseCount)"
    Write-Output "  Cases Scored     : $($summary.suite.scoredCaseCount)"
    Write-Output "  Snapshots Saved  : $($summary.history.snapshotCount)"
    Write-Output "  Provenance Cases : $($summary.provenance.caseCount)"
}

Export-ModuleMember -Function Write-RegressionSnapshot, Show-RegressionSnapshot, Get-RegressionHistory, Show-RegressionHistory, Write-RegressionProvenance, Show-RegressionProvenance, Invoke-RegressionHarness
