/**
 * 施法提示期间可能已经重新获得能量, 等提示结束后再显示新积累的蓝条.
 */
export function isEnergyVisible(unit: {hasUltimate: boolean; energy: number; until: number}, time: number) {
    return unit.hasUltimate && unit.energy > 0 && time >= unit.until
}
