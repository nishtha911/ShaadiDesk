param([string]$WebOrigin = 'http://localhost:8000')

$Region = 'ap-southeast-2'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    # Messages are read by Gemini: the key comes from the environment or the gitignored .env file.
    $GeminiKey = $env:GEMINI_API_KEY
    if (-not $GeminiKey -and (Test-Path .env)) {
        $Line = Get-Content .env | Where-Object { $_ -match '^\s*GEMINI_API_KEY\s*=' } | Select-Object -First 1
        if ($Line) { $GeminiKey = ($Line -split '=', 2)[1].Trim().Trim('"', "'") }
    }
    if (-not $GeminiKey) { throw 'GEMINI_API_KEY not found. Add it to the .env file in the repo folder.' }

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
    if ($GeminiKey) { $DeployOptions += "ParameterKey=GeminiApiKey,ParameterValue=$GeminiKey" }

    sam deploy @DeployOptions
    if ($LASTEXITCODE -ne 0) { throw 'SAM deployment failed.' }
} finally {
    Pop-Location
}
