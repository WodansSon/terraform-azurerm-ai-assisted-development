Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ('--headless' -cnotin @($args) -or '--stdio' -cnotin @($args) -or '--no-auto-update' -cnotin @($args)) {
    throw 'Synthetic metadata CLI requires headless stdio and the bundled-version policy; inference is forbidden'
}
$scenario = [Environment]::GetEnvironmentVariable('HOSTED_CLI_TEST_SCENARIO')
$control = [Environment]::GetEnvironmentVariable('HOSTED_ASSISTANCE_TEST_CONTROL')
if (-not [string]::IsNullOrWhiteSpace($control)) {
    $scenarioPath = Join-Path $control 'metadata-scenario'
    if (Test-Path -LiteralPath $scenarioPath) { $scenario = [IO.File]::ReadAllText($scenarioPath) }
}
if ($scenario -ceq 'malformed-private-response') { [Console]::Error.WriteLine('SYNTHETIC_SENSITIVE_VALUE') }
if ($scenario -ceq 'timeout') { $null = [Console]::In.ReadToEnd(); return }
$configuration = (Get-Content -LiteralPath (Join-Path $PSScriptRoot '../../config/workbench.json') -Raw | ConvertFrom-Json -DateKind String).initialModelProfiles
$inputStream = [Console]::OpenStandardInput()
$outputStream = [Console]::OpenStandardOutput()
while ($true) {
    $first = $inputStream.ReadByte()
    if ($first -lt 0) { break }
    $header = [Text.StringBuilder]::new()
    [void]$header.Append([char]$first)
    while (-not $header.ToString().EndsWith("`r`n`r`n", [StringComparison]::Ordinal)) {
        if ($header.Length -ge 8192) { throw 'Synthetic metadata header exceeded its bound' }
        $next = $inputStream.ReadByte()
        if ($next -lt 0) { throw 'Synthetic metadata input ended inside its header' }
        [void]$header.Append([char]$next)
    }
    if ($header.ToString() -notmatch '(?im)^Content-Length:\s*(\d+)\s*$') { throw 'Synthetic metadata framing is invalid' }
    $length = [int]$Matches[1]
    if ($length -lt 2 -or $length -gt 4096) { throw 'Synthetic metadata request exceeded its bound' }
    $body = [byte[]]::new($length)
    $offset = 0
    while ($offset -lt $length) {
        $count = $inputStream.Read($body, $offset, $length - $offset)
        if ($count -eq 0) { throw 'Synthetic metadata input ended inside its body' }
        $offset += $count
    }
    $request = [Text.Encoding]::UTF8.GetString($body) | ConvertFrom-Json
    $result = switch -CaseSensitive ($request.method) {
        'status.get' {
            if ($scenario -ceq 'missing-version') { @{ protocolVersion = 3; privateData = 'SYNTHETIC_SENSITIVE_VALUE' } }
            else { @{ version = $(if ($scenario -ceq 'private-version-suffix') { '1.0.102+SYNTHETIC-SENSITIVE-VALUE' } else { '1.0.102' });
                protocolVersion = $(switch -CaseSensitive ($scenario) {
                    'protocol-4' { 4 }
                    'unsupported-protocol' { 5 }
                    default { 3 }
                }) } }
        }
        'auth.getStatus' {
            if ($scenario -ceq 'missing-auth-field') { @{ privateData = 'SYNTHETIC_SENSITIVE_VALUE' } }
            else { @{ isAuthenticated = $scenario -cne 'unauthenticated' } }
        }
        'models.list' {
            $modelIds = @($configuration.PSObject.Properties | ForEach-Object { $_.Value.model })
            $models = @($modelIds + @('gpt-5.4', 'gpt-fixture-chat', 'claude-fixture-check', 'fixture-normal-model', 'fixture-saved-model',
                'gpt-fixture-saved-model', 'claude-fixture-normal-model', 'gemini-fixture-model',
                'grok-fixture-model', 'other-fixture-model') | Select-Object -Unique | ForEach-Object {
                $model = [string]$_
                if ($scenario -ceq 'missing-model' -and $model -ceq $configuration.default.model) { return }
                if ($scenario -ceq 'missing-rule-model' -and $model -ceq $configuration.ruleEvaluation.model) { return }
                [ordered]@{
                    id = $model; name = $model
                    policy = @{ state = $(if ($scenario -ceq 'disabled-model') { 'disabled' } elseif ($scenario -ceq 'unconfigured-policy') { 'unconfigured' } elseif ($scenario -ceq 'unknown-policy') { 'unexpected' } else { 'enabled' }); terms = 'Synthetic policy' }
                    capabilities = @{ supports = @{ reasoningEffort = $scenario -cne 'no-reasoning-effort'; vision = $false }; limits = @{ max_context_window_tokens = 128000 } }
                    supportedReasoningEfforts = @(if ($scenario -ceq 'unsupported-effort') { 'low' } else { 'low'; 'medium'; 'high'; 'xhigh' })
                }
            })
            if ($scenario -ceq 'missing-policy') { foreach ($model in $models) { $model.Remove('policy') } }
            if ($scenario -ceq 'missing-policy-state') { foreach ($model in $models) { $model.policy.Remove('state') } }
            if ($scenario -ceq 'malformed-policy') { foreach ($model in $models) { $model.policy = 'SYNTHETIC_SENSITIVE_VALUE' } }
            if ($scenario -ceq 'null-policy') { foreach ($model in $models) { $model.policy = $null } }
            if ($scenario -ceq 'disabled-choice') { foreach ($model in $models) { if ($model.id -ceq 'grok-fixture-model') { $model.policy.state = 'disabled' } } }
            if ($scenario -ceq 'startup-chat-fallback') {
                foreach ($model in $models) {
                    if ($model.id -ceq 'grok-fixture-model') { $model.policy.state = 'disabled' }
                    if ($model.id -ceq 'claude-fixture-normal-model') { $model.supportedReasoningEfforts = @('low') }
                }
            }
            if ($scenario -ceq 'duplicate-model') { $models += $models[0] }
            if ($scenario -ceq 'retirement-notices') {
                foreach ($model in $models) {
                    if ($model.id -ceq 'gpt-fixture-chat') {
                        $model.infoMessages = @(@{ code = 'model_pending_deprecation'; message = 'Synthetic retirement notice' })
                    }
                    if ($model.id -ceq 'claude-fixture-check') {
                        $model.warningMessages = @(@{ code = 'model_deprecated'; message = 'Synthetic retirement notice' })
                        $model.infoMessages = @(@{ code = 'model_pending_deprecation'; message = 'Synthetic older notice' })
                    }
                    if ($model.id -ceq 'gemini-fixture-model') {
                        $model.warningMessages = @(@{ code = 'model_degraded'; message = 'Synthetic degradation notice' })
                    }
                    if ($model.id -ceq 'grok-fixture-model') {
                        $model.policy.state = 'disabled'
                        $model.infoMessages = @(@{ code = 'model_deprecated'; message = 'Synthetic retirement notice' })
                    }
                    if ($model.id -ceq 'claude-fixture-normal-model') {
                        $model.capabilities.supports.reasoningEffort = $false
                        $model.warningMessages = @(@{ code = 'model_pending_deprecation'; message = 'Synthetic retirement notice' })
                    }
                }
            }
            if ($scenario -ceq 'malformed-retirement-notices') {
                $models[0].infoMessages = 'SYNTHETIC_SENSITIVE_VALUE'
            }
            if ($scenario -ceq 'malformed-retirement-code') {
                $models[0].warningMessages = @(@{ code = 2; message = 'SYNTHETIC_SENSITIVE_VALUE' })
            }
            if ($scenario -ceq 'missing-capability') { foreach ($model in $models) { $model.Remove('capabilities') } }
            if ($scenario -ceq 'missing-efforts') { foreach ($model in $models) { $model.Remove('supportedReasoningEfforts') } }
            if ($scenario -ceq 'private-supported-efforts') { foreach ($model in $models) { $model.supportedReasoningEfforts = @('low', 'SYNTHETIC_SENSITIVE_VALUE') } }
            if ($scenario -ceq 'malformed-supported-efforts') { foreach ($model in $models) { $model.supportedReasoningEfforts = @(@{ privateData = 'SYNTHETIC_SENSITIVE_VALUE' }) } }
            if ($scenario -ceq 'private-version-suffix') { foreach ($model in $models) { $model.policy.state = 'SYNTHETIC_SENSITIVE_VALUE' } }
            if ($scenario -ceq 'missing-models-field') { @{ privateData = 'SYNTHETIC_SENSITIVE_VALUE' } }
            else { @{ models = $models } }
        }
        default { throw 'Synthetic metadata CLI forbids non-metadata RPC methods' }
    }
    $response = [ordered]@{ jsonrpc = '2.0'; id = $request.id; result = $result }
    if ($scenario -ceq 'rpc-error' -and $request.method -ceq 'models.list') {
        $response.Remove('result')
        $response.error = @{ code = -32601; message = 'SYNTHETIC_SENSITIVE_VALUE' }
    }
    $responseJson = $response | ConvertTo-Json -Depth 10 -Compress
    if ($scenario -ceq 'malformed-private-response' -and $request.method -ceq 'models.list') { $responseJson = '{"privateData":"SYNTHETIC_SENSITIVE_VALUE"' }
    $bytes = [Text.UTF8Encoding]::new($false).GetBytes($responseJson)
    $responseHeader = [Text.Encoding]::ASCII.GetBytes("Content-Length: $($bytes.Length)`r`n`r`n")
    $outputStream.Write($responseHeader, 0, $responseHeader.Length)
    $outputStream.Write($bytes, 0, $bytes.Length)
    $outputStream.Flush()
}
