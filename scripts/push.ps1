# First-time setup: create the GitHub repo, push, turn on automatic publishing.
# Run from anywhere:  powershell -ExecutionPolicy Bypass -File scripts\push.ps1
# Needs Git and the GitHub CLI (https://cli.github.com), logged in once with: gh auth login
$ErrorActionPreference = "Continue"   # native git/gh write progress to stderr; failures are checked with $LASTEXITCODE
$repoName = "deepflow-rag-workshop"
Set-Location (Split-Path -Parent $PSScriptRoot)

foreach ($tool in "git", "gh") {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Write-Host "$tool is not installed. Install it, then run this script again."; exit 1 }
}
gh auth status 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host "Logging in to GitHub..."; gh auth login }
$user = (gh api user --jq .login).Trim()
Write-Host "GitHub account: $user"

# Fill in the real links
$utf8 = New-Object System.Text.UTF8Encoding $false
Get-ChildItem -Recurse -File -Include *.md, *.html, *.py | Where-Object { $_.FullName -notmatch "\\\.git\\" } | ForEach-Object {
  $text = [IO.File]::ReadAllText($_.FullName)
  if ($text.Contains("YOUR-HANDLE")) { [IO.File]::WriteAllText($_.FullName, $text.Replace("YOUR-HANDLE", $user), $utf8); Write-Host "links updated: $($_.Name)" }
}

if (-not (Test-Path .git)) { git init -b main | Out-Null }
git add -A
git -c user.name="$user" -c user.email="$user@users.noreply.github.com" commit -m "DeepFlow RAG & Evaluation workshop" 2>$null | Out-Null

gh repo view "$user/$repoName" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  gh repo create $repoName --public --source . --remote origin --push --description "DeepFlow GenAI Session 4: RAG & Evaluation workshop"
} else {
  if (-not (git remote 2>$null | Select-String -Quiet "origin")) { git remote add origin "https://github.com/$user/$repoName.git" }
  git push -u origin main
}

# GitHub Pages built by the workflow (ignore the error if it is already on)
gh api -X POST "repos/$user/$repoName/pages" -f build_type=workflow 2>$null | Out-Null
gh api -X PUT "repos/$user/$repoName/pages" -f build_type=workflow 2>$null | Out-Null

$secure = Read-Host "Gemini API key so the site shows real answers (press Enter to skip)" -AsSecureString
$key = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
if ($key) { $key | gh secret set GEMINI_API_KEY --repo "$user/$repoName"; Write-Host "Secret GEMINI_API_KEY saved." }

gh workflow run site.yml --repo "$user/$repoName" 2>$null | Out-Null
Write-Host ""
Write-Host "Done. Build progress: https://github.com/$user/$repoName/actions"
Write-Host "Site (ready in a few minutes): https://$user.github.io/$repoName/"
