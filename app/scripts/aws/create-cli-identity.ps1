param(
  [string]$Aws = 'C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe',
  [string]$SourceProfile = 'convene-audit',
  [string]$Region = 'ap-south-2',
  [string]$RoleName = 'convene-deploy-20261027',
  [string]$UserName = 'convene-cli-20261027'
)
$ErrorActionPreference = 'Stop'
$account = (& $Aws sts get-caller-identity --profile $SourceProfile --region $Region --query Account --output text --no-cli-pager).Trim()
$principal = (& $Aws sts get-caller-identity --profile $SourceProfile --region $Region --query Arn --output text --no-cli-pager).Trim()
if ($principal -ne "arn:aws:iam::${account}:root") { throw 'Expected root only for one-time identity bootstrap.' }
$found = & $Aws iam list-users --profile $SourceProfile --query "Users[?UserName=='$UserName'].Arn" --output text --no-cli-pager
if ($LASTEXITCODE -ne 0 -or $found) { throw 'Could not establish that the CONVENE IAM user is absent.' }
$dir = Join-Path (Get-Location).Path 'test-results/aws-stage-20261027'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$userArn = "arn:aws:iam::${account}:user/$UserName"
$roleArn = "arn:aws:iam::${account}:role/$RoleName"
$userPolicy = @{Version='2012-10-17';Statement=@(@{Effect='Allow';Action='sts:AssumeRole';Resource=$roleArn})} | ConvertTo-Json -Depth 10 -Compress
$trust = @{Version='2012-10-17';Statement=@(@{Effect='Allow';Principal=@{AWS="arn:aws:iam::${account}:root"};Action='sts:AssumeRole';Condition=@{StringEquals=@{'aws:PrincipalArn'=$userArn}}})} | ConvertTo-Json -Depth 10 -Compress
$policyFile=Join-Path $dir 'user-policy.json'; $trustFile=Join-Path $dir 'user-trust.json'
[IO.File]::WriteAllText($policyFile,$userPolicy); [IO.File]::WriteAllText($trustFile,$trust)
& $Aws iam create-user --profile $SourceProfile --user-name $UserName --tags 'Key=ConveneDeployment,Value=convene-20261027' --query User.UserName --output text --no-cli-pager | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'IAM user creation failed.' }
& $Aws iam put-user-policy --profile $SourceProfile --user-name $UserName --policy-name 'convene-assume-deploy' --policy-document "file://$policyFile" --no-cli-pager | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'IAM user policy failed. Review the newly created user.' }
& $Aws iam update-assume-role-policy --profile $SourceProfile --role-name $RoleName --policy-document "file://$trustFile" --no-cli-pager | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Role trust update failed. Review the new user and role.' }
$keyJson = & $Aws iam create-access-key --profile $SourceProfile --user-name $UserName --query AccessKey --output json --no-cli-pager
if ($LASTEXITCODE -ne 0) { throw 'IAM access key creation failed.' }
$key = $keyJson | ConvertFrom-Json
$secure = @{AccessKeyId=($key.AccessKeyId | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString);SecretAccessKey=($key.SecretAccessKey | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString)} | ConvertTo-Json -Compress
$keyFile = Join-Path $dir 'cli-identity.dpapi.json'
[IO.File]::WriteAllText($keyFile,$secure)
Remove-Variable key,keyJson,secure
Write-Output "Created dedicated $UserName identity; its access key is encrypted for the current Windows user at $keyFile."
