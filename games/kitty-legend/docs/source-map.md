# 原工程文件对照

## 从入口跟到结算

- **建档与养成**. [网页存档选择](../web/ui/menu/useSaveSelection.ts) 和 [CLI](../tools/cli/main.ts) 都直接调用玩法管理器. 以角色升级为例, 直接由 PromotionManager.inst().levelUp 校验消耗和修改角色. SaveManager.mutate 直接修改当前存档, 写入失败时恢复数据, 成功后发布奖励通知. 界面从 PlayerManager 重新获取摘要.
- **副本与塔**. DungeonManager 负责副本挑战和扫荡, TowerManager 负责爬塔. 两者通过 CombatSeriesManager 组织战斗, 通过 RewardManager 发奖. 网页实时执行各场, 最后一场胜利或任一场失败后统一结算. 退出未完成的挑战不写档, 回放不发奖.
- **战斗帧**. [CombatFactory](../gameplay/combat/scenario/CombatFactory.ts) 装配单场战斗, CombatContext 管理准备, 开始, 帧推进和停止. CombatRosterModule 在帧开始固定行动顺序. [CombatUnit](../gameplay/combat/unit/CombatUnit.ts) 按移动, 增益, 行为树, 生命恢复, 技能及状态机的顺序处理本单位. BtModule 持有每个单位自己的 CombatBtContext.
- **伤害与复活**. DamageSettlement 处理分摊, 吸收和扣血. CombatRosterModule 收到 OnUnitDeadEvent 后保留阵亡单位. Impact_9_Respawn 恢复原有模块和生命, CombatReport.registerUnit 按实例编号去重. 战报的首次入场快照与后续复活事件分别记录.
- **增益**. BuffService 协调跨单位效果, BuffModule 管理一个单位的增益容器. BuffFactory 创建独立实例, BuffBox 按配置挂载条件. 同类效果通过 BuffEffectBase.onAddon 叠加, 状态迁移通过 migrateTo 和 onMigrate 处理.
- **扩展配置**. TemplateManager 按加载顺序合并表, ContentRegistry 区分历史自动编号与当前可查询的配置. CLI 和 IndexedDB 分别持久化编号. 卸载后保留编号, 重新启用时复用.

## 与 Unity 的边界

纯逻辑管理器沿用原版 ServiceBase 单例, Unity 的 MonoSingleton 生命周期由网页入口接管. C# 的作用域释放用 try/finally 实现. 实时战斗中 [CombatSession](../web/ui/combat/CombatSession.ts) 与 CombatReportModule 分别订阅 OnCombatEntryEvent. 前者在渲染帧清空待播放通知, 后者保留历史供回放. 测试战斗用 assets/battles 中的具体阵容和 createCombatContext 创建, 不构造空配置战斗. 下面的映射用于定位代码, 具体行为以固定输入的战报与存档对照为准.

## 文件对照

