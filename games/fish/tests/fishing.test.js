import { test, expect } from 'vitest'
import { initialState, ponds, catchFish } from '../core/fishing.js'
test('每个鱼池按权重出鱼并扣除对应鱼饵', () => {
  expect(ponds).toHaveLength(5)
  for (const pond of ponds) {
    const state = initialState()
    state.selectedPond = pond.id
    const before = state.bait
    const { fish } = catchFish(state, () => 0)
    expect(fish).toEqual(pond.fish[0])
    expect(state.bait).toBe(before - pond.baitCost)
    expect(state.fishBasket[fish.name]).toBe(1)
  }
})
test('鱼饵不足时不改变状态', () => {
  const state = { ...initialState(), bait: 0, selectedPond: 0 }
  const saved = structuredClone(state)
  expect(catchFish(state).error).toBeTruthy()
  expect(state).toEqual(saved)
})
