# Marks ONE Rubicon (Pago) payment as paid by sending our rubicon-webhook the same
# "paid" call Rubicon should have sent. The booking becomes paid and both
# contact-unlock emails go out.
#
# Use it only while Rubicon's webhook is not set up (see PAYMENTS.md), and only
# AFTER checking in the Pago merchant account that the money for this reference
# arrived: the webhook trusts this call and does not check with Rubicon.
#
# Run:  powershell -ExecutionPolicy Bypass -File scripts\rubicon-replay-paid.ps1
# The ApiKey you type is not printed or saved.

$url = "https://yjhfnpzqhiljkgxdbmka.supabase.co/functions/v1/rubicon-webhook"
$nuis = "M52123021A"

$reference = (Read-Host "Reference number of the paid payment (from Pago)").Trim()
if (-not $reference) {
  Write-Host "No reference given: nothing sent."
  exit 1
}

$apiKey = Read-Host "Webhook ApiKey (the RUBICON_WEBHOOK_API_KEY value)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($apiKey)
try {
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}
if (-not $plain) {
  Write-Host "No ApiKey given: nothing sent."
  exit 1
}

$body = @{ ReferenceNumber = $reference; Identifier = $nuis; Status = "paid" } | ConvertTo-Json

Write-Host ""
Write-Host "Sending 'paid' for reference $reference ..."
try {
  $r = Invoke-WebRequest -Method Put -Uri $url -Headers @{ ApiKey = $plain } `
    -ContentType "application/json" -Body $body -UseBasicParsing
  Write-Host "HTTP $($r.StatusCode)"
  Write-Host "Answer: $($r.Content)"
} catch {
  $resp = $_.Exception.Response
  if ($resp) { Write-Host "HTTP $([int]$resp.StatusCode)" }
  if ($_.ErrorDetails.Message) { Write-Host "Answer: $($_.ErrorDetails.Message)" } else { Write-Host $_.Exception.Message }
  Write-Host "404 = unknown reference, 401 = wrong ApiKey. See PAYMENTS.md."
  exit 1
}
