/**
 * 大额资源保留一位小数并向下截断, 避免显示超过持有量的数值.
 */
export function formatAmount(count: number) {
    if (count < 1000) return String(count)
    if (count < 1000000) return Math.floor(count / 100) / 10 + 'K'
    return Math.floor(count / 100000) / 10 + 'M'
}
