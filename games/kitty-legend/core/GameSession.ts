import {getGameOverview} from './gameplay/player/GameOverviewQuery.ts'
import {OnStarterSelectedEvent} from './event/Events.ts'
import type {SelectStarterUnitReq} from './contracts/PlayerContracts.ts'
import {PlayerManager} from './gameplay/player/PlayerManager.ts'
import {GmManager} from './gameplay/gm/GmManager.ts'
import type {Result} from './service/Result.ts'
import {GameEventBus} from './event/GameEventBus.ts'
import {vanillaTables, type GameTables} from './template/GameTables.ts'
import {SaveManager, type SaveHost} from './gameplay/save/SaveManager.ts'
import {RosterService} from './gameplay/unit/RosterService.ts'
import {InventoryService} from './gameplay/inventory/InventoryService.ts'
import {ShopService} from './gameplay/shop/ShopService.ts'
import {AdventureService} from './gameplay/dungeon/AdventureService.ts'

/**
 * 一次游戏会话的依赖装配入口. Web 和 CLI 共用存档事务及领域服务.
 */
export class GameSession {
    /**
     * 当前会话的存档管理器.
     */
    readonly saves: SaveManager

    /**
     * 选择角色及发放奖励的会话事件.
     */
    readonly events: GameEventBus

    /**
     * 开局选择和玩家进度.
     */
    readonly player: PlayerManager

    /**
     * 当前存档上下文的 GM 服务. 所有写入通过存档事务提交.
     */
    readonly gm: GmManager

    /**
     * 角色养成, 编队及试战阵容.
     */
    readonly roster: RosterService

    /**
     * 道具和装备操作.
     */
    readonly inventory: InventoryService

    /**
     * 商店交易, 每日签到和奖励.
     */
    readonly shop: ShopService

    /**
     * 副本和爬塔进度及战斗结算.
     */
    readonly adventures: AdventureService

    constructor(
        host: SaveHost,
        name = 'Cli',
        private readonly tables: GameTables = vanillaTables
    ) {
        this.saves = new SaveManager(host, name, tables)
        this.events = this.saves.events
        this.player = new PlayerManager(tables, this.events)
        this.gm = new GmManager(apply => this.saves.mutate(apply), tables)
        this.roster = new RosterService(this.saves, tables)
        this.inventory = new InventoryService(this.saves, tables)
        this.shop = new ShopService(this.saves, tables)
        this.adventures = new AdventureService(this.saves, tables)
    }

    /**
     * 查询存档和角色摘要, 不暴露可修改的持久化数据.
     */
    getOverview() {
        return this.saves.query(save => getGameOverview(save, this.tables, this.player))
    }

    /**
     * 先预览开局奖励, 创建角色后再正式领取.
     */
    selectStarterUnit({templateId}: SelectStarterUnitReq): Result<number> {
        return this.saves.mutate(
            next => this.player.selectStarterUnit(next, templateId),
            unitId => this.events.on(Object.freeze(new OnStarterSelectedEvent(templateId, unitId)))
        )
    }
}

/**
 * 供展示层读取的当前玩家和玩法进度.
 */
export type GameOverview = NonNullable<ReturnType<GameSession['getOverview']>>
