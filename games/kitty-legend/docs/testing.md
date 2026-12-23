# 测试与验证

## 验证原则

根据修改风险选择验证范围, 但不能跳过受影响项目的编译. 测试结论必须区分已通过, 已失败和未执行.

新增验证方法或可复用回归场景时, 同步更新本文档, 沉淀验证知识.

## 当前入口

从 games/kitty-legend 目录执行. CLI 通过 tsx 直接运行. 先运行 npm run check 执行 ESLint, 类型检查和 Vitest 回归. 涉及构建或跨端存档时, 按顺序执行以下命令.

~~~bash
npm run format:check
npm run tables:check
npm run check
npm run build
npm run check:interop
~~~

最后一条使用本机 Chrome, 通过临时目录验证 CLI 与网页之间的存档互通. 大厅预览检查在仓库根目录运行 npm run build:web 和 npm run kitty:preview-check. 只验证主菜单, 建档, 刷新续选, 多存档续玩, 主城, 开发工具, 养成, 装备, 商店, 副本回放和 Mod 切换时, 运行 npm run kitty:preview-check -- --ui-only.

## 业务验证

使用 `npm run cli -- <命令>` 调用受影响的实际 Command. 测试至少包含:

- 正常成功.
- 可预期的业务拒绝和对应 `ErrorCode`.
- 边界输入.
- 修改持久化状态后的保存与重新加载.
- 内部异常时不提交部分状态.

CLI 的完整命令说明位于 [游戏说明](../README.md), 独立运行时省略大厅的 kitty-legend 参数.

## 战斗验证

使用固定输入和 seed 运行独立战斗:

```bash
npm run cli -- combat run duel
```

指定战斗文件:

```bash
npm run cli -- combat run tools/battles/unity/battle-01-roster.json full
```

战斗逻辑修改需要重复运行相同输入, 比较战斗结果和结构化 JSON 战报. 新的回归场景应作为可复现战斗配置保存, 本地生成的 reports 不提交.

### 机制回归

运行全部可复用机制用例:

```bash
npm run cli -- combat verify all
```

运行单个用例:

```bash
npm run cli -- combat verify tools/battles/unity/mechanisms/mechanism-06-hoarder-stack-execute.json
```

`mechanism-07-attack-effect-repeat.json` 验证鬼刀每N次真实普攻额外结算1次攻击特效, 普攻本体不重复, 鬼刀自身不递归, 其他攻击特效可以参与额外结算.

机制用例使用独立包装结构:

- `Scenario`: 标准 `RunScenarioCombatReq`, 不改变正常战斗 JSON.
- `SetupBuffs`: 在战斗准备完成后, 战斗开始前挂载测试 Buff. 单位索引按 `Scenario.Units` 从 0 开始.
- `Expectations`: 按事件类型, 单位索引, SkillId, ImpactId, BuffId, 伤害类型, 属性和值域过滤结构化战报.

测试专用配置位于 `tools/battles/unity/fixtures/tables`, 只由 `combat verify` 叠加加载, 不进入 Vanilla Excel 或运行时 JSON. 每个用例固定 seed 并运行两次, 完整结果不一致时确定性验证失败.

输出位于 `tools/battles/reports`:

- `mechanism-test-report.md`: 汇总结果和每条断言的第一条证据.
- `<用例>.result.json`: 完整结构化战报.
- `<用例>.report.txt`: Full 模式中文文本战报.

`reports` 是本地生成目录并已加入 `.gitignore`.

### 角色重做回归

`tools/battles/unity/battle-09-first-unit-rework.json` 使用固定 seed `41909`, 同时覆盖忍者影印, 游侠专注, 法师奥术观察, 女巫单层诅咒刷新与减益扩散, 帮手们开场及破盾礼物和农夫们受伤播种. 重复运行后应产生完全相同的结果和结构化战报.

