# 小猫猫传奇

网页版和 CLI 共用同一套 TypeScript 玩法与配置. 网页可从小游戏大厅进入. 从主菜单开始新的冒险, 建档并选开局伙伴, 再通过养成和布阵准备主线队伍. 图鉴与试战不消耗存档资源.

## 代码导航

[从入口跟到结算](docs/source-map.md) 按建档, 副本, 战斗帧, 复活, 增益和 Mod 说明调用顺序与原版代码位置.

| 需要修改的内容 | 入口 |
| --- | --- |
| 启动与框架 | [GameBootstrap](gameplay/GameBootstrap.ts) 按依赖顺序启动服务, 退出时反序关闭. [framework](framework) 提供通用能力, [gameplay](gameplay) 定义具体玩法和配置. |
| 角色, 背包, 商店, 副本与爬塔 | Web 和 CLI 通过 [ServiceBase](framework/service/ServiceBase.ts) 提供的 inst() 直接调用各玩法管理器. [SaveManager](gameplay/save/SaveManager.ts) 负责切档, 保存和失败回滚. |
| 战斗与结算 | [战斗逻辑](gameplay/combat). [事件定义](gameplay/combat/event/Events.ts) 与 [游戏事件](gameplay/event/Events.ts) 分开. |
| 业务参数与对外格式 | [各业务协议](gameplay/contracts) 使用小驼峰字段. [命令输出](tools/cli/core/CommandOutput.ts) 保留 CLI JSON 的原版字段. |
| 扩展 | [网页发现](web/mod/ModDiscovery.ts), [CLI 加载](tools/cli/mod/ModLoader.ts), [Mod 加载](gameplay/mod). 示例见 [Amber](example-mods/amber). |
| 配置与资源 | [运行时配置](gameplay/template), [导表工具](tools/tables), [模型工具](tools/assets/models). |
| 测试与迁移对照 | [验证方法](docs/testing.md), [原工程对应位置](docs/source-map.md). |
| 后续平台计划 | [微信小游戏开发方案](docs/wechat.md), 尚未实施. |

## Windows 桌面测试

在游戏目录执行 `npm run desktop` 构建并启动窗口. 需要 Node.js, 已安装的项目依赖, .NET 10 SDK 和 WebView2 运行时. 后续可直接双击 `outputs/desktop/Kitty.exe`, 保持程序与工程目录的相对位置. 修改窗口源码后执行 `npm run desktop:build`.

- 窗口默认 420 x 800, 可拖动缩放. 右键标题栏选择"窗口置顶", 再次点击取消.
- 仅在 127.0.0.1:5179 启动本地开发服务, 支持 Vite 热刷新. 关闭窗口后自动退出服务.
- EXE 默认启用深色隐蔽模式, 普通浏览器访问回环地址默认彩色. 已保存的偏好优先. 设置中可切换黑白模式和隐蔽强度.
- 窗口通过独立的 WebView2 用户目录保存设置和存档, 路径为 `%LOCALAPPDATA%/KittyLegend/WebView2`. 可通过游戏内导入导出功能与浏览器交换存档.

## 单独打开游戏目录

在 games/kitty-legend 打开终端. 独立复制后先运行 npm install. 已在仓库根目录安装过工作区依赖时可直接运行.

~~~sh
npm run dev
npm run build
npm run check
npm run cli -- save create Cli 42
npm run cli -- starter select 1001
npm run cli -- draw ten --json
npm run verify
npm run tables:check
~~~

开发地址见 Vite 输出. 独立构建结果在 outputs/web, 通过 HTTP 提供静态文件. 本机安装 Chrome 后, 可在构建后执行 npm run check:interop, 在临时存档中对比触控网页和 CLI 的主线结算. 图鉴路径加 ?preview=effects 可检索和播放配置引用的特效, 查看几何体, 纹理和绘制统计. 运行 npm run portraits 可在系统临时目录 kitty-model-portraits 中生成模型预览. 正式头像和技能图标分别存放于 assets/portraits 和 assets/skills, 使用单位和技能的模板 Id 命名, 每张为独立的透明 PNG.

## 从仓库根目录运行

在根目录安装依赖后执行以下命令. 两种入口共用本机存档目录, 下方建档示例与上方二选一.

