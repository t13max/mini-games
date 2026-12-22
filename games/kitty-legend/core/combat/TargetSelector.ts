import type {ImpactTemplate} from '../template/ImpactTemplate.ts'
import type {CombatContext} from './CombatContext.ts'
import {CombatRelationType} from './rule/CombatRuleTypes.ts'
import {TargetSelectorType} from './unit/skill/TargetSelectorType.ts'
import type {Fighter} from './CombatScenario.ts'

const f = Math.fround
type Position = Fighter['pos']

function offset(origin: Position, target: Position) {
    const x = f(target.X - origin.X),
        y = f(target.Y - origin.Y),
        z = f(target.Z - origin.Z)
    const length = f(Math.sqrt(f(f(f(x * x) + f(y * y)) + f(z * z))))
    return {x, z, length, nx: length > 0.000001 ? f(x / length) : 0, nz: length > 0.000001 ? f(z / length) : 0}
}

function inRadius(unit: Fighter, center: Position, radius: number) {
    const dx = f(unit.pos.X - center.X),
        dz = f(unit.pos.Z - center.Z)
    return radius <= 0 || f(f(dx * dx) + f(dz * dz)) <= f(radius * radius)
}

/**
 * 将技能效果的目标选择规则转换为确定性的单位列表.
 * 每段效果重新选取存活目标. 原目标已经阵亡时沿用起手时记录的位置.
 */
export class TargetSelector {
    /**
     * 根据配置选择技能效果的实际目标.
     */
    static select(
        context: CombatContext,
        owner: Fighter,
        original: Fighter,
        impact: ImpactTemplate,
        hasBuff: (target: Fighter, id: number) => boolean
    ) {
        const units = [...context.roster.byId.values()]
        const origin = owner.pos
        const center = original.hp ? original.pos : owner.castPosition
        const range = f(impact.SelectRange),
            radius = f(impact.SelectRadius)
        const enemies = () => context.getEnemies(owner)
        const allied = (unit: Fighter) =>
            context.rules.getRelation(owner.faction, unit.faction) === CombatRelationType.Ally
        const allies = () => units.filter(u => u.hp && allied(u)).sort((a, b) => a.id - b.id)
        let selected: Fighter[]
        switch (impact.Selector) {
            case TargetSelectorType.Original:
                selected = original.hp ? [original] : []
                break
            case TargetSelectorType.Self:
                selected = [owner]
                break
            case TargetSelectorType.AllEnemies:
                selected = enemies()
                break
            case TargetSelectorType.EnemiesAroundSelf:
                selected = enemies().filter(u => inRadius(u, origin, radius))
                break
            case TargetSelectorType.EnemiesAroundTarget:
                selected = enemies().filter(u => inRadius(u, center, radius))
                break
            case TargetSelectorType.EnemiesInCone: {
                const dir = offset(origin, center)
                const minDot = f(Math.cos((Math.max(0, impact.SelectAngle) * Math.PI) / 360))
                selected = enemies().filter(u => {
                    const d = offset(origin, u.pos)
                    return (range <= 0 || d.length <= range) && f(f(d.nx * dir.nx) + f(d.nz * dir.nz)) >= minDot
                })
                break
            }
            case TargetSelectorType.EnemiesInLine: {
                const dir = offset(origin, center)
                const half = Math.max(f(0.05), f(radius * 0.5))
                selected = enemies().filter(u => {
                    const d = offset(origin, u.pos)
                    const forward = f(f(d.x * dir.nx) + f(d.z * dir.nz))
                    if (forward < 0 || forward > (range > 0 ? range : dir.length)) return false
                    const x = f(d.x - f(dir.nx * forward)),
                        z = f(d.z - f(dir.nz * forward))
                    return f(f(x * x) + f(z * z)) <= f(half * half)
                })
                break
            }
            case TargetSelectorType.AllAllies:
                selected = allies()
                break
            case TargetSelectorType.AlliesAroundSelf:
                selected = allies().filter(unit => inRadius(unit, origin, radius))
                break
            case TargetSelectorType.AlliesWithBuff:
                selected = allies().filter(unit => hasBuff(unit, impact.Param5))
                break
            case TargetSelectorType.RandomEnemy: {
                const candidates = enemies()
                selected = candidates.length ? [candidates[context.random.next(candidates.length)]!] : []
                break
            }
            case TargetSelectorType.LowestHpAlly:
                selected = allies()
                    .sort((a, b) => f(a.hp / a.maxHp) - f(b.hp / b.maxHp) || a.id - b.id)
                    .slice(0, 1)
                break
            // 死亡集合按单位编号选择, 与阵亡先后无关.
            case TargetSelectorType.DeadAlly:
                selected = units
                    .filter(u => !u.hp && allied(u))
                    .sort((a, b) => a.id - b.id)
                    .slice(0, 1)
                break
            case TargetSelectorType.RandomAllies: {
                const remaining = allies().filter(u => u !== owner)
                selected = []
                while (remaining.length && (!impact.MaxTargets || selected.length < impact.MaxTargets)) {
                    selected.push(remaining.splice(context.random.next(remaining.length), 1)[0]!)
                }
                break
            }
            case TargetSelectorType.TriggerGenerator: {
                // 闪避事件的施加者是闪避者, 原目标是攻击者. 两种选敌必须分开.
                const generator = context.getUnit(context.trigger.current.generatorId)
                selected = generator?.hp ? [generator] : []
                break
            }
            case TargetSelectorType.FurthestEnemy:
            case TargetSelectorType.NearestEnemy:
            case TargetSelectorType.NearestEnemies:
            case TargetSelectorType.NearestEnemiesExceptOriginal:
            case TargetSelectorType.NearestAllies: {
                const distance = (u: Fighter) => {
                    const x = f(u.pos.X - origin.X),
                        z = f(u.pos.Z - origin.Z)
                    return f(f(x * x) + f(z * z))
                }
                const candidates =
                    impact.Selector === TargetSelectorType.NearestAllies
                        ? allies().filter(u => u !== owner)
                        : enemies().filter(
                              u => impact.Selector !== TargetSelectorType.NearestEnemiesExceptOriginal || u !== original
                          )
                selected = candidates.sort((a, b) => distance(a) - distance(b) || a.id - b.id)
                if (impact.Selector === TargetSelectorType.NearestEnemy) selected = selected.slice(0, 1)
                if (impact.Selector === TargetSelectorType.FurthestEnemy) selected = selected.slice(-1)
                break
            }
            case TargetSelectorType.OriginalBoss:
                selected = original.hp && original.template.Boss === 1 ? [original] : []
                break
            case TargetSelectorType.EnemiesWithBuff:
                selected = enemies().filter(u => hasBuff(u, impact.Param5))
                break
            case TargetSelectorType.OriginalThenAllEnemies:
                selected = original.hp ? [original, ...enemies().filter(u => u !== original)] : enemies()
                break
            default:
                throw Error('未支持的效果选择器: ' + impact.Selector)
        }
        // 原版先确定随机或最远目标, 再判定距离. 超出范围时不重新选取.
        if (
            range > 0 &&
            [
                TargetSelectorType.NearestEnemy,
                TargetSelectorType.RandomEnemy,
                TargetSelectorType.FurthestEnemy
            ].includes(impact.Selector)
        ) {
            selected = selected.filter(unit => inRadius(unit, origin, range))
        }
        return impact.MaxTargets > 0 ? selected.slice(0, impact.MaxTargets) : selected
    }
}
