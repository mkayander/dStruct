param([Parameter(Mandatory)][ValidateSet("pause","resume")] [string] $Mode)
$ErrorActionPreference = 'Stop'
$paused = ($Mode -eq "pause").ToString().ToLowerInvariant()
$repo = 'mkayander/dStruct'
if ($Mode -eq "pause") {
  gh variable set VERCEL_DEPLOYS_PAUSED --repo $repo --body true
  if ($LASTEXITCODE) { throw 'Unable to pause the workflow' }
}
# Older commits predate vercel.json. Block their previews at project level.
# Runner previews are permanently disabled and must stay disabled.
$body = @{ previewDeploymentsDisabled = ($Mode -eq "pause") } | ConvertTo-Json -Compress
$result = $body | vercel api /v9/projects/dstruct --scope max-kayanders-projects --method PATCH --input - | ConvertFrom-Json
if ($LASTEXITCODE -or $result.name -ne 'dstruct') { throw 'Project update failed' }
$project = vercel api /v9/projects/dstruct --scope max-kayanders-projects | ConvertFrom-Json
if ($LASTEXITCODE -or $project.name -ne 'dstruct' -or [bool]$project.previewDeploymentsDisabled -ne ($Mode -eq "pause")) { throw 'Preview setting mismatch' }
if ($Mode -eq "resume") {
  gh variable set VERCEL_DEPLOYS_PAUSED --repo $repo --body false
  if ($LASTEXITCODE) { throw 'Unable to resume the workflow' }
}
if ((gh variable get VERCEL_DEPLOYS_PAUSED --repo $repo) -ne $paused) { throw 'Deployment pause mismatch' }
Write-Output "dStruct deployment pause = $paused"
