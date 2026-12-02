#!/bin/sh
command -v git-lfs >/dev/null 2>&1 || { printf >&2 "\ngit-lfs not found\n\n"; exit 2; }
refs=$(cat)
printf '%s\n' "$refs" | git lfs pre-push "$@" || exit $?
# Auto-deploy: a push of master that changed the game builds + publishes the web build in the background.
# Skip with JM_NO_DEPLOY=1; the push of branch `web` itself never triggers it.
if [ -z "$JM_NO_DEPLOY" ] && printf '%s' "$refs" | grep -q '^refs/heads/master '; then
  root=$(git rev-parse --show-toplevel)
  last=$(cat "$root/Builds/.last-deployed" 2>/dev/null)
  if [ -z "$last" ] || ! git diff --quiet "$last" HEAD -- Assets Packages ProjectSettings 2>/dev/null; then
    mkdir -p "$root/Logs/tools"
    (cd "$root" && JM_NO_DEPLOY=1 nohup node Tools/deploy-pages.mjs > Logs/tools/deploy-pages.log 2>&1 &)
    echo "pre-push: web deploy started in background (Logs/tools/deploy-pages.log)"
  fi
fi
exit 0
