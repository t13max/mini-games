import {ServiceBase} from '../service/ServiceBase.ts'

/**
 * 统一触发缓存清空, 例如材质包切换或场景切换时.
 */
export class CacheRegistry extends ServiceBase {

    private readonly clearActions = new Set<() => void>()

    /**
     * 注册一个清空委托, 返回解除注册函数.
     */
    register(clearAction: () => void) {
        this.clearActions.add(clearAction)
        return () => {
            this.clearActions.delete(clearAction)
        }
    }

    /**
     * 触发所有已注册缓存的清理.
     */
    clearAll() {
        for (const clear of [...this.clearActions]) clear()
    }

    /**
     * 清空缓存并注销清理回调.
     */
    override shutdown() {
        this.clearAll()
        this.clearActions.clear()
    }
}
