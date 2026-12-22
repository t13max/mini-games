import {TemplateBase} from './TemplateBase.ts'

/**
 * 单位模板
 */
export class UnitTemplate extends TemplateBase {
    /**
     * 名字.
     */
    Name = ''

    /**
     * 战斗定位.
     */
    Role = ''

    /**
     * 星级.
     */
    Star = 1

    /**
     * 是否为 Boss, 1 表示是.
     */
    Boss = 0

    /**
     * 攻击力.
     */
    Attack = 0

    /**
     * 法力.
     */
    Magic = 0

    /**
     * 护甲.
     */
    Armor = 0

    /**
     * 魔抗.
     */
    Resist = 0

    /**
     * 生命值.
     */
    Hp = 0

    /**
     * 每秒生命回复.
     */
    HpRegen = 0

    /**
     * 攻击速度.
     */
    AttackSpeed = 0

    /**
     * 移动速度.
     */
    MoveSpeed = 0

    /**
     * 攻击力成长.
     */
    AttackGrowth = 0

    /**
     * 法力成长.
     */
    MagicGrowth = 0

    /**
     * 护甲成长.
     */
    ArmorGrowth = 0

    /**
     * 魔抗成长.
     */
    ResistGrowth = 0

    /**
     * 生命值成长.
     */
    HpGrowth = 0

    /**
     * 生命回复成长.
     */
    HpRegenGrowth = 0

    /**
     * 攻击距离.
     */
    AttackRange = 0

    /**
     * 技能 ID 列表.
     */
    Skills: number[] = []

    /**
     * 标签 ID 列表.
     */
    Labels: number[] = []

    /**
     * 模型资源标识.
     */
    Model = ''

    /**
     * 左手模型资源标识.
     */
    LeftHandModel = ''

    /**
     * 右手模型资源标识.
     */
    RightHandModel = ''

    /**
     * 单位作战形态.
     */
    CombatStyle = 0

    /**
     * 单位模型骨骼尺寸.
     */
    RigSize = 0

    /**
     * 描述.
     */
    Desc = ''
}
