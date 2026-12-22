/**
 * 所有 Mod 的入口接口.
 *
 * 宿主按清单创建入口, 在配置和存档服务就绪后调用 initialize().
 * 依赖开局后状态的逻辑应在 initialize() 注册延迟回调, 在 shutdown() 解除注册.
 */
export interface IMod {
    /**
     * 扩展唯一标识.
     */
    readonly id: string

    /**
     * 扩展显示名称.
     */
    readonly name: string

    /**
     * 配置和服务就绪后注册逻辑.
     */
    initialize(): void

    /**
     * 解除指令和事件注册.
     */
    shutdown(): void
}
