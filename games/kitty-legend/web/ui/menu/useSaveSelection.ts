import type {FailureMessage} from '../components/failureMessage.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {PlayerManager, type GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import {SaveManager} from '../../../gameplay/save/SaveManager.ts'
import {GmManager} from '../../../gameplay/gm/GmManager.ts'
import type {Result} from '../../../gameplay/defines/Result.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'

import type {DrawResp} from '../../../gameplay/contracts/DrawContracts.ts'
import {ref, shallowRef} from 'vue'
import {transactionAsync} from '../../storage/IndexedDbStorage.ts'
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
    const message = ref<FailureMessage>('')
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
        busy.value = true
        message.value = notice.value = ''
        let refresh: string | undefined
        try {
            const json = file ? await file.text() : ''
            const result = await withSaveAsync(slot, () => {
                if (action === 'import') return SaveManager.inst().importSave({json})
                if (action === 'delete') return SaveManager.inst().delete({name: slot})
                return SaveManager.inst().exportSave()
            })
            if (!result.success) message.value = result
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
            const dungeons = TemplateManager.inst().tables
            const response = await withSaveAsync(name.value, () => {
                const result = GmManager.inst().execute({commandLine: command}, dungeons)
                if (!result.success) return result
                const output = /^(help|h)$/i.test(command)
                    ? GmManager.inst()
                          .getCommands()
                          .map(row => row.usage + '  ' + row.description)
                          .join('\n')
                    : typeof result.data.Data === 'string'
                      ? result.data.Data
                      : JSON.stringify(result.data.Data, null, 2)
                return {success: true as const, summary: PlayerManager.inst().getGameOverview(), output}
            })
            if (!response.success) {
                message.value = response
                return
            }
            current.value = response.summary
            gmOutput.value = response.output
        } catch (cause) {
            message.value =
                'Gm 指令执行失败 [' + command + '] ' + (cause instanceof Error ? cause.message : String(cause))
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
        return updateAsync(slot, () => SaveManager.inst().load({name: slot}))
    }

    async function createAsync() {
        const slot = newName.value.trim()
        await updateAsync(slot, () =>
            SaveManager.inst().create({name: slot, seed: crypto.getRandomValues(new Int32Array(1))[0]!})
        )
        if (!message.value) newName.value = ''
    }

    function selectAsync(templateId: number) {
        return updateAsync(name.value, () => PlayerManager.inst().selectStarterUnit({templateId}))
    }

    function applyOperationAsync(operation: GameOperation, shouldShowNotice = true) {
        return updateAsync(name.value, () => SaveManager.inst().mutate(operation), shouldShowNotice)
    }

    async function updateAsync(
        slot: string,
        operation?: () => Result<string | number> & {draw?: DrawResp},
        showNotice = false
    ) {
        if (busy.value) return
        busy.value = true
        message.value = notice.value = ''
        try {
            const last = !slot
                ? await transactionAsync(recentKey(), value => (typeof value === 'string' ? value : ''))
                : ''
            const response = await withSaveAsync(slot, () => {
                const result = operation?.()
                const names = SaveManager.inst()
                    .list()
                    .map(entry => entry.name)
                return {
                    names,
                    draw: result?.success ? result.draw : undefined,
                    notice: showNotice && result?.success && !result.draw ? String(result.data) : '',
                    summary: PlayerManager.inst().getGameOverview(),
                    failure: result && !result.success ? result : ''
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
        applyOperationAsync
    }
}
