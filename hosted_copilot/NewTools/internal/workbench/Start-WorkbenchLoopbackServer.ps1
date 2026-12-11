[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$SiteDirectory,
    [Parameter(Mandatory = $true)][ValidateRange(1024, 65535)][int]$Port,
    [Parameter(Mandatory = $true)][string]$ShutdownToken,
    [Parameter(Mandatory = $true)][string]$OperationToken,
    [Parameter(Mandatory = $true)][string]$RepositoryRoot,
    [string]$EvaluatorCommand = 'copilot',
    [string]$WorkingDatabasePath,
    [switch]$SkipGitHubAuthorization,
    [ValidateRange(1, 2147483647)][int]$OwnerProcessId,
    [switch]$NoLaunch
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$resolvedSiteDirectory = [IO.Path]::GetFullPath($SiteDirectory)
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/WorkingStore.psm1') -Force
Import-Module (Join-Path $PSScriptRoot '../../modules/shared/HostedToolkit.Helpers.psm1')
Import-Module (Join-Path $PSScriptRoot '../../modules/shared/HostedCli.psm1')
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/Workbench.GitHubContext.psm1')
if ([string]::IsNullOrEmpty($WorkingDatabasePath)) {
    $WorkingDatabasePath = Join-Path (Split-Path -Parent $resolvedSiteDirectory) 'working.sqlite'
}
$WorkingDatabasePath = [IO.Path]::GetFullPath($WorkingDatabasePath)
$databasePrefix = $RepositoryRoot.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
$sitePrefix = $resolvedSiteDirectory.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
if ($WorkingDatabasePath.Equals($RepositoryRoot, [StringComparison]::OrdinalIgnoreCase) -or
    $WorkingDatabasePath.StartsWith($databasePrefix, [StringComparison]::OrdinalIgnoreCase) -or
    $WorkingDatabasePath.Equals($resolvedSiteDirectory, [StringComparison]::OrdinalIgnoreCase) -or
    $WorkingDatabasePath.StartsWith($sitePrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'WorkingDatabasePath must remain outside the source repository and the publicly served site'
}
for ($ancestor = [IO.DirectoryInfo]::new([IO.Path]::GetDirectoryName($WorkingDatabasePath)); $null -ne $ancestor; $ancestor = $ancestor.Parent) {
    if ($ancestor.Exists -and ($ancestor.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'WorkingDatabasePath must not use links or junctions'
    }
}
$cliLaunch = Resolve-HostedCliLaunch -EvaluatorCommand $EvaluatorCommand
$startupModels = Update-WorkbenchStartupModelConfiguration -DatabasePath $WorkingDatabasePath -Launch $cliLaunch
foreach ($name in $startupModels.resetProfiles) {
    Write-Warning "Chat profile '$name' reset in SQL to inherit default; its saved model/effort pair is unavailable"
}
$EvaluatorCommand = $cliLaunch.commandPath
$url = "http://127.0.0.1:$Port/"
$stagedConfigPath = Join-Path $resolvedSiteDirectory 'shutdown-config.js'
if (-not (Test-Path -LiteralPath $stagedConfigPath -PathType Leaf)) {
    throw "Workbench runtime configuration was not found: $stagedConfigPath"
}
$stagedConfigContent = Get-Content -LiteralPath $stagedConfigPath -Raw
if ($stagedConfigContent -notmatch '^globalThis\.__HOSTED_RULE_WORKBENCH__\s*=\s*(?<json>\{.*\});\s*$') {
    throw 'Workbench runtime configuration is invalid'
}
$runtimeConfig = [string]$Matches['json'] | ConvertFrom-Json -DateKind String
$githubContext = Get-HostedWorkbenchGitHubContext -RepositoryRoot $RepositoryRoot -SkipGitHubAuthorization:$SkipGitHubAuthorization
$runtimeConfig | Add-Member -NotePropertyName maintainerIdentity -NotePropertyValue $githubContext.maintainerIdentity -Force
$runtimeConfig.shutdownToken = $ShutdownToken
$runtimeConfig.operationToken = $OperationToken
$runtimeConfig | Add-Member -NotePropertyName workingStorage -NotePropertyValue 'sqlite' -Force
$configuration = @{
    port = $Port; repositoryRoot = $RepositoryRoot; siteDirectory = $resolvedSiteDirectory
    databasePath = $WorkingDatabasePath; evaluatorCommand = $EvaluatorCommand; bootstrap = $runtimeConfig
    invalidInputStatus = 400
}
& (Join-Path $PSScriptRoot 'Start-WorkbenchHttpServer.ps1') -Configuration $configuration -OwnerProcessId $OwnerProcessId -OnReady {
    if (-not $NoLaunch) {
        Start-Process $url
    }
}
