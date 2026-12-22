import SurvivalStageTemplate from '../../mods/vanilla/tables/SurvivalStageTemplate.json'
import SurvivalWaveTemplate from '../../mods/vanilla/tables/SurvivalWaveTemplate.json'
import AccessoryTemplate from '../../mods/vanilla/tables/AccessoryTemplate.json'
import ConstellationTemplate from '../../mods/vanilla/tables/ConstellationTemplate.json'
import EquipTemplate from '../../mods/vanilla/tables/EquipTemplate.json'
import EquipPresetTemplate from '../../mods/vanilla/tables/EquipPresetTemplate.json'
import EquipEnhanceTemplate from '../../mods/vanilla/tables/EquipEnhanceTemplate.json'
import SuitTemplate from '../../mods/vanilla/tables/SuitTemplate.json'
import UnitTemplate from '../../mods/vanilla/tables/UnitTemplate.json'
import ProjectileTemplate from '../../mods/vanilla/tables/ProjectileTemplate.json'
import SkillTemplate from '../../mods/vanilla/tables/SkillTemplate.json'
import ImpactTemplate from '../../mods/vanilla/tables/ImpactTemplate.json'
import BuffTemplate from '../../mods/vanilla/tables/BuffTemplate.json'
import BuffEffectTemplate from '../../mods/vanilla/tables/BuffEffectTemplate.json'
import QualityRuleTemplate from '../../mods/vanilla/tables/QualityRuleTemplate.json'
import FormationTemplate from '../../mods/vanilla/tables/FormationTemplate.json'
import TowerTemplate from '../../mods/vanilla/tables/TowerTemplate.json'
import TowerNodeTemplate from '../../mods/vanilla/tables/TowerNodeTemplate.json'
import DungeonTemplate from '../../mods/vanilla/tables/DungeonTemplate.json'
import EnemyGroupTemplate from '../../mods/vanilla/tables/EnemyGroupTemplate.json'
import MonsterTemplate from '../../mods/vanilla/tables/MonsterTemplate.json'
import type {DungeonTables} from '../gameplay/dungeon/DungeonChallenge.ts'
import type {Tables} from './TableSchema.ts'

/**
 * 副本面板按需加载怪物和敌方编组, 打开存档时不加载这些表.
 */
export const dungeonTables: DungeonTables = {
    DungeonTemplate,
    EnemyGroupTemplate,
    MonsterTemplate,
    TowerTemplate,
    TowerNodeTemplate
}

/**
 * 原版战斗表. 存档战斗可叠加当前局的装备预设.
 */
export const combatTables = {
    SurvivalStageTemplate,
    SurvivalWaveTemplate,
    MonsterTemplate,
    AccessoryTemplate,
    ConstellationTemplate,
    EquipTemplate,
    EquipPresetTemplate,
    EquipEnhanceTemplate,
    SuitTemplate,
    ProjectileTemplate,
    UnitTemplate,
    SkillTemplate,
    ImpactTemplate,
    BuffTemplate,
    BuffEffectTemplate,
    QualityRuleTemplate,
    FormationTemplate
} satisfies Partial<Tables>
