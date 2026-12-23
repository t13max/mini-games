#!/bin/sh
set -eu
game=games/kitty-legend
if git diff --cached --quiet -- "$game"; then
    exit 0
fi
shouldBump=$(cd "$game" && node --import tsx tools/version/staged.ts)
if test "$shouldBump" = false; then
    exit 0
fi
# 避免将部分暂存的其他改动带进本次提交.
if ! git diff --quiet -- "$game/package.json" package-lock.json; then
    echo '游戏清单或锁文件有未暂存的改动, 请先核对版本.' >&2
    exit 1
fi
npm run version:bump --workspace "$game"
git add -- "$game/package.json" package-lock.json
