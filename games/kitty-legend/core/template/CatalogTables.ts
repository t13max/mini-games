import {loadTemplate} from './TemplateLoader.ts'
import {SkillTemplate} from './SkillTemplate.ts'
import SkillTemplateRows from '../../mods/vanilla/tables/SkillTemplate.json'
import {StarterUnitTemplate} from './StarterUnitTemplate.ts'
import StarterUnitTemplateRows from '../../mods/vanilla/tables/StarterUnitTemplate.json'
import {UnitTemplate} from './UnitTemplate.ts'
import UnitTemplateRows from '../../mods/vanilla/tables/UnitTemplate.json'

/**
 * 首屏图鉴和开局选择所需的配置.
 */
export const catalogTables = {
    SkillTemplate: loadTemplate(SkillTemplate, SkillTemplateRows),
    StarterUnitTemplate: loadTemplate(StarterUnitTemplate, StarterUnitTemplateRows),
    UnitTemplate: loadTemplate(UnitTemplate, UnitTemplateRows)
}
