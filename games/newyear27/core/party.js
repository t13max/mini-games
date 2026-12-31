/**
 * 先留时间给白霜归队, 再倒数, 依次展示愿望, 最后停在合照.
 */
export function phaseAt(elapsed, wishCount) {
  if (elapsed < 3000) return 'gather'
  if (elapsed < 6000) return Math.ceil((6000 - elapsed) / 1000)
  const index = Math.floor((elapsed - 6000) / 1800)
  return index < wishCount ? 'wish' + index : 'photo'
}

/**
 * 每段小剧场按出场顺序给出角色和台词, 第一位负责触发动作.
 */
export const STORIES = [
  [
    ['wubao', '还差一点木头!'],
    ['afan', '来了来了!'],
    ['wubao', '要不拆了重建吧?'],
    ['afan', '......'],
  ],
  [
    ['shoushou', '又炸了!'],
    ['doctor', '医疗箱来了!'],
    ['tongyao', '嗯? 放烟花了?'],
  ],
  [
    ['caimao', '又丰收啦!'],
    ['afan', '放着吧, 我来!'],
    ['caimao', '那我再种一批!'],
  ],
  [
    ['baishuang', '......'],
    ['red', '要烤烤火吗?'],
    ['baishuang', '嗯? 你刚说什么?'],
  ],
  [
    ['tongyao', '躺着也是一种贡献~'],
    ['chaos-cat', '喵~'],
    ['tongyao', '看, 它也同意.'],
  ],
  [
    ['green', '我来浇水!'],
    ['caimao', '够啦, 要变鱼塘了!'],
  ],
]
