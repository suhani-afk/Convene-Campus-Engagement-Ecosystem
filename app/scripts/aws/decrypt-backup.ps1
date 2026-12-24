param(
  [Parameter(Mandatory=$true)][string]$EncryptedBackup,
  [Parameter(Mandatory=$true)][string]$OutputArchive
)
$ErrorActionPreference='Stop'
if(Test-Path $OutputArchive){throw 'Output archive already exists; refusing to overwrite it.'}
Add-Type -AssemblyName System.Security
$inputFile=(Resolve-Path $EncryptedBackup).Path
$cipher=[IO.File]::ReadAllBytes($inputFile)
$plain=[System.Security.Cryptography.ProtectedData]::Unprotect($cipher,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)
if($plain.Length -lt 1024){throw 'Decrypted archive is unexpectedly small.'}
[IO.File]::WriteAllBytes([IO.Path]::GetFullPath($OutputArchive),$plain)
Write-Output "Decrypted archive at $OutputArchive. Keep it private and remove it after recovery. This command does not change the server."
