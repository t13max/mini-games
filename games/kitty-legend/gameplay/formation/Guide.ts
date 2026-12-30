import type {GameOverview} from '../player/PlayerManager.ts'
import {TemplateManager} from '../template/TemplateManager.ts'
import {UnitTemplate} from '../template/Templates.ts'

type Hero = GameOverview['units'][number]

/**
 * 预设的前两位为前排. 每个位置依次列出首选角色和替补.
 */
export const LINEUPS = [
    {
        name: '新手均衡',
        slots: [
            [1001, 1003],
            [1009, 1012],
            [1025, 1026],
            [1033, 1034],
            [1044, 1042]
        ],
        tip: '前排扛伤, 游侠和法师分担物理与魔法输出. 进化后牧师能维持续航, 但单点爆发有限.'
    },
    {
        name: '穿甲连射',
        slots: [
            [1001, 1002],
            [1014, 1013],
            [1026, 1027],
            [1025, 1031],
            [1042, 1044]
        ],
        tip: '兽人蛮兵进化后提供全队穿甲, 可动人偶靠连射输出. 后排怕切入, 先保住射手.'
    },
    {
        name: '奥术群攻',
        slots: [
            [1006, 1001],
            [1004, 1003],
            [1033, 1036],
            [1037, 1039],
            [1042, 1044]
        ],
        tip: '知识守护者提升法强, 法师进化后打全体并削能. 适合密集敌阵, 高魔抗时换物理队.'
    },
    {
        name: '护盾续航',
        slots: [
            [1001, 1003],
            [1012, 1009],
            [1033, 1025],
            [1045, 1043],
            [1044, 1047]
        ],
        tip: '骑士分担伤害, 超级英雄开盾, 牧师接治疗. 核心需要进化, 超时时用输出换一个辅助.'
    },
    {
        name: '分身召唤',
        slots: [
            [1002, 1001],
            [1023, 1012],
            [1029, 1025],
            [1037, 1033],
            [1044, 1041]
        ],
        tip: '小丑和玩具士兵进化后召唤分身与小兵, 利用人数分散火力. 怕范围伤害, 缺核心时替补仅补伤害.'
    },
    {
        name: '突袭收割',
        slots: [
            [1003, 1001],
            [1021, 1009],
            [1017, 1019],
            [1025, 1028],
            [1045, 1042]
        ],
        tip: '掠夺者跳击眩晕, 游侠叠加专注放大伤害, 盗贼绕至目标背后收割. 有安全蓄力空间时可换神射手.'
    },
    {
        name: '冰霜控制',
        slots: [
            [1006, 1002],
            [1008, 1004],
            [1038, 1036],
            [1033, 1034],
            [1044, 1042]
        ],
        tip: '霜魔像普攻减速, 魔法少女进化后补控制, 法师压低敌方能量. 遇到免控时优先提高伤害.'
    },
    {
        name: '暴击爆发',
        slots: [
            [1004, 1001],
            [1014, 1009],
            [1027, 1025],
            [1026, 1028],
            [1043, 1044]
        ],
        tip: '司机进化提升暴击率, 可动人偶觉醒提升暴伤. 适合快速压血线, 对高闪避目标先补命中.'
    }
]

/**
 * 按敌阵主题列出对策, 角色顺序表示同等养成时的推荐优先级.
 */
