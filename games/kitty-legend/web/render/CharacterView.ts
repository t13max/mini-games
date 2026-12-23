import type {VfxView} from './VfxView.ts'
import type {EffectStyle} from './EffectCatalog.ts'
import {RenderClock} from '../settings/SettingsState.ts'
import {
    DirectionalLight,
    HemisphereLight,
    Mesh,
    MeshStandardMaterial,
    OrthographicCamera,
    Scene,
    WebGLRenderer,
    CylinderGeometry,
    PCFSoftShadowMap,
    SRGBColorSpace
} from 'three'
import {CharacterActor, releaseMeshes, type Motion, type UnitId} from './CharacterActor.ts'
import {type CharacterSkin, loadSkinAsync} from './CharacterSkin.ts'
export {actions, ids, type Motion} from './CharacterActor.ts'

/**
 * 管理独立预览场景的相机, 骨骼动画和专属渲染资源.
 * 动作只影响展示, 不驱动战斗结算.
 */
export class CharacterView {
    private restoreSkin?: () => void

    /**
     * 切换前等待整套贴图就绪, 离开预览后丢弃迟到的结果.
     */
    async setSkinAsync(skin?: CharacterSkin) {
        const model = this.model
        const next = skin && (await loadSkinAsync(model.actor, skin))
        if (this.disposed || model !== this.model) {
            next?.dispose()
            return
        }
        this.restoreSkin?.()
        this.restoreSkin = next?.apply()
    }

    private effects?: VfxView

    private effectStart = 0

    private readonly previewActors = new Map<number, CharacterActor>()

    /**
     * 图鉴和调试工具复用渲染器, 仅在预览时创建特效池.
     */
    previewEffect(create: (scene: Scene) => VfxView, style: EffectStyle) {
        this.effects ??= create(this.scene)
        this.effects.preview(style)
        this.effectStart = performance.now()
    }

    /**
     * 当前渲染器的资源和绘制统计.
     */
    get diagnostics() {
        const {memory, render} = this.renderer.info
        return {
            geometries: memory.geometries,
            textures: memory.textures,
            calls: render.calls,
            triangles: render.triangles
        }
    }

    private scene = new Scene()

    private camera = new OrthographicCamera(-2, 2, 2, -2, 0.1, 50)

    private renderer: WebGLRenderer

    private model: CharacterActor

    private observer: ResizeObserver

    private disposed = false

    private previous = 0

    private readonly clock = new RenderClock()

    /**
     * 初始化光照和石台, 跟随预览容器调整相机.
     */
    constructor(
        canvas: HTMLCanvasElement,
        private readonly onIdle: () => void
    ) {
        this.model = new CharacterActor(onIdle)
        this.renderer = new WebGLRenderer({canvas, alpha: true, antialias: true})
        this.renderer.outputColorSpace = SRGBColorSpace
        this.renderer.shadowMap.enabled = true
        this.renderer.shadowMap.type = PCFSoftShadowMap
        this.camera.position.set(0, 3.3, 10)
        this.camera.lookAt(0, 0.86, 0)
        const sun = new DirectionalLight(0xffead2, 2.5)
        sun.position.set(-3, 6, 4)
        sun.castShadow = true
        sun.shadow.mapSize.set(1024, 1024)
        sun.shadow.normalBias = 0.012
        const rim = new DirectionalLight(0xfff2c4, 2.6)
        rim.position.set(3, 4, -4)
        this.scene.add(this.model.actor, sun, rim, new HemisphereLight(0xfffaff, 0xaca6c3, 1.85))
        this.model.actor.rotation.y = -0.55
        for (const [radius, y, height, color] of [
            [1.35, -0.29, 0.14, 0x595154],
            [1.3, -0.2, 0.1, 0xc98c40],
            [1.28, -0.13, 0.11, 0x887a6d],
            [1.36, -0.06, 0.1, 0xb6a28c],
            [1.27, -0.016, 0.032, 0xe5cc9d]
        ] as const) {
            const tier = new Mesh(
                new CylinderGeometry(radius, radius, height, 16),
                new MeshStandardMaterial({color, flatShading: true})
            )
            tier.position.y = y
            tier.receiveShadow = true
            this.scene.add(tier)
        }
        this.observer = new ResizeObserver(() => {
            const {clientWidth: w, clientHeight: h} = canvas
            if (!w || !h) return
            const half = Math.max(1.65, (1.85 * h) / w)
            Object.assign(this.camera, {left: (-half * w) / h, right: (half * w) / h, top: half, bottom: -half})
            this.camera.updateProjectionMatrix()
            this.renderer.setPixelRatio(this.clock.pixelRatio)
            this.renderer.setSize(w, h, false)
        })
        this.observer.observe(canvas)
    }

    /**
     * 加载角色并替换旧模型.
     */
    async load(id: UnitId) {
        const next = new CharacterActor(this.onIdle)
        try {
            await next.load(id)
        } catch (error) {
            next.dispose()
            throw error
        }
        if (this.disposed) {
            next.dispose()
            return
        }
        this.restoreSkin?.()
        this.restoreSkin = undefined
        this.scene.remove(this.model.actor)
        this.model.dispose()
        this.model = next
        this.previewActors.set(0, next)
        this.model.actor.rotation.y = -0.55
        this.scene.add(this.model.actor)
        this.previous = 0
        this.renderer.setAnimationLoop(time => {
            if (this.paused || !this.clock.shouldRender(time)) return
            if (this.renderer.getPixelRatio() !== this.clock.pixelRatio)
                this.renderer.setPixelRatio(this.clock.pixelRatio)
            this.model.update(Math.max(0, Math.min((time - this.previous) / 1000, 0.08)))
            this.previous = time
            this.effects?.render(Math.max(0, time - this.effectStart), 1000, this.previewActors)
            this.renderer.render(this.scene, this.camera)
        })
    }

    /**
     * 是否暂停图鉴渲染.
     */
    paused = false

    /**
     * 播放指定动作.
     */
    play(motion: Motion) {
        this.model.play(motion)
    }

    /**
     * 水平旋转角色, 不改变相机和灯光方向.
     */
    rotate(delta: number) {
        this.model.actor.rotation.y += delta
    }

    /**
     * 页面关闭后停止逐帧渲染并释放 GPU 资源.
     */
    dispose() {
        this.disposed = true
        this.previewActors.clear()
        this.observer.disconnect()
        this.renderer.setAnimationLoop(null)
        this.restoreSkin?.()
        this.restoreSkin = undefined
        this.model.dispose()
        this.effects?.dispose()
        releaseMeshes(this.scene)
        this.renderer.dispose()
    }
}
