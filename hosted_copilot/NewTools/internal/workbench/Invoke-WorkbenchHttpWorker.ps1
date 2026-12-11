[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('/working-data', '/assist-rule', '/check-relationships', '/verify-relationship-reviews')][string]$Endpoint,
    [Parameter(Mandatory)][string]$RequestPath,
    [Parameter(Mandatory)][string]$OutputPath,
    [Parameter(Mandatory)][string]$RepositoryRoot,
    [Parameter(Mandatory)][string]$WorkingDatabasePath,
    [Parameter(Mandatory)][string]$EvaluatorCommand
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/SavedRuleEvaluation.psm1')
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/RelationshipReview.psm1') -DisableNameChecking
$parameters = @{ RequestPath = $RequestPath; OutputPath = $OutputPath; WorkingDatabasePath = $WorkingDatabasePath; EvaluatorCommand = $EvaluatorCommand }
try {
    if ($Endpoint -ceq '/verify-relationship-reviews') {
        $request = [IO.File]::ReadAllText($RequestPath) | ConvertFrom-Json -Depth 100 -DateKind String
        $value = Test-RelationshipReviewApproval -Request $request -RepositoryRoot $RepositoryRoot -WorkingDatabasePath $WorkingDatabasePath
        [IO.File]::WriteAllText($OutputPath, ($value | ConvertTo-Json -Compress))
        return
    }
    if ($Endpoint -ceq '/working-data') {
        $name = 'Model configuration'
        $script = 'Invoke-ModelConfiguration.ps1'
    } else {
        $parameters.RepositoryRoot = $RepositoryRoot
        if ($Endpoint -ceq '/assist-rule') {
            $name = 'Rule assistance'
            $script = 'Invoke-RuleAssistance.ps1'
        } else {
            $name = 'Relationship review'
            $script = 'Invoke-RelationshipReview.ps1'
        }
    }
    # EOF on this private pipe means the HTTP client or its owning server has gone away.
    $stream = [Console]::OpenStandardInput()
    $disconnect = $stream.ReadAsync([byte[]]::new(1), 0, 1)
    Invoke-SavedRuleEvaluationProcess -ScriptPath (Join-Path $PSScriptRoot $script) -Parameters $parameters -Disconnect $disconnect -OperationName $name
}
catch {
    $failure = $_.Exception.GetBaseException().Data
    if ($Endpoint -ceq '/verify-relationship-reviews') { $errorValue = Get-RelationshipReviewFailure 'snapshot-changed' }
    elseif ($Endpoint -ceq '/check-relationships') {
        $errorValue = $failure['RelationshipReviewError'] ?? (Get-RelationshipReviewFailure 'unexpected-failure')
    } else {
        $errorValue = $failure['RuleAssistanceError'] ?? @{ code = 'worker-unavailable'; message = 'The worker did not confirm an outcome. Check saved state before retrying.'; diagnosticId = $null }
    }
    [IO.File]::WriteAllText($OutputPath, (@{ error = $errorValue } | ConvertTo-Json -Depth 5 -Compress))
    if ($Endpoint -ceq '/verify-relationship-reviews') { exit 2 }
    exit 1
}
