import {ModBase} from '../../framework/mod/ModBase.ts'

/**
 * 琥珀骑士的逻辑入口. 技能和道具配置由同目录的 tables 提供.
 */
export class AmberMod extends ModBase {
    /**
     * 初始化时打印一行日志.
     */
    override initialize() {
        this.log('琥珀骑士已加载')
    }

    /**
     * 本例没有订阅事件, 无需释放资源.
     */
    override shutdown() {}
}
