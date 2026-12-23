import {
    AdditiveBlending,
    DoubleSide,
    Group,
    Mesh,
    MeshBasicMaterial,
    OctahedronGeometry,
    RingGeometry,
    type Scene
} from 'three'
import type {CharacterActor} from './CharacterActor.ts'
import type {EffectCatalog, EffectStyle} from './EffectCatalog.ts'
import {CombatReportEventType} from '../../gameplay/combat/report/CombatReportEventType.ts'
import type {runCombat} from '../../gameplay/combat/scenario/CombatFactory.ts'

type Entry = ReturnType<typeof runCombat>['Report']['Entries'][number]

function createEffect(scene: Scene) {
    const group = new Group()
    const material = new MeshBasicMaterial({
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: DoubleSide
    })
    const ring = new Mesh(new RingGeometry(0.82, 1, 40), material)
    const arc = new Mesh(new RingGeometry(0.86, 1, 28, 1, 0, Math.PI * 1.22), material)
    const crystal = new OctahedronGeometry(1)
    const sparks = Array.from({length: 7}, () => new Mesh(crystal, material))
    group.add(ring, arc, ...sparks)
    scene.add(group)
    return {group, material, ring, arc, sparks}
}

/**
 * 以战报时间驱动施法与命中特效. 复用网格, 不参与战斗随机数或结算.
 */
export class VfxView {
    private readonly projectiles = new Set<number>()

    private readonly pool: ReturnType<typeof createEffect>[] = []

    private readonly active: {style: EffectStyle; unitId: number; sourceId: number; tick: number}[] = []

    constructor(private readonly scene: Scene, private readonly catalog: EffectCatalog) {}

    /**
     * 弹道命中已播放独立特效, 同一行动的 Impact 不再重复播放.
     */
    apply(event: Entry) {
        let style: EffectStyle | undefined
        let unitId = event.TargetUnitId
        switch (event.EventType) {
            case CombatReportEventType.SkillCast:
                style = this.catalog.casts.get(event.SkillId)
                unitId = event.SourceUnitId
                break
            case CombatReportEventType.ProjectileLaunched:
                this.projectiles.add(event.ActionId)
                break
            case CombatReportEventType.ProjectileHit:
                style = this.catalog.hits.get(event.ProjectileTemplateId)
                break
            case CombatReportEventType.Impact:
                if (!this.projectiles.has(event.ActionId)) style = this.catalog.impacts.get(event.ImpactId)
                break
        }
        if (style) this.active.push({style, unitId, sourceId: event.SourceUnitId, tick: event.Tick})
    }

    /**
     * 单独预览效果时以当前角色为施加者和目标.
     */
    preview(style: EffectStyle) {
        this.reset()
        this.active.push({style, unitId: 0, sourceId: 0, tick: 0})
    }

    /**
     * 同步移动后的身体挂点和受击朝向.
     */
    render(tick: number, tickRate: number, actors: ReadonlyMap<number, CharacterActor>) {
        let count = 0
        for (let i = this.active.length - 1; i >= 0; i--) {
            const item = this.active[i]!
            const {kind, scale, color, duration} = item.style
            const t = (tick - item.tick) / (duration * tickRate)
            const target = actors.get(item.unitId)
            if (t >= 1 || !target) {
                this.active.splice(i, 1)
                continue
            }
            const slot = (this.pool[count] ??= createEffect(this.scene))
            count++
            const {group, material, ring, arc, sparks} = slot
            group.visible = true
            const position = target.actor.position
            const origin = actors.get(item.sourceId)?.actor.position ?? position
            const angle =
                origin === position ? target.actor.rotation.y : Math.atan2(position.x - origin.x, position.z - origin.z)
            group.position.copy(position)
            group.position.y += kind === 'nova' ? 0.14 : target.bodyHeight
            group.rotation.y = angle
            if (kind === 'muzzle') group.translateZ(0.55)
            const progress = 1 - (1 - t) * (1 - t)
            const radius = (kind === 'nova' ? 2.15 : kind === 'muzzle' ? 0.6 : 1.22) * scale
            const size = radius * (0.2 + progress * 0.8)
            material.color.setHex(color)
            material.opacity = Math.min(1, 1.4 * (1 - t))
            arc.visible = kind === 'slash'
            arc.rotation.set(1.03, 0, t * 3.5)
            arc.scale.setScalar(size)
            ring.visible = !arc.visible
            ring.rotation.x = kind === 'burst' || kind === 'muzzle' ? 0.2 : Math.PI / 2
            ring.scale.setScalar(size)
            for (const [index, spark] of sparks.entries()) {
                const a = (index * Math.PI * 2) / sparks.length + t * 0.5
                const distance = size * (index % 2 ? 1.1 : 0.83)
                const lift =
                    kind === 'aura'
                        ? t * 1.7 - 0.73
                        : kind === 'nova'
                          ? Math.sin(t * Math.PI) * 0.62
                          : Math.sin(a) * distance
                spark.position.set(
                    Math.cos(a) * distance,
                    lift,
                    kind === 'aura' || kind === 'nova' ? Math.sin(a) * distance : ((index % 3) - 1) * distance * 0.42
                )
                spark.rotation.z = kind === 'aura' ? 0 : a - Math.PI / 2
                const width = scale * (1 - t) * 0.092
                spark.scale.set(width, width * (kind === 'aura' ? 2 : 3.2), width)
            }
        }
        for (let i = count; i < this.pool.length; i++) this.pool[i]!.group.visible = false
    }

    /**
     * 回放重置时清除上一次的瞬时效果.
     */
    reset() {
        this.active.length = 0
        this.projectiles.clear()
        for (const slot of this.pool) slot.group.visible = false
    }
}
