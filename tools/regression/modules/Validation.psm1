$RegressionRoot = Split-Path -Parent $PSScriptRoot
$ErrorActionPreference = 'Stop'
. (Join-Path $RegressionRoot 'shared/helpers/Common.ps1')
. (Join-Path $RegressionRoot 'shared/helpers/RegressionCases.ps1')

function Read-ValidatedJson {
    param(
        [string] $Path,
        [string] $SchemaPath,
        [string] $Kind
    )

    $content = Get-Content -LiteralPath $Path -Raw
    $isValid = $content | Test-Json -SchemaFile $SchemaPath
    if (-not $isValid) {
        throw "$Kind schema validation failed: $Path"
    }
    if ($Kind -eq 'result file') {
        Assert-NoForbiddenSyntheticAnchors -Content $content -ArtifactPath $Path -ArtifactKind $Kind
    }
    return $content | ConvertFrom-Json
}

function Get-CaseStringValues {
    param(
        $Node,
        [string] $Path = '',
        [switch] $SkipProvenance
    )

    $values = @()

    if ($null -eq $Node) {
        return @()
    }

    if ($SkipProvenance -and $Path -like 'provenance*') {
        return @()
    }

    if ($Node -is [string]) {
        return @([pscustomobject]@{ path = $Path; value = $Node })
    }

    if ($Node -is [System.Collections.IDictionary]) {
        foreach ($key in $Node.Keys) {
            $childPath = if ([string]::IsNullOrWhiteSpace($Path)) { [string]$key } else { "$Path.$key" }
            $values += @(Get-CaseStringValues -Node $Node[$key] -Path $childPath -SkipProvenance:$SkipProvenance)
        }
        return @($values)
    }

    if ($Node -is [System.Collections.IEnumerable] -and -not ($Node -is [string])) {
        $index = 0
        foreach ($item in $Node) {
            $childPath = "${Path}[$index]"
            $values += @(Get-CaseStringValues -Node $item -Path $childPath -SkipProvenance:$SkipProvenance)
            $index++
        }
        return @($values)
    }

    foreach ($property in $Node.PSObject.Properties) {
        $childPath = if ([string]::IsNullOrWhiteSpace($Path)) { $property.Name } else { "$Path.$($property.Name)" }
        $values += @(Get-CaseStringValues -Node $property.Value -Path $childPath -SkipProvenance:$SkipProvenance)
    }

    return @($values)
}

function Assert-NoForbiddenSyntheticAnchors {
    param(
        [string] $Content,
        [string] $ArtifactPath,
        [string] $ArtifactKind
    )

    $forbiddenPatterns = @(
        [pscustomobject]@{ label = 'non-example service path'; regex = 'internal/services/(?!example/)[a-z0-9_-]+/' },
        [pscustomobject]@{ label = 'non-example resource doc path'; regex = 'website/docs/r/(?!example_)[a-z0-9_-]+\.html\.markdown' },
        [pscustomobject]@{ label = 'non-example guide path'; regex = 'website/docs/guides/(?!example-)[a-z0-9._-]+\.html\.markdown' },
        [pscustomobject]@{ label = 'non-example Terraform resource type'; regex = 'azurerm_(?!example_)[a-z0-9_]+' },
        [pscustomobject]@{ label = 'service-specific Front Door anchor'; regex = 'Front Door|AzureFrontDoor|cdn_frontdoor_' },
        [pscustomobject]@{ label = 'historical reference'; regex = '(?i)\bhistorical\b|derived from a real|live PR identity|live upstream file contents|retaining live PR identity|real PR|real review|real docs-review|real committed-review|real local review|real implementation-guidance|real contributor-guidance|real mixed committed-review|real false-positive class|real docs-remediation|real new-resource|real prompt or skill run' },
        [pscustomobject]@{ label = 'PR number reference'; regex = '(?i)\bPR\s*#\d+\b|\bpull request\s*#\d+\b|\bupstream PR\s*#\d+\b' }
    )

    foreach ($pattern in $forbiddenPatterns) {
        if ($Content -match $pattern.regex) {
            throw "$ArtifactKind contains forbidden synthetic anchor '$($pattern.label)' in '$ArtifactPath'"
        }
    }
}

