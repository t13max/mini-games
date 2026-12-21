# 兽兽生日快乐

入口为 `games/shoushou26/web/index.html`，沿用原来的 /mini-games/shoushou26.html。通过仓库根目录的 `npm run dev` 预览。

| 想改的内容 | 文件 |
| --- | --- |
| 人物、异常物、蛋糕与道具 | `assets/actors/<id>.webp` |
| 横屏、竖屏背景 | `assets/backgrounds/bg.webp`、`portrait.webp` |
| 台词、位置、星标顺序、蜡烛位置 | `config/actors.json` |
| 礼物内的生日信 | `config/letter.html` |
| 生日歌 | `config/music.json`，每个音符为 [相对基准音的半音数, 拍数] |
| 收集与完成判定 | `core/treasure.js` |
| 页面结构与样式 | `web/scene.html`、`web/style.css` |
| 点击、拖动、临时换图 | `web/scene.js`、`web/sprite.js` |
| 许愿、拆礼物和交互绑定 | `web/main.js` |
| 烟花、星光及音乐播放 | `web/effects.js`、`web/music.js` |

角色数组从后景排到前景。wide 与 tall 分别是横竖屏的 [中心横坐标百分比, 中心纵坐标百分比, 宽度百分比]。star 表示寻宝提示顺序，不带 star 的道具不参与计数。图片文件名与 id 一致，建议保留透明边缘以支持点击穿透。页面上的换图只影响当前会话。
