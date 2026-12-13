<#
  Apply a SQL file to the live Supabase database.

  Usage:
    $env:SANVIC_DB_URL = "postgresql://postgres:PASSWORD@db.khbtdhvoghdlicgidgkc.supabase.co:5432/postgres"
    powershell -File scripts/apply-sql.ps1 supabase/migrations/<file>.sql

  Why Docker: this machine has no psql client and no Supabase CLI, but it does
  have Docker. The postgres image ships psql, so nothing has to be installed.

  ON_ERROR_STOP makes psql exit non-zero on the first error, so a half-applied
  migration is reported instead of silently continuing. Every migration in this
  repo is written to be safe to run twice.

  The connection string is a secret. It is read from the environment only, is
  never written to disk here, and must not be committed.
#>
param(
  [Parameter(Mandatory = $true)][string]$File
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $File)) { throw "No such file: $File" }
if (-not $env:SANVIC_DB_URL) { throw "Set SANVIC_DB_URL first (Supabase → Settings → Database → Connection string → URI)." }

$full = (Resolve-Path $File).Path
Write-Host "Applying $full"
Write-Host "Target: $($env:SANVIC_DB_URL -replace '//([^:]+):[^@]+@', '//$1:***@')"

# Feed the file on stdin so the SQL never lands in a shell history or a temp file.
Get-Content -Raw -LiteralPath $full | docker run --rm -i `
  -e PGCONNECT_TIMEOUT=20 `
  postgres:17-alpine `
  psql $env:SANVIC_DB_URL -v ON_ERROR_STOP=1 -X -q -f -

if ($LASTEXITCODE -ne 0) { throw "psql exited with $LASTEXITCODE — nothing was committed if the file wrapped in BEGIN/COMMIT failed." }
Write-Host "Done."
