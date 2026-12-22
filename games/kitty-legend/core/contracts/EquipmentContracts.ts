import type {EquipmentAction} from '../defines/GameplayActions.ts'
/**
 * 创建装备请求.
 */
export interface CreateEquipReq {
    /**
     * 装备模板 ID.
     */
    templateId: number

    /**
     * 操作数量.
     */
    count: number
}

/**
 * 按预设创建装备请求.
 */
export interface CreateEquipPresetReq {
    /**
     * 装备预设 ID.
     */
    presetId: number

    /**
     * 操作数量.
     */
    count: number
}

/**
 * 穿戴装备请求.
 */
export interface EquipReq {
    /**
     * 单位实例 ID.
     */
    unitId: number

    /**
     * 装备实例 ID.
     */
    equipId: number
}

/**
 * 卸下装备请求.
 */
export interface UnequipReq {
    /**
     * 单位实例 ID.
     */
    unitId: number

    /**
     * 装备槽位.
     */
    slot: number
}

/**
 * 移除装备请求.
 */
export interface RemoveEquipReq {
    /**
     * 装备实例 ID.
     */
    equipId: number
}

/**
 * 强化装备请求.
 */
export interface EnhanceEquipReq {
    /**
     * 装备实例 ID.
     */
    equipId: number
}

/**
 * 装备响应.
 */
export interface EquipResp {
    /**
     * 装备实例 ID.
     */
    Id: number

    /**
     * 装备模板 ID.
     */
    TemplateId: number

    /**
     * 装备等级.
     */
    Level: number

    /**
     * 主属性键.
     */
    MainAttrKey: number

    /**
     * 装备当前生效属性.
     */
    Attrs: Record<number, number>

    /**
     * 已经强化的次属性键.
     */
    EnhancedSubAttrKeys: number[]
}

/**
 * 装备列表响应.
 */
export interface EquipListResp {
    /**
     * 装备集合.
     */
    Equips: EquipResp[]
}

/**
 * 创建饰品请求.
 */
export interface CreateAccessoryReq {
    /**
     * 饰品模板 ID.
     */
    templateId: number

    /**
     * 操作数量.
     */
    count: number
}

/**
 * 穿戴饰品请求.
 */
export interface WearAccessoryReq {
    /**
     * 单位实例 ID.
     */
    unitId: number

    /**
     * 饰品实例 ID.
     */
    accessoryId: number
}

/**
 * 卸下饰品请求.
 */
export interface TakeOffAccessoryReq {
    /**
     * 单位实例 ID.
     */
    unitId: number

    /**
     * 饰品实例 ID.
     */
    accessoryId: number
}

/**
 * 移除饰品请求.
 */
export interface RemoveAccessoryReq {
    /**
     * 饰品实例 ID.
     */
    accessoryId: number
}

/**
 * 饰品响应.
 */
export interface AccessoryResp {
    /**
     * 饰品实例 ID.
     */
    Id: number

    /**
     * 饰品模板 ID.
     */
    TemplateId: number
}

/**
 * 饰品列表响应.
 */
export interface AccessoryListResp {
    /**
     * 饰品集合.
     */
    Accessories: AccessoryResp[]
}

/**
 * 存档中的装备, 饰品操作. 穿戴时传实例编号, 卸下装备时传槽位.
 */
export type EquipmentReq =
    | ({action: EquipmentAction.Create | EquipmentAction.Preset | EquipmentAction.CreateAccessory} & {
          id: number
          count: number
      })
    | ({
          action:
              | EquipmentAction.Equip
              | EquipmentAction.Unequip
              | EquipmentAction.WearAccessory
              | EquipmentAction.TakeOffAccessory
      } & {id: number; unitId: number})
    | ({action: EquipmentAction.Enhance | EquipmentAction.Remove | EquipmentAction.RemoveAccessory} & {id: number})
