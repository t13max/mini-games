import {ErrorCode} from '../gameplay/defines/ErrorCode.ts'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {expect, it, vi} from 'vitest'
import {runCli} from '../cli/main.ts'

// 原版 Cli.dll -q -j 输出. 同一存档按顺序执行, 不清空中间状态.
const cases: [string, unknown][] = JSON.parse(
    gunzipSync(readFileSync(new URL('./fixtures/csharp-cli.json.gz', import.meta.url))).toString()
)

function normalized(value: unknown) {
    // C# 字典保留插入顺序, JS 整数键按编号枚举. 仅将背包按道具编号排序.
    return JSON.parse(
        JSON.stringify(value, (key, item) => {
            if (key === 'Items' && Array.isArray(item)) return [...item].sort((a, b) => a.ItemId - b.ItemId)
            return typeof item === 'number' ? Math.fround(item) : item
        })
    )
}

it('CLI 对照原版存档, 商店, 召唤, 布阵, 每日和挑战的 JSON 响应', async () => {
    let slots: unknown = null
    const output = vi.spyOn(console, 'log').mockImplementation(() => {})
    const execute = (command: string) =>
        runCli({
            args: [...command.split(' '), '-s', 'Protocol212', '-q', '-j'],
            save: value => {
                slots = structuredClone(value)
            },
            load: () => structuredClone(slots),
            ask: async () => '0'
        })
    try {
        for (const [command, expected] of cases) {
            output.mockClear()
            await execute(command)
            expect(output, command).toHaveBeenCalledTimes(1)
            const actual = JSON.parse(output.mock.calls[0]![0])
            expect(normalized(actual), command).toEqual(normalized(expected))
        }
        const before = structuredClone(slots)
        output.mockClear()
        await expect(execute('draw ten 10001 0')).rejects.toThrow()
        expect(JSON.parse(output.mock.calls[0]![0])).toMatchObject({Success: false, ErrorCode: 'ResourceNotEnough'})
        expect(slots).toEqual(before)
    } finally {
        output.mockRestore()
    }
})

it('原版业务错误码保留编号与 CLI 名称, 取消操作追加在末尾', () => {
    expect([
        ErrorCode.None,
        ErrorCode.InvalidArgument,
        ErrorCode.TemplateNotFound,
        ErrorCode.DataNotFound,
        ErrorCode.ResourceNotEnough,
        ErrorCode.InvalidState,
        ErrorCode.NotUnlocked,
        ErrorCode.CombatFailed,
        ErrorCode.InternalError,
        ErrorCode.Cancelled
    ]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(ErrorCode[ErrorCode.Cancelled]).toBe('Cancelled')
})
