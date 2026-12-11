Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Resolve-HostedCliLaunch {
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$EvaluatorCommand)

    $command = Get-Command $EvaluatorCommand -ErrorAction SilentlyContinue
    while ($null -ne $command -and $command.CommandType -eq [Management.Automation.CommandTypes]::Alias) { $command = $command.ResolvedCommand }
    if ($null -eq $command -or $command.CommandType -notin @([Management.Automation.CommandTypes]::Application, [Management.Automation.CommandTypes]::ExternalScript)) {
        throw 'Copilot CLI could not be resolved to an executable or script; supply its explicit path with -EvaluatorCommand'
    }
    $path = [IO.Path]::GetFullPath($command.Source)
    $item = Get-Item -LiteralPath $path
    $target = $item.ResolveLinkTarget($true)
    if ($null -ne $target) { $path = $target.FullName; $item = Get-Item -LiteralPath $path }
    $directory = Split-Path -Parent $path
    $extension = [IO.Path]::GetExtension($path).ToLowerInvariant()
    $loaderPath = $null
    if ($extension -eq '.ps1') {
        $tokens = $null
        $parseErrors = $null
        $ast = [Management.Automation.Language.Parser]::ParseFile($path, [ref]$tokens, [ref]$parseErrors)
        if ($parseErrors.Count -gt 0) { throw 'Copilot CLI PowerShell launcher cannot be parsed; supply a valid executable path with -EvaluatorCommand' }
        $strings = @($ast.FindAll({ param($node) $node -is [Management.Automation.Language.StringConstantExpressionAst] -or $node -is [Management.Automation.Language.ExpandableStringExpressionAst] }, $true))
        foreach ($value in $strings.Value) {
            if ($value -match '^\$basedir[/\\](?<relative>node_modules[/\\]@github[/\\]copilot[/\\][^/\\]+\.js)$') {
                $loaderPath = Join-Path $directory $Matches.relative
                break
            }
        }
    }
    elseif ($extension -in @('.cmd', '.bat') -or ($extension -eq '' -and $item.Length -lt 65536)) {
        $text = Get-Content -LiteralPath $path -Raw
        if ($text -match '(?:%dp0%|\$basedir)[/\\](?<relative>node_modules[/\\]@github[/\\]copilot[/\\][^"\s]+\.js)') {
            $loaderPath = Join-Path $directory $Matches.relative
        }
    }
    elseif ($extension -eq '.js') { $loaderPath = $path }

    if ($null -ne $loaderPath) {
        $loaderPath = [IO.Path]::GetFullPath($loaderPath)
        $packagePath = Join-Path (Split-Path -Parent $loaderPath) 'package.json'
        if (-not (Test-Path -LiteralPath $packagePath -PathType Leaf)) { throw 'Copilot npm launcher package metadata is missing; reinstall the CLI or supply its executable path with -EvaluatorCommand' }
        $package = Get-Content -LiteralPath $packagePath -Raw | ConvertFrom-Json -DateKind String
        $bin = if ($package.bin -is [string]) { [string]$package.bin } else { [string]$package.bin.copilot }
        if ($package.name -cne '@github/copilot' -or [IO.Path]::GetFullPath((Join-Path (Split-Path -Parent $packagePath) $bin)) -cne $loaderPath) {
            throw 'Copilot npm launcher does not match its package metadata; supply its executable path with -EvaluatorCommand'
        }
        $localNode = Join-Path $directory $(if ($IsWindows) { 'node.exe' } else { 'node' })
        $node = if (Test-Path -LiteralPath $localNode -PathType Leaf) { $localNode } else { (Get-Command node -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source }
        $resolver = [Diagnostics.ProcessStartInfo]::new($node)
        $resolver.UseShellExecute = $false
        $resolver.CreateNoWindow = $true
        $resolver.RedirectStandardOutput = $true
        $resolver.RedirectStandardError = $true
        foreach ($argument in @('--input-type=module', '--eval', "import { createRequire } from 'node:module'; const require = createRequire(process.argv[1]); console.log(require.resolve('@github/copilot-' + process.platform + '-' + process.arch));", $loaderPath)) { $resolver.ArgumentList.Add($argument) }
        $process = [Diagnostics.Process]::new()
        $process.StartInfo = $resolver
        $started = $false
        try {
            $started = $process.Start()
            if (-not $started) { throw 'Copilot npm runtime resolver could not start' }
            $stdout = $process.StandardOutput.ReadToEndAsync()
            $stderr = $process.StandardError.ReadToEndAsync()
            if (-not $process.WaitForExit(10000)) { throw 'Copilot npm runtime resolution timed out' }
            $output = $stdout.GetAwaiter().GetResult()
            $null = $stderr.GetAwaiter().GetResult()
            if ($process.ExitCode -ne 0 -or $output.Length -gt 32768 -or [string]::IsNullOrWhiteSpace($output) -or $output.Trim() -match '[\r\n]') {
                throw 'Copilot npm native runtime could not be resolved; reinstall the CLI or supply its executable path with -EvaluatorCommand'
            }
            $path = [IO.Path]::GetFullPath($output.Trim())
            if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw 'Resolved Copilot npm runtime does not exist' }
        }
        finally {
            if ($started -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() }
            $process.Dispose()
        }
        return [pscustomobject]@{ commandPath = $path; fileName = $path; arguments = @(); kind = 'npm-native' }
    }
    if ($extension -eq '.ps1') {
        return [pscustomobject]@{
            commandPath = $path; fileName = [Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
            arguments = @('-NoLogo', '-NoProfile', '-NonInteractive', '-File', $path); kind = 'powershell'
        }
    }
    if ($extension -in @('.cmd', '.bat', '.js')) { throw 'Unsupported Copilot CLI wrapper; supply the executable path with -EvaluatorCommand' }
    return [pscustomobject]@{ commandPath = $path; fileName = $path; arguments = @(); kind = 'executable' }
}

