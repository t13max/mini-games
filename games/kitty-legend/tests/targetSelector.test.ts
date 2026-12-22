import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {expect, it} from 'vitest'
import {runCombat} from '../core/combat/CombatFactory.ts'
import {defaults} from '../core/combat/CombatScenario.ts'
import {TargetSelectorType} from '../core/combat/unit/skill/TargetSelectorType.ts'
import ranged from '../tools/battles/ranged.json'

it('周围友方, 随机敌人, 最远敌人和持有指定增益的友方与原版完整战报一致', () => {
    const file = new URL('./fixtures/csharp-selectors.json.gz', import.meta.url)
    const expected = JSON.parse(gunzipSync(readFileSync(file)).toString())
    const attack = defaults.ImpactTemplate.find(row => row.Id === 100111)!
    const selectors = [
        TargetSelectorType.AlliesAroundSelf,
        TargetSelectorType.RandomEnemy,
        TargetSelectorType.FurthestEnemy,
        TargetSelectorType.AlliesWithBuff
    ]
    // 先施放自身护盾, 再执行四次选敌. 原版 CLI 以同一临时配置执行 ranged 阵容.
    const effects = selectors.map(Selector => ({
        ...attack,
        Id: 990000 + Selector,
        Selector,
        Param5: Selector === TargetSelectorType.AlliesWithBuff ? 100112 : 0,
        SelectRadius: 9,
        SelectRange: 12,
        Param2: 15
    }))
    const result = runCombat(
        {...ranged, MaxDuration: 6},
        {
            ...defaults,
            ImpactTemplate: [...defaults.ImpactTemplate, ...effects],
            SkillTemplate: defaults.SkillTemplate.map(row =>
                row.Id === 10011 ? {...row, Impacts: [100112, ...effects.map(effect => effect.Id)]} : row
            )
        }
    )
    const singlePrecision = (data: unknown) =>
        JSON.parse(JSON.stringify(data, (_, value) => (typeof value === 'number' ? Math.fround(value) : value)))
    expect(singlePrecision(result)).toEqual(singlePrecision(expected))
})
