# Kitty Legend ComfyUI 工作流

本目录提供 Kitty Legend 背景图和游戏图标的基础出图工作流. 两份工作流均为 ComfyUI API Prompt 格式, 只使用 ComfyUI 核心节点, 不要求安装自定义节点.

## 文件说明

- `CubeGame.json`: 原始工作流, 保留用于对照.
- `Background.json`: 游戏背景图工作流, 先以 `1344x768` 生成, 再缩放并居中裁切为 `1920x1080`.
- `Icon.json`: 装备, 技能和道具图标工作流, 输出 `1024x1024` 图片.

## 使用要求

将 `AnythingXL_xl.safetensors` 放入 ComfyUI 的 `models/checkpoints` 目录. 如果本地文件名不同, 修改两个工作流中 `CheckpointLoaderSimple` 节点的 `ckpt_name`.

工作流使用以下核心节点:

- `CheckpointLoaderSimple`
- `EmptyLatentImage`
- `CLIPTextEncode`
- `KSampler`
- `VAEDecode`
- `ImageScale`, 仅背景工作流使用.
- `SaveImage`

默认参数为 `DPM++ 2M SDE`, `Karras`, 30 步, CFG 6. 这些参数适合作为 AnythingXL 的起点, 不是必须固定不变的参数.

## 导入和运行

这两份文件沿用原始 `CubeGame.json` 的 API Prompt 格式. 可以通过 ComfyUI API 提交执行. 如果使用的 ComfyUI 前端支持导入 API 格式, 也可以直接拖入或加载 JSON.

如果前端只接受包含节点坐标和连线的 UI Workflow 格式, 可以先在 ComfyUI 中搭建或导入相同节点, 再按照 JSON 中的输入和连线设置节点. API Prompt 主要用于稳定保存可执行参数, 不包含节点布局信息.

执行前建议先修改正向提示词和随机种子. 固定种子适合比较提示词变化, 随机种子适合批量探索构图.

生成文件由 ComfyUI 保存到以下输出子目录:

- 背景图: `output/KittyLegend/Background_*.png`
- 图标: `output/KittyLegend/Icon_*.png`

这些输出位于 ComfyUI 自己的输出目录, 不会写入 Unity 项目.

## 背景图工作流

背景工作流使用较接近 SDXL 常用像素规模的 `1344x768` 潜空间进行构图, 避免直接以 `1920x1080` 采样带来的显存压力和重复细节. 解码后使用 Lanczos 缩放及居中裁切得到精确的 `1920x1080` 成品.

默认提示词会生成带有前景, 中景和远景层次的风景, 并在画面中央保留游戏区域. 根据实际场景替换地貌, 时间, 天气和色彩描述.

提示词模板:

```text
masterpiece, high quality, stylized fantasy game background, wide establishing shot, layered foreground middle ground and background, [地貌], [时间和天气], soft atmospheric lighting, clean simplified shapes, [主色调], empty [需要留空的位置] area for gameplay, no characters
```

示例变量:

- 地貌: `snowy mountains and frozen lake`, `enchanted forest and shallow stream`, `volcanic wasteland and distant fortress`.
- 时间和天气: `sunrise with light mist`, `clear moonlit night`, `overcast sky with drifting snow`.
- 主色调: `warm orange and green palette`, `cold blue and violet palette`.
- 留空位置: `center`, `left`, `right`.

当前工作流不生成真正可平铺的图片. 横向循环背景需要额外的 Seamless, Tile 或偏移修补节点. 多层视差背景建议分别生成前景, 中景和远景, 再在图像软件中拆分和清理边缘.

## 图标工作流

图标工作流默认生成一把铁剑. 修改正向提示词中的 `single fantasy iron sword`, 即可生成其他装备, 技能或道具.

装备提示词模板:

```text
masterpiece, high quality, single [装备名称], centered game inventory icon, three-quarter view, complete object visible, bold readable silhouette, stylized hand-painted rendering, controlled highlights, consistent outline, simple neutral background, no text, no frame
```

道具提示词模板:

```text
masterpiece, high quality, single [道具名称], centered game inventory icon, complete object visible, bold readable silhouette, stylized hand-painted rendering, controlled highlights, consistent outline, simple neutral background, no text, no frame
```

技能提示词模板:

```text
masterpiece, high quality, single symbolic [技能名称] magic effect, centered game skill icon, radial composition, bold readable silhouette, stylized hand-painted rendering, controlled glow, simple dark neutral background, no text, no frame
```

如果物体容易被裁掉, 增加 `small object with generous margin` 或 `entire object fully inside canvas`. 如果生成多个物体, 提高 `single`, `one object` 和 `isolated` 的权重, 并在负向提示词保留 `multiple objects` 和 `duplicated object`.

## 透明背景

基础工作流不会生成可靠的透明通道. 提示词中的简单背景只是为了方便后续抠图. 正式生产可以选择以下方式:

