import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {readFileSync} from 'node:fs'
import {expect, it} from 'vitest'
import {UnitManager} from '../gameplay/unit/UnitManager.ts'

it('原版单位, 技能, 装备和饰品按模板 Id 提供独立的正方形透明 PNG', () => {
    const {units} = UnitManager.inst().createCatalog()
    const paths = new Set(
        units.flatMap(unit => ['portraits/' + unit.id, ...unit.skills.map(skill => 'skills/' + skill.id)])
    )
    for (const row of getVanillaTables().EquipTemplate) paths.add('equipment/' + row.Id)
    for (const row of getVanillaTables().AccessoryTemplate) paths.add('accessories/' + row.Id)
    for (const path of paths) {
        const data = readFileSync(new URL('../assets/' + path + '.png', import.meta.url))
        expect(data.toString('hex', 0, 8), path).toBe('89504e470d0a1a0a')
        expect(data.readUInt32BE(16), path).toBe(data.readUInt32BE(20))
        expect(data[25], path).toBe(6)
    }
})
