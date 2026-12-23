function Get-RegressionDraftDirectory {
    param([string] $CasesDirectory, [string] $CaseDirectory)

    $paths = $ExecutionContext.SessionState.Path
    $group = [IO.Path]::GetRelativePath(
        $paths.GetUnresolvedProviderPathFromPSPath($CasesDirectory),
        $paths.GetUnresolvedProviderPathFromPSPath($CaseDirectory)
    )
    if ([IO.Path]::IsPathRooted($group) -or $group -match '^\.\.([/\\]|$)') {
        throw "case directory '$CaseDirectory' is outside '$CasesDirectory'; specify -CasesDirectory or -ResultsDirectory"
    }
    return Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'results/drafts' $group
}

function Get-RegressionSnapshotPath {
    param([string] $HistoryDirectory, [string] $SnapshotId)

    return Join-Path $HistoryDirectory $SnapshotId.Substring(0, 4) $SnapshotId.Substring(4, 2) "$SnapshotId.json"
}
