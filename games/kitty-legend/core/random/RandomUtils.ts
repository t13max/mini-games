interface RandomState {
    Seed: number

    RandomCount: number
}

const MULTIPLIER = 6364136223846793005n
const INCREMENT = 1442695040888963407n

/**
 * 提供按种子和调用次数恢复的独立 PCG32 随机序列.
 * 恢复位置按底层取数次数计算, 包括拒绝采样中丢弃的值.
 */
export class RandomUtils {

    private static readonly sources = new WeakMap<RandomState, RandomUtils>()

    private bound?: RandomState

    private readonly seed: number

    /**
     * 随当前存档恢复全局随机源. 隔离事务和不同存档各自推进, GM 修改种子后重新绑定.
     */
    static forSave(save: RandomState) {
        const source = this.sources.get(save)
        if (source && source.seed === save.Seed && source.count === save.RandomCount) return source
        if (source) source.bound = undefined
        const random = new RandomUtils(save.Seed, save.RandomCount)
        random.bound = save
        this.sources.set(save, random)
        return random
    }

    private state = 0n

    private rawCount: number

    /**
     * 已经生成底层随机数的次数.
     */
    get count(): number {
        return this.rawCount
    }

    /**
     * 使用指定种子和调用次数创建独立随机源.
     */
    constructor(seed: number, count = 0) {
        if ((seed | 0) !== seed) throw new RangeError('seed 必须为 int32')
        if ((count | 0) !== count || count < 0) throw new RangeError('count 必须为非负 int32')
        this.seed = seed
        this.nextUIntRaw()
        this.state += BigInt(seed >>> 0)
        this.nextUIntRaw()
        // 以二进制分解步数, 合并 PCG 的线性状态变换, 读档无需重放全部历史抽取.
        let multiplier = MULTIPLIER
        let increment = INCREMENT
        for (let steps = count; steps > 0; steps >>>= 1) {
            if (steps & 1) this.state = BigInt.asUintN(64, multiplier * this.state + increment)
            increment = BigInt.asUintN(64, (multiplier + 1n) * increment)
            multiplier = BigInt.asUintN(64, multiplier * multiplier)
        }
        this.rawCount = count
    }

    /**
     * 返回大于等于 0 且小于上限的整数.
     */
    next(maxExclusive: number): number

    /**
     * 返回大于等于下限且小于上限的整数.
     */
    next(minInclusive: number, maxExclusive: number): number

    /**
     * 在指定范围内返回伪随机整数, 不包含上界.
     */
    next(first: number, second?: number): number {
        const minInclusive = second === undefined ? 0 : first
        const maxExclusive = second ?? first
        const bound = maxExclusive - minInclusive
        if (
            (minInclusive | 0) !== minInclusive ||
            (maxExclusive | 0) !== maxExclusive ||
            bound <= 0 ||
            bound > 0x7fffffff
        ) {
            throw new RangeError('随机区间无效')
        }
        const threshold = (-bound >>> 0) % bound
        let value: number
        do {
            value = this.nextUInt()
        } while (value < threshold)
        return minInclusive + (value % bound)
    }

    /**
     * 返回大于等于 0 且小于 1 的双精度数.
     */
    nextDouble(): number {
        // 乘法保留高 32 位, JS 位移会把 53 位结果截断.
        const value = this.nextUInt() * 2 ** 21 + (this.nextUInt() & 0x1fffff)
        return value / 2 ** 53
    }

    private nextUInt(): number {
        if (this.rawCount >= 0x7fffffff) throw new RangeError('随机计数超出范围')
        this.rawCount++
        if (this.bound) this.bound.RandomCount = this.rawCount
        return this.nextUIntRaw()
    }

    private nextUIntRaw(): number {
        const oldState = this.state
        this.state = BigInt.asUintN(64, oldState * MULTIPLIER + INCREMENT)
        const xorShifted = Number(((oldState >> 18n) ^ oldState) >> 27n)
        const rotation = Number(oldState >> 59n)
        return ((xorShifted >>> rotation) | (xorShifted << (-rotation & 31))) >>> 0
    }
}
