import {buildLoadout} from '../combat/scenario/CombatLoadout.ts'
import {calculateInitialAttributes} from '../combat/unit/UnitFactory.ts'
import {AttrKey} from '../combat/unit/attr/AttrKey.ts'
import {TowerManager} from '../tower/TowerManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {DrawManager} from '../draw/DrawManager.ts'
import {ItemUseType} from '../defines/Enums.ts'
import {ShopManager} from '../shop/ShopManager.ts'
import {UnitTemplate} from '../template/Templates.ts'
import {DataManager} from '../data/DataManager.ts'
import {UnitManager} from '../unit/UnitManager.ts'
import {SaveManager} from '../save/SaveManager.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import {FormationManager} from '../formation/FormationManager.ts'
import {TemplateManager} from '../template/TemplateManager.ts'
import type {
    GetPlayerProgressReq,
    GetPlayerOverviewReq,
    GetStarterUnitsReq,
    SelectStarterUnitReq
} from '../contracts/PlayerContracts.ts'
import {OnStarterSelectedEvent, TrySelectStarterEvent} from '../event/Events.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import type {SaveData, UnitData} from '../data/Datas.ts'
import type {Result} from '../defines/Result.ts'
import type {RewardInfo} from '../contracts/RewardContracts.ts'
import {GameEventBus} from '../event/GameEventBus.ts'

/**
 * 玩家初始流程管理器.
 */
export class PlayerManager extends ServiceBase {

    /**
     * 获取开局可选角色.
     */
    getStarterUnits(save: SaveData, _req: GetStarterUnitsReq = {}) {
        return {
            selected: save.PlayerProgress.StarterSelected,
            selectedUnitId: save.PlayerProgress.StarterUnitId,
            unitTemplateIds: [...new Set(TemplateManager.inst().tables.StarterUnitTemplate.map(row => row.UnitId))]
        }
    }

    /**
     * 选择并领取开局角色. 先预览奖励, 创建角色后再正式领取.
     */
    selectStarterUnit({templateId}: SelectStarterUnitReq): Result<number> {
        return SaveManager.inst().mutate(
            () => this.createStarter(DataManager.inst().save, templateId),
            unitId => GameEventBus.inst().on(Object.freeze(new OnStarterSelectedEvent(templateId, unitId)))
        )
    }

    private createStarter(save: SaveData, templateId: number): Result<number> & {reward?: RewardInfo} {
        const progress = save.PlayerProgress
        if (progress.StarterSelected)
            return {success: false, errorCode: ErrorCode.InvalidState, message: '不能重复选择开局角色'}
        const starter = TemplateManager.inst().tables.StarterUnitTemplate.find(row => row.UnitId === templateId)
        if (!starter) return {success: false, errorCode: ErrorCode.InvalidArgument, message: '角色不在开局可选范围内'}
        const preview = RewardManager.inst().preview({rewardId: starter.RewardId})
        if (!preview.success) return preview
        const unitId = UnitManager.inst().createData(templateId)
        const result = RewardManager.inst().receive({rewardId: starter.RewardId})
        if (!result.success) return result
        progress.StarterSelected = true
        progress.StarterUnitId = unitId
        for (const type of new Set(TemplateManager.inst().tables.FormationTemplate.map(row => row.Type))) {
            const formation = FormationManager.inst().set({
                type,
                teamIndex: 1,
                positions: {0: unitId}
            })
            if (!formation.success) return formation
        }
        if (!GameEventBus.inst().try(new TrySelectStarterEvent(templateId))) {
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
    getUnitPower(unit: UnitData) {
        const f = Math.fround
        const template = TemplateManager.inst().get(UnitTemplate, unit.TemplateId)!
        let growth = f(1 + f((unit.Level - 1) * f(0.05)))
        growth = f(growth + f(unit.Quality * f(0.15)))
        growth = f(growth + f(unit.Stage * 0.25))
        growth = f(growth + f(unit.Constellation * f(0.1)))
        const base = template.Attack * 2 + template.Magic * 2 + template.Armor + template.Resist
        return this.roundPower(f(f(base + f(template.Hp / 10)) * growth))
    }

    /**
     * 从同一存档快照汇总角色, 背包, 商店和冒险进度. 查询不修改存档.
     */
    getGameOverview() {
        if (!DataManager.inst().current) return
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const {ItemTemplate: items} = tables

        return {
            ...EquipmentManager.inst().getEquipment(),
            ...this.getOverview(save),
            ...this.getProgress(save),
            seed: save.Seed,
            day: save.Daily.Day,
            stamina: save.Daily.Stamina,
            orders: ShopManager.inst().getOrders(),
            towerLevel: save.Tower.Level,
            tower: TowerManager.inst().get(),
            dungeons: structuredClone(save.DungeonMap),
            formations: Object.keys(save.FormationMap).length,
            units: UnitManager.inst()
                .getAll()
                .map(unit => ({
                    ...unit,
                    power: this.getUnitPower(save.UnitMap[unit.id]!),
                    attributes: this.getUnitAttributes(save, save.UnitMap[unit.id]!)
                })),
            teams: Object.values(save.FormationMap).flatMap(row =>
                row.Teams.map(team => ({
                    type: row.Type,
                    index: team.TeamIndex,
                    positions: {...team.UnitIdMap}
                }))
            ),
            poolId: save.DrawPoolId,
            pools: tables.DrawPoolTemplate.map(pool => {
                return {name: pool.Name, ...DrawManager.inst().getProgress({poolId: pool.Id})}
            }),
            items: InventoryManager.inst()
                .getAll()
                .map(({ItemId: id, Count: count}) => {
                    const item = items.find(row => row.Id === Number(id))!
                    return {id: item.Id, name: item.Name, count, usable: item.UseType === ItemUseType.Stamina}
                }),
            ...ShopManager.inst().get()
        }
    }

    private getUnitAttributes(save: SaveData, unit: UnitData) {
        const tables = TemplateManager.inst().tables
        const {hero, presets} = buildLoadout(save, unit)
        const template = TemplateManager.inst().get(UnitTemplate, hero.TemplateId)!
        const quality = tables.QualityRuleTemplate.find(row => row.Quality === template.Star + hero.Quality)!
        const {attributes} = calculateInitialAttributes(
            template,
            hero.Level,
            quality.AttrRate,
            hero.Constellation,
            hero.EquipPresetIds,
            hero.AccessoryTemplateIds,
            {...tables, EquipPresetTemplate: presets}
        )
        return {
            hp: attributes.get(AttrKey.HpLimit)!,
            attack: attributes.get(AttrKey.Attack)!,
            magic: attributes.get(AttrKey.Magic)!,
            armor: attributes.get(AttrKey.Armor)!,
            resist: attributes.get(AttrKey.MagicResist)!,
            attackSpeed: attributes.get(AttrKey.AttackSpeed)!
        }
    }

    // 与 C# Math.Round 默认的中点舍入到偶数保持一致.
    private roundPower(value: number) {
        const floor = Math.floor(value)
        return value - floor === 0.5 && floor % 2 === 0 ? floor : Math.round(value)
    }
}

/**
 * 供展示层读取的当前玩家和玩法进度.
 */
export type GameOverview = NonNullable<ReturnType<PlayerManager['getGameOverview']>>
