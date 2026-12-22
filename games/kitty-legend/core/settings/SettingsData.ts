/**
 * 全局设置. 字段名和初始值沿用原版 settings.json.
 */
export class SettingsData {
    /**
     * 渲染距离.
     */
    renderDistance = 10

    /**
     * 是否只生成视锥内内容.
     */
    generateOnlyInFrustum = true

    /**
     * 渲染比例.
     */
    renderScale = 1

    /**
     * 目标帧率.
     */
    targetFrameRate = 60

    /**
     * 是否显示调试图表.
     */
    debugGraphy = false

    /**
     * 材质包列表.
     */
    texturePacks: string[] = []

    /**
     * 主音量.
     */
    masterVolume = 1

    /**
     * 音效音量.
     */
    sfxVolume = 1

    /**
     * 音乐音量.
     */
    musicVolume = 0.6

    /**
     * Mod 加载顺序.
     */
    modOrder: string[] = []

    /**
     * 鼠标灵敏度.
     */
    mouseSensitivity = 2

    /**
     * 是否反转 Y 轴.
     */
    invertY = false

    /**
     * 是否自动跳跃.
     */
    autoJump = true

    /**
     * 是否显示帧率.
     */
    showFps = false

    /**
     * 语言代码.
     */
    language = 'zh'
}
