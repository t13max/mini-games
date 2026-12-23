import {expect, it} from 'vitest'
import {BtNode} from '../framework/bt/BtNode.ts'
import {BtStatus} from '../framework/bt/BtStatus.ts'
import {CooldownTick} from '../framework/bt/CooldownTick.ts'
import {Inverter} from '../framework/bt/Inverter.ts'
import {Parallel, ParallelPolicy} from '../framework/bt/Parallel.ts'
import {Repeater} from '../framework/bt/Repeater.ts'
import {Sequence} from '../framework/bt/Sequence.ts'
import {Selector} from '../framework/bt/Selector.ts'

const {Success, Failure, Running} = BtStatus
const running = BtNode.act(() => Running)
const fail = BtNode.cond(() => false)

it('每帧从根节点重新检查条件, 运行中的节点阻止后续动作', () => {
    let count = 0
    const root = new Selector(
        new Sequence(
            BtNode.cond(ctx => ctx.tick > 0),
            running
        ),
        BtNode.act(() => {
            count++
        })
    )
    expect(root.tick({tick: 1})).toBe(Running)
    expect(root.tick({tick: 0})).toBe(Success)
    expect(count).toBe(1)
})

it('并行汇总不短路, 反转不改变运行中的节点', () => {
    let calls = 0
    const success = BtNode.act(() => {
        calls++
    })
    const ctx = {tick: 0}
    expect(new Parallel(fail, running, success).tick(ctx)).toBe(Failure)
    expect(new Parallel(ParallelPolicy.RequireOne, success, fail, success).tick(ctx)).toBe(Success)
    expect(calls).toBe(3)
    expect(new Parallel(running, success).tick(ctx)).toBe(Running)
    expect(new Inverter(running).tick(ctx)).toBe(Running)
    expect(new Inverter(fail).tick(ctx)).toBe(Success)
})

it('重复节点保留有限次数, 失败中止和无限模式每帧一次语义', () => {
    let calls = 0
    const action = BtNode.act(() => {
        calls++
        return Failure
    })
    const ctx = {tick: 0}
    expect(new Repeater(3, action).tick(ctx)).toBe(Success)
    expect(new Repeater(3, action, true).tick(ctx)).toBe(Failure)
    expect(new Repeater(-1, action).tick(ctx)).toBe(Running)
    expect(calls).toBe(5)
})

it('每个单位独立冷却, 只在子节点成功时重置计时', () => {
    const action = BtNode.act(ctx => (ctx.tick ? Success : Running))
    const node = new CooldownTick(3, action)
    expect(node.tick({tick: 0})).toBe(Running)
    expect(node.tick({tick: 1})).toBe(Success)
    expect(node.tick({tick: 3})).toBe(Failure)
    expect(new CooldownTick(3, action).tick({tick: 3})).toBe(Success)
    expect(node.tick({tick: 4})).toBe(Success)
    node.reset()
    expect(node.tick({tick: 4})).toBe(Success)
})
