#!/bin/sh
# Khởi động bot Zalo OA (bản chạy ngay cho Linux/macOS)
cd "$(dirname "$0")" || exit 1
NODE=./runtime/node
[ -x "$NODE" ] || NODE=node
export OPEN_BROWSER=1
"$NODE" scripts/first-run.js || exit 1
exec "$NODE" src/server.js