```sh
npm ci
npm run cli -- kitty-legend
npm run cli -- kitty-legend starter list
npm run cli -- kitty-legend save create Cli 42
npm run cli -- kitty-legend starter select 1001
npm run cli -- kitty-legend save show
npm run cli -- kitty-legend unit list
npm run cli -- kitty-legend inventory list
npm run cli -- kitty-legend shop show
npm run cli -- kitty-legend mod list
npm run cli -- kitty-legend catalog list
npm run cli -- kitty-legend catalog show 1001
npm run kitty:check
```

交互模式输入 help 查看用法, 输入 0 退出. catalog 使用模板 ID, unit list 显示实例 ID. save create 的整数种子可省略. 默认存档名 Cli, 其他槽位用 --save Play 或交互命令 save load Play 选择, save list 查看已有槽位. 建档和领取会立即保存. CLI 保存到 MINI_GAMES_HOME 或用户目录 .mini-games 下的 kitty-legend.json, 一个 slots 数组容纳多个基于 v4 字段的存档. 网页存档面板和 CLI 均可导入导出原版单个 v4 JSON. CLI 使用 save export <文件> 和 save import <文件>. 导入同名存档或导出至已有文件都会拒绝覆盖. 切换扩展组合前请分别导出对应存档.

网页开发工具中的"试战"可切换单挑 (1v1), 小队 (2v2), 混编 (3v3), 远程 (3v3), 印记 (3v3), 大招 (3v3), 影舞 (3v3), 击退 (3v3), 伏击 (3v3), 复活 (3v3), 圣盾 (3v3) 和满编 (5v5) 的 3D 歼灭战, 支持暂停, 倍速和重播. 试战读取当前配置, 不消耗体力, 不发奖励, 不修改存档. 角色图鉴和试战的单位范围不同.

从仓库根目录运行相同战斗, 或复制 games/kitty-legend/assets/battles/duel.json 修改后传入文件路径.

```sh
npm run cli -- kitty-legend combat run duel
npm run cli -- kitty-legend combat run pair full
npm run cli -- kitty-legend combat run melee
npm run cli -- kitty-legend combat run ranged
npm run cli -- kitty-legend combat run marks full
npm run cli -- kitty-legend combat run ult
npm run cli -- kitty-legend combat run storm
npm run cli -- kitty-legend combat run clash
npm run cli -- kitty-legend combat run ambush
npm run cli -- kitty-legend combat run revive
npm run cli -- kitty-legend combat run vow
npm run cli -- kitty-legend combat run power2
npm run cli -- kitty-legend combat run formation2
npm run cli -- kitty-legend combat run armory
npm run cli -- kitty-legend combat run thorns
npm run cli -- kitty-legend combat run aegis
npm run cli -- kitty-legend combat run choir
npm run cli -- kitty-legend combat run chain full
npm run cli -- kitty-legend combat run balance
npm run cli -- kitty-legend combat run parade
npm run cli -- kitty-legend combat run seeds
npm run cli -- kitty-legend combat run healing
npm run cli -- kitty-legend combat run army
npm run --silent cli -- kitty-legend combat run games/kitty-legend/assets/battles/duel.json --json
```

独立战斗已用原版战报对照全部 48 个单位模板的初始普攻, 包括召唤物 9001. 混编示例为骑士, 野蛮人, 盗贼对战戈莱姆, 骷髅战士, 召唤物. 远程示例用单次命中追踪弹道, 目标决定飞行方向, 沿途其他敌人可以拦截.

印记试战可观察试炼, 影印, 专注与腐蚀. 层数来自实际效果事件. healing 演示治疗与持续伤害, parade 演示召唤与到期, debug 使用原版 5v5 调试阵容.

大招 (ult), 影舞 (storm), 击退 (clash), 伏击 (ambush), 复活 (revive) 和圣盾 (vow) 可查看蓝色能量条与施法提示. 能量达到 1000 后, 可行动且大招就绪的单位优先施放大招. 施法开始时扣除能量. CLI 输出包含施法时间, 单位和技能名.

击退展示生命上限变化和位移后的追击. 伏击中盗贼在第 291 帧处决戈莱姆, 骷髅法师在第 507 帧开始施放亡者祭坛. CLI 专用 chain 为 5v5, 可用 full 查看护盾格挡, 破盾和控制打断.

复活试战中, 死灵法师在第 547 帧复活骷髅小兵, 恢复其生命上限的 40%. 圣盾试战展示骑士为队友分担伤害和多层盾吸收. CLI 专用 parade 演示限时召唤, balance 演示按团队平均生命比例治疗, seeds 演示生命种子和礼物叠层.

