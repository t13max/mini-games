import type {GetPlayerProgressReq, GetPlayerOverviewReq, GetStarterUnitsReq} from '../../contracts/PlayerContracts.ts'
import {TrySelectStarterEvent} from '../../event/Events.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {ServiceBase} from '../../service/ServiceBase.ts'
import {gameplay} from '../../service/GameplayService.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {SaveData} from '../../data/Datas.ts'
import type {Result} from '../../service/Result.ts'
import {FormationManager} from '../formation/FormationManager.ts'
import {UnitManager} from '../unit/UnitManager.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import type {RewardInfo} from '../../contracts/RewardContracts.ts'
import type {GameEventBus} from '../../event/GameEventBus.ts'

// 与 C# Math.Round 默认的中点舍入到偶数保持一致.
function roundPower(value: number) {
    const floor = Math.floor(value)
    return value - floor === 0.5 && floor % 2 === 0 ? floor : Math.round(value)
}

/**
 * 玩家初始流程管理器.
 */
export class PlayerManager extends ServiceBase {
    constructor(private readonly tables: GameTables, private readonly events: GameEventBus) {
        super()
    }

    /**
     * 释放玩家服务.
     */
    shutdown() {}

    /**
     * 获取开局可选角色.
     */
    getStarterUnits(save: SaveData, _req: GetStarterUnitsReq = {}) {
        return {
            selected: save.PlayerProgress.StarterSelected,
            selectedUnitId: save.PlayerProgress.StarterUnitId,
            unitTemplateIds: [...new Set(this.tables.StarterUnitTemplate.map(row => row.UnitId))]
        }
    }

    /**
     * 选择并领取开局角色. 先预览奖励, 创建角色后再正式领取.
     */
    selectStarterUnit(save: SaveData, templateId: number): Result<number> & {reward?: RewardInfo} {
        const progress = save.PlayerProgress
        if (progress.StarterSelected)
            return {success: false, errorCode: ErrorCode.InvalidState, message: '不能重复选择开局角色'}
        const starter = this.tables.StarterUnitTemplate.find(row => row.UnitId === templateId)
        if (!starter) return {success: false, errorCode: ErrorCode.InvalidArgument, message: '角色不在开局可选范围内'}
        const preview = gameplay(save, this.tables, RewardManager).preview({rewardId: starter.RewardId})
        if (!preview.success) return preview
        const unitId = gameplay(save, this.tables, UnitManager).createData(templateId)
        const result = gameplay(save, this.tables, RewardManager).receive({rewardId: starter.RewardId})
        if (!result.success) return result
        progress.StarterSelected = true
        progress.StarterUnitId = unitId
        for (const type of new Set(this.tables.FormationTemplate.map(row => row.Type))) {
            const formation = gameplay(save, this.tables, FormationManager).set({
                type,
                teamIndex: 1,
                positions: {0: unitId}
            })
            if (!formation.success) return formation
        }
        if (!this.events.fireTry(new TrySelectStarterEvent(templateId))) {
            return {success: false, errorCode: ErrorCode.Cancelled, message: '选择已取消'}
        }
        return {success: true, data: unitId, reward: result.reward}
    }

    /**
     * 获取玩家初始流程状态.
     */
    getProgress(save: SaveData, _req: GetPlayerProgressReq = {}) {
        const {StarterSelected, StarterUnitId} = save.PlayerProgress
        return {selected: StarterSelected, starterUnitId: StarterUnitId}
    }

    /**
     * 获取主城顶部玩家概览. 每名角色独立按单精度计算成长并取整.
     */
    getOverview(save: SaveData, _req: GetPlayerOverviewReq = {}) {
        const units = Object.values(save.UnitMap)
        const power = units.reduce((sum, unit) => sum + this.getUnitPower(unit), 0)
        const avatar = save.UnitMap[save.PlayerProgress.StarterUnitId] ?? units[0]
        return {name: save.Name, avatarUnitTemplateId: avatar?.TemplateId ?? 0, unitCount: units.length, power}
    }

    /**
     * 主城与队伍战力共用单角色成长和取整规则.
     */
    getUnitPower(unit: SaveData['UnitMap'][number]) {
        const f = Math.fround
        const template = this.tables.UnitTemplate.find(row => row.Id === unit.TemplateId)!
        let growth = f(1 + f((unit.Level - 1) * f(0.05)))
        growth = f(growth + f(unit.Quality * f(0.15)))
        growth = f(growth + f(unit.Stage * 0.25))
        growth = f(growth + f(unit.Constellation * f(0.1)))
        const base = template.Attack * 2 + template.Magic * 2 + template.Armor + template.Resist
        return roundPower(f(f(base + f(template.Hp / 10)) * growth))
    }
}
