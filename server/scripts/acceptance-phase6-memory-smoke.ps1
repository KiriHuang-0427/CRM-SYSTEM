$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http

$baseUri = $null
$token = if ($env:ADMIN_TOKEN) { $env:ADMIN_TOKEN } else { 'acceptance-token' }
$testPrefix = [string]::Concat([char]0x9A8C, [char]0x6536, [char]0x6D4B, [char]0x8BD5, '-Phase6-', [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(), '-')

$client = [System.Net.Http.HttpClient]::new()
$client.Timeout = [TimeSpan]::FromSeconds(20)
$serverProcess = $null
$tempDirectory = $null
$dbPath = $null
$port = $null
$customerId = $null

function Get-AvailableLocalPort {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
  try {
    $listener.Start()
    return ([System.Net.IPEndPoint] $listener.LocalEndpoint).Port
  }
  finally {
    $listener.Stop()
  }
}

function Remove-VerifiedTempDirectory {
  param([string] $TempDirectory)

  if ([string]::IsNullOrWhiteSpace($TempDirectory)) { return }
  $resolvedTempDirectory = [System.IO.Path]::GetFullPath($TempDirectory)
  $tempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
  $separator = [System.IO.Path]::DirectorySeparatorChar
  $expectedPrefix = $tempRoot.TrimEnd($separator) + $separator + 'crm-acceptance-phase6-'
  $leaf = Split-Path -Leaf $resolvedTempDirectory

  if (!$resolvedTempDirectory.StartsWith($expectedPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or
      $leaf -notmatch '^crm-acceptance-phase6-[0-9a-f]{32}$') {
    throw "Refusing to remove unverified acceptance directory: $resolvedTempDirectory"
  }
  if (Test-Path -LiteralPath $resolvedTempDirectory) {
    Remove-Item -LiteralPath $resolvedTempDirectory -Recurse -Force
  }
}

function Send-CrmJson {
  param(
    [Parameter(Mandatory)] [string] $Method,
    [Parameter(Mandatory)] [string] $Path,
    [object] $Body,
    [switch] $AllowFailure
  )
  $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::new($Method), "$baseUri$Path")
  $request.Headers.Add('X-Admin-Token', $token)
  if ($null -ne $Body) {
    $json = $Body | ConvertTo-Json -Depth 12 -Compress
    $request.Content = [System.Net.Http.StringContent]::new($json, [System.Text.Encoding]::UTF8, 'application/json')
  }
  $response = $client.SendAsync($request).GetAwaiter().GetResult()
  $text = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  $result = [pscustomobject]@{
    Status = [int] $response.StatusCode
    Success = [bool] $response.IsSuccessStatusCode
    Data = if ($text) { $text | ConvertFrom-Json } else { $null }
  }
  $request.Dispose()
  if (!$result.Success -and !$AllowFailure) { throw "HTTP $($result.Status): $text" }
  return $result
}

function Wait-CrmServer {
  param(
    [Parameter(Mandatory)] [System.Diagnostics.Process] $serverProcess,
    [Parameter(Mandatory)] [int] $Port
  )

  $deadline = [DateTime]::UtcNow.AddSeconds(30)
  while ([DateTime]::UtcNow -lt $deadline) {
    if ($serverProcess.HasExited) {
      $stdout = $serverProcess.StandardOutput.ReadToEnd()
      $stderr = $serverProcess.StandardError.ReadToEnd()
      throw "Acceptance server exited before health check. stdout: $stdout stderr: $stderr"
    }

    $ownedListener = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
      Where-Object { $_.OwningProcess -eq $serverProcess.Id })
    if ($ownedListener.Count -gt 0) {
      try {
        $health = Send-CrmJson -Method GET -Path '/api/health' -AllowFailure
        $stillOwned = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
          Where-Object { $_.OwningProcess -eq $serverProcess.Id })
        if (!$serverProcess.HasExited -and $stillOwned.Count -gt 0 -and
            $health.Success -and $health.Data.status -eq 'ok') {
          return $health
        }
      }
      catch {}
    }
    Start-Sleep -Milliseconds 100
  }
  throw "Acceptance server process $($serverProcess.Id) did not become healthy on localhost port $Port."
}

