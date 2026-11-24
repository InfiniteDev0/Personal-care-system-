# Opens the built report in Microsoft Word, fills in the table of contents and page numbers,
# saves it, and exports a PDF next to it. Run by `pnpm docs:report` after build-report.mjs.
#
# Word works on a copy in a fresh temp folder, never on the file inside OneDrive (through COM,
# Word can wait forever on an invisible OneDrive or "file in use" prompt), and the Word steps
# run in their own PowerShell process (word-steps.ps1).
param([string]$Docx = (Join-Path $PSScriptRoot "Dewlane-eProject-Report.docx"))
$Pdf = [System.IO.Path]::ChangeExtension($Docx, ".pdf")
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("dewlane-report-" + (Get-Random))
New-Item -ItemType Directory $work | Out-Null
Copy-Item $Docx "$work\r.docx"
$steps = Start-Process powershell -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSScriptRoot\word-steps.ps1`"",
  "-Docx", "`"$work\r.docx`"", "-Pdf", "`"$work\r.pdf`"" -WindowStyle Hidden -PassThru
if (-not $steps.WaitForExit(240000)) { $steps.Kill(); Write-Output "Word took more than 4 minutes; stopped." }
Get-Content "$work\r.log" -ErrorAction SilentlyContinue
if (Test-Path "$work\r.pdf") {
  Copy-Item "$work\r.docx" $Docx -Force
  Copy-Item "$work\r.pdf" $Pdf -Force
  Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
  Write-Output "Done: docs/report/Dewlane-eProject-Report.docx + .pdf"
} else {
  Write-Output "The PDF was not made; the working copy is in $work"
  exit 1
}