`tools/battles/unity/battle-10-second-unit-rework.json` 使用固定 seed `51026`, 同时覆盖骑士圣盾分担与破盾强化, 生存主义者残血护盾与破盾治疗, 4-GTN热量, 太空游侠星印, 主角一次性生命阈值印记与团队生命补齐, 超级英雄大伤保护与救援护盾. 重复运行后应产生完全相同的结果和结构化战报.

`tools/battles/unity/battle-11-third-unit-rework.json` 使用固定 seed `61138`, 同时覆盖怪物吞食成长, 机器人其他友方能量下降充能, 骷髅小兵试炼与死亡诅咒, 穴居人距离狩猎, 骷髅法师腐蚀兑现, 魔法少女星光弹跳, 电子动画玩偶音符终曲和徒步旅行者击杀助攻补给分发. 重复运行后应产生完全相同的结果和结构化战报.

`tools/battles/unity/battle-12-fifth-unit-rework.json` 使用固定 seed `71325`, 同时覆盖戈莱姆两层生命阈值石甲, 圣骑士平A治疗与治疗守护, 霜魔像霜痕引爆和护盾破裂冻结. 重复运行后应产生完全相同的结果和结构化战报.

## 配置验证

配置修改必须先从 Excel 重新导出, 确认导出过程无错误, 再运行依赖该配置的 CLI 或战斗路径. 具体流程见 [配置表工作流](table.md).

### 星辉升星回归

Vitest 回归 使用初始 3 星角色覆盖以下路径:

- 重复角色按初始星级转换星辉, 升星后转换率不变.
- 3 升 4, 4 升 5, 5 升 6 分别消耗 3, 9, 27 星辉.
- 星辉不足, 非法转换数量, 6 星继续升星和重复角色耗尽均返回稳定业务错误.
- 同一重复角色只能用于命座或转换星辉中的一种用途.

### 固定敌阵与多队布阵回归

Vitest 回归 覆盖以下路径:

- 同一存档重复查看相同副本时敌阵不变.
- 相同存档 Seed 下, 敌阵不受副本查看顺序影响.
- 不同存档 Seed 可以产生不同敌阵.
- 连续战斗主题不重复, 1 到 3 队需求与副本层级一致.
- 同一角色不能重复编入多支队伍.
- 存档版本 4 可以完整序列化固定敌阵, 多队布阵和商店主动刷新次数.

### 开局十连与玩法门槛回归

Vitest 回归 覆盖以下路径:

- 开局只能自选一次 4 星角色, 并发放 10 张召唤券和 100 经验胶囊.
- 常驻卡池前 10 抽不会获得已经拥有的角色, 自选加十连形成 11 名不同角色.
- 召唤券不足时不会静默消耗钻石, 只有请求明确允许后才使用钻石替代.
- 主线每层只保留两个战斗节点, 不存在空奖励跳层节点.
- 资源副本在主线门槛前返回 `NotUnlocked`, 达到门槛后可以正常挑战.
- 副本进度的最高解锁层只显示已经满足主线门槛且实际可挑战的层数.

### 商店主动刷新回归

Vitest 回归 覆盖以下路径:

- 每日自动刷新免费, 不增加主动刷新次数.
- 三次主动刷新依次扣除 1000, 2000, 4000 金币.
- 第四次刷新返回稳定业务拒绝, 金币不足时不修改刷新次数.
- 进入下一游戏日后免费刷新商品并重置主动刷新次数.
- 商店响应包含商品名称, 奖励 ID, 消耗道具 ID 和每日购买上限.

### 抽卡分布回归

`tests` 使用 20 个固定存档 seed, 每个完成首通周期规划的 177 次普通召唤和 4 次五星召唤:

- 单一 3 星角色占全部结果的 18% 到 30%.
- 重复角色的平均可转换星辉为 270 到 300.
- 每个存档至少抽到 15 名不同角色.

### 敌人养成与连续战斗回归

`tests` 覆盖以下配置和运行路径:

