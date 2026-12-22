/**
 * 所有游戏事件的顶级接口.
 */
export interface IEvent {
    /**
     * 区分可取消事件与已提交的通知.
     */
    readonly phase: 'try' | 'on'
}

/**
 * 可取消事件接口. 具体类继承 TryEventBase, 无需手写取消实现.
 */
export interface ITryEvent extends IEvent {
    /**
     * 修改数据前触发.
     */
    readonly phase: 'try'

    /**
     * 查询监听者是否阻止本次操作.
     */
    readonly isCancelled: boolean

    /**
     * 阻止提交, 不允许后续监听者恢复.
     */
    cancel(): void
}

/**
 * 通知事件接口.
 */
export interface IOnEvent extends IEvent {
    /**
     * 提交数据后触发.
     */
    readonly phase: 'on'
}

/**
 * 封装取消状态, 具体可取消事件类继承此类.
 */
export abstract class TryEventBase implements ITryEvent {

    private cancelled = false

    /**
     * 修改数据前触发.
     */
    readonly phase = 'try'

    /**
     * 查询监听者是否阻止本次操作.
     */
    get isCancelled() {
        return this.cancelled
    }

    /**
     * 阻止提交, 不允许后续监听者恢复.
     */
    cancel() {
        this.cancelled = true
    }
}
