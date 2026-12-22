# 配置表工作流

## 数据流

在游戏目录运行以下命令. 配置源是 `tables/GameTemplate.xlsx`. [表编译器](../tools/tables/TableCompiler.ts) 读取工作簿并按 [表结构](../core/template/TemplateRegistry.ts) 校验, 输出到 `mods/vanilla/tables/{SheetName}.json`.

禁止直接修改生成后的 JSON. 任何配置变化都必须先修改 Excel, 再重新导出.

## 表结构

- 各表的模板类集中定义在 core/template/Templates.ts. 模板字段自动生成校验规则, 数值默认按整数解析, 数组默认按整数列表解析. 浮点数和字符串数组需在 TemplateRegistry.ts 的 overrides 中声明.
- 原版和 Mod 共用 TemplateLoader. 按类查询使用 templates.get(UnitTemplate, id), 外部名称只在注册表和输入输出边界解析.
- Sheet 名必须等于对应 `TemplateRegistry.ts` 中的表名.
- Sheet 名以 `_` 开头时视为草稿并跳过.
- 有效表头列名对应 表结构中的字段名.
- 列名以 `#` 开头时视为注释列并跳过.
- `Id` 为空的数据行视为注释行并跳过.
- 可选类型行紧跟表头, 类型必须使用导出器支持的类型.
- `AccessoryTemplate.EffectIds` 为 BuffEffectTemplate ID 列表. 一个饰品需要多个原子效果时直接配置多个 ID, 不使用单个复合 Effect 承载多个动作.
- `QualityRuleTemplate.UpgradeCostItemId` 和 `UpgradeCostCount` 表示升到该星级需要消耗的道具与数量. 最低星级的数量为 0.
- `QualityRuleTemplate.DuplicateStarshineCount` 表示一名该初始星级重复角色可转换的星辉数量. 只按角色模板的初始星级取值, 不随当前星级变化.
- `DungeonTemplate.BattleCount` 表示整次挑战需要连续完成的战斗数量, 范围为 1 到 3.
- `DungeonTemplate.EnemyLevelRates` 按战斗顺序定义敌人等级比例, 数量必须等于 `BattleCount`. 单场为 `100`, 双场为 `100,92`, 三场通常为 `100,92,82`. 主线 21 到 26 层第三场为 `72`.
- `DungeonTemplate.RequiredTowerLevel` 表示挑战资源副本前必须通关的主线层数. 主线副本自身填 `0`.
- `DungeonTemplate.EnemyGroupIds` 和 `EnemyGroupWeights` 一一对应, 用于从候选敌方编组中按权重抽取存档固定敌阵.
- `EnemyGroupTemplate.MonsterIds` 保存一场战斗的完整敌方阵容. `Theme` 用于连续战斗主题去重, `AllowDuplicateUnit` 为 0 时禁止重复单位模板.
- 敌方编组使用的专用 `MonsterTemplate` 必须继承目标副本代表怪物的等级, 成长阶段和装备品质预算. 主题装备优先替换同槽位装备, 单个怪物最多增加 1 件同阶段主题装备.
- `MonsterTemplate.Quality` 表示相对角色初始星级的额外星级. 怪物最终星级必须在 3 到 6 星内, 且 `Level` 不能超过最终星级的等级上限.
- `RewardTemplate.Random` 和 `Weights` 必须一一对应, 所有权重必须大于 0. 装备本和饰品本的金币放入 `Guaranteed`, 不得占用装备或饰品随机项.
- `StarterUnitTemplate.RewardId` 表示领取对应开局自选角色时同步发放的奖励.
- `DrawPoolTemplate.UniqueDrawCount` 表示卡池前多少抽优先排除已拥有角色, `0` 表示不启用.
- 同一卡池的 `DrawEntryTemplate.Weight` 必须全部大于 0 且总和为 `10000`, `Quality` 必须与对应 `UnitTemplate.Star` 一致.
- `ShopRuleTemplate` 只允许配置一行. `RefreshCostItemId` 是主动刷新货币, `DailyRefreshLimit` 必须与 `RefreshCosts` 数量一致.

## 修改步骤

1. 定位对应 `XxxTemplate` 表定义和 Excel Sheet.
2. 确认字段类型, 默认值, 合法范围和引用目标.
3. 在 Excel 中修改数据. 不改变任何单元格宽高.
4. 新增列时复制相邻表头列的格式, 再填写与 表结构中的字段一致的列名.
5. 检查 ID 唯一性, 必填字段, 枚举值, 数值范围和跨表引用.
6. 执行 `npm run tables:export` 校验并导出 JSON.
7. 执行 `npm run tables:check` 只读检查工作簿与生成文件是否一致.
8. 查看导出日志并检查 `mods/vanilla/tables` 中的 JSON 差异.
9. 执行依赖该配置的 CLI, 战斗或 网页验证.
10. 新增列, 修改字段语义或跨表引用时, 同步更新本文档和相关设计文档, 沉淀配置变更知识.

## 失败处理

- 任意 Sheet 导出或校验失败时不会替换现有 JSON, 修复源 Excel 后重新导出.
- 不在 JSON 中临时补值.
- 不使用默认值掩盖损坏配置.
- 配置加载必须保持原子性, 失败时不能暴露部分新配置.
