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
     * 背景音乐音量.
     */
    musicVolume = 0.45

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

    /**
     * 是否以黑白模式显示游戏.
     */
    isMonochrome = false

    /**
     * 黑白模式下的隐蔽强度, 0 保留原始灰度画面.
     */
    concealment = 0.9
}