自定义请求可混用 Stage 0, 1 和 2. 英雄 1001 至 1047 在一阶解锁大招, 二阶增加被动. 召唤物 9001 使用 Stage 0.

在网页试战选择二阶 · 纪律 (power2) 或二阶 · 灵魂 (formation2), 可观察骑士叠加纪律和死灵法师收集灵魂. CLI 另有 5v5 示例 choir, 展示全队合奏, 协同电网和闪避. 开场被动在第 0 帧列出.

套装 (armory), 反甲 (thorns), 复活甲 (aegis) 提供 3v3 配装示例. 网页试战下方可展开双方配装, CLI 文本在开场列出相同信息. 这些预设只用于独立试战, 不消耗存档资源.

- Constellation 为 0 到 6 的整数, 逐级叠加星座属性.
- EquipPresetIds 填装备预设编号, 同一槽位只能装备一件. 同套装达到 2 件和 4 件时分别激活对应效果.
- AccessoryTemplateIds 最多填写两个饰品模板编号, 可重复. 具体请求见 [反甲示例](assets/battles/thorns.json).

双方各 1 到 5 名单位, 按各自阵营的输入顺序落位. Position 留空使用阵型出生点, 也可填写 X|Y|Z. 多人试战的绿圈代表我方, 红圈代表敌方. 血条按各方阵位分段. 同队模型靠得过近时会在显示层分开, 不改变战报坐标或攻击距离. Seed 用于复现闪避等随机判定.

主菜单选择"新的冒险", 输入存档名后从 11 位角色中选一位, 每档只能领取一次. "继续游戏"打开上次进入的存档, 未完成选角时返回选角页, 已完成时进入主城. "读取存档"可切换, 导入, 导出和删除存档. 浏览器进度存入当前站点的 IndexedDB, 与 CLI 分开. 开发工具中可以预览 47 套英雄模型. 主城可签到和进入下一游戏日, 商店用于购买商品.

- [Mod 安装与制作](docs/mods.md)
- [开发约定](AGENTS.md)
- [后续优化](TODO.md)

## 养成, 召唤与布阵

主城设置旁的攻略包括入门, 阵容, 角色, 机制和养成. 在主城使用阵容会覆盖主线第 1 队. 布阵页的推荐阵容和副本敌阵旁的克制建议则针对当前玩法和当前队伍. 阵容卡片前两位为前排, 灰色头像表示缺少或被同玩法其他队占用. 替补可用时会标出替补人选, 满 5 人才能整队应用. 点击头像可查角色技能和套装方向.

升级, 重复角色转换星辉和扫荡共用单行数量选择器. 点击加减调整 1, 长按连续调整, 也可直接输入. 最大等级受星级和材料余额限制, 最大扫荡次数按剩余体力计算. 选择最大或全部只填入数值, 点击行尾的操作按钮才会执行.

开局自选后先用召唤券十连. 在主城布阵页或战前点己方阵容, 选择一键布阵. 当前队会按职业与战力重新排位并保存, 同玩法其他队伍不变. CLI 使用 `formation auto 100 1` 重排主线第一队. 升级在角色页手动操作, 五人从 Lv.1 升到 Lv.5 共用 90 个经验胶囊.

装备图标在 `assets/equipment/<EquipTemplate.Id>.png`, 饰品图标在 `assets/accessories/<AccessoryTemplate.Id>.png`. 各类模板编号独立, 按类型和模板 Id 取图. 同套六个部位共用配色和徽记, 每件保留独立的透明 PNG. 可在 GM 测试工具切换模板预览图标.

道具图标在 `assets/items/<道具ID>.png`, 每件道具单独一张透明正方形 PNG. 替换时覆盖对应文件, 新增时使用 ItemTemplate 的 Id 命名. 例如金币为 `10001.png`. ItemIcon 按文件名自动匹配, 无需维护图集坐标. 重新构建后生效.

进入存档并领取开局角色后, 在养成页升级, 进化, 觉醒和升星. 重复角色可用于提升命座或转换星辉. 合成会消耗所选角色, 包括开局角色, 自动解除穿戴并从所有队伍移除. 开局奖励仍只能领取一次.

召唤结果标注新获得和重复角色, 再抽按钮上方显示持有量和所需数量. 召唤页支持四个卡池, 单抽, 十连和特殊券. 各池独立保存抽取次数与保底进度. 召唤券不足时, 使用钻石需确认. CLI 需要显式传入 --allow-diamond.

