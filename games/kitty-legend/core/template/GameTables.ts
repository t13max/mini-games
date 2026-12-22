import {loadTemplate} from './TemplateLoader.ts'
import {ComposeTemplate} from './ComposeTemplate.ts'
import ComposeTemplateRows from '../../mods/vanilla/tables/ComposeTemplate.json'
import {DrawEntryTemplate} from './DrawEntryTemplate.ts'
import DrawEntryTemplateRows from '../../mods/vanilla/tables/DrawEntryTemplate.json'
import {DrawPoolTemplate} from './DrawPoolTemplate.ts'
import DrawPoolTemplateRows from '../../mods/vanilla/tables/DrawPoolTemplate.json'
import {EquipAffixTemplate} from './EquipAffixTemplate.ts'
import EquipAffixTemplateRows from '../../mods/vanilla/tables/EquipAffixTemplate.json'
import {GiftPackTemplate} from './GiftPackTemplate.ts'
import GiftPackTemplateRows from '../../mods/vanilla/tables/GiftPackTemplate.json'
import {ItemTemplate} from './ItemTemplate.ts'
import ItemTemplateRows from '../../mods/vanilla/tables/ItemTemplate.json'
import {ProductTemplate} from './ProductTemplate.ts'
import ProductTemplateRows from '../../mods/vanilla/tables/ProductTemplate.json'
import {PromotionTemplate} from './PromotionTemplate.ts'
import PromotionTemplateRows from '../../mods/vanilla/tables/PromotionTemplate.json'
import {RechargeTemplate} from './RechargeTemplate.ts'
import RechargeTemplateRows from '../../mods/vanilla/tables/RechargeTemplate.json'
import {RewardTemplate} from './RewardTemplate.ts'
import RewardTemplateRows from '../../mods/vanilla/tables/RewardTemplate.json'
import {ShopRuleTemplate} from './ShopRuleTemplate.ts'
import ShopRuleTemplateRows from '../../mods/vanilla/tables/ShopRuleTemplate.json'
import {SignInTemplate} from './SignInTemplate.ts'
import SignInTemplateRows from '../../mods/vanilla/tables/SignInTemplate.json'
import {UnitStageTemplate} from './UnitStageTemplate.ts'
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
