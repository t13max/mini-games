import GiftPackTemplate from '../../mods/vanilla/tables/GiftPackTemplate.json'
import RechargeTemplate from '../../mods/vanilla/tables/RechargeTemplate.json'
import ShopRuleTemplate from '../../mods/vanilla/tables/ShopRuleTemplate.json'
import SignInTemplate from '../../mods/vanilla/tables/SignInTemplate.json'
import QualityRuleTemplate from '../../mods/vanilla/tables/QualityRuleTemplate.json'
import UnitStageTemplate from '../../mods/vanilla/tables/UnitStageTemplate.json'
import ConstellationTemplate from '../../mods/vanilla/tables/ConstellationTemplate.json'
import PromotionTemplate from '../../mods/vanilla/tables/PromotionTemplate.json'
import ComposeTemplate from '../../mods/vanilla/tables/ComposeTemplate.json'
import DrawPoolTemplate from '../../mods/vanilla/tables/DrawPoolTemplate.json'
import DrawEntryTemplate from '../../mods/vanilla/tables/DrawEntryTemplate.json'
import EquipTemplate from '../../mods/vanilla/tables/EquipTemplate.json'
import EquipPresetTemplate from '../../mods/vanilla/tables/EquipPresetTemplate.json'
import EquipAffixTemplate from '../../mods/vanilla/tables/EquipAffixTemplate.json'
import EquipEnhanceTemplate from '../../mods/vanilla/tables/EquipEnhanceTemplate.json'
import AccessoryTemplate from '../../mods/vanilla/tables/AccessoryTemplate.json'
import SuitTemplate from '../../mods/vanilla/tables/SuitTemplate.json'
import UnitTemplate from '../../mods/vanilla/tables/UnitTemplate.json'
import SkillTemplate from '../../mods/vanilla/tables/SkillTemplate.json'
import ItemTemplate from '../../mods/vanilla/tables/ItemTemplate.json'
import StarterUnitTemplate from '../../mods/vanilla/tables/StarterUnitTemplate.json'
import FormationTemplate from '../../mods/vanilla/tables/FormationTemplate.json'
import RewardTemplate from '../../mods/vanilla/tables/RewardTemplate.json'
import ProductTemplate from '../../mods/vanilla/tables/ProductTemplate.json'
import type {Tables} from './TableSchema.ts'

/**
 * 当前玩法直接消费的原版配置. 安装扩展时注入独立配置快照.
 */
export const vanillaTables = {
    UnitTemplate,
    SkillTemplate,
    ItemTemplate,
    StarterUnitTemplate,
    FormationTemplate,
    RewardTemplate,
    ProductTemplate,
    ShopRuleTemplate,
    SignInTemplate,
    GiftPackTemplate,
    RechargeTemplate,
    EquipTemplate,
    EquipPresetTemplate,
    EquipAffixTemplate,
    EquipEnhanceTemplate,
    AccessoryTemplate,
    SuitTemplate,
    QualityRuleTemplate,
    UnitStageTemplate,
    ConstellationTemplate,
    PromotionTemplate,
    ComposeTemplate,
    DrawPoolTemplate,
    DrawEntryTemplate
}

/**
 * 使用表结构声明数组类型, 避免空数组被推断成 never[].
 */
export type GameTables = Pick<Tables, keyof typeof vanillaTables>
