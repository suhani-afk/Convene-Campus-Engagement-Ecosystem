param(
  [Parameter(Mandatory=$true)][string]$BackupPath,
  [switch]$ConfirmPermanentRemoval
)
$ErrorActionPreference='Stop'
if(!$ConfirmPermanentRemoval){throw 'Specify -ConfirmPermanentRemoval only after reviewing this script and saving a backup.'}
$backup=(Resolve-Path $BackupPath).Path
if((Get-Item $backup).Length -lt 1024){throw 'Backup archive is missing or unexpectedly small.'}
$cfg=Get-Content -Raw 'app/scripts/aws/deployment.json' | ConvertFrom-Json
$Aws='C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe'
. 'app/scripts/aws/assume-deploy.ps1' | Out-Null
$instance=(& $Aws ec2 describe-instances --region $cfg.region --instance-ids $cfg.instanceId --query 'Reservations[0].Instances[0]' --output json | ConvertFrom-Json)
$volume=(& $Aws ec2 describe-volumes --region $cfg.region --volume-ids $cfg.volumeId --query 'Volumes[0]' --output json | ConvertFrom-Json)
$sg=(& $Aws ec2 describe-security-groups --region $cfg.region --group-ids $cfg.securityGroupId --query 'SecurityGroups[0]' --output json | ConvertFrom-Json)
$key=(& $Aws ec2 describe-key-pairs --region $cfg.region --key-names $cfg.keyPairName --query 'KeyPairs[0]' --output json | ConvertFrom-Json)
foreach($resource in @($instance,$volume,$sg,$key)){
  if(!$resource -or !(($resource.Tags | Where-Object Key -eq 'ConveneDeployment' | Select-Object -First 1).Value -eq $cfg.deploymentTag)){
    throw 'A CONVENE resource is missing or its ownership tag does not match. No cleanup performed.'
  }
}
Write-Output "Backup verified at $backup. Terminating only $($cfg.instanceId)."
if($instance.State.Name -ne 'terminated'){
  & $Aws ec2 terminate-instances --region $cfg.region --instance-ids $cfg.instanceId --query 'TerminatingInstances[0].CurrentState.Name' --output text
  if($LASTEXITCODE -ne 0){throw 'Instance termination failed.'}
  & $Aws ec2 wait instance-terminated --region $cfg.region --instance-ids $cfg.instanceId
  if($LASTEXITCODE -ne 0){throw 'Instance termination did not complete.'}
}
& $Aws ec2 wait volume-available --region $cfg.region --volume-ids $cfg.volumeId
if($LASTEXITCODE -ne 0){throw 'Persistent volume did not detach; it was preserved.'}
& $Aws ec2 delete-volume --region $cfg.region --volume-id $cfg.volumeId
if($LASTEXITCODE -ne 0){throw 'Volume deletion failed; inspect it before continuing.'}
$sgDeleted=$false
for($attempt=0;$attempt -lt 20;$attempt++){
  try {
    & $Aws ec2 delete-security-group --region $cfg.region --group-id $cfg.securityGroupId 2>$null
    if($LASTEXITCODE -eq 0){$sgDeleted=$true;break}
  } catch {}
  Start-Sleep -Seconds 3
}
if(!$sgDeleted){throw 'Security group deletion failed after network-interface release retries.'}
& $Aws ec2 delete-key-pair --region $cfg.region --key-name $cfg.keyPairName
if($LASTEXITCODE -ne 0){throw 'Key pair deletion failed.'}
Remove-Item Env:AWS_ACCESS_KEY_ID,Env:AWS_SECRET_ACCESS_KEY,Env:AWS_SESSION_TOKEN -ErrorAction SilentlyContinue
$profile='convene-audit'
$userTags=& $Aws iam list-user-tags --profile $profile --user-name $cfg.userName --query Tags --output json | ConvertFrom-Json
$roleTags=& $Aws iam list-role-tags --profile $profile --role-name $cfg.roleName --query Tags --output json | ConvertFrom-Json
if(!(($userTags | Where-Object Key -eq 'ConveneDeployment').Value -eq $cfg.deploymentTag) -or !(($roleTags | Where-Object Key -eq 'ConveneDeployment').Value -eq $cfg.deploymentTag)){
  throw 'IAM ownership tag mismatch. EC2 cleanup finished; IAM identity retained for review.'
}
$keys=& $Aws iam list-access-keys --profile $profile --user-name $cfg.userName --query 'AccessKeyMetadata[*].AccessKeyId' --output text
foreach($id in ($keys -split '\s+' | Where-Object {$_})){
  & $Aws iam delete-access-key --profile $profile --user-name $cfg.userName --access-key-id $id
  if($LASTEXITCODE -ne 0){throw 'IAM access key deletion failed.'}
}
& $Aws iam delete-user-policy --profile $profile --user-name $cfg.userName --policy-name 'convene-assume-deploy'
if($LASTEXITCODE -ne 0){throw 'IAM user policy deletion failed.'}
& $Aws iam delete-user --profile $profile --user-name $cfg.userName
if($LASTEXITCODE -ne 0){throw 'IAM user deletion failed.'}
& $Aws iam delete-role-policy --profile $profile --role-name $cfg.roleName --policy-name 'convene-limited-ec2'
if($LASTEXITCODE -ne 0){throw 'IAM role policy deletion failed.'}
& $Aws iam delete-role --profile $profile --role-name $cfg.roleName
if($LASTEXITCODE -ne 0){throw 'IAM role deletion failed.'}
Write-Output 'CONVENE EC2, EBS, security group, key pair, IAM user, and IAM role deleted. Existing VPC/subnet and local backups were not touched.'
