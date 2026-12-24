param(
  [string]$Aws = 'C:\Users\suhan\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe',
  [string]$Region = 'ap-south-2',
  [string]$RoleName = 'convene-deploy-20261027'
)
$ErrorActionPreference = 'Stop'
$keyFile = Join-Path (Get-Location).Path 'test-results/aws-stage-20261027/cli-identity.dpapi.json'
if (!(Test-Path $keyFile)) { throw 'Dedicated CLI identity has not been created.' }
$stored = Get-Content -Raw $keyFile | ConvertFrom-Json
Remove-Item Env:AWS_SESSION_TOKEN -ErrorAction SilentlyContinue
$env:AWS_PROFILE = ''
$env:AWS_ACCESS_KEY_ID = [Net.NetworkCredential]::new('',($stored.AccessKeyId | ConvertTo-SecureString)).Password
$env:AWS_SECRET_ACCESS_KEY = [Net.NetworkCredential]::new('',($stored.SecretAccessKey | ConvertTo-SecureString)).Password
Remove-Variable stored
$account = (& $Aws sts get-caller-identity --region $Region --query Account --output text --no-cli-pager).Trim()
$role = "arn:aws:iam::${account}:role/$RoleName"
$json = & $Aws sts assume-role --region $Region --role-arn $role --role-session-name convene-deploy --duration-seconds 3600 --query Credentials --output json --no-cli-pager
if ($LASTEXITCODE -ne 0) { throw 'Cannot assume dedicated deployment role.' }
$creds = $json | ConvertFrom-Json
$env:AWS_ACCESS_KEY_ID = $creds.AccessKeyId
$env:AWS_SECRET_ACCESS_KEY = $creds.SecretAccessKey
$env:AWS_SESSION_TOKEN = $creds.SessionToken
$env:AWS_DEFAULT_REGION = $Region
$env:AWS_PAGER = ''
Remove-Variable creds,json
$arn = (& $Aws sts get-caller-identity --region $Region --query Arn --output text --no-cli-pager).Trim()
if ($arn -notlike "arn:aws:sts::${account}:assumed-role/$RoleName/*") { throw 'Deployment role identity verification failed.' }
Write-Output "Using dedicated role $RoleName in $Region."
