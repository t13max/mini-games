import {ASTERISK} from '../../../framework/defines/Constants.ts'
import {ConditionType} from './buff/condition/ConditionType.ts'
import type {BuffEffectTemplate} from '../../template/Templates.ts'
import {Constants} from '../Constants.ts'
import type {BuffEffectBase} from './buff/effect/BuffEffectBase.ts'
import {BuffEffectType} from './buff/effect/BuffEffectType.ts'
import {parseAttrs, getFinalAttrs} from '../../equipment/EquipmentAttributeCalculator.ts'
import {buildPresetData} from '../../equipment/EquipmentFactory.ts'
import type {CombatTables} from '../scenario/CombatScenario.ts'

const f = Math.fround

/**
 * 入场时挂载的单个装备效果. 触发型效果由事件监听器执行.
 */
interface EquipmentEffect {
    /**
     * 效果模板.
     */
    readonly effect: BuffEffectTemplate

    /**
     * 延迟激活的时间, 激活后清零.
     */
    delay: number

    /**
     * 分配单位编号后创建, 每个持有者独立维护冷却与层数.
     */
    runtime?: BuffEffectBase
}

/**
 * 按星座, 装备和饰品顺序合并属性. 套装效果在单位入场时按首次出现顺序挂载.
 */
export function applyEquipmentAttributes(
    unitId: number,
    constellation: number,
    presets: unknown[],
    accessories: unknown[],
    tables: CombatTables,
    base: Map<number, number>,
    rates: Map<number, number>
): EquipmentEffect[] {
    function apply(attrs: Map<number, number>) {
        for (const [key, value] of attrs) {
            const percent = key % 10 === Constants.PERCENT_OFFSET
            const map = percent ? rates : base
            const attr = percent ? key : Math.floor(key / 10) * 10
            if (!map.has(attr) || key % 10 > 2) throw Error('未支持的装备属性: ' + key)
            map.set(attr, f(map.get(attr)! + value))
        }
    }
    const stars = tables.ConstellationTemplate.filter(
        row => row.Level <= constellation && (!row.UnitId || row.UnitId === unitId)
    )
    for (const star of stars) apply(parseAttrs(star.Attrs))
    const slots = new Set<number>()
    const suits = new Map<number, number>()
    const items = new Map<number, number[]>()
    for (const id of presets) {
        const preset = tables.EquipPresetTemplate.find(row => row.Id === id)
        if (!preset) throw Error('装备预设不存在: ' + id)
        const equip = tables.EquipTemplate.find(row => row.Id === preset.EquipId)
        if (!equip) throw Error('装备模板不存在: ' + preset.EquipId)
        if (slots.has(equip.Slot)) throw Error('单位装备槽位重复: ' + equip.Slot)
        slots.add(equip.Slot)
        apply(getFinalAttrs(buildPresetData(preset, -preset.Id), tables.EquipEnhanceTemplate))
        items.set(equip.Slot, equip.EffectIds)
        if (equip.SuitId) suits.set(equip.SuitId, (suits.get(equip.SuitId) ?? 0) + 1)
    }
    const ids = [...items.keys()].sort((a, b) => a - b).flatMap(slot => items.get(slot)!)
    for (const [id, count] of suits) {
        const suit = tables.SuitTemplate.find(row => row.Id === id)
        if (!suit) throw Error('套装模板不存在: ' + id)
        if (count >= 2) ids.push(...suit.Pieces2)
        if (count >= 4) ids.push(...suit.Pieces4)
    }
    for (const id of accessories) {
        const accessory = tables.AccessoryTemplate.find(row => row.Id === id)
        if (!accessory) throw Error('饰品模板不存在: ' + id)
        apply(parseAttrs(accessory.Attrs))
        ids.push(...accessory.EffectIds)
    }
    for (const star of stars) ids.push(...star.Effects)
    return ids.map(id => {
        const effect = tables.BuffEffectTemplate.find(row => row.Id === id)
        if (!effect || effect.DisposedCondition) throw Error('未支持的装备效果: ' + id)
        let delay = 0
        if (effect.ActiveCondition !== String(ConditionType.Direct)) {
            const parts = effect.ActiveCondition.split(ASTERISK)
            if (
                effect.Effect !== BuffEffectType.Attr ||
                parts.length !== 2 ||
                parts[0] !== String(ConditionType.Time) ||
                !/^\d+$/.test(parts[1]!)
            )
                throw Error('未支持的装备效果: ' + id)
            delay = Number(parts[1])
        }
        const attrs = [BuffEffectType.Attr, BuffEffectType.StackAttribute].includes(effect.Effect)
            ? parseAttrs(effect.Param11)
            : new Map<number, number>()
        for (const key of attrs.keys()) {
            if (!(key % 10 === Constants.PERCENT_OFFSET ? rates.has(key) : base.has(Math.floor(key / 10) * 10)))
                throw Error('未支持的套装属性: ' + key)
        }
        if (
            ![
                BuffEffectType.Impact,
                BuffEffectType.Attr,
                BuffEffectType.MaxHpToAttribute,
                BuffEffectType.LowHpDamageBoost,
                BuffEffectType.DeathProtection,
                BuffEffectType.ShieldBoost,
                BuffEffectType.CriticalDamageReduction,
                BuffEffectType.SkillBlock,
                BuffEffectType.CommonLifeStealBoost,
                BuffEffectType.CommonDamageReduction,
                BuffEffectType.SkillDamageReduction,
                BuffEffectType.ControlDurationUp,
                BuffEffectType.ControlDurationDown,
                BuffEffectType.Stack,
                BuffEffectType.StackAttribute
            ].includes(effect.Effect)
        )
            throw Error('未支持的套装效果: ' + id)
        if (effect.Effect === BuffEffectType.StackAttribute) parseAttrs(effect.Param12)
        return {effect, delay}
    })
}
