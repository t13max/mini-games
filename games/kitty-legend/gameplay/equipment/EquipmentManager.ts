import {Constants} from '../combat/Constants.ts'
import {AccessoryTemplate, EquipPresetTemplate, EquipTemplate, type Tables} from '../template/Templates.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {TemplateManager} from '../template/TemplateManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import type {SaveData} from '../data/Datas.ts'
import {DataManager} from '../data/DataManager.ts'
import {AttrKey} from '../combat/unit/attr/AttrKey.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import type {
    CreateEquipReq,
    CreateEquipPresetReq,
    CreateAccessoryReq,
    EquipReq,
    UnequipReq,
    WearAccessoryReq,
    TakeOffAccessoryReq,
    RemoveEquipReq,
    RemoveAccessoryReq,
    EnhanceEquipReq
} from '../contracts/EquipmentContracts.ts'
import {fail, ok} from '../defines/Result.ts'

import {getFinalAttrs} from './EquipmentAttributeCalculator.ts'
import {buildPresetData, rollAttrs} from './EquipmentFactory.ts'
const attrNames: Record<number, string> = {
    [AttrKey.HpLimit]: '生命',
    [AttrKey.HpLimitP]: '生命',
    [AttrKey.Attack]: '攻击',
    [AttrKey.AttackP]: '攻击',
    [AttrKey.Magic]: '魔法',
    [AttrKey.MagicP]: '魔法',
    [AttrKey.AttackSpeedP]: '攻速',
    [AttrKey.Armor]: '护甲',
    [AttrKey.ArmorP]: '护甲',
    [AttrKey.MagicResist]: '魔抗',
    [AttrKey.MagicResistP]: '魔抗',
    [AttrKey.CriticalDamage]: '暴伤',
    [AttrKey.CriticalChance]: '暴击',
    [AttrKey.HitChance]: '命中',
    [AttrKey.Dodge]: '闪避',
    [AttrKey.EffectHit]: '效果命中',
    [AttrKey.EffectResist]: '效果抵抗'
}

/**
 * 装备管理器.
 */
export class EquipmentManager extends ServiceBase {

    /**
     * 预览下一等级的确定增益, 随机副属性只提示触发机会, 不提前抽取.
     */
    previewEnhancement(equipId: number) {
        const equip = DataManager.inst().save.EquipMap[equipId]
        if (!equip) return
        const rules = TemplateManager.inst().tables.EquipEnhanceTemplate
        const rule = rules.find(row => row.Level === equip.Level + 1)
        if (!rule) return
        const before = getFinalAttrs(equip, rules)
        const after = getFinalAttrs({...equip, Level: rule.Level}, rules)
        const changes: string[] = []
        for (const [key, value] of after) {
            if (before.get(key) === value) continue
            const suffix = key % 10 === Constants.PERCENT_OFFSET || key >= AttrKey.CriticalDamage ? '%' : ''
            changes.push(
                (attrNames[key] ?? key) +
                    ' ' +
                    Number(before.get(key)!.toFixed(2)) +
                    suffix +
                    ' → ' +
                    Number(value.toFixed(2)) +
                    suffix
            )
        }
        if (rule.EnhanceSubAttr && before.size > equip.EnhancedSubAttrKeys.length + 1) changes.push('随机强化副属性')
        return changes.join(' · ')
    }