export const COUNTERS: Record<string, {tip: string; ids: number[]; lineup: string}> = {
    高护甲: {
        tip: '用魔法伤害绕开护甲, 法师可带穿透套装.',
        ids: [1033, 1034, 1036, 1038, 1037, 1039, 1035, 1040],
        lineup: '奥术群攻'
    },
    高魔抗: {
        tip: '换物理输出, 穿甲和连射能帮助突破前排.',
        ids: [1026, 1025, 1028, 1014, 1027, 1013],
        lineup: '穿甲连射'
    },
    护盾治疗: {
        tip: '前排配合牧师稳住血线, 后排持续输出击破护盾.',
        ids: [1001, 1009, 1025, 1033, 1044],
        lineup: '新手均衡'
    },
    召唤密集: {
        tip: '用范围攻击清理小兵. 法师和游侠进化后才解锁群攻大招.',
        ids: [1033, 1025, 1013, 1016, 1030],
        lineup: '奥术群攻'
    },
    后排威胁: {
        tip: '用召唤物分散火力, 牧师治疗后排, 避免只靠单个射手.',
        ids: [1023, 1029, 1044, 1002, 1037],
        lineup: '分身召唤'
    },
    控制持续伤害: {
        tip: '超级英雄和牧师进化后可提供免控, 净化套装提升效果抵抗.',
        ids: [1045, 1044, 1037, 1047],
        lineup: '护盾续航'
    },
    高闪避: {
        tip: '优先装备鹰眼补命中. 游侠觉醒后提高命中, 连射能增加尝试次数.',
        ids: [1025, 1026, 1013],
        lineup: '穿甲连射'
    },
    暴击爆发: {
        tip: '靠减伤和护盾扛过爆发, 霜魔像的普攻还能压低敌方攻速.',
        ids: [1006, 1004, 1003, 1001, 1043, 1045],
        lineup: '冰霜控制'
    }
}

function priority(a: Hero, b: Hero) {
    return b.level - a.level || b.stage - a.stage || b.star - a.star
}

/**
 * 只从当前玩法可用的角色中补齐模板, 先保留所有首选再分配替补.
 */
export function matchLineup(slots: number[][], available: Hero[]) {
    const pool = [...available].sort((a, b) => priority(a, b) || a.id - b.id)
    const result: (Hero | undefined)[] = slots.map(() => undefined)
    for (let rank = 0; rank < Math.max(...slots.map(slot => slot.length)); rank++) {
        for (const [index, slot] of slots.entries()) {
            if (result[index]) continue
            const pos = pool.findIndex(hero => hero.templateId === slot[rank])
            if (pos >= 0) result[index] = pool.splice(pos, 1)[0]
        }
    }
    return result
}

/**
 * 排除同玩法其他队员, 按养成程度给出当前阵容的可选替换. 不直接改动队伍.
 */
export function analyzeTeam(current: GameOverview, type: number, teamIndex: number, theme: string) {
    const teams = current.teams.filter(row => row.type === type)
    const occupied = new Set(teams.filter(row => row.index !== teamIndex).flatMap(row => Object.values(row.positions)))
    const positions = teams.find(row => row.index === teamIndex)?.positions ?? {}
    const available = current.units.filter(hero => !occupied.has(hero.id))
    const members = available.filter(hero => Object.values(positions).includes(hero.id))
    const counter = Object.hasOwn(COUNTERS, theme) ? COUNTERS[theme] : undefined
    const ids = counter?.ids ?? []
    const candidates = available
        .filter(hero => ids.includes(hero.templateId))
        .sort((a, b) => priority(a, b) || ids.indexOf(a.templateId) - ids.indexOf(b.templateId) || a.id - b.id)
    const active = candidates.filter(hero => members.includes(hero))
    const incoming = candidates.find(hero => !members.includes(hero))
    const role = (hero: Hero) => TemplateManager.inst().get(UnitTemplate, hero.templateId)!.Role
    const isFront = (hero: Hero) => ['Tank', 'Warrior'].includes(role(hero))
    const front = members.filter(isFront).length
    const support = members.filter(hero => role(hero) === 'Support').length
    const mages = members.filter(hero => role(hero) === 'Mage').length
    // 优先同职责换人, 不用输出换掉仅有的前排或辅助.
    const outgoing =
        incoming &&
        members
            .filter(
                hero =>
                    !active.includes(hero) &&
                    (role(hero) === role(incoming) ||
                        ((!isFront(hero) || isFront(incoming) || front > 1) &&
                            (role(hero) !== 'Support' || support > 1)))
            )
            .sort(
                (a, b) =>
                    Number(role(a) !== role(incoming)) - Number(role(b) !== role(incoming)) ||
                    priority(b, a) ||
                    a.id - b.id
            )[0]
    return {available, members, counter, candidates, active, incoming, outgoing, front, support, mages}
}
