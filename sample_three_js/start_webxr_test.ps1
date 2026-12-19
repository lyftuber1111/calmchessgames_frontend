param(
  [string]$ProjectFolder = "",
  [int]$Port = 8080
)

$Root = "C:\Users\lyftu\gemini_3\updated_html_js_0\calmchessgames_frontend"

if (-not $ProjectFolder) {
  $Folders = Get-ChildItem -Path $Root -Directory | Where-Object { $_.Name -like "*three_js*" }
  if ($Folders.Count -eq 0) {
    Write-Host "No *_three_js folders found in $Root" -ForegroundColor Red
    exit 1
  } elseif ($Folders.Count -eq 1) {
    $TargetDir = $Folders[0].FullName
  } else {
    Write-Host "Select a Three.js project to launch:" -ForegroundColor Cyan
    for ($i = 0; $i -lt $Folders.Count; $i++) {
      Write-Host "  [$($i + 1)] $($Folders[$i].Name)"
    }
    $Choice = Read-Host "Enter number"
    $TargetDir = $Folders[[int]$Choice - 1].FullName
  }
} else {
  $TargetDir = Join-Path $Root $ProjectFolder
}

$Url = "http://localhost:$Port"
Write-Host "Serving $TargetDir at $Url (Press Ctrl+C to stop)..." -ForegroundColor Green

# Locate Google Chrome explicitly
$ChromePaths = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
)
$ChromeExe = $ChromePaths | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($ChromeExe) {
  Start-Process -FilePath $ChromeExe -ArgumentList "--auto-open-devtools-for-tabs", $Url
} else {
  Write-Host "Chrome not found in standard paths; opening default browser..." -ForegroundColor Yellow
  Start-Process $Url
}

Set-Location $TargetDir
python -m http.server $Port
