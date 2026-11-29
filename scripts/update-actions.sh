#!/usr/bin/env bash
# Bumps every `uses: owner/repo@<sha> # vX.Y.Z` in .github/workflows to the latest release (SHA-pinned). Needs `gh`.
set -euo pipefail
cd "$(dirname "$0")/.."

for file in .github/workflows/*.yml; do
  grep -oE '[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+@[0-9a-f]{40} # v[0-9][0-9.]*' "$file" | sort -u |
    while read -r pinned _ old_tag; do
      repo=${pinned%@*}
      old_sha=${pinned#*@}
      tag=$(gh api "repos/$repo/releases/latest" --jq .tag_name)
      [[ "$tag" == "$old_tag" ]] && continue
      read -r type sha < <(gh api "repos/$repo/git/ref/tags/$tag" --jq '.object.type+" "+.object.sha')
      [[ "$type" == "tag" ]] && sha=$(gh api "repos/$repo/git/tags/$sha" --jq .object.sha)
      sed -i.bak "s|$repo@$old_sha # $old_tag|$repo@$sha # $tag|" "$file" && rm "$file.bak"
      echo "$repo $old_tag -> $tag"
    done
done
