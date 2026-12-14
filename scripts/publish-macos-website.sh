#!/usr/bin/env bash
set -euo pipefail

mode=${1:?Specify prepare or publish}
source_commit=${GITHUB_SHA:?GITHUB_SHA is required}
repository=${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}
files=(TrackMyCursor.dmg TrackMyCursor-Intel.dmg)

fail() {
  echo "$*" >&2
  exit 1
}

[[ "${GITHUB_REF:-}" == refs/heads/main ]] || fail 'Select main to publish macOS installers.'
version=$(git show "$source_commit:src-tauri/tauri.conf.json" | jq -er .version)
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Expected a stable desktop version, found $version."
tag="v$version"

check_tag() {
  local remote_refs target
  remote_refs=$(git ls-remote origin "refs/tags/$tag" "refs/tags/$tag^{}")
  target=$(awk '$2 ~ /\^\{\}$/ { peeled=$1; next }
                { object=$1 } END { print (peeled ? peeled : object) }' <<<"$remote_refs")
  [[ -z "$target" || "$target" == "$source_commit" ]] ||
    fail "$tag already points at a different commit. Prepare a new desktop version on main."
}

release_metadata() {
  local result
  if result=$(gh release view "$tag" --repo "$repository" --json isDraft,assets 2>&1); then
    printf '%s\n' "$result"
  elif [[ "$result" == 'release not found' ]]; then
    printf 'null\n'
  else
    fail "$result"
  fi
}

check_tag
release=$(release_metadata)

if [[ "$mode" == prepare ]]; then
  for secret in APPLE_CERTIFICATE APPLE_CERTIFICATE_PASSWORD APPLE_TEAM_ID APPLE_ID APPLE_PASSWORD; do
    available="HAS_$secret"
    [[ "${!available:-}" == true ]] || fail "Set the $secret repository secret before publishing."
  done
  for name in "${files[@]}"; do
    if jq -e --arg name "$name" '.assets[]? | select(.name == $name)' <<<"$release" >/dev/null; then
      fail "$tag already has a macOS installer. Retry a failed publication in its original run or prepare a new version."
    fi
  done
  printf 'Ready to build macOS release %s from %s\n' "$tag" "$source_commit"
  exit 0
fi

[[ "$mode" == publish ]] || fail "Unknown mode: $mode"
artifacts=${2:?Specify the verified installer artifact directory}

for name in "${files[@]}"; do
  [[ -s "$artifacts/$name" ]] || fail "Missing verified installer $name."
  checksum=$(sha256sum "$artifacts/$name")
  read -r expected_checksum _ < "$artifacts/$name.sha256"
  [[ "${checksum%% *}" == "$expected_checksum" ]] || fail "Checksum mismatch for $name."

  published_digest=$(jq -r --arg name "$name" '.assets[]? | select(.name == $name) | .digest // "unknown"' <<<"$release")
  [[ -z "$published_digest" || "$published_digest" == "sha256:$expected_checksum" ]] ||
    fail "A different $name already exists on $tag."
done

check_main_source() {
  git fetch --no-tags origin main
  git diff --quiet "$source_commit" FETCH_HEAD -- src-tauri package.json package-lock.json scripts/build-macos-dmg.sh ||
    fail 'Desktop build inputs changed on main. Start a new release from main.'
}

check_main_source
if [[ "$release" == null ]]; then
  gh release create "$tag" --repo "$repository" --target "$source_commit" --draft \
    --title "TrackMyCursor $tag" --notes 'Notarized macOS installers for Apple Silicon and Intel.'
fi
for name in "${files[@]}"; do
  if ! jq -e --arg name "$name" '.assets[]? | select(.name == $name)' <<<"$release" >/dev/null; then
    gh release upload "$tag" "$artifacts/$name" --repo "$repository"
  fi
done

git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
pushed=false
for attempt in 1 2 3; do
  check_main_source
  git switch --detach FETCH_HEAD
  for name in "${files[@]}"; do
    cp "$artifacts/$name" "public/$name"
    git add -- "public/$name"
  done
  if git diff --cached --quiet; then
    break
  fi
  git commit -m "release: publish macOS $tag installers"
  if git push origin HEAD:refs/heads/main; then
    pushed=true
    break
  fi
  [[ "$attempt" != 3 ]] || fail 'Could not publish the installers to main.'
done

if "$pushed"; then
  deploy_commit=$(git rev-parse HEAD)
  for attempt in {1..36}; do
    status=$(gh api "repos/$repository/commits/$deploy_commit/check-runs" \
      --jq '.check_runs[] | select(.name == "Workers Builds: trackmycursor") | .conclusion // .status')
    case "$status" in
      success) break ;;
      failure|cancelled|timed_out|action_required) fail "Cloudflare production build ended with $status." ;;
    esac
    sleep 10
  done
  [[ "$status" == success ]] || fail "Cloudflare did not confirm a production build for $deploy_commit."
fi

download_dir=$(mktemp -d)
trap 'rm -rf "$download_dir"' EXIT
for name in "${files[@]}"; do
  for attempt in {1..6}; do
    if curl --http1.1 --fail --silent --show-error --max-time 25 \
      "https://trackmycursor.com/$name" -o "$download_dir/$name" &&
      cmp -s "$artifacts/$name" "$download_dir/$name"; then
      break
    fi
    sleep 5
  done
  cmp -s "$artifacts/$name" "$download_dir/$name" || fail "Production did not serve the verified $name."
done

check_tag
if [[ "$release" == null ]] || jq -e '.isDraft' <<<"$release" >/dev/null; then
  gh release edit "$tag" --repo "$repository" --draft=false
fi
printf 'Verified macOS %s downloads at https://trackmycursor.com/download\n' "$tag"
