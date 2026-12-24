# ComfyUI 风格标定报告

标定时间: 2026-08-04.

环境:

- ComfyUI `0.24.1`.
- GPU `NVIDIA GeForce RTX 3060 Ti`, 8GB VRAM.
- 背景 checkpoint `AnythingXL_xl.safetensors`.
- 图标 checkpoint `DynaVisionXL_0.6.1.0.fp16.safetensors`.
- 采样器 `DPM++ 2M SDE`.
- Scheduler `Karras`.
- Steps `30`.
- CFG `6`.

## 结论

AnythingXL 适合生成明亮, 简化和高饱和度的幻想背景. DynaVision XL 对独立装备, 饰品, 道具和技能图标的主体理解明显更稳定, 当前作为图标主模型.

当前无需下载其他 checkpoint. DynaVision XL 负责主体理解, 3D Icon LoRA 使用 `0.4` 强度约束卡通低模风格. 对容易人物化的腿甲和复活甲饰品继续使用短提示词和单项负向提示词约束.

## 图标探针

### 嗜血之握

使用同一 seed `810010010` 进行了 3 次提示词迭代:

1. 生成完整机甲角色, 未生成独立护手.
2. 生成红色对称装饰图案, 未生成独立护手.
3. 生成 3x3 徽记表, 未生成独立护手.

结论: 失败. 继续增加负向提示词无法可靠解决 checkpoint 的主体理解问题.

输出目录:

```text
output/KittyLegendCandidates/Calibration/Equipment/10001/10001
```

### 金币

- 配置 Id: `10001`.
- Seed: `830010010`.
- 结果: 生成猫形物体, 没有金币.
- 结论: 失败.

输出目录:

```text
output/KittyLegendCandidates/Calibration/Item/Default/10001
```

### 守护壁垒

- 配置 Id: `10012`.
- Seed: `840010120`.
- 结果: 生成紫色圆形徽记, 没有盾牌语义.
- 结论: 失败.

输出目录:

```text
output/KittyLegendCandidates/Calibration/Skill/Hero01/10012
```

## 背景候选

背景均输出为 `1920x1080`.

### 魔法森林

- `enchanted_forest_v01_00001_.png`: 可用, 林地和溪流层次清楚.
- `enchanted_forest_v02_00001_.png`: 可用, 中央出现发光水池, 更适合作为特殊关卡.

### 冰封遗迹

- `frozen_ruins_v01_00001_.png`: 可用, 雪山和冰湖构图清楚, 遗迹特征不足.
- `frozen_ruins_v02_00001_.png`: 可用, 冰晶山峰辨识度高, 遗迹特征不足.

### 晨曦草原

- `sunrise_meadow_v01_00001_.png`: 可用, 与现有背景色彩和构图最接近.
- `sunrise_meadow_v02_00001_.png`: 次选, 画面内部生成了上下深色条.

### 熔火峡谷

- `volcanic_canyon_v01_00001_.png`: 可用, 峡谷和熔岩河流清楚.
- `volcanic_canyon_v02_00001_.png`: 可用, 颜色更明亮, 场景层次更丰富.

输出根目录:

```text
output/KittyLegendCandidates/Calibration/Background/Environment
```

## 下一步模型要求

图标工作流需要能够稳定生成单个居中的 3D 游戏图标, 并明确理解武器, 护甲, 道具和技能符号. 推荐先增加 SDXL 3D icon LoRA, 用 3 张探针验证装备, 道具和技能, 再决定是否全量排队.

不要在未通过探针时直接生成全部 1044 张图标候选.

## 3D Icon LoRA 探针

已安装:

- `3d-icon-SDXL-LoRA.safetensors`.
- `3d-icon-SDXL-LoRA_emb.safetensors`.

工作流只对图标使用 LoRA, model strength 为 `0.85`, clip strength 为 `0`. Embedding 通过 `embedding:3d-icon-SDXL-LoRA_emb` 触发.

第一次 LoRA 探针使用较长提示词, 3D 风格已生效, 但主体语义仍不合格. 第二次使用模型卡风格的短提示词后:

