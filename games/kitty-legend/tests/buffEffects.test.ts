import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {expect, it} from 'vitest'
import {runCombat} from '../gameplay/combat/CombatFactory.ts'
import ranged from '../tools/battles/ranged.json'

it('超额暴击转换为闪避, 增益替换时回收旧加成, 完整战报与原版一致', () => {
    const file = new URL('./fixtures/csharp-attributes.json.gz', import.meta.url)
    const expected = JSON.parse(gunzipSync(readFileSync(file)).toString())
    // 让盾击先施加极速快递的增益, 临时提高暴击率以越过转换阈值.
    const result = runCombat(
        {...ranged, MaxDuration: 6},
        {
            ...getVanillaTables(),
            BuffEffectTemplate: getVanillaTables().BuffEffectTemplate.map(row =>
                row.Id === 1027211 ? {...row, Param11: '110*130'} : row
            ),
            SkillTemplate: getVanillaTables().SkillTemplate.map(row =>
                row.Id === 10011 ? {...row, Impacts: [102721, 100111, 100112]} : row
            )
        }
    )
    const singlePrecision = (data: unknown) =>
        JSON.parse(JSON.stringify(data, (_, value) => (typeof value === 'number' ? Math.fround(value) : value)))
    expect(singlePrecision(result)).toEqual(singlePrecision(expected))
})

it('技能效果追加从下一次普攻开始生效, 刷新时不重复叠加, 完整战报与原版一致', () => {
    const file = new URL('./fixtures/csharp-modifier.json.gz', import.meta.url)
    const expected = JSON.parse(gunzipSync(readFileSync(file)).toString())
    // 将光剑模式改为追加一次盾击伤害, 同一次释放内的原列表保持不变.
    const result = runCombat(
        {...ranged, MaxDuration: 6},
        {
            ...getVanillaTables(),
            BuffEffectTemplate: getVanillaTables().BuffEffectTemplate.map(row =>
                row.Id === 1024231 ? {...row, Param2: 0, Param11: '100111'} : row
            ),
            SkillTemplate: getVanillaTables().SkillTemplate.map(row =>
                row.Id === 10011 ? {...row, Impacts: [102423, 100111, 100112]} : row
            )
        }
    )
    const singlePrecision = (data: unknown) =>
        JSON.parse(JSON.stringify(data, (_, value) => (typeof value === 'number' ? Math.fround(value) : value)))
    expect(singlePrecision(result)).toEqual(singlePrecision(expected))
})
