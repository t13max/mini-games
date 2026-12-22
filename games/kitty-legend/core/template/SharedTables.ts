import {loadTemplate} from './TemplateLoader.ts'
import {
    AccessoryTemplate,
    ConstellationTemplate,
    EquipEnhanceTemplate,
    EquipPresetTemplate,
    EquipTemplate,
    FormationTemplate,
    QualityRuleTemplate,
    SuitTemplate
} from './Templates.ts'
import AccessoryTemplateRows from '../../mods/vanilla/tables/AccessoryTemplate.json'
import ConstellationTemplateRows from '../../mods/vanilla/tables/ConstellationTemplate.json'
import EquipEnhanceTemplateRows from '../../mods/vanilla/tables/EquipEnhanceTemplate.json'
import EquipPresetTemplateRows from '../../mods/vanilla/tables/EquipPresetTemplate.json'
import EquipTemplateRows from '../../mods/vanilla/tables/EquipTemplate.json'
import FormationTemplateRows from '../../mods/vanilla/tables/FormationTemplate.json'
import QualityRuleTemplateRows from '../../mods/vanilla/tables/QualityRuleTemplate.json'
import SuitTemplateRows from '../../mods/vanilla/tables/SuitTemplate.json'

/**
 * 玩法和战斗共用同一批已校验的原版模板.
 */
export const sharedTables = {
    AccessoryTemplate: loadTemplate(AccessoryTemplate, AccessoryTemplateRows),
    ConstellationTemplate: loadTemplate(ConstellationTemplate, ConstellationTemplateRows),
    EquipEnhanceTemplate: loadTemplate(EquipEnhanceTemplate, EquipEnhanceTemplateRows),
    EquipPresetTemplate: loadTemplate(EquipPresetTemplate, EquipPresetTemplateRows),
    EquipTemplate: loadTemplate(EquipTemplate, EquipTemplateRows),
    FormationTemplate: loadTemplate(FormationTemplate, FormationTemplateRows),
    QualityRuleTemplate: loadTemplate(QualityRuleTemplate, QualityRuleTemplateRows),
    SuitTemplate: loadTemplate(SuitTemplate, SuitTemplateRows)
}
