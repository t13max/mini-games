/**
 * 纯逻辑服务基类. 实例由当前游戏上下文持有, 每个存档会话独立装配.
 */
export abstract class ServiceBase {
    /**
     * 初始化服务. 无启动状态的服务无需重写.
     */
    initialize(): void {}

    /**
     * 关闭服务并释放本会话持有的状态.
     */
    abstract shutdown(): void
}
