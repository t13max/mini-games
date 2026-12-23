# 小猫猫传奇微信小游戏开发方案

状态: 待开发. 当前优先打磨网页版. 微信端开工时以当时的网页版为准, 重新核对页面, 资源和依赖版本. 本文中的目录和命令均为规划.

## 目标与边界

微信小游戏作为第三个独立客户端, 使用 TypeScript + Three.js + 现成的 2D UI 库. 保持网页版的画面风格, 玩法数值, 交互流程和战斗表现. 触控操作按手机屏幕和安全区适配. 暂不引入 Cocos 或 Godot.

- 只新增一个客户端目录 `wechat/`. Web 和微信各自维护 render, UI 和平台接口, 禁止互相导入. 不提取顶层 render, 不为微信预改网页版.
- 共用 framework, gameplay, presentation, 配置和美术源文件. 通过 [GameBootstrap](../gameplay/GameBootstrap.ts) 启动和关闭服务, 调用相同的 Manager 和协议. 画面消费逻辑快照和战报, 不在 UI 中重算战斗或结算.
- 首版以本地单机为目标. 外部代码 Mod, 存档文件导入导出和开发者工具单独评估, 不默认承诺与 Web 对齐. 登录, 云存档, 广告和支付另行规划.

## 计划目录

相对 `games/kitty-legend/`:

```text
wechat/
├── game.ts                启动, 帧循环和前后台切换
├── game.json              微信小游戏配置
├── project.config.json    微信开发者工具配置
├── vite.config.ts         独立构建和资源清单
├── render/                微信端 Three.js 场景, 角色, 战斗和特效
├── ui/                    页面和通用组件
├── storage/               微信本地存档
└── adapter/               画布, 触控, 音频和资源加载
```

按实际需要创建目录. 复用 npm 的 three 包, 无需复制引擎源码. 首次迁移可复制 [Web 渲染实现](../web/render) 到 wechat/render 后独立改造. 微信构建只打入所需代码和资源, 不包含大厅, Vue, CLI 或 Web 构建产物. 检查忽略规则是否覆盖 wechat/dist 和本机私有配置.

## 先用英雄展示页验证技术路线

直接实现正式页面, 不另建演示工程. 选一个已有英雄, 同屏展示模型, 名称, 可滚动的头像列表和切换按钮. 支持拖动旋转, 切换角色和播放动画. 这一步通过后再批量迁移其他页面.

1. **3D 渲染**. 方案记录时 three 为 0.180.0. [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) 从 r163 起要求 WebGL 2. [微信小游戏 API 类型](https://github.com/wechat-miniprogram/minigame-api-typings/blob/master/types/wx/lib.wx.api.d.ts) 提供 webgl2 选项. 当前项目尚未通过微信真机验证. 先检查上屏画布能否创建 WebGL 2 上下文, 再验证渲染器初始化, 贴图, 骨骼动画和阴影. 若失败, 记录机型, 微信版本, 基础库和失败阶段, 再决定适配方式.
2. **环境和资源**. 对照 [CharacterView](../web/render/CharacterView.ts) 和 [BattleView](../web/render/BattleView.ts), 替换 HTMLCanvasElement, ResizeObserver 和 clientWidth 等浏览器依赖. 核对 [CharacterActor](../web/render/CharacterActor.ts) 和 [BattleEnvironment](../web/render/BattleEnvironment.ts) 的资源清单. 验证构建后的 GLB, glTF, 外部 bin 和贴图路径, 不依赖浏览器 URL 解析和网络加载行为.
3. **2D 界面**. 优先试用微信团队的 [Layout](https://github.com/wechat-miniprogram/minigame-canvas-engine), 选型尚未锁定. 由 Three.js 使用上屏画布, 尝试将离屏 Canvas 绘制的 UI 作为 CanvasTexture 在场景之后合成. 仅在内容变化时更新纹理. 检查中文清晰度, 透明边缘, 列表裁剪和滚动, 触摸命中及纹理上传耗时. UI 消费的手势不能同时旋转模型.
4. **验证成本**. 在 Android 和 iOS 真机记录首屏时间, 滚动和动画同时运行时的帧率, 内存及反复切换角色后的变化. 用首个页面的实际耗时和当时的页面清单估算剩余工作量, 不把此前讨论的时间当作交付承诺.

## 按网页版迁移

开工时从 [App.vue](../web/App.vue), [页面目录](../web/ui) 和 [样式表](../web/styles/style.css) 整理页面清单. 对照相同存档和屏幕尺寸, 逐项核对布局, 字体, 配色, 图标, 动效, 弹窗和操作反馈. 优先复用 UI 库的布局和输入能力, 只封装重复出现的游戏组件.

| 顺序 | 范围 | 验收重点 |
| --- | --- | --- |
| 1 | 主菜单, 建档, 选伙伴, 设置 | 新建和读档可用, 重启后状态一致, 异常存档保留原数据 |
| 2 | 主城, 图鉴, 英雄, 背包, 装备, 合成 | 头像和模型对应, 列表滚动, 详情弹窗, 操作后属性和消耗正确 |
| 3 | 抽卡, 商店, 布阵, 副本, 爬塔 | 奖励, 资源不足提示, 阵位和关卡状态与 Web 一致 |
| 4 | 试战, 主线战斗, 结算 | 镜头, 技能特效, 血条, 飘字, 暂停和倍速正常, 重播不重复结算 |

存档沿用 [SaveManager](../gameplay/save/SaveManager.ts) 和现有存档协议, 实现微信文件存储, 验证写入中断和回滚. 前后台切换时处理音频和帧循环, 返回时避免重复订阅或补跑后台帧. 离开页面释放独占资源. 根据实际构建体积安排分包和资源缓存.

## 测试与交付

1. 在游戏目录串行运行现有 `npm run check` 和 `npm run build`, 确认 Web 和 CLI 回归结果. 微信新增逻辑用 Vitest 覆盖. 同配置, 同请求, 同随机种子下对比结构化战报和结算结果. 参考 [测试与验证](testing.md).
2. 计划新增 `npm run wechat:build`, 输出到 `wechat/dist/`, 包含 game.js, game.json 和 project.config.json. 用微信开发者工具直接导入产物目录, 检查启动日志, 资源路径和包体. 不手改 dist.
3. 使用微信开发者工具扫码预览, 分别在 Android 和 iOS 测试建档到结算, 5v5 试战, 切后台再返回, 重启读档和反复切场景. 记录通过, 失败和未执行项. 开发者工具预览与真机结果分开记录.
4. 实施后将实际命令, 运行环境和可复用回归步骤同步到 [测试与验证](testing.md), 更新本文状态.