1. 生成纯色背景, 再使用图像软件批量移除背景.
2. 安装背景移除或分割类自定义节点, 将其连接在 `VAEDecode` 和 `SaveImage` 之间.
3. 输出带透明通道的 PNG, 并人工检查半透明发光边缘和物体内部孔洞.

不要仅依靠 `transparent background` 提示词判断图片已经包含透明通道.

## 保持图标风格一致

批量生产时固定以下内容:

- Checkpoint 和 VAE.
- 分辨率, 采样器, Scheduler, 步数和 CFG.
- 镜头角度, 轮廓强度, 光照方向和背景明度.
- 正向和负向提示词的公共部分.

先选择少量满意图片作为风格基准. 如果仅靠提示词仍然不稳定, 再增加统一的风格 LoRA 或参考图约束. LoRA, IPAdapter 和背景移除节点不是 ComfyUI 核心节点, 需要单独安装并记录版本.

## 参数调整

- 画面过度锐化或颜色过饱和: 将 CFG 从 6 降至 5.
- 提示词执行不足: 将 CFG 提高到 7, 不建议一开始超过 8.
- 细节不足: 将步数从 30 增加到 35, 或增加模型放大流程.
- 显存不足: 将背景潜空间改为 `1152x640`, 或开启 ComfyUI 的低显存运行参数.
- 批量找构图: 保持提示词不变并更换种子, 不要同时频繁修改所有参数.
- 复现满意结果: 保存最终种子, 提示词, 模型文件名和工作流 JSON.

基础背景工作流的最后一步属于普通图像缩放, 不会补充新细节. 需要更高质量时, 可以后续加入放大模型, 再用低降噪二次采样细化, 但应固定相关模型和自定义节点版本后再纳入项目流程.

## 批量候选生成

`GenerateCandidates.sh` 可以通过本机 ComfyUI API 批量提交候选图. 默认读取 `prompts/CalibrationAssets.json`.

使用 --dry-run 离线检查清单, 候选顺序和工作流构造. 此模式不连接 ComfyUI, 不验证已安装的节点和模型, 不提交任务.

```bash
bash tools/assets/comfyui/GenerateCandidates.sh --dry-run
```

提交第 1 张探针图:

```bash
bash tools/assets/comfyui/GenerateCandidates.sh --start-index 0 --limit 1
```

探针成功后提交剩余候选:

```bash
bash tools/assets/comfyui/GenerateCandidates.sh --start-index 1
```

ComfyUI 必须运行在 `http://127.0.0.1:8188`. 可以通过 `--comfy-url` 指定其他地址.

可以通过 `--run-name` 指定独立输出批次, 例如 `--run-name LoraProbe`. 该名称会成为 `output/KittyLegendCandidates` 下的一级目录.

候选图保存到 ComfyUI 的 `output/KittyLegendCandidates/Calibration` 目录, 并按照 `Equipment`, `Accessory`, `Item`, `Skill`, `Background` 和配置 Id 继续分类. PNG 元数据会保留实际执行的 ComfyUI Prompt. `CalibrationAssets.json` 额外保存可版本管理的名称, 描述, 提示词, 负向提示词来源和 seed 基数.

生成器不会覆盖 Unity 正式资源, 也不会自动启用付费背景移除节点. 选定图标候选后再统一抠图, 缩放和导入 Unity.

背景候选使用 `AnythingXL_xl.safetensors`. 图标候选使用 `DynaVisionXL_0.6.1.0.fp16.safetensors`. 两类 checkpoint 分别由 `BackgroundCheckpoint` 和 `IconCheckpoint` 配置.

图标工作流使用 `3d-icon-SDXL-LoRA.safetensors` 和 `3d-icon-SDXL-LoRA_emb.safetensors`. LoRA 文件放入 ComfyUI 的 `models/loras`, embedding 文件放入 `models/embeddings`. `GenerateCandidates.sh` 只对装备, 饰品, 道具和技能插入 LoRA, 背景不使用该 LoRA. KayKit 风格对照确认 DynaVision 配合 `0.4` LoRA 强度最均衡. 图标使用 `768x768`, 28 steps 和 CFG `5.5`, 背景仍使用原有尺寸和采样参数.

独立风格对照清单:

```text
tools/assets/comfyui/prompts/KayKitStyleCalibration.json
```

该清单使用相同主体和 seed 对比 `0.25`, `0.4`, `0.55` 三档 LoRA 强度, 每档包含护手, 金币和永冻领域各 2 张.

当前 DynaVision 文件来自 Civitai 官方模型页的 `Release_v0.6.1.0-bakedvae`, SHA256 为 `d559ddef2787ed909d75ceb6b552f7c807fb30d2e4d5141eebd3c901025443a6`. 模型自带 VAE, 不使用 SDXL Refiner.

## 参考图风格工作流

原有纯提示词工作流, `KayKitProductionProbeV2` 结果和 seed 全部保留. 参考图方案使用独立文件, 不覆盖旧流水线:

