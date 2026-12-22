import {catalogTables} from '../../../core/template/CatalogTables.ts'
import {CombatFactionIds} from '../../../core/combat/rule/CombatRuleTypes.ts'
import {CombatReportEventType} from '../../../core/combat/report/CombatReportEventType.ts'
import {AttrKey} from '../../../core/combat/unit/attr/AttrKey.ts'
import {SkillType} from '../../../core/combat/unit/skill/SkillType.ts'
import {type Ref, computed, onUnmounted, ref} from 'vue'
import type {BattleInfo} from '../../../core/contracts/DungeonContracts.ts'
import {hasModel} from '../../render/CharacterActor.ts'
import type {ProjectileTracks} from '../../../core/combat/ProjectileModule.ts'
import {defaults, describeEquipment, prepareTraining} from '../../../core/combat/CombatScenario.ts'
import {CombatManager} from '../../../core/combat/CombatManager.ts'
import {battles} from '../../../tools/battles/index.ts'
import {content} from '../../mod/ModStorage.ts'
import {BattleView} from '../../render/BattleView.ts'

/**
 * 为每个战斗窗口维护独立的回放时钟, 战报展示状态和渲染资源.
 */
export function useCombatPlayback(
    props: Readonly<{battle?: BattleInfo; loadout?: Parameters<typeof prepareTraining>[0]}>,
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
    const equipment = ref<string[]>([])
    const substitutes = ref<string[]>([])
    const advanced = computed(() =>
        props.battle
            ? true
            : props.loadout
              ? ('members' in props.loadout ? props.loadout.members : [props.loadout]).some(
                    member => member.hero.Stage > 0
                )
              : battles[selected.value].Units.some(unit => 'Stage' in unit && Number(unit.Stage) > 0)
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
            spawned: boolean
            initial: boolean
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
            initialMax: number
            max: number
            hit: string
            sequence: number
        }[]
    >([])
    const visibleUnits = computed(() => units.value.filter(unit => unit.spawned))
    const teams = computed(() =>
        [...new Set(units.value.map(unit => unit.faction))]
            .sort((a, b) => a - b)
            .map(faction => {
                const members = units.value.filter(u => u.faction === faction && u.spawned)
                const alive = members.filter(u => u.hp > 0).length
                const name =
                    faction === CombatFactionIds.Player
                        ? '我方'
                        : faction === CombatFactionIds.Enemy
                          ? '敌方'
                          : '阵营 ' + faction
                return {
                    faction,
                    members,
                    label: members.length === 1 ? members[0]!.name : name + '  ' + alive + ' / ' + members.length,
                    hp: members.reduce((sum, u) => sum + u.hp, 0),
                    max: members.reduce((sum, u) => sum + u.max, 0)
                }
            })
    )
    let view: BattleView | undefined

    function toggle() {
        if (!view) return
        if (outcome.value) {
            outcome.value = ''
            wave.value = 0
            for (const u of units.value) {
                u.spawned = u.initial
                u.hp = u.max = u.initialMax
                u.hit = ''
                u.marks.clear()
                u.energy = 0
                u.skill = ''
                u.until = 0
            }
            time.value = 0
            view.restart()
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

    async function loadAsync() {
        view?.dispose()
        view = undefined
        ready.value = paused.value = isCheering.value = false
        time.value = 0
        wave.value = 0
        error.value = outcome.value = ''
        units.value = []
        equipment.value = []
        try {
            const tracks: ProjectileTracks = props.battle?.tracks ?? new Map()
            const stacks = props.battle?.stacks ?? new Map<number, {buffId: number; count: number}>()
            const ultimates = new Map(
                (content.value?.tables.SkillTemplate ?? catalogTables.SkillTemplate)
                    .filter(s => s.Type === SkillType.Ultimate)
                    .map(s => [s.Id, s.Name])
            )
            const training = props.loadout && prepareTraining(props.loadout, content.value?.tables)
            const request = training?.request ?? battles[selected.value]
            const tables = training?.tables ?? content.value?.tables
            const result =
                props.battle?.result ?? CombatManager.inst().runScenarioToEnd(request, tables, tracks, stacks)
            equipment.value = props.battle?.equipment ?? describeEquipment(request, tables)
            substitutes.value = [
                ...new Set(result.Report.Units.filter(u => !hasModel(u.UnitTemplateId)).map(u => u.Name.split('·')[0]!))
            ]
            const arrivals = new Set(
                result.Report.Entries.filter(e => e.EventType === CombatReportEventType.UnitSpawned).map(
                    e => e.TargetUnitId
                )
            )
            units.value = result.Report.Units.map(u => ({
                spawned: !arrivals.has(u.UnitId),
                initial: !arrivals.has(u.UnitId),
                energy: 0,
                skill: '',
                until: 0,
                marks: new Map<number, number>(),
                id: u.UnitId,
                faction: u.FactionId,
                name: u.Name,
                x: 50,
                y: -100,
                hp: u.InitialHp,
                initialMax: u.InitialHpLimit,
                max: u.InitialHpLimit,
                hit: '',
                sequence: 0
            }))
            view = new BattleView(
                canvas.value!,
                result,
                tracks,
                tables ?? defaults,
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
                        if (result.PlayerWon && !result.Timeout) isCheering.value = true
                        else outcome.value = result.Timeout ? '超时' : '落败'
                },
                seconds => {
                    time.value = Math.min(seconds, result.TickCount / result.Report.TickRate)
                    if (isCheering.value && seconds >= result.TickCount / result.Report.TickRate + 1.45) {
                        isCheering.value = false
                        outcome.value = '胜利'
                    }
                },
                (id, x, y) => {
                    const unit = units.value.find(row => row.id === id)!
                    unit.x = x
                    unit.y = y
                }
            )
            view.speed = speed.value
            await view.loadAsync(
                new Map(
                    (content.value?.tables.UnitTemplate ?? catalogTables.UnitTemplate).map(row => [row.Id, row.Role])
                )
            )
            ready.value = true
        } catch (cause) {
            view?.dispose()
            view = undefined
            error.value = cause instanceof Error ? cause.message : '试战加载失败'
        }
    }
    onUnmounted(() => view?.dispose())
    return {
        error,
        ready,
        paused,
        speed,
        time,
        outcome,
        isCheering,
        selected,
        equipment,
        substitutes,
        advanced,
        markNames,
        wave,
        visibleUnits,
        teams,
        toggle,
        skip,
        changeSpeed,
        loadAsync
    }
}
