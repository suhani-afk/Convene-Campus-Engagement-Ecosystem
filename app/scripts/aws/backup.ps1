param(
  [string]$HostIp = '40.192.35.106',
  [string]$KeyPath = 'test-results/aws-stage-20261027/convene-ec2-ed25519'
)
$ErrorActionPreference='Stop'
$key=(Resolve-Path $KeyPath).Path
$stamp=(Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$archive="convene-backup-$stamp.tar.gz"
$destination=Join-Path (Get-Location).Path "test-results/aws-backups/$archive"
New-Item -ItemType Directory -Path (Split-Path $destination) -Force | Out-Null
& ssh -i $key -o IdentitiesOnly=yes -o BatchMode=yes "ec2-user@$HostIp" "sudo bash /home/ec2-user/backup-server-active.txt /home/ec2-user/$archive"
if($LASTEXITCODE -ne 0){throw 'Server backup failed.'}
& scp -B -i $key -o IdentitiesOnly=yes "ec2-user@${HostIp}:/home/ec2-user/$archive" $destination
if($LASTEXITCODE -ne 0){throw 'Off-instance backup transfer failed.'}
$size=(Get-Item $destination).Length
& ssh -i $key -o IdentitiesOnly=yes -o BatchMode=yes "ec2-user@$HostIp" "rm /home/ec2-user/$archive"
if($LASTEXITCODE -ne 0){throw 'Server-side temporary backup removal failed.'}
Add-Type -AssemblyName System.Security
$plain=[IO.File]::ReadAllBytes($destination)
$cipher=[System.Security.Cryptography.ProtectedData]::Protect($plain,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)
if($cipher.Length -lt 1024){throw 'Encrypted backup is unexpectedly small.'}
$encrypted="$destination.dpapi"
[IO.File]::WriteAllBytes($encrypted,$cipher)
$round=[System.Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($encrypted),$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)
$sha=[Security.Cryptography.SHA256]::Create()
if([Convert]::ToBase64String($sha.ComputeHash($plain)) -ne [Convert]::ToBase64String($sha.ComputeHash($round))){throw 'Backup encryption verification failed.'}
Remove-Item -LiteralPath $destination
Write-Output "Encrypted off-instance backup: $encrypted ($size source bytes). Restoring requires this Windows account."
