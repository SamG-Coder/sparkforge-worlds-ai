param(
    [int]$Port = 8765
)

$ErrorActionPreference = 'Stop'
$Root = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$RootPrefix = $Root.TrimEnd([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
$Address = [System.Net.IPAddress]::Loopback
$Listener = [System.Net.Sockets.TcpListener]::new($Address, $Port)

$MimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.htm' = 'text/html; charset=utf-8'
    '.css' = 'text/css; charset=utf-8'
    '.js' = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.webmanifest' = 'application/manifest+json; charset=utf-8'
    '.png' = 'image/png'
    '.jpg' = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.svg' = 'image/svg+xml'
    '.ico' = 'image/x-icon'
    '.sparkworld' = 'application/json; charset=utf-8'
}

function Send-Response {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        [int]$Status,
        [string]$Reason,
        [byte[]]$Body,
        [string]$ContentType = 'text/plain; charset=utf-8',
        [bool]$HeadOnly = $false
    )

    $Header = "HTTP/1.1 $Status $Reason`r`n" +
              "Content-Type: $ContentType`r`n" +
              "Content-Length: $($Body.Length)`r`n" +
              "Cache-Control: no-cache`r`n" +
              "X-Content-Type-Options: nosniff`r`n" +
              "Connection: close`r`n`r`n"
    $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
    $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
    if (-not $HeadOnly -and $Body.Length -gt 0) {
        $Stream.Write($Body, 0, $Body.Length)
    }
}

try {
    $Listener.Start()
} catch {
    Write-Host "Could not start SparkForge on port $Port." -ForegroundColor Red
    Write-Host "Another copy may already be open. Close it, or run:" -ForegroundColor Yellow
    Write-Host "  powershell -ExecutionPolicy Bypass -File .\Start-SparkForge.ps1 -Port 8766"
    Read-Host 'Press Enter to close'
    exit 1
}

$Url = "http://localhost:$Port/"
Write-Host ''
Write-Host '  SparkForge Worlds AI' -ForegroundColor Magenta
Write-Host "  Running at $Url" -ForegroundColor Green
Write-Host '  Keep this window open. Press Ctrl+C to stop.' -ForegroundColor DarkGray
Write-Host ''
Start-Process $Url

try {
    while ($true) {
        $Client = $Listener.AcceptTcpClient()
        $Stream = $null
        $Reader = $null
        try {
            $Stream = $Client.GetStream()
            $Reader = [System.IO.StreamReader]::new($Stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
            $RequestLine = $Reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($RequestLine)) { continue }

            while ($true) {
                $HeaderLine = $Reader.ReadLine()
                if ([string]::IsNullOrEmpty($HeaderLine)) { break }
            }

            $Parts = $RequestLine.Split(' ')
            if ($Parts.Length -lt 2) {
                $Body = [System.Text.Encoding]::UTF8.GetBytes('Bad request')
                Send-Response $Stream 400 'Bad Request' $Body
                continue
            }

            $Method = $Parts[0].ToUpperInvariant()
            if ($Method -ne 'GET' -and $Method -ne 'HEAD') {
                $Body = [System.Text.Encoding]::UTF8.GetBytes('Only GET and HEAD are supported.')
                Send-Response $Stream 405 'Method Not Allowed' $Body
                continue
            }

            $RawPath = $Parts[1].Split('?')[0]
            $RelativePath = [System.Uri]::UnescapeDataString($RawPath).TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
            if ([string]::IsNullOrWhiteSpace($RelativePath)) { $RelativePath = 'index.html' }

            $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelativePath))
            if (-not ($FullPath.Equals($Root, [System.StringComparison]::OrdinalIgnoreCase) -or $FullPath.StartsWith($RootPrefix, [System.StringComparison]::OrdinalIgnoreCase))) {
                $Body = [System.Text.Encoding]::UTF8.GetBytes('Forbidden')
                Send-Response $Stream 403 'Forbidden' $Body
                continue
            }

            if ([System.IO.Directory]::Exists($FullPath)) {
                $FullPath = Join-Path $FullPath 'index.html'
            }

            if (-not [System.IO.File]::Exists($FullPath)) {
                $Body = [System.Text.Encoding]::UTF8.GetBytes('Not found')
                Send-Response $Stream 404 'Not Found' $Body
                continue
            }

            $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
            $Extension = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
            $ContentType = if ($MimeTypes.ContainsKey($Extension)) { $MimeTypes[$Extension] } else { 'application/octet-stream' }
            Send-Response $Stream 200 'OK' $Bytes $ContentType ($Method -eq 'HEAD')
        } catch {
            try {
                $Body = [System.Text.Encoding]::UTF8.GetBytes('Server error')
                Send-Response $Stream 500 'Internal Server Error' $Body
            } catch {}
        } finally {
            if ($null -ne $Reader) { $Reader.Dispose() }
            if ($null -ne $Stream) { $Stream.Dispose() }
            $Client.Close()
        }
    }
} finally {
    $Listener.Stop()
}