| 原目录 | 原文件 | TS 位置与职责 |
| --- | --- | --- |
| Core/Bt | BtAction, BtCondition, BtNode, BtStatus, CooldownTick, IBtContext | framework/bt, 两种叶节点和静态工厂在 BtNode.ts |
| Core/Bt | Inverter, Parallel, Repeater, Selector, Sequence | framework/bt, 两种叶节点和静态工厂在 BtNode.ts |
| Core/Content | ContentRegistry | framework/registry/ContentRegistry.ts, 稳定 ID 与命名空间 |
| Core/Converter | IntListConverter, IntMapConverter, Vector3IntConverter | framework/converter, 表工具复用整数列表解析 |
| Core/Data | DataManager | gameplay/data/DataManager.ts 维护当前存档, gameplay/save/SaveManager.ts 负责槽位与写入 |
| Core/Event | EventManager, IEvent | framework/event/EventManager.ts 与 IEvent.ts, 可取消事件基类 |
| Core/IO | FolderFileProvider, IFileProvider, ZipFileProvider | framework/io 与 tools/cli/storage/FolderFileProvider.ts, 浏览器仅加载 ZIP |
| Core/Logging | Log | framework/logging/Log, Node 日志与标准输出分离 |
| Core/Mod | IMod, ModInfo, ModManager, ModManifest | 协议见 gameplay/contracts/ModContracts.ts. gameplay/mod/ModManager, framework/mod 下的 IMod, ModBase 与 gameplay/mod 下的 ModLoader, ModApi |
| Core | MonoSingleton, ServiceBase | ServiceBase.inst() 按具体类型创建单例, GameBootstrap 和 Vue 挂载与卸载钩子接管 MonoSingleton 生命周期 |
| Core/Random | RandomUtils | framework/random/RandomUtils.ts, 每个存档快照共用随机源, 按种子与随机计数恢复 |
| Core/Template | TemplateBase, TemplateManager | framework/template/TemplateBase, 36 张表各自对应模板类, TemplateManager 统一加载, TableValidator 校验配置 |
| Core/Tick | Interfaces, TickManager | framework/tick/TickManager.ts, 含 ITick 和 ITickRegistry |
| Core/Utils | MathUtils, Param, PathUtils, UuidUtils | gameplay/data/DataManager 和 tools/cli/utils/PathUtils, 装备, 单位与正式战斗共用存档实例序列 |
| Defines | Constants, Datas, Events, Templates | framework/defines/Constants, data/Datas, event/GameEventBus 和 template/Templates |
| Gameplay/Combat | CombatActionContext, CombatContext, CombatManager, CombatModuleBase, CombatSeriesManager, CombatTriggerContext | CombatContext 管理战斗状态与帧循环. CombatFactory 装配战斗, DamageSettlement 处理伤害, CombatEventBindings 和 CombatTriggerDispatcher 处理事件和条件. 支持存档单位启动, 连战和嵌套触发 |
| Gameplay/Combat | Constants, Interfaces | Constants, CombatModuleBase 和 unit/UnitModuleBase. 通用帧率见 TickManager |
| Gameplay/Combat/Damage | DamageModule, DamageResult, Enums | damage/DamageModule, DamageResult, Enums. 闪避, 暴击, 防御, 分摊和护盾已接入 |
| Gameplay/Combat/Event | CombatEventBus, Events, Interfaces | event/CombatEventBus, Events 和 report/CombatReportModule, 含伤害, 增益, 护盾和免死事件 |
| Gameplay/Combat/Math | CombatVector3 | math/CombatVector3, 供移动, AI 和弹道使用 |
| Gameplay/Combat/Projectile | Enums, Interfaces, LinearProjectile, ProjectileBase, ProjectileModule, TrackingProjectile | ProjectileModule 与 projectile/IProjectile, ProjectileBase, LinearProjectile, TrackingProjectile. 直线多次命中见 tests/combat.test.ts |
| Gameplay/Combat/Report | CombatReport, CombatReportModule, CombatReportTextWriter, CombatReportTypes | 战报协议见 gameplay/contracts/CombatReportContracts.ts. report/CombatReport 和 report/CombatReportModule 共同生成战报. report/CombatReportTextWriter 负责命令行和旧战报文本转换 |
| Gameplay/Combat/Rule | CombatModeFactory, CombatRuleModule, CombatRuleTypes, CombatRules | gameplay/combat/rule, 四种规则组合已接入, 见三份原版模式战报 |
| Gameplay/Combat/Summon | SummonModule | summon/SummonModule 负责创建, 属性继承和到期移除 |
| Gameplay/Combat/Tips | Enums | tips/TipsType 与原版编号一致 |
| Gameplay/Combat/Unit/AI | BtFactory, BtModule, Enums, Interfaces, StateMachineModule | unit/ai 下的 BtFactory, BtModule, CombatBtContext, IUnitState, StateMachineModule 与 UnitStates 中的 7 个状态类 |
| Gameplay/Combat/Unit/Attr | AttrKey, AttrModule, AttrUtils | unit/attr 下的同名模块, 属性写入, 生命上限与增量通知 |
| Gameplay/Combat/Unit/Buff | BuffBox, BuffFactory, BuffModule, BuffUtils, Enums, Interfaces | unit/buff 的 BuffBox, IBuffBox, BuffFactory, BuffUtils 和单位级 BuffModule. unit/buff/BuffService 装配宿主和处理跨单位效果 |
| Gameplay/Combat/Unit/Buff/Condition | ConditionBase, ConditionFactory, ConditionType, EventCondition, Event_0_Direct, Event_10_ActionEnd | unit/buff/condition 下由 ConditionFactory 创建独立条件实例, 监听和计时按持有者隔离 |
| Gameplay/Combat/Unit/Buff/Condition | Event_11_Attribute, Event_12_Critical, Event_13_BeDamage, Event_14_UnitDead, Event_15_BuffBreak, Event_16_DealDamage | unit/buff/condition 下由 ConditionFactory 创建独立条件实例, 监听和计时按持有者隔离 |
| Gameplay/Combat/Unit/Buff/Condition | Event_17_ShieldBreak, Event_18_Interval, Event_19_HpRate, Event_20_Dodge, Event_21_Heal, Event_22_ExecuteSuccess | unit/buff/condition 下由 ConditionFactory 创建独立条件实例, 监听和计时按持有者隔离 |
| Gameplay/Combat/Unit/Buff/Condition | Event_23_StackChanged, Event_24_CombatStarted, Event_25_DeathProtectionConsumed, Event_26_Respawned, Event_27_OutOfCombatInterval, Event_28_KillAssist | unit/buff/condition 下由 ConditionFactory 创建独立条件实例, 监听和计时按持有者隔离 |
| Gameplay/Combat/Unit/Buff/Condition | Event_29_DamageCapped, Event_30_AttackEffect, OngoingCondition, Ongoing_1_Time, Ongoing_2_Value, Ongoing_3_Count | unit/buff/condition 下由 ConditionFactory 创建独立条件实例, 监听和计时按持有者隔离 |
| Gameplay/Combat/Unit/Buff/Condition | Ongoing_4_BuffEffect, Ongoing_5_HpRate | unit/buff/condition 下由 ConditionFactory 创建独立条件实例, 监听和计时按持有者隔离 |
| Gameplay/Combat/Unit/Buff/Effect | BuffEffectBase, BuffEffectCombatUtils, BuffEffectRegistry, BuffEffect_0_Default, BuffEffect_10_BuffResist, BuffEffect_11_Shield | unit/buff/effect 下独立效果类, 经 BuffFactory 注册, 触发组合由条件和上下文驱动 |
| Gameplay/Combat/Unit/Buff/Effect | BuffEffect_13_SharedDamage, BuffEffect_14_Silence, BuffEffect_18_RealmDamage, BuffEffect_1_Attr, BuffEffect_20_Critical, BuffEffect_21_Shelter | unit/buff/effect 下独立效果类, 经 BuffFactory 注册, 触发组合由条件和上下文驱动 |
| Gameplay/Combat/Unit/Buff/Effect | BuffEffect_22_Immortal, BuffEffect_23_DamageCeiling, BuffEffect_28_HpModifyAttr, BuffEffect_30_CureModify, BuffEffect_32_Impact, BuffEffect_33_Forget | unit/buff/effect 下独立效果类, 经 BuffFactory 注册, 触发组合由条件和上下文驱动 |
| Gameplay/Combat/Unit/Buff/Effect | BuffEffect_34_MaxHpToAttribute, BuffEffect_42_LowHpDamageBoost, BuffEffect_44_DeathProtection, BuffEffect_46_ShieldBoost, BuffEffect_48_CriticalDamageReduction, BuffEffect_4_Dot | unit/buff/effect 下独立效果类, 经 BuffFactory 注册, 触发组合由条件和上下文驱动 |
| Gameplay/Combat/Unit/Buff/Effect | BuffEffect_50_SkillBlock, BuffEffect_56_CommonLifeStealBoost, BuffEffect_57_CommonDamageReduction, BuffEffect_58_SkillDamageReduction, BuffEffect_5_Coma, BuffEffect_60_ControlDurationUp | unit/buff/effect 下独立效果类, 经 BuffFactory 注册, 触发组合由条件和上下文驱动 |
| Gameplay/Combat/Unit/Buff/Effect | BuffEffect_61_ControlDurationDown, BuffEffect_62_OverhealShield, BuffEffect_63_AttributeConvert, BuffEffect_64_Stack, BuffEffect_65_SkillImpactModifier, BuffEffect_66_StackAttribute | unit/buff/effect 下独立效果类, 经 BuffFactory 注册, 触发组合由条件和上下文驱动 |
| Gameplay/Combat/Unit/Buff/Effect | BuffEffect_67_ConditionAttribute, BuffEffect_6_Cooldown, BuffEffect_8_DefModify, Enums | unit/buff/effect 下独立效果类, 经 BuffFactory 注册, 触发组合由条件和上下文驱动 |
| Gameplay/Combat/Unit | CombatUnit, Enums, UnitFactory, UnitModuleBase | unit/UnitFactory 创建实例, CombatUnit 持有 IUnitModule, scenario 校验请求 |
| Gameplay/Combat/Unit/Energy | EnergyModule | unit/energy/EnergyModule, 攻击和受击回能 |
| Gameplay/Combat/Unit/Impact | Enums, ImpactBase, ImpactRegistry, Impact_11_Migrate, Impact_12_Zone, Impact_13_ModLife | unit/impact 下 IImpact, ImpactBase 和 ImpactRegistry. 每个效果独立执行, CombatFactory 装配选敌和效果分发 |
| Gameplay/Combat/Unit/Impact | Impact_14_Execute, Impact_16_DotIgnite, Impact_17_Energy, Impact_18_HpDamage, Impact_19_LaunchProjectile, Impact_1_Attack | unit/impact 下 IImpact, ImpactBase 和 ImpactRegistry. 每个效果独立执行, CombatFactory 装配选敌和效果分发 |
| Gameplay/Combat/Unit/Impact | Impact_20_Stack, Impact_21_ContextDamage, Impact_22_SetHpRate, Impact_23_HpBalance, Impact_24_ContextAttribute, Impact_25_ContextAttack | unit/impact 下 IImpact, ImpactBase 和 ImpactRegistry. 每个效果独立执行, CombatFactory 装配选敌和效果分发 |
| Gameplay/Combat/Unit/Impact | Impact_26_AttackEffect, Impact_2_Buff, Impact_3_Breakup, Impact_4_Move, Impact_5_Summon, Impact_7_Cure | unit/impact 下 IImpact, ImpactBase 和 ImpactRegistry. 每个效果独立执行, CombatFactory 装配选敌和效果分发 |
| Gameplay/Combat/Unit/Impact | Impact_9_Respawn, Interfaces | unit/impact 下 IImpact, ImpactBase 和 ImpactRegistry. 每个效果独立执行, CombatFactory 装配选敌和效果分发 |
| Gameplay/Combat/Unit/Lifecycle | LifecycleModule | unit/lifecycle/LifecycleModule, 回复, 死亡和复活 |
| Gameplay/Combat/Unit/Movement | CombatNavigation, MovementModule | unit/movement 下的 ICombatNavigation, DirectCombatNavigation 和 MovementModule. 直线导航与位移已接入 |
| Gameplay/Combat/Unit/Skill | ActiveSkill, Enums, Interfaces, PassiveSkill, SkillBase, SkillFactory | unit/skill 下的 IUnitSkill, SkillBase, ActiveSkill, PassiveSkill, SkillFactory, SkillModule 已接入. TargetSelector 覆盖 23 种规则, 效果执行由 CombatFactory 装配 |
| Gameplay/Combat/Unit/Skill | SkillModule, TargetSelector | unit/skill 下的 IUnitSkill, SkillBase, ActiveSkill, PassiveSkill, SkillFactory, SkillModule 已接入. TargetSelector 覆盖 23 种规则, 效果执行由 CombatFactory 装配 |
| Gameplay/Combat/Units | UnitsModule | roster/CombatRosterModule 管理入场, 阵亡, 复活, 永久离场, 帧更新和范围查询 |
| Gameplay/Combat/Zone | ZoneInfo, ZoneModule | zone/ZoneInfo 与 ZoneModule 已接入, 领域周期效果见 tests/combat.test.ts |
| Gameplay/Contracts | AssetContracts, CombatContracts, DailyContracts, FeatureContracts, GameFlowContracts, PlayerContracts | gameplay/contracts 按玩法拆分请求和响应. CLI 输出保留原字段大小写 |
| Gameplay/Daily | DailyManager | gameplay/daily/DailyManager.ts, 体力操作继承自 StaminaManager.ts |
| Gameplay/Draw | DrawManager, Enums | gameplay/draw/DrawManager.ts, 配合 gameplay/defines/Enums.ts |
| Gameplay/Dungeon | DungeonManager | gameplay/dungeon/DungeonManager.ts, 负责生成挑战和结算 |
| Gameplay/Equip | EquipmentManager | gameplay/equipment/EquipmentManager.ts, 战斗属性见 gameplay/combat/unit/CombatEquipmentCalculator.ts |
| Gameplay/Event | GameEventBus | gameplay/event/GameEventBus.ts, 事件定义见 gameplay/event/Events.ts. |
| Gameplay/Formation | FormationManager | gameplay/formation/FormationManager.ts, FormationManager 负责布阵读写, 跨队校验与队员查询 |
| Gameplay | GameBootstrap, GameLifecycleManager, Result | GameBootstrap 管理启动与关闭, 结果使用 gameplay/defines/Result |
| Gameplay/Gift | GiftPackManager | gameplay/shop/GiftPackManager.ts |
| Gameplay/Gm | GmManager | gameplay/gm/GmManager.ts, GmManager, 22 条内置命令和扩展注册. 文案及部分命令的展示格式面向本地 CLI 和网页 |
| Gameplay/Item | Enums, InventoryManager | gameplay/inventory/InventoryManager.ts |
| Gameplay/Player | PlayerManager | gameplay/player/PlayerManager.ts, PlayerManager, 开局与玩家概览 |
| Gameplay/Promote | PromotionManager | gameplay/promotion/PromotionManager.ts, 负责消耗计算与角色详情 |
| Gameplay/Recharge | RechargeManager | gameplay/shop/RechargeManager.ts |
| Gameplay/Registry | RegistryAttributes, RegistryManager | registry/RegistryManager 与 RegistryAttributes. 预编译入口显式声明工厂, 按清单命名空间和依赖顺序注册 |
| Gameplay/Reward | Enums, RewardManager | gameplay/reward/RewardManager.ts |
| Gameplay/Save | SaveManager | gameplay/save 下的 SaveManager 负责建档, 解析, 槽位和写入回滚. 玩家摘要在 gameplay/player/PlayerManager 中构建 |
| Gameplay/Settings | SettingsManager | gameplay/settings, web/settings/SettingsState 和 SettingsScreen |
| Gameplay/Shop | ShopManager | gameplay/shop/ShopManager.ts |
| Gameplay/Tower | Enums, TowerManager | gameplay/tower/TowerManager.ts, 与副本共用结算逻辑 |
| Gameplay/Unit | UnitManager | gameplay/unit/UnitManager.ts |
| Mono/Combat | AnimationCatalog, CombatDebugMono, CombatDebugView, CombatFloatingTextMono, CombatFloatingTextView, CombatHudMono | web/render 的 CharacterActor, BattleView, BattleAudio, ProjectileView, VfxView 与 CombatScreen. 调试阵容见 assets/battles/debug.json |
| Mono/Combat | CombatHudView, CombatProjectileMono, CombatProjectileView, CombatScene, CombatVfxMono, CombatVfxView | web/render 的 CharacterActor, BattleView, BattleAudio, ProjectileView, VfxView 与 CombatScreen. 调试阵容见 assets/battles/debug.json |
| Mono/Combat | UnitAnimationMono, UnitAnimationView, UnitCombatMono, UnitCombatView, UnitModelMono, UnitModelView | web/render 的 CharacterActor, BattleView, BattleAudio, ProjectileView, VfxView 与 CombatScreen. 调试阵容见 assets/battles/debug.json |
| Mono/Combat | UnitMovementMono, UnitMovementView, UnitStatusMono, UnitStatusView, UnitVfxMono, UnitVfxView | web/render 的 CharacterActor, BattleView, BattleAudio, ProjectileView, VfxView 与 CombatScreen. 调试阵容见 assets/battles/debug.json |
| Mono/Combat | VisualCatalog | web/render 的 CharacterActor, BattleView, BattleAudio, ProjectileView, VfxView 与 CombatScreen. 调试阵容见 assets/battles/debug.json |
| Mono | GameFlowManager | web/ui/dungeon/DungeonPanel 协调结算, 逐场回放与返回 |
| Preview/Kaykit/Animation | AnimationView | CharacterActor, CharacterView 和 tools/assets/models/prepare.ts, tools/assets/portraits 离线捕获头像 |
| Preview/Kaykit/Character | CharacterView | CharacterActor, CharacterView 和 tools/assets/models/prepare.ts, tools/assets/portraits 离线捕获头像 |
| Preview/Kaykit/Core | CameraController, ControlPanel | CharacterActor, CharacterView 和 tools/assets/models/prepare.ts, tools/assets/portraits 离线捕获头像 |
| Preview/Kaykit/Data | Catalog | CharacterActor, CharacterView 和 tools/assets/models/prepare.ts, tools/assets/portraits 离线捕获头像 |
| Preview/Kaykit/Editor | KaykitBuilder, UnitIconCaptureBuilder | CharacterActor, CharacterView 和 tools/assets/models/prepare.ts, tools/assets/portraits 离线捕获头像 |
| Preview/Kaykit/Skill | SkillView | CharacterActor, CharacterView 和 tools/assets/models/prepare.ts, tools/assets/portraits 离线捕获头像 |
| Preview/Polygon | PolygonArsenalCameraController, PolygonArsenalCatalog, PolygonArsenalController, PolygonArsenalEntry | web/ui/debug/EffectPreviewPanel 和 render/EffectCatalog, 按已引用效果检索, 分类, 播放和轮播 |
| Test | CombatTest, TestManager, TestScene, UnitTest | tests, tools/verification/check-preview 和 tools/verification/check-interoperability, 用 Vitest 及浏览器验证代替 Unity 测试场景 |
| UI/Debug | AnimatorDebugPanel | CharacterScreen 图鉴动作, DebugPanel 管理 GM 工具, ?preview=effects 渲染统计和设置中的帧率显示 |
| UI/Menu | MainMenu, MainMenuScreen, ModListItem, ModMenu, ModScreen, SaveListItem | web/App, web/ui/menu 下的 MainMenuScreen, ModScreen 和 web/ui/settings/SettingsScreen |
| UI/Menu | SaveSelectMenu, SaveSelectScreen | web/App, web/ui/menu 下的 SaveSelectScreen, ModScreen 和 web/ui/settings/SettingsScreen |
| UI/Runtime | CombatResultScreen, CombatResultUI, IconTexturePostprocessor, MainCityScreen, MainCityUI, RuntimeUi | CityScreen, RosterPanel, DungeonPanel 和 CombatScreen. 头像生成见 tools/assets/portraits |

## 工具对照

| 原目录 | 当前入口 | 实现与验证 |
| --- | --- | --- |
| Tools/Cli | tools/cli/main.ts, tools/cli/core/ScriptRunner.ts, tools/cli/examples | tools/cli/command/MechanismTestCommand, tools/cli/core/CommandRegistry 和 tools/cli/command/ReportCommand 对应机制验证, 命令别名和战报 |
| Tools/Battles | tools/verification/battles/unity, tests/mechanism.test.ts | 输入样本已保留, 生成的旧报告留在原项目 |
| Tools/TableTool | tools/tables/main.ts, TableCompiler.ts, Workbook.ts, TableOutput.ts | npm run tables:check 与 npm run tables:export. 可视化编辑器见 TODO.md |
| Tools/Tests | tests | 游戏目录 npm run check. balance.test.ts 覆盖原版等级预算, 3620 抽分布和持续伤害 |
| Tools/ComfyUI | tools/assets/comfyui | 生产清单和两套离线 dry-run 已验证. 实际生成需要外部 ComfyUI |
| Tools 根目录脚本 | 仓库 package.json 的 npm 命令 | 游戏目录 npm run report -- <路径> [readable|full] 和 npm run verify |
