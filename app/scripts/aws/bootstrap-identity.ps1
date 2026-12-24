param(
  [string]$Aws = 'C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe',
  [string]$SourceProfile = 'convene-audit',
  [string]$Region = 'ap-south-2',
  [string]$Deployment = 'convene-20261027',
  [string]$RoleName = 'convene-deploy-20261027'
)
$ErrorActionPreference = 'Stop'
$account = (& $Aws sts get-caller-identity --profile $SourceProfile --region $Region --query Account --output text --no-cli-pager).Trim()
$principal = (& $Aws sts get-caller-identity --profile $SourceProfile --region $Region --query Arn --output text --no-cli-pager).Trim()
if ($principal -ne "arn:aws:iam::${account}:root") { throw 'Expected the one-time root bootstrap identity; review the source profile.' }
$existing = & $Aws iam list-roles --profile $SourceProfile --query "Roles[?RoleName=='$RoleName'].Arn" --output text --no-cli-pager
if ($LASTEXITCODE -ne 0) { throw 'Could not verify whether the deployment role exists.' }
if ($existing) { throw "Role $RoleName already exists; refusing to modify it." }
$trust = @{ Version='2012-10-17'; Statement=@(@{Effect='Allow';Principal=@{AWS="arn:aws:iam::${account}:root"};Action='sts:AssumeRole';Condition=@{StringEquals=@{'aws:PrincipalArn'="arn:aws:iam::${account}:root"}}}) } | ConvertTo-Json -Depth 12 -Compress
$policy = @{ Version='2012-10-17'; Statement=@(
  @{Sid='ReadDeploymentContext';Effect='Allow';Action=@('ec2:Describe*');Resource='*';Condition=@{StringEquals=@{'aws:RequestedRegion'=$Region}}},
  @{Sid='CreateOnlyInRegion';Effect='Allow';Action=@('ec2:CreateSecurityGroup','ec2:ImportKeyPair','ec2:RunInstances','ec2:CreateTags');Resource='*';Condition=@{StringEquals=@{'aws:RequestedRegion'=$Region}}},
  @{Sid='OperateOnlyTaggedResources';Effect='Allow';Action=@('ec2:AuthorizeSecurityGroupIngress','ec2:RevokeSecurityGroupIngress','ec2:StopInstances','ec2:StartInstances','ec2:TerminateInstances','ec2:DeleteVolume','ec2:DeleteSecurityGroup','ec2:DeleteKeyPair');Resource='*';Condition=@{StringEquals=@{'aws:RequestedRegion'=$Region;'ec2:ResourceTag/ConveneDeployment'=$Deployment}}}
) } | ConvertTo-Json -Depth 16 -Compress
$dir = Join-Path (Get-Location).Path 'test-results/aws-stage-20261027'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$trustFile = Join-Path $dir 'trust.json'; $policyFile = Join-Path $dir 'deploy-policy.json'
[IO.File]::WriteAllText($trustFile,$trust); [IO.File]::WriteAllText($policyFile,$policy)
& $Aws iam create-role --profile $SourceProfile --role-name $RoleName --assume-role-policy-document "file://$trustFile" --tags "Key=ConveneDeployment,Value=$Deployment" --query Role.Arn --output text --no-cli-pager
if ($LASTEXITCODE -ne 0) { throw 'Role creation failed.' }
& $Aws iam put-role-policy --profile $SourceProfile --role-name $RoleName --policy-name 'convene-limited-ec2' --policy-document "file://$policyFile" --no-cli-pager
if ($LASTEXITCODE -ne 0) { throw 'Role policy attachment failed; role exists and requires review.' }
Write-Output "Dedicated role $RoleName created. No application or EC2 resources were created."