布阵页前排两个位置, 后排三个位置. 点击阵位后从下方列表选人, 点击列表中的本队英雄可下阵, 拖动头像可交换阵位. 变更自动保存. 顶部可切换队伍和导入阵容. 副本战前布阵会同时显示当前场次的敌阵. 每种玩法可保存三支队伍, 同一玩法下同一个实例只能上阵一次. 队伍试战从已保存的槽位读取站位和配装, 空位保留. 对手为同人数的练习召唤物, 种子固定为 12345. 不消耗体力, 不推进存档随机数, 不发放奖励. 召唤物 9001 和骷髅小兵共用模型.

以下示例使用独立新档. 位置从 0 开始, 队号从 1 开始. 先从 unit list 核对实例编号.

~~~sh
npm run cli -- kitty-legend save create Squad 42
npm run cli -- kitty-legend -s Squad starter select 1001
npm run cli -- kitty-legend -s Squad promote level 1 2
npm run cli -- kitty-legend -s Squad draw ten
npm run cli -- kitty-legend -s Squad unit list
npm run cli -- kitty-legend -s Squad formation set 1 1 0:1,3:2
npm run cli -- kitty-legend -s Squad combat team 1 1
~~~

## 商店与游戏日

主城显示签到奖励, 商店页显示折后价格, 剩余库存和当日购买次数. 每日可花费 1000, 2000, 4000 金币依次主动刷新三次. 同一商品刷新后仍受当天购买上限约束. 下一天采用手动确认, 会把体力重置为 120, 刷新货架并清空当日计数. 目前原版配置包含 100 天签到奖励.

~~~sh
npm run cli -- kitty-legend -s Squad daily show
npm run cli -- kitty-legend -s Squad daily sign
npm run cli -- kitty-legend -s Squad shop show
npm run cli -- kitty-legend -s Squad shop buy 1
npm run cli -- kitty-legend -s Squad daily next
npm run cli -- kitty-legend -s Squad daily sign
npm run cli -- kitty-legend -s Squad shop refresh
~~~

CLI 测试命令 reward preview 10101 和 reward receive 10101 可预览或直接发放奖励. 两次命令各自抽取随机内容, 预览也推进随机序列. 浏览商店不会抽取奖励. CLI 简写支持 shp ref, day sig, day nxt, rwd pre 和 rwd get.

## 礼包和模拟充值

进入主城的商店页, 选择模拟充值发放钻石, 再选择礼包消耗钻石. 所有操作仅修改本地游戏进度, 不涉及真实支付. 礼包和模拟充值共用订单编号, 商店右上角的"购买记录"按最新记录在前展示. 以下示例沿用之前创建的 Squad 存档.

~~~sh
npm run cli -- kitty-legend catalog gift
npm run cli -- kitty-legend catalog recharge
npm run cli -- kitty-legend -s Squad recharge buy 10002
npm run cli -- kitty-legend -s Squad gift buy 10001
npm run cli -- kitty-legend -s Squad orders
~~~

## 主线塔, 副本与扫荡

主线两条路线的敌方主题不同, 按钮显示各自的额外奖励. 选中路线可查看敌方主题和阵容. 通关第 2 层后可以挑战金币本和经验本. 换日需要在主城手动点击下一天, 退出游戏不推进天数.

在游戏目录执行 `npm run balance -- 30` 对比 30 个新档的 Lv.1 和 Lv.5 开局. `npm run balance -- 3 30` 则串行模拟 3 个新档各 30 个游戏日. 两种模式都只写内存, 不读取个人存档. 具体策略和结果字段见 docs/数值.md.

从主城出发冒险, 打开副本页, 选择玩法与关卡, 点击预览固定敌阵. 玩法 1 到 11 对应资源副本, 玩法 100 对应主线塔路线. 可以预览未解锁的关卡. 首次预览按存档种子和副本编号生成并保存各场敌阵, 重复查询时校验原有记录. 不消耗体力, 不推进全局随机进度. 正式挑战按布阵槽位排序后顺序落位. 第 1 场使用第 1 队, 依次最多三队. 任一场失败则停止. 挑战时自动保存结果并播放战斗, 查看结算后可继续冒险或逐场回放, 不会重复消耗或发奖.

先在布阵页选择主线塔, 在副本页选择主线塔并生成当前路线, 任选一条挑战. 战败保留路线, 胜利后进入下一层. 前 10 层需要一队, 第 11 至 20 层需要两队, 第 21 至 30 层需要三队. 通关主线第 2 层后可以挑战第一层金币副本. 资源副本战败也扣体力. 通关后按最快时间和关卡配置计算扫荡倍率, 扫荡仅发普通奖励.

