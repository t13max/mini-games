import {readFileSync} from 'node:fs'
import {expect, it} from 'vitest'
import {createCatalog} from '../core/gameplay/unit/UnitCatalogBuilder.ts'
import {vanillaTables} from '../core/template/GameTables.ts'

it('原版单位, 技能, 装备和饰品按模板 Id 提供独立的正方形透明 PNG', () => {
    const {units} = createCatalog()
    const paths = new Set(
        units.flatMap(unit => ['portraits/' + unit.id, ...unit.skills.map(skill => 'skills/' + skill.id)])
    )
    for (const row of vanillaTables.EquipTemplate) paths.add('equipment/' + row.Id)
    for (const row of vanillaTables.AccessoryTemplate) paths.add('accessories/' + row.Id)
    for (const path of paths) {
        const data = readFileSync(new URL('../assets/' + path + '.png', import.meta.url))
        expect(data.toString('hex', 0, 8), path).toBe('89504e470d0a1a0a')
        expect(data.readUInt32BE(16), path).toBe(data.readUInt32BE(20))
        expect(data[25], path).toBe(6)
    }
})
