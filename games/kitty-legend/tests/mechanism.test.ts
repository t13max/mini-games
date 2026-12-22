import {expect, it} from 'vitest'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {MechanismTestCommand} from '../cli/MechanismTestCommand.ts'
import {normalizeArgs, catalogCommand, commandHelp} from '../cli/CommandRegistry.ts'

const reports: Record<string, unknown> = JSON.parse(
    gunzipSync(readFileSync(new URL('./fixtures/csharp-mechanisms.json.gz', import.meta.url))).toString()
)
const command = new MechanismTestCommand()
const float = (value: unknown) =>
    JSON.parse(JSON.stringify(value, (_, n) => (typeof n === 'number' ? Math.fround(n) : n)))

for (const [name, expected] of Object.entries(reports)) {
    it(name, () => {
        const data = JSON.parse(
            readFileSync(new URL('../tools/battles/unity/mechanisms/' + name + '.json', import.meta.url), 'utf8')
        )
        const result = command.runCase(data)
        expect(result.passed).toBe(true)
        expect(float(result.result)).toEqual(float(expected))
    })
}

it('命令别名区分命令和动作, 保留路径大小写', () => {
    expect(normalizeArgs(['Sv', 'Ld', 'SaveA'])).toEqual(['save', 'load', 'SaveA'])
    expect(normalizeArgs(['-b', 'ABC.json'])).toEqual(['combat', 'run', 'ABC.json'])
    expect(normalizeArgs(['CAT', 'eng'])).toEqual(['catalog', 'enemy-group'])
    expect(commandHelp('rpt')).toContain('parse')
    expect(JSON.parse(catalogCommand('all')!).Units).toBe(JSON.parse(catalogCommand('unit')!).length)
})
