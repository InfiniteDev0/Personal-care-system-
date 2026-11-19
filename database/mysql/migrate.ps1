# Applies ONE migration file to the existing dewlane database, as the app user (keeps all data).
# Run from the project root, once per file:
#   powershell -ExecutionPolicy Bypass -File database\mysql\migrate.ps1 migrations\<file>.sql
#
# Fresh installs don't need this: schema.sql already includes every migration.

param([Parameter(Mandatory = $true)][string]$File)

$ErrorActionPreference = "Stop"
$root = Resolve-Path "$PSScriptRoot\..\.."

$cfg = @{}
Get-Content (Join-Path $root ".env") | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*(.*)$' } | ForEach-Object { $cfg[$Matches[1]] = $Matches[2].Trim() }

$mysql = (Get-Command mysql -ErrorAction SilentlyContinue).Source
if (-not $mysql) {
  $mysql = Get-ChildItem "$env:ProgramFiles\MySQL\MySQL Server *\bin\mysql.exe" | Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}

$path = if (Test-Path $File) { $File } else { Join-Path $PSScriptRoot $File }
$hostName = if ($cfg.MYSQL_HOST) { $cfg.MYSQL_HOST } else { "localhost" }
$port = if ($cfg.MYSQL_PORT) { $cfg.MYSQL_PORT } else { "3306" }
$env:MYSQL_PWD = $cfg.MYSQL_PASSWORD
try {
  Write-Host "Applying $path ..."
  Get-Content $path -Raw -Encoding UTF8 |
    & $mysql --user=$($cfg.MYSQL_USER) --host=$hostName --port=$port --protocol=TCP --default-character-set=utf8mb4 $cfg.MYSQL_DATABASE
  if ($LASTEXITCODE -ne 0) { throw "$path failed (already applied?)" }
} finally {
  Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue
}
Write-Host "Done." -ForegroundColor Green
