param(
  [string]$Aws='C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe',
  [string]$Profile='convene-audit'
)
$ErrorActionPreference='Stop'
$cfg=Get-Content -Raw 'app/scripts/aws/deployment.json' | ConvertFrom-Json
$account=(& $Aws sts get-caller-identity --profile $Profile --query Account --output text).Trim()
$arn=(& $Aws sts get-caller-identity --profile $Profile --query Arn --output text).Trim()
if($arn -ne "arn:aws:iam::${account}:root"){throw 'Expected one-time IAM bootstrap identity.'}
$tags=& $Aws iam list-role-tags --profile $Profile --role-name $cfg.roleName --query Tags --output json | ConvertFrom-Json
if(!(($tags | Where-Object Key -eq 'ConveneDeployment').Value -eq $cfg.deploymentTag)){throw 'Role ownership tag mismatch.'}
$policy=@{Version='2012-10-17';Statement=@(
  @{Sid='ReadDeploymentContext';Effect='Allow';Action=@('ec2:Describe*');Resource='*';Condition=@{StringEquals=@{'aws:RequestedRegion'=$cfg.region}}},
  @{Sid='OperateOnlyTaggedResources';Effect='Allow';Action=@('ec2:AuthorizeSecurityGroupIngress','ec2:RevokeSecurityGroupIngress','ec2:StopInstances','ec2:StartInstances','ec2:TerminateInstances','ec2:DeleteVolume','ec2:DeleteSecurityGroup','ec2:DeleteKeyPair');Resource='*';Condition=@{StringEquals=@{'aws:RequestedRegion'=$cfg.region;'ec2:ResourceTag/ConveneDeployment'=$cfg.deploymentTag}}}
)} | ConvertTo-Json -Depth 14 -Compress
$path='test-results/aws-stage-20261027/operational-policy.json'
[IO.File]::WriteAllText((Join-Path (Get-Location).Path $path),$policy)
& $Aws iam put-role-policy --profile $Profile --role-name $cfg.roleName --policy-name 'convene-limited-ec2' --policy-document "file://$path"
if($LASTEXITCODE -ne 0){throw 'Role policy lockdown failed.'}
Write-Output 'CONVENE deployment role is now limited to reading EC2 and operating tagged CONVENE resources; EC2 creation permission was removed.'