    /**
     * 验证实例编号, 属性和穿戴关系. 损坏档必须在任何写入前拒绝.
     */
    static validateEquipment(save: SaveData, tables: Tables) {
        const seen = new Set(Object.values(save.UnitMap).map(unit => unit.Id))
        const worn = new Set<number>()
        for (const map of [save.EquipMap, save.AccessoryMap]) {
            for (const [key, row] of Object.entries(map)) {
                if (
                    !row ||
                    !Number.isSafeInteger(row.Id) ||
                    row.Id < 1 ||
                    row.Id >= save.NextInstanceId ||
                    String(row.Id) !== key ||
                    seen.has(row.Id)
                )
                    throw Error('装备或饰品实例编号无效')
                seen.add(row.Id)
            }
        }
        for (const equip of Object.values(save.EquipMap)) {
            if (
                !tables.EquipTemplate.some(row => row.Id === equip.TemplateId) ||
                !Number.isInteger(equip.Level) ||
                equip.Level < 0 ||
                (equip.Level && !tables.EquipEnhanceTemplate.some(rule => rule.Level === equip.Level)) ||
                !equip.Attrs ||
                typeof equip.Attrs !== 'object' ||
                Array.isArray(equip.Attrs) ||
                !Number.isInteger(equip.MainAttrKey) ||
                !Object.hasOwn(equip.Attrs, equip.MainAttrKey) ||
                Object.entries(equip.Attrs).some(
                    ([key, value]) => !/^[1-9]\d*$/.test(key) || !Number.isFinite(value)
                ) ||
                !Array.isArray(equip.EnhancedSubAttrKeys) ||
                new Set(equip.EnhancedSubAttrKeys).size !== equip.EnhancedSubAttrKeys.length ||
                equip.EnhancedSubAttrKeys.some(
                    key => !Number.isInteger(key) || key === equip.MainAttrKey || !Object.hasOwn(equip.Attrs, key)
                )
            ) {
                throw Error('存档装备属性无效')
            }
        }
        for (const item of Object.values(save.AccessoryMap)) {
            if (!tables.AccessoryTemplate.some(row => row.Id === item.TemplateId)) throw Error('存档饰品无效')
        }
        for (const unit of Object.values(save.UnitMap)) {
            if (
                !unit.EquipIdMap ||
                typeof unit.EquipIdMap !== 'object' ||
                Array.isArray(unit.EquipIdMap) ||
                !Array.isArray(unit.AccessoryIds) ||
                unit.AccessoryIds.length > 2
            )
                throw Error('穿戴信息无效')
            for (const [slot, id] of Object.entries(unit.EquipIdMap)) {
                const template = tables.EquipTemplate.find(row => row.Id === save.EquipMap[id]?.TemplateId)
                if (!Number.isSafeInteger(id) || !template || String(template.Slot) !== slot || worn.has(id))
                    throw Error('装备槽位或归属无效')
                worn.add(id)
            }
            const types = new Set<number>()
            for (const id of unit.AccessoryIds) {
                const item = save.AccessoryMap[id]
                if (!Number.isSafeInteger(id) || !item || worn.has(id) || types.has(item.TemplateId))
                    throw Error('饰品归属或种类无效')
                types.add(item.TemplateId)
                worn.add(id)
            }
        }
    }

    /**
     * 获取全部装备实例, 生成只读穿戴摘要和下一次强化的材料需求.
     */
    getAll() {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const units = Object.values(save.UnitMap)
        return Object.values(save.EquipMap).map(row => {
            const template = tables.EquipTemplate.find(item => item.Id === row.TemplateId)!
            const rule = tables.EquipEnhanceTemplate.find(item => item.Level === row.Level + 1)
            const owner = units.find(unit => unit.EquipIdMap[template.Slot] === row.Id)
            const attrs = [...getFinalAttrs(row, tables.EquipEnhanceTemplate)]
                .sort(([a], [b]) => Number(b === row.MainAttrKey) - Number(a === row.MainAttrKey))
                .map(
                    ([key, value]) =>
                        (attrNames[key] ?? key) +
                        ' +' +
                        Number(value.toFixed(2)) +
                        (key % 10 === Constants.PERCENT_OFFSET || key >= AttrKey.CriticalDamage ? '%' : '')
                )
            const cost =
                rule &&
                [
                    [rule.CoinItemId, rule.CoinCount],
                    [rule.MaterialItemId, rule.MaterialCount]
                ]
                    .map(([id, count]) => tables.ItemTemplate.find(item => item.Id === id)!.Name + ' × ' + count)
                    .join(' · ')
            return {
                id: row.Id,
                templateId: row.TemplateId,
                name: template.Name,
                slot: template.Slot,
                level: row.Level,
                owner: owner?.Id,
                attrs,
                cost
            }
        })
    }

    /**
     * 获取全部饰品实例.
     */
    getAllAccessories() {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const units = Object.values(save.UnitMap)
        return Object.values(save.AccessoryMap).map(row => {
            const template = tables.AccessoryTemplate.find(item => item.Id === row.TemplateId)!
            return {
                id: row.Id,
                templateId: row.TemplateId,
                name: template.Name,
                desc: template.Desc,
                owner: units.find(unit => unit.AccessoryIds.includes(row.Id))?.Id
            }
        })
    }