- 怪物最终星级必须存在对应品质规则, 且等级不能超过该星级上限.
- 副本每场敌人等级比例必须与连续战斗数量一致, 并在固定敌阵中完整保存和读取.
- 单位在当前逻辑 Tick 内死亡后立即停止执行剩余技能模块, 不得继续施放技能或发射投射物.
- 主线 29 层前两场专用敌人为 Lv56, 第三场专用敌人为 Lv54, 两条路线都保持 `100/92/82` 三队比例.

## Web 验证

大厅构建后运行 npm run kitty:preview-check -- --ui-only. 覆盖按道具编号加载图片, 十连结果卡片和消耗, 合成材料不足, 前二后三阵位, 拖动换位, 禁止跨队重复, 头顶血条与阵亡隐藏, 欢呼完成及跳过, 主城签到换日和商店购买记录. 运行 npm run check:interop 复核正式战斗结算及触屏布局.

Web 修改先运行 npm run build, 复查 PC 和手机布局. 对无法自动验证的 UI, 动画, 音频或特效, 记录:

1. 场景或页面入口.
2. 操作步骤.
3. 预期逻辑状态.
4. 预期画面或表现.
5. 资源释放或重复进入检查.

Web 表现不能作为业务结果正确性的唯一证据.

## 回归测试

- tests/combat.test.ts 使用 tools/battles 中的战斗输入, 校验同步执行与逐帧回放的一致性, 以及弹道, 领域和技能释放.
- tests/mechanism.test.ts 逐个读取 tools/battles/unity/mechanisms 下的用例, 核对机制断言和重复运行结果.
- tests/equipment.test.ts 校验练习战斗使用 TrainingTemplate, Web 与 CLI 共享配装和种子, 不推进存档状态.
- tests/protocol.test.ts 使用内存存档连续执行命令, 校验 JSON 响应及失败回滚.
- tests/dungeon.test.ts 按配置逐关检查敌阵, 验证重复预览和配置失效时存档不被覆盖.

## 迁移期间的表现验收记录

- 47 个模型复用图鉴渲染器. 375 和 1280 宽度各连续往返切换 6 轮并播放特效, 回到首角色后均为 18 个几何体和 5 张纹理. 这是 Chrome 软件渲染器计数, 实体手机性能验收见 TODO.md.
- 大厅 Web 和 CLI 入口均已启用. Chrome 桌面和触控模拟覆盖 375x812, 812x375 和 1280x800. tools/verification/check-interoperability.ts 在 CLI 和网页读取相同 v4 存档并挑战路线 10002, 11.70 秒胜利, 随机次数 15, 下一实例 60. 除写入时间外导出数据一致, 原 C# CLI 也已读回相同字段的单档.

## 角色换肤预览

从主菜单打开开发工具, 选择骑士, 在换肤下拉框切换原版和暗金神话. 检查旋转和播放动作时本体, 剑, 盾同步换色. 切换角色后恢复原版. 预览不写入存档, 不影响试战.

### 添加贴图皮肤

1. 在 assets/characters/catalog.json 中按角色编号找到模型所在目录. 同一模型目录的角色共享皮肤列表.
2. 参考 assets/characters/knight/skins/dark-gold/, 在对应模型目录下建立 skins/<皮肤英文标识>/. 目录名是皮肤标识, 显示名可以独立变更.
3. 放入 skin.json, 例如 `{"name":"暗金神话","material":"knight"}`. material 使用 glTF 中的材质名, 区分大小写. 一套皮肤替换一个材质名, 本体和武器中所有同名材质共用贴图.
4. 放入 diffuse.png, 可选 emissive.png. 两者使用 sRGB, 沿用原贴图的 UV 和方向. 自发光图的黑色区域不发光. 保留原模型内嵌贴图供切回原版使用.
5. 刷新开发工具检查新选项. 发布前重新构建. 无需注册 TS 文件或手改模型清单.

骑士使用 8 列 4 行的渐变色板, 从左上角开始计数. 第一行第 1-3 格用于脸部, 第 4 格用于盔甲和面甲, 第二行第 1 格用于披风, 第 4 格用于剑和盾. 同一格上的 UV 可能复用, 如需单独绘制徽记需先在模型中拆分 UV.
