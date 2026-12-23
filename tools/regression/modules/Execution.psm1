$RegressionRoot = Split-Path -Parent $PSScriptRoot
$ErrorActionPreference = 'Stop'
. (Join-Path $RegressionRoot 'shared/helpers/Common.ps1')
. (Join-Path $RegressionRoot 'shared/helpers/RegressionCases.ps1')
Import-Module (Join-Path $PSScriptRoot 'Authoring.psm1') -Scope Local
Import-Module (Join-Path $PSScriptRoot 'Scoring.psm1') -Scope Local

function Get-RelativeRepoPath {
    param(
        [string] $RepoRoot,
        [string] $Path
    )

    return [System.IO.Path]::GetRelativePath($RepoRoot, $Path)
}

function Copy-Fixture {
    param(
        [string] $SourcePath,
        [string] $FixtureDirectory
    )

    if (-not (Test-Path -LiteralPath $SourcePath)) {
        throw "fixture source not found: $SourcePath"
    }

    Initialize-Directory -Path $FixtureDirectory

    if ((Get-Item -LiteralPath $SourcePath).PSIsContainer) {
        Copy-Item -LiteralPath $SourcePath -Destination $FixtureDirectory -Recurse -Force
        return Join-Path $FixtureDirectory (Split-Path -Leaf $SourcePath)
    }

    $destinationPath = Join-Path $FixtureDirectory (Split-Path -Leaf $SourcePath)
    Copy-Item -LiteralPath $SourcePath -Destination $destinationPath -Force
    return $destinationPath
}

function Copy-SnapshotFile {
    param(
        [string] $SourcePath,
        [string] $DestinationPath
    )

    $destinationDirectory = Split-Path -Parent $DestinationPath
    Initialize-Directory -Path $destinationDirectory
    Copy-Item -LiteralPath $SourcePath -Destination $DestinationPath -Force
}

function Get-FileSha256 {
    param([string] $Path)

    if (-not (Test-Path -LiteralPath $Path) -or (Get-Item -LiteralPath $Path).PSIsContainer) {
        return $null
    }

    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
}

function Get-RegressionRunDirectories {
    param([string] $RunsDirectory)

    Get-ChildItem -LiteralPath $RunsDirectory -Directory -Attributes !ReparsePoint |
        Where-Object {
            $_.Name -match '^\d{8}-\d{6}-.+$' -and
            (Test-Path -LiteralPath (Join-Path $_.FullName 'run-manifest.json') -PathType Leaf)
        } | Sort-Object Name -Descending
}

function Resolve-RunDirectory {
    param(
        [string] $RunDirectory,
        [bool] $Latest,
        [string] $RunsDirectory
    )

    if (($Latest -and -not [string]::IsNullOrWhiteSpace($RunDirectory)) -or (-not $Latest -and [string]::IsNullOrWhiteSpace($RunDirectory))) {
        throw "specify exactly one of -RunDirectory or -Latest"
    }

    if ($Latest) {
        $latestRun = Get-RegressionRunDirectories $RunsDirectory | Select-Object -First 1
        if (-not $latestRun) {
            throw "no regression run directories found under $RunsDirectory"
        }

        return $latestRun.FullName
    }

    return (Resolve-Path -LiteralPath $RunDirectory).Path
}

function Format-RunArgument {
    param([string] $Path)

    if (-not [IO.Path]::IsPathRooted($Path)) { $Path = "./$Path" }
    return "'" + $Path.Replace("'", "''") + "'"
}

