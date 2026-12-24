import {DungeonManager, type DungeonTables} from '../dungeon/DungeonManager.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import type {
    GetTowerReq,
    GenerateTowerReq,
    GetTowerNodeChallengeReq,
    RunTowerNodeReq,
    RunTowerNodeResp,
    TowerResp
} from '../contracts/TowerContracts.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {fail} from '../defines/Result.ts'
import {TowerNodeType} from '../defines/Enums.ts'
import type {CombatTables} from '../combat/scenario/CombatScenario.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import type {BattleSeriesResp, SettlementInfo, DungeonChallengeResp} from '../contracts/DungeonContracts.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import {SaveManager} from '../save/SaveManager.ts'
import {TemplateManager} from '../template/TemplateManager.ts'
import {CombatSeriesManager} from '../combat/CombatSeriesManager.ts'

/**
 * 爬塔管理器.
 */
export class TowerManager extends ServiceBase {

    /**
     * 获取当前塔进度.
     */
    get(_req: GetTowerReq = {}) {
        return structuredClone(this.getData())
    }

    /**
     * 当前主线路线与首通记录.
     */
    getData() {
        return DataManager.inst().save.Tower
    }

    /**
     * 生成当前层节点, 已生成时保持原结果.
     */
    generateLevel(_req: GenerateTowerReq = {}, tables: DungeonTables = TemplateManager.inst().tables) {
        return SaveManager.inst().mutate<TowerResp>(() => {
            const error = this.generateLevelData(tables)
            if (error) return error
            return {success: true, data: this.get()}
        })
    }

    /**
     * 生成当前层节点, 已生成时保持原结果. 按权重无放回抽取.
     */
    generateLevelData(tables: DungeonTables) {
        const save = DataManager.inst().save
        const tower = save.Tower
        if (tower.NodeIds.length) return
        const row = tables.TowerTemplate.find(value => value.Level === tower.Level)
        if (!row || !row.NodeIds.length || row.NodeIds.length !== row.Weights.length)
            return fail(ErrorCode.TemplateNotFound, '塔层配置不完整')
        const choices = row.NodeIds.map((id, i) => ({id, weight: Math.max(0, row.Weights[i]!)}))
        const random = RandomUtils.forSave(save)
        while (tower.NodeIds.length < row.NodeCount && choices.length) {
            const total = choices.reduce((sum, item) => sum + item.weight, 0)
            if (!total) break
            let value = random.next(total)
            const index = choices.findIndex(item => (value -= item.weight) < 0)
            tower.NodeIds.push(choices.splice(index, 1)[0]!.id)
        }
        if (!tower.NodeIds.length) return fail(ErrorCode.InvalidState, '塔层没有可选择的节点')
    }

    private getCurrentNode(nodeId: number, tables: DungeonTables) {
        const error = this.generateLevelData(tables)
        if (error) return error
        if (!this.getData().NodeIds.includes(nodeId))
            return fail(ErrorCode.InvalidArgument, '选择的塔节点不在当前路线中')
        const node = tables.TowerNodeTemplate.find(row => row.Id === nodeId)
        if (!node) return fail(ErrorCode.TemplateNotFound, '塔节点配置不存在')
        return {success: true as const, data: node}
    }

    /**
     * 查询当前塔战斗节点在本存档内固定的敌阵.
     */
    getChallenge({nodeId}: GetTowerNodeChallengeReq, tables: DungeonTables = TemplateManager.inst().tables) {
        const query = () => this.previewNode(nodeId, tables)
        const dungeonId = tables.TowerNodeTemplate.find(row => row.Id === nodeId)?.DungeonId
        const save = DataManager.inst().current
        if (save?.Tower.NodeIds.length && dungeonId && save.DungeonBattleMap[dungeonId]) return query()
        return SaveManager.inst().mutate<DungeonChallengeResp>(query)
    }

    private previewNode(nodeId: number, tables: DungeonTables) {
        const result = this.getCurrentNode(nodeId, tables)
        if (!result.success) return result
        if (result.data.Type !== TowerNodeType.Battle) return fail(ErrorCode.InvalidArgument, '奖励节点没有敌方阵容')
        return DungeonManager.inst().preview(result.data.DungeonId, tables)
    }

    /**
     * 运行并结算当前塔节点. 塔战失败保留当前路线.
     */
    runCurrent(
        req: RunTowerNodeReq,
        tables: DungeonTables = TemplateManager.inst().tables,
        combat: CombatTables = TemplateManager.inst().tables
    ) {
        return SaveManager.inst().mutate<RunTowerNodeResp, SettlementInfo>(() => this.runNode(req, tables, combat))
    }

    private runNode({nodeId: id, seed = 0}: RunTowerNodeReq, tables: DungeonTables, combat: CombatTables) {
        const current = this.getCurrentNode(id, tables)
        if (!current.success) return current
        const node = current.data
        let series: BattleSeriesResp = {battles: [], won: true, duration: 0}
        if (node.Type === TowerNodeType.Battle) {
            const dungeon = tables.DungeonTemplate.find(row => row.Id === node.DungeonId)
            if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
            const result = DungeonManager.inst().planBattles(dungeon, seed, false, tables, combat)
            if (!result.success) return result
            series = result.data.run()
        }
        return this.settle(node, series)
    }

    /**
     * 只为战斗节点准备实时挑战, 普通节点仍即时领取.
     */
    begin({nodeId, seed = 0}: RunTowerNodeReq, tables = TemplateManager.inst().tables) {
        const node = tables.TowerNodeTemplate.find(row => row.Id === nodeId)
        const dungeon = tables.DungeonTemplate.find(row => row.Id === node?.DungeonId)
        if (node?.Type !== TowerNodeType.Battle || !dungeon)
            return fail(ErrorCode.InvalidArgument, '不是有效的战斗节点')
        return CombatSeriesManager.inst().begin<RunTowerNodeResp>(
            () => {
                // 空路线可能触发随机抽取, 也必须在挑战副本中执行.
                const current = this.getCurrentNode(nodeId, tables)
                if (!current.success) return current
                return DungeonManager.inst().planBattles(dungeon, seed, false, tables, tables)
            },
            series => this.settle(node, series)
        )
    }

    private settle(node: DungeonTables['TowerNodeTemplate'][number], series: BattleSeriesResp) {
        const tower = this.getData()
        const first = series.won && !tower.FirstClearedNodeIds.includes(node.Id)
        const ids = series.won ? [node.RewardId, first ? node.FirstClearRewardId : 0] : []
        const error = RewardManager.inst().validateRewardData(ids)
        if (error) return error
        const reward = RewardManager.inst().receiveBatch(ids)
        if (!reward.success) return reward
        if (series.won) {
            if (first) tower.FirstClearedNodeIds.push(node.Id)
            tower.SelectedNodeIds.push(node.Id)
            tower.NodeIds = []
            tower.Level++
        }
        const Series = CombatSeriesManager.inst().toResp(series)
        const data: RunTowerNodeResp = {
            Combat: Series.Combats.at(-1) ?? null,
            NodeType: node.Type,
            Series,
            Reward: reward.data,
            Tower: this.get()
        }
        return {success: true as const, data, battles: series.battles, rewards: reward.rewards, isFirstClear: first}
    }
}
