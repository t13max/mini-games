import type {EffectCatalog} from './EffectCatalog.ts'
import {CombatReportEventType} from '../../gameplay/combat/report/CombatReportEventType.ts'
import {Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, type Scene} from 'three'
import type {ProjectileTracks} from '../../gameplay/combat/projectile/ProjectileModule.ts'
import type {runCombat} from '../../gameplay/combat/scenario/CombatFactory.ts'

type Report = ReturnType<typeof runCombat>['Report']

function createEffect(scene: Scene) {
    const group = new Group()
    const trail = Array.from({length: 7}, (_, i) => {
        const mesh = new Mesh(
            new IcosahedronGeometry(0.14 - i * 0.015, 1),
            new MeshBasicMaterial({transparent: true, opacity: 1 - i * 0.12, depthWrite: false})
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
    private pool: ReturnType<typeof createEffect>[] = []

    private flights: {start: number; scale: number; color: number; path: Report['Entries'][number]['Position'][]}[] = []

    constructor(private scene: Scene, report: Report, tracks: ProjectileTracks, catalog: EffectCatalog) {
        for (const entry of report.Entries) {
            if (entry.EventType !== CombatReportEventType.ProjectileLaunched) continue
            const path = tracks.get(entry.ProjectileId)
            if (!path?.length) continue
            const style = catalog.models.get(entry.ProjectileTemplateId)
            if (style) this.flights.push({start: entry.Tick, color: style.color, scale: style.scale, path})
        }
    }

    /**
     * 按战报时间绘制弹道和拖尾.
     */
    render(tick: number) {
        let count = 0
        for (const {start, scale, color, path} of this.flights) {
            const age = tick - start
            const end = path.length - 1
            if (age < 0 || age > end + 1) continue
            const effect = this.pool[count++] ?? createEffect(this.scene)
            if (count > this.pool.length) this.pool.push(effect)
            effect.group.visible = true
            effect.trail.forEach((mesh, i) => {
                const t = age - i * 0.42
                mesh.visible = t >= 0 && t <= end
                if (!mesh.visible) return
                const a = path[Math.floor(t)]!,
                    b = path[Math.ceil(t)]!
                mesh.position.set(a.Z, a.Y + 1.06, -a.X).lerp({x: b.Z, y: b.Y + 1.06, z: -b.X}, t % 1)
                mesh.scale.setScalar(scale)
                mesh.material.color.setHex(i ? color : 0xfffbd6)
            })
        }
        for (let i = count; i < this.pool.length; i++) this.pool[i]!.group.visible = false
    }
}
