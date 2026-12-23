import {expect, test} from 'vitest'
import {formatAmount} from '../web/ui/components/formatAmount.ts'

test.each([
    [0, '0'],
    [999, '999'],
    [1000, '1K'],
    [55199, '55.1K'],
    [999999, '999.9K'],
    [1000000, '1M'],
    [12345678, '12.3M']
] as const)('资源数量 %i 显示为 %s', (count, text) => {
    expect(formatAmount(count)).toBe(text)
})