- `ReferenceStyle.json`: 使用现有背景图的单张 API Prompt 示例.
- `GenerateReferenceCandidates.sh`: 批量参考图候选生成器.
- `prompts/ReferenceStyleCalibration.json`: 参考图路径, prompt, seed, 权重和分类清单.

该流程需要 [ComfyUI IP-Adapter](https://github.com/comfyorg/comfyui-ipadapter) 自定义节点和以下官方权重:

- `models/clip_vision/CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors`, SHA256 `6ca9667da1ca9e0b0f75e46bb030f7e011f44f86cbfb8d5a36590fcd7507b030`.
- `models/ipadapter/ip-adapter-plus_sdxl_vit-h.safetensors`, SHA256 `3f5062b8400c94b7159665b21ba5c62acdcd7682262743d7f2aefedef00e6581`.

当前本机节点目录:

```text
D:/Program Files/ComfyUI/ComfyUI-Installs/ComfyUI/ComfyUI/custom_nodes/comfyui-ipadapter
```

当前本机参考图复制到 ComfyUI 输入目录:

```text
D:/Program Files/ComfyUI/input/KittyLegendReferences/Background
D:/Program Files/ComfyUI/input/KittyLegendReferences/Equipment
D:/Program Files/ComfyUI/input/KittyLegendReferences/Item
D:/Program Files/ComfyUI/input/KittyLegendReferences/Skill
```

背景参考源为 `Assets/Art/Textures/Bg/background.png`. 图标参考源为 `Reference/图标` 下的原始装备, 道具和技能图标. `未解锁` 和 `图纸碎片` 不参与风格参考.

背景和图标使用不同策略:

- 背景: `AnythingXL` + 原背景 img2img + 低权重 IP-Adapter. img2img 保留云层, 阳光, 花草和层次, IP-Adapter 补充色彩和笔触约束.
- 图标: `DynaVision XL` + 中低权重 IP-Adapter. DynaVision 负责完整装备和道具主体, 参考图负责浅色底板, 彩色描边和 2D 手绘方向.
- 新参考图流程不加载 `3d-icon-SDXL-LoRA`, 避免再次把图标推向低模 3D 产品渲染.

查看 24 张默认候选顺序:

```bash
bash tools/assets/comfyui/GenerateReferenceCandidates.sh --dry-run
```

提交完整参考图批次:

```bash
bash tools/assets/comfyui/GenerateReferenceCandidates.sh --run-name ReferenceStyleV1
```

使用相同 seed 同时生成无参考基线和参考图版本:

```bash
bash tools/assets/comfyui/GenerateReferenceCandidates.sh --run-name ReferenceComparison --compare-without-reference
```

输出按类别, 主题和模式分类:

```text
output/KittyLegendCandidates/ReferenceStyleV1/Background
output/KittyLegendCandidates/ReferenceStyleV1/Equipment
output/KittyLegendCandidates/ReferenceStyleV1/Item
output/KittyLegendCandidates/ReferenceStyleV1/Skill
```

默认清单包含 3 个背景, 3 个装备, 3 个道具和 3 个技能, 每个主题 2 个 seed, 共 24 张. PNG 元数据会保存完整 ComfyUI Prompt, JSON 清单另外保存可版本管理的文字提示词和参数.

## 完整生产批次

`BuildProductionManifest.sh` 从 `mods/vanilla/tables` 中读取已经导出的配置快照, 建立完整生产清单. 脚本只读游戏配置, 不修改 Excel 或 JSON 配表.

当前生产范围:

- 装备 84 件, 包含 14 套, 每套 6 个部位.
- 饰品 24 个.
- 道具 16 个.
- 技能 142 个.
- 背景 8 个主题.
- 每个主题 4 个固定 seed 候选, 共 1096 张.

重新生成生产清单:

```bash
bash tools/assets/comfyui/BuildProductionManifest.sh
```

仅检查生产候选:

```bash
bash tools/assets/comfyui/GenerateReferenceCandidates.sh --manifest-path tools/assets/comfyui/prompts/ReferenceStyleProduction.json --run-name ReferenceStyleProduction --limit 10 --dry-run
```

提交完整生产批次:

```bash
bash tools/assets/comfyui/GenerateReferenceCandidates.sh --manifest-path tools/assets/comfyui/prompts/ReferenceStyleProduction.json --run-name ReferenceStyleProduction
```

输出目录:

```text
output/KittyLegendCandidates/ReferenceStyleProduction/Equipment
output/KittyLegendCandidates/ReferenceStyleProduction/Accessory
output/KittyLegendCandidates/ReferenceStyleProduction/Item
output/KittyLegendCandidates/ReferenceStyleProduction/Skill
output/KittyLegendCandidates/ReferenceStyleProduction/Background
```

`prompts/ReferenceStyleProduction.json` 保存每项资产的原始中文名称和描述, 英文生成提示词, 参考图路径, 模型参数, seed 基数和候选数量. 修改配置后应重新执行清单构建脚本, 不手工维护由脚本生成的生产清单.
