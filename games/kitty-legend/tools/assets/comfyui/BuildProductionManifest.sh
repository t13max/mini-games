#!/bin/bash
set -euo pipefail

script_path="${BASH_SOURCE[0]}"
script_dir="$(cd -- "${script_path%/*}" && pwd)"

python - "$script_dir" "$@" <<'PY'
import argparse
import json
import pathlib
import re
import sys


parser = argparse.ArgumentParser(description="从游戏配置生成 ComfyUI 生产清单.")
parser.add_argument("--output-path")
parser.add_argument("--variants", type=int, default=4)
args = parser.parse_args(sys.argv[2:])
script_dir = pathlib.Path(sys.argv[1])
output_path = pathlib.Path(args.output_path) if args.output_path else script_dir / "prompts/ReferenceStyleProduction.json"
if args.variants <= 0:
    raise ValueError("Variants must be greater than zero.")


def rows(name):
    with (script_dir / "../../../mods/vanilla/tables" / f"{name}.json").resolve().open(encoding="utf-8-sig") as stream:
        return json.load(stream)


def skill_visual_tags(text):
    rules = [
        (r"护盾|庇护|壁垒|防御|装甲", "a luminous protective shield"), (r"回复|治疗|吸血|重生|复活", "a warm healing glow"),
        (r"冰|冻|寒霜", "cyan frost crystals"), (r"火|灼烧|点燃|炼狱", "red-orange magical flames"), (r"电|闪电|电弧|过载", "blue lightning arcs"),
        (r"毒|中毒|腐蚀", "emerald venom droplets"), (r"暗|影|亡|骨|灵魂|死神|深渊", "violet shadow energy"), (r"光|圣|希望|信仰", "golden holy rays"),
        (r"箭|弓|弩|射击|狙击|枪|弹|飞弹", "a clear projectile streak"), (r"斧|剑|刀|锤|拳|矛|叉|镰|击|劈|斩|刺", "a bold weapon impact arc"),
        (r"变身|巨人|狼人|恶魔|巨像", "an empowered transformation silhouette"), (r"召唤|小兵|分身|火车|骨墙|帐篷|餐桌", "small summoned silhouettes"),
        (r"攻速|MoveSpeed|极速|疾风|闪避", "fast curved motion lines"), (r"眩晕|击退|恐惧|嘲讽|减速|控制|冻结", "a circular control shockwave"), (r"能量", "bright energy sparks"),
    ]
    tags = [tag for pattern, tag in rules if re.search(pattern, text)]
    return ", ".join((tags or ["a focused magical impact"])[:3])


equipment_themes = {
    0: "traveler gear, warm brown leather, teal cloth and small brass accents", 10001: "blood-drinker gear, crimson leather, dark steel and ruby accents",
    10002: "storm gear, cobalt cloth, silver metal and lightning motifs", 10003: "berserker gear, scarlet cloth, rugged iron and angular battle marks",
    10004: "arcane gear, violet cloth, gold trim and glowing blue runes", 10005: "bulwark gear, slate steel, heavy plates and square fortress motifs",
    10006: "sanctuary gear, ivory cloth, pale gold trim and soft blue gems", 10007: "gale gear, turquoise cloth, light silver plates and feather motifs",
    10008: "eagle-eye gear, forest green leather, bronze trim and wing motifs", 10009: "phantom gear, indigo cloth, smoky silver plates and crescent motifs",
    10010: "hex gear, magenta cloth, blackened gold and occult rune motifs", 10011: "purification gear, white cloth, aqua crystal and clean sun motifs",
    10012: "armor-breaker gear, burnt orange leather, dark iron and spike motifs", 10013: "magic-piercer gear, deep blue cloth, rose gold and sharp crystal motifs",
}
slot_subjects = {1: "one empty armored gauntlet", 2: "one empty crown-shaped battle helmet", 3: "one wide fantasy waist belt with a central buckle", 4: "one hollow torso chest armor with no wearer", 5: "one matched pair of compact armored boots", 6: "one empty pair of armored leg guards and trousers"}
slot_references = {1: "KittyLegendReferences/Equipment/icon_equipment_101011.png", 2: "KittyLegendReferences/Equipment/icon_equipment_103343.png", 3: "KittyLegendReferences/Equipment/icon_equipment_103343.png", 4: "KittyLegendReferences/Equipment/icon_equipment_103343.png", 5: "KittyLegendReferences/Equipment/icon_equipment_103343.png", 6: "KittyLegendReferences/Equipment/icon_equipment_103343.png"}
accessory_concepts = dict(enumerate([
    "a crimson blood-core armor charm with a heart-shaped ruby core", "a compact stacking sword talisman marked by four red notches", "a dark stacking grimoire talisman with four glowing violet runes",
    "a wounded-hunter crossbow charm with three targeting marks", "a violet ghost blade charm with three afterimages", "a blue lightning dagger charm branching into three sparks",
    "a bronze splash axe charm creating a circular impact wave", "a golden split bow charm firing three curved arrows", "a jade on-hit blade charm wrapped in purple energy",
    "a black-gold execution mask charm with a small red finishing mark", "a black crystal flame charm with a bright magenta core", "a dark burning mask charm surrounded by slow orange flames",
    "a radiant winged revival armor charm protecting a green life gem", "a rugged red gauntlet charm projecting a thick amber shield", "a green healing breastplate charm with a restorative blue aura",
    "a thorn-covered iron breastplate charm reflecting red sparks", "a heavy blue anti-critical shield charm with a broken critical star", "a warm red regeneration breastplate charm with a large heart rune",
    "a violet spellshield veil charm surrounding a spell-blocking bubble", "a dual-resistance stone armor charm with blue and gold defense runes", "a silver damage-sharing pact charm linking two shields",
    "a turquoise hit-energy battery charm spiraling into a bright crystal", "a kill-energy horn charm with gold energy notes", "a blood-cutting crescent scythe charm over a fading red heart",
], 10001))
item_concepts = dict(enumerate([
    "one small stack of bright gold coins stamped with a simple cat paw", "one rolled blue summoning ticket with a gold star seal", "one turquoise experience capsule with sparkling liquid inside",
    "one chunky blue enhancement crystal stone with a tiny hammer mark", "one premium rainbow summoning ticket with five gold stars", "one sealed red stamina potion bottle with a white lightning label",
    "one small green leaf-shaped evolution crystal", "one small green awakening orb with a radiant sun symbol", "one small blue wave-shaped evolution crystal", "one small blue awakening orb with a crescent symbol",
    "one small violet flame-shaped evolution crystal", "one small violet awakening orb with an arcane star symbol", "one small golden wing-shaped evolution crystal", "one small golden awakening orb with a crown symbol",
    "one faceted cyan diamond currency gem with bright white sparkles", "one radiant six-point starshine crystal with layered golden rays",
], 10001))
hero_theme_values = [
    "armored shield guardian", "stone colossus warrior", "survival shotgun ranger", "holy hammer paladin", "abyss greatsword knight", "frost armored guardian", "deep-sea trident devourer",
    "arcane electric core automaton", "raging giant-axe berserker", "skeletal axe revenant", "bone-sword skeleton soldier", "blood-moon werewolf hunter", "heavy mecha gunner",
    "tribal war-axe chieftain", "crimson vampire duelist", "colossal war-machine swordsman", "shadow twin-dagger assassin", "venom crossbow alchemist", "moonlit iaido ninja",
    "infernal dual-blade demon", "wild bat-and-drum raider", "primal spear hunter", "carnival toy-hammer trickster", "cosmic light-sword warrior", "eagle-eyed archer",
    "tactical rifle soldier", "cartoon courier combat car", "long-range sniper", "Christmas toy-soldier commander", "forest shapeshifting spear archer", "feathered blade predator",
    "treasure-collecting blade rogue", "arcane missile wizard", "necromantic green-flame warlock", "soul-reaping scythe necromancer", "potion-throwing broom witch",
    "enchanted-book scholar", "starlight wish mage", "musical harp healer", "nature shapeshifting druid", "Christmas gift healer", "wilderness guide", "dual-form fate warrior",
    "holy-water priest", "radiant light-arrow guardian", "green-energy iron golem", "harvest pitchfork farmer",
]
hero_themes = {index + 1: value for index, value in enumerate(hero_theme_values)}

assets = []
for row in rows("EquipTemplate"):
    subject = slot_subjects[int(row["Slot"])]
    theme = equipment_themes[int(row["SuitId"])]
    assets.append({"Category": "Equipment", "Id": str(row["Id"]), "Name": row["Name"], "Description": row["Desc"], "ReferenceImage": slot_references[int(row["Slot"])], "Prompt": f"{subject} from a coordinated {theme} set, complete equipment fully visible with generous empty margin, centered composition, 2D hand-painted cartoon mobile RPG equipment icon, thick colored outline, broad clean color blocks, soft cel shading, pale cyan radial icon tile, rounded square silver-blue frame, readable silhouette at small size, no text", "NegativePrompt": "wearer, person, character, face, head, hands, feet, body inside armor, mannequin, duplicate equipment, mismatched pair, extra loose pieces", "Width": 768, "Height": 768, "Variants": args.variants, "SeedBase": 960000000 + int(row["Id"]) * 10})
for row in rows("AccessoryTemplate"):
    assets.append({"Category": "Accessory", "Id": str(row["Id"]), "Name": row["Name"], "Description": row["Desc"], "ReferenceImage": "KittyLegendReferences/Item/icon_item_50001.png", "Prompt": f"exactly one {accessory_concepts[int(row['Id'])]}, complete object fully visible with generous empty margin, centered composition, 2D hand-painted cartoon mobile RPG accessory icon, thick warm colored outline, broad clean color blocks, soft cel shading, bright radial icon tile, rounded square silver-blue frame, highly readable at small size, no text", "NegativePrompt": "second accessory, duplicate object, multiple unrelated objects, loose pieces, character wearing the item", "Width": 768, "Height": 768, "Variants": args.variants, "SeedBase": 961000000 + int(row["Id"]) * 10})
for row in rows("ItemTemplate"):
    reference = "KittyLegendReferences/Item/icon_item_20001.png" if int(row["Id"]) in {10003, 10006, 10008, 10010, 10012, 10014} else "KittyLegendReferences/Item/icon_item_90002.png"
    assets.append({"Category": "Item", "Id": str(row["Id"]), "Name": row["Name"], "Description": row["Desc"], "ReferenceImage": reference, "Prompt": f"exactly {item_concepts[int(row['Id'])]}, complete object fully visible with generous empty margin, centered composition, 2D hand-painted cartoon mobile RPG item icon, thick colored outline, broad clean color blocks, soft cel shading, lime and pale-blue radial icon tile, rounded square silver-blue frame, highly readable at small size, no text", "NegativePrompt": "second item, duplicate object, multiple unrelated objects, loose stopper, loose pieces, character, hand", "Width": 768, "Height": 768, "Variants": args.variants, "SeedBase": 962000000 + int(row["Id"]) * 10})
for row in rows("SkillTemplate"):
    match = re.search(r"^hero_(\d+)_", row["Key"])
    theme = hero_themes.get(int(match.group(1)) if match else 0, "small summoned fantasy creature")
    skill_kind = "dramatic ultimate ability" if row["Key"].endswith("_ultimate") else "symbolic passive ability sigil" if row["Key"].endswith("_passive") else "concise attack ability"
    tags = skill_visual_tags(f"{row['Name']} {row['Desc']}")
    reference = "KittyLegendReferences/Skill/icon_skill_3011.png" if "frost" in tags else "KittyLegendReferences/Skill/icon_skill_1014.png" if re.search(r"healing|holy|shield", tags) else "KittyLegendReferences/Skill/icon_skill_1001.png"
    assets.append({"Category": "Skill", "Id": str(row["Id"]), "Name": row["Name"], "Description": row["Desc"], "ReferenceImage": reference, "Prompt": f"one {skill_kind} emblem for a {theme}, showing {tags}, centered symbolic composition, 2D hand-painted cartoon mobile RPG skill icon, thick dark colored outline, broad clean color shapes, soft cel shading, saturated radial icon tile, rounded square warm-gold frame, highly readable at small size, no text", "NegativePrompt": "full character portrait, realistic person, detailed background scene, many tiny objects, illegible composition, duplicated central symbol", "Width": 768, "Height": 768, "Variants": args.variants, "SeedBase": 963000000 + int(row["Id"]) * 10})

backgrounds = [
    ("sunlit_meadow", "阳光草甸", "明亮草甸和浅河.", "sunlit green meadow beside a shallow turquoise river, rounded trees, distant blue mountains, dense colorful flowers", "emerald green, cyan and warm gold", 0.55, 965010000),
    ("enchanted_forest", "魔法森林", "高饱和魔法森林.", "enchanted emerald forest with a winding turquoise stream, glowing flowers, oversized rounded foliage and soft sunbeams", "emerald, aqua and violet", 0.62, 965020000),
    ("snowy_valley", "雪山谷地", "明快雪山谷地.", "cheerful snowy valley with a frozen blue stream, rounded pine trees, lavender mountains and sparkling crystal plants", "cyan, white, lavender and peach", 0.82, 965030000),
    ("autumn_canyon", "秋日峡谷", "暖色秋日峡谷.", "warm autumn canyon with a shallow river, rounded red and gold trees, layered sandstone cliffs and drifting leaves", "orange, coral, gold and turquoise", 0.76, 965040000),
    ("crystal_cavern", "水晶洞窟", "明亮蓝紫水晶洞窟.", "spacious magical cavern with a clear underground stream, large rounded blue crystals, mossy rocks and glowing mushrooms", "blue, violet, aqua and soft pink", 0.8, 965050000),
    ("volcanic_badlands", "熔岩荒原", "卡通熔岩荒原.", "stylized volcanic badlands with a narrow lava river, rounded black rocks, distant volcanoes and hardy glowing plants", "orange, crimson, charcoal and violet", 0.82, 965060000),
    ("moonlit_ruins", "月光遗迹", "宁静月夜遗迹.", "peaceful moonlit fantasy ruins beside a reflective blue stream, rounded ancient arches, luminous flowers and distant mountains", "deep blue, cyan, violet and silver", 0.74, 965070000),
    ("sky_island_coast", "浮空海岸", "清新的浮空岛海岸.", "bright coastal floating islands above a turquoise sea, rounded grassy cliffs, waterfalls, fluffy clouds and tropical flowers", "cyan, sky blue, emerald and warm yellow", 0.8, 965080000),
]
for background_id, name, description, scene, palette, denoise, seed in backgrounds:
    assets.append({"Category": "Background", "Id": background_id, "Name": name, "Description": description, "ReferenceImage": "KittyLegendReferences/Background/background.png", "Prompt": f"wide detailed painterly cartoon fantasy game background, {scene}, layered foreground middle ground and background, rounded simplified shapes, clean expressive brushwork, rich foliage and environmental detail, soft layered light and shadow, {palette} palette, polished colorful mobile game key art, open center area for gameplay, no characters", "Width": 1344, "Height": 768, "OutputWidth": 1920, "OutputHeight": 1080, "Denoise": denoise, "Variants": args.variants, "SeedBase": seed})

manifest = {
    "Version": 1, "SourceTables": ["EquipTemplate", "SuitTemplate", "AccessoryTemplate", "ItemTemplate", "SkillTemplate"],
    "BackgroundCheckpoint": "AnythingXL_xl.safetensors", "IconCheckpoint": "DynaVisionXL_0.6.1.0.fp16.safetensors",
    "BackgroundReferenceWeight": 0.2, "BackgroundStyleBoost": 0.5, "BackgroundDenoise": 0.58, "IconReferenceWeight": 0.35, "IconStyleBoost": 0.7,
    "ReferenceStartAt": 0.0, "ReferenceEndAt": 0.85, "Steps": 30, "Cfg": 5.5, "Sampler": "dpmpp_2m_sde", "Scheduler": "karras",
    "BackgroundNegativePrompt": "photorealistic, realistic photo, 3D render, low-poly 3D model, PBR, ray tracing, cinematic photography, harsh contrast, gritty texture, text, logo, watermark, characters, UI, frame",
    "IconNegativePrompt": "photorealistic, realistic product render, realistic metal, 3D render, low-poly 3D model, PBR, ray tracing, glossy plastic, studio photography, dark background, black background, ornate gothic frame, complex background, cropped object, oversized object, extreme close-up, text, letters, numbers, logo, watermark",
    "Assets": assets,
}
output_path = output_path.resolve()
output_path.parent.mkdir(parents=True, exist_ok=True)
with output_path.open("w", encoding="utf-8", newline="\n") as stream:
    json.dump(manifest, stream, ensure_ascii=False, indent=2)
    stream.write("\n")
print(f"Manifest: {output_path}")
for category in ("Equipment", "Accessory", "Item", "Skill", "Background"):
    count = sum(asset["Category"] == category for asset in assets)
    print(f"{category}: {count} assets, {count * args.variants} candidates")
print(f"Total: {len(assets)} assets, {len(assets) * args.variants} candidates")
PY
