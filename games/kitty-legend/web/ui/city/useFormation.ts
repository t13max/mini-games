import {computed, reactive, ref, watch, type Ref} from 'vue'
import {dungeonName} from '../dungeon/dungeonDisplay.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {FormationManager} from '../../../gameplay/formation/FormationManager.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'

/**
 * 共享阵位选择, 队伍占用检查和自动保存. 玩法和队伍由各自页面指定.
 */
export function useFormation(
    current: Readonly<Ref<GameOverview>>,
    type: Readonly<Ref<number>>,
    teamIndex: Ref<number>,
    save: (operation: GameOperation) => void
) {
    const tables = TemplateManager.inst().tables
    const active = ref(0)
    const dragged = ref<number>()
    const team = computed(() =>
        current.value.teams.find(row => row.type === type.value && row.index === teamIndex.value)
    )
    const positions = computed(() => {
        const size = tables.FormationTemplate.find(row => row.Type === type.value)!.MaxUnits
        return Array.from({length: size}, (_, i) => team.value?.positions[i] ?? 0)
    })
    const members = computed(() => positions.value.map(id => current.value.units.find(hero => hero.id === id)))
    const power = computed(() => members.value.reduce((sum, hero) => sum + (hero?.power ?? 0), 0))
    watch([type, teamIndex], () => {
        active.value = 0
        dragged.value = undefined
    })

    const isImporting = ref(false)
    const modes = tables.FormationTemplate.map(row => ({
        id: row.Type,
        name: dungeonName(row.Type, tables.DungeonTemplate)
    }))
    const sources = computed(() =>
        current.value.teams.filter(row => row.type !== type.value && Object.values(row.positions).some(Boolean))
    )
    const choices = computed(() =>
        current.value.units.map(hero => {
            const owner = assigned(hero.id)
            return {hero, owner, isOccupied: owner !== undefined && owner !== teamIndex.value}
        })
    )
    function hasConflict(source: GameOverview['teams'][number]) {
        return Object.entries(source.positions).some(
            ([slot, id]) =>
                id && (Number(slot) >= positions.value.length || (assigned(id) && assigned(id) !== teamIndex.value))
        )
    }
    function importTeam(source: GameOverview['teams'][number]) {
        saveTeam(positions.value.map((_, index) => source.positions[index] ?? 0))
        isImporting.value = false
    }
    function assigned(id: number) {
        if (positions.value.includes(id)) return teamIndex.value
        return current.value.teams.find(
            row => row.type === type.value && row.index !== teamIndex.value && Object.values(row.positions).includes(id)
        )?.index
    }
    function place(id: number, slot: number) {
        const owner = id && assigned(id)
        if (owner && owner !== teamIndex.value) return
        const next = [...positions.value]
        const from = next.indexOf(id)
        if (id && from >= 0) next[from] = next[slot]!
        next[slot] = id
        dragged.value = undefined
        saveTeam(next)
    }
    function selectHero(id: number) {
        const slot = positions.value.indexOf(id)
        if (slot >= 0) place(0, slot)
        else {
            const empty = positions.value.findIndex((value, index) => !value && index !== active.value)
            place(id, active.value)
            if (empty >= 0) active.value = empty
        }
    }
    function recommend() {
        const req = {type: type.value, teamIndex: teamIndex.value}
        save(() => FormationManager.inst().recommend(req))
    }
    function saveTeam(next: number[]) {
        const entries = next.flatMap((id, slot) => (id ? [[slot, id]] : []))
        const req = {type: type.value, teamIndex: teamIndex.value, positions: Object.fromEntries(entries)}
        save(() => FormationManager.inst().set(req))
    }
    return reactive({
        type,
        saveTeam,
        current,
        teamIndex,
        active,
        dragged,
        members,
        power,
        modes,
        sources,
        isImporting,
        hasConflict,
        importTeam,
        recommend,
        choices,
        place,
        selectHero
    })
}
