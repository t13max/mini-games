import type {CombatTables} from '../../gameplay/combat/scenario/CombatScenario.ts'
import {BuffEffectType} from '../../gameplay/combat/unit/buff/effect/BuffEffectType.ts'

const palettes: [RegExp, number][] = [
    [/Blue|Frost|Laserbeam/, 0x40baff],
    [/Yellow|Gold|Holy|Bullet/, 0xffc34f],
    [/Pink|Present/, 0xff66d7],
    [/Nature|Life|Green|Plant/, 0x57f798],
    [/Shadow|Purple/, 0xad70ff],
    [/Scarlet|Red|Fire|carrot/, 0xff5830],
    [/Bone|Skeleton/, 0xeedbbb],
    [/arrow_bow|rock_A/, 0xdb9557]
]

/**
 * 从模板资源名读取表现类型. 不使用角色 ID 决定弹道和技能颜色.
 */
export function effectStyle(path: string, scale: number) {
    const name = path.split('/').pop()?.split('.')[0] ?? ''
    const color = palettes.find(([pattern]) => pattern.test(name))?.[1] ?? 0xffeec2
    const kind = /Slash|Dash/.test(name)
        ? 'slash'
        : /Muzzle/.test(name)
          ? 'muzzle'
          : /Nova|GroundSlam/.test(name)
            ? 'nova'
            : /Shield|Buff|Charge|Aura|Regenerate/.test(name)
              ? 'aura'
              : 'burst'
    const duration = kind === 'muzzle' ? 0.2 : kind === 'slash' ? 0.32 : kind === 'aura' ? 0.86 : 0.52
    return {name, color, scale, kind, duration}
}

/**
 * 模板资源映射后的特效样式.
 */
export type EffectStyle = ReturnType<typeof effectStyle>

/**
 * 当前战斗的施法, 命中, 弹道和护盾资源. 同一张表也支持 Mod 的覆盖值.
 */
export class EffectCatalog {
    /**
     * 施法特效.
     */
    readonly casts = new Map<number, EffectStyle>()

    /**
     * 技能命中特效.
     */
    readonly impacts = new Map<number, EffectStyle>()

    /**
     * 弹道命中特效.
     */
    readonly hits = new Map<number, EffectStyle>()

    /**
     * 弹道模型样式.
     */
    readonly models = new Map<number, EffectStyle>()

    /**
     * 提供护盾的增益编号.
     */
    readonly shields = new Set<number>()

    constructor(tables: CombatTables) {
        for (const row of tables.SkillTemplate)
            if (row.CastEffect) this.casts.set(row.Id, effectStyle(row.CastEffect, row.CastEffectScale))
        for (const row of tables.ImpactTemplate)
            if (row.Effect) this.impacts.set(row.Id, effectStyle(row.Effect, row.EffectScale))
        for (const row of tables.ProjectileTemplate) {
            if (row.ImpactEffect) this.hits.set(row.Id, effectStyle(row.ImpactEffect, row.ImpactEffectScale))
            this.models.set(row.Id, effectStyle(row.Model, row.ModelScale))
        }
        const shields = new Set(
            tables.BuffEffectTemplate.filter(row => row.Effect === BuffEffectType.Shield).map(row => row.Id)
        )
        for (const row of tables.BuffTemplate) if (row.Effects.some(id => shields.has(id))) this.shields.add(row.Id)
    }
}
