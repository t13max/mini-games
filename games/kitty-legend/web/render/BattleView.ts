import {CombatFactionIds} from '../../gameplay/combat/rule/CombatRuleTypes.ts'
import type {CombatTables} from '../../gameplay/combat/scenario/CombatScenario.ts'
import {EffectCatalog} from './EffectCatalog.ts'
import {VfxView} from './VfxView.ts'
import {musicScene} from './Music.ts'
import {BattleAudio} from './BattleAudio.ts'
import {RenderClock} from '../settings/SettingsState.ts'
import {CombatReportEventType} from '../../gameplay/combat/report/CombatReportEventType.ts'
import {TipsType} from '../../gameplay/combat/tips/TipsType.ts'
import {UnitState} from '../../gameplay/combat/unit/ai/UnitState.ts'
import {BattleEnvironment} from './BattleEnvironment.ts'
import {
    Mesh,
    MeshBasicMaterial,
    ShaderMaterial,
    OrthographicCamera,
    Plane,
    Raycaster,
    Vector2,
    RingGeometry,
    Scene,
    SphereGeometry,
    Vector3,
    WebGLRenderer
} from 'three'
import type {CombatSession} from '../ui/combat/CombatSession.ts'
import {ProjectileView} from './ProjectileView.ts'
import type {runCombat} from '../../gameplay/combat/scenario/CombatFactory.ts'
import {CharacterActor, hasModel, releaseMeshes, type UnitId} from './CharacterActor.ts'

type Result = ReturnType<typeof runCombat>
type Entry = Result['Report']['Entries'][number]

/**
 * 实时与回放共用的战场, 按相邻逻辑帧插值.
 */
export class BattleView {
    private readonly audio: BattleAudio

    private readonly effects: EffectCatalog

    private readonly vfx: VfxView

    private shots: ProjectileView

    private environment = new BattleEnvironment()

    private scene = new Scene()

    private camera = new OrthographicCamera(-6, 6, 3, -3, 0.1, 50)

    private readonly clock = new RenderClock()

    private renderer: WebGLRenderer

    private disposed = false

    private elapsed = 0

    private isLoading = false

    private shouldSkip = false

    private roles!: ReadonlyMap<number, string>

    private previous = 0

    private actors = new Map<number, CharacterActor>()

    private shieldBuffs = new Map<number, Set<number>>()

    private shields = new Map<number, Mesh>()

    private markers = new Map<number, Mesh>()

    private pulses = new Map<number, {mesh: Mesh<RingGeometry, MeshBasicMaterial>; start: number}>()

    private spawnTicks = new Map<number, number>()

    private deaths = new Map<number, number>()

    private tracks: Result['Report']['PositionFrames'][] = []

    private readonly head = new Vector3()

    private readonly winners = new Set<number>()

    private hasCheered = false

    private stopped = false

    /**
     * 读取暂停状态.
     */
    get paused() {
        return this.stopped
    }

    /**
     * 切换暂停状态.
     */
    set paused(value: boolean) {
        this.stopped = value
        if (value) this.audio.stop()
    }

    /**
     * 由渲染循环统一执行跳过, 等待新入场模型加载完成.
     */
    skip() {
        this.shouldSkip = true
        this.paused = false
    }

    /**
     * 回放速度.
     */
    speed = 1

    constructor(
        private canvas: HTMLCanvasElement,
        private session: CombatSession,
        tables: CombatTables,
        private ultimates: ReadonlyMap<number, string>,
        private onEvent: (event: Entry) => void,
        private onTime: (time: number) => void,
        private onUnits: () => void,
        private onError: (cause: unknown) => void,
        private onHead: (id: number, x: number, y: number) => void
    ) {
        // 独立试战没有关联副本, 固定使用竞技场.
        if (session.dungeonId === 0) this.sceneId = 4
        else {
            const dungeon = tables.DungeonTemplate.find(row => row.Id === session.dungeonId)
            if (!dungeon) throw Error('找不到副本 ' + session.dungeonId)
            this.sceneId = dungeon.SceneId
        }
        this.effects = new EffectCatalog(tables)
        this.audio = new BattleAudio(tables)
        this.vfx = new VfxView(this.scene, this.effects)
        this.shots = new ProjectileView(this.scene, session.source.tracks, this.effects)
        const hasBoss = session.units.some(
            unit =>
                unit.FactionId === CombatFactionIds.Enemy &&
                tables.UnitTemplate.some(row => row.Id === unit.UnitTemplateId && row.Boss === 1)
        )
        musicScene.value = hasBoss ? 'boss' : 'battle'
        this.renderer = new WebGLRenderer({canvas, alpha: true, antialias: true})
        this.renderer.shadowMap.enabled = true
        this.renderer.setPixelRatio(this.clock.pixelRatio)
        const team = session.units.length > 2
        this.camera.position.set(0, team ? 10 : 5, 11)
        this.camera.lookAt(0, 0.92, 0)
    }

