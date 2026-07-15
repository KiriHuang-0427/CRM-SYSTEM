$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http

$baseUri = $null
$token = if ($env:ADMIN_TOKEN) { $env:ADMIN_TOKEN } else { 'acceptance-token' }
$testPrefix = [string]::Concat([char]0x9A8C, [char]0x6536, [char]0x6D4B, [char]0x8BD5, '-')

$client = [System.Net.Http.HttpClient]::new()
$client.Timeout = [TimeSpan]::FromSeconds(15)
$serverProcess = $null
$tempDirectory = $null
$dbPath = $null
$port = $null
$customerAId = $null
$customerBId = $null
$opportunityId = $null
$todoId = $null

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
  $expectedPrefix = $tempRoot.TrimEnd($separator) + $separator + 'crm-acceptance-opportunity-'
  $leaf = Split-Path -Leaf $resolvedTempDirectory

  if (!$resolvedTempDirectory.StartsWith($expectedPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or
      $leaf -notmatch '^crm-acceptance-opportunity-[0-9a-f]{32}$') {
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

  $request = [System.Net.Http.HttpRequestMessage]::new(
    [System.Net.Http.HttpMethod]::new($Method),
    "$baseUri$Path"
  )
  $request.Headers.Add('X-Admin-Token', $token)
  if ($null -ne $Body) {
    $json = $Body | ConvertTo-Json -Depth 10 -Compress
    $request.Content = [System.Net.Http.StringContent]::new(
      $json,
      [System.Text.Encoding]::UTF8,
      'application/json'
    )
  }

  $response = $client.SendAsync($request).GetAwaiter().GetResult()
  $text = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  $result = [pscustomobject]@{
    Status = [int] $response.StatusCode
    Success = [bool] $response.IsSuccessStatusCode
    Data = if ($text) { $text | ConvertFrom-Json } else { $null }
  }
  $request.Dispose()

  if (!$result.Success -and !$AllowFailure) {
    throw "HTTP $($result.Status): $text"
  }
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
  $tempName = "crm-acceptance-opportunity-$([guid]::NewGuid().ToString('N'))"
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
  if ($health.Data.schemaVersion -ne 26) {
    throw "Expected schema version 26, got $($health.Data.schemaVersion)."
  }

  $customerA = Send-CrmJson -Method POST -Path '/api/customers' -Body @{
    name = "${testPrefix}TodoLink-A"
    color = 'gray'
  }
  $customerAId = $customerA.Data.data.id

  $customerB = Send-CrmJson -Method POST -Path '/api/customers' -Body @{
    name = "${testPrefix}TodoLink-B"
    color = 'gray'
  }
  $customerBId = $customerB.Data.data.id

  $opportunity = Send-CrmJson -Method POST -Path '/api/opportunities' -Body @{
    customerId = $customerAId
    name = "${testPrefix}TodoLink-Opportunity"
    nextAction = "${testPrefix}Create Followup"
  }
  $opportunityId = $opportunity.Data.data.id

  $todo = Send-CrmJson -Method POST -Path '/api/todos' -Body @{
    text = "${testPrefix}Opportunity Todo"
    customerId = $customerAId
    opportunityId = $opportunityId
  }
  $todoId = $todo.Data.data.id
  $filtered = Send-CrmJson -Method GET -Path "/api/todos?opportunityId=$opportunityId"

  $mismatch = Send-CrmJson -Method POST -Path '/api/todos' -Body @{
    text = "${testPrefix}Bad Link"
    customerId = $customerBId
    opportunityId = $opportunityId
  } -AllowFailure

  if ($mismatch.Status -ne 400) {
    throw "Expected mismatched todo association to return 400, got $($mismatch.Status)."
  }
  if ($filtered.Data.data.Count -ne 1 -or $filtered.Data.data[0].opportunityId -ne $opportunityId) {
    throw 'Opportunity todo filter did not return the expected association.'
  }

  [pscustomobject]@{
    health = $health.Data.status
    version = $health.Data.version
    schemaVersion = $health.Data.schemaVersion
    todoOpportunityId = $todo.Data.data.opportunityId
    filteredCount = $filtered.Data.data.Count
    mismatchedAssociationStatus = $mismatch.Status
  } | ConvertTo-Json -Compress
}
finally {
  if ($todoId) { try { Send-CrmJson -Method DELETE -Path "/api/todos/$todoId" | Out-Null } catch {} }
  if ($opportunityId) { try { Send-CrmJson -Method DELETE -Path "/api/opportunities/$opportunityId" | Out-Null } catch {} }
  if ($customerAId) { try { Send-CrmJson -Method DELETE -Path "/api/customers/$customerAId" | Out-Null } catch {} }
  if ($customerBId) { try { Send-CrmJson -Method DELETE -Path "/api/customers/$customerBId" | Out-Null } catch {} }
  if ($serverProcess -and !$serverProcess.HasExited) {
    $serverProcess.Kill()
    $serverProcess.WaitForExit(5000) | Out-Null
  }
  if ($serverProcess) { $serverProcess.Dispose() }
  $client.Dispose()
  Remove-VerifiedTempDirectory -TempDirectory $tempDirectory
}
