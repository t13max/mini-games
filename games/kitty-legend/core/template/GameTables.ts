import {loadTemplate} from './TemplateLoader.ts'
import {
    ComposeTemplate,
    DrawEntryTemplate,
    DrawPoolTemplate,
    EquipAffixTemplate,
    GiftPackTemplate,
    ItemTemplate,
    ProductTemplate,
    PromotionTemplate,
    RechargeTemplate,
    RewardTemplate,
    ShopRuleTemplate,
    SignInTemplate,
    UnitStageTemplate
} from './Templates.ts'
import ComposeTemplateRows from '../../mods/vanilla/tables/ComposeTemplate.json'
import DrawEntryTemplateRows from '../../mods/vanilla/tables/DrawEntryTemplate.json'
import DrawPoolTemplateRows from '../../mods/vanilla/tables/DrawPoolTemplate.json'
import EquipAffixTemplateRows from '../../mods/vanilla/tables/EquipAffixTemplate.json'
import GiftPackTemplateRows from '../../mods/vanilla/tables/GiftPackTemplate.json'
import ItemTemplateRows from '../../mods/vanilla/tables/ItemTemplate.json'
import ProductTemplateRows from '../../mods/vanilla/tables/ProductTemplate.json'
import PromotionTemplateRows from '../../mods/vanilla/tables/PromotionTemplate.json'
import RechargeTemplateRows from '../../mods/vanilla/tables/RechargeTemplate.json'
import RewardTemplateRows from '../../mods/vanilla/tables/RewardTemplate.json'
import ShopRuleTemplateRows from '../../mods/vanilla/tables/ShopRuleTemplate.json'
import SignInTemplateRows from '../../mods/vanilla/tables/SignInTemplate.json'
import UnitStageTemplateRows from '../../mods/vanilla/tables/UnitStageTemplate.json'
import {catalogTables} from './CatalogTables.ts'
import {sharedTables} from './SharedTables.ts'
import type {Tables} from './TemplateRegistry.ts'

/**
 * 当前玩法直接消费的原版配置. 安装扩展时注入独立配置快照.
 */
export const vanillaTables = {
    ...catalogTables,
    ...sharedTables,
    ItemTemplate: loadTemplate(ItemTemplate, ItemTemplateRows),
    RewardTemplate: loadTemplate(RewardTemplate, RewardTemplateRows),
    ProductTemplate: loadTemplate(ProductTemplate, ProductTemplateRows),
    ShopRuleTemplate: loadTemplate(ShopRuleTemplate, ShopRuleTemplateRows),
    SignInTemplate: loadTemplate(SignInTemplate, SignInTemplateRows),
    GiftPackTemplate: loadTemplate(GiftPackTemplate, GiftPackTemplateRows),
    RechargeTemplate: loadTemplate(RechargeTemplate, RechargeTemplateRows),
    EquipAffixTemplate: loadTemplate(EquipAffixTemplate, EquipAffixTemplateRows),
    UnitStageTemplate: loadTemplate(UnitStageTemplate, UnitStageTemplateRows),
    PromotionTemplate: loadTemplate(PromotionTemplate, PromotionTemplateRows),
    ComposeTemplate: loadTemplate(ComposeTemplate, ComposeTemplateRows),
    DrawPoolTemplate: loadTemplate(DrawPoolTemplate, DrawPoolTemplateRows),
    DrawEntryTemplate: loadTemplate(DrawEntryTemplate, DrawEntryTemplateRows)
} satisfies Partial<Tables>

/**
 * 玩法所需的配置由原版加载的表集合确定.
 */
export type GameTables = typeof vanillaTables