function New-HostedCliStartInfo {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][object]$Launch,
        [Parameter(Mandatory)][string]$WorkingDirectory,
        [Parameter(Mandatory)][string[]]$Arguments,
        [bool]$RedirectStandardInput = $true
    )

    $start = [Diagnostics.ProcessStartInfo]::new($Launch.fileName)
    $start.WorkingDirectory = $WorkingDirectory
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $RedirectStandardInput
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    if ($RedirectStandardInput) { $start.StandardInputEncoding = [Text.UTF8Encoding]::new($false) }
    $start.StandardOutputEncoding = [Text.UTF8Encoding]::new($false)
    $start.StandardErrorEncoding = [Text.UTF8Encoding]::new($false)
    foreach ($argument in @($Launch.arguments) + $Arguments) { $start.ArgumentList.Add($argument) }
    return $start
}

function Stop-HostedCliPreflight {
    param([string]$Message, [string]$FailureKind, [string[]]$SupportedReasoningEfforts)

    $exception = [InvalidOperationException]::new($Message)
    $exception.Data['HostedCliSafe'] = $true
    if ($FailureKind) { $exception.Data['HostedCliFailureKind'] = $FailureKind }
    if ($null -ne $SupportedReasoningEfforts) { $exception.Data['HostedCliSupportedReasoningEfforts'] = $SupportedReasoningEfforts }
    throw $exception
}

function Test-HostedCliModelPolicyAllowsSelection {
    param([Parameter(Mandatory)][object]$Model)

    if ($null -eq $Model.PSObject.Properties['policy']) { return $true }
    $policy = $Model.policy
    if ($policy -isnot [pscustomobject] -or $null -eq $policy.PSObject.Properties['state'] -or $policy.state -isnot [string]) {
        Stop-HostedCliPreflight 'Copilot CLI supplied a malformed model policy; availability could not be verified'
    }
    if ($policy.state -cnotin @('enabled', 'disabled', 'unconfigured')) {
        Stop-HostedCliPreflight 'Copilot CLI supplied an unknown model policy state; availability could not be verified'
    }
    return $policy.state -cne 'disabled'
}

