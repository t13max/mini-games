import type {GetSceneCombatResultReq, TakeSceneCombatResultReq, ReturnToCityReq} from './contracts/GameFlowContracts.ts'
import {AdventureAction} from './defines/GameplayActions.ts'
import type {AdventureResp} from './contracts/DungeonContracts.ts'
import type {GameSession} from './GameSession.ts'
import type {DungeonTables} from './gameplay/dungeon/DungeonChallenge.ts'
import type {CombatTables} from './combat/CombatScenario.ts'
import {CombatManager} from './combat/CombatManager.ts'
import type {Result} from './service/Result.ts'
import type {StartDungeonSceneReq, StartTowerSceneReq, SceneCombatResultResp} from './contracts/GameFlowContracts.ts'

function emptyResult(): SceneCombatResultResp {
    return {Available: false, Victory: false, Title: '', Reward: {Items: [], Units: [], Equips: [], Accessories: []}}
}

/**
 * 主城和战斗之间的场景流程. Vue 面板持有会话, 结算只领取一次, 战报允许重复回放.
 */
export class GameFlowManager {

    private lastResult = emptyResult()

    private readonly combat = new CombatManager()

    private series: AdventureResp | undefined

    constructor(private readonly tables: DungeonTables, private readonly combatTables?: CombatTables) {}

    /**
     * 使用指定种子挑战副本.
     */
    startDungeon(session: GameSession, {DungeonId, Seed}: StartDungeonSceneReq) {
        return this.start(session, AdventureAction.Run, DungeonId, Seed)
    }

    /**
     * 使用指定种子挑战塔节点.
     */
    startTower(session: GameSession, {NodeId, Seed}: StartTowerSceneReq) {
        return this.start(session, AdventureAction.Tower, NodeId, Seed)
    }

    private start(
        session: GameSession,
        action: AdventureAction.Run | AdventureAction.Tower,
        id: number,
        seed: number
    ): Result<AdventureResp> {
        this.clear()
        const result = session.adventures.adventure({action, id, seed}, this.tables, this.combatTables)
        if (!result.success) return result
        const {response, ...series} = result.data
        if (!('Reward' in response)) throw new Error('战斗结算缺少奖励信息')
        const {Reward} = response
        this.series = series
        this.lastResult = {
            Available: true,
            Victory: result.data.won,
            Title:
                action === AdventureAction.Run ? '副本结算' : result.data.battles.length ? '塔战斗结算' : '塔节点奖励',
            Reward
        }
        return result
    }

    /**
     * 查看待展示的结算快照.
     */
    getResult(_req: GetSceneCombatResultReq = {}) {
        return structuredClone(this.lastResult)
    }

    /**
     * 消费一次结算通知, 不重复发放奖励.
     */
    takeResult(_req: TakeSceneCombatResultReq = {}) {
        const result = this.lastResult
        this.lastResult = emptyResult()
        return result
    }

    /**
     * 按场次提取已结算的战报和弹道轨迹.
     */
    enterCombat(index: number) {
        const battle = this.series?.battles[index]
        if (!battle) throw Error('本场战报不可用')
        this.combat.prepareReplay({Report: battle.result.Report, ReturnScene: 'MainCity'})
        const Report = this.combat.tryTakeReplay()!
        return {...battle, result: {...battle.result, Report}}
    }

    /**
     * 结束回放并返回来源场景.
     */
    returnToCity(_req: ReturnToCityReq = {}) {
        const scene = this.combat.returnScene || 'MainCity'
        this.combat.shutdown()
        return scene
    }

    /**
     * 离开关卡时清除结算和回放引用.
     */
    clear() {
        this.returnToCity()
        this.lastResult = emptyResult()
        this.series = undefined
    }
}
