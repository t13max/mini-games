import {UnitManager} from '../../../gameplay/unit/UnitManager.ts'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import * as PathUtils from '../utils/PathUtils.ts'
import {loadTemplate} from '../../../gameplay/template/TemplateManager.ts'
import {templateTypes, templateName, type TemplateType, type Tables} from '../../../gameplay/template/Templates.ts'
const catalog: Record<string, TemplateType> = {
    unit: templateTypes.UnitTemplate,
    monster: templateTypes.MonsterTemplate,
    item: templateTypes.ItemTemplate,
    reward: templateTypes.RewardTemplate,
    equip: templateTypes.EquipTemplate,
    preset: templateTypes.EquipPresetTemplate,
    accessory: templateTypes.AccessoryTemplate,
    suit: templateTypes.SuitTemplate,
    dungeon: templateTypes.DungeonTemplate,
    'enemy-group': templateTypes.EnemyGroupTemplate,
    formation: templateTypes.FormationTemplate,
    shop: templateTypes.ProductTemplate,
    draw: templateTypes.DrawPoolTemplate,
    'draw-entry': templateTypes.DrawEntryTemplate,
    gift: templateTypes.GiftPackTemplate,
    recharge: templateTypes.RechargeTemplate,
    compose: templateTypes.ComposeTemplate,
    tower: templateTypes.TowerTemplate,
    skill: templateTypes.SkillTemplate,
    buff: templateTypes.BuffTemplate
}
const summary: Record<string, TemplateType> = {
    Units: templateTypes.UnitTemplate,
    Monsters: templateTypes.MonsterTemplate,
    Items: templateTypes.ItemTemplate,
    Rewards: templateTypes.RewardTemplate,
    Equips: templateTypes.EquipTemplate,
    EquipPresets: templateTypes.EquipPresetTemplate,
    Accessories: templateTypes.AccessoryTemplate,
    Suits: templateTypes.SuitTemplate,
    Dungeons: templateTypes.DungeonTemplate,
    ShopProducts: templateTypes.ProductTemplate,
    DrawPools: templateTypes.DrawPoolTemplate,
    GiftPacks: templateTypes.GiftPackTemplate,
    Recharges: templateTypes.RechargeTemplate,
    ComposeRules: templateTypes.ComposeTemplate,
    TowerLevels: templateTypes.TowerTemplate
}

/**
 * 只读取所选配置. Mod 模式使用已校验并完成 ID 分配的同一份快照.
 */
export function catalogCommand(action: string, tables?: Tables) {
    function rows(type: TemplateType) {
        const name = templateName(type)
        if (tables) return tables[name]
        const file = join(PathUtils.vanillaModPath(), 'tables', name + '.json')
        return loadTemplate(type, JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')))
    }
    if (action === 'all')
        return JSON.stringify(
            Object.fromEntries(Object.entries(summary).map(([key, type]) => [key, rows(type).length])),
            null,
            2
        )
    const type = Object.hasOwn(catalog, action) ? catalog[action] : undefined
    if (type)
        return JSON.stringify(
            [...rows(type)].sort((a, b) => a.Id - b.Id),
            null,
            2
        )
}

/**
 * 显示开局候选或角色详情.
 */
export function describeCatalog(command: string, tables: Tables) {
    const catalog = UnitManager.inst().createCatalog(
        tables.UnitTemplate,
        tables.SkillTemplate,
        tables.StarterUnitTemplate
    )
    if (['starter list', 'sta ls', 'catalog list'].includes(command)) {
        const rows = command === 'catalog list' ? catalog.units : catalog.starters
        return rows.map(unit => `${unit.id}  ${unit.star}★  ${unit.name}  ${unit.role}`).join('\n')
    }
    const match = /^catalog show (\d+)$/.exec(command)
    if (!match) return undefined
    const unit = catalog.units.find(entry => entry.id === Number(match[1]))
    if (!unit) return undefined
    return [
        `${unit.name}  ${unit.star}★  ${unit.role}`,
        `生命 ${unit.hp}  攻击 ${unit.attack}  魔法 ${unit.magic}`,
        ...unit.skills.map(skill => `${skill.name}  ${skill.desc}`)
    ].join('\n')
}
