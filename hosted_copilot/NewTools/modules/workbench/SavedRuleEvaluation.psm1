Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Import-Module (Join-Path $PSScriptRoot '../shared/HostedToolkit.Helpers.psm1')

function Get-SavedRuleAuthoritySha256 {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory = $true)][string]$RepositoryRoot,
        [Parameter(Mandatory = $true)][string]$DisplayPath,
        [Parameter(Mandatory = $true)][string]$RuleIssuesPath,
        [string]$EvaluatorCommand = 'copilot',
        [ValidateNotNullOrEmpty()][string]$Model,
        [ValidateSet('low', 'medium', 'high', 'xhigh')][string]$ReasoningEffort,
        [string]$RelationshipEvaluatorScriptPath,
        [string]$AdjudicationEvaluatorScriptPath
    )

    $llmProfile = Resolve-HostedLlmProfile -Profile ruleEvaluation -Model $Model -ReasoningEffort $ReasoningEffort
    $Model = $llmProfile.model
    $ReasoningEffort = $llmProfile.reasoningEffort
    $contractPath = Join-Path $RepositoryRoot 'hosted_copilot/NewContracts/reconciliation/rule-issue-adjudication-v4.json'
    $contract = Get-Content -LiteralPath $contractPath -Raw | ConvertFrom-Json
    $paths = @($contract.behaviorFiles) + @(
        'hosted_copilot/copilot-rule-catalog/instruction-catalog.json',
        'hosted_copilot/copilot-rule-catalog/protected-rules.json',
        'hosted_copilot/NewContracts/reconciliation/manual-rule-relationship.schema.json',
        'hosted_copilot/NewContracts/reconciliation/saved-rule-evaluation.schema.json',
        'hosted_copilot/NewTools/prompts/reconciliation/ManualRuleRelationship-v4.md',
        'hosted_copilot/NewTools/internal/reconciliation/Invoke-ManualRuleRelationship.ps1',
        'hosted_copilot/NewTools/internal/reconciliation/Invoke-SavedRuleEvaluation.ps1',
        'hosted_copilot/NewTools/modules/workbench/SavedRuleEvaluation.psm1'
    )
    $files = @($paths | Sort-Object -CaseSensitive -Unique | ForEach-Object {
        [ordered]@{ path = $_; sha256 = Get-Sha256 -Path (Join-Path $RepositoryRoot $_) }
    })
    return Get-JsonSnapshotSha256 -Value ([ordered]@{
        files = $files
        display = Get-Sha256 -Path $DisplayPath
        ruleIssues = Get-Sha256 -Path $RuleIssuesPath
        evaluator = $EvaluatorCommand
        model = $Model
        reasoningEffort = $ReasoningEffort
        checkerFixture = if ([string]::IsNullOrWhiteSpace($RelationshipEvaluatorScriptPath)) { $null } else { Get-Sha256 -Path $RelationshipEvaluatorScriptPath }
        adjudicatorFixture = if ([string]::IsNullOrWhiteSpace($AdjudicationEvaluatorScriptPath)) { $null } else { Get-Sha256 -Path $AdjudicationEvaluatorScriptPath }
    })
}

