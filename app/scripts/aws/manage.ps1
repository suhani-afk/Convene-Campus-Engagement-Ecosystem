param(
  [Parameter(Mandatory=$true)]
  [ValidateSet('status','restart','backup','stop','start')]
  [string]$Action
)
$ErrorActionPreference='Stop'
$Aws='C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe'
$config=Get-Content -Raw 'app/scripts/aws/deployment.json' | ConvertFrom-Json
. 'app/scripts/aws/assume-deploy.ps1' | Out-Null
$instance=(& $Aws ec2 describe-instances --region $config.region --instance-ids $config.instanceId --query 'Reservations[0].Instances[0]' --output json | ConvertFrom-Json)
if($LASTEXITCODE -ne 0 -or !$instance){throw 'Deployment instance is unavailable.'}
$tag=$instance.Tags | Where-Object Key -eq 'ConveneDeployment' | Select-Object -First 1
if($tag.Value -ne $config.deploymentTag){throw 'Instance tag mismatch: refusing to operate.'}
$ip=$instance.PublicIpAddress
$key=(Resolve-Path $config.keyPath).Path
if($Action -eq 'status'){
  Write-Output "Instance: $($instance.InstanceId) $($instance.State.Name); public IP: $ip; EBS volume: $($config.volumeId)"
  if($instance.State.Name -eq 'running'){
    & ssh -n -i $key -o IdentitiesOnly=yes -o BatchMode=yes "ec2-user@$ip" 'systemctl is-active convene nginx; df -h / | tail -1'
  }
  exit
}
if($Action -eq 'stop'){
  if($instance.State.Name -ne 'running'){throw 'Instance is not running.'}
  & $Aws ec2 stop-instances --region $config.region --instance-ids $config.instanceId --query 'StoppingInstances[0].CurrentState.Name' --output text
  if($LASTEXITCODE -ne 0){throw 'Stop failed.'}
  Write-Output 'EBS persists and continues to incur charges. The public IP and HTTPS certificate binding may change on start.'
  exit
}
if($Action -eq 'start'){
  if($instance.State.Name -ne 'stopped'){throw 'Instance is not stopped.'}
  & $Aws ec2 start-instances --region $config.region --instance-ids $config.instanceId --query 'StartingInstances[0].CurrentState.Name' --output text
  if($LASTEXITCODE -ne 0){throw 'Start failed.'}
  & $Aws ec2 wait instance-running --region $config.region --instance-ids $config.instanceId
  $newIp=(& $Aws ec2 describe-instances --region $config.region --instance-ids $config.instanceId --query 'Reservations[0].Instances[0].PublicIpAddress' --output text).Trim()
  Write-Output "Instance running at $newIp. Run rebind-ip.ps1 to update AUTH_URL and the trusted certificate before using it."
  exit
}
if($instance.State.Name -ne 'running' -or !$ip){throw 'Instance must be running.'}
if($Action -eq 'restart'){
  & ssh -n -i $key -o IdentitiesOnly=yes -o BatchMode=yes "ec2-user@$ip" 'sudo systemctl restart convene && systemctl is-active convene'
  if($LASTEXITCODE -ne 0){throw 'Application restart failed.'}
  exit
}
if($Action -eq 'backup'){
  & 'app/scripts/aws/backup.ps1' -HostIp $ip -KeyPath $config.keyPath
  if($LASTEXITCODE -ne 0){throw 'Backup failed.'}
  exit
}
