// 星标编号控制未收集提示的排序，与场景的图层顺序独立。
export function createTreasure(cast) {
  const guests = cast
    .filter((actor) => actor.star)
    .sort((a, b) => a.star - b.star)
  const remaining = new Set(guests.map((actor) => actor.id))
  return {
    collect(id) {
      return remaining.delete(id)
    },
    get total() {
      return guests.length
    },
    get found() {
      return guests.length - remaining.size
    },
    get missing() {
      return [...remaining]
    },
    get complete() {
      return remaining.size === 0
    },
  }
}
