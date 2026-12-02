param(
  [int]$Port = 8080
)

$Root = $PSScriptRoot
$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json"
  ".png"  = "image/png"
  ".svg"  = "image/svg+xml"
}

$Listener = New-Object System.Net.HttpListener
$Listener.IgnoreWriteExceptions = $true
$Listener.Prefixes.Add("http://localhost:$Port/")
$Listener.Start()
Write-Host "Serving IRON PROTOCOL at http://localhost:$Port/ (Press Ctrl+C to stop)"

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    try {
      $ReqPath = $Context.Request.Url.AbsolutePath.TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($ReqPath)) { $ReqPath = "index.html" }
      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $ReqPath))

      if (-not $FullPath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $FullPath -PathType Leaf)) {
        $Context.Response.StatusCode = 404
        $Context.Response.Close()
        continue
      }

      $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
      $Context.Response.Headers.Add("Cache-Control", "no-store")
      $Context.Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
      $Context.Response.ContentLength64 = $Bytes.Length
      $Context.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
      $Context.Response.Close()
    } catch {
      try { $Context.Response.Abort() } catch {}
    }
  }
} finally {
  $Listener.Stop()
}