try {
  $tempName = "crm-acceptance-phase6-$([guid]::NewGuid().ToString('N'))"
  $tempDirectory = [System.IO.Path]::GetFullPath((Join-Path ([System.IO.Path]::GetTempPath()) $tempName))
  [System.IO.Directory]::CreateDirectory($tempDirectory) | Out-Null
  $dbPath = Join-Path $tempDirectory 'crm.db'
  $port = Get-AvailableLocalPort
  $baseUri = "http://127.0.0.1:$port"
  if ($baseUri -notmatch '^http://127\.0\.0\.1:\d+$') {
    throw 'This smoke script only permits the local backend.'
  }

  $psi = [System.Diagnostics.ProcessStartInfo]::new()
  $psi.FileName = 'C:\Program Files\nodejs\node.exe'
  $psi.Arguments = 'index.js'
  $psi.WorkingDirectory = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.EnvironmentVariables['REQUIRE_ADMIN_TOKEN'] = 'true'
  $psi.EnvironmentVariables['ADMIN_TOKEN'] = $token
  $psi.EnvironmentVariables['CORS_ORIGIN'] = 'http://localhost:5173'
  $psi.EnvironmentVariables['PORT'] = [string] $port
  $psi.EnvironmentVariables['DB_PATH'] = $dbPath
  $serverProcess = [System.Diagnostics.Process]::Start($psi)

  $health = Wait-CrmServer -serverProcess $serverProcess -Port $port
  if ($health.Data.schemaVersion -ne 27) {
    throw "Expected schema version 27, got $($health.Data.schemaVersion)."
  }
  $customer = Send-CrmJson -Method POST -Path '/api/customers' -Body @{ name = "${testPrefix}Customer"; color = 'gray' }
  $customerId = $customer.Data.data.id

  $original = Send-CrmJson -Method POST -Path '/api/ai/memory' -Body @{
    memoryType = 'risk'
    title = "${testPrefix}Original"
    content = "${testPrefix}Original content"
    importance = 3
  }
  $originalId = [int] $original.Data.id

  $low = Send-CrmJson -Method POST -Path "/api/memories/$originalId/correct" -Body @{
    memoryType = 'risk'
    title = "${testPrefix}Low confidence"
    content = "${testPrefix}Low confidence content"
    reason = "${testPrefix}Create low confidence sample"
    customerId = $customerId
    confidence = 0.2
  }
  $lowId = [int] $low.Data.data.correctedMemory.id

  $audit = Send-CrmJson -Method GET -Path '/api/ai/audit'
  if ($audit.Data.data.lowConfidence -lt 1 -or $audit.Data.data.corrected -lt 1) {
    throw 'Memory audit did not report low-confidence/corrected records.'
  }
  $encodedPrefix = [System.Uri]::EscapeDataString($testPrefix)
  $queue = Send-CrmJson -Method GET -Path "/api/memories/audit-queue?kind=low_confidence&keyword=$encodedPrefix"
  if (@($queue.Data.data | Where-Object { $_.id -eq $lowId }).Count -ne 1) {
    throw 'Low-confidence audit queue did not return the test memory.'
  }

  $contextBefore = Send-CrmJson -Method GET -Path "/api/context/query?customerId=$customerId&topK=100"
  if (@($contextBefore.Data.memories | Where-Object { $_.id -eq $lowId }).Count -ne 0) {
    throw 'Low-confidence memory leaked into default context.'
  }

  $high = Send-CrmJson -Method POST -Path "/api/memories/$lowId/correct" -Body @{
    memoryType = 'risk'
    title = "${testPrefix}High confidence"
    content = "${testPrefix}High confidence content"
    reason = "${testPrefix}Approve corrected fact"
    customerId = $customerId
    confidence = 0.9
  }
  $highId = [int] $high.Data.data.correctedMemory.id
  $contextAfter = Send-CrmJson -Method GET -Path "/api/context/query?customerId=$customerId&topK=100"
  if (@($contextAfter.Data.memories | Where-Object { $_.id -eq $highId }).Count -ne 1) {
    throw 'High-confidence corrected memory was not returned by default context.'
  }

  $invalidQueue = Send-CrmJson -Method GET -Path '/api/memories/audit-queue?kind=unsupported' -AllowFailure
  if ($invalidQueue.Status -ne 400) { throw 'Invalid audit queue kind must return 400.' }

  [pscustomobject]@{
    health = $health.Data.status
    version = $health.Data.version
    schemaVersion = $health.Data.schemaVersion
    lowConfidenceDetected = $audit.Data.data.lowConfidence
    correctedDetected = $audit.Data.data.corrected
    lowQueueId = $lowId
    filteredBefore = $true
    visibleAfter = $true
    invalidQueueStatus = $invalidQueue.Status
  } | ConvertTo-Json -Compress
}
finally {
  if ($customerId) { try { Send-CrmJson -Method DELETE -Path "/api/customers/$customerId" | Out-Null } catch {} }
  try {
    $encodedPrefix = [System.Uri]::EscapeDataString($testPrefix)
    $memories = Send-CrmJson -Method GET -Path "/api/memories?keyword=$encodedPrefix&limit=100"
    foreach ($memory in @($memories.Data.data)) {
      if (!$memory.isArchived) {
        try { Send-CrmJson -Method PUT -Path "/api/memories/$($memory.id)/archive" -Body @{ reason = 'Phase 6 acceptance cleanup' } | Out-Null } catch {}
      }
    }
  } catch {}
  if ($serverProcess -and !$serverProcess.HasExited) {
    $serverProcess.Kill()
    $serverProcess.WaitForExit(5000) | Out-Null
  }
  if ($serverProcess) { $serverProcess.Dispose() }
  $client.Dispose()
  Remove-VerifiedTempDirectory -TempDirectory $tempDirectory
}
