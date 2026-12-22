import {homedir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

/**
 * 根据当前运行环境提供项目和运行数据路径. CLI 从模块位置解析, 不受启动工作目录影响.
 */
export class PathUtils {
    /**
     * 当前游戏项目目录.
     */
    static get projectRootPath() {
        return fileURLToPath(new URL('../', import.meta.url))
    }

    /**
     * 当前用户的运行数据目录.
     */
    static get gameRootPath() {
        return process.env.MINI_GAMES_HOME || join(homedir(), '.mini-games')
    }

    /**
     * 扩展目录.
     */
    static get modsRootPath() {
        return join(this.projectRootPath, 'mods')
    }

    /**
     * 原版配置目录.
     */
    static get vanillaModPath() {
        return join(this.modsRootPath, 'vanilla')
    }
}
