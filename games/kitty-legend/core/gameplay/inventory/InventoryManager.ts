import type {SaveData} from '../../data/Datas.ts'
import {InventoryAction} from '../../defines/GameplayActions.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {GameplayService} from '../../service/GameplayService.ts'
import {StaminaManager} from '../daily/StaminaManager.ts'
import {ItemUseType} from '../../defines/GameplayEnums.ts'
import type {Result} from '../../service/Result.ts'
import type {
    InventoryResp,
    ItemReq,
    GetItemReq,
    AddItemReq,
    ConsumeItemReq,
    UseItemReq,
    ItemResp,
    UseItemResp
} from '../../contracts/InventoryContracts.ts'

/**
 * 玩家背包管理器.
 */
export class InventoryManager extends GameplayService {
    /**
     * 获取指定道具数量.
     */
    get({itemId}: GetItemReq): ItemResp {
        return {ItemId: itemId, Count: this.getCount(itemId)}
    }

    /**
     * 获取只读道具集合.
     */
    getAll() {
        return getInventory(this.save).Items
    }

    /**
     * 返回当前持有数量.
     */
    getCount(itemId: number) {
        return this.save.ItemMap[itemId] ?? 0
    }

    /**
     * 检查道具是否足够.
     */
    hasEnough(itemId: number, count: number) {
        return this.save.Unlimited || this.getCount(itemId) >= count
    }

    /**
     * 增加指定数量道具.
     */
    add({itemId, count}: AddItemReq): Result<ItemResp> {
        if (!Number.isInteger(count) || count <= 0)
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '增加数量必须大于 0'}
        if (!this.tables.ItemTemplate.some(row => row.Id === itemId))
            return {success: false, errorCode: ErrorCode.TemplateNotFound, message: '道具模板不存在'}
        const total = this.getCount(itemId) + count
        if (total > 0x7fffffff)
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '道具数量超出范围'}
        this.save.ItemMap[itemId] = total
        return {success: true, data: this.get({itemId})}
    }

    /**
     * 消耗指定数量道具. 消耗为零时移除道具记录, 无限资源模式下保留库存.
     */
    consume({itemId, count}: ConsumeItemReq): Result<ItemResp> {
        if (!Number.isInteger(count) || count < 0 || count > 0x7fffffff)
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '道具数量无效'}
        if (!this.hasEnough(itemId, count))
            return {success: false, errorCode: ErrorCode.ResourceNotEnough, message: '道具数量不足'}
        if (!this.save.Unlimited) {
            const remain = this.getCount(itemId) - count
            if (remain) this.save.ItemMap[itemId] = remain
            else delete this.save.ItemMap[itemId]
        }
        return {success: true, data: this.get({itemId})}
    }

    /**
     * 使用具有主动效果的道具. 先核对整数范围, 再同时提交道具数量和体力.
     */
    use({itemId, count}: UseItemReq): Result<UseItemResp> {
        if (!Number.isInteger(count) || count <= 0 || count > 0x7fffffff)
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '道具数量无效'}
        const template = this.tables.ItemTemplate.find(row => row.Id === itemId)
        if (!template) return {success: false, errorCode: ErrorCode.TemplateNotFound, message: '道具模板不存在'}
        const value = Number(template.UseParams)
        if (template.UseType !== ItemUseType.Stamina || !Number.isInteger(value) || value <= 0)
            return {success: false, errorCode: ErrorCode.InvalidState, message: '该道具不能主动使用'}
        const daily = this.getService(StaminaManager)
        if (daily.getData().Stamina + value * count > 0x7fffffff)
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '体力超出范围'}
        const result = this.consume({itemId, count})
        if (!result.success) return result
        return {
            success: true,
            data: {ItemId: itemId, RemainCount: result.data.Count, Stamina: daily.addStamina(value * count)}
        }
    }

    /**
     * CLI 和网页共用的背包操作摘要.
     */
    changeItem({action, id, count}: ItemReq): Result<string> {
        const item = this.tables.ItemTemplate.find(row => row.Id === id)
        if (!item) return {success: false, errorCode: ErrorCode.TemplateNotFound, message: '道具模板不存在'}
        const req = {itemId: id, count}
        const result =
            action === InventoryAction.AddItem
                ? this.add(req)
                : action === InventoryAction.ConsumeItem
                  ? this.consume(req)
                  : this.use(req)
        if (!result.success) return result
        const summary = item.Name + ' × ' + this.getCount(id)
        return {success: true, data: 'Stamina' in result.data ? summary + '  体力 ' + result.data.Stamina : summary}
    }
}

/**
 * 将背包字典转换为道具列表.
 */
export function getInventory(data: SaveData): InventoryResp {
    return {Items: Object.entries(data.ItemMap).map(([id, Count]) => ({ItemId: Number(id), Count}))}
}
