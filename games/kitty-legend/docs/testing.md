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

## 原版对照和历史验收样本

以下为迁移期间的固定输入和观测结果. 当前版本的通过情况以本次执行为准. 原工程文件归属见 [源码对照](source-map.md).

- 47 个模型复用图鉴渲染器. 375 和 1280 宽度各连续往返切换 6 轮并播放特效, 回到首角色后均为 18 个几何体和 5 张纹理. 这是 Chrome 软件渲染器计数, 实体手机性能验收见 TODO.md.
- tests/fixtures/csharp-duels.json.gz 包含原版 CLI 的请求与完整输出. 近战两组, 默认追击, 反向败局, 2 秒超时, 不同等级和双骑士共七组. tests/combat.test.ts 按原版单精度逐字段比较, 包括事件顺序和位置采样.
- tests/fixtures/csharp-teams.json.gz 收录 14 组原版多人战报, 覆盖人数不对称, 同距离, 交错阵营, 不同等级, 集火, 超时与 5v5. idle-retarget 在第 60 帧为待机单位 5 重新选敌, 第 61 帧才追击.
- 新增 16 个近战模板的初始普攻, 按技能效果选择物理, 魔法或真实伤害. 后摇结束后可在普攻冷却期间追击. tests/fixtures/csharp-melee.json.gz 保存 16 组单挑和 2 组混编原版战报. melee 示例在第 445 帧结束.
- 16 个初始普攻模板的单次命中追踪弹道. 单位更新后推进弹道, 按单位 ID 做 XZ 平面碰撞检测. tests/fixtures/csharp-ranged.json.gz 含 22 组原版战报. intercept 样本中弹道 5 在第 14 帧瞄准单位 3, 第 23 帧击中单位 4.
- tests/fixtures/csharp-buffs.json.gz 和 csharp-periodic.json.gz 共 22 组原版战报. 初始 83 组样本覆盖 48 个模板在 Stage 0 的初始普攻释放. 未进阶时没有消耗能量的大招, 奥术观察只挂载与刷新, 进阶技能的消耗联动见后续战报.
- 保留原版实际结算. hero1024 样本星印只在初次挂载增加一层. hero1025 样本专注满层后属性 290 为 +30. hero1038 样本中弹道直接将碰撞单位传给两个伤害效果, 未重新选择弹跳目标. 后续数值打磨见 TODO.md.
- tests/fixtures/csharp-ultimate.json.gz 新增 35 组原版对照, 含 8 组不同等级的 5v5. mass1 和 mass7 覆盖行动状态中目标死亡后切回追击, 次帧才移动.
- csharp-guards.json.gz 增加 15 组对照. 包括生命上限, 击退, 突进, 减益抵抗, 按优先级驱散, 护盾吸收和控制打断. chain 第 258 帧同时出现前摇打断和后摇受控. freeze 第 213 帧按距离选择弹跳目标, 伤害按单位加入顺序结算.
- csharp-execute.json.gz 增加 10 组对照. 包括处决, 瞬移, 星印和腐蚀消耗. sword 第 253 帧挂载光剑模式, 第 266 帧仍发射弹道, 第 274 帧命中并施加星印. 终极狙击以 Impact 102821 的 Param1=20 为准.
- csharp-revive.json.gz 增加 18 组对照. 包括按生命比例伤害, 生命平衡, 持续伤害引爆, 奥术观察, 固定能量扣减和复活. grave 第 359 帧复活编号 2, 第 371 帧继续执行阵亡前起手的大招.
- csharp-stage-one.json.gz 增加 19 组对照. 包括召唤物属性继承与到期, 护盾分担, 残血增盾, 破盾治疗, 礼物与生命种子, 过量治疗转盾, 暴击, 减益复制和延时. 减益命中率为 100% 时仍取随机数, 确保后续暴击序列一致.
- csharp-mixed.json.gz 增加 11 组对照. cross0 至 cross9 使用不同等级和种子, cross2 覆盖同优先级驱散顺序, cross3 覆盖复活后继续追击, cross8 覆盖分担暴击, vow 展示骑士圣盾.
- 二阶被动覆盖全部 47 名英雄. csharp-passive.json.gz 新增 50 组原版对照, 累计 241 组完整战报. 覆盖开场光环, 每目标冷却, 闪避, 层数消耗, 低血量触发, 免死, 击杀和助攻. squad2 验证目标免死回血后吸血仍按命中时的实际伤害结算. 网页新增 power2 和 formation2, CLI 另有 choir.
- 原版 CombatManager 的独立战斗进阶上限为 2. csharp-equipment.json.gz 新增 80 组战报, 累计 321 组. 样本含星座 0 至 6 级, 84 个装备预设, 13 套套装及 24 个饰品. armory 验证套装属性和减伤, thorns 验证反伤, 免死和回能的先后顺序, aegis 验证护盾增幅和双饰品. 网页与 CLI 共用配装摘要.
- TargetSelector 补回周围友方, 随机敌人, 最远敌人和持有指定 Buff 的友方. 自定义 C# 对照见 tests/fixtures/csharp-selectors.json.gz.
- 持续条件 1 至 5 已迁移. BuffBox 和 BuffFactory 已接入 36 个独立效果类. 超额暴击转闪避及替换回收与原版完整战报对照见 tests/fixtures/csharp-attributes.json.gz.
- 装备属性和层数与技能共用效果工厂. 技能抵消冷却由各自实例维护. 直接施放的普攻与大招支持按容器顺序追加或替换 Impact, 弹道命中仍使用弹道模板. 追加模式对照见 tests/fixtures/csharp-modifier.json.gz.
- 自定义原版 CLI 样本 tests/fixtures/csharp-modules.json.gz. 使用 ranged 阵容运行 6 秒, 将普攻 10011 改为周期领域, 直线弹道命中上限 2. 283 条事件及位置采样逐项对照, 配置差异见 tests/combat.test.ts.
- 副本进度查询与固定敌阵预览, 网页按需加载副本配置. tests/dungeon.test.ts 对照原版 CLI 种子 42 生成的 csharp-dungeon.json.gz, 包含 100 个资源副本和 60 条主线路线的全部敌阵, 全局随机计数保持为 12.
- CombatModeFactory 创建塔防, 多阵营竞技, 限时生存和歼灭规则. 重新运行原版三份 battle-mode 请求, 2068 条事件和 2814 条位置采样按单精度一致, 完整战报见 tests/fixtures/csharp-modes.json.gz.
- CLI 支持单次命令, 简写, 交互, GM, 脚本, 文本和 JSON 战报. tests/protocol.test.ts 对照原版连续 24 条命令, 仅将背包按物品 ID 排序. 另跑通 CLI 开局到主线挑战.
- 大厅 Web 和 CLI 入口均已启用. Chrome 桌面和触控模拟覆盖 375x812, 812x375 和 1280x800. tools/verification/check-interoperability.ts 在 CLI 和网页读取相同 v4 存档并挑战路线 10002, 11.70 秒胜利, 随机次数 15, 下一实例 60. 除写入时间外导出数据一致, 原 C# CLI 也已读回相同字段的单档.

这些样本未覆盖 Unity 原生渲染, 真机帧率, 真实支付或联机服务. 后续验证见 [优化清单](../TODO.md).
