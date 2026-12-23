import type {DrawResp} from './DrawContracts.ts'
import type {ConvertDuplicateUnitResp} from './PromotionContracts.ts'
import type {Result} from '../defines/Result.ts'

/**
 * 网页和命令行提交的玩法操作. 时间由存档宿主提供.
 */
export type GameOperation = (
    now: number
) => Result<string> & {draw?: DrawResp; response?: unknown; conversion?: ConvertDuplicateUnitResp}

import type {UnitResp} from './UnitContracts.ts'
import type {EquipResp, AccessoryResp} from './EquipmentContracts.ts'
import type {InventoryResp} from './InventoryContracts.ts'
import type {FormationResp} from './FormationContracts.ts'
import type {DailyResp} from './DailyContracts.ts'
import type {PlayerProgressResp} from './PlayerContracts.ts'
import type {GiftPackProgressResp, RechargeProgressResp} from './PurchaseContracts.ts'
import type {ShopResp} from './ShopContracts.ts'
import type {DrawProgressResp} from './DrawContracts.ts'
import type {DungeonProgressResp} from './DungeonContracts.ts'
import type {TowerResp} from './TowerContracts.ts'

/**
 * 创建存档请求.
 */
export interface CreateSaveReq {
    /**
     * 存档名称.
     */
    name: string

    /**
     * 随机种子.
     */
    seed: number
}

/**
 * 加载存档请求.
 */
export interface LoadSaveReq {
    /**
     * 存档名称.
     */
    name: string
}

/**
 * 删除存档请求.
 */
export interface DeleteSaveReq {
    /**
     * 存档名称.
     */
    name: string
}

/**
 * 写入当前存档请求.
 */
export interface WriteSaveReq {}

/**
 * 存档摘要响应.
 */
export interface SaveInfo {
    /**
     * 存档名称.
     */
    Name: string

    /**
     * 更新时间戳.
     */
    UpdateAt: number

    /**
     * 创建时间戳.
     */
    CreateAt: number
}

/**
 * 存档列表响应.
 */
export interface SaveListResp {
    /**
     * 存档摘要集合.
     */
    Saves: SaveInfo[]
}

/**
 * 当前存档响应.
 */
export interface SaveResp {
    /**
     * 存档名称.
     */
    Name: string

    /**
     * 随机种子.
     */
    Seed: number

    /**
     * 是否无限资源.
     */
    Unlimited: boolean

    /**
     * 单位集合.
     */
    Units: UnitResp[]

    /**
     * 装备集合.
     */
    Equips: EquipResp[]

    /**
     * 饰品集合.
     */
    Accessories: AccessoryResp[]

    /**
     * 背包.
     */
    Inventory: InventoryResp

    /**
     * 商店.
     */
    Shop: ShopResp

    /**
     * 阵容集合.
     */
    Formations: FormationResp[]

    /**
     * 副本进度集合.
     */
    Dungeons: DungeonProgressResp[]

    /**
     * 各卡池抽卡进度.
     */
    DrawPools: DrawProgressResp[]

    /**
     * 塔进度.
     */
    Tower: TowerResp

    /**
     * 每日状态.
     */
    Daily: DailyResp

    /**
     * 玩家流程状态.
     */
    PlayerProgress: PlayerProgressResp

    /**
     * 礼包购买状态.
     */
    GiftPacks: GiftPackProgressResp

    /**
     * 充值购买状态.
     */
    Recharges: RechargeProgressResp
}

/**
 * 导入单个存档.
 */
export interface ImportSaveReq {
    /**
     * 单档 JSON 文本.
     */
    json: string
}
