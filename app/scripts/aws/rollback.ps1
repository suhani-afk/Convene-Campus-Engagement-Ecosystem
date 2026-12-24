$ErrorActionPreference='Stop'
$cfg=Get-Content -Raw 'app/scripts/aws/deployment.json' | ConvertFrom-Json
$Aws='C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe'
. 'app/scripts/aws/assume-deploy.ps1' | Out-Null
$instance=(& $Aws ec2 describe-instances --region $cfg.region --instance-ids $cfg.instanceId --query 'Reservations[0].Instances[0]' --output json | ConvertFrom-Json)
if($instance.State.Name -ne 'running' -or !(($instance.Tags | Where-Object Key -eq 'ConveneDeployment').Value -eq $cfg.deploymentTag)){throw 'Tagged CONVENE instance is not running.'}
$key=(Resolve-Path $cfg.keyPath).Path; $ip=$instance.PublicIpAddress
& ssh -i $key -o IdentitiesOnly=yes -o BatchMode=yes "ec2-user@$ip" 'sudo test -f /opt/convene/previous/server.js && sudo ln -s "$(readlink -f /opt/convene/previous)" /opt/convene/current.pending && sudo mv -Tf /opt/convene/current.pending /opt/convene/current && sudo systemctl restart convene && curl -fsS http://127.0.0.1:3000/ >/dev/null && systemctl is-active convene'
if($LASTEXITCODE -ne 0){throw 'Rollback failed; inspect service and preserved database.'}
Write-Output 'Previous application release restored. Persistent database and uploads were retained.'
