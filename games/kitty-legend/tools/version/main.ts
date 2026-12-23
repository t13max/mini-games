import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync} from 'node:fs'
import {nextVersion} from './Version.ts'

const GAME = 'games/kitty-legend'
const manifest = new URL('../../package.json', import.meta.url)
const lock = new URL('../../../../package-lock.json', import.meta.url)
const previous = JSON.parse(execFileSync('git', ['show', 'HEAD:' + GAME + '/package.json'], {encoding: 'utf8'}))
const source = readFileSync(manifest, 'utf8')
const current = JSON.parse(source).version
const version = nextVersion(previous.version, current, process.argv[2] ?? 'patch')
const lockSource = readFileSync(lock, 'utf8')
const locked = JSON.parse(lockSource).packages[GAME]
if (locked.version !== current) throw Error('游戏版本与锁文件不一致')
if (version !== current) {
    // 仅替换游戏自身的版本, 保留其他工作区及依赖的原始格式.
    const updated = source.replace(/("version"\s*:\s*")[^"]+"/, '$1' + version + '"')
    const updatedLock = lockSource.replace(
        /("games\/kitty-legend"\s*:\s*\{[^}]*?"version"\s*:\s*")[^"]+"/,
        '$1' + version + '"'
    )
    if (JSON.parse(updated).version !== version || JSON.parse(updatedLock).packages[GAME].version !== version)
        throw Error('无法定位游戏版本字段')
    writeFileSync(manifest, updated)
    writeFileSync(lock, updatedLock)
}
console.log('小猫猫传奇 v' + version)