~~~sh
npm run cli -- kitty-legend -s Squad tower generate
npm run cli -- kitty-legend -s Squad tower preview 10001
npm run cli -- kitty-legend -s Squad tower run 10001 123
npm run cli -- kitty-legend -s Squad dungeon progress 1
npm run cli -- kitty-legend -s Squad dungeon preview 10005
~~~

解锁后使用 dungeon run 10001 125 挑战金币副本, 通关后使用 dungeon sweep 10001 3 扫荡三次. 挑战的最后一个参数为可选战斗种子, 省略或传 0 使用存档随机序列.

## 存档配装

网页在角色页穿戴装备或饰品, 在装备页消耗材料强化. 装备列表和背包用左上角的 E 标记已穿戴, 右下角显示强化等级. 同槽装备直接替换, 旧装备留在背包. 每个角色最多佩戴两件不同模板的饰品.

原版开局奖励是召唤券与经验胶囊. 可通过商店和装备副本获取装备. 进入开发工具的 GM 工具, 选择存档后展开 GM 测试工具可向当前档发放装备, 饰品, 金币或强化石. 选择随机词条会推进存档随机序列, 选择预设词条不消耗随机数. 测试物品会写入当前档, 建议单独建档体验.

在仓库根目录执行以下示例. 新档的开局角色为实例 1, 装备为实例 2, 饰品为实例 3.

~~~sh
npm run cli -- kitty-legend save create Gear 42
npm run cli -- kitty-legend -s Gear starter select 1001
npm run cli -- kitty-legend -s Gear equip preset 10001
npm run cli -- kitty-legend -s Gear equip wear 1 2
npm run cli -- kitty-legend -s Gear accessory create 10001
npm run cli -- kitty-legend -s Gear accessory wear 1 3
npm run cli -- kitty-legend -s Gear inventory add 10001 8000
npm run cli -- kitty-legend -s Gear inventory add 10004 6
npm run cli -- kitty-legend -s Gear equip enhance 2
npm run cli -- kitty-legend -s Gear equip enhance 2
npm run cli -- kitty-legend -s Gear equip list
npm run cli -- kitty-legend -s Gear combat saved 1
~~~

装备使用 equip takeoff 1 1 按槽位卸下, 饰品使用 accessory takeoff 1 3 按实例卸下. CLI 支持用 equip remove 和 accessory remove 删除未穿戴实例. 简写 eq 和 acc 沿用原版.

背包中的体力药剂可点击使用, 每瓶恢复 60 点体力. CLI 使用 inventory show 10006 查看库存, inventory use 10006 1 使用一瓶, inventory consume 10006 1 只扣除库存. 测试时可以用 inventory add 10006 1 领取一瓶.

网页按需加载角色展示, 战场与特效预览, 主菜单不创建 3D 场景.

## Excel 配表

在仓库根目录运行 `npm run kitty:tables:check` 只读检查原版配置. 它校验 tables/GameTemplate.xlsx 的表头, 类型, 行和跨表规则, 再逐表比较 mods/vanilla/tables 下的 JSON. 数据不一致时返回非零退出码.

调整数值先改 Excel, 不直接改 JSON. 修改列结构时同步维护 gameplay/template 下的模板类. 浮点数和字符串数组在 Templates.ts 中额外声明. 使用 `npm run kitty:tables:export` 校验并导出, 再运行检查和 `npm run kitty:check`. 导出时保留未变化文件的格式, 发现额外文件会停止. 工具读取公式缓存值, 不计算公式. 若进程在目录替换时被强制中断, 先核对 mods/vanilla 下的 .tables-stage-*-backup 和 tables 再继续.

## 角色预览

