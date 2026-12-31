function Get-RegressionCaseFiles {
    param([string] $CasesDirectory = (Join-Path $PSScriptRoot '../../cases'))

    $seen = @{}
    Get-ChildItem -LiteralPath $CasesDirectory -File -Recurse -Filter '*.json' |
        Where-Object Name -NotLike '*.result.json' |
        Sort-Object BaseName |
        ForEach-Object {
            if ($seen.ContainsKey($_.BaseName)) {
                throw "duplicate case alias '$($_.BaseName)': $($seen[$_.BaseName]) and $($_.FullName)"
            }
            $seen[$_.BaseName] = $_.FullName
            $_
        }
}

function Resolve-RegressionCaseFile {
    param(
        [string] $Case,
        [string] $CasePath,
        [string] $CasesDirectory = (Join-Path $PSScriptRoot '../../cases')
    )

    if ($CasePath -and -not $Case) {
        return Resolve-Path -LiteralPath $CasePath
    }

    $files = @(Get-RegressionCaseFiles -CasesDirectory $CasesDirectory)
    if (-not $Case -or $CasePath) {
        throw "specify exactly one of -Case or -CasePath. Available case aliases: $($files.BaseName -join ', ')"
    }

    $file = $files | Where-Object { $_.BaseName -eq $Case -or $_.Name -eq $Case }
    if (-not $file) {
        throw "unknown case alias: $Case"
    }
    return Resolve-Path -LiteralPath $file.FullName
}

function Get-RegressionRuleSections {
    param([string[]] $Lines)

    $sections = @{}
    $rule = $null
    $fence = $null
    foreach ($line in $Lines) {
        if (-not $fence) {
            if ($line -cmatch '^- \[((?:DOCS|IMPL|TEST)-[A-Z]+-\d{3}[A-Z]*)\] - ') {
                $sections[$Matches[1]] = $line
                $rule = $null
            }
            elseif ($line -cmatch '^###\s+([A-Z]+-[A-Z]+-\d{3}[A-Z]*):') {
                $rule = $Matches[1]
                $sections[$rule] = [Text.StringBuilder]::new()
            }
            elseif ($line -match '^#{1,3}\s|^<a name=|^\[[^]]+\]:|^<!-- .*EOF -->') {
                $rule = $null
            }
            if ($line -match '^(`{3,}|~{3,})') { $fence = $Matches[1] }
        }
        elseif ($line.TrimEnd() -eq $fence) { $fence = $null }
        if ($rule) { [void]$sections[$rule].AppendLine($line) }
    }
    return $sections
}

function Get-MigrationSkillReferences {
    param($Case)

    if ($Case.task -ne 'resource-migration') { return }
    'aztf-migrate'
    if ($Case.expectedRules -cmatch '^MIG-WF-') { 'resource-migration' }
    if ($Case.expectedRules -cmatch '^MIG-PRESENT-') { 'migration-presentation' }
}