- 嗜血之握: 主体可识别为红色装甲手套, 但出现碎片和裁切, 需要继续筛选.
- 金币: 金币语义正确, 但出现展示台和过多散落金币.
- 守护壁垒: 已生成蓝色防护罩, 语义基本正确.

结论: LoRA 可以改善图标风格和主体理解. 应继续小批量生成并筛选, 暂不直接启动全部图标.

## LoRA 装备小批量

运行目录:

```text
output/KittyLegendCandidates/LoraCalibration/Equipment/10001
```

生成了嗜血套装前 4 个位置, 每个位置 3 张, 共 12 张.

- 嗜血之握: v2 和 v3 能识别为装甲手套. v1 存在多余装饰和碎片.
- 嗜血之冠: 3 张均被生成成带皇冠的软体角色, 失败.
- 嗜血之带: 生成卷尺状或软体角色物体, 失败.
- 嗜血之甲: 生成爱心按钮或软体角色, 失败.

结论: AnythingXL 与 3D Icon LoRA 的组合仍不能稳定理解装备类别. 除护手外, 其余位置不满足批量生产要求. 应使用该 LoRA 对应的原版 SDXL 1.0 checkpoint 重新探针, 或改用提示词理解更强的图像模型.

## SDXL Base 1.0 下载尝试

官方模型文件:

```text
https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/blob/main/sd_xl_base_1.0.safetensors
```

目标路径:

```text
D:\Program Files\ComfyUI\ComfyUI-Shared\models\checkpoints\sd_xl_base_1.0.safetensors
```

官方页面信息:

- 文件大小: `6.94 GB`.
- SHA256: `31e35c80fc4829d14f90153f4c74cd59c90b779f6afe05a74cd6120b893f7e5b`.

命令行下载无法连接 Hugging Face. 浏览器下载在 `6 MB` 后停止增长. Windows BITS 后台任务停留在 `Connecting`, 未创建目标文件. 已停止两个挂起任务并清理 `6 MB` 的未完成浏览器临时文件.

该方案仅用于验证 LoRA 的原始训练基座. 后续决定改用更符合 KayKit 方向的 DynaVision XL checkpoint, 不再等待 SDXL Base 1.0.

## DynaVision XL 标定

已从 Civitai 官方模型页下载 `DynaVisionXL_0.6.1.0.fp16.safetensors`.

- 版本: `Release_v0.6.1.0-bakedvae`.
- 文件大小: `6938041130` 字节.
- SHA256: `d559ddef2787ed909d75ceb6b552f7c807fb30d2e4d5141eebd3c901025443a6`.
- Base Model: `SDXL 1.0`.
- 类型: `Checkpoint Merge`.
- VAE: 已内置.

背景继续使用 AnythingXL. 图标改用 DynaVision XL. 第一轮关闭 3D Icon LoRA, 先验证 checkpoint 自身对护手, 皇冠, 腰带, 胸甲, 金币和护盾技能的主体理解.

### 第一轮结果

输出目录:

```text
output/KittyLegendCandidates/DynaProbe
```

- 嗜血之握: 3 张均识别为装甲护手, v1 和 v3 为单件, 通过.
- 嗜血之冠: 被 `war crown helmet` 引导为带怪物面部的头盔, 模型主体理解正常, 提示词需要去除歧义.
- 嗜血之带: v2 为干净腰带, v1 和 v3 被叙事词引导出怪物面部.
- 嗜血之甲: v1 和 v3 为无人胸甲, v2 生成人物穿戴.
- 金币: 金币语义正确, 但出现多堆硬币和伪文字.
- 守护壁垒: `protective dome` 被理解为水晶圆顶, 需要明确使用盾牌主体.

### 第二轮短提示词结果

输出目录:

```text
output/KittyLegendCandidates/DynaPromptV2
```

- 嗜血之冠: 3 张均为独立开放式红黑王冠, 通过.
- 嗜血之带: 3 张均为独立腰带, 通过.
- 嗜血之甲: 3 张均为无人胸甲外壳, 通过.
- 守护壁垒: 3 张均为三盾防护构图, 通过.
- 金币: 金币主体正确, 但堆叠数量和伪文字仍不稳定.

### 六装备位和单金币补充验证

输出目录:

