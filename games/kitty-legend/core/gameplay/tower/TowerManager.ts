import type {GetTowerReq, GenerateTowerReq} from '../../contracts/TowerContracts.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {fail} from '../../service/Result.ts'
import {GameplayService} from '../../service/GameplayService.ts'
import {TowerNodeType} from '../../defines/GameplayEnums.ts'
import type {CombatTables} from '../../combat/CombatScenario.ts'
import type {DungeonTables} from '../dungeon/DungeonChallenge.ts'
import {RandomUtils} from '../../random/RandomUtils.ts'
import type {AdventureResp} from '../../contracts/DungeonContracts.ts'
import type {GetTowerNodeChallengeReq, RunTowerNodeReq} from '../../contracts/TowerContracts.ts'
import {validateRewardData, complete} from '../dungeon/AdventureSettlementService.ts'
import {DungeonManager} from '../dungeon/DungeonManager.ts'

/**
 * 爬塔管理器.
 */
export class TowerManager extends GameplayService {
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
        return this.save.Tower
    }

    /**
     * 生成当前层节点, 已生成时保持原结果.
     */
    generateLevel(tables: DungeonTables, _req: GenerateTowerReq = {}) {
        const error = this.generateLevelData(tables)
        if (error) return error
        const tower = this.getData()
        return complete(this.save, this.tables, [], 0, '第 ' + tower.Level + ' 层路线 ' + tower.NodeIds.join('、'))
    }

    /**
     * 生成当前层节点, 已生成时保持原结果. 按权重无放回抽取.
     */
    generateLevelData(tables: DungeonTables) {
        const save = this.save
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
    getChallenge({nodeId}: GetTowerNodeChallengeReq, tables: DungeonTables) {
        const result = this.getCurrentNode(nodeId, tables)
        if (!result.success) return result
        if (result.data.Type !== TowerNodeType.Battle) return fail(ErrorCode.InvalidArgument, '奖励节点没有敌方阵容')
        return this.getService(DungeonManager).getChallenge({dungeonId: result.data.DungeonId}, tables)
    }

    /**
     * 运行并结算当前塔节点. 塔战失败保留当前路线.
     */
    runCurrent({nodeId: id, seed = 0}: RunTowerNodeReq, tables: DungeonTables, combat?: CombatTables) {
        const current = this.getCurrentNode(id, tables)
        if (!current.success) return current
        const node = current.data
        const tower = this.getData()
        const save = this.save,
            game = this.tables
        let series: Omit<AdventureResp, 'message'> = {battles: [], won: true, duration: 0}
        if (node.Type === TowerNodeType.Battle) {
            const dungeon = tables.DungeonTemplate.find(row => row.Id === node.DungeonId)
            if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
            const result = this.getService(DungeonManager).runBattleData(dungeon, seed, false, tables, combat)
            if (!result.success) return result
            series = result.data
            if (!series.won) return complete(save, game, [], 0, '第 ' + series.battles.length + ' 场未通过', series)
        }
        const first = !tower.FirstClearedNodeIds.includes(node.Id)
        const ids = [node.RewardId, first ? node.FirstClearRewardId : 0]
        const error = validateRewardData(save, game, ids)
        if (error) return error
        if (first) tower.FirstClearedNodeIds.push(node.Id)
        tower.SelectedNodeIds.push(node.Id)
        tower.NodeIds = []
        const level = tower.Level
        tower.Level++
        return complete(save, game, ids, 1, '主线第 ' + level + ' 层已通关', series)
    }
}