function Invoke-SavedRuleEvaluationProcess {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory = $true)][string]$ScriptPath,
        [Parameter(Mandatory = $true)][Collections.IDictionary]$Parameters,
        [Net.Sockets.Socket]$ClientSocket,
        [Threading.Tasks.Task]$Disconnect,
        [string]$OperationName = 'Scoped relationship check'
    )

    $startInfo = [Diagnostics.ProcessStartInfo]::new('pwsh')
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $startInfo.StandardOutputEncoding = [Text.Encoding]::UTF8
    $startInfo.StandardErrorEncoding = [Text.Encoding]::UTF8
    foreach ($argument in @('-NoProfile', '-NonInteractive', '-File', $ScriptPath)) {
        $startInfo.ArgumentList.Add($argument)
    }
    foreach ($key in $Parameters.Keys) {
        if ($key -in @('EvaluatorScriptPath', 'AdjudicationEvaluatorScriptPath') -and [string]::IsNullOrWhiteSpace([string]$Parameters[$key])) { continue }
        $startInfo.ArgumentList.Add("-$key")
        $startInfo.ArgumentList.Add([string]$Parameters[$key])
    }
    $process = [Diagnostics.Process]::new()
    $process.StartInfo = $startInfo
    $started = $false
    $deadlineWatch = [Diagnostics.Stopwatch]::StartNew()
    if ($OperationName -ceq 'Relationship review') {
        Import-Module (Join-Path $PSScriptRoot 'RelationshipReview.psm1') -DisableNameChecking
    }
    try {
        if ($null -ne $Disconnect -and $Disconnect.IsCompleted) { throw [OperationCanceledException]::new() }
        if ($null -ne $ClientSocket -and $ClientSocket.Poll(0, [Net.Sockets.SelectMode]::SelectRead) -and $ClientSocket.Available -eq 0) {
            throw [OperationCanceledException]::new("$OperationName cancelled before its worker started")
        }
        $started = $process.Start()
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        do {
            $completed = $process.WaitForExit(100)
            if ($null -ne $Disconnect -and $Disconnect.IsCompleted) { throw [OperationCanceledException]::new() }
            if ($OperationName -ceq 'Relationship review' -and $deadlineWatch.ElapsedMilliseconds -gt 300000) {
                $exception = [InvalidOperationException]::new('Relationship review deadline reached')
                $exception.Data['RelationshipReviewError'] = Get-RelationshipReviewFailure 'deadline'
                throw $exception
            }
            if ($null -ne $ClientSocket) {
                try {
                    $disconnected = $ClientSocket.Poll(0, [Net.Sockets.SelectMode]::SelectRead) -and $ClientSocket.Available -eq 0
                }
                catch [Net.Sockets.SocketException] {
                    $disconnected = $true
                }
                if ($disconnected) {
                    throw [OperationCanceledException]::new("$OperationName cancelled because its client disconnected")
                }
            }
        } while (-not $completed)
        $output = @($stdout.GetAwaiter().GetResult(), $stderr.GetAwaiter().GetResult()) -split '\r?\n'
        if ($process.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $Parameters.OutputPath -PathType Leaf)) {
            if ($OperationName -ceq 'Relationship review') {
                $failures = @(
                    foreach ($line in $output) {
                        try {
                            $value = $line | ConvertFrom-Json -Depth 10 -DateKind String
                            if ($null -ne $value.PSObject.Properties['error'] -and $null -ne $value.error.PSObject.Properties['code']) {
                                Get-RelationshipReviewFailure ([string]$value.error.code)
                            }
                        } catch { }
                    }
                )
                $failure = if ($failures.Count -eq 1) { $failures[0] } else { Get-RelationshipReviewFailure 'unexpected-failure' }
                $exception = [InvalidOperationException]::new($failure.message)
                $exception.Data['RelationshipReviewError'] = $failure
                throw $exception
            }
            if ($OperationName -cin @('Rule assistance', 'Model configuration')) {
                $failures = @(
                    foreach ($line in $output) {
                        try {
                            $value = $line | ConvertFrom-Json -Depth 10 -DateKind String
                            $failure = $value.error
                            if ((($failure.PSObject.Properties.Name | Sort-Object -CaseSensitive) -join ',') -cne 'code,diagnosticId,message') { continue }
                            if ($failure.code -isnot [string] -or $failure.code -cnotmatch '^[a-z][a-z0-9-]{0,63}$' -or $failure.message -isnot [string] -or
                                [string]::IsNullOrWhiteSpace($failure.message) -or $failure.message.Length -gt 2000 -or $failure.message -match '[\x00-\x08\x0b\x0c\x0e-\x1f]' -or
                                ($null -ne $failure.diagnosticId -and ($failure.diagnosticId -isnot [string] -or $failure.diagnosticId -cnotmatch '^[a-f0-9]{32}$'))) { continue }
                            $failure
                        }
                        catch { }
                    }
                )
                $failure = if ($failures.Count -eq 1) { $failures[0] } else {
                    if ($OperationName -ceq 'Model configuration') {
                        [pscustomobject]@{ code = 'model-configuration-failed'; message = 'Model configuration could not be confirmed. Read saved settings before retrying; no fallback was selected.'; diagnosticId = $null }
                    } else {
                        [pscustomobject]@{ code = 'rule-assistance-failed'; message = 'The AI chat request could not be completed.'; diagnosticId = $null }
                    }
                }
                $exception = [InvalidOperationException]::new($failure.message)
                $exception.Data['RuleAssistanceError'] = $failure
                throw $exception
            }
            throw (Get-EvaluatorFailureMessage -EvaluatorName $OperationName -ExitCode $process.ExitCode -Output $output)
        }
    }
    finally {
        if ($started -and -not $process.HasExited) {
            try { $process.Kill($true) }
            catch [InvalidOperationException] { if (-not $process.HasExited) { throw } }
            $process.WaitForExit()
        }
        $process.Dispose()
    }
}

Export-ModuleMember -Function Get-SavedRuleAuthoritySha256, Invoke-SavedRuleEvaluationProcess
