/**
 * 替换规则
 */
export enum ReplaceRule {
    /**
     * 共存
     */
    Coexist = 0,

    /**
     * 先来的生效, 后来的不生效
     */
    IgnoreNew = 1,

    /**
     * 新buff替换旧buff
     */
    Replace = 2,

    /**
     * 数值大的保留, 持续时间按长的
     */
    Update = 3,

    /**
     * 可叠加 (多用于持续伤害叠层)
     */
    Addon = 4
}