function New-RegressionRun {
    param(
        [string] $Case,

        [string] $CasePath,

        [string] $RunsDirectory = (Join-Path $RegressionRoot "runs")
    )

    $repoRoot = Split-Path -Parent (Split-Path -Parent $RegressionRoot)
    $resolvedCasePath = Resolve-RegressionCaseFile -Case $Case -CasePath $CasePath
    $caseDefinition = Get-JsonFile -Path $resolvedCasePath

    $runTimestamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $runId = "$runTimestamp-$($caseDefinition.id)"
    $runDirectory = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath((Join-Path $RunsDirectory $runId))
    $inputDirectory = Join-Path $runDirectory "input"
    $captureDirectory = Join-Path $runDirectory "capture"
    $outputDirectory = Join-Path $runDirectory "output"
    $fixtureDirectory = Join-Path $runDirectory "fixture"

    New-Item -ItemType Directory -Path $runDirectory | Out-Null
    Initialize-Directory -Path $inputDirectory
    Initialize-Directory -Path $captureDirectory
    Initialize-Directory -Path $outputDirectory

    $caseSnapshotPath = Join-Path $inputDirectory "case.json"
    $weightsSourcePath = Join-Path $RegressionRoot "shared/config/score-weights.json"
    $weightsSnapshotPath = Join-Path $inputDirectory "score-weights.json"
    $resultOutputPath = Join-Path $outputDirectory "result.json"
    $reviewOutputPath = Join-Path $outputDirectory "review.md"
    $executionMetadataPath = Join-Path $captureDirectory "execution-metadata.json"
    $manifestPath = Join-Path $runDirectory "run-manifest.json"

    Copy-SnapshotFile -SourcePath $resolvedCasePath.Path -DestinationPath $caseSnapshotPath
    Copy-SnapshotFile -SourcePath $weightsSourcePath -DestinationPath $weightsSnapshotPath

    $fixtureSourcePath = $null
    $fixtureMaterializedPath = $null
    if ($caseDefinition.fixture.mode -ne "none" -and $caseDefinition.fixture.path) {
        $fixtureSourcePath = Join-Path $repoRoot $caseDefinition.fixture.path
        $fixtureMaterializedPath = Copy-Fixture -SourcePath $fixtureSourcePath -FixtureDirectory $fixtureDirectory
    }

    New-RegressionResult -CasePath $resolvedCasePath -OutputPath $resultOutputPath -RunId $runId | Out-Null

    $reviewPlaceholder = @(
        "# Review Output Placeholder",
        "",
        "Case ID: $($caseDefinition.id)",
        "Task: $($caseDefinition.task)",
        "",
        "Replace this file with the captured human-readable prompt or skill output for this run."
    )
    $reviewPlaceholder | Set-Content -LiteralPath $reviewOutputPath

    $resolvedCaseAbsolutePath = $resolvedCasePath.Path
    $relativeCasePath = Get-RelativeRepoPath -RepoRoot $repoRoot -Path $resolvedCaseAbsolutePath
    $relativeCaseSnapshotPath = Get-RelativeRepoPath -RepoRoot $repoRoot -Path $caseSnapshotPath
    $relativeWeightsSnapshotPath = Get-RelativeRepoPath -RepoRoot $repoRoot -Path $weightsSnapshotPath
    $relativeManifestPath = Get-RelativeRepoPath -RepoRoot $repoRoot -Path $manifestPath
    $relativeReviewOutputPath = Get-RelativeRepoPath -RepoRoot $repoRoot -Path $reviewOutputPath
    $relativeResultOutputPath = Get-RelativeRepoPath -RepoRoot $repoRoot -Path $resultOutputPath
    $relativeExecutionMetadataPath = Get-RelativeRepoPath -RepoRoot $repoRoot -Path $executionMetadataPath
    $relativeFixtureSourcePath = if ($fixtureSourcePath) { Get-RelativeRepoPath -RepoRoot $repoRoot -Path $fixtureSourcePath } else { $null }
    $relativeFixtureMaterializedPath = if ($fixtureMaterializedPath) { Get-RelativeRepoPath -RepoRoot $repoRoot -Path $fixtureMaterializedPath } else { $null }
    $repositorySnapshot = Get-RepositorySnapshot -RepoRoot $repoRoot

    $executionMetadata = [ordered]@{
        version = 1
        runId = $runId
        captureStatus = "scaffolded"
        executionMode = "fixture-driven"
        liveRepoStateUsed = $false
        repositorySnapshot = $repositorySnapshot
        modeledContext = [ordered]@{
            task = $caseDefinition.task
            changedFiles = @($caseDefinition.scope.changedFiles)
            scopeNotes = $caseDefinition.scope.notes
        }
        invocation = [ordered]@{
            executor = ""
            target = ""
            source = ""
            commandLine = ""
            notes = ""
        }
    }

    $executionMetadata | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $executionMetadataPath

    $cli = 'pwsh -NoProfile -File ./tools/regression/regression.ps1'
    $runArgument = Format-RunArgument ([IO.Path]::GetRelativePath($repoRoot, $runDirectory))
    $caseArgument = Format-RunArgument $relativeCaseSnapshotPath
    $resultArgument = Format-RunArgument $relativeResultOutputPath
    $weightsArgument = Format-RunArgument $relativeWeightsSnapshotPath
    $manifest = [ordered]@{
        version = 2
        runId = $runId
        createdUtc = [DateTime]::UtcNow.ToString("o")
        case = [ordered]@{
            id = $caseDefinition.id
            task = $caseDefinition.task
            status = $caseDefinition.caseStatus
            casePath = $relativeCasePath
        }
        fixture = [ordered]@{
            mode = $caseDefinition.fixture.mode
            sourcePath = $relativeFixtureSourcePath
            materializedPath = $relativeFixtureMaterializedPath
        }
        repositorySnapshot = $repositorySnapshot
        inputs = [ordered]@{
            caseSnapshotPath = $relativeCaseSnapshotPath
            caseSnapshotSha256 = Get-FileSha256 -Path $caseSnapshotPath
            weightsSnapshotPath = $relativeWeightsSnapshotPath
            weightsSnapshotSha256 = Get-FileSha256 -Path $weightsSnapshotPath
        }
        capture = [ordered]@{
            executionMetadataPath = $relativeExecutionMetadataPath
        }
        executionEnvelope = [ordered]@{
            mode = "fixture-driven"
            liveRepoStateRequired = $false
            captureStatus = "scaffolded"
            modeledChangedFiles = @($caseDefinition.scope.changedFiles)
            modeledScopeNotes = $caseDefinition.scope.notes
        }
        artifacts = [ordered]@{
            reviewOutputPath = $relativeReviewOutputPath
            resultOutputPath = $relativeResultOutputPath
            manifestPath = $relativeManifestPath
        }
        commands = [ordered]@{
            hydrateExample = "$cli -Hydrate -RunDirectory $runArgument"
            validate = "$cli -Validate -CasePath $caseArgument -ResultPath $resultArgument"
            score = "$cli -Score -CasePath $caseArgument -ResultPath $resultArgument -WeightsPath $weightsArgument"
            previewExample = "$cli -Example -CasePath $caseArgument -ShowFixture -ShowReview"
        }
        nextSteps = @(
            "optionally hydrate the run from adjudicated example artifacts using the hydrateExample command",
            "fill in capture/execution-metadata.json with the exact executor, command, and invocation notes for the real run",
            "replace the review file with the captured human-readable output for a real run",
            "update the generated result file with the adjudicated outcome for the run",
            "run the validate command from this manifest before scoring to confirm the captured artifacts are still structurally valid",
            "run the score command from this manifest to compute the weighted benchmark result against the snapshotted case and weights"
        )
    }

    $manifest | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $manifestPath

    $runManifestSchemaPath = Join-Path $RegressionRoot "shared/schema/run-manifest.schema.json"
    $manifestIsValid = (Get-Content -LiteralPath $manifestPath -Raw) | Test-Json -SchemaFile $runManifestSchemaPath
    if (-not $manifestIsValid) {
        throw "generated run manifest failed schema validation: $manifestPath"
    }

    Write-Output "Regression run scaffold created"
    Write-Output "  Case ID         : $($caseDefinition.id)"
    Write-Output "  Task            : $($caseDefinition.task)"
    Write-Output "  Run ID          : $runId"
    Write-Output "  Run Directory   : $runDirectory"
    if ($fixtureMaterializedPath) {
        Write-Output "  Fixture Copy    : $fixtureMaterializedPath"
    }
    Write-Output "  Case Snapshot   : $caseSnapshotPath"
    Write-Output "  Weights Snapshot: $weightsSnapshotPath"
    Write-Output "  Capture Metadata: $executionMetadataPath"
    Write-Output "  Review Output   : $reviewOutputPath"
    Write-Output "  Result Template : $resultOutputPath"
    Write-Output "  Run Manifest    : $manifestPath"
    Write-Output ""
    Write-Output "Next command:"
    Write-Output "  $($manifest.commands.validate)"
}

