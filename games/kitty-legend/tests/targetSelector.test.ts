import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {expect, it} from 'vitest'
import {runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import {TargetSelectorType} from '../gameplay/combat/unit/skill/TargetSelectorType.ts'
import ranged from '../assets/battles/ranged.json'

it('周围友方, 随机敌人, 最远敌人和持有指定增益的友方', () => {
    const attack = getVanillaTables().ImpactTemplate.find(row => row.Id === 100111)!
    const selectors = [
        TargetSelectorType.AlliesAroundSelf,
        TargetSelectorType.RandomEnemy,
        TargetSelectorType.FurthestEnemy,
        TargetSelectorType.AlliesWithBuff
    ]
    // 先施放自身护盾, 再执行四次选敌.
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
            ...getVanillaTables(),
            ImpactTemplate: [...getVanillaTables().ImpactTemplate, ...effects],
            SkillTemplate: getVanillaTables().SkillTemplate.map(row =>
                row.Id === 10011 ? {...row, Impacts: [100112, ...effects.map(effect => effect.Id)]} : row
            )
        }
    )
    const targets = result.Report.Entries.filter(e => e.EventType === 13 && e.ImpactId >= 990000)
    expect(targets.map(e => e.TargetUnitId)).toEqual([2, 5, 7, 2, 2, 5, 7, 2, 2, 5, 7, 2])
})
