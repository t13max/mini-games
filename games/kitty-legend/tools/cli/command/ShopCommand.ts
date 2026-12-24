import {getVanillaTables} from '../../../gameplay/template/TemplateManager.ts'
import {PlayerManager} from '../../../gameplay/player/PlayerManager.ts'
import {RechargeManager} from '../../../gameplay/shop/RechargeManager.ts'
import {GiftPackManager} from '../../../gameplay/shop/GiftPackManager.ts'
import {SaveManager} from '../../../gameplay/save/SaveManager.ts'
import {RewardManager} from '../../../gameplay/reward/RewardManager.ts'
import {DailyManager} from '../../../gameplay/daily/DailyManager.ts'
import type {SignInResp} from '../../../gameplay/contracts/DailyContracts.ts'
import type {PurchaseGiftPackResp, RechargeResp} from '../../../gameplay/contracts/PurchaseContracts.ts'
import type {RewardResp} from '../../../gameplay/contracts/RewardContracts.ts'
import type {ErrorCode} from '../../../gameplay/defines/ErrorCode.ts'
import type {Result} from '../../../gameplay/defines/Result.ts'
import type {Tables} from '../../../gameplay/template/Templates.ts'
import {ShopManager} from '../../../gameplay/shop/ShopManager.ts'

/**
 * 商店, 签到及奖励命令. 简写沿用原版 CLI.
 */
export function shopCommand(
    command: string,

    reject: (message: string, errorCode?: ErrorCode) => string,
    tables: Tables = getVanillaTables(),
    json = false
) {
    const [group, verb = 'show', arg, ...extra] = command.split(' ')
    if (/^(catalog|cat) (gift|gft|recharge|rcg)$/.test(command)) {
        const catalog = ShopManager.inst().getPurchaseCatalog(tables)
        const rows =
            verb === 'gift' || verb === 'gft'
                ? catalog.gifts.map(
                      row => row.id + '  ' + row.name + '  ' + row.cost + ' ' + row.currency + '  ' + row.reward
                  )
                : catalog.recharges.map(row => row.id + '  模拟 ' + row.price + ' 元  ' + row.reward)
        return rows.join('\n') || '暂无商品'
    }
    if (
        !group ||
        ![
            'gift',
            'gft',
            'recharge',
            'rcg',
            'player',
            'ply',
            'orders',
            'shop',
            'shp',
            'reward',
            'rwd',
            'daily',
            'day'
        ].includes(group)
    )
        return
    const current = PlayerManager.inst().getGameOverview()
    if (!current) return reject('请先创建或加载存档')
    const invalid = () => reject('参数无效, 输入 help 查看用法')
    if (extra.length || (arg !== undefined && !/^\d+$/.test(arg))) return invalid()
    const show = !arg && ['show', 'sh'].includes(verb)
    function resultText(
        result: Result<string> & {response?: SignInResp | PurchaseGiftPackResp | RechargeResp | RewardResp}
    ) {
        if (!result.success) return reject(result.message, result.errorCode)
        return json && result.response !== undefined ? JSON.stringify(result.response) : result.data
    }
    if (group === 'player' || group === 'ply') {
        if (!show) return invalid()
        return current.selected ? '已领取开局角色 #' + current.starterUnitId : '待选角'
    }
    if (group === 'orders') {
        if (!show) return invalid()
        return (
            current.orders
                .map(
                    row =>
                        '#' +
                        row.orderId +
                        (row.type === 'gift' ? '  礼包 ' : '  模拟充值 ') +
                        row.id +
                        '  ' +
                        new Date(row.createAt * 1000).toISOString()
                )
                .join('\n') || '暂无订单'
        )
    }
    if (['gift', 'gft', 'recharge', 'rcg'].includes(group)) {
        if (verb !== 'buy' || !arg) return invalid()
        const id = Number(arg)
        return resultText(
            group === 'gift' || group === 'gft'
                ? SaveManager.inst().mutate(now => GiftPackManager.inst().purchase({giftPackId: id}, now))
                : SaveManager.inst().mutate(now => RechargeManager.inst().purchase({rechargeId: id}, now))
        )
    }
    if (group === 'reward' || group === 'rwd') {
        if (!arg || !['preview', 'pre', 'receive', 'get'].includes(verb)) return invalid()
        return resultText(
            SaveManager.inst().mutate(() =>
                RewardManager.inst().resolveReward({rewardId: Number(arg), receive: ['receive', 'get'].includes(verb)})
            )
        )
    }
    if (group === 'daily' || group === 'day') {
        if (arg) return invalid()
        if (show)
            return (
                '第 ' +
                current.day +
                ' 天  体力 ' +
                current.stamina +
                '  ' +
                (current.signed ? '已签到' : (current.signReward ?? '今日无签到奖励'))
            )
        if (['sign', 'sig'].includes(verb))
            return resultText(SaveManager.inst().mutate(() => DailyManager.inst().signIn()))
        if (['next', 'nxt'].includes(verb))
            return resultText(SaveManager.inst().mutate(() => DailyManager.inst().advanceDay()))
        return invalid()
    }
    if (show) {
        const refresh = current.refreshCost === undefined ? '已达上限' : current.refreshCost + ' ' + current.currency
        return [
            '刷新 ' + current.refreshCount + '/' + current.refreshLimit + '  下次 ' + refresh,
            ...current.products.map(
                p =>
                    p.slot +
                    '  ' +
                    p.name +
                    ' × ' +
                    p.count +
                    '  ' +
                    p.priceRate / 100 +
                    '%  ' +
                    p.cost +
                    ' ' +
                    p.currency +
                    '  今日 ' +
                    p.bought +
                    '/' +
                    p.limit +
                    (p.locked ? ' 未解锁' : '')
            )
        ].join('\n')
    }
    if (verb === 'buy' && arg)
        return resultText(SaveManager.inst().mutate(() => ShopManager.inst().buy({index: Number(arg)})))
    if (!arg && ['refresh', 'ref'].includes(verb))
        return resultText(SaveManager.inst().mutate(() => ShopManager.inst().refresh()))
    return invalid()
}
