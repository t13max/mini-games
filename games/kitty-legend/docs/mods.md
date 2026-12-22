# Mod 安装与制作

## 加载方式

网页在 Mod 面板选择 ZIP 文件并导入. CLI 使用 `npm run cli -- kitty-legend -m <目录或ZIP> mod list`. 省略 -m 时使用原版配置.

[网页](../web/mod/ModDiscovery.ts) 和 [CLI](../cli/ModLoader.ts) 扫描 example-mods 和 trusted-mods 的一级子目录. 每个可信入口由 mod.json 的 entry 指定, 文件名为同名的 *Mod.ts 或 *Mod.js, 类使用同名具名导出. 网页发布前需重新构建. 登记只提供入口, 启用仍需加载对应包. CLI 的 -m 目录和网页上传的 ZIP 不会被当作可信代码目录.

使用 `npm run cli -- kitty-legend -m <根目录> mod order <ID...>` 保存下次启动顺序, 根目录可以包含多个文件夹或 ZIP. 使用 `mod list --json` 读取 Mods 数组和每个包的加载状态. 可信代码通过事件类订阅, 例如 context.events.register(OnStarterSelectedEvent, handler), 在 shutdown 时调用返回的释放函数. 外部脚本名见 [ScriptHooks.ts](../core/mod/ScriptHooks.ts).

 [ModRegistry.ts](../core/mod/ModRegistry.ts) 只根据清单查找实现, 不直接引用示例. 事件类型见 [Events.ts](../core/event/Events.ts). IMod 的 initialize 和 shutdown 分别负责初始化与释放. CLI 每次运行和网页每次存档事务使用独立实例. 外部包可用下方的受限脚本接口, 不能直接执行任意 JavaScript 或 DLL.

## 琥珀骑士

[amber](../example-mods/amber) 同时提供配置和代码. [AmberMod](../example-mods/amber/AmberMod.ts) 每次初始化只打印一行日志. [技能表](../example-mods/amber/tables/SkillTemplate.json) 将盾击改名为琥珀盾击, [道具表](../example-mods/amber/tables/ItemTemplate.json) 注册 amber:medal.

在仓库根目录运行以下命令. CLI 的日志写到标准错误流, 以免干扰 JSON 输出.

```sh
npm run cli -- kitty-legend -m games/kitty-legend/example-mods/amber catalog show 1001
```

## 数据包

根目录放置 mod.json. 表文件保存在 tables 文件夹. 压缩时直接选择 mod.json 和 tables, 根目录不能再套一层外壳. 受限脚本与 mod.json 同级. 材质包在设置中单独导入. 声明 assembly, script 或未注册的 entry 会拒绝加载.

- id 必须唯一, 推荐小写短横线. namespace 缺省使用 id. dependencies 是依赖包 ID 数组, 原版为 vanilla. 缺少依赖, 循环依赖和重复 ID 都会停止加载.
- 原版优先. 外部包默认按 loadOrder 升序, 相同优先级按路径或 ZIP 文件名排列. CLI 目录的 order.json 可用 `{"Ids":["amber"]}` 提前指定部分包. 依赖始终先于使用者.
- 网页支持一次选择多个 ZIP. 每次成功导入会替换已安装组合. 切回原版会保留最后一次导入的组合. 单个 ZIP 的配置解压上限为 16 MiB.
- JSON 文件名对应 [配置表结构](../core/config/TableSchema.ts), 内容是完整行数组. 同表同 Id 后加载的行覆盖整行. 不支持只写需要修改的几个字段.
- 新行使用 Id 0 和非空 Key. 不带冒号的 Key 自动添加命名空间. 表名与完整 Key 一起用于持久化分配, 查询时忽略大小写. 不假设 ID 连续或跨设备一致.
- 图鉴, 开局, 养成, 商店, 副本和战斗读取当前组合. 改动涉及数值或引用时先在新档验证.

## 逻辑扩展

宿主可在编译时登记继承 ModBase 的 TypeScript 入口, 参考 amber. 入口的静态 combat 属性使用 CombatAssembly, 分别在 buffEffects, impacts 和 conditions 中提供工厂. 短键自动使用当前包命名空间, 完整键支持覆盖. 每场战斗结束清理工厂.

外部 ZIP 或 CLI 目录在 mod.json 中指定受限脚本.

~~~json
{"id":"trial","name":"试用扩展","sdk":"logic.js"}
~~~

根目录的 logic.js 示例会打印加载日志, 注册 trial.hi 指令并阻止选择 1001. 可在独立测试存档输入 GM 指令 trial.hi kitten 验证.

~~~js
mod.log('扩展已启动')
mod.command('hi', args => 'hello ' + args[0])
mod.on('trySelectStarter', event => event.templateId !== 1001)
~~~

脚本最多 16384 个字符和 32 次注册调用. 使用单参数箭头表达式, 允许标量, 严格相等与不等, 加法, 逻辑非和条件表达式. 指令参数支持 length 和下标 0 至 15. 不开放全局对象, 文件, 网络, 循环或嵌套方法调用. trySelectStarter 返回 false 可取消选角. 其余通知的返回值打印到日志.

| 事件 | 只读字段 |
| --- | --- |
| trySelectStarter | templateId |
| onStarterSelected | templateId, unitId |
| onSaveDataChanged | name |
| onRewardReceived | rewardId |

## 界面与道具贴图

网页设置中选择材质包 ZIP. 根目录包含 pack.json, 例如 {"name":"森林","textureSize":64}. 界面图片可使用 textures/ui/background.png, panel_main.png 与 button_normal.png. 道具按编号命名, 例如 textures/item/10002.png. 元数据和 PNG 同目录, 后缀为 .png.mcmeta. 一次导入一组 ZIP, 前面的包优先. 扩展脚本和材质包独立管理.

## 存档

CLI 使用 MINI_GAMES_HOME 或用户目录 .mini-games 下的 kitty-legend-mods.json 保存编号映射和所有 Mod 组合的进度. 网页使用本站 IndexedDB. 两端独立. 请一并备份编号映射与进度.

各组合按最终加载顺序, 包 ID 和版本隔离. 更换版本或顺序可能显示空槽位. 恢复相同组合可找回进度. 修改内容后应同步更新版本号. 不要以同一版本发布不兼容的配置.
