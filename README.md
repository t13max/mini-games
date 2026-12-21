# T13max Mini Games

独立的 JavaScript 小游戏合集，网页大厅使用 Vue 3 和 Vite，命令行大厅使用 Node.js。每个游戏的两个入口共用同一份规则和数值。

## 目录怎么读

**改游戏只进 `games/<游戏名>/`，改大厅才进 `platform/`。** 两者都是源码。网页构建产物在 `dist/`，不要手动修改。

```text
games/                        游戏源码，一款游戏一个目录
  shoushou26/                 兽兽生日
    manifest.js               大厅里显示的名称、简介和入口
    assets/                   角色、道具和背景原图
    config/                   台词、布局、生日信和乐谱
    core/                     寻宝规则
    web/                      index.html、网页交互、样式、封面
    tests/                    规则和资源测试
  fish/                       五大鱼池
  fusion/                     异常物融合，另有 cli/ 命令行玩法
platform/                     共用的启动程序
  web/                        网页大厅和导航
  cli/                        终端大厅和存档读写
tools/                        新游戏脚手架
dist/                         网页构建产物，不提交
node_modules/                 安装的依赖，不提交
```

例如改生日页，换图看 [角色目录](games/shoushou26/assets/actors)，改位置和台词看 [角色配置](games/shoushou26/config/actors.json)，改玩法看 [寻宝规则](games/shoushou26/core/treasure.js)。各款游戏按需使用子目录。

## 启动

推荐 Node.js 24 LTS。在仓库根目录执行 `npm ci` 安装依赖，然后任选一个入口。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 本地网页大厅，默认 http://localhost:5173/mini-games/ |
| `npm run cli` | 数字菜单，输入 0 返回或退出 |
| `npm run cli -- fusion` | 直接进入异常物融合所 |
| `npm run cli -- fusion list` | 输出品种列表 |
| `npm run cli -- fusion builds 低语孤狼` | 查询推荐搭配 |
| `npm run cli -- fusion predict --recipe games/fusion/example.json` | 枚举指定配方的模拟概率 |
| `npm run cli -- fusion simulate --recipe games/fusion/example.json --count 10000` | 重复模拟并输出频次 |
| `npm test` | 执行 Vitest |
| `npm run build:web` | 生成静态站点 dist/ |
| `npm run preview` | 本地预览构建结果 |

命令行融合时，输入背包里的数字编号，以空格分隔。前两件为主体，后面最多三件为消耗材料。预测配方 JSON 使用数组，普通异常物依次填写名称、异能、活性、通用词条、类型词条、附加词条、异色。空词条写空字符串，末尾空项可省略。家具、动物和诱变剂只填名称。

## 进度与规则

- 网页自动保存在当前浏览器的 localStorage。新站首次进入融合所时，如果同源下有旧站的 star-lake-fusion-v2，会复制一次。以后读写 mini-games:fusion:v1，旧站保持独立。localhost 和 GitHub Pages 不共享存档。
- 命令行默认写入用户目录下的 .mini-games/fusion.json，可通过环境变量 MINI_GAMES_HOME 更换目录。命令行和网页进度分开保存。
- 融合所的评级、第四槽、部分搭配和价格是模拟设定，详细来源见游戏内指南。主要配置在 games/fusion/config/game.json。修改后执行测试并重新构建。

## 开发新游戏

运行 `npm run create-game -- fishing`，再执行 `npm install` 更新锁文件并重启开发服务。脚手架生成一个带计分和存档的小示例，不覆盖已有目录。

- games/<id>/manifest.js 声明名称、标签和支持的平台，id 与目录名一致。
- games/<id>/core/ 和 config/ 放共享规则与配置，避免依赖 DOM 与文件系统。
- games/<id>/cli/index.js 接收 ask、load、save、args。
- games/<id>/web/ 放网页表现，cover.svg 为可选封面，入口在 games/<id>/web/index.html。
- games/<id>/tests/ 保存测试。两个大厅按 manifest 自动发现游戏。

## 独立发布

在 GitHub 仓库 Settings → Pages → Build and deployment 中选择 GitHub Actions。向 main 推送时，工作流先测试和构建，再部署 dist/。PR 只测试构建。目标地址为 https://t13max.github.io/mini-games/ ，融合所在其 fusion/ 子目录。

无需改动博客仓库。发布机制参考 [GitHub Pages 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

## 现有网页

| 入口 | 端 | 存档 |
| --- | --- | --- |
| [异常物融合所](https://t13max.github.io/mini-games/fusion/) | Web、CLI | 两端各自保存 |
| [五大鱼池](https://t13max.github.io/mini-games/fish/) | Web | 首次读取同源旧档 fishingGameState，之后写入 mini-games:fish:v1 |
| [兽兽生日快乐](https://t13max.github.io/mini-games/shoushou26.html) | Web | 独立互动页面 |

钓鱼入口为 games/fish/web/index.html，鱼池与鱼类权重见 [ponds.json](games/fish/config/ponds.json)。生日页入口为 games/shoushou26/web/index.html，素材、配置与交互详见 [生日页维护说明](games/shoushou26/README.md)。旧站的 Cocos 导出包 fiction-editor 单独维护。