```text
output/KittyLegendCandidates/DynaEquipmentV2
output/KittyLegendCandidates/DynaPromptV3
```

- 嗜血之靴: 1 张单靴和 2 张成对靴子, 均可作为靴部位候选.
- 嗜血之裤: v1 和 v2 仍带隐形人物穿戴姿态, v3 为无人腿甲候选. 该部位需要继续筛选.
- 金币: 改为单枚猫爪金币后, 3 张均无伪文字和散落硬币, 通过.

### 饰品, 道具和技能批次

输出目录:

```text
output/KittyLegendCandidates/DynaBatchV1
```

共生成 36 张:

- 饰品: 4 个配置, 每个 3 张, 共 12 张.
- 道具: 3 个配置, 每个 3 张, 共 9 张.
- 技能: 5 个配置, 每个 3 张, 共 15 张.

抽查结论:

- 血核铠, 电刀和挨打回能主体清楚, 可用.
- 复活甲 v2 为无人翼形复活护符, 可用. v1 和 v3 生成人物, 不选.
- 召唤券, 强化石和体力药水主体清楚. 强化石优先选无伪符号的 v2.
- 圣锤裁决, 永冻领域, 过载模式和万毒噬心构图清楚, 可用.
- 深渊领域主体偏有机触手, 语义可辨认, 但建议结合其余两个 variant 再筛选.

最终结论: DynaVision XL 已通过主体语义验证, 但单独使用时过于接近高光 PBR 产品渲染, 不能直接作为 KayKit 风格成品. 它比 AnythingXL 更适合作为图标主体 checkpoint, 但必须配合低模提示词和 3D Icon LoRA.

## KayKit 风格对照

对照清单:

```text
tools/assets/comfyui/prompts/KayKitStyleCalibration.json
```

输出目录:

```text
output/KittyLegendCandidates/KayKitStyleV1
```

使用护手, 金币和永冻领域三个主体, 相同 seed 分别测试 `0.25`, `0.4`, `0.55` 三档 LoRA model strength. 每档生成 2 个 seed, 共 18 张. 统一使用 `768x768`, 28 steps, CFG `5.5`.

- `0.25`: 已转为低模色块, 但仍保留较明显的产品渲染圆角和高光.
- `0.4`: 主体稳定, 面数感和大色块清楚, 结构细节适中, 两个 seed 均通过.
- `0.55`: 风格最简化, 但金币边缘和技能轮廓开始出现细节损失或额外形变.

结论: 生产图标使用 `0.4` LoRA 强度. 全局提示词强调 `very low-poly`, `flat-shaded`, `matte painted plastic`, `broad flat color faces`. 全局负向提示词排除 `photorealistic`, `PBR`, `glossy surface`, `ray tracing`, `intricate details` 和复杂棚拍光照. 当前无需更换 checkpoint.

### 生产清单复测

输出目录:

```text
output/KittyLegendCandidates/KayKitProductionProbe
output/KittyLegendCandidates/KayKitProductionProbeV2
```

- 护手: 原生产提示词配合全局 `0.4` LoRA 后转为简洁红灰低模护手, 通过.
- 金币: 第一版旧提示词生成猫脸. 将主体改为 `paw-print symbol` 并排除猫和面部后, 第二版生成简洁猫爪金币, 通过.
- 永冻领域: 第一版旧提示词中的 `crystalline ice ring` 引入碎冰. 改为雪花和厚圆环后, 第二版生成大色块雪花圆章, 通过.

生产清单已启用 `0.4` LoRA, 图标尺寸 `768x768`, 28 steps 和 CFG `5.5`. 背景仍保留原有模型, 尺寸和采样参数.

## 指定参考图风格校准

参考图来源:

- 背景: `Assets/Art/Textures/Bg/background.png`.
- 装备: `Reference/图标/icon_equipment_101011.png`, `icon_equipment_102014.png`, `icon_equipment_103343.png`.
- 道具: `Reference/图标/icon_item_20001.png`, `icon_item_50001.png`, `icon_item_90002.png`.
- 技能: `Reference/图标/技能图标/icon_skill_1001.png`, `icon_skill_1014.png`, `icon_skill_3011.png`.

安装组件:

