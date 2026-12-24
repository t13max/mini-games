import {ErrorCode} from '../gameplay/defines/ErrorCode.ts'
import {expect, it, vi} from 'vitest'
import {runCli} from '../tools/cli/main.ts'

it('CLI 连续执行存档, 选角和查询, 失败时保留快照', async () => {
    const cases: [string, object][] = [
        ['save create Protocol212 42', {Name: 'Protocol212', Seed: 42}],
        ['starter select 1001', {TemplateId: 1001, Id: 1}],
        ['starter list', {Selected: true}],
        ['draw ten 10001 0', {PoolId: 10001, TotalCount: 10, CostCount: 10}],
        ['save list', {Saves: [{Name: 'Protocol212'}]}]
    ]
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
            expect(actual, command).toMatchObject(expected)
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
