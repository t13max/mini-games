#!/bin/bash
set -euo pipefail

script_path="${BASH_SOURCE[0]}"
script_dir="$(cd -- "${script_path%/*}" && pwd)"

python - "$script_dir" "$@" <<'PY'
import argparse
import json
import pathlib
import sys
import urllib.request
import uuid


def parse_args():
    parser = argparse.ArgumentParser(description="批量提交 ComfyUI 候选图任务.")
    parser.add_argument("--comfy-url", default="http://127.0.0.1:8188")
    parser.add_argument("--manifest-path")
    parser.add_argument("--run-name", default="Calibration")
    parser.add_argument("--start-index", type=int, default=0)
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args(sys.argv[2:])


def request_json(url, method="GET", body=None, timeout=30):
    data = None if body is None else json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    request = urllib.request.Request(url, data=data, method=method, headers={"Content-Type": "application/json; charset=utf-8"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def candidate_list(manifest, run_name):
    candidates = []
    for asset in manifest["Assets"]:
        for variant in range(1, int(asset["Variants"]) + 1):
            seed = int(asset["SeedBase"]) + variant - 1
            output_prefix = f"KittyLegendCandidates/{run_name}/{asset['Category']}/{asset.get('GroupId', '')}/{asset['Id']}/{asset['Id']}_v{variant:02d}"
            category_negative = manifest["BackgroundNegativePrompt"] if asset["Category"] == "Background" else manifest["IconNegativePrompt"]
            asset_negative = str(asset.get("NegativePrompt", ""))
            candidates.append({
                "Category": asset["Category"], "GroupId": asset.get("GroupId", ""), "Id": asset["Id"], "Name": asset["Name"], "Description": asset["Description"],
                "Prompt": asset["Prompt"], "NegativePrompt": category_negative if not asset_negative.strip() else f"{category_negative}, {asset_negative}",
                "UseIconLora": bool(asset.get("UseIconLora", manifest.get("UseIconLora", False))),
                "IconLoraModelStrength": float(asset.get("IconLoraModelStrength", manifest.get("IconLoraModelStrength", 0))),
                "Width": int(manifest.get("IconWidth", asset["Width"])) if asset["Category"] != "Background" else int(asset["Width"]),
                "Height": int(manifest.get("IconHeight", asset["Height"])) if asset["Category"] != "Background" else int(asset["Height"]),
                "Steps": int(manifest.get("IconSteps", manifest["Steps"])) if asset["Category"] != "Background" else int(manifest["Steps"]),
                "Cfg": float(manifest.get("IconCfg", manifest["Cfg"])) if asset["Category"] != "Background" else float(manifest["Cfg"]),
                "OutputWidth": int(asset.get("OutputWidth", asset["Width"])), "OutputHeight": int(asset.get("OutputHeight", asset["Height"])),
                "Variant": variant, "Seed": seed, "OutputPrefix": output_prefix,
            })
    return candidates


def prompt_graph(manifest, candidate):
    checkpoint = manifest["BackgroundCheckpoint"] if candidate["Category"] == "Background" else manifest["IconCheckpoint"]
    use_lora = candidate["Category"] != "Background" and candidate["UseIconLora"]
    model_source = ["9", 0] if use_lora else ["1", 0]
    clip_source = ["9", 1] if use_lora else ["1", 1]
    positive_prompt = f"{manifest['IconPromptPrefix']}{candidate['Prompt']}" if use_lora else candidate["Prompt"]
    graph = {
        "1": {"inputs": {"ckpt_name": checkpoint}, "class_type": "CheckpointLoaderSimple", "_meta": {"title": "Load Checkpoint"}},
        "2": {"inputs": {"width": candidate["Width"], "height": candidate["Height"], "batch_size": 1}, "class_type": "EmptyLatentImage", "_meta": {"title": "Create Latent"}},
        "3": {"inputs": {"text": positive_prompt, "clip": clip_source}, "class_type": "CLIPTextEncode", "_meta": {"title": "Positive Prompt"}},
        "4": {"inputs": {"text": candidate["NegativePrompt"], "clip": clip_source}, "class_type": "CLIPTextEncode", "_meta": {"title": "Negative Prompt"}},
        "5": {"inputs": {"seed": candidate["Seed"], "steps": candidate["Steps"], "cfg": candidate["Cfg"], "sampler_name": manifest["Sampler"], "scheduler": manifest["Scheduler"], "denoise": 1, "model": model_source, "positive": ["3", 0], "negative": ["4", 0], "latent_image": ["2", 0]}, "class_type": "KSampler", "_meta": {"title": "Sample"}},
        "6": {"inputs": {"samples": ["5", 0], "vae": ["1", 2]}, "class_type": "VAEDecode", "_meta": {"title": "Decode"}},
    }
    if use_lora:
        graph["9"] = {"inputs": {"lora_name": manifest["IconLora"], "strength_model": candidate["IconLoraModelStrength"], "strength_clip": float(manifest["IconLoraClipStrength"]), "model": ["1", 0], "clip": ["1", 1]}, "class_type": "LoraLoader", "_meta": {"title": "Load Icon LoRA"}}
    if candidate["Category"] == "Background":
        graph["7"] = {"inputs": {"upscale_method": "lanczos", "width": candidate["OutputWidth"], "height": candidate["OutputHeight"], "crop": "center", "image": ["6", 0]}, "class_type": "ImageScale", "_meta": {"title": "Scale Output"}}
        graph["8"] = {"inputs": {"filename_prefix": candidate["OutputPrefix"], "images": ["7", 0]}, "class_type": "SaveImage", "_meta": {"title": "Save Candidate"}}
    else:
        graph["7"] = {"inputs": {"filename_prefix": candidate["OutputPrefix"], "images": ["6", 0]}, "class_type": "SaveImage", "_meta": {"title": "Save Candidate"}}
    return graph


script_dir = pathlib.Path(sys.argv[1])
args = parse_args()
manifest_path = pathlib.Path(args.manifest_path) if args.manifest_path else script_dir / "prompts/CalibrationAssets.json"
manifest_path = manifest_path.resolve()
with manifest_path.open(encoding="utf-8-sig") as stream:
    manifest = json.load(stream)

all_candidates = candidate_list(manifest, args.run_name)
if args.start_index < 0 or args.start_index >= len(all_candidates):
    raise ValueError(f"StartIndex is out of range. Valid range: 0-{len(all_candidates) - 1}.")
selected = all_candidates[args.start_index:]
if args.limit > 0:
    selected = selected[:args.limit]

print(f"Manifest: {manifest_path}")
print(f"Candidate count: {len(all_candidates)}")
print(f"Selected count: {len(selected)}")
if args.dry_run:
    for candidate in selected:
        prompt_graph(manifest, candidate)
        print(f"{candidate['Category']}\t{candidate.get('GroupId', '')}\t{candidate['Id']}\t{candidate['Name']}\tv{candidate['Variant']}\t{candidate['Seed']}\t{candidate['OutputPrefix']}")
    raise SystemExit(0)

checkpoint_info = request_json(f"{args.comfy_url.rstrip('/')}/object_info/CheckpointLoaderSimple", timeout=15)
available_checkpoints = checkpoint_info["CheckpointLoaderSimple"]["input"]["required"]["ckpt_name"][0]
for checkpoint in dict.fromkeys((manifest["BackgroundCheckpoint"], manifest["IconCheckpoint"])):
    if checkpoint not in available_checkpoints:
        raise RuntimeError(f"ComfyUI checkpoint not found: {checkpoint}")

client_id = uuid.uuid4().hex
for index, candidate in enumerate(selected, 1):
    response = request_json(f"{args.comfy_url.rstrip('/')}/prompt", method="POST", body={"prompt": prompt_graph(manifest, candidate), "client_id": client_id})
    print(f"[{index}/{len(selected)}] {candidate['Category']}/{candidate['Id']}/v{candidate['Variant']} seed={candidate['Seed']} prompt_id={response['prompt_id']}")
print(f"Submitted {len(selected)} candidates to the ComfyUI queue.")
PY
