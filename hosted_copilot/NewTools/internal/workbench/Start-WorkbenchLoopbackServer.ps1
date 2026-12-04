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
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/SavedRuleEvaluation.psm1')
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/RuleAssistance.psm1') -Force
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/RelationshipReview.psm1') -Force -DisableNameChecking
Import-Module (Join-Path $PSScriptRoot '../../modules/shared/HostedToolkit.Helpers.psm1')
Import-Module (Join-Path $PSScriptRoot '../../modules/shared/HostedCli.psm1')
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/WorkingStore.psm1')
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
$null = Initialize-WorkbenchModelConfiguration -DatabasePath $WorkingDatabasePath
$cliLaunch = Resolve-HostedCliLaunch -EvaluatorCommand $EvaluatorCommand
$startupModels = Update-WorkbenchStartupModelConfiguration -DatabasePath $WorkingDatabasePath -Launch $cliLaunch
$null = Invoke-WorkbenchWorkingStore -DatabasePath $WorkingDatabasePath -Operation 'recover-requests'
foreach ($name in $startupModels.resetProfiles) {
    Write-Warning "Chat profile '$name' reset in SQL to inherit default; its saved model/effort pair is unavailable"
}
$EvaluatorCommand = $cliLaunch.commandPath
$assistanceParameters = @{
    RepositoryRoot = $RepositoryRoot
    EvaluatorCommand = $EvaluatorCommand; WorkingDatabasePath = $WorkingDatabasePath
}
$url = "http://127.0.0.1:$Port/"
$receiptDirectory = Join-Path ([IO.Path]::GetTempPath()) ('hosted-new-workbench-review-receipts-' + [guid]::NewGuid().ToString('N'))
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
$runtimeConfigBytes = [Text.Encoding]::UTF8.GetBytes(($runtimeConfig | ConvertTo-Json -Depth 20 -Compress))

function Write-HttpResponse {
    param(
        [Parameter(Mandatory = $true)][IO.Stream]$Stream,
        [Parameter(Mandatory = $true)][int]$StatusCode,
        [Parameter(Mandatory = $true)][string]$StatusText,
        [Parameter(Mandatory = $true)][string]$ContentType,
        [Parameter(Mandatory = $true)][byte[]]$Body,
        [Parameter(Mandatory = $true)][bool]$IncludeBody
    )

    $headers = @(
        "HTTP/1.1 $StatusCode $StatusText",
        "Content-Type: $ContentType",
        "Content-Length: $($Body.Length)",
        'Cache-Control: no-store',
        "Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
        'X-Content-Type-Options: nosniff',
        'Referrer-Policy: no-referrer',
        'Connection: close',
        '',
        ''
    ) -join "`r`n"
    $headerBytes = [Text.Encoding]::ASCII.GetBytes($headers)
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($IncludeBody -and $Body.Length -gt 0) {
        $Stream.Write($Body, 0, $Body.Length)
    }
    $Stream.Flush()
}

function Test-RequestToken {
    param(
        [AllowNull()][string]$Candidate,
        [Parameter(Mandatory = $true)][string]$Expected
    )

    if ([string]::IsNullOrWhiteSpace($Candidate) -or $Candidate.Length -ne $Expected.Length) {
        return $false
    }
    $candidateBytes = [Text.Encoding]::ASCII.GetBytes($Candidate)
    $expectedBytes = [Text.Encoding]::ASCII.GetBytes($Expected)
    return [Security.Cryptography.CryptographicOperations]::FixedTimeEquals($candidateBytes, $expectedBytes)
}

function Read-HttpRequestBody {
    param(
        [Parameter(Mandatory = $true)][IO.StreamReader]$Reader,
        [Parameter(Mandatory = $true)][hashtable]$Headers,
        [ValidateRange(1, 16777216)][int]$MaximumBytes = 16777216
    )

    $contentLengthValue = [string]$Headers['Content-Length']
    $contentLength = 0
    if (-not [int]::TryParse($contentLengthValue, [ref]$contentLength) -or $contentLength -lt 1 -or $contentLength -gt $MaximumBytes) {
        throw 'Request body length is invalid'
    }
    $buffer = New-Object char[] $contentLength
    $offset = 0
    while ($offset -lt $contentLength) {
        $read = $Reader.ReadBlock($buffer, $offset, $contentLength - $offset)
        if ($read -le 0) {
            throw 'Request body ended before Content-Length bytes were read'
        }
        $offset += $read
    }
    return -join $buffer
}

