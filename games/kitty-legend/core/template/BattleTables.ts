import {loadTemplate} from './TemplateLoader.ts'
import {BuffEffectTemplate} from './BuffEffectTemplate.ts'
import BuffEffectTemplateRows from '../../mods/vanilla/tables/BuffEffectTemplate.json'
import {BuffTemplate} from './BuffTemplate.ts'
import BuffTemplateRows from '../../mods/vanilla/tables/BuffTemplate.json'
import {DungeonTemplate} from './DungeonTemplate.ts'
import DungeonTemplateRows from '../../mods/vanilla/tables/DungeonTemplate.json'
import {EnemyGroupTemplate} from './EnemyGroupTemplate.ts'
import EnemyGroupTemplateRows from '../../mods/vanilla/tables/EnemyGroupTemplate.json'
import {ImpactTemplate} from './ImpactTemplate.ts'
import ImpactTemplateRows from '../../mods/vanilla/tables/ImpactTemplate.json'
import {MonsterTemplate} from './MonsterTemplate.ts'
import MonsterTemplateRows from '../../mods/vanilla/tables/MonsterTemplate.json'
import {ProjectileTemplate} from './ProjectileTemplate.ts'
import ProjectileTemplateRows from '../../mods/vanilla/tables/ProjectileTemplate.json'
import {SurvivalStageTemplate} from './SurvivalStageTemplate.ts'
import SurvivalStageTemplateRows from '../../mods/vanilla/tables/SurvivalStageTemplate.json'
import {SurvivalWaveTemplate} from './SurvivalWaveTemplate.ts'
import SurvivalWaveTemplateRows from '../../mods/vanilla/tables/SurvivalWaveTemplate.json'
import {TowerNodeTemplate} from './TowerNodeTemplate.ts'
import TowerNodeTemplateRows from '../../mods/vanilla/tables/TowerNodeTemplate.json'
import {TowerTemplate} from './TowerTemplate.ts'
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
