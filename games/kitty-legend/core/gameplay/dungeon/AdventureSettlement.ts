import {gameplay} from '../../service/GameplayService.ts'
import type {SaveData} from '../../data/Datas.ts'
import type {GameTables} from '../../template/GameTables.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import type {RewardInfo} from '../../contracts/RewardContracts.ts'
import type {AdventureResp} from '../../contracts/DungeonContracts.ts'

/**
 * 结算前校验全部奖励配置.
 */
export function validateRewardData(save: SaveData, game: GameTables, ids: number[]) {
    for (const id of ids) {
        if (!id) continue
        const result = gameplay(save, game, RewardManager).preview({rewardId: id})
        if (!result.success) return result
    }
}

/**
 * 发放奖励并汇总本次冒险结果.
 */
export function complete(
    save: SaveData,
    game: GameTables,
    ids: number[],
    times: number,
    message: string,
    series: Omit<AdventureResp, 'message'> = {battles: [], won: true, duration: 0}
) {
    const rewards: RewardInfo[] = []
    const totals = new Map<string, number>()
    const payable = ids.filter(Boolean)
    for (let i = 0; payable.length && i < times; i++) {
        for (const id of payable) {
            const result = gameplay(save, game, RewardManager).receive({rewardId: id})
            if (!result.success) return result
            rewards.push(result.reward!)
            for (const entry of result.reward!.entries) {
                totals.set(entry.name, (totals.get(entry.name) ?? 0) + entry.count)
            }
        }
    }
    if (totals.size) message += '，获得 ' + [...totals].map(([name, count]) => name + ' × ' + count).join('、')
    return {success: true as const, data: {...series, message}, rewards}
}
