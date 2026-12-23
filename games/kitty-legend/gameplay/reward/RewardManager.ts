import type {RewardResp, RewardInfo, RewardReq, ResolveRewardReq} from '../contracts/RewardContracts.ts'
import {buildPresetData} from '../equipment/EquipmentFactory.ts'
import {UnitManager} from '../unit/UnitManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {TemplateManager} from '../template/TemplateManager.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {RewardType, UnitStage} from '../defines/Enums.ts'
import type {Tables} from '../template/Templates.ts'
import type {SaveData} from '../data/Datas.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'

function selectWeighted(save: SaveData, weights: number[]) {
    const total = weights.reduce((sum, weight) => sum + Math.max(0, weight), 0)
    if (total <= 0) return -1
    const random = RandomUtils.forSave(save)
    let value = random.next(total)
    return weights.findIndex(weight => (value -= Math.max(0, weight)) < 0)
}

function rewardName(tables: Tables, type: number, id: number) {
    switch (type) {
        case RewardType.Item:
            return tables.ItemTemplate.find(row => row.Id === id)?.Name
        case RewardType.Unit:
            return tables.UnitTemplate.find(row => row.Id === id)?.Name
        case RewardType.Equip:
            return tables.EquipTemplate.find(row => row.Id === id)?.Name
        case RewardType.Accessory:
            return tables.AccessoryTemplate.find(row => row.Id === id)?.Name
        case RewardType.EquipPreset: {
            const preset = tables.EquipPresetTemplate.find(row => row.Id === id)
            const equip = preset && tables.EquipTemplate.find(row => row.Id === preset.EquipId)
            return equip && equip.Name + ' +' + preset.Level
        }
    }
}

/**
 * 列出固定奖励的实际名称与数量. 随机部分只做提示, 不改变随机进度.
 */
export function getRewardLabels(tables: Tables, rewardId: number) {
    const reward = tables.RewardTemplate.find(row => row.Id === rewardId)
    if (!reward) return undefined
    const names = reward.Guaranteed.map(spec => {
        const [type, id, count] = spec.split('*').map(Number)
        return {type, id, count, text: rewardName(tables, type!, id!) + ' × ' + count}
    })
    if (reward.Random.length) names.push({type: undefined, id: undefined, count: 1, text: '随机奖励 × 1'})
    return names
}

/**
 * 输出命令行及存档摘要使用的奖励文本.
 */
export function describeReward(tables: Tables, rewardId: number) {
    return getRewardLabels(tables, rewardId)
        ?.map(entry => entry.text)
        .join('、')
}

/**
 * 奖励解析与发放管理器.
 */
export class RewardManager extends ServiceBase {

    /**
     * 根据领取标记选择预览或发放奖励.
     */
    resolveReward({rewardId, receive}: ResolveRewardReq) {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const firstId = save.NextInstanceId
        const result = this.resolve(rewardId, receive)
        if (!result.success) return result
        const response = receive
            ? this.getIssuedReward(save, firstId, result.entries)
            : this.previewReward(result.entries, tables)
        return {...result, response}
    }

    /**
     * 预览奖励, 不创建实例.
     */
    preview({rewardId}: RewardReq) {
        return this.previewData(rewardId)
    }

    /**
     * 发放指定奖励.
     */
    receive({rewardId}: RewardReq) {
        return this.receiveData(rewardId)
    }

    /**
     * 解析奖励并推进随机序列, 不发放资产.
     */
    previewData(rewardId: number) {
        return this.resolve(rewardId, false)
    }

    /**
     * 解析并发放实际奖励.
     */
    receiveData(rewardId: number) {
        return this.resolve(rewardId, true)
    }

