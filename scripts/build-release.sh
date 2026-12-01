#!/usr/bin/env bash
# Đóng gói bản cài đặt trên máy tính, kèm sẵn Node.js (người dùng không cần cài gì thêm).
# Kết quả trong dist/:
#   ThuVienZaloOA-Setup-<ver>-windows-x64.exe   bộ cài Windows
#   ThuVienZaloOA-<ver>-windows-x64.zip          bản chạy ngay cho Windows (không cần cài)
#   ThuVienZaloOA-<ver>-linux-x64.tar.gz
#   ThuVienZaloOA-<ver>-macos-arm64.tar.gz / -macos-x64.tar.gz
#   SHA256SUMS.txt
# Cần: bash, curl, tar, zip, unzip, npm, makensis (apt install nsis).
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(node -p "require('./package.json').version")
NODE_VERSION=${NODE_VERSION:-v22.23.5}
NAME=ThuVienZaloOA
DIST=dist
CACHE=$DIST/.cache
BUILD=$DIST/build
rm -rf "$BUILD" && mkdir -p "$CACHE" "$BUILD"
rm -f "$DIST"/$NAME-* "$DIST"/SHA256SUMS.txt

echo "==> Phiên bản $VERSION, Node $NODE_VERSION"

# ---- Tải Node.js chính thức và kiểm tra SHA-256 ----
curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt" -o "$CACHE/SHASUMS256-$NODE_VERSION.txt"
fetch_node() { # $1 = tên file trên nodejs.org
  local f=$1
  if [ ! -f "$CACHE/$f" ]; then
    echo "    tải $f"
    curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/$f" -o "$CACHE/$f.part" && mv "$CACHE/$f.part" "$CACHE/$f"
  fi
  (cd "$CACHE" && grep " $f\$" "SHASUMS256-$NODE_VERSION.txt" | sha256sum -c --quiet -) || { echo "Sai SHA-256: $f"; exit 1; }
}

# ---- Thư mục ứng dụng chung ----
APP=$BUILD/app
mkdir -p "$APP/scripts"
cp -r src data public "$APP/"
cp scripts/first-run.js scripts/get-token.js "$APP/scripts/"
cp package.json package-lock.json README.md CHANGELOG.md .env.example "$APP/"
(cd "$APP" && npm ci --omit=dev --no-audit --no-fund --silent && rm package-lock.json)

# ---- Windows ----
WIN_NODE=node-$NODE_VERSION-win-x64
fetch_node "$WIN_NODE.zip"
W=$BUILD/windows/$NAME
mkdir -p "$W/runtime"
cp -r "$APP/." "$W/"
unzip -q -j -o "$CACHE/$WIN_NODE.zip" "$WIN_NODE/node.exe" "$WIN_NODE/LICENSE" -d "$W/runtime"
mv "$W/runtime/node.exe" "$W/runtime/thuvien-zalo-bot.exe"
cp installer/windows/start.bat installer/windows/sua-cau-hinh.bat "$W/"
(cd "$BUILD/windows" && zip -qr "../../$NAME-$VERSION-windows-x64.zip" "$NAME")
makensis -V2 -DVERSION="$VERSION" -DSTAGE="$(realpath "$W")" \
  -DOUTFILE="$(realpath "$DIST")/$NAME-Setup-$VERSION-windows-x64.exe" installer/windows/installer.nsi

# ---- Linux / macOS ----
unix_bundle() { # $1 = nhãn, $2 = tên thư mục Node
  local label=$1 nd=$2
  fetch_node "$nd.tar.gz"
  local U=$BUILD/$label/$NAME
  mkdir -p "$U/runtime"
  cp -r "$APP/." "$U/"
  tar -xzf "$CACHE/$nd.tar.gz" -C "$BUILD/$label" "$nd/bin/node" "$nd/LICENSE"
  mv "$BUILD/$label/$nd/bin/node" "$BUILD/$label/$nd/LICENSE" "$U/runtime/"
  rm -rf "${BUILD:?}/$label/$nd"
  cp installer/unix/start.sh "$U/"
  [[ $label == macos-* ]] && cp installer/unix/start.command "$U/"
  tar -czf "$DIST/$NAME-$VERSION-$label.tar.gz" -C "$BUILD/$label" "$NAME"
}
unix_bundle linux-x64   "node-$NODE_VERSION-linux-x64"
unix_bundle macos-arm64 "node-$NODE_VERSION-darwin-arm64"
unix_bundle macos-x64   "node-$NODE_VERSION-darwin-x64"

(cd "$DIST" && sha256sum $NAME-* > SHA256SUMS.txt)
rm -rf "$BUILD"
echo "==> Xong:"
ls -lh "$DIST" | grep -v '^total' | grep -v '\.cache'
