import {UnitManager} from '../unit/UnitManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {TemplateManager} from '../../template/TemplateManager.ts'
import {DataManager} from '../../data/DataManager.ts'
import {getIssuedReward, previewReward} from './RewardResult.ts'
import {ServiceBase} from '../../service/ServiceBase.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {RewardType} from '../../defines/GameplayEnums.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {SaveData} from '../../data/Datas.ts'
import {RandomUtils} from '../../random/RandomUtils.ts'
import type {RewardInfo, RewardReq, ResolveRewardReq} from '../../contracts/RewardContracts.ts'

function selectWeighted(save: SaveData, weights: number[]) {
    const total = weights.reduce((sum, weight) => sum + Math.max(0, weight), 0)
    if (total <= 0) return -1
    const random = RandomUtils.forSave(save)
    let value = random.next(total)
    return weights.findIndex(weight => (value -= Math.max(0, weight)) < 0)
}

function rewardName(tables: GameTables, type: number, id: number) {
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
export function getRewardLabels(tables: GameTables, rewardId: number) {
    const reward = tables.RewardTemplate.find(row => row.Id === rewardId)
    if (!reward) return undefined
    const names = reward.Guaranteed.map(spec => {
        const [type, id, count] = spec.split('*').map(Number)
        return {type, id, text: rewardName(tables, type!, id!) + ' × ' + count}
    })
    if (reward.Random.length) names.push({type: undefined, id: undefined, text: '随机奖励 × 1'})
    return names
}

/**
 * 输出命令行及存档摘要使用的奖励文本.
 */
export function describeReward(tables: GameTables, rewardId: number) {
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
            ? getIssuedReward(save, firstId, result.entries)
            : previewReward(result.entries, tables)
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
}
