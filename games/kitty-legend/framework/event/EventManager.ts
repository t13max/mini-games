import {ServiceBase} from '../service/ServiceBase.ts'
import type {IEvent, IOnEvent, ITryEvent} from './IEvent.ts'

// 使用构造函数本身作为键, 避免依赖压缩后的类名.
type EventType<T> = new (...args: never[]) => T

interface Listener<T> {
    priority: number

    handler: (event: T) => void
}

/**
 * 事件按优先级降序, 同优先级先进先出. 每次分发使用快照,
 * 动态注册和注销只影响后续分发. 同步调用深度最多 16 层.
 */
export class EventManager<Event extends IEvent> extends ServiceBase {

    private readonly listeners = new Map<object, Listener<never>[]>()

    private depth = 0

    /**
     * 注册监听者. 返回值只释放本次注册.
     */
    register<T extends Event>(key: EventType<T>, handler: (event: NoInfer<T>) => void, priority = 0) {
        if (!Number.isFinite(priority)) throw Error('事件优先级无效')
        const entries = this.listeners.get(key) ?? []
        this.listeners.set(key, entries)
        const entry = {handler, priority}
        entries.push(entry)
        entries.sort((a, b) => b.priority - a.priority)
        return () => {
            const index = entries.indexOf(entry)
            if (index >= 0) entries.splice(index, 1)
        }
    }

    /**
     * 取消注册, 传入与 register 时相同的 handler 引用.
     */
    unregister<T extends Event>(key: EventType<T>, handler: (event: NoInfer<T>) => void) {
        const entries = this.listeners.get(key)
        if (!entries) return
        for (let i = entries.length - 1; i >= 0; --i) {
            if (entries[i]?.handler === handler) entries.splice(i, 1)
        }
    }

    /**
     * 触发可取消事件. 取消后仍通知剩余监听者, 深度超限则拒绝操作.
     */
    try(event: Event & ITryEvent) {
        return this.dispatch(event) && !event.isCancelled
    }

    /**
     * 分发已提交的通知事件.
     */
    on(event: Event & IOnEvent & {cancel?: never}) {
        this.dispatch(event)
    }

    private dispatch(event: Event) {
        if (this.depth >= 16) return false
        this.depth++
        try {
            // 订阅和派发都按同一个构造函数查找, 仅在异构监听表的读取处还原类型.
            const entries = this.listeners.get(event.constructor) as Listener<Event>[] | undefined
            for (const {handler} of entries?.slice() ?? []) handler(event)
            return true
        } finally {
            this.depth--
        }
    }

    /**
     * 关闭时释放全部监听者.
     */
    override shutdown() {
        this.listeners.clear()
    }
}
