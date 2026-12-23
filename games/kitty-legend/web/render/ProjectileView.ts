import type {EffectCatalog} from './EffectCatalog.ts'
import {CombatReportEventType} from '../../gameplay/combat/report/CombatReportEventType.ts'
import {
    Group,
    PlaneGeometry,
    Mesh,
    MeshBasicMaterial,
    DoubleSide,
    AdditiveBlending,
    TextureLoader,
    type Texture,
    type Scene
} from 'three'
import type {ProjectileTracks} from '../../gameplay/combat/projectile/ProjectileModule.ts'
import type {runCombat} from '../../gameplay/combat/scenario/CombatFactory.ts'

type Report = ReturnType<typeof runCombat>['Report']

function createEffect(scene: Scene, length: number) {
    const group = new Group()
    const trail = Array.from({length}, () => {
        const mesh = new Mesh(
            new PlaneGeometry(0.68, 0.68),
            new MeshBasicMaterial({
                transparent: true,
                side: DoubleSide,
                blending: AdditiveBlending,
                opacity: 1,
                depthWrite: false
            })
        )
        group.add(mesh)
        return mesh
    })
    scene.add(group)
    return {group, trail}
}

/**
 * 使用逻辑弹道采样播放拖尾. 暂停和倍速跟随战报时间.
 */
export class ProjectileView {
    private readonly pool = new Map<string, ReturnType<typeof createEffect>[]>()

    private readonly textures = new Map<string, Texture>()

    private readonly loader = new TextureLoader()

    private flights: {
        start: number
        length: number
        url: string
        scale: number
        color: number
        path: Report['Entries'][number]['Position'][]
    }[] = []

    constructor(private scene: Scene, report: Report, tracks: ProjectileTracks, catalog: EffectCatalog) {
        for (const entry of report.Entries) {
            if (entry.EventType !== CombatReportEventType.ProjectileLaunched) continue
            const path = tracks.get(entry.ProjectileId)
            if (!path?.length) continue
            const style = catalog.models.get(entry.ProjectileTemplateId)
            if (style)
                this.flights.push({
                    start: entry.Tick,
                    length: style.trail,
                    url: style.url,
                    color: style.color,
                    scale: style.scale,
                    path
                })
        }
    }

    /**
     * 按战报时间绘制弹道和拖尾.
     */
    render(tick: number) {
        for (const pool of this.pool.values()) for (const slot of pool) slot.group.visible = false
        for (const {start, length, url, scale, color, path} of this.flights) {
            const age = tick - start
            const end = path.length - 1
            if (age < 0 || age > end + 1) continue
            let pool = this.pool.get(url)
            if (!pool) {
                pool = []
                this.pool.set(url, pool)
            }
            let effect = pool.find(slot => !slot.group.visible && slot.trail.length === length)
            if (!effect) {
                effect = createEffect(this.scene, length)
                pool.push(effect)
                let texture = this.textures.get(url)
                if (!texture) {
                    texture = this.loader.load(url)
                    this.textures.set(url, texture)
                }
                for (const mesh of effect.trail) {
                    mesh.material.map = texture
                    mesh.rotation.x = -0.68
                }
            }
            effect.group.visible = true
            effect.trail.forEach((mesh, i) => {
                const t = age - i * 0.42
                mesh.visible = t >= 0 && t <= end
                if (!mesh.visible) return
                const a = path[Math.floor(t)]!,
                    b = path[Math.ceil(t)]!
                mesh.position.set(a.Z, a.Y + 1.06, -a.X).lerp({x: b.Z, y: b.Y + 1.06, z: -b.X}, t % 1)
                mesh.scale.setScalar(scale * (1 - i / length))
                mesh.material.opacity = 1 - i / length
                mesh.material.color.setHex(i ? color : 0xfffbd6)
            })
        }
    }
}
