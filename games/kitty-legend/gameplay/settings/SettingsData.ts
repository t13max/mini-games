/**
 * 全局设置. 字段名和初始值沿用原版 settings.json.
 */
export class SettingsData {
    /**
     * 渲染比例.
     */
    renderScale = 1

    /**
     * 目标帧率.
     */
    targetFrameRate = 60

    /**
     * 主音量.
     */
    masterVolume = 1

    /**
     * 音效音量.
     */
    sfxVolume = 1

    /**
     * Mod 加载顺序.
     */
    modOrder: string[] = []

    /**
     * 鼠标灵敏度.
     */
    mouseSensitivity = 2

    /**
     * 是否显示帧率.
     */
    showFps = false
}