function Assert-DocsReviewPresentation {
    param($Case, [string]$Content)

    $lines = $Content.TrimEnd() -split '\r?\n'
    $headings = @($lines -cmatch '^#{1,2} ')
    $sections = @($headings -replace '^#{1,2} [^ ]+ \*\*(.+?)\*\*.*$', '$1')
    if ($headings.Count -ne 9 -or ($sections -join '|') -cne ($Case.outputChecks.mustHaveSections -join '|') -or
        $headings[5] -cne '## 🔵 **OBSERVATIONS**') {
        throw "Unexpected standalone documentation review headings for '$($Case.id)'"
    }

    $issueStart = $lines.IndexOf($headings[6])
    $fixStart = $lines.IndexOf($headings[7])
    $assessmentStart = $lines.IndexOf($headings[8])
    $cards = @($lines[($issueStart + 1)..($fixStart - 1)] -cmatch '\S')
    foreach ($marker in $Case.outputChecks.mustIncludeMarkers) {
        if ($marker -cmatch '^### (?:🔥|🔴|🟡|🔵) ' -and $cards -cnotcontains $marker) {
            throw "Missing documentation Issue heading '$marker' for '$($Case.id)'"
        }
    }
    $fixes = @($lines[$fixStart..($assessmentStart - 1)] -cmatch '^### ')
    if (@($lines -cmatch '^### ').Count -ne 2 * $fixes.Count -or
        @($lines -cmatch '^- 🔧 \*\*Suggested Change\*\*:').Count -ne $fixes.Count) {
        throw "Unpaired documentation Issues and fixes for '$($Case.id)'"
    }
    $question = 'Do you want me to apply a patch?'
    $questionCount = @($lines -ceq $question).Count
    if ($fixes.Count -eq 0) {
        if ($cards.Count -ne 1 -or $cards[0] -cne '- None' -or $questionCount -or
            $lines -cnotcontains '**Result:** Pass' -or $lines -cnotcontains '- **Status**: Valid' -or
            $lines -cnotcontains '- No changes required.') {
            throw "Unexpected issue-free documentation review ending for '$($Case.id)'"
        }
        return
    }

    if ($lines -cnotcontains '- **Status**: Invalid' -or $lines -cnotcontains '**Result:** Needs Changes' -or
        $questionCount -ne 1 -or $lines[-1] -cne $question -or $lines[-2] -ne '') {
        throw "Missing fix or invalid documentation patch handoff for '$($Case.id)'"
    }
    if ($cards.Count -ne 4 * $fixes.Count) {
        throw "Expected one heading and three bullets per documentation Issue for '$($Case.id)'"
    }
    $ruleId = '`DOCS-(?!PRESENT-)[A-Z]+-[0-9]{3}[A-Z]?`'
    for ($n = 1; $n -le $fixes.Count; $n++) {
        $i = 4 * ($n - 1)
        if ($cards[$i] -cnotmatch '^### (?:🔥|🔴|🟡|🔵) (\S.*)$') {
            throw "Invalid documentation Issue heading $n for '$($Case.id)'"
        }
        $summary = $Matches[1]
        if ($cards[$i+1] -cnotmatch '^- ⚠️ \*\*Impact\*\*: \S' -or
            $cards[$i+2] -cnotmatch "^- 🔍 \*\*Evidence\*\*: \S.* — \S.* \($ruleId(?:, $ruleId)*\)$" -or
            $cards[$i+3] -cnotmatch "^- 🔧 \*\*Suggested Change\*\*: \S.* \(Fix $n\)$" -or
            $fixes[$n-1] -cnotmatch "^### 🔧 Fix ${n}: (\S.*)$") {
            throw "Unpaired documentation fix $n for '$($Case.id)'"
        }
        foreach ($heading in @($summary, $Matches[1])) {
            $title = $heading -creplace '`[^`]+`|"[^"]+"|''[^'']+''', '_'
            if ($title -cmatch '^[a-z]| [a-z]+$| (?!(?:a|an|the|and|but|or|nor|as|at|by|for|in|of|on|to|with) )[a-z]+ ') {
                throw "Expected Title Case for '$heading' in '$($Case.id)'"
            }
        }
    }
}

