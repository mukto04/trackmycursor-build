#!/usr/bin/env bash
set -euo pipefail

target=${1:?Provide a Rust target for macOS}
output_dir=${2:?Provide a directory for the verified DMG}
case "$target" in
  aarch64-apple-darwin) architecture=arm64; filename=TrackMyCursor.dmg ;;
  x86_64-apple-darwin) architecture=x86_64; filename=TrackMyCursor-Intel.dmg ;;
  *) echo "Unsupported macOS target: $target" >&2; exit 1 ;;
esac

: "${APPLE_CERTIFICATE:?Set the base64-encoded Developer ID Application P12}"
: "${APPLE_CERTIFICATE_PASSWORD:?Set the P12 password}"
: "${APPLE_TEAM_ID:?Set the Apple Developer team ID}"
: "${APPLE_ID:?Set the Apple Developer account email}"
: "${APPLE_PASSWORD:?Set the Apple account app-specific password}"

work_dir=$(mktemp -d)
mount_dir="$work_dir/mount"
mounted=false
cleanup() {
  if "$mounted"; then
    hdiutil detach "$mount_dir" -quiet || return
  fi
  rm -rf "$work_dir"
}
trap cleanup EXIT

# Tauri signs and staples the app inside the image and signs the image itself.
APPLE_SIGNING_IDENTITY='Developer ID Application:' CI=true \
  npm run tauri -- build --target "$target" --bundles dmg -- --locked

images=("${CARGO_TARGET_DIR:-src-tauri/target}/$target/release/bundle/dmg/"*.dmg)
if [[ ${#images[@]} -ne 1 || ! -f "${images[0]}" ]]; then
  echo "Expected one freshly built DMG for $target" >&2
  exit 1
fi
dmg="$work_dir/$filename"
cp "${images[0]}" "$dmg"

# The leaf OID identifies a Developer ID Application certificate.
requirement="anchor apple generic and certificate leaf[subject.OU] = \"$APPLE_TEAM_ID\" and certificate leaf[field.1.2.840.113635.100.6.1.13] exists"
codesign --verify --strict --requirement "$requirement" "$dmg"

notary_auth=(--apple-id "$APPLE_ID" --password "$APPLE_PASSWORD" --team-id "$APPLE_TEAM_ID")
result="$work_dir/notary-result.json"
if ! xcrun notarytool submit "$dmg" "${notary_auth[@]}" --wait --timeout 50m --output-format json > "$result" \
  || ! jq -e '.status == "Accepted"' "$result" >/dev/null; then
  cat "$result" >&2
  submission_id=$(jq -r '.id // empty' "$result")
  if [[ -n "$submission_id" ]]; then
    xcrun notarytool log "$submission_id" "${notary_auth[@]}" >&2
  fi
  exit 1
fi
cat "$result"
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
spctl --assess --type open --context context:primary-signature --verbose=2 "$dmg"

mkdir "$mount_dir"
hdiutil attach "$dmg" -mountpoint "$mount_dir" -readonly -nobrowse -quiet
mounted=true
app="$mount_dir/TrackMyCursor.app"
plist="$app/Contents/Info.plist"
executable=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$plist")
[[ $(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$plist") == com.trackmycursor.tracker ]]
actual_architecture=$(lipo -archs "$app/Contents/MacOS/$executable")
if [[ "$actual_architecture" != "$architecture" ]]; then
  echo "Expected $architecture but found $actual_architecture in $filename" >&2
  exit 1
fi
codesign --verify --deep --strict --requirement "$requirement" "$app"
xcrun stapler validate "$app"
spctl --assess --type execute --verbose=2 "$app"
hdiutil detach "$mount_dir" -quiet
mounted=false

mkdir -p "$output_dir"
mv "$dmg" "$output_dir/$filename"
shasum -a 256 "$output_dir/$filename"
