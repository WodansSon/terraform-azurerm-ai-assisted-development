function Expand-ListParameter {
    param([string[]] $Value)

    $expanded = @()
    foreach ($entry in $Value) {
        if ([string]::IsNullOrWhiteSpace($entry)) {
            continue
        }

        $expanded += @($entry -split "," | ForEach-Object { $_.Trim() } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
    }

    return @($expanded | Select-Object -Unique)
}

function Get-JsonFile {
    param([string] $Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        throw "file not found: $Path"
    }

    return Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json
}

function Initialize-Directory {
    param([string] $Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        New-Item -ItemType Directory -Path $Path -Force | Out-Null
    }
}

function Resolve-ExampleArtifactPath {
    param(
        [string] $ExamplesDirectory,
        [string] $CaseId,
        [string] $Extension
    )

    $candidate = Join-Path $ExamplesDirectory ($CaseId + $Extension)
    if (Test-Path -LiteralPath $candidate) {
        return $candidate
    }

    return $null
}

function Get-RepositorySnapshot {
    param([string] $RepoRoot)

    $snapshot = [ordered]@{
        headBranch = $null
        headCommit = $null
        worktreeHasChanges = $null
        worktreeHasUntrackedChanges = $null
    }

    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        return $snapshot
    }

    if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot '.git'))) {
        return $snapshot
    }

    $snapshot.headCommit = & git -C $RepoRoot rev-parse HEAD
    if ($LASTEXITCODE) { throw 'cannot read regression repository HEAD' }
    $snapshot.headBranch = & git -C $RepoRoot rev-parse --abbrev-ref HEAD
    if ($LASTEXITCODE) { throw 'cannot read regression repository branch' }
    $statusLines = @(& git -C $RepoRoot status --porcelain)
    if ($LASTEXITCODE) { throw 'cannot read regression repository status' }
    $snapshot.worktreeHasChanges = $statusLines.Count -gt 0
    $snapshot.worktreeHasUntrackedChanges = @($statusLines | Where-Object { $_.StartsWith('?? ') }).Count -gt 0
    return $snapshot
}