function Assert-MigrationPresentation {
    param($Case, [string]$Content)

    $lines = $Content.TrimEnd() -split '\r?\n'
    $headings = @($lines -cmatch '^#{1,3} ' -creplace '^#{1,3} [^ ]+ \*\*(.+?)\*\*.*$', '$1')
    if (($headings -join '|') -cne ($Case.outputChecks.mustHaveSections -join '|')) {
        throw "Unexpected migration report headings for '$($Case.id)'"
    }
    foreach ($marker in $Case.outputChecks.mustIncludeMarkers) {
        if (-not $Content.Contains($marker)) {
            throw "Missing migration marker '$marker' for '$($Case.id)'"
        }
    }
    foreach ($marker in $Case.outputChecks.mustNotIncludeMarkers) {
        if ($Content.Contains($marker)) {
            throw "Unexpected migration marker '$marker' for '$($Case.id)'"
        }
    }

    $pattern = '^(?:Preflight complete:|Skill used:)'
    $expected = @($Case.outputChecks.mustIncludeMarkers -cmatch $pattern)
    $actual = @($lines -cmatch $pattern)
    if ($expected.Count -lt 2 -or $expected[0] -cnotmatch '^Preflight complete: (yes|no)$' -or
        $expected[1] -cne 'Skill used: resource-migration' -or
        ($actual -join "`n") -cne ($expected -join "`n") -or
        (($lines | Select-Object -Last $expected.Count) -join "`n") -cne ($expected -join "`n")) {
        throw "Expected one ordered verification footer at the end of '$($Case.id)'"
    }
}

