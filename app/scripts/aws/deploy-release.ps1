param([Parameter(Mandatory=$true)][string]$LinuxRuntimeArchive)
$ErrorActionPreference='Stop'
$cfg=Get-Content -Raw 'app/scripts/aws/deployment.json' | ConvertFrom-Json
$archive=(Resolve-Path $LinuxRuntimeArchive).Path
if((Get-Item $archive).Length -lt 1000000){throw 'Runtime archive is unexpectedly small.'}
& 'app/scripts/aws/manage.ps1' backup
$Aws='C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe'
. 'app/scripts/aws/assume-deploy.ps1' | Out-Null
$instance=(& $Aws ec2 describe-instances --region $cfg.region --instance-ids $cfg.instanceId --query 'Reservations[0].Instances[0]' --output json | ConvertFrom-Json)
if($instance.State.Name -ne 'running' -or !(($instance.Tags | Where-Object Key -eq 'ConveneDeployment').Value -eq $cfg.deploymentTag)){throw 'Tagged CONVENE instance is not running.'}
$ip=$instance.PublicIpAddress; $key=(Resolve-Path $cfg.keyPath).Path
$name="convene-runtime-$([guid]::NewGuid().ToString('N')).tar.gz"
& scp -B -i $key -o IdentitiesOnly=yes $archive "ec2-user@${ip}:/home/ec2-user/$name"
if($LASTEXITCODE -ne 0){throw 'Runtime transfer failed.'}
& ssh -i $key -o IdentitiesOnly=yes -o BatchMode=yes "ec2-user@$ip" "bash /home/ec2-user/install-release.sh /home/ec2-user/$name"
if($LASTEXITCODE -ne 0){throw 'Release installation failed; inspect service status.'}
Write-Output 'New release is active. Persistent SQLite and uploads were retained.'
