import {CombatFactionIds} from '../../../gameplay/combat/rule/CombatRuleTypes.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {CombatReportEventType} from '../../../gameplay/combat/report/CombatReportEventType.ts'
import {AttrKey} from '../../../gameplay/combat/unit/attr/AttrKey.ts'
import {SkillType} from '../../../gameplay/combat/unit/skill/SkillType.ts'
import {type Ref, computed, onUnmounted, ref} from 'vue'
import type {BattleInfo} from '../../../gameplay/contracts/DungeonContracts.ts'
import {hasModel} from '../../render/CharacterActor.ts'
import type {ProjectileTracks} from '../../../gameplay/combat/projectile/ProjectileModule.ts'
import {CombatSession} from './CombatSession.ts'
import {createCombatContext} from '../../../gameplay/combat/scenario/CombatFactory.ts'
import type {CombatSeries} from '../../../gameplay/combat/CombatSeriesManager.ts'
import {battles} from '../../../assets/battles/index.ts'
import {BattleView} from '../../render/BattleView.ts'

/**
 * 管理实时战斗与回放窗口的展示状态和资源.
 */
export function useCombatPlayback(
    props: Readonly<{battle?: BattleInfo; live?: ReturnType<CombatSeries['next']>}>,
    canvas: Ref<HTMLCanvasElement | undefined>
) {
    const error = ref('')
    const ready = ref(false)
    const paused = ref(false)
    const speed = ref(1)
    const time = ref(0)
    const isCheering = ref(false)
    const outcome = ref('')
    const selected = ref<keyof typeof battles>('duel')
    const substitutes = ref<string[]>([])
    const advanced = computed(
        () =>
            !!props.live ||
            !!props.battle ||
            battles[selected.value].Units.some(unit => 'Stage' in unit && Number(unit.Stage) > 0)
    )
    const markNames: Record<number, string> = {
        100131: '纪律',
        101131: '成长',
        101731: '穿甲',
        103531: '灵魂',
        100121: '圣盾',
        100122: '分担',
        100222: '强韧',
        100223: '免疫减益',
        100921: '狂暴',
        101112: '试炼',
        101912: '影印',
        102512: '专注',
        103412: '腐蚀'
    }
    const wave = ref(0)
    const units = ref<
        {
            templateId: number
            hasUltimate: boolean
            isSummon: boolean
            canCast: boolean
            spawned: boolean
            marks: Map<number, number>
            energy: number
            skill: string
            until: number
            id: number
            faction: number
            name: string
            x: number
            y: number
            hp: number
            max: number
            hit: string
            sequence: number
        }[]
    >([])
    const visibleUnits = computed(() => units.value.filter(unit => unit.spawned))
    const allies = computed(() =>
        visibleUnits.value.filter(unit => unit.faction === CombatFactionIds.Player && !unit.isSummon)
    )
    const isAutomatic = ref(true)
    const isLive = ref(false)
    const canControl = computed(
        () => isLive.value && ready.value && !outcome.value && !isCheering.value && !error.value
    )
    const drag = ref<{pointer: number; id: number; x: number; y: number; target?: number; hasMoved: boolean}>()
    const origin = computed(() => allies.value.find(unit => unit.id === drag.value?.id))
    const enemy = computed(() => visibleUnits.value.find(unit => unit.id === drag.value?.target))

    function roster() {
        const source = session?.source
        if (canControl.value && source && 'context' in source && !source.context.stopped) return source.context.roster
    }

    function toggleAuto() {
        const team = roster()
        if (!team) return
        team.setAutoUltimate(!isAutomatic.value)
        isAutomatic.value = team.isAutoUltimate
        for (const ally of allies.value) ally.canCast = team.canRequestUltimate(ally.id)
    }

    function cast(id: number) {
        const ally = allies.value.find(unit => unit.id === id)
        if (ally && roster()?.requestUltimate(id)) ally.canCast = false
    }

    function pointerPosition(event: PointerEvent) {
        const rect = canvas.value!.getBoundingClientRect()
        return {
            x: ((event.clientX - rect.left) * 100) / rect.width,
            y: ((event.clientY - rect.top) * 100) / rect.height
        }
    }

    function beginDrag(event: PointerEvent) {
        if (!event.isPrimary || event.button !== 0 || !roster() || !view) return
        const {x, y} = pointerPosition(event)
        const id = view.pickUnit(x, y, true)
        if (id === undefined) return
        canvas.value!.setPointerCapture(event.pointerId)
        drag.value = {pointer: event.pointerId, id, x, y, hasMoved: false}
    }

    function moveDrag(event: PointerEvent) {
        const order = drag.value
        if (!order || order.pointer !== event.pointerId || !view) return
        const {x, y} = pointerPosition(event)
        if (!order.hasMoved && Math.hypot(x - order.x, y - order.y) < 1.5) return
        Object.assign(order, {x, y, hasMoved: true, target: view.pickUnit(x, y, false)})
    }

    function cancelDrag(event: PointerEvent) {
        if (drag.value?.pointer === event.pointerId) drag.value = undefined
    }

    function endDrag(event: PointerEvent) {
        moveDrag(event)
        const order = drag.value
        if (!order || order.pointer !== event.pointerId) return
        drag.value = undefined
        const {x, y, target, id} = order
        if (!order.hasMoved || x < 0 || x > 100 || y < 0 || y > 100) return
        const point = target ?? view?.groundPoint(x, y)
        if (point != null) roster()?.directUnit(id, point)
    }

    let view: BattleView | undefined

    let session: CombatSession | undefined
    function fail(cause: unknown) {
        console.error('CombatFailed', {combatId: session?.result?.CombatId, cause})
        view?.dispose()
        view = undefined
        session?.dispose()
        ready.value = false
        error.value = cause instanceof Error ? cause.message : '战斗失败'
    }

    function toggle() {
        if (!view) return
        if (outcome.value) {
            void loadAsync(true)
        } else view.paused = paused.value = !paused.value
    }

    function skip() {
        if (!view || !ready.value) return
        view.skip()
        if (isCheering.value) outcome.value = '胜利'
        isCheering.value = false
        paused.value = false
        for (const unit of units.value) {
            unit.hit = ''
            unit.skill = ''
        }
    }

    function changeSpeed() {
        if (view) view.speed = speed.value = speed.value === 1 ? 2 : 1
    }

    async function loadAsync(shouldReplay = false) {
        const replay = shouldReplay ? session?.result : undefined
        const previous = session?.source
        view?.dispose()
        view = undefined
        ready.value = paused.value = isCheering.value = false
        drag.value = undefined
        isAutomatic.value = true
        isLive.value = false
        time.value = 0
        wave.value = 0
        error.value = outcome.value = ''
        units.value = []
        try {
            const tracks: ProjectileTracks = (replay ? previous : (props.live ?? props.battle))?.tracks ?? new Map()
            const stacks =
                (replay ? previous : (props.live ?? props.battle))?.stacks ??
                new Map<number, {buffId: number; count: number}>()
            const ultimates = new Map(
                TemplateManager.inst()
                    .tables.SkillTemplate.filter(s => s.Type === SkillType.Ultimate)
                    .map(s => [s.Id, s.Name])
            )
            const request = battles[selected.value]
            const tables = TemplateManager.inst().tables
            const source = replay
                ? {result: replay, tracks, stacks}
                : (props.live ??
                  props.battle ?? {context: createCombatContext(request, tables, tracks, stacks), tracks, stacks})
            const current = new CombatSession(source)
            session = current
            isLive.value = 'context' in source
            const syncUnits = () => {
                substitutes.value = [
                    ...new Set(current.units.filter(u => !hasModel(u.UnitTemplateId)).map(u => u.Name.split('·')[0]!))
                ]
                units.value.push(
                    ...current.units.slice(units.value.length).map(u => {
                        const presentation = current.presentation(u)
                        return {
                            templateId: u.UnitTemplateId,
                            hasUltimate: u.HasUltimate,
                            isSummon: u.IsSummon,
                            canCast: false,
                            spawned: presentation.spawnTick === 0,
                            energy: 0,
                            skill: '',
                            until: 0,
                            marks: new Map<number, number>(),
                            id: u.UnitId,
                            faction: u.FactionId,
                            name: presentation.name,
                            x: 50,
                            y: -100,
                            hp: u.InitialHp,
                            max: u.InitialHpLimit,
                            hit: '',
                            sequence: 0
                        }
                    })
                )
            }
            view = new BattleView(
                canvas.value!,
                current,
                tables,
                ultimates,
                event => {
                    if (event.EventType === CombatReportEventType.SkillCast && ultimates.has(event.SkillId)) {
                        const caster = units.value.find(u => u.id === event.SourceUnitId)!
                        caster.skill = ultimates.get(event.SkillId)!.split('/')[0]!
                        caster.until = event.Time + 1.6
                    }
                    const unit = units.value.find(u => u.id === event.TargetUnitId)
                    if (event.EventType === CombatReportEventType.WaveStarted) wave.value = event.Value
                    if (unit) {
                        if (event.EventType === CombatReportEventType.UnitSpawned) unit.spawned = true
                        // 召唤到期只发送阵亡事件, 没有扣血通知.
                        if (event.EventType === CombatReportEventType.UnitDied) unit.hp = 0
                        const stack = stacks.get(event.Sequence)
                        if (stack && markNames[stack.buffId]) unit.marks.set(stack.buffId, stack.count)
                        if (
                            event.EventType === CombatReportEventType.BuffAdded &&
                            markNames[event.BuffId] &&
                            !unit.marks.has(event.BuffId)
                        )
                            unit.marks.set(event.BuffId, 0)
                        if (event.EventType === CombatReportEventType.BuffRemoved) unit.marks.delete(event.BuffId)
                        if (event.EventType === CombatReportEventType.UnitRespawned) {
                            unit.skill = '复活'
                            unit.until = event.Time + 1.6
                            unit.hit = ''
                        }
                    }
                    if (
                        unit &&
                        event.EventType === CombatReportEventType.AttributeChanged &&
                        event.AttributeKey === AttrKey.Hp
                    )
                        unit.hp = event.NewValue
                    if (
                        unit &&
                        event.EventType === CombatReportEventType.AttributeChanged &&
                        event.AttributeKey === AttrKey.Energy
                    )
                        unit.energy = event.NewValue
                    if (
                        unit &&
                        event.EventType === CombatReportEventType.AttributeChanged &&
                        event.AttributeKey === AttrKey.HpLimit
                    )
                        unit.max = event.NewValue
                    if (unit && event.EventType === CombatReportEventType.Heal && event.Value > 0) {
                        unit.sequence = event.Sequence
                        unit.hit = '+' + event.Value.toFixed(2)
                    }
                    if (unit && event.EventType === CombatReportEventType.Damage) {
                        unit.sequence = event.Sequence
                        unit.hit = event.Missed ? '闪避' : event.Value ? '−' + event.Value.toFixed(2) : '格挡'
                    }
                    if (event.EventType === CombatReportEventType.CombatFinished)
                        if (current.result!.PlayerWon && !current.result!.Timeout) isCheering.value = true
                        else outcome.value = current.result!.Timeout ? '超时' : '落败'
                },
                seconds => {
                    const team = roster()
                    for (const ally of allies.value) ally.canCast = !!team?.canRequestUltimate(ally.id)
                    if (!team || (drag.value && !origin.value?.hp)) drag.value = undefined
                    time.value = Math.min(seconds, current.end)
                    if (isCheering.value && seconds >= current.end + 1.45) {
                        isCheering.value = false
                        outcome.value = '胜利'
                    }
                },
                syncUnits,
                cause => {
                    if (session === current) fail(cause)
                },
                (id, x, y) => {
                    const unit = units.value.find(row => row.id === id)!
                    unit.x = x
                    unit.y = y
                }
            )
            view.speed = speed.value
            await view.loadAsync(new Map(TemplateManager.inst().tables.UnitTemplate.map(row => [row.Id, row.Role])))
            if (session === current) ready.value = true
        } catch (cause) {
            fail(cause)
        }
    }
    onUnmounted(() => {
        view?.dispose()
        session = undefined
    })
    return {
        error,
        ready,
        paused,
        speed,
        time,
        outcome,
        isCheering,
        selected,
        substitutes,
        advanced,
        markNames,
        wave,
        visibleUnits,
        allies,
        isAutomatic,
        isLive,
        canControl,
        toggleAuto,
        cast,
        drag,
        origin,
        enemy,
        beginDrag,
        moveDrag,
        cancelDrag,
        endDrag,
        toggle,
        skip,
        changeSpeed,
        loadAsync
    }
}