- ComfyUI IP-Adapter 节点: `comfyorg/comfyui-ipadapter`.
- CLIP Vision: `CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors`, SHA256 `6ca9667da1ca9e0b0f75e46bb030f7e011f44f86cbfb8d5a36590fcd7507b030`.
- IP-Adapter: `ip-adapter-plus_sdxl_vit-h.safetensors`, SHA256 `3f5062b8400c94b7159665b21ba5c62acdcd7682262743d7f2aefedef00e6581`.

第一轮正式输出:

```text
output/KittyLegendCandidates/ReferenceStyleV1
```

共 24 张, 包含 3 个背景, 3 个装备, 3 个道具和 3 个技能, 每个主题 2 个 seed.

背景结论:

- `Background/enchanted_forest/Reference/enchanted_forest_v02_00001_.png`: 推荐. 前景花草, 圆润树形和高饱和云层稳定.
- `Background/sunlit_meadow/Reference/sunlit_meadow_v01_00001_.png`: 推荐. 与原背景的阳光草甸方向最接近.
- `Background/sunlit_meadow/Reference/sunlit_meadow_v02_00001_.png`: 推荐. 构图更开阔, 适合战斗区域留空.
- 第一轮两张 `snowy_valley`: 未形成雪地, 不选.

装备结论:

- `Equipment/scarlet_sword/Reference/scarlet_sword_v01_00001_.png`: 推荐. 浅蓝底板, 红色描边和完整长剑主体均稳定.
- `Equipment/scarlet_sword/Reference/scarlet_sword_v02_00001_.png`: 推荐. 主体更简洁, 但没有完整外框.
- `Equipment/storm_spear/Reference/storm_spear_v02_00001_.png`: 推荐. 单件战矛完整, v1 出现多支装饰矛, 不选.
- 两张 `forest_robe`: 均生成人物穿戴, 不符合空装备图标要求.

道具结论:

- 两张 `lion_token`: 主体清楚, v2 的方形底板更接近参考图.
- 两张 `phoenix_amulet`: 主体清楚, v2 的护符结构和粉色底板更稳定.
- 两张 `starlight_potion`: 均出现额外瓶塞或第二瓶, 不作为单件道具成品.

技能结论:

- 两张 `flame_judgment`: 推荐. 红橙爆发构图清楚, v1 的方形技能底板更接近参考图.
- 两张 `frozen_domain`: 推荐. 冰系角色和圆形领域语义清楚.
- 两张 `radiant_blessing`: 推荐. 金色猫灵和治疗水池语义清楚, v1 构图更紧凑.

补充修正输出:

```text
output/KittyLegendCandidates/ReferenceStyleV2
```

- `Background/snowy_valley/Reference/snowy_valley_v01_00001_.png`: 推荐. 高降噪后形成明确雪山, 冻湖和松树.
- `Background/snowy_valley/Reference/snowy_valley_v02_00001_.png`: 推荐. 留空区域更大, 更适合战斗背景.
- 两张 `forest_robe`: 仍被 DynaVision 解释为穿戴角色, 该类装备需要更换更纯粹的空胸甲参考图, 或改用局部遮罩和 ControlNet.
- `Item/starlight_potion/Reference/starlight_potion_v01_00001_.png`: 主瓶可用, 但左侧仍有一个松散瓶塞, 需要裁切或局部清理.
- `Item/starlight_potion/Reference/starlight_potion_v02_00001_.png`: 仍有第二瓶, 不选.

最终参数:

- 背景: AnythingXL, img2img denoise `0.55-0.85`, IP-Adapter weight `0.2`, style boost `0.5`.
- 图标: DynaVision XL, 不加载 3D Icon LoRA, IP-Adapter weight `0.35`, style boost `0.7`.
- 采样: `DPM++ 2M SDE`, `Karras`, 30 steps, CFG `5.5`.

结论: 指定图片生成已可稳定复现. 背景必须使用 img2img 保留原图的光影和细节密度. 图标需要 DynaVision 保证主体语义, 再由低权重 IP-Adapter 拉向参考图的浅色底板和彩色描边. 战袍和单瓶药剂暴露的是主体约束问题, 不是参考图节点失效.
