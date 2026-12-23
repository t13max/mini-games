import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {DungeonTemplate} from '../../../gameplay/template/Templates.ts'
const LABELS: Record<string, string> = {coin: '金币', exp: '经验', material: '材料', equip: '装备', accessory: '饰品'}

/**
 * 副本选择和阵容导入使用相同的玩法名称.
 */
export function dungeonName(type: number, rows: readonly DungeonTemplate[]) {
    if (type === 100) return '主线塔'
    const row = rows.find(entry => entry.Type === type)
    return (row && LABELS[row.Desc.split(' ')[0]!]) ?? '玩法 ' + type
}

/**
 * 挑战入口和战前布阵定位到相同的空队伍.
 */
export function firstEmptyTeam(teams: GameOverview['teams'], dungeon: DungeonTemplate) {
    for (let index = 1; index <= dungeon.BattleCount; index++) {
        if (
            !teams.some(
                team =>
                    team.type === dungeon.Type && team.index === index && Object.values(team.positions).some(Boolean)
            )
        )
            return index
    }
}
