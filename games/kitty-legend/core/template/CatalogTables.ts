import {loadTemplate} from './TemplateLoader.ts'
import {SkillTemplate, StarterUnitTemplate, UnitTemplate} from './Templates.ts'
import SkillTemplateRows from '../../mods/vanilla/tables/SkillTemplate.json'
import StarterUnitTemplateRows from '../../mods/vanilla/tables/StarterUnitTemplate.json'
import UnitTemplateRows from '../../mods/vanilla/tables/UnitTemplate.json'

/**
 * 首屏图鉴和开局选择所需的配置.
 */
export const catalogTables = {
    SkillTemplate: loadTemplate(SkillTemplate, SkillTemplateRows),
    StarterUnitTemplate: loadTemplate(StarterUnitTemplate, StarterUnitTemplateRows),
    UnitTemplate: loadTemplate(UnitTemplate, UnitTemplateRows)
}
