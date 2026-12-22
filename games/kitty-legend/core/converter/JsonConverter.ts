/**
 * 兼容旧配置中的逗号分隔字符串.
 */
export abstract class JsonConverter<T> {
    /**
     * 从配置值解析目标类型.
     */
    abstract readJson(value: string | null | undefined): T

    /**
     * 将目标类型转换为配置值.
     */
    abstract writeJson(value: T): string

    protected parseInt32(text: string) {
        const value = text.trim()
        if (!/^[+-]?\d+$/.test(value) || (Number(value) | 0) !== Number(value)) throw Error('非法整数 ' + value)
        return Number(value)
    }
}
