#!/usr/bin/env bash
set -euo pipefail

windows_dir=$(cd -- "$(dirname -- "$0")/.." && pwd)
output_dir="$windows_dir/../releases/windows"
command -v makensis >/dev/null
electron_version=$(node -p 'require(process.argv[1]).devDependencies.electron' "$windows_dir/package.json")
version=$(node -p 'require(process.argv[1]).version' "$windows_dir/package.json")
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cd "$work"

archive="electron-v${electron_version}-win32-x64.zip"
release="https://github.com/electron/electron/releases/download/v${electron_version}"
if [ -n "${APG_ELECTRON_CACHE:-}" ]; then
  cp "$APG_ELECTRON_CACHE/$archive" "$APG_ELECTRON_CACHE/SHASUMS256.txt" .
else
  curl --fail --silent --show-error --location --retry 2 --remote-name "$release/$archive"
  curl --fail --silent --show-error --location --retry 2 --remote-name "$release/SHASUMS256.txt"
fi
awk -v archive="$archive" '$2 == "*" archive || $2 == archive {print}' SHASUMS256.txt > expected.sha256
test -s expected.sha256
shasum -a 256 -c expected.sha256
unzip -q "$archive" -d payload
app_dir="$work/payload/resources/app"
mkdir -p "$app_dir/offline" "$output_dir"
cp "$windows_dir"/{package.json,main.cjs,preload.cjs} "$app_dir/"
cp -R "$windows_dir/ui" "$app_dir/"
find "$windows_dir/offline" -name '*.cjs' ! -name '*.test.cjs' -exec cp {} "$app_dir/offline/" \;

artifact="$output_dir/APG-Desktop-Preview-${version}-x64-Setup.exe"
makensis -V2 "-DOUTPUT=$artifact" "-DPAYLOAD=$work/payload" "$windows_dir/installer/setup.nsi"
shasum -a 256 "$artifact"
