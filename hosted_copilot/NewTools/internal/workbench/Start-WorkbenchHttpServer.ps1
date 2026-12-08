[CmdletBinding()]
param(
    [Parameter(Mandatory)][hashtable]$Configuration,
    [Parameter(Mandatory)][scriptblock]$OnReady,
    [int]$OwnerProcessId
)

$start = [Diagnostics.ProcessStartInfo]::new('node')
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.RedirectStandardInput = $true
$start.StandardInputEncoding = [Text.UTF8Encoding]::new($false)
$start.RedirectStandardOutput = $true
$start.ArgumentList.Add((Join-Path $PSScriptRoot 'WorkbenchHttpServer.mjs'))
$process = [Diagnostics.Process]::Start($start)
try {
    $process.StandardInput.WriteLine(($Configuration | ConvertTo-Json -Depth 20 -Compress))
    $process.StandardInput.Flush()
    $ready = $process.StandardOutput.ReadLineAsync()
    if (-not $ready.Wait(30000) -or $ready.Result -cne 'ready') { throw 'The Workbench HTTP server could not start' }
    & $OnReady
    do {
        if ($OwnerProcessId -and -not (Get-Process -Id $OwnerProcessId -ErrorAction SilentlyContinue)) {
            $process.StandardInput.Close()
            break
        }
    } while (-not $process.WaitForExit(250))
} finally {
    try {
        $process.StandardInput.Close()
        if (-not $process.WaitForExit(15000)) {
            $process.Kill($true)
            $process.WaitForExit()
            throw 'The Workbench server did not finish shutting down'
        }
        if ($process.ExitCode -ne 0) { throw 'The Workbench HTTP server stopped unexpectedly' }
    } finally { $process.Dispose() }
}
