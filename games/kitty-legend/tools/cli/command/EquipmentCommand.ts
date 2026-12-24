import {InventoryManager} from '../../../gameplay/inventory/InventoryManager.ts'
import {EquipmentManager} from '../../../gameplay/equipment/EquipmentManager.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {PlayerManager} from '../../../gameplay/player/PlayerManager.ts'
import {SaveManager} from '../../../gameplay/save/SaveManager.ts'
import type {ErrorCode} from '../../../gameplay/defines/ErrorCode.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'

/**
 * 解析原版装备, 饰品和背包命令, 简写与完整命令共用存档入口.
 */
export function equipmentCommand(
    command: string,

    reject: (message: string, errorCode?: ErrorCode) => string
) {
    const [group, verb, ...args] = command.split(' ')
    const accessory = group === 'accessory' || group === 'acc'
    const item = group === 'inventory' || group === 'inv'
    if (!accessory && !item && group !== 'equip' && group !== 'eq') return
    if (item && (verb === 'list' || verb === 'ls')) return
    if ((verb === 'list' || verb === 'ls') && !args.length) {
        const current = PlayerManager.inst().getGameOverview()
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
    let operation: GameOperation
    if (item && (verb === 'show' || verb === 'sh') && second === undefined) {
        const row = SaveManager.inst().query(() => {
            const tables = TemplateManager.inst().tables
            return {
                name: tables.ItemTemplate.find(row => row.Id === id)?.Name ?? '',
                count: InventoryManager.inst().getCount(id)
            }
        })
        if (!row) return reject('请先创建或加载存档')
        return id + '  ' + row.name + ' × ' + row.count
    }
    if (item && verb && second !== undefined && ['add', 'consume', 'sub', 'use'].includes(verb)) {
        const req = {itemId: id, count: second}
        operation = () =>
            InventoryManager.inst().describeChange(id, () =>
                verb === 'add'
                    ? InventoryManager.inst().add(req)
                    : verb === 'use'
                      ? InventoryManager.inst().use(req)
                      : InventoryManager.inst().consume(req)
            )
    } else if (item) return reject('参数无效, 输入 help 查看用法')
    else if (verb === 'create' || verb === 'new') {
        const req = {templateId: id, count: second ?? 1}
        operation = () =>
            accessory ? EquipmentManager.inst().createAccessory(req) : EquipmentManager.inst().create(req)
    } else if (!accessory && (verb === 'preset' || verb === 'pre'))
        operation = () => EquipmentManager.inst().createPreset({presetId: id, count: second ?? 1})
    else if (second !== undefined && (verb === 'wear' || verb === 'put'))
        operation = () =>
            accessory
                ? EquipmentManager.inst().wearAccessory({unitId: id, accessoryId: second})
                : EquipmentManager.inst().equip({unitId: id, equipId: second})
    else if (second !== undefined && (verb === 'takeoff' || verb === 'off'))
        operation = () =>
            accessory
                ? EquipmentManager.inst().takeOffAccessory({unitId: id, accessoryId: second})
                : EquipmentManager.inst().unequip({unitId: id, slot: second})
    else if (second === undefined && (verb === 'remove' || verb === 'rm'))
        operation = () =>
            accessory
                ? EquipmentManager.inst().removeAccessory({accessoryId: id})
                : EquipmentManager.inst().remove({equipId: id})
    else if (!accessory && second === undefined && (verb === 'enhance' || verb === 'up'))
        operation = () => EquipmentManager.inst().enhance({equipId: id})
    else return reject('参数无效, 输入 help 查看用法')
    const result = SaveManager.inst().mutate(operation)
    return result.success ? result.data : reject(result.message, result.errorCode)
}