    private createInstances(count: number, create: () => void) {
        const start = DataManager.inst().save.NextInstanceId
        if (!Number.isSafeInteger(count) || count < 1 || count > 0x7fffffff)
            return fail(ErrorCode.InvalidArgument, '数量无效')
        if (start + count > 0x7fffffff) return fail(ErrorCode.InvalidArgument, '实例编号超出范围')
        for (let i = 0; i < count; i++) create()
        return ok('已创建实例 #' + start + (count > 1 ? ' ～ #' + (DataManager.inst().save.NextInstanceId - 1) : ''))
    }

    /**
     * 创建并持有装备实例.
     */
    create({templateId: id, count}: CreateEquipReq) {
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const template = TemplateManager.inst().get(EquipTemplate, id)
        if (!template) return fail(ErrorCode.TemplateNotFound, '装备模板不存在')
        const random = RandomUtils.forSave(DataManager.inst().save)
        const result = this.createInstances(count, () => this.createData(template, random))
        return result
    }

    private createData(template: EquipTemplate, random: RandomUtils) {
        const id = DataManager.inst().nextInstanceId(DataManager.inst().save)
        DataManager.inst().save.EquipMap[id] = rollAttrs(template, id, random, TemplateManager.inst().tables)
    }

    /**
     * 按确定配置创建并持有装备实例.
     */
    createPreset({presetId: id, count}: CreateEquipPresetReq) {
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const preset = TemplateManager.inst().get(EquipPresetTemplate, id)
        if (!preset) return fail(ErrorCode.TemplateNotFound, '装备预设不存在')
        if (!TemplateManager.inst().has(EquipTemplate, preset.EquipId))
            return fail(ErrorCode.TemplateNotFound, '装备模板不存在')
        return this.createInstances(count, () => this.createPresetData(preset))
    }

    private createPresetData(preset: EquipPresetTemplate) {
        const id = DataManager.inst().nextInstanceId(DataManager.inst().save)
        DataManager.inst().save.EquipMap[id] = buildPresetData(preset, id)
    }

    /**
     * 创建并持有饰品实例.
     */
    createAccessory({templateId: id, count}: CreateAccessoryReq) {
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        if (!TemplateManager.inst().has(AccessoryTemplate, id))
            return fail(ErrorCode.TemplateNotFound, '饰品模板不存在')
        return this.createInstances(count, () => this.createAccessoryData(id))
    }

    private createAccessoryData(templateId: number) {
        const id = DataManager.inst().nextInstanceId(DataManager.inst().save)
        DataManager.inst().save.AccessoryMap[id] = {Id: id, TemplateId: templateId}
    }

    /**
     * 将装备穿戴到单位的模板槽位.
     */
    equip({equipId: id, unitId}: EquipReq) {
        if (!Number.isSafeInteger(unitId)) return fail(ErrorCode.InvalidArgument, '单位编号无效')
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const save = DataManager.inst().save
        const unit = save.UnitMap[unitId]
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        const equip = save.EquipMap[id]
        if (!equip) return fail(ErrorCode.DataNotFound, '装备不存在')
        if (Object.values(save.UnitMap).some(unit => Object.values(unit.EquipIdMap).includes(id)))
            return fail(ErrorCode.InvalidState, '装备正在被穿戴')

        const slot = TemplateManager.inst().get(EquipTemplate, equip.TemplateId)!.Slot
        unit.EquipIdMap[slot] = id
        return ok('已穿戴装备')
    }

    /**
     * 卸下指定槽位的装备.
     */
    unequip({slot: id, unitId}: UnequipReq) {
        if (!Number.isSafeInteger(unitId)) return fail(ErrorCode.InvalidArgument, '单位编号无效')
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const save = DataManager.inst().save
        const unit = save.UnitMap[unitId]
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        if (!unit.EquipIdMap[id]) return fail(ErrorCode.DataNotFound, '槽位没有装备')
        delete unit.EquipIdMap[id]
        return ok('已卸下装备')
    }

    /**
     * 解除角色的全部装备和饰品绑定.
     */
    unequipAll(unitId: number) {
        const unit = DataManager.inst().save.UnitMap[unitId]
        if (!unit) return
        unit.EquipIdMap = {}
        unit.AccessoryIds = []
    }

    /**
     * 删除未被穿戴的装备实例.
     */
    remove({equipId: id}: RemoveEquipReq) {
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const save = DataManager.inst().save
        const equip = save.EquipMap[id]
        if (!equip) return fail(ErrorCode.DataNotFound, '装备不存在')
        if (Object.values(save.UnitMap).some(unit => Object.values(unit.EquipIdMap).includes(id)))
            return fail(ErrorCode.InvalidState, '装备正在被穿戴')

        delete save.EquipMap[id]
        return ok('已删除装备')
    }

