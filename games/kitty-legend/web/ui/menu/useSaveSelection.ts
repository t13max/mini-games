import type {Result} from '../../../core/service/Result.ts'
import {RosterAction} from '../../../core/defines/GameplayActions.ts'
import type {RosterReq} from '../../../core/contracts/UnitContracts.ts'
import type {InventoryReq} from '../../../core/contracts/InventoryContracts.ts'
import type {DrawResp} from '../../../core/contracts/DrawContracts.ts'
import {ref, shallowRef} from 'vue'
import {transactionAsync} from '../../storage/IndexedDbStorage.ts'
import type {GameOverview, GameSession} from '../../../core/GameSession.ts'
import {withSaveAsync} from '../../storage/SaveStorage.ts'
import {content} from '../../mod/ModStorage.ts'

/**
 * 协调存档选择, 导入导出和提交后的界面刷新.
 */
export function useSaveSelection() {
    const slots = ref<string[]>([])
    const name = ref('')
    const newName = ref('')
    const recent = ref('')
    const recentKey = () => 'recent:' + (content.value?.profile ?? '')
    const current = ref<GameOverview>()
    const busy = ref(false)
    const message = ref('')
    const notice = ref('')

    const draw = shallowRef<DrawResp>()
    const gmOutput = ref('')

    const importInput = ref<HTMLInputElement>()

    /**
     * 文件读取放在 IndexedDB 事务外. 校验或写入失败时保留原槽位和选择.
     */
    async function transferAsync(action: 'import' | 'export' | 'delete') {
        if (busy.value) return
        const file = importInput.value?.files?.[0]
        if (action === 'import' && !file) return
        const slot = name.value
        if (action === 'delete' && !window.confirm('永久删除存档「' + slot + '」？此操作无法撤销。')) return
        busy.value = true
        message.value = notice.value = ''
        let refresh: string | undefined
        try {
            const json = file ? await file.text() : ''
            const result = await withSaveAsync(slot, session => {
                if (action === 'import') return session.saves.importSave({json})
                if (action === 'delete') return session.saves.delete({name: slot})
                return session.saves.exportSave()
            })
            if (!result.success) message.value = result.message
            else if (action === 'export') {
                const url = URL.createObjectURL(new Blob([result.data], {type: 'application/json'}))
                const link = document.createElement('a')
                link.href = url
                link.download = slot + '.json'
                link.click()
                window.setTimeout(() => URL.revokeObjectURL(url), 1000)
            } else refresh = action === 'import' ? result.data : ''
        } catch (cause) {
            message.value = cause instanceof Error ? cause.message : '存档操作失败'
        } finally {
            if (importInput.value) importInput.value.value = ''
            busy.value = false
        }
        if (refresh === undefined) return
        if (!refresh) await refreshAsync()
        const target = refresh || recent.value
        if (target) await loadAsync(target)
    }

    async function executeGmAsync(command: string) {
        if (busy.value || !command) return
        busy.value = true
        message.value = notice.value = gmOutput.value = ''
        try {
            const dungeons =
                content.value?.tables ?? (await import('../../../core/template/BattleTables.ts')).dungeonTables
            const response = await withSaveAsync(name.value, session => {
                const result = session.gm.execute({commandLine: command}, dungeons)
                if (!result.success) throw Error(result.message)
                const output = /^(help|h)$/i.test(command)
                    ? session.gm
                          .getCommands()
                          .map(row => row.usage + '  ' + row.description)
                          .join('\n')
                    : typeof result.data.Data === 'string'
                      ? result.data.Data
                      : JSON.stringify(result.data.Data, null, 2)
                return {summary: session.getOverview(), output}
            })
            current.value = response.summary
            gmOutput.value = response.output
        } catch (cause) {
            message.value = cause instanceof Error ? cause.message : 'GM 命令执行失败'
        } finally {
            busy.value = false
        }
    }

    async function refreshAsync() {
        current.value = undefined
        name.value = recent.value = ''
        slots.value = []
        // 主菜单和预览只读取槽位列表. 正式读档可能初始化商店, 留到玩家选档后执行.
        await updateAsync('')
    }

    async function rememberAsync() {
        if (!current.value || busy.value) return false
        busy.value = true
        try {
            const slot = current.value.name
            await transactionAsync(recentKey(), (_, put) => put(slot))
            recent.value = slot
            return true
        } catch (cause) {
            message.value = cause instanceof Error ? cause.message : '无法记录最近存档'
            return false
        } finally {
            busy.value = false
        }
    }

    function loadAsync(slot: string) {
        return updateAsync(slot, session => session.saves.load({name: slot}))
    }

    async function createAsync() {
        const slot = newName.value.trim()
        await updateAsync(slot, session =>
            session.saves.create({name: slot, seed: crypto.getRandomValues(new Int32Array(1))[0]!})
        )
        if (!message.value) newName.value = ''
    }

    function selectAsync(templateId: number) {
        return updateAsync(name.value, session => session.selectStarterUnit({templateId}))
    }

    function changeInventoryAsync(req: InventoryReq) {
        return updateAsync(name.value, session => session.inventory.changeInventory(req), true)
    }

    function changeRosterAsync(req: RosterReq) {
        return updateAsync(
            name.value,
            session => session.roster.changeRoster(req),
            true,
            req.action === RosterAction.Draw
        )
    }

    function changeShopAsync(operation: (session: GameSession) => Result<string>) {
        return updateAsync(name.value, operation, true)
    }

    async function updateAsync(
        slot: string,
        operation?: (session: GameSession) => Result<string | number> & {response?: DrawResp},
        showNotice = false,
        isDraw = false
    ) {
        if (busy.value) return
        busy.value = true
        message.value = notice.value = ''
        try {
            const last = !slot
                ? await transactionAsync(recentKey(), value => (typeof value === 'string' ? value : ''))
                : ''
            const response = await withSaveAsync(slot, session => {
                const result = operation?.(session)
                const names = session.saves.list().map(entry => entry.name)
                return {
                    names,
                    draw: isDraw && result?.success ? result.response : undefined,
                    notice: showNotice && result?.success && !isDraw ? String(result.data) : '',
                    summary: session.getOverview(),
                    failure: result && !result.success ? result.message : ''
                }
            })
            gmOutput.value = ''
            slots.value = response.names
            message.value = response.failure
            notice.value = response.notice
            draw.value = response.draw
            if (!response.failure) {
                current.value = response.summary
                name.value = response.summary?.name ?? ''
                if (!slot) recent.value = response.names.includes(last) ? last : (response.names.at(-1) ?? '')
                else if (!recent.value) recent.value = name.value
            }
        } catch (cause) {
            message.value = cause instanceof Error ? cause.message : '无法读取或保存进度'
        } finally {
            busy.value = false
        }
    }

    return {
        slots,
        name,
        newName,
        recent,
        rememberAsync,
        refreshAsync,
        current,
        busy,
        message,
        notice,
        draw,
        gmOutput,
        importInput,
        transferAsync,
        executeGmAsync,
        loadAsync,
        createAsync,
        selectAsync,
        changeInventoryAsync,
        changeRosterAsync,
        changeShopAsync
    }
}
