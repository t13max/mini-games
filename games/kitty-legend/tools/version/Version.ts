/**
 * 按游戏目录下的相对路径判断暂存内容是否影响游戏版本.
 */
export function shouldBumpVersion(paths: readonly string[]) {
    return paths.some(path => {
        if (/\.md$|\.(test|spec)\.[jt]s$/i.test(path)) return false
        // 试战阵容虽然放在工具目录, 但网页和 CLI 运行时都会读取.
        if (path.startsWith('tools/battles/')) {
            return /^tools\/battles\/([^/]+\.json|index\.ts|unity\/battle-mode-[^/]+\.json)$/.test(path)
        }
        return (
            /^(assets|cli|framework|gameplay|mods|presentation|tables|web|wechat)\//.test(path) ||
            path === 'manifest.js' ||
            path === 'vite.config.ts'
        )
    })
}

/**
 * 以最近提交为基准. 重试提交时保留已准备的版本, 首次纳入版本管理时保留初始值.
 */
export function nextVersion(base: string | undefined, current: string, mode: string) {
    if (!['patch', 'minor', 'release'].includes(mode)) throw Error('版本操作仅支持 patch, minor, release')
    const match = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/.exec(base ?? current)
    if (!match) throw Error('游戏版本格式无效')
    const major = Number(match[1])
    const minor = Number(match[2])
    const patch = Number(match[3])
    const nextPatch = major + '.' + minor + '.' + (patch + 1)
    const nextMinor = major + '.' + (minor + 1) + '.0'
    if (mode === 'release') {
        if (major !== 0) throw Error('已经发布正式版')
        return '1.0.0'
    }
    if (mode === 'minor') return nextMinor
    if (!base || current === nextMinor || (major === 0 && current === '1.0.0')) return current
    if (current !== base && current !== nextPatch) throw Error('游戏版本与上次提交不匹配')
    return nextPatch
}
