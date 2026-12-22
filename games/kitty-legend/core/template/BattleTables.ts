import {loadTemplate} from './TemplateLoader.ts'
import {
    BuffEffectTemplate,
    BuffTemplate,
    DungeonTemplate,
    EnemyGroupTemplate,
    ImpactTemplate,
    MonsterTemplate,
    ProjectileTemplate,
    SurvivalStageTemplate,
    SurvivalWaveTemplate,
    TowerNodeTemplate,
    TowerTemplate
} from './Templates.ts'
import BuffEffectTemplateRows from '../../mods/vanilla/tables/BuffEffectTemplate.json'
import BuffTemplateRows from '../../mods/vanilla/tables/BuffTemplate.json'
import DungeonTemplateRows from '../../mods/vanilla/tables/DungeonTemplate.json'
import EnemyGroupTemplateRows from '../../mods/vanilla/tables/EnemyGroupTemplate.json'
import ImpactTemplateRows from '../../mods/vanilla/tables/ImpactTemplate.json'
import MonsterTemplateRows from '../../mods/vanilla/tables/MonsterTemplate.json'
import ProjectileTemplateRows from '../../mods/vanilla/tables/ProjectileTemplate.json'
import SurvivalStageTemplateRows from '../../mods/vanilla/tables/SurvivalStageTemplate.json'
import SurvivalWaveTemplateRows from '../../mods/vanilla/tables/SurvivalWaveTemplate.json'
import TowerNodeTemplateRows from '../../mods/vanilla/tables/TowerNodeTemplate.json'
import TowerTemplateRows from '../../mods/vanilla/tables/TowerTemplate.json'
import {catalogTables} from './CatalogTables.ts'
import {sharedTables} from './SharedTables.ts'
import type {Tables} from './TemplateRegistry.ts'

/**
 * 副本面板按需加载怪物和敌方编组, 打开存档时不加载这些表.
 */
export const dungeonTables = {
    DungeonTemplate: loadTemplate(DungeonTemplate, DungeonTemplateRows),
    EnemyGroupTemplate: loadTemplate(EnemyGroupTemplate, EnemyGroupTemplateRows),
    MonsterTemplate: loadTemplate(MonsterTemplate, MonsterTemplateRows),
    TowerTemplate: loadTemplate(TowerTemplate, TowerTemplateRows),
    TowerNodeTemplate: loadTemplate(TowerNodeTemplate, TowerNodeTemplateRows)
} satisfies Partial<Tables>

/**
 * 原版战斗表. 存档战斗可叠加当前局的装备预设.
 */
export const combatTables = {
    UnitTemplate: catalogTables.UnitTemplate,
    SkillTemplate: catalogTables.SkillTemplate,
    ...sharedTables,
    SurvivalStageTemplate: loadTemplate(SurvivalStageTemplate, SurvivalStageTemplateRows),
    SurvivalWaveTemplate: loadTemplate(SurvivalWaveTemplate, SurvivalWaveTemplateRows),
    MonsterTemplate: dungeonTables.MonsterTemplate,
    ProjectileTemplate: loadTemplate(ProjectileTemplate, ProjectileTemplateRows),
    ImpactTemplate: loadTemplate(ImpactTemplate, ImpactTemplateRows),
    BuffTemplate: loadTemplate(BuffTemplate, BuffTemplateRows),
    BuffEffectTemplate: loadTemplate(BuffEffectTemplate, BuffEffectTemplateRows)
} satisfies Partial<Tables>
