/**
 * 校验请求对象.
 */
export function isObject(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * 校验整数参数及其取值范围.
 */
export function isInt32(n: unknown): n is number {
    return typeof n === 'number' && (n | 0) === n
}