function Read-HostedCliRpcMessage {
    param([IO.Stream]$Stream, [Threading.CancellationToken]$Cancellation)

    $header = [Text.StringBuilder]::new()
    $single = [byte[]]::new(1)
    while (-not $header.ToString().EndsWith("`r`n`r`n", [StringComparison]::Ordinal)) {
        if ($header.Length -ge 8192) { Stop-HostedCliPreflight 'Copilot CLI metadata header exceeded its size bound' }
        $count = $Stream.ReadAsync($single, 0, 1, $Cancellation).GetAwaiter().GetResult()
        if ($count -eq 0) { Stop-HostedCliPreflight 'Copilot CLI closed its metadata transport; verify the installed CLI supports headless stdio RPC' }
        [void]$header.Append([char]$single[0])
    }
    if ($header.ToString() -notmatch '(?im)^Content-Length:\s*(\d+)\s*$') { Stop-HostedCliPreflight 'Copilot CLI returned invalid metadata framing' }
    $length = [int]$Matches[1]
    if ($length -lt 2 -or $length -gt 4194304) { Stop-HostedCliPreflight 'Copilot CLI metadata body exceeded its size bound' }
    $bytes = [byte[]]::new($length)
    $offset = 0
    while ($offset -lt $length) {
        $count = $Stream.ReadAsync($bytes, $offset, $length - $offset, $Cancellation).GetAwaiter().GetResult()
        if ($count -eq 0) { Stop-HostedCliPreflight 'Copilot CLI returned an incomplete metadata response' }
        $offset += $count
    }
    return ([Text.UTF8Encoding]::new($false, $true).GetString($bytes) | ConvertFrom-Json -Depth 50 -DateKind String)
}

function Invoke-HostedCliMetadataRpc {
    param(
        [Diagnostics.Process]$Process,
        [int]$Identifier,
        [ValidateSet('status.get', 'auth.getStatus', 'models.list')][string]$Method,
        [Threading.CancellationToken]$Cancellation
    )

    $request = [ordered]@{ jsonrpc = '2.0'; id = $Identifier; method = $Method; params = @{} } | ConvertTo-Json -Compress
    $bytes = [Text.UTF8Encoding]::new($false).GetBytes($request)
    $header = [Text.Encoding]::ASCII.GetBytes("Content-Length: $($bytes.Length)`r`n`r`n")
    $Process.StandardInput.BaseStream.Write($header, 0, $header.Length)
    $Process.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
    $Process.StandardInput.BaseStream.Flush()
    for ($messageCount = 0; $messageCount -lt 100; $messageCount++) {
        $message = Read-HostedCliRpcMessage -Stream $Process.StandardOutput.BaseStream -Cancellation $Cancellation
        if ($null -eq $message -or $message.jsonrpc -cne '2.0') { Stop-HostedCliPreflight 'Copilot CLI returned an invalid metadata envelope' }
        if ($null -eq $message.PSObject.Properties['id']) { continue }
        if ([string]$message.id -cne [string]$Identifier) { Stop-HostedCliPreflight 'Copilot CLI metadata transport requested an unsupported client interaction; no handler was executed' }
        if ($null -ne $message.PSObject.Properties['error']) {
            $code = [int]$message.error.code
            Stop-HostedCliPreflight "Copilot CLI metadata query failed during $Method (RPC code $code); verify CLI compatibility, account access, and network connectivity"
        }
        if ($null -eq $message.PSObject.Properties['result']) { Stop-HostedCliPreflight 'Copilot CLI metadata response omitted its result' }
        return $message.result
    }
    Stop-HostedCliPreflight 'Copilot CLI metadata response exceeded its message bound'
}

