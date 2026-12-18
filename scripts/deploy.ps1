param([string]$WebOrigin = 'http://localhost:8000')

$Region = 'ap-southeast-2'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    sam validate --lint --template-file template.yaml --region $Region
    if ($LASTEXITCODE -ne 0) { throw 'SAM validation failed.' }

    sam build --use-container --template-file template.yaml
    if ($LASTEXITCODE -ne 0) { throw 'SAM build failed.' }

    $DeployOptions = @(
        '--template-file', '.aws-sam/build/template.yaml',
        '--stack-name', 'shaadi-desk', '--region', $Region,
        '--resolve-s3', '--capabilities', 'CAPABILITY_IAM',
        '--confirm-changeset', '--no-fail-on-empty-changeset',
        '--parameter-overrides', "ParameterKey=WebOrigin,ParameterValue=$WebOrigin"
    )
    sam deploy @DeployOptions
    if ($LASTEXITCODE -ne 0) { throw 'SAM deployment failed.' }
} finally {
    Pop-Location
}
