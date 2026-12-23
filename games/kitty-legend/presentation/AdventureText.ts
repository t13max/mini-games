import type {SettlementInfo, SweepDungeonResp} from '../gameplay/contracts/DungeonContracts.ts'
import type {RewardInfo} from '../gameplay/contracts/RewardContracts.ts'

/**
 * 网页和命令行共用的副本结算文案.
 */
export class AdventureText {
    /**
     * 按展示名称合并本次获得的奖励.
     */
    private static rewards(rewards: RewardInfo[]) {
        const totals = new Map<string, number>()
        for (const reward of rewards) {
            for (const entry of reward.entries) totals.set(entry.name, (totals.get(entry.name) ?? 0) + entry.count)
        }
        return totals.size ? '，获得 ' + [...totals].map(([name, count]) => name + ' × ' + count).join('、') : ''
    }

    /**
     * 战败时显示停止的场次, 胜利时展示首通或塔层信息.
     */
    static battle(info: SettlementInfo, won: boolean, towerLevel?: number) {
        if (!won) return '第 ' + info.battles.length + ' 场未通过'
        const title =
            towerLevel === undefined
                ? info.isFirstClear
                    ? '首次通关'
                    : '通关成功'
                : '主线第 ' + towerLevel + ' 层已通关'
        return title + this.rewards(info.rewards)
    }

    /**
     * 展示扫荡次数, 倍率与合计奖励.
     */
    static sweep(data: SweepDungeonResp, rewards: RewardInfo[]) {
        return '扫荡 ' + data.Count + ' 次，奖励倍率 ' + data.RewardMultiplier + this.rewards(rewards)
    }
}
