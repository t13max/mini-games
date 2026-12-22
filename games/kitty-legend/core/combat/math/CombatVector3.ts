const f = Math.fround

/**
 * 与配置和战报共用的坐标格式.
 */
export type Position = Readonly<{X: number; Y: number; Z: number}>

/**
 * 战斗逻辑使用的三维向量. 每一步运算都保持原版的单精度舍入顺序.
 */
export class CombatVector3 implements Position {
    /**
     * X 坐标.
     */
    readonly X: number

    /**
     * Y 坐标.
     */
    readonly Y: number

    /**
     * Z 坐标.
     */
    readonly Z: number

    constructor(x = 0, y = 0, z = 0) {
        this.X = f(x)
        this.Y = f(y)
        this.Z = f(z)
    }

    /**
     * 向量长度.
     */
    get magnitude() {
        const {X, Y, Z} = this
        return f(Math.sqrt(f(f(f(X * X) + f(Y * Y)) + f(Z * Z))))
    }

    /**
     * 单位向量.
     */
    get normalized(): CombatVector3 {
        const length = this.magnitude
        return length <= f(0.000001) ? new CombatVector3() : this.divide(length)
    }

    /**
     * 将当前位置向目标移动指定距离.
     */
    static moveTowards(current: Position, target: Position, maxDistanceDelta: number): Position {
        const offset = CombatVector3.subtract(target, current)
        const distance = offset.magnitude
        return distance <= maxDistanceDelta || distance <= f(0.000001)
            ? target
            : offset.divide(distance).multiply(maxDistanceDelta).add(current)
    }

    /**
     * 向量相加.
     */
    add(other: Position) {
        return new CombatVector3(this.X + other.X, this.Y + other.Y, this.Z + other.Z)
    }

    /**
     * 向量相减.
     */
    static subtract(left: Position, right: Position) {
        return new CombatVector3(left.X - right.X, left.Y - right.Y, left.Z - right.Z)
    }

    /**
     * 向量乘以标量.
     */
    multiply(scale: number) {
        return new CombatVector3(this.X * f(scale), this.Y * f(scale), this.Z * f(scale))
    }

    /**
     * 向量除以标量.
     */
    divide(scale: number) {
        return new CombatVector3(this.X / f(scale), this.Y / f(scale), this.Z / f(scale))
    }

    /**
     * 计算 XZ 平面的距离, 不计入高度差.
     */
    static distanceXZ(left: Position, right: Position) {
        const x = f(left.X - right.X),
            z = f(left.Z - right.Z)
        return f(Math.sqrt(f(f(x * x) + f(z * z))))
    }
}
