#!/usr/bin/env bash
# First-time setup: create the GitHub repo, push, turn on automatic publishing.
# Needs git and the GitHub CLI (https://cli.github.com), logged in once with: gh auth login
set -euo pipefail
REPO=deepflow-rag-workshop
cd "$(dirname "$0")/.."
for t in git gh; do command -v "$t" >/dev/null || { echo "$t is not installed"; exit 1; }; done
gh auth status >/dev/null 2>&1 || gh auth login
USER_LOGIN=$(gh api user --jq .login)
echo "GitHub account: $USER_LOGIN"
grep -rl --include='*.md' --include='*.html' --include='*.py' YOUR-HANDLE . 2>/dev/null | grep -v '^./.git/' | while read -r f; do
  sed -i.bak "s/YOUR-HANDLE/$USER_LOGIN/g" "$f" && rm -f "$f.bak" && echo "links updated: $f"; done
[ -d .git ] || git init -b main >/dev/null
git add -A
git -c user.name="$USER_LOGIN" -c user.email="$USER_LOGIN@users.noreply.github.com" commit -m "DeepFlow RAG & Evaluation workshop" >/dev/null 2>&1 || true
if gh repo view "$USER_LOGIN/$REPO" >/dev/null 2>&1; then
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$USER_LOGIN/$REPO.git"
  git push -u origin main
else
  gh repo create "$REPO" --public --source . --remote origin --push --description "DeepFlow GenAI Session 4: RAG & Evaluation workshop"
fi
gh api -X POST "repos/$USER_LOGIN/$REPO/pages" -f build_type=workflow >/dev/null 2>&1 || \
gh api -X PUT  "repos/$USER_LOGIN/$REPO/pages" -f build_type=workflow >/dev/null 2>&1 || true
read -rsp "Gemini API key so the site shows real answers (Enter to skip): " KEY; echo
[ -n "$KEY" ] && printf %s "$KEY" | gh secret set GEMINI_API_KEY --repo "$USER_LOGIN/$REPO" && echo "Secret saved."
gh workflow run site.yml --repo "$USER_LOGIN/$REPO" >/dev/null 2>&1 || true
echo; echo "Build progress: https://github.com/$USER_LOGIN/$REPO/actions"
echo "Site (ready in a few minutes): https://$USER_LOGIN.github.io/$REPO/"
