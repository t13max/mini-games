import ponds from '../config/ponds.json' with { type: 'json' }
export { ponds }
export function initialState() {
  return {
    bait: 20,
    fishCaught: 0,
    fishingTimes: 0,
    playerLevel: 1,
    infiniteMode: false,
    selectedPond: null,
    fishBasket: {},
    lastDailyBait: null,
  }
}
export function catchFish(state, random = Math.random) {
  const pond = ponds[state.selectedPond]
  if (!pond) return { error: ['请先选择鱼池', '在选择鱼池标签中选择一个鱼池'] }
  if (!state.infiniteMode && state.bait < pond.baitCost)
    return { error: ['鱼饵不足！', '请获取更多鱼饵'] }
  if (!state.infiniteMode) state.bait -= pond.baitCost
  state.fishingTimes++
  const level = Math.min(10, Math.floor(state.fishingTimes / 10) + 1)
  if (level > state.playerLevel) {
    state.playerLevel = level
    if (level === 5) state.bait += 10
  }
  const total = pond.fish.reduce((sum, fish) => sum + fish.weight, 0)
  let roll = random() * total
  const fish =
    pond.fish.find((f) => (roll -= f.weight) <= 0) ?? pond.fish.at(-1)
  state.fishCaught++
  state.fishBasket[fish.name] = (state.fishBasket[fish.name] ?? 0) + 1
  return { pond, fish }
}