    private readonly sceneId: number

    /**
     * 加载战斗模型和回放资源.
     */
    async loadAsync(roles: ReadonlyMap<number, string>) {
        this.roles = roles
        this.scene.add(this.environment)
        await Promise.all([
            this.loadUnitsAsync(),
            this.environment.loadAsync(this.scene, this.sceneId, this.session.units.length > 2)
        ])
        if (this.disposed) return
        this.session.start()
        this.renderer.setAnimationLoop(time => {
            if (this.isLoading || this.disposed) return
            try {
                this.render(time)
            } catch (error) {
                this.onError(error)
            }
        })
    }

    private async loadUnitsAsync() {
        const models: Record<string, UnitId> = {
            Tank: 1001,
            Warrior: 1009,
            Assassin: 1017,
            Marksman: 1025,
            Mage: 1033,
            Support: 1040
        }
        const Units = this.session.units
        this.onUnits()
        const actors = Units.slice(this.actors.size).map(unit => {
            const {modelId: id, spawnTick} = this.session.presentation(unit)
            // 暂未接入专属模型时只替换表现层, 战报中的实体和模板编号保持不变.
            const model = hasModel(id) ? id : (models[this.roles.get(id) ?? ''] ?? 1001)
            const actor = new CharacterActor()
            const shield = new Mesh(
                new SphereGeometry(1.21, 16, 12),
                new ShaderMaterial({
                    transparent: true,
                    depthWrite: false,
                    vertexShader: `
            varying float rim;
            void main() {
              rim = 1.0 - abs(normalize(normalMatrix * normal).z);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
                    fragmentShader: `
            varying float rim;
            void main() {
              gl_FragColor = vec4(0.42, 0.92, 1.0, 0.07 + 0.85 * rim * rim);
            }`
                })
            )
            shield.visible = false
            this.actors.set(unit.UnitId, actor)
            this.shields.set(unit.UnitId, shield)
            const track = this.session.track(unit.UnitId)
            this.tracks.push(track)
            if (spawnTick) this.spawnTicks.set(unit.UnitId, spawnTick)
            if (Units.length > 2) {
                const marker = new Mesh(
                    new RingGeometry(0.47, 0.55, 24),
                    new MeshBasicMaterial({
                        color:
                            unit.FactionId === CombatFactionIds.Player
                                ? 0x15985a
                                : unit.FactionId === CombatFactionIds.Enemy
                                  ? 0xd53225
                                  : 0x9451e8
                    })
                )
                marker.rotation.x = -Math.PI / 2
                this.markers.set(unit.UnitId, marker)
                this.scene.add(marker)
            }
            this.scene.add(actor.actor, shield)
            return actor.load(model).then(() => {
                if (unit.IsSummon) actor.actor.scale.multiplyScalar(0.75)
            })
        })
        await Promise.all(actors)
    }

    /**
     * 起手, 受击和治疗共用脚下光环. 复用每个单位的网格, 以战报帧控制进度.
     */
    private pulse(id: number, start: number, color: number) {
        let effect = this.pulses.get(id)
        if (!effect) {
            const mesh = new Mesh(
                new RingGeometry(0.83, 1, 32),
                new MeshBasicMaterial({transparent: true, depthWrite: false})
            )
            mesh.rotation.x = -Math.PI / 2
            this.scene.add(mesh)
            effect = {mesh, start}
            this.pulses.set(id, effect)
        }
        effect.start = start
        effect.mesh.material.color.setHex(color)
    }

    private apply(event: Entry, silent = false) {
        if (!silent) this.shots.launch(event)
        if (!silent) this.vfx.apply(event)
        if (!silent && event.Tick > 0)
            this.audio.apply(
                event,
                !!this.session.result?.PlayerWon && !this.session.result.Timeout,
                this.ultimates.has(event.SkillId)
            )
        const actor = this.actors.get(event.SourceUnitId)
        switch (event.EventType) {
            case CombatReportEventType.StateChanged:
                if (event.State === UnitState.Chase) actor?.play('移动')
                break
            case CombatReportEventType.SkillCast:
                if (!event.Tick) break // 开场加载被动, 保持待机动作.
                actor?.startAttack()
                if (this.ultimates.has(event.SkillId)) this.pulse(event.SourceUnitId, event.Tick, 0xffc132)
                break
            case CombatReportEventType.SkillReleased:
            case CombatReportEventType.SkillInterrupted:
                actor?.finishAttack(event.EventType === CombatReportEventType.SkillInterrupted)
                break
            case CombatReportEventType.Damage:
                if (event.Missed) break
                if (this.ultimates.has(event.SkillId)) this.pulse(event.TargetUnitId, event.Tick, 0xf45c32)
                break
            case CombatReportEventType.Heal:
                if (event.Value > 0) this.pulse(event.TargetUnitId, event.Tick, 0x50f892)
                break
            case CombatReportEventType.Tips:
                if (event.TipsType === TipsType.UnitForceDead) this.pulse(event.TargetUnitId, event.Tick, 0xc83bff)
                break
            case CombatReportEventType.BuffAdded:
            case CombatReportEventType.BuffRemoved:
                if (event.BuffId === 102423)
                    this.actors
                        .get(event.TargetUnitId)!
                        .setBladeMode(event.EventType === CombatReportEventType.BuffAdded)
                // 普攻盾和全队圣盾可以同时存在, 其中一层消失时仍保留另一层.
                if (this.effects.shields.has(event.BuffId)) {
                    const ids = this.shieldBuffs.get(event.TargetUnitId) ?? new Set<number>()
                    if (event.EventType === CombatReportEventType.BuffAdded) ids.add(event.BuffId)
                    else ids.delete(event.BuffId)
                    this.shieldBuffs.set(event.TargetUnitId, ids)
                    this.shields.get(event.TargetUnitId)!.visible = ids.size > 0
                }
                break
            case CombatReportEventType.UnitRespawned:
                this.deaths.delete(event.TargetUnitId)
                this.shields.get(event.TargetUnitId)!.visible = !!this.shieldBuffs.get(event.TargetUnitId)?.size
                this.actors.get(event.TargetUnitId)!.play('待机')
                this.pulse(event.TargetUnitId, event.Tick, 0x42ffcb)
                break
            case CombatReportEventType.UnitDied:
                this.deaths.set(event.TargetUnitId, event.Tick)
                this.shields.get(event.TargetUnitId)!.visible = false
                this.actors.get(event.TargetUnitId)!.play('死亡')
                break
        }
        this.onEvent(event)
    }

    /**
     * 原版直线追击可能让同队模型重叠. 只调整模型显示位置, 不写回战报.
     */
    private separateAllies(tick: number) {
        const units = this.session.units.filter(
            u => !this.deaths.has(u.UnitId) && tick >= (this.spawnTicks.get(u.UnitId) ?? 0)
        )
        for (let pass = 0; pass < 4; pass++) {
            for (const u of units) {
                for (const v of units) {
                    if (u.UnitId >= v.UnitId || u.FactionId !== v.FactionId) continue
                    const a = this.actors.get(u.UnitId)!.actor.position
                    const b = this.actors.get(v.UnitId)!.actor.position
                    const dx = b.x - a.x,
                        dz = b.z - a.z
                    const distance = Math.hypot(dx, dz)
                    if (distance >= 1.38) continue
                    const shift = (1.38 - distance) / 2
                    const x = distance ? (shift * dx) / distance : 0
                    const z = distance ? (shift * dz) / distance : shift
                    a.x -= x
                    b.x += x
                    a.z -= z
                    b.z += z
                }
            }
        }
    }

    /**
     * 将画布百分比坐标反投影到地面, 还原战斗逻辑的轴向.
     */
    groundPoint(x: number, y: number) {
        const ray = new Raycaster()
        ray.setFromCamera(new Vector2(x / 50 - 1, 1 - y / 50), this.camera)
        const point = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0)), new Vector3())
        return point && {X: -point.z, Z: point.x}
    }

    /**
     * 按头脚间的屏幕距离选取最靠近指针的可见单位.
     */
    pickUnit(x: number, y: number, isPlayer: boolean) {
        const {clientWidth, clientHeight} = this.canvas
        let closest = Infinity
        let selected: number | undefined
        for (const unit of this.session.units) {
            const id = unit.UnitId
            const actor = this.actors.get(id)
            if (
                !actor?.actor.visible ||
                this.deaths.has(id) ||
                (unit.FactionId === CombatFactionIds.Player) !== isPlayer
            )
                continue
            const feet = actor.actor.position.clone().project(this.camera)
            actor.getHeadPosition(this.head)
            this.head.project(this.camera)
            const height = ((this.head.y - feet.y) * clientHeight) / 2
            const dx = (x / 100 - (1 + feet.x) / 2) * clientWidth
            const dy = (y / 100 - (1 - feet.y) / 2) * clientHeight + height / 2
            const distance = Math.hypot(dx / Math.max(20, height * 0.4), dy / Math.max(22, height * 0.65))
            if (distance <= 1 && distance < closest) {
                closest = distance
                selected = id
            }
        }
        return selected
    }

    private render(time: number) {
        if (!this.clock.shouldRender(time)) return
        if (this.renderer.getPixelRatio() !== this.clock.pixelRatio) this.renderer.setPixelRatio(this.clock.pixelRatio)
        const {clientWidth: w, clientHeight: h} = this.canvas
        if (!w || !h) return
        const ratio = this.renderer.getPixelRatio()
        const resized = this.canvas.width !== Math.floor(w * ratio) || this.canvas.height !== Math.floor(h * ratio)
        if (resized) this.renderer.setSize(w, h, false)
        const TickRate = this.session.rate
        const dt = this.paused || !this.previous ? 0 : Math.min(0.15, (time - this.previous) / 1000) * this.speed
        this.previous = time
        if (!resized && this.paused) return
        // 欢呼和倒地结束后只播放幸存者的待机动作, 不再推进战斗或派发事件.
        if (this.elapsed >= this.session.end + 1.6 && !this.shouldSkip && !resized) {
            if (this.session.result?.PlayerWon && !this.session.result.Timeout) {
                for (const [id, actor] of this.actors) {
                    if (actor.actor.visible && !this.deaths.has(id)) actor.update(dt / this.speed)
                }
                this.renderer.render(this.scene, this.camera)
            }
            return
        }
        this.session.advance(dt, this.shouldSkip)
        this.elapsed += dt
        if (this.actors.size < this.session.units.length) {
            this.isLoading = true
            void this.loadUnitsAsync()
                .then(() => {
                    this.isLoading = false
                    this.previous = 0
                })
                .catch(this.onError)
            return
        }
        const end = this.session.end
        if (this.shouldSkip) {
            this.audio.reset()
            this.vfx.reset()
            this.hasCheered = false
            this.winners.clear()
            this.elapsed = end + 1.6
        }
        const tick = this.elapsed * TickRate
        for (const entry of this.session.drain(this.shouldSkip ? Infinity : tick)) this.apply(entry, this.shouldSkip)
        this.shouldSkip = false
        this.onTime(this.elapsed)
        if (
            this.elapsed >= end &&
            !this.hasCheered &&
            !!this.session.result?.PlayerWon &&
            !this.session.result.Timeout
        ) {
            this.hasCheered = true
            for (const unit of this.session.units) {
                if (
                    unit.FactionId !== CombatFactionIds.Player ||
                    this.deaths.has(unit.UnitId) ||
                    tick < (this.spawnTicks.get(unit.UnitId) ?? 0)
                )
                    continue
                this.winners.add(unit.UnitId)
                this.actors.get(unit.UnitId)!.play('待机')
            }
        }
        let half = this.session.units.length > 2 ? 4.3 : 2.75
        const facing = new Map<number, number>()
        for (const track of this.tracks) {
            if (!track.length) continue
            const positionTick = 'context' in this.session.source ? Math.max(0, tick - 1) : tick
            const i = track.findIndex(frame => frame.Tick >= positionTick)
            const b = track[i < 0 ? track.length - 1 : i]!
            const a = i > 0 ? track[i - 1]! : b
            const t = a === b ? 0 : (positionTick - a.Tick) / (b.Tick - a.Tick)
            const actor = this.actors.get(a.UnitId)!
            actor.update(dt)
            const pos = actor.actor.position
            pos.set(a.Position.Z, a.Position.Y, -a.Position.X).lerp(
                {x: b.Position.Z, y: b.Position.Y, z: -b.Position.X},
                t
            )
            if (
                !a.TargetUnitId &&
                !b.TargetUnitId &&
                b.State === UnitState.Chase &&
                (a.Position.X !== b.Position.X || a.Position.Z !== b.Position.Z)
            ) {
                actor.actor.lookAt(b.Position.Z, pos.y, -b.Position.X)
            }
            if (!this.deaths.has(a.UnitId)) facing.set(a.UnitId, a.TargetUnitId || b.TargetUnitId)
        }
        if (this.markers.size) this.separateAllies(tick)
        for (const [id, actor] of this.actors) {
            const pos = actor.actor.position
            this.shields.get(id)!.position.copy(pos).y += actor.bodyHeight
            const pulse = this.pulses.get(id)
            if (pulse) {
                const progress = (tick - pulse.start) / (TickRate * 0.6)
                pulse.mesh.visible = progress >= 0 && progress < 1
                if (pulse.mesh.visible) {
                    pulse.mesh.position.copy(pos).y += 0.02
                    pulse.mesh.scale.setScalar(0.45 + 1.15 * progress)
                    pulse.mesh.material.opacity = 1 - progress
                }
            }
            const death = this.deaths.get(id)
            const spawned = tick >= (this.spawnTicks.get(id) ?? 0)
            actor.actor.visible =
                spawned && (death === undefined || tick - death < TickRate * 1.5 || this.actors.size === 2)
            const marker = this.markers.get(id)
            if (marker) {
                marker.visible = spawned && death === undefined
                marker.position.copy(pos).y += 0.012
            }
            if (actor.actor.visible) {
                half = Math.max(
                    half,
                    ((Math.abs(pos.x) + 1.55) * h) / w,
                    Math.abs(pos.z) * (marker ? 0.68 : 0.42) + 1.3
                )
            }
        }
        // 同一帧内先同步所有坐标, 再按各自的战报目标调整朝向.
        for (const [id, target] of facing) {
            const enemy = this.actors.get(target)
            if (enemy) this.actors.get(id)!.actor.lookAt(enemy.actor.position)
        }
        Object.assign(this.camera, {left: (-half * w) / h, right: (half * w) / h, top: half, bottom: -half})
        this.camera.updateProjectionMatrix()
        this.camera.updateMatrixWorld()
        const phase = Math.min(1, Math.max(0, (this.elapsed - end) / 1.45))
        for (const [id, actor] of this.actors) {
            if (!actor.actor.visible || this.deaths.has(id)) continue
            if (this.winners.has(id)) {
                const jump = (phase * 2) % 1
                actor.actor.position.y += 0.46 * 4 * jump * (1 - jump)
                actor.actor.rotation.set(0, 0, 0)
                actor.cheer(Math.min(1, phase * 7, (1 - phase) * 7) * (0.88 + 0.12 * Math.sin(phase * Math.PI * 6)))
            }
            actor.getHeadPosition(this.head)
            this.head.y += 0.13
            this.head.project(this.camera)
            this.onHead(id, (1 + this.head.x) * 50, Math.max(4, (1 - this.head.y) * 50))
        }
        this.shots.render(tick)
        this.vfx.render(tick, TickRate, this.actors)
        this.renderer.render(this.scene, this.camera)
        for (const id of this.winners) this.actors.get(id)!.restorePose()
    }

    /**
     * 释放场景和渲染器.
     */
    dispose() {
        this.disposed = true
        this.session.dispose()
        musicScene.value = 'town'
        this.vfx.dispose()
        this.audio.dispose()
        this.environment.dispose()
        this.renderer.setAnimationLoop(null)
        for (const actor of this.actors.values()) actor.dispose()
        releaseMeshes(this.scene)
        this.renderer.dispose()
    }
}
