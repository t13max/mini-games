import {CombatFactionIds, CombatModeType, CombatRelationType, type ICombatRule} from './CombatRuleTypes.ts'
import {
    ArenaWorldRule,
    BattleRoyaleWorldRule,
    EliminationObjectiveRule,
    FactionRule,
    FixedSpawnRule,
    LaneWorldRule,
    LastFactionStandingObjectiveRule,
    SurvivalObjectiveRule,
    TowerDefenseObjectiveRule,
    WaveSpawnRule
} from './CombatRules.ts'

/**
 * 创建各玩法默认规则组合.
 */
export class CombatModeFactory {
    /**
     * 创建指定玩法的规则集合.
     */
    static createRules(modeType: CombatModeType, survivalStageId = 0): ICombatRule[] {
        const factionRule = new FactionRule()
        factionRule.setRelation(CombatFactionIds.Player, CombatFactionIds.Enemy, CombatRelationType.Enemy)
        switch (modeType) {
            case CombatModeType.Afk:
                return [
                    factionRule,
                    new FixedSpawnRule(),
                    new ArenaWorldRule(),
                    new EliminationObjectiveRule(CombatFactionIds.Player)
                ]
            case CombatModeType.TowerDefense:
                return [factionRule, new WaveSpawnRule(), new LaneWorldRule(), new TowerDefenseObjectiveRule()]
            case CombatModeType.BattleRoyale:
                return [
                    factionRule,
                    new FixedSpawnRule(),
                    new BattleRoyaleWorldRule(),
                    new LastFactionStandingObjectiveRule()
                ]
            case CombatModeType.Survival:
                return [
                    factionRule,
                    new WaveSpawnRule(survivalStageId),
                    new ArenaWorldRule(),
                    new SurvivalObjectiveRule()
                ]
            default:
                throw Error('不支持的战斗玩法')
        }
    }
}
