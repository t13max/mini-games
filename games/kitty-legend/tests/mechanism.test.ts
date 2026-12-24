import {expect, it} from 'vitest'
import {readFileSync, readdirSync} from 'node:fs'
import {MechanismTestCommand} from '../tools/cli/command/MechanismTestCommand.ts'
import {normalizeArgs} from '../tools/cli/core/CommandParser.ts'
import {catalogCommand} from '../tools/cli/command/CatalogCommand.ts'
import {commandHelp} from '../tools/cli/core/CommandRegistry.ts'

const command = new MechanismTestCommand()
const folder = new URL('../tools/verification/battles/unity/mechanisms/', import.meta.url)
for (const file of readdirSync(folder).filter(name => name.endsWith('.json'))) {
    it(file, () => {
        const data = JSON.parse(readFileSync(new URL(file, folder), 'utf8'))
        const result = command.runCase(data)
        expect(result.passed).toBe(true)
        expect(command.runCase(data).result).toEqual(result.result)
    })
}

it('命令别名区分命令和动作, 保留路径大小写', () => {
    expect(normalizeArgs(['Sv', 'Ld', 'SaveA'])).toEqual(['save', 'load', 'SaveA'])
    expect(normalizeArgs(['-b', 'ABC.json'])).toEqual(['combat', 'run', 'ABC.json'])
    expect(normalizeArgs(['CAT', 'eng'])).toEqual(['catalog', 'enemy-group'])
    expect(commandHelp('rpt')).toContain('parse')
    expect(JSON.parse(catalogCommand('all')!).Units).toBe(JSON.parse(catalogCommand('unit')!).length)
})
