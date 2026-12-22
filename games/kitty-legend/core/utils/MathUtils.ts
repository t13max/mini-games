/**
 * 与原版 Vector3 的单精度乘加顺序一致.
 */
export class MathUtils {
    /**
     * 计算向量长度.
     */
    static vectorLength({x, y, z}: {x: number; y: number; z: number}) {
        const f = Math.fround
        return f(Math.sqrt(f(f(f(x * x) + f(y * y)) + f(z * z))))
    }
}
