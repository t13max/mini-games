/**
 * 战斗通用数值, 保持原版配置和公式单位.
 */
export class Constants {
    /**
     * 百分比基数.
     */
    static readonly MAX_RATE = 100

    /**
     * 千分比基数.
     */
    static readonly PER_MILLE = 1000

    /**
     * 护甲减伤公式系数.
     */
    static readonly ARMOR_CONSTANT = 300

    /**
     * 闪避率上限.
     */
    static readonly MAX_DODGE_RATE = 75

    /**
     * 怒气上限.
     */
    static readonly MAX_ENERGY = 1000

    /**
     * 普通攻击基础回能.
     */
    static readonly BASE_ATTACK_ENERGY = 100

    /**
     * 受击基础回能.
     */
    static readonly BASE_HIT_ENERGY = 100

    /**
     * 属性键的固定值偏移.
     */
    static readonly VALUE_OFFSET = 1

    /**
     * 属性键的百分比偏移.
     */
    static readonly PERCENT_OFFSET = 2

    /**
     * 基础属性数量.
     */
    static readonly ATTR_KEY_COUNT = 34

    /**
     * 自然恢复时间间隔, 单位为秒.
     */
    static readonly RECOVER_INTERNAL = 1

    /**
     * 周期效果最小间隔, 与战斗帧率分开计算.
     */
    static readonly TICK_INTERVAL = Math.fround(0.02)

    /**
     * 默认战斗时限, 单位为秒.
     */
    static readonly DEFAULT_MAX_DURATION = 180

    /**
     * 标准阵型为 1 至 5 号位.
     */
    readonly battlePosition = 1 | 2 | 3 | 4 | 5

    /**
     * 防御减伤拐点.
     */
    static readonly DEF_CHANGE_POINT = 60

    /**
     * 防御减伤反比系数.
     */
    static readonly DEF_INVERSE = (Constants.DEF_CHANGE_POINT * Constants.DEF_CHANGE_POINT) / Constants.MAX_RATE
}