function Get-RegressionGuidanceImpact {
    param([string] $RepoRoot, $RepositorySnapshot, $Records)

    if (-not $RepositorySnapshot.headCommit) {
        throw 'guidance impact requires Git and a toolkit checkout'
    }
    $base = $RepositorySnapshot.headCommit
    $scope = 'worktree against HEAD'
    if (-not $RepositorySnapshot.worktreeHasChanges) {
        $ref = & git -C $RepoRoot for-each-ref --format='%(refname:short)' refs/remotes/origin/main refs/remotes/upstream/main refs/heads/main
        if ($LASTEXITCODE) { throw 'cannot list regression comparison refs' }
        $target = 'origin/main','upstream/main','main' | Where-Object { $ref -contains $_ } | Select-Object -First 1
        if (-not $target) { throw 'no local main baseline for guidance impact comparison' }
        $base = & git -C $RepoRoot merge-base $target HEAD
        if ($LASTEXITCODE) { throw "cannot determine merge base with $target" }
        $scope = "branch against $target"
    }

    $changes = @(& git -C $RepoRoot diff --no-renames --name-status $base -- .github)
    if ($LASTEXITCODE) { throw 'cannot compare toolkit guidance' }
    $untracked = @(& git -C $RepoRoot ls-files --others --exclude-standard -- .github)
    if ($LASTEXITCODE) { throw 'cannot list new toolkit guidance' }
    $runtime = & (Join-Path $RepoRoot 'tools/Get-RuntimePayloadFiles.ps1') -ManifestPath (Join-Path $RepoRoot 'installer/file-manifest.config')
    $status = @{}
    foreach ($change in $changes) {
        $kind, $path = $change -split "`t", 2
        $status[$path] = $kind
    }
    foreach ($path in $untracked) { $status[$path] = 'A' }
    $paths = @($status.Keys | Where-Object { $_ -in $runtime } | Sort-Object)
    $references = @{}
    foreach ($record in $Records) {
        $case = $record.definition
        if ($case.caseStatus -ne 'adjudicated' -or -not $record.result) { continue }
        $keys = @($case.expectedRules)
        if ($case.task -eq 'resource-migration') {
            $keys += @(Get-MigrationSkillReferences $case)
        }
        else {
            $keys += "aztf-$($case.task)"
        }
        foreach ($marker in $case.outputChecks.mustIncludeMarkers) {
            if ($marker -match '^Skill used:\s*([\w-]+)$') { $keys += $Matches[1] }
        }
        foreach ($key in $keys) {
            if ($key) { $references[$key] += @($case.id) }
        }
    }

    $unmapped = @()
    $links = @(foreach ($path in $paths) {
        if ($path -match '^\.github/skills/([^/]+)/SKILL\.md$') {
            $keys = @($Matches[1])
        }
        elseif ($path -cmatch '^\.github/rules/(?:documentation|implementation|testing)/((?:DOCS|IMPL|TEST)-[A-Z]+-\d{3}[A-Z]*)\.md$') {
            $keys = @($Matches[1])
        }
        elseif ($path -clike '.github/contracts/*.md' -or $path -cmatch '^\.github/rules/documentation/DOCS-[A-Z]+\.md$') {
            $before = @{}
            if ($status[$path] -ne 'A') {
                $old = & git -C $RepoRoot show "${base}:$path"
                if ($LASTEXITCODE) { throw "cannot read baseline guidance '$path'" }
                $before = Get-RegressionRuleSections $old
            }
            $after = @{}
            $file = Join-Path $RepoRoot $path
            if (Test-Path -LiteralPath $file -PathType Leaf) {
                $after = Get-RegressionRuleSections (Get-Content -LiteralPath $file)
            }
            $keys = @($before.Keys + $after.Keys | Sort-Object -Unique | Where-Object {
                ([string]$before[$_]).TrimEnd() -cne ([string]$after[$_]).TrimEnd()
            })
        }
        else { $keys = @() }
        if (-not $keys.Count) { $unmapped += $path }
        foreach ($key in $keys) {
            $family = $key -replace '-\d{3}[A-Z]*$', '-*'
            $exact = @($references[$key] | Where-Object { $_ } | Sort-Object -Unique)
            $broad = @($references[$family] | Where-Object { $_ -and $_ -notin $exact } | Sort-Object -Unique)
            [pscustomobject]@{ path = $path; target = $key; exact = $exact; family = $broad }
        }
    })
    $ids = @($links | ForEach-Object { $_.exact; $_.family } | Sort-Object -Unique)
    return [ordered]@{
        scope = $scope
        fileCount = $paths.Count
        caseCount = $ids.Count
        unreferenced = @($links | Where-Object { -not $_.exact.Count -and -not $_.family.Count } | ForEach-Object target | Sort-Object -Unique)
        familyOnly = @($links | Where-Object { -not $_.exact.Count -and $_.family.Count } | ForEach-Object target | Sort-Object -Unique)
        unmappedFiles = $unmapped
        links = $links
    }
}

function Show-RegressionGuidanceImpact {
    param($Summary)

    Write-Output "Guidance references ($($Summary.scope))"
    Write-Output "  Changed runtime files: $($Summary.fileCount)"
    Write-Output "  Linked stored cases  : $($Summary.caseCount)"
    foreach ($link in $Summary.links) {
        Write-Output "$($link.target) ($($link.path))"
        if ($link.exact.Count) { Write-Output "  Exact: $($link.exact -join ', ')" }
        if ($link.family.Count) { Write-Output "  Family: $($link.family -join ', ')" }
        if (-not $link.exact.Count -and -not $link.family.Count) { Write-Output '  No stored case reference' }
    }
    foreach ($path in $Summary.unmappedFiles) { Write-Output "No rule or skill mapping: $path" }
}

function Get-ChangedRegressionCases {
    param([string] $RepoRoot, [string[]] $ChangedPaths)

    $ids = @{}
    $fixtures = @{}
    foreach ($path in $ChangedPaths) {
        if ($path -match '^tools/regression/cases/(?:.*/)?(?<id>[^/.]+)\.(json|result\.json|review\.md)$') {
            $ids[$Matches.id] = $path
        }
        elseif ($path -like 'tools/regression/cases/*.fixture.md' -or $path -like 'tools/regression/shared/fixtures/*') {
            $fixtures[$path] = $true
        }
    }
    if (-not $ids.Count -and -not $fixtures.Count) { return }

    $files = Get-RegressionCaseFiles -CasesDirectory (Join-Path $RepoRoot 'tools/regression/cases')
    foreach ($file in $files) {
        $direct = $ids.ContainsKey($file.BaseName)
        if (-not $direct -and -not $fixtures.Count) { continue }
        $case = Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json
        if (-not $direct -and ($case.fixture.mode -eq 'none' -or -not $fixtures.ContainsKey($case.fixture.path))) { continue }
        $ids.Remove($file.BaseName)

        $result = [IO.Path]::ChangeExtension($file.FullName, 'result.json')
        [pscustomobject]@{
            id = $case.id
            task = $case.task
            caseStatus = $case.caseStatus
            resultPath = [IO.Path]::GetRelativePath($RepoRoot, $result).Replace('\', '/')
            resultPathExists = Test-Path -LiteralPath $result -PathType Leaf
        }
    }
    if ($ids.Count) {
        throw "changed regression artifacts reference missing cases: $($ids.Values -join ', ')"
    }
}