function Read-RegressionArtifacts {
    param(
        [string[]] $CasePath,

        [string[]] $ResultPath,

        [string] $CasesDirectory = (Join-Path $RegressionRoot "cases"),

        [string] $ExamplesDirectory,

        [string] $CaseSchemaPath = (Join-Path $RegressionRoot "shared/schema/review-case.schema.json"),

        [string] $ResultSchemaPath = (Join-Path $RegressionRoot "shared/schema/review-result.schema.json")
    )

    $repoRoot = Split-Path -Parent (Split-Path -Parent $RegressionRoot)
    $CasePath = Expand-ListParameter -Value $CasePath
    $ResultPath = Expand-ListParameter -Value $ResultPath

    $resolvedCasePaths = @(
        if ($CasePath) { (Resolve-Path -LiteralPath $CasePath).Path }
        else { Get-RegressionCaseFiles -CasesDirectory $CasesDirectory | ForEach-Object FullName }
    )
    if (-not $resolvedCasePaths.Count) {
        throw "no regression cases found in '$CasesDirectory'"
    }
    $resolvedResultPaths = @(
        if ($ResultPath) {
            (Resolve-Path -LiteralPath $ResultPath).Path
        }
        elseif ($CasePath) {
            foreach ($path in $resolvedCasePaths) {
                $directory = if ($ExamplesDirectory) { $ExamplesDirectory } else { Split-Path -Parent $path }
                $result = Join-Path $directory ([IO.Path]::GetFileNameWithoutExtension($path) + '.result.json')
                if (Test-Path -LiteralPath $result -PathType Leaf) { $result }
            }
        }
        else {
            $directory = if ($ExamplesDirectory) { $ExamplesDirectory } else { $CasesDirectory }
            Get-ChildItem -LiteralPath $directory -File -Recurse -Filter '*.result.json' | Sort-Object Name | ForEach-Object FullName
        }
    )

    $validatedCases = [ordered]@{}
    $validatedResults = @()

    foreach ($casePathItem in $resolvedCasePaths) {
        $case = Read-ValidatedJson -Path $casePathItem -SchemaPath $CaseSchemaPath -Kind "case file"
        if (-not $CasePath -and [IO.Path]::GetFileNameWithoutExtension($casePathItem) -cne $case.id) {
            throw "case filename does not match id '$($case.id)': $casePathItem"
        }

        if ($validatedCases.Contains($case.id)) {
            throw "duplicate case id '$($case.id)' found in '$casePathItem'"
        }

        if ($case.sourceKind -ne 'synthetic') {
            throw "case file '$casePathItem' must use sourceKind 'synthetic'"
        }

        if (-not $case.sanitized) {
            throw "case file '$casePathItem' must remain sanitized"
        }

        $caseStrings = @(Get-CaseStringValues -Node $case -SkipProvenance)
        foreach ($stringValue in $caseStrings) {
            Assert-NoForbiddenSyntheticAnchors -Content $stringValue.value -ArtifactPath "$casePathItem::$($stringValue.path)" -ArtifactKind 'case file'
        }

        if ($case.fixture.mode -ne "none" -and [string]::IsNullOrWhiteSpace($case.fixture.path)) {
            throw "case file '$casePathItem' requires fixture.path when fixture.mode is '$($case.fixture.mode)'"
        }

        $directory = if ($ExamplesDirectory) { $ExamplesDirectory } else { Split-Path -Parent $casePathItem }
        if (-not [string]::IsNullOrWhiteSpace($case.fixture.path)) {
            $fixtureAbsolutePath = Join-Path $repoRoot $case.fixture.path
            if (-not (Test-Path -LiteralPath $fixtureAbsolutePath)) {
                throw "fixture path not found for case '$($case.id)': $fixtureAbsolutePath"
            }

            $fixtureContent = Get-Content -LiteralPath $fixtureAbsolutePath -Raw
            Assert-NoForbiddenSyntheticAnchors -Content $fixtureContent -ArtifactPath $fixtureAbsolutePath -ArtifactKind 'fixture file'
        }

        $reviewExamplePath = Join-Path $directory ($case.id + '.review.md')
        $migrationReport = $case.task -eq 'resource-migration' -and $case.caseStatus -eq 'adjudicated' -and $case.outputChecks.mustHaveSections
        if ($migrationReport -or ($case.fixture.path -and (Test-Path -LiteralPath $reviewExamplePath))) {
            $reviewContent = Get-Content -LiteralPath $reviewExamplePath -Raw
            Assert-NoForbiddenSyntheticAnchors -Content $reviewContent -ArtifactPath $reviewExamplePath -ArtifactKind 'review example'
            if ($migrationReport) {
                Assert-MigrationPresentation -Case $case -Content $reviewContent
            }
            elseif ($case.task -eq 'code-review-docs' -and $case.caseStatus -eq 'adjudicated') {
                Assert-DocsReviewPresentation -Case $case -Content $reviewContent
            }
        }

        $validatedCases[$case.id] = [pscustomobject]@{
            definition = $case
            casePath = $casePathItem
            result = $null
            exampleResultPath = $null
            exampleReviewPath = Resolve-ExampleArtifactPath -ExamplesDirectory $directory -CaseId $case.id -Extension '.review.md'
            coverageText = $case | ConvertTo-Json -Depth 100
        }
    }

    foreach ($resultPathItem in $resolvedResultPaths) {
        $result = Read-ValidatedJson -Path $resultPathItem -SchemaPath $ResultSchemaPath -Kind "result file"

        if (-not $validatedCases.Contains($result.caseId)) {
            throw "result file '$resultPathItem' references unknown case id '$($result.caseId)'"
        }

        $matchingCase = $validatedCases[$result.caseId].definition
        if (-not $ResultPath -and -not $ExamplesDirectory -and
            $resultPathItem -ne [IO.Path]::ChangeExtension($validatedCases[$result.caseId].casePath, 'result.json')) {
            throw "result '$resultPathItem' must be beside its case '$($result.caseId)' with the same ID"
        }
        if ($matchingCase.task -ne $result.task) {
            throw "result file '$resultPathItem' task '$($result.task)' does not match case '$($matchingCase.id)' task '$($matchingCase.task)'"
        }

        $record = $validatedCases[$result.caseId]
        if ($record.result) { throw "duplicate result for case '$($result.caseId)'" }
        $record.result = $result
        $record.exampleResultPath = $resultPathItem
        $validatedResults += [pscustomobject]@{
            caseId = $result.caseId
            path = $resultPathItem
        }
    }

    $summary = [ordered]@{
        caseFileCount = $resolvedCasePaths.Count
        resultFileCount = $resolvedResultPaths.Count
        validatedCaseIds = @($validatedCases.Keys | Sort-Object)
        validatedResultCaseIds = @($validatedResults | ForEach-Object { $_.caseId } | Sort-Object -Unique)
    }

    return [pscustomobject]@{ summary = $summary; records = @($validatedCases.Values) }
}

function Show-RegressionValidation {
    param($Summary)

    Write-Output "Regression artifact validation summary"
    Write-Output "  Case Files       : $($summary.caseFileCount)"
    Write-Output "  Result Files     : $($summary.resultFileCount)"
    Write-Output "  Validated Cases  : $(if ($summary.validatedCaseIds.Count -gt 0) { $summary.validatedCaseIds -join ', ' } else { 'none' })"
    Write-Output "  Validated Results: $(if ($summary.validatedResultCaseIds.Count -gt 0) { $summary.validatedResultCaseIds -join ', ' } else { 'none' })"
}

Export-ModuleMember -Function Read-RegressionArtifacts, Show-RegressionValidation
