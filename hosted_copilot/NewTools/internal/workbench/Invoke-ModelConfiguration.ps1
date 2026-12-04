[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$RequestPath,
    [Parameter(Mandatory)][string]$OutputPath,
    [Parameter(Mandatory)][string]$WorkingDatabasePath,
    [Parameter(Mandatory)][string]$EvaluatorCommand
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/WorkingStore.psm1')
trap {
    $exception = $_.Exception.GetBaseException()
    $code = $exception.Data['WorkingStoreCode']
    if (-not $code) { $code = $exception.Data['HostedCliFailureKind'] }
    if (-not $code) { $code = 'model-configuration-failed' }
    $message = if ($exception.Data.Contains('WorkingStoreCode') -or $exception.Data['HostedCliSafe']) {
        $exception.Message
    } else { 'Model configuration could not be confirmed. Read saved settings before retrying; no fallback was selected.' }
    [Console]::Error.WriteLine((@{ error = @{ code = $code; message = $message; diagnosticId = $null } } | ConvertTo-Json -Compress))
    exit 1
}
$value = Invoke-WorkbenchWorkingDataRequest -DatabasePath $WorkingDatabasePath -EvaluatorCommand $EvaluatorCommand `
    -RequestBody ([IO.File]::ReadAllText($RequestPath)) -Context @{}
[IO.File]::WriteAllText($OutputPath, (@{ value = $value } | ConvertTo-Json -Depth 100 -Compress), [Text.UTF8Encoding]::new($false))
