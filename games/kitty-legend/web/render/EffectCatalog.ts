import type {CombatTables} from '../../gameplay/combat/scenario/CombatScenario.ts'
import {BuffEffectType} from '../../gameplay/combat/unit/buff/effect/BuffEffectType.ts'

const DEFINITIONS = import.meta.glob<{
    kind: string
    texture: string
    color: number
    duration: number
    radius: number
    count: number
    spin: number
    rise: number
    trail: number
}>('../../assets/vfx/*/*.json', {eager: true, import: 'default'})
/**
 * 包含未被技能引用的全部可预览特效路径.
 */
export const EFFECT_PATHS = Object.keys(DEFINITIONS)
    .map(path => path.slice('../../assets/'.length))
    .sort()

const TEXTURES = import.meta.glob<string>('../../assets/vfx/textures/*.svg', {
    eager: true,
    import: 'default',
    query: '?url'
})

/**
 * 按完整路径查找特效和贴图, 在进入战斗前检查资源引用.
 */
export function effectStyle(path: string, scale: number) {
    const def = DEFINITIONS['../../assets/' + path]
    if (!def) throw Error('未知特效 ' + path)
    const url = TEXTURES['../../assets/vfx/textures/' + def.texture + '.svg']
    if (
        !url ||
        !['slash', 'aura', 'nova', 'muzzle', 'burst', 'trail'].includes(def.kind) ||
        !Number.isInteger(def.count) ||
        def.count < 1 ||
        def.count > 24 ||
        !Number.isInteger(def.trail) ||
        def.trail < 0 ||
        def.trail > 16 ||
        ![def.duration, def.radius, def.spin, def.rise, def.color, scale].every(Number.isFinite) ||
        def.duration <= 0 ||
        def.radius <= 0
    )
        throw Error('无效特效 ' + path)
    return {...def, name: path.split('/').pop()!.slice(0, -5), url, scale}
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
            const model = effectStyle(row.Model, row.ModelScale)
            if (!model.trail) throw Error('无效弹道 ' + row.Model)
            this.models.set(row.Id, model)
        }
        const shields = new Set(
            tables.BuffEffectTemplate.filter(row => row.Effect === BuffEffectType.Shield).map(row => row.Id)
        )
        for (const row of tables.BuffTemplate) if (row.Effects.some(id => shields.has(id))) this.shields.add(row.Id)
    }
}
