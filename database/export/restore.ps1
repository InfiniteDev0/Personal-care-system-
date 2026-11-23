# Restores both Dewlane databases from database/export (a full copy with the practice data).
# Run from the project root AFTER `pnpm db:setup` (which creates the database and the app user):
#
#   pnpm db:restore
#
# WARNING: replaces everything in the dewlane databases (MySQL and MongoDB). Refuses any other database name.

$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$root = Resolve-Path "$here\..\.."

# --- read .env ----------------------------------------------------------------------------
$envFile = Join-Path $root ".env"
if (-not (Test-Path $envFile)) { throw ".env not found. Copy .env.example to .env and fill it in first." }
$cfg = @{}
Get-Content $envFile | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*(.*)$' } | ForEach-Object { $cfg[$Matches[1]] = $Matches[2].Trim() }
$dbName = if ($cfg.MYSQL_DATABASE) { $cfg.MYSQL_DATABASE } else { "dewlane" }
$mongoName = if ($cfg.MONGODB_DATABASE) { $cfg.MONGODB_DATABASE } else { "dewlane" }
if ($dbName -ne "dewlane" -or $mongoName -ne "dewlane") { throw "Refusing to restore: both database names must be 'dewlane'." }

# --- MySQL: tables, then rows (as the app user) -------------------------------------------
$mysql = (Get-Command mysql -ErrorAction SilentlyContinue).Source
if (-not $mysql) {
  $mysql = Get-ChildItem "$env:ProgramFiles\MySQL\MySQL Server *\bin\mysql.exe" | Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $mysql) { throw "mysql.exe not found. Is MySQL Server installed?" }
$hostName = if ($cfg.MYSQL_HOST) { $cfg.MYSQL_HOST } else { "localhost" }
$port = if ($cfg.MYSQL_PORT) { $cfg.MYSQL_PORT } else { "3306" }
$env:MYSQL_PWD = $cfg.MYSQL_PASSWORD
try {
  foreach ($file in "dewlane-schema.sql", "dewlane-data.sql") {
    Write-Host "MySQL: $file ..."
    Get-Content (Join-Path $here "mysql\$file") -Raw -Encoding UTF8 |
      & $mysql --user=$($cfg.MYSQL_USER) --host=$hostName --port=$port --protocol=TCP --default-character-set=utf8mb4 $dbName
    if ($LASTEXITCODE -ne 0) { throw "$file failed" }
  }
} finally {
  Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue
}

# --- MongoDB: collections + validators + indexes, then the documents ---------------------
$mongosh = (Get-Command mongosh -ErrorAction SilentlyContinue).Source
if (-not $mongosh) { $mongosh = Join-Path $env:LOCALAPPDATA "Programs\mongosh\mongosh.exe" }
if (-not (Test-Path $mongosh)) { throw "mongosh not found. Install the MongoDB Shell first." }
$env:MONGODB_DATABASE = $mongoName
$env:DEWLANE_RESTORE = "1"
$uri = if ($cfg.MONGODB_URI) { $cfg.MONGODB_URI } else { "mongodb://localhost:27017" }
& $mongosh $uri --quiet --file (Join-Path $root "database\mongodb\init.js")
if ($LASTEXITCODE -ne 0) { throw "init.js failed" }
& $mongosh $uri --quiet --file (Join-Path $here "restore-mongo.js")
if ($LASTEXITCODE -ne 0) { throw "restore-mongo.js failed" }

Remove-Item Env:DEWLANE_RESTORE -ErrorAction SilentlyContinue
Write-Host "Done: both databases restored. Next: pnpm ml:setup (once), pnpm ml:train, pnpm dev." -ForegroundColor Green