$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $Port)
$allowedHosts = @("127.0.0.1:$Port", "localhost:$Port")
$evaluationPool = [RunspaceFactory]::CreateRunspacePool(1, 1)
$modelPool = [RunspaceFactory]::CreateRunspacePool(1, 1)
$evaluationRequests = [Collections.Generic.List[object]]::new()
try {
    $evaluationPool.Open()
    $modelPool.Open()
    $listener.Start()
    if (-not $NoLaunch) {
        Start-Process $url
    }

    $shutdownRequested = $false
    while (-not $shutdownRequested) {
        Receive-SavedRuleEvaluationRequests -Requests $evaluationRequests -WriteResponse ${function:Write-HttpResponse}
        if ($OwnerProcessId -and -not (Get-Process -Id $OwnerProcessId -ErrorAction SilentlyContinue)) {
            break
        }
        $acceptTask = $listener.AcceptTcpClientAsync()
        while (-not $acceptTask.Wait(250)) {
            Receive-SavedRuleEvaluationRequests -Requests $evaluationRequests -WriteResponse ${function:Write-HttpResponse}
            if ($OwnerProcessId -and -not (Get-Process -Id $OwnerProcessId -ErrorAction SilentlyContinue)) {
                $shutdownRequested = $true
                break
            }
        }
        if ($shutdownRequested) {
            break
        }
        $client = $acceptTask.GetAwaiter().GetResult()
        $stream = $null
        $deferredResponse = $false
        try {
            $stream = $client.GetStream()
            $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::UTF8, $false, 1024, $true)
            $requestLine = $reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($requestLine)) {
                continue
            }
            $requestHeaders = @{}
            while ($true) {
                $headerLine = $reader.ReadLine()
                if ([string]::IsNullOrEmpty($headerLine)) {
                    break
                }
                if ($headerLine -match '^(?<name>[^:]+):\s*(?<value>.*)$') {
                    $requestHeaders[[string]$Matches['name']] = [string]$Matches['value']
                }
            }

            if ($requestLine -notmatch '^(?<method>[A-Z]+) (?<target>\S+) HTTP/1\.[01]$') {
                Write-HttpResponse -Stream $stream -StatusCode 400 -StatusText 'Bad Request' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Bad Request')) -IncludeBody $true
                continue
            }

            $method = [string]$Matches['method']
            $requestUri = [Uri]("http://127.0.0.1$($Matches['target'])")
            $requestHost = [string]$requestHeaders['Host']
            if ([string]::IsNullOrWhiteSpace($requestHost) -or $requestHost.Trim() -notin $allowedHosts) {
                Write-HttpResponse -Stream $stream -StatusCode 421 -StatusText 'Misdirected Request' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Misdirected Request')) -IncludeBody $true
                continue
            }
            if ($method -in @('GET', 'HEAD') -and $requestUri.AbsolutePath -eq '/shutdown-config') {
                $shutdownConfigBytes = [Text.Encoding]::UTF8.GetBytes((@{ shutdownToken = $ShutdownToken } | ConvertTo-Json -Compress))
                Write-HttpResponse -Stream $stream -StatusCode 200 -StatusText 'OK' -ContentType 'application/json; charset=utf-8' -Body $shutdownConfigBytes -IncludeBody ($method -eq 'GET')
                continue
            }
            if ($method -in @('GET', 'HEAD') -and $requestUri.AbsolutePath -eq '/runtime-config') {
                try {
                    $runtimeConfig | Add-Member -NotePropertyName ruleAssistance -NotePropertyValue (Get-RuleAssistanceRuntime @assistanceParameters) -Force
                    $reviewRuntime = Get-RelationshipReviewRuntime -RepositoryRoot $RepositoryRoot -WorkingDatabasePath $WorkingDatabasePath
                    $runtimeConfig | Add-Member -NotePropertyName relationshipReview -NotePropertyValue $reviewRuntime -Force
                    $runtimeConfig | Add-Member -NotePropertyName workingDataInitialized -NotePropertyValue $true -Force
                }
                catch {
                    if ($_.Exception.GetBaseException().Data['WorkingStoreCode'] -cne 'not-initialized') { throw }
                    $runtimeConfig | Add-Member -NotePropertyName ruleAssistance -NotePropertyValue $null -Force
                    $runtimeConfig | Add-Member -NotePropertyName relationshipReview -NotePropertyValue $null -Force
                    $runtimeConfig | Add-Member -NotePropertyName workingDataInitialized -NotePropertyValue $false -Force
                }
                $runtimeConfigBytes = [Text.Encoding]::UTF8.GetBytes(($runtimeConfig | ConvertTo-Json -Depth 20 -Compress))
                Write-HttpResponse -Stream $stream -StatusCode 200 -StatusText 'OK' -ContentType 'application/json; charset=utf-8' -Body $runtimeConfigBytes -IncludeBody ($method -eq 'GET')
                continue
            }
            if ($method -eq 'POST' -and $requestUri.AbsolutePath -eq '/working-data') {
                if (-not (Test-RequestToken -Candidate ([string]$requestHeaders['X-Workbench-Operation-Token']) -Expected $OperationToken)) {
                    Write-HttpResponse -Stream $stream -StatusCode 403 -StatusText 'Forbidden' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Forbidden')) -IncludeBody $true
                    continue
                }
                try {
                    $body = Read-HttpRequestBody -Reader $reader -Headers $requestHeaders
                    $request = Start-WorkbenchModelRequest -RunspacePool $modelPool -Client $client -RequestBody $body `
                        -DatabasePath $WorkingDatabasePath -EvaluatorCommand $EvaluatorCommand
                    if ($null -eq $request) {
                        $envelope = $body | ConvertFrom-Json -AsHashtable -Depth 100 -DateKind String
                        $operation = [Text.UTF8Encoding]::new($false, $true).GetString([Convert]::FromBase64String([string]$envelope.payloadBase64)) |
                            ConvertFrom-Json -AsHashtable -Depth 100 -DateKind String
                        $context = @{}
                        if ($operation.operation -cnotin @('cached-model-options', 'save-model-profile')) {
                            $intake = if ($operation.operation -ceq 'initialize') {
                                @{ DisplayPath = (Join-Path $resolvedSiteDirectory 'workbench-display.json'); RuleIssuesPath = (Join-Path $resolvedSiteDirectory 'workbench-rule-issues.json') }
                            } else { @{ RepositoryRoot = $RepositoryRoot } }
                            $context = Get-WorkbenchStoreContext `
                                -CatalogPath (Join-Path $RepositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') `
                                -ProtectedRulesPath (Join-Path $RepositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') `
                                -Identity $runtimeConfig.maintainerIdentity -DatabasePath $WorkingDatabasePath @intake
                            if ($operation.operation -ceq 'prepare-chat') {
                                $chatRuntime = Get-RuleAssistanceRuntime @assistanceParameters
                                $context.chatAuthoritySha256 = $chatRuntime.authoritySha256
                                $context.ruleIssuesSha256 = $chatRuntime.ruleIssuesSha256
                            }
                        }
                        $value = Invoke-WorkbenchWorkingDataRequest -DatabasePath $WorkingDatabasePath -RequestBody $body -Context $context
                        $result = @{ value = $value } | ConvertTo-Json -Depth 100 -Compress
                        Write-HttpResponse -Stream $stream -StatusCode 200 -StatusText 'OK' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($result)) -IncludeBody $true
                    } else {
                        $evaluationRequests.Add($request)
                        $deferredResponse = $true
                    }
                } catch {
                    $exception = $_.Exception.GetBaseException()
                    $code = [string]$exception.Data['WorkingStoreCode']
                    $knownFailure = -not [string]::IsNullOrEmpty($code)
                    if (-not $knownFailure) { $code = 'invalid-input' }
                    Write-Warning "Working-data request rejected: $code"
                    $message = if ($knownFailure) { $exception.Message } else { 'A supported working-data operation is required.' }
                    $failure = @{ error = @{ code = $code; message = $message } } | ConvertTo-Json -Compress
                    $status = if ($code -ceq 'invalid-input') { 400 } else { 409 }
                    $statusText = if ($status -eq 400) { 'Bad Request' } else { 'Conflict' }
                    Write-HttpResponse -Stream $stream -StatusCode $status -StatusText $statusText -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($failure)) -IncludeBody $true
                }
                continue
            }
            if ($method -eq 'POST' -and $requestUri.AbsolutePath -eq '/shutdown') {
                $providedToken = [string]$requestHeaders['X-Workbench-Shutdown-Token']
                if (-not (Test-RequestToken -Candidate $providedToken -Expected $ShutdownToken)) {
                    Write-HttpResponse -Stream $stream -StatusCode 403 -StatusText 'Forbidden' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Forbidden')) -IncludeBody $true
                    continue
                }
                Write-HttpResponse -Stream $stream -StatusCode 200 -StatusText 'OK' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('{"status":"shutting-down"}')) -IncludeBody $true
                $shutdownRequested = $true
                continue
            }

            if ($method -eq 'POST' -and $requestUri.AbsolutePath -eq '/check-relationships') {
                if (-not (Test-RequestToken -Candidate ([string]$requestHeaders['X-Workbench-Operation-Token']) -Expected $OperationToken)) {
                    Write-HttpResponse -Stream $stream -StatusCode 403 -StatusText 'Forbidden' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Forbidden')) -IncludeBody $true
                    continue
                }
                try {
                    $requestBody = Read-HttpRequestBody -Reader $reader -Headers $requestHeaders
                    $reviewParameters = @{ RepositoryRoot = $RepositoryRoot; EvaluatorCommand = $EvaluatorCommand; ReceiptDirectory = $receiptDirectory; WorkingDatabasePath = $WorkingDatabasePath }
                    $evaluationRequests.Add((Start-RelationshipReviewRequest -RunspacePool $evaluationPool -Client $client -RequestBody $requestBody -Parameters $reviewParameters))
                    $deferredResponse = $true
                } catch {
                    $failure = Get-RelationshipReviewFailure 'invalid-request'
                    $failureBody = @{ error = $failure } | ConvertTo-Json -Compress
                    Write-HttpResponse -Stream $stream -StatusCode 400 -StatusText 'Bad Request' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($failureBody)) -IncludeBody $true
                }
                continue
            }

            if ($method -eq 'POST' -and $requestUri.AbsolutePath -eq '/verify-relationship-reviews') {
                if (-not (Test-RequestToken -Candidate ([string]$requestHeaders['X-Workbench-Operation-Token']) -Expected $OperationToken)) {
                    Write-HttpResponse -Stream $stream -StatusCode 403 -StatusText 'Forbidden' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Forbidden')) -IncludeBody $true
                    continue
                }
                try {
                    $body = Read-HttpRequestBody -Reader $reader -Headers $requestHeaders
                    $envelope = $body | ConvertFrom-Json -Depth 5 -DateKind String
                    $json = [Text.UTF8Encoding]::new($false, $true).GetString([Convert]::FromBase64String([string]$envelope.payloadBase64))
                    $verification = Test-RelationshipReviewApproval -Request ($json | ConvertFrom-Json -Depth 100 -DateKind String) -RepositoryRoot $RepositoryRoot -ReceiptDirectory $receiptDirectory -WorkingDatabasePath $WorkingDatabasePath
                    Write-HttpResponse -Stream $stream -StatusCode 200 -StatusText 'OK' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes(($verification | ConvertTo-Json -Compress))) -IncludeBody $true
                } catch {
                    $failure = Get-RelationshipReviewFailure 'snapshot-changed'
                    Write-HttpResponse -Stream $stream -StatusCode 409 -StatusText 'Conflict' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes((@{ error = $failure } | ConvertTo-Json -Compress))) -IncludeBody $true
                }
                continue
            }

            if ($method -eq 'POST' -and $requestUri.AbsolutePath -eq '/assist-rule') {
                if (-not (Test-RequestToken -Candidate ([string]$requestHeaders['X-Workbench-Operation-Token']) -Expected $OperationToken)) {
                    Write-HttpResponse -Stream $stream -StatusCode 403 -StatusText 'Forbidden' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Forbidden')) -IncludeBody $true
                    continue
                }
                try {
                    $requestBody = Read-HttpRequestBody -Reader $reader -Headers $requestHeaders -MaximumBytes 1048576
                    $evaluationRequests.Add((Start-RuleAssistanceRequest -RunspacePool $evaluationPool -Client $client -RequestBody $requestBody -Parameters $assistanceParameters))
                    $deferredResponse = $true
                }
                catch {
                    $failure = ConvertTo-RuleAssistanceError -ErrorRecord $_ -Diagnostic ([ordered]@{
                        schemaVersion = 1; diagnosticId = [Guid]::NewGuid().ToString('N'); recordedAt = ConvertTo-UtcTimestamp ([DateTimeOffset]::UtcNow); phase = 'request-start'
                    })
                    Write-Warning "Rule assistance could not start: $($failure.code). Diagnostic reference: $($failure.diagnosticId)"
                    $failureBody = @{ error = $failure } | ConvertTo-Json -Depth 5 -Compress
                    Write-HttpResponse -Stream $stream -StatusCode 400 -StatusText 'Bad Request' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($failureBody)) -IncludeBody $true
                }
                continue
            }

            if ($method -notin @('GET', 'HEAD')) {
                Write-HttpResponse -Stream $stream -StatusCode 405 -StatusText 'Method Not Allowed' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Method Not Allowed')) -IncludeBody $true
                continue
            }

            $relativePath = [Uri]::UnescapeDataString($requestUri.AbsolutePath).TrimStart('/')
            if ([string]::IsNullOrWhiteSpace($relativePath)) {
                $relativePath = 'index.html'
            }
            $requestedPath = [IO.Path]::GetFullPath((Join-Path $resolvedSiteDirectory $relativePath.Replace('/', [IO.Path]::DirectorySeparatorChar)))
            $sitePrefix = $resolvedSiteDirectory.TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
            if (-not $requestedPath.StartsWith($sitePrefix, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $requestedPath -PathType Leaf)) {
                Write-HttpResponse -Stream $stream -StatusCode 404 -StatusText 'Not Found' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Not Found')) -IncludeBody ($method -eq 'GET')
                continue
            }

            $contentType = switch ([IO.Path]::GetExtension($requestedPath).ToLowerInvariant()) {
                '.html' { 'text/html; charset=utf-8' }
                '.js' { 'text/javascript; charset=utf-8' }
                '.css' { 'text/css; charset=utf-8' }
                '.svg' { 'image/svg+xml' }
                '.json' { 'application/json; charset=utf-8' }
                default { 'application/octet-stream' }
            }
            $body = [IO.File]::ReadAllBytes($requestedPath)
            Write-HttpResponse -Stream $stream -StatusCode 200 -StatusText 'OK' -ContentType $contentType -Body $body -IncludeBody ($method -eq 'GET')
        }
        catch {
            if ($null -ne $stream -and $stream.CanWrite) {
                try {
                    Write-HttpResponse -Stream $stream -StatusCode 500 -StatusText 'Internal Server Error' -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes('Internal Server Error')) -IncludeBody $true
                }
                catch { }
            }
        }
        finally {
            if (-not $deferredResponse) { $client.Dispose() }
        }
    }
}
finally {
    $listener.Stop()
    try { Stop-SavedRuleEvaluationRequests -Requests $evaluationRequests }
    finally {
        $evaluationPool.Close()
        $evaluationPool.Dispose()
        $modelPool.Close()
        $modelPool.Dispose()
        if (Test-Path -LiteralPath $receiptDirectory -PathType Container) { Remove-Item -LiteralPath $receiptDirectory -Recurse -Force }
    }
}