function Restore-RegressionExample {
    [CmdletBinding()]
    param(
        [string] $RunDirectory,

        [switch] $Latest,

        [string] $RunsDirectory = (Join-Path $RegressionRoot "runs")
    )

    $resolvedRunDirectory = Resolve-RunDirectory -RunDirectory $RunDirectory -Latest:$Latest -RunsDirectory $RunsDirectory
    $manifestPath = Join-Path $resolvedRunDirectory "run-manifest.json"
    $manifest = Get-JsonFile -Path $manifestPath

    $repoRoot = Split-Path -Parent (Split-Path -Parent $RegressionRoot)
    $examplesDirectory = Split-Path -Parent (Resolve-RegressionCaseFile -Case $manifest.case.id)

    $reviewSource = Join-Path $examplesDirectory ($manifest.case.id + ".review.md")
    $resultSource = Join-Path $examplesDirectory ($manifest.case.id + ".result.json")

    if (-not (Test-Path -LiteralPath $reviewSource)) {
        throw "review example not found for case '$($manifest.case.id)': $reviewSource"
    }

    if (-not (Test-Path -LiteralPath $resultSource)) {
        throw "result example not found for case '$($manifest.case.id)': $resultSource"
    }

    $reviewDestination = Join-Path $repoRoot $manifest.artifacts.reviewOutputPath
    $resultDestination = Join-Path $repoRoot $manifest.artifacts.resultOutputPath

    Copy-Item -LiteralPath $reviewSource -Destination $reviewDestination -Force
    Copy-Item -LiteralPath $resultSource -Destination $resultDestination -Force

    Write-Output "Regression run hydrated from adjudicated example"
    Write-Output "  Run Directory : $resolvedRunDirectory"
    Write-Output "  Case ID       : $($manifest.case.id)"
    Write-Output "  Review Source : $reviewSource"
    Write-Output "  Result Source : $resultSource"
    Write-Output ""
    Write-Output "Next command:"
    Write-Output "  $($manifest.commands.score)"
}

