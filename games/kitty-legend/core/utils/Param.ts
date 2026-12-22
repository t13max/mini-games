/**
 * 扩展参数容器. 支持键值对或字典初始化, 通过类型守卫检查动态参数.
 */
export class Param {
    private readonly data = new Map<string, unknown>()

    /**
     * 创建参数集合.
     */
    static of(...args: unknown[]) {
        return new Param(...args)
    }

    constructor(...args: unknown[]) {
        if (args.length === 1 && args[0] && typeof args[0] === 'object') {
            for (const [key, value] of Object.entries(args[0])) this.set(key, value)
            return
        }
        if (args.length % 2) throw new TypeError('参数必须成对提供')
        for (let i = 0; i < args.length; i += 2) {
            const key = args[i]
            if (typeof key !== 'string') throw new TypeError('参数名必须是字符串')
            this.set(key, args[i + 1])
        }
    }

    /**
     * 设置参数值.
     */
    set(key: string, value: unknown) {
        this.data.set(key, value)
    }

    /**
     * 获取参数值.
     */
    get<T = unknown>(key: string): T | undefined {
        return this.data.get(key) as T | undefined
    }

    /**
     * 尝试读取指定参数.
     */
    tryGet<T>(key: string, guard: (value: unknown) => value is T): T | undefined {
        const value = this.data.get(key)
        return guard(value) ? value : undefined
    }
}
