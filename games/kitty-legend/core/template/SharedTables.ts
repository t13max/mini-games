import {loadTemplate} from './TemplateLoader.ts'
import {AccessoryTemplate} from './AccessoryTemplate.ts'
import AccessoryTemplateRows from '../../mods/vanilla/tables/AccessoryTemplate.json'
import {ConstellationTemplate} from './ConstellationTemplate.ts'
import ConstellationTemplateRows from '../../mods/vanilla/tables/ConstellationTemplate.json'
import {EquipEnhanceTemplate} from './EquipEnhanceTemplate.ts'
import EquipEnhanceTemplateRows from '../../mods/vanilla/tables/EquipEnhanceTemplate.json'
import {EquipPresetTemplate} from './EquipPresetTemplate.ts'
import EquipPresetTemplateRows from '../../mods/vanilla/tables/EquipPresetTemplate.json'
import {EquipTemplate} from './EquipTemplate.ts'
import EquipTemplateRows from '../../mods/vanilla/tables/EquipTemplate.json'
import {FormationTemplate} from './FormationTemplate.ts'
import FormationTemplateRows from '../../mods/vanilla/tables/FormationTemplate.json'
import {QualityRuleTemplate} from './QualityRuleTemplate.ts'
import QualityRuleTemplateRows from '../../mods/vanilla/tables/QualityRuleTemplate.json'
import {SuitTemplate} from './SuitTemplate.ts'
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
