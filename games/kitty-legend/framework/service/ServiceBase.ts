const INSTANCE = Symbol('instance')

/**
 * 纯逻辑服务共用的单例基类. 每个具体类首次访问时创建自己的实例.
 */
export abstract class ServiceBase {
    /**
     * 只读取当前类自己的实例, 避免子类复用父类的单例.
     */
    static inst<T extends ServiceBase>(this: (new () => T) & {[INSTANCE]?: T}): T {
        if (!Object.hasOwn(this, INSTANCE)) this[INSTANCE] = new this()
        return this[INSTANCE]!
    }

    /**
     * 初始化服务. 无启动状态的服务无需重写.
     */
    initialize(): void {}

    /**
     * 关闭服务并释放运行时状态.
     */
    shutdown(): void {}
}