    /**
     * 预览和领取分别抽取一次随机奖励. 预览不创建实例, 不随机装备属性.
     * 仅在存档事务副本上执行, 任一条目失败时由调用方放弃整次操作.
     */
    private resolve(rewardId: number, receive: boolean) {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const template = tables.RewardTemplate.find(row => row.Id === rewardId)
        if (!template)
            return {success: false, errorCode: ErrorCode.TemplateNotFound, message: '奖励模板不存在'} as const
        const descriptions = [...template.Guaranteed]
        if (template.Random.length) {
            const selected = template.Random[selectWeighted(save, template.Weights)]
            if (selected !== undefined) descriptions.push(selected)
        }
        const entries = []
        for (const description of descriptions) {
            const [type, id, count] = description.split('*').map(Number)
            if (!/^\d+\*\d+\*\d+$/.test(description) || !type || !id || !count || count > 0x7fffffff) {
                return {success: false, errorCode: ErrorCode.InvalidArgument, message: '奖励格式错误'} as const
            }
            const name = rewardName(tables, type, id)
            if (name === undefined)
                return {success: false, errorCode: ErrorCode.TemplateNotFound, message: '奖励内容模板不存在'} as const
            entries.push({type, id, count, name})
        }
        if (receive) {
            for (const {type, id, count} of entries) {
                const result =
                    type === RewardType.Item
                        ? InventoryManager.inst().add({itemId: id, count})
                        : type === RewardType.Unit
                          ? UnitManager.inst().create({templateId: id, count})
                          : type === RewardType.Equip
                            ? EquipmentManager.inst().create({templateId: id, count})
                            : type === RewardType.EquipPreset
                              ? EquipmentManager.inst().createPreset({presetId: id, count})
                              : EquipmentManager.inst().createAccessory({templateId: id, count})
                if (!result.success) return result
            }
        }
        const reward: RewardInfo | undefined = receive
            ? Object.freeze({rewardId, entries: Object.freeze(entries.map(entry => Object.freeze(entry)))})
            : undefined
        return {
            success: true,
            entries,
            reward,
            data: entries.map(row => row.name + ' × ' + row.count).join('、')
        } as const
    }

    /**
     * 实发资产按本次事务分配的实例编号提取. 副本多次掉落合并相同物品, 普通奖励保留条目顺序.
     */
    getIssuedReward(data: SaveData, start: number, entries: RewardInfo['entries'], merge = false): RewardResp {
        const Items: RewardResp['Items'] = []
        for (const {type, id, count} of entries) {
            if (type !== RewardType.Item) continue
            const prior = merge && Items.find(item => item.ItemId === id)
            if (prior) prior.Count += count
            else Items.push({ItemId: id, Count: count})
        }
        return structuredClone({
            Items,
            Units: Object.values(data.UnitMap).filter(row => row.Id >= start),
            Equips: Object.values(data.EquipMap).filter(row => row.Id >= start),
            Accessories: Object.values(data.AccessoryMap).filter(row => row.Id >= start)
        })
    }

    /**
     * 预览只展示模板, 不分配实例编号或随机装备词条.
     */
    private previewReward(entries: RewardInfo['entries'], tables: Tables): RewardResp {
        const result: RewardResp = {Items: [], Units: [], Equips: [], Accessories: []}
        for (const {type, id: TemplateId, count} of entries) {
            if (type === RewardType.Item) {
                result.Items.push({ItemId: TemplateId, Count: count})
                continue
            }
            for (let i = 0; i < count; i++) {
                switch (type) {
                    case RewardType.Unit:
                        result.Units.push({
                            Id: 0,
                            TemplateId,
                            Level: 1,
                            Stage: UnitStage.Initial,
                            Quality: 0,
                            Constellation: 0,
                            DuplicateCount: 0,
                            EquipIdMap: {},
                            AccessoryIds: []
                        })
                        break
                    case RewardType.Equip:
                        result.Equips.push({
                            Id: 0,
                            TemplateId,
                            Level: 0,
                            MainAttrKey: 0,
                            Attrs: {},
                            EnhancedSubAttrKeys: []
                        })
                        break
                    case RewardType.EquipPreset:
                        result.Equips.push(
                            buildPresetData(tables.EquipPresetTemplate.find(row => row.Id === TemplateId)!, 0)
                        )
                        break
                    case RewardType.Accessory:
                        result.Accessories.push({Id: 0, TemplateId})
                        break
                }
            }
        }
        return result
    }

    /**
     * 结算前校验全部奖励配置.
     */
    validateRewardData(ids: number[]) {
        for (const id of ids) {
            if (!id) continue
            const result = this.preview({rewardId: id})
            if (!result.success) return result
        }
    }

    /**
     * 依次发放副本和塔的奖励, 同时保留每次发放的事件明细.
     */
    receiveBatch(ids: number[], times = 1) {
        const save = DataManager.inst().save
        const firstId = save.NextInstanceId
        const rewards: RewardInfo[] = []
        const payable = ids.filter(Boolean)
        for (let i = 0; payable.length && i < times; i++) {
            for (const rewardId of payable) {
                const result = this.receive({rewardId})
                if (!result.success) return result
                rewards.push(result.reward!)
            }
        }
        const data = this.getIssuedReward(
            save,
            firstId,
            rewards.flatMap(row => row.entries),
            true
        )
        return {success: true as const, data, rewards}
    }
}