function Get-HostedCliAvailability {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][object]$Launch,
        [Parameter(Mandatory)][Collections.IDictionary]$Profiles,
        [switch]$IncludeModels,
        [string[]]$ModelPrefixes,
        [ValidateRange(1, 120)][int]$TimeoutSeconds = 45
    )

    $compatibility = (Get-Content -LiteralPath (Join-Path $PSScriptRoot '../../config/workbench.json') -Raw | ConvertFrom-Json).prerequisites.copilotCli
    if ($compatibility.minimumVersion -isnot [string] -or $compatibility.minimumVersion -cnotmatch '^\d{1,6}\.\d{1,6}\.\d{1,6}$' -or
        $compatibility.protocolVersions -isnot [array] -or -not $compatibility.protocolVersions.Count -or
        @($compatibility.protocolVersions | Where-Object { $_ -isnot [long] -or $_ -lt 1 -or $_ -gt 1000 }).Count) {
        throw 'Invalid Copilot compatibility settings; check prerequisites.copilotCli in workbench.json'
    }
    $protocols = $compatibility.protocolVersions -join ' or '
    $directory = Join-Path ([IO.Path]::GetTempPath()) ('hosted-cli-preflight-' + [guid]::NewGuid().ToString('N'))
    $process = [Diagnostics.Process]::new()
    $deadline = $null
    $started = $false
    $stderr = $null
    $query = 'process-start'
    $expected = 'headless stdio JSON-RPC transport'
    $diagnosticVersion = 'unknown'
    $diagnosticProtocol = 'unknown'
    $configuredEntry = 0
    try {
        $null = New-Item -ItemType Directory -Path $directory -WhatIf:$false
        $process.StartInfo = New-HostedCliStartInfo -Launch $Launch -WorkingDirectory $directory -Arguments @(
            '--headless', '--stdio', '--no-auto-update', '--no-custom-instructions', '--disable-builtin-mcps',
            '--no-remote-export', '--disable-client-telemetry', '--log-level', 'none', '--log-dir', (Join-Path $directory 'logs')
        )
        $deadline = [Threading.CancellationTokenSource]::new([TimeSpan]::FromSeconds($TimeoutSeconds))
        $started = $process.Start()
        if (-not $started) { Stop-HostedCliPreflight 'Copilot CLI metadata process could not start' }
        $stderr = $process.StandardError.BaseStream.CopyToAsync([IO.Stream]::Null)
        $query = 'status.get'
        $expected = 'JSON-RPC 2.0 envelope and result object'
        $status = Invoke-HostedCliMetadataRpc -Process $process -Identifier 1 -Method status.get -Cancellation $deadline.Token
        $expected = 'result.version: semantic-version string'
        if ($null -eq $status -or $null -eq $status.PSObject.Properties['version'] -or $status.version -isnot [string] -or
            $status.version -notmatch '^(?<core>\d{1,6}\.\d{1,6}\.\d{1,6})(?:[-+][A-Za-z0-9.-]{1,128})?$') {
            Stop-HostedCliPreflight 'Copilot CLI metadata omitted a valid version; no compatibility conclusion was accepted'
        }
        $diagnosticVersion = $Matches['core']
        $expected = "CLI version >= $($compatibility.minimumVersion)"
        if ([semver]$status.version -lt [semver]$compatibility.minimumVersion) {
            Stop-HostedCliPreflight 'Copilot CLI is below the configured minimum; upgrade the CLI or select a compatible executable'
        }
        $expected = "result.protocolVersion: integer $protocols"
        if ($null -ne $status.PSObject.Properties['protocolVersion'] -and $status.protocolVersion -is [long] -and
            $status.protocolVersion -ge 0 -and $status.protocolVersion -le 1000) { $diagnosticProtocol = [string]$status.protocolVersion }
        if ($null -eq $status.PSObject.Properties['protocolVersion'] -or $status.protocolVersion -isnot [long] -or $status.protocolVersion -notin $compatibility.protocolVersions) {
            Stop-HostedCliPreflight "Copilot CLI metadata is incompatible; select a CLI supporting protocol $protocols"
        }
        $query = 'auth.getStatus'
        $expected = 'JSON-RPC 2.0 envelope and result object'
        $auth = Invoke-HostedCliMetadataRpc -Process $process -Identifier 2 -Method auth.getStatus -Cancellation $deadline.Token
        $expected = 'result.isAuthenticated: boolean'
        if ($null -eq $auth -or $null -eq $auth.PSObject.Properties['isAuthenticated'] -or $auth.isAuthenticated -isnot [bool]) {
            Stop-HostedCliPreflight 'Copilot CLI authentication status could not be verified'
        }
        if (-not $auth.isAuthenticated) { Stop-HostedCliPreflight 'Copilot CLI is not authenticated; sign in with the configured CLI before starting the Workbench' }
        $query = 'models.list'
        $expected = 'JSON-RPC 2.0 envelope and result object'
        $catalog = Invoke-HostedCliMetadataRpc -Process $process -Identifier 3 -Method models.list -Cancellation $deadline.Token
        $expected = 'result.models: array with at most 2048 entries'
        if ($null -eq $catalog -or $null -eq $catalog.PSObject.Properties['models'] -or $catalog.models -isnot [array] -or $catalog.models.Count -gt 2048) {
            Stop-HostedCliPreflight 'Copilot CLI returned an invalid or oversized model catalog'
        }
        $resolvedProfiles = [Collections.Generic.List[object]]::new()
        foreach ($name in $Profiles.Keys) {
            $configuredEntry++
            $profile = $Profiles[$name]
            $expected = 'result.models[].id: one exact configured-model match'
            $entries = @($catalog.models | Where-Object { $null -ne $_ -and $null -ne $_.PSObject.Properties['id'] -and $_.id -is [string] -and $_.id -ceq $profile.model })
            if ($entries.Count -eq 0) {
                Stop-HostedCliPreflight 'The configured model is unavailable; verify the master-profile task assignment or selected LLM configuration against the installed CLI model catalog' -FailureKind 'model-unavailable'
            }
            if ($entries.Count -ne 1) { Stop-HostedCliPreflight 'Copilot CLI returned duplicate model metadata; no unique model match was accepted' }
            $entry = $entries[0]
            $expected = 'result.models[].policy: omitted or a valid policy state'
            if (-not (Test-HostedCliModelPolicyAllowsSelection -Model $entry)) {
                Stop-HostedCliPreflight 'The configured model is disabled; check account policy or explicitly select an enabled model' -FailureKind 'model-disabled'
            }
            $expected = 'result.models[].capabilities.supports.reasoningEffort: boolean true'
            if ($null -eq $entry.PSObject.Properties['capabilities'] -or $null -eq $entry.capabilities -or
                $null -eq $entry.capabilities.PSObject.Properties['supports'] -or $null -eq $entry.capabilities.supports -or
                $null -eq $entry.capabilities.supports.PSObject.Properties['reasoningEffort'] -or $entry.capabilities.supports.reasoningEffort -isnot [bool]) {
                Stop-HostedCliPreflight 'Copilot CLI reasoning-effort capability is missing or malformed'
            }
            if (-not $entry.capabilities.supports.reasoningEffort) { Stop-HostedCliPreflight 'The configured model does not support reasoning effort' -FailureKind 'reasoning-effort-unavailable' }
            $expected = 'result.models[].supportedReasoningEfforts: string array containing the configured effort'
            if ($null -eq $entry.PSObject.Properties['supportedReasoningEfforts'] -or $entry.supportedReasoningEfforts -isnot [array] -or
                @($entry.supportedReasoningEfforts | Where-Object { $_ -isnot [string] }).Count -ne 0) {
                Stop-HostedCliPreflight 'Copilot CLI supported reasoning-effort metadata is missing or malformed'
            }
            if ($profile.reasoningEffort -cnotin $entry.supportedReasoningEfforts) {
                $supportedV1Efforts = @($entry.supportedReasoningEfforts | Where-Object { $_ -cin @('low', 'medium', 'high', 'xhigh') } | Select-Object -Unique)
                Stop-HostedCliPreflight 'The configured reasoning effort is unsupported; verify the task assignment against the installed CLI supported efforts' -FailureKind 'reasoning-effort-unsupported' -SupportedReasoningEfforts $supportedV1Efforts
            }
            $resolvedProfiles.Add([ordered]@{ name = [string]$name; model = [string]$profile.model; reasoningEffort = [string]$profile.reasoningEffort })
        }
        $models = [Collections.Generic.List[object]]::new()
        $retirementStatuses = [Collections.Generic.List[object]]::new()
        if ($IncludeModels) {
            if (-not $ModelPrefixes.Count) { Stop-HostedCliPreflight 'Model choices require the SQL-supported family prefixes' }
            $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
            foreach ($entry in $catalog.models) {
                if ($null -eq $entry -or $null -eq $entry.PSObject.Properties['id'] -or $entry.id -isnot [string]) {
                    Stop-HostedCliPreflight 'Copilot CLI model choices contain an invalid identity'
                }
                if (-not @($ModelPrefixes | Where-Object { $entry.id.StartsWith($_, [StringComparison]::Ordinal) }).Count) { continue }
                if ($entry.id -cnotmatch '^[A-Za-z0-9][A-Za-z0-9.+_-]{1,199}$' -or -not $seen.Add($entry.id)) {
                    Stop-HostedCliPreflight 'Copilot CLI model choices contain an invalid or duplicate identity'
                }
                $retirementStatusId = 0
                $expected = 'result.models[].infoMessages/warningMessages: optional bounded notice arrays with string codes'
                foreach ($field in @('infoMessages', 'warningMessages')) {
                    if ($null -eq $entry.PSObject.Properties[$field]) { continue }
                    $notices = $entry.$field
                    if ($notices -isnot [array] -or $notices.Count -gt 64) {
                        Stop-HostedCliPreflight 'Copilot CLI model retirement notices are malformed or oversized'
                    }
                    foreach ($notice in $notices) {
                        if ($null -eq $notice -or $null -eq $notice.PSObject.Properties['code'] -or
                            $notice.code -isnot [string] -or $notice.code -cnotmatch '^[A-Za-z0-9_-]{1,100}$') {
                            Stop-HostedCliPreflight 'Copilot CLI model retirement notice codes are malformed'
                        }
                        if ($notice.code -ceq 'model_deprecated') { $retirementStatusId = 2 }
                        elseif ($notice.code -ceq 'model_pending_deprecation' -and $retirementStatusId -ne 2) { $retirementStatusId = 1 }
                    }
                }
                $retirementStatuses.Add(@{ model = $entry.id; retirementStatusId = $retirementStatusId })
                $expected = 'result.models[].policy: omitted or a valid policy state'
                if (-not (Test-HostedCliModelPolicyAllowsSelection -Model $entry)) { continue }
                if ($null -eq $entry.PSObject.Properties['capabilities'] -or $null -eq $entry.capabilities -or
                    $null -eq $entry.capabilities.PSObject.Properties['supports'] -or $null -eq $entry.capabilities.supports -or
                    $null -eq $entry.capabilities.supports.PSObject.Properties['reasoningEffort'] -or
                    $entry.capabilities.supports.reasoningEffort -isnot [bool]) {
                    Stop-HostedCliPreflight 'Copilot CLI model choices contain malformed reasoning capability'
                }
                if (-not $entry.capabilities.supports.reasoningEffort) { continue }
                if ($null -eq $entry.PSObject.Properties['supportedReasoningEfforts'] -or $entry.supportedReasoningEfforts -isnot [array] -or
                    @($entry.supportedReasoningEfforts | Where-Object { $_ -isnot [string] }).Count) {
                    Stop-HostedCliPreflight 'Copilot CLI model choices contain malformed supported efforts'
                }
                $efforts = @($entry.supportedReasoningEfforts | Where-Object { $_ -cin @('low', 'medium', 'high', 'xhigh') } | Select-Object -Unique)
                if ($efforts.Count) { $models.Add(@{ model = $entry.id; reasoningEfforts = $efforts }) }
            }
            if (-not $models.Count) { Stop-HostedCliPreflight 'Copilot CLI has no selectable models with supported Workbench reasoning efforts' }
        }
        return [pscustomobject]@{
            version = $diagnosticVersion; protocolVersion = $status.protocolVersion; commandPath = $Launch.commandPath
            catalogEntryCount = $catalog.models.Count
            profiles = $resolvedProfiles.ToArray(); models = $models.ToArray(); retirementStatuses = $retirementStatuses.ToArray()
        }
    }
    catch {
        $detail = 'Metadata transport or format validation failed; verify installed CLI compatibility and connectivity'
        if ($_.Exception.Data.Contains('HostedCliSafe')) { $detail = $_.Exception.Message }
        elseif ($null -ne $deadline -and $deadline.IsCancellationRequested) { $detail = 'Metadata precheck timed out; verify CLI compatibility and connectivity' }
        Stop-HostedCliPreflight "Copilot CLI preflight failed [query=$query; CLI=$diagnosticVersion; protocol=$diagnosticProtocol; configured entry=$configuredEntry; expected=$expected]: $detail; no availability conclusion was accepted; private data and raw diagnostics were omitted" -FailureKind $_.Exception.Data['HostedCliFailureKind'] -SupportedReasoningEfforts $_.Exception.Data['HostedCliSupportedReasoningEfforts']
    }
    finally {
        if ($started) {
            try { $process.StandardInput.Close() } catch {}
            if (-not $process.WaitForExit(5000)) { $process.Kill($true); $process.WaitForExit() }
            if ($null -ne $stderr) { try { $null = $stderr.Wait(1000) } catch {} }
        }
        if ($null -ne $deadline) { $deadline.Dispose() }
        $process.Dispose()
        Remove-Item -LiteralPath $directory -Recurse -Force -ErrorAction SilentlyContinue -WhatIf:$false
    }
}

Export-ModuleMember -Function Resolve-HostedCliLaunch, New-HostedCliStartInfo, Get-HostedCliAvailability
