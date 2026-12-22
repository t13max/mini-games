import {TemplateBase} from './TemplateBase.ts'

/**
 * buff模板
 */
export class BuffTemplate extends TemplateBase {
    /**
     * 效果 ID 列表.
     */
    Effects: number[] = []

    /**
     * 增益或减益用途.
     */
    Purpose = 0

    /**
     * 消亡规则.
     */
    DisposedRule = 0

    /**
     * 优先级.
     */
    Priority = 0

    /**
     * 气泡提示 ID.
     */
    BubbleTipsId = 0

    /**
     * 最大层数.
     */
    MaxStack = 0

    /**
     * 是否可见.
     */
    Visible = 0

    /**
     * 是否可驱散.
     */
    CanBreak = 0

    /**
     * 替换规则.
     */
    ReplaceRule = 0

    /**
     * 互斥 Buff ID 列表.
     */
    Mutes: number[] = []

    /**
     * 描述.
     */
    Desc = ''
}
