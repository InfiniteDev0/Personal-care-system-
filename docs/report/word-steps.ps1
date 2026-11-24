# Word steps for finish.ps1 (run as its own PowerShell process): fill in the contents and page
# numbers, save, export the PDF. Progress goes to a log file next to the PDF.
param([string]$Docx, [string]$Pdf)
$log = [System.IO.Path]::ChangeExtension($Pdf, ".log")
function Write-Step($m) { "$(Get-Date -Format HH:mm:ss)  $m" | Add-Content $log }
$word = New-Object -ComObject Word.Application; $word.Visible = $false; $word.DisplayAlerts = 0
try {
  $doc = $word.Documents.Open($Docx, $false, $false, $false); Write-Step "opened (format $($doc.CompatibilityMode))"
  $doc.Repaginate(); Write-Step "repaginated"
  foreach ($t in $doc.TablesOfContents) { $t.Update() }; Write-Step "contents filled in"
  $doc.Fields.Update() | Out-Null; Write-Step "page references filled in"
  $doc.Save(); Write-Step "saved"
  $doc.ExportAsFixedFormat($Pdf, 17, $false, 0); Write-Step "PDF exported"   # 17 = PDF, optimised for print
  Write-Step "pages: $($doc.ComputeStatistics(2))"
  $doc.Close($false)
} catch { Write-Step "ERROR $($_.Exception.Message)" } finally { $word.Quit() }