运行 `npm run dev`, 访问 [本地图鉴](http://localhost:5173/mini-games/kitty-legend/). 也可在网页大厅选择小猫猫传奇. 使用角色卡的左右箭头切换 47 名角色, 拖动或聚焦画布后按方向键旋转. 待机和移动循环播放, 攻击和受击后自动回到待机, 死亡停在末帧. 这里展示骨骼动作, 不执行战斗计算.

运行 `npm run build:web` 后执行 `npm run kitty:preview-check`. 检查使用本机 Chrome, 可设置 CHROME_CHANNEL=msedge 使用 Edge. 在桌面和手机宽度检查两套骨骼, 动作状态, 旋转和横向溢出.

角色和随身装备按角色存放在 assets/characters, 共用骨骼动作在 assets/animations, 地牢和森林布景在 assets/scenes. 授权文件为 assets/KayKit-License.txt. 运行游戏和构建无需原始素材. 只有更新或核对素材时才需要本机 KayKit Collection v6 目录, 可以传路径或设置 KAYKIT_ROOT. 以下命令在游戏目录执行, 第一条只校验, 第二条写入资源.

```sh
npm run models:check -- "../../../素材/The Complete KayKit Collection v6"
npm run models:prepare -- "../../../素材/The Complete KayKit Collection v6"
```

## CLI 脚本和 GM

在独立测试档执行 `npm run cli -- kitty-legend scr run games/kitty-legend/tools/cli/examples/combat-flow.txt -s ScriptPlay -j`. 示例会创建角色, 布阵, 添加测试资源, 将主线设置到第 3 层并挑战金币副本. 脚本首次失败即停止, 成功后统一保存. 命令列表使用 `npm run cli -- kitty-legend gm list`. 网页在领取开局奖励后可从开发工具进入 GM 工具, 选档后展开 GM 命令.

试战支持原版塔防, 三方混战和限时生存. CLI 运行 `npm run cli -- kitty-legend combat run survival`, 也可把 survival 换为 towerDefense 或 battleRoyale.

## 迁移对照

[项目设计](docs/设计.md) 说明玩法和数值. 开发时参考 [配置表](docs/table.md), [测试](docs/testing.md), [Mod 指南](docs/mods.md) 和 [原版对应关系](docs/source-map.md). 网页和 CLI 的试战样本位于 assets/battles, 原版输入样本另存于 tools/verification/battles/unity.

## 代码格式

以 framework/bt 的手工排版为样例. IDEA 读取本目录的 .editorconfig. 项目脚本还会按 TypeScript 语法树分隔成员和注释, 保留简短构造器以及短枚举排版. Vue 文件只处理脚本部分.

在游戏目录内执行下列命令, 可传多个相对路径.

```sh
npm run lint
npm run format -- gameplay/combat/unit/skill
npm run format:check -- gameplay/combat/unit/skill
```

在仓库根目录使用 `npm run kitty:format` 和 `npm run kitty:format:check`. 默认检查 framework, gameplay, example-mods, assets/battles, web, tools, tests 和构建配置. 无参数写入会跳过手工排版的 framework/bt. 单行 JSDoc 会展开为多行, 字符串中的示例保持原样. `npm run kitty:check` 会先执行默认范围的格式检查, 再检查类型和运行测试.

## 游戏版本

主菜单右下角和 `npm run cli -- --version` 读取本游戏 package.json 的版本号. 在本目录的 Git Bash 执行 `bash tools/version/install.sh` 安装本地提交钩子. 如果已有 pre-commit, 在其中调用 `sh games/kitty-legend/tools/version/pre-commit.sh` 并保留失败退出码.

| 场景 | 提交前命令 | 示例 |
| --- | --- | --- |
| 仅文档, 规范, 测试或开发工具 | 无需升版 | 0.1.0 -> 0.1.0 |
| 包含游戏运行代码, 配置, 资源或构建入口 | 已安装钩子时自动执行, 否则运行 `npm run version:bump` | 0.1.0 -> 0.1.1 |
| 明确更新版本 | `npm run version:bump -- minor` | 0.1.1 -> 0.2.0 |
| 发布正式版 | `npm run version:bump -- release` | 0.2.0 -> 1.0.0 |

钩子按[暂存路径](tools/version/Version.ts)判断, 包括 Web 和 CLI 使用的 assets/battles 试战阵容. 仅改版本文件不会触发自动升版. 手动升版后将游戏 package.json 和根目录 package-lock.json 一起暂存. 版本以 HEAD 为基准, 重试提交不会重复加一. 重新构建和部署同一提交沿用原版本.

## 模块位置

- gameplay/combat/unit 保存单个单位的属性, 技能和生命周期. roster 管理整场的单位集合, 阵营查询和目标选择. scenario 负责准备场景和组装战斗.
- 练习对手和战斗参数维护在 tables/GameTemplate.xlsx 的 TrainingTemplate 工作表. 使用 `npm run tables:export` 导出.
- tools/cli/main.ts 负责启动和关闭. tools/cli/core 处理解析, 分发, 脚本及协议输出. tools/cli/command 按业务组织命令. tools/cli/mod 和 tools/cli/storage 分别提供扩展加载和目录读取.
