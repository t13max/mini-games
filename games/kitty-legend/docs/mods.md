# Mod 安装与制作

## 加载方式

网页在 Mod 面板选择 ZIP 文件并导入. CLI 使用 `npm run cli -- kitty-legend -m <目录或ZIP> mod list`. 省略 -m 时使用原版配置.

[网页](../web/mod/ModDiscovery.ts) 和 [CLI](../tools/cli/mod/ModLoader.ts) 扫描 example-mods 和 trusted-mods 的一级子目录. 每个可信入口由 mod.json 的 entry 指定, 文件名为同名的 *Mod.ts 或 *Mod.js, 类使用同名具名导出. 网页发布前需重新构建. 登记只提供入口, 启用仍需加载对应包. 外部包可直接指定 TS 或 JS 文件, 无需重新构建游戏.

使用 `npm run cli -- kitty-legend -m <根目录> mod order <ID...>` 保存下次启动顺序, 根目录可以包含多个文件夹或 ZIP. 使用 `mod list --json` 读取 Mods 数组和每个包的加载状态. 可信代码通过事件类订阅, 例如 GameEventBus.inst().register(OnStarterSelectedEvent, handler), 在 shutdown 时调用返回的释放函数.

[ModManager.ts](../gameplay/mod/ModManager.ts) 只根据清单查找实现, 不直接引用示例. 事件类型见 [Events.ts](../gameplay/event/Events.ts). IMod 的 initialize 和 shutdown 分别负责初始化与释放. 同一启动周期复用入口实例, 退出游戏或切换扩展组合时按依赖反序关闭.

## 琥珀骑士

[amber](../example-mods/amber) 同时提供配置和代码. [AmberMod](../example-mods/amber/AmberMod.ts) 每次初始化只打印一行日志. [技能表](../example-mods/amber/tables/SkillTemplate.json) 将盾击改名为琥珀盾击, [道具表](../example-mods/amber/tables/ItemTemplate.json) 注册 amber:medal.

在仓库根目录运行以下命令. CLI 的日志写到标准错误流, 以免干扰 JSON 输出.

```sh
npm run cli -- kitty-legend -m games/kitty-legend/example-mods/amber catalog show 1001
```

## 数据包

根目录放置 mod.json. 表文件保存在 tables 文件夹. 压缩时直接选择 mod.json 和 tables, 根目录不能再套一层外壳. 纯数据包省略 entry. 带逻辑时将入口文件一同放到压缩包根目录.

- id 必须唯一, 推荐小写短横线. namespace 缺省使用 id. dependencies 是依赖包 ID 数组, 原版为 vanilla. 缺少依赖, 循环依赖和重复 ID 都会停止加载.
- 原版优先. 外部包默认按 loadOrder 升序, 相同优先级按路径或 ZIP 文件名排列. CLI 目录的 order.json 可用 `{"Ids":["amber"]}` 提前指定部分包. 依赖始终先于使用者.
- 网页支持一次选择多个 ZIP. 每次成功导入会替换已安装组合. 切回原版会保留最后一次导入的组合. 单个 ZIP 的配置解压上限为 16 MiB.
- JSON 文件名对应 [配置表结构](../gameplay/template/Templates.ts), 内容是完整行数组. 同表同 Id 后加载的行覆盖整行. 不支持只写需要修改的几个字段.
- 新行使用 Id 0 和非空 Key. 不带冒号的 Key 自动添加命名空间. 表名与完整 Key 一起用于持久化分配, 查询时忽略大小写. 不假设 ID 连续或跨设备一致.
- 图鉴, 开局, 养成, 商店, 副本和战斗读取当前组合. 改动涉及数值或引用时先在新档验证.

## 逻辑扩展

**只启用可信来源的代码包.** 外部代码与游戏在同一环境执行, 没有沙箱或事件白名单. 网页代码能访问同源存储, CLI 代码可使用当前进程的文件权限. 启用的包可在下次启动时再次运行. 停用无法撤销已写入的文件和存档.

在 ZIP 或 CLI 目录的根目录放置 `mod.json` 和 `logic.ts`. 使用 JS 时将入口和文件名一起改成 `logic.js`, 去掉类型注解.

```json
{"id":"trial","name":"试用扩展","entry":"logic.ts"}
```

下面的入口阻止选择编号 1001 的初始角色. 示例的类型路径相对于游戏目录下的 `example-mods/trial/`, 只在编辑时用于类型提示.

```ts
export default function createMod(api: typeof import('../../gameplay/mod/ModApi.ts')) {
    return class extends api.ModBase {
        private off?: () => void

        initialize() {
            this.off = api.GameEventBus.inst().register(api.TrySelectStarterEvent, event => {
                if (event.templateId === 1001) event.cancel()
            })
        }

        shutdown() {
            this.off?.()
        }
    }
}
```

入口是单文件 ES 模块. 默认导出的函数接收 [ModApi](../gameplay/mod/ModApi.ts) 并返回入口类. 游戏传入清单创建实例. 模块顶层只做声明, 在 initialize 里注册监听, 在 shutdown 里解除监听并释放资源. 可直接使用[玩法事件](../gameplay/event/Events.ts)和 `api.CombatEvents` 下的[战斗事件](../gameplay/combat/event/Events.ts).

[加载器](../gameplay/mod/ModLoader.ts) 读取入口源码. [ModManager](../gameplay/mod/ModManager.ts) 按需加载 TypeScript 编译器并转译 TS, 不执行完整类型检查. 多文件工程请先把运行时依赖打包到一个入口文件中. 旧 sdk 字段需要改成 entry, 原脚本需改写为上述模块.

## 订阅战斗事件

在全局总线上订阅 `OnCombatCreatedEvent`. 每次创建逻辑战斗时都会收到一次通知, 此时内部规则已绑定, 单位尚未初始化. 通过 `context.combatEventBus` 注册本场监听. 实时挑战与同步模拟都会触发, 纯回放不会触发. 不要用战斗编号作为跨场唯一键, 独立试战可能复用编号.

下面的入口统计每场战斗的伤害事件数. 本场总线在正常结束或中途停止时清理. 如果扩展会在战斗中途卸载, 也应主动解除仍在运行的监听.

```ts
export default function createMod(api: typeof import('../../gameplay/mod/ModApi.ts')) {
    return class extends api.ModBase {
        private off?: () => void

        /**
         * 为每场新战斗单独计数.
         */
        initialize() {
            this.off = api.GameEventBus.inst().register(api.OnCombatCreatedEvent, ({context}) => {
                let count = 0
                const bus = context.combatEventBus
                bus.register(api.CombatEvents.OnDamageEvent, () => {
                    count++
                })
                bus.register(api.CombatEvents.OnCombatFinishedEvent, () => {
                    this.log('本场伤害事件数 ' + count)
                })
            })
        }

        /**
         * 解除全局监听.
         */
        shutdown() {
            this.off?.()
        }
    }
}
```

## 存档

CLI 使用 MINI_GAMES_HOME 或用户目录 .mini-games 下的 kitty-legend-mods.json 保存编号映射和所有 Mod 组合的进度. 网页使用本站 IndexedDB. 两端独立. 请一并备份编号映射与进度.

各组合按最终加载顺序, 包 ID 和版本隔离. 更换版本或顺序可能显示空槽位. 恢复相同组合可找回进度. 修改内容后应同步更新版本号. 不要以同一版本发布不兼容的配置.