    /**
     * 将装备强化一级并结算金币, 材料和词条成长.
     */
    enhance({equipId: id}: EnhanceEquipReq) {
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const equip = save.EquipMap[id]
        if (!equip) return fail(ErrorCode.DataNotFound, '装备不存在')
        const rule = tables.EquipEnhanceTemplate.find(row => row.Level === equip.Level + 1)
        if (!rule) return fail(ErrorCode.InvalidState, '装备已经达到最高强化等级')
        const costs = new Map([[rule.CoinItemId, rule.CoinCount]])
        costs.set(rule.MaterialItemId, (costs.get(rule.MaterialItemId) ?? 0) + rule.MaterialCount)
        const inventory = InventoryManager.inst()
        for (const [key, amount] of costs) {
            if (!Number.isSafeInteger(amount) || amount < 0 || amount > 0x7fffffff)
                return fail(ErrorCode.InvalidState, '强化消耗配置无效')
            if (!inventory.hasEnough(key, amount)) return fail(ErrorCode.ResourceNotEnough, '强化材料不足')
        }
        for (const [key, amount] of costs) {
            if (!inventory.consume({itemId: key, count: amount}).success)
                return fail(ErrorCode.ResourceNotEnough, '强化材料不足')
        }
        equip.Level++
        if (rule.EnhanceSubAttr) {
            const keys = Object.keys(equip.Attrs)
                .map(Number)
                .filter(key => key !== equip.MainAttrKey && !equip.EnhancedSubAttrKeys.includes(key))
                .sort((a, b) => a - b)
            if (keys.length) {
                const random = RandomUtils.forSave(save)
                equip.EnhancedSubAttrKeys.push(keys[random.next(keys.length)]!)
            }
        }
        return ok('已强化至 +' + equip.Level)
    }

    /**
     * 为单位穿戴饰品.
     */
    wearAccessory({accessoryId: id, unitId}: WearAccessoryReq) {
        if (!Number.isSafeInteger(unitId)) return fail(ErrorCode.InvalidArgument, '单位编号无效')
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const save = DataManager.inst().save
        const unit = save.UnitMap[unitId]
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        const item = save.AccessoryMap[id]
        if (!item) return fail(ErrorCode.DataNotFound, '饰品不存在')
        if (Object.values(save.UnitMap).some(unit => unit.AccessoryIds.includes(id)))
            return fail(ErrorCode.InvalidState, '饰品正在被穿戴')
        if (unit.AccessoryIds.length >= 2) return fail(ErrorCode.InvalidState, '单位已经穿戴两件饰品')
        if (unit.AccessoryIds.some(key => save.AccessoryMap[key]!.TemplateId === item.TemplateId))
            return fail(ErrorCode.InvalidState, '不能同时穿戴同名饰品')
        unit.AccessoryIds.push(id)
        return ok('已穿戴饰品')
    }

    /**
     * 卸下单位的指定饰品.
     */
    takeOffAccessory({accessoryId: id, unitId}: TakeOffAccessoryReq) {
        if (!Number.isSafeInteger(unitId)) return fail(ErrorCode.InvalidArgument, '单位编号无效')
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const save = DataManager.inst().save
        const unit = save.UnitMap[unitId]
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        const index = unit.AccessoryIds.indexOf(id)
        if (index < 0) return fail(ErrorCode.DataNotFound, '单位没有穿戴该饰品')
        unit.AccessoryIds.splice(index, 1)
        return ok('已卸下饰品')
    }

    /**
     * 移除未被穿戴的饰品实例.
     */
    removeAccessory({accessoryId: id}: RemoveAccessoryReq) {
        if (!Number.isSafeInteger(id) || id <= 0) return fail(ErrorCode.InvalidArgument, '编号无效')
        const save = DataManager.inst().save
        const item = save.AccessoryMap[id]
        if (!item) return fail(ErrorCode.DataNotFound, '饰品不存在')
        if (Object.values(save.UnitMap).some(unit => unit.AccessoryIds.includes(id)))
            return fail(ErrorCode.InvalidState, '饰品正在被穿戴')

        delete save.AccessoryMap[id]
        return ok('已删除饰品')
    }

    /**
     * 获取存档装备与穿戴者信息.
     */
    getEquipment() {
        return {equipment: this.getAll(), accessories: this.getAllAccessories()}
    }
}