function Show-RegressionExample {
    param(
        [string] $Case,

        [string] $CasePath,

        [string] $ResultPath,

        [string] $ReviewPath,

        [switch] $ShowFixture,

        [switch] $ShowReview
    )

    $repoRoot = Split-Path -Parent (Split-Path -Parent $RegressionRoot)
    $resolvedCasePath = Resolve-RegressionCaseFile -Case $Case -CasePath $CasePath
    $caseDirectory = Split-Path -Parent $resolvedCasePath
    $caseDefinition = Get-JsonFile -Path $resolvedCasePath
    if ($CasePath -and (Split-Path -Leaf $resolvedCasePath) -eq 'case.json' -and (-not $ResultPath -or -not $ReviewPath)) {
        $caseDirectory = Split-Path -Parent (Resolve-RegressionCaseFile -Case $caseDefinition.id)
    }

    if (-not $ResultPath) {
        $ResultPath = Resolve-ExampleArtifactPath -ExamplesDirectory $caseDirectory -CaseId $caseDefinition.id -Extension ".result.json"
    }

    if (-not $ReviewPath) {
        $ReviewPath = Resolve-ExampleArtifactPath -ExamplesDirectory $caseDirectory -CaseId $caseDefinition.id -Extension ".review.md"
    }

    Write-Output "Regression example"
    Write-Output "  Case ID    : $($caseDefinition.id)"
    Write-Output "  Task       : $($caseDefinition.task)"
    Write-Output "  Status     : $($caseDefinition.caseStatus)"
    Write-Output "  Case Path  : $resolvedCasePath"

    if ($caseDefinition.fixture.mode -ne "none" -and $caseDefinition.fixture.path) {
        $fixturePath = Join-Path $repoRoot $caseDefinition.fixture.path
        Write-Output "  Fixture    : $fixturePath"
        if ($ShowFixture -and (Test-Path -LiteralPath $fixturePath)) {
            Write-Output ""
            Write-Output "--- Fixture Preview ---"
            Get-Content -LiteralPath $fixturePath
            Write-Output ""
        }
    }

    if ($ReviewPath) {
        Write-Output "  Review     : $ReviewPath"
        if ($ShowReview -and (Test-Path -LiteralPath $ReviewPath)) {
            Write-Output ""
            Write-Output "--- Review Preview ---"
            Get-Content -LiteralPath $ReviewPath
            Write-Output ""
        }
    }

    if ($ResultPath) {
        Write-Output "  Result     : $ResultPath"
        Write-Output ""
        Show-RegressionScore (Get-RegressionScore -CasePath $resolvedCasePath -ResultPath $ResultPath)
    }
    else {
        Write-Output "  Result     : not found"
    }
}

function Remove-RegressionRun {
    [CmdletBinding(SupportsShouldProcess)]
    param(
        [string] $RunId,

        [switch] $Latest,

        [switch] $All,

        [string] $RunsDirectory = (Join-Path $RegressionRoot "runs")
    )

    $selectedModeCount = 0
    if ($Latest) {
        $selectedModeCount++
    }
    if ($All) {
        $selectedModeCount++
    }
    if (-not [string]::IsNullOrWhiteSpace($RunId)) {
        $selectedModeCount++
    }

    if ($selectedModeCount -ne 1) {
        throw "specify exactly one of -RunId, -Latest, or -All"
    }

    if (-not (Test-Path -LiteralPath $RunsDirectory)) {
        Write-Output "No regression runs directory found: $RunsDirectory"
        return
    }

    $targets = @(Get-RegressionRunDirectories $RunsDirectory)
    if ($Latest) {
        $targets = @($targets | Select-Object -First 1)
    }
    elseif (-not $All) {
        $targets = @($targets | Where-Object Name -EQ $RunId)
    }

    if ($targets.Count -eq 0) {
        Write-Output "No matching regression run directories found."
        return
    }

    foreach ($target in $targets) {
        $manifest = Get-JsonFile (Join-Path $target.FullName 'run-manifest.json')
        if ($manifest.runId -cne $target.Name) {
            throw "run manifest does not match directory '$($target.FullName)'"
        }
        if ($PSCmdlet.ShouldProcess($target.FullName, "Remove regression run directory")) {
            Remove-Item -LiteralPath $target.FullName -Recurse -Force
            Write-Output "Removed: $($target.FullName)"
        }
    }
}

Export-ModuleMember -Function New-RegressionRun, Restore-RegressionExample, Show-RegressionExample, Remove-RegressionRun
