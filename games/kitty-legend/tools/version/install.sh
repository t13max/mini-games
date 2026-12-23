#!/bin/sh
set -eu
if git config --get core.hooksPath >/dev/null; then
    echo '已配置自定义 Git 钩子目录, 请在现有 pre-commit 中调用版本脚本.' >&2
    exit 1
fi
hook="$(git rev-parse --git-path hooks)/pre-commit"
if test -e "$hook"; then
    echo '已有 pre-commit, 保留原文件.' >&2
    exit 1
fi
mkdir -p "$(dirname "$hook")"
set -C
cat > "$hook" <<'HOOK'
#!/bin/sh
script=games/kitty-legend/tools/version/pre-commit.sh
if test -f "$script"; then
    exec sh "$script"
fi
HOOK
chmod +x "$hook"
