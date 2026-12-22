import {InventoryAction, EquipmentAction} from '../core/defines/GameplayActions.ts'
import type {FailureCode} from '../core/defines/ErrorCode.ts'
import type {GameSession} from '../core/GameSession.ts'
import type {InventoryReq} from '../core/contracts/InventoryContracts.ts'

/**
 * 解析原版装备, 饰品和背包命令, 简写与完整命令共用存档入口.
 */
export function equipmentCommand(
    command: string,
    session: GameSession,
    reject: (message: string, errorCode?: FailureCode) => string
) {
    const [group, verb, ...args] = command.split(' ')
    const accessory = group === 'accessory' || group === 'acc'
    const item = group === 'inventory' || group === 'inv'
    if (!accessory && !item && group !== 'equip' && group !== 'eq') return
    if (item && (verb === 'list' || verb === 'ls')) return
    if ((verb === 'list' || verb === 'ls') && !args.length) {
        const current = session.getOverview()
        if (!current) return reject('请先创建或加载存档')
        const rows = accessory ? current.accessories : current.equipment
        return (
            rows
                .map(row => {
                    const owner = row.owner ? '角色 #' + row.owner : '未穿戴'
                    const info =
                        'attrs' in row
                            ? '+' + row.level + '  槽位 ' + row.slot + '  ' + row.attrs.join(' · ')
                            : row.desc
                    return '#' + row.id + '  ' + row.name + '  ' + info + '  ' + owner
                })
                .join('\n') || (accessory ? '暂无饰品' : '暂无装备')
        )
    }
    const [id, second] = args.map(Number)
    if (id === undefined || args.length > 2 || args.some(value => !/^\d+$/.test(value)))
        return reject('参数无效, 输入 help 查看用法')
    let req: InventoryReq
    if (item && (verb === 'show' || verb === 'sh') && second === undefined) {
        const row = session.inventory.getItem({itemId: id})
        if (!row) return reject('请先创建或加载存档')
        return id + '  ' + row.name + ' × ' + row.count
    }
    if (item && verb && second !== undefined && ['add', 'consume', 'sub', 'use'].includes(verb)) {
        req = {
            action:
                verb === 'add'
                    ? InventoryAction.AddItem
                    : verb === 'use'
                      ? InventoryAction.UseItem
                      : InventoryAction.ConsumeItem,
            id,
            count: second
        }
    } else if (item) return reject('参数无效, 输入 help 查看用法')
    else if (verb === 'create' || verb === 'new')
        req = {action: accessory ? EquipmentAction.CreateAccessory : EquipmentAction.Create, id, count: second ?? 1}
    else if (!accessory && (verb === 'preset' || verb === 'pre'))
        req = {action: EquipmentAction.Preset, id, count: second ?? 1}
    else if (second !== undefined && (verb === 'wear' || verb === 'put'))
        req = {action: accessory ? EquipmentAction.WearAccessory : EquipmentAction.Equip, unitId: id, id: second}
    else if (second !== undefined && (verb === 'takeoff' || verb === 'off'))
        req = {action: accessory ? EquipmentAction.TakeOffAccessory : EquipmentAction.Unequip, unitId: id, id: second}
    else if (second === undefined && (verb === 'remove' || verb === 'rm'))
        req = {action: accessory ? EquipmentAction.RemoveAccessory : EquipmentAction.Remove, id}
    else if (!accessory && second === undefined && (verb === 'enhance' || verb === 'up'))
        req = {action: EquipmentAction.Enhance, id}
    else return reject('参数无效, 输入 help 查看用法')
    const result = session.inventory.changeInventory(req)
    return result.success ? result.data : reject(result.message, result.errorCode)
}
