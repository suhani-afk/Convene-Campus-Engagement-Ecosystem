$ErrorActionPreference='Stop'
$Aws='C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe'
$cfg=Get-Content -Raw 'app/scripts/aws/deployment.json' | ConvertFrom-Json
. 'app/scripts/aws/assume-deploy.ps1' | Out-Null
$instance=(& $Aws ec2 describe-instances --region $cfg.region --instance-ids $cfg.instanceId --query 'Reservations[0].Instances[0]' --output json | ConvertFrom-Json)
if($instance.State.Name -ne 'running' -or !(($instance.Tags | Where-Object Key -eq 'ConveneDeployment').Value -eq $cfg.deploymentTag)){throw 'Tagged CONVENE instance is not running.'}
$ip=$instance.PublicIpAddress
if(!$ip){throw 'Instance has no public IP.'}
$sg=(& $Aws ec2 describe-security-groups --region $cfg.region --group-ids $cfg.securityGroupId --query 'SecurityGroups[0]' --output json | ConvertFrom-Json)
if(!(($sg.Tags | Where-Object Key -eq 'ConveneDeployment').Value -eq $cfg.deploymentTag)){throw 'Security group tag mismatch.'}
$myIp=(Invoke-RestMethod 'https://checkip.amazonaws.com' -TimeoutSec 10).Trim()
$oldCidr=(($sg.IpPermissions | Where-Object FromPort -eq 22 | Select-Object -First 1).IpRanges | Select-Object -First 1).CidrIp
if(!$oldCidr){throw 'Expected one CONVENE SSH ingress rule.'}
if($oldCidr -ne "$myIp/32"){
  & $Aws ec2 authorize-security-group-ingress --region $cfg.region --group-id $cfg.securityGroupId --protocol tcp --port 22 --cidr "$myIp/32" | Out-Null
  if($LASTEXITCODE -ne 0){throw 'Could not allow current SSH IP.'}
  & $Aws ec2 revoke-security-group-ingress --region $cfg.region --group-id $cfg.securityGroupId --protocol tcp --port 22 --cidr $oldCidr | Out-Null
  if($LASTEXITCODE -ne 0){throw 'Could not remove old SSH IP; review the security group.'}
}
$key=(Resolve-Path $cfg.keyPath).Path
& ssh -i $key -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=accept-new "ec2-user@$ip" "bash /home/ec2-user/rebind-ip.sh $ip"
if($LASTEXITCODE -ne 0){throw 'IP certificate rebind failed; inspect the service before use.'}
Write-Output "Live URL: https://$ip/"
