import {homedir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

/**
 * 当前游戏项目目录.
 */
export function projectRootPath() {
    return fileURLToPath(new URL('../../../', import.meta.url))
}

/**
 * 当前用户的运行数据目录.
 */
export function gameRootPath() {
    return process.env.MINI_GAMES_HOME || join(homedir(), '.mini-games')
}

/**
 * 扩展目录.
 */
export function modsRootPath() {
    return join(projectRootPath(), 'mods')
}

/**
 * 原版配置目录.
 */
export function vanillaModPath() {
    return join(modsRootPath(), 'vanilla')
}
