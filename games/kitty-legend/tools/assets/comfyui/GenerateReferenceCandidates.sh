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
    parser = argparse.ArgumentParser(description="批量提交带参考图的 ComfyUI 候选图任务.")
    parser.add_argument("--comfy-url", default="http://127.0.0.1:8188")
    parser.add_argument("--manifest-path")
    parser.add_argument("--run-name", default="ReferenceStyleV1")
    parser.add_argument("--start-index", type=int, default=0)
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--compare-without-reference", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args(sys.argv[2:])


def request_json(url, method="GET", body=None, timeout=30):
    data = None if body is None else json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    request = urllib.request.Request(url, data=data, method=method, headers={"Content-Type": "application/json; charset=utf-8"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def candidate_list(manifest, run_name, include_baseline):
    candidates = []
    for asset in manifest["Assets"]:
        for variant in range(1, int(asset["Variants"]) + 1):
            for mode in (["Baseline", "Reference"] if include_baseline else ["Reference"]):
                category_negative = manifest["BackgroundNegativePrompt"] if asset["Category"] == "Background" else manifest["IconNegativePrompt"]
                asset_negative = str(asset.get("NegativePrompt", ""))
                checkpoint = asset.get("Checkpoint", manifest["BackgroundCheckpoint"] if asset["Category"] == "Background" else manifest["IconCheckpoint"])
                candidates.append({
                    "Category": asset["Category"], "Id": asset["Id"], "Name": asset["Name"], "Description": asset["Description"], "Prompt": asset["Prompt"],
                    "NegativePrompt": category_negative if not asset_negative.strip() else f"{category_negative}, {asset_negative}", "Checkpoint": checkpoint,
                    "ReferenceImage": str(asset["ReferenceImage"]),
                    "ReferenceWeight": float(asset.get("ReferenceWeight", manifest["BackgroundReferenceWeight"] if asset["Category"] == "Background" else manifest["IconReferenceWeight"])),
                    "StyleBoost": float(asset.get("StyleBoost", manifest["BackgroundStyleBoost"] if asset["Category"] == "Background" else manifest["IconStyleBoost"])),
                    "Width": int(asset["Width"]), "Height": int(asset["Height"]), "OutputWidth": int(asset.get("OutputWidth", asset["Width"])), "OutputHeight": int(asset.get("OutputHeight", asset["Height"])),
                    "Denoise": float(asset.get("Denoise", manifest["BackgroundDenoise"] if asset["Category"] == "Background" else 1.0)),
                    "Variant": variant, "Seed": int(asset["SeedBase"]) + variant - 1, "Mode": mode,
                    "OutputPrefix": f"KittyLegendCandidates/{run_name}/{asset['Category']}/{asset['Id']}/{mode}/{asset['Id']}_v{variant:02d}",
                })
    return candidates


def prompt_graph(manifest, candidate):
    sample_model = ["1", 0]
    sample_latent = ["5", 0]
    graph = {
        "1": {"inputs": {"ckpt_name": candidate["Checkpoint"]}, "class_type": "CheckpointLoaderSimple", "_meta": {"title": "Load Checkpoint"}},
        "5": {"inputs": {"width": candidate["Width"], "height": candidate["Height"], "batch_size": 1}, "class_type": "EmptyLatentImage", "_meta": {"title": "Create Latent"}},
        "6": {"inputs": {"text": candidate["Prompt"], "clip": ["1", 1]}, "class_type": "CLIPTextEncode", "_meta": {"title": "Positive Prompt"}},
        "7": {"inputs": {"text": candidate["NegativePrompt"], "clip": ["1", 1]}, "class_type": "CLIPTextEncode", "_meta": {"title": "Negative Prompt"}},
    }
    if candidate["Mode"] == "Reference":
        graph["2"] = {"inputs": {"image": candidate["ReferenceImage"], "upload": "image"}, "class_type": "LoadImage", "_meta": {"title": "Load Style Reference"}}
        graph["3"] = {"inputs": {"model": ["1", 0], "preset": "PLUS (high strength)"}, "class_type": "IPAdapterUnifiedLoader", "_meta": {"title": "Load IP-Adapter Plus"}}
        graph["4"] = {"inputs": {"model": ["3", 0], "ipadapter": ["3", 1], "image": ["2", 0], "weight": candidate["ReferenceWeight"], "style_boost": candidate["StyleBoost"], "combine_embeds": "average", "start_at": float(manifest["ReferenceStartAt"]), "end_at": float(manifest["ReferenceEndAt"]), "embeds_scaling": "K+V w/ C penalty"}, "class_type": "IPAdapterPreciseStyleTransfer", "_meta": {"title": "Precise Style Transfer"}}
        sample_model = ["4", 0]
        if candidate["Category"] == "Background":
            graph["12"] = {"inputs": {"upscale_method": "lanczos", "width": candidate["Width"], "height": candidate["Height"], "crop": "center", "image": ["2", 0]}, "class_type": "ImageScale", "_meta": {"title": "Scale Reference"}}
            graph["13"] = {"inputs": {"pixels": ["12", 0], "vae": ["1", 2]}, "class_type": "VAEEncode", "_meta": {"title": "Encode Reference"}}
            sample_latent = ["13", 0]
    graph["8"] = {"inputs": {"seed": candidate["Seed"], "steps": int(manifest["Steps"]), "cfg": float(manifest["Cfg"]), "sampler_name": str(manifest["Sampler"]), "scheduler": str(manifest["Scheduler"]), "denoise": candidate["Denoise"], "model": sample_model, "positive": ["6", 0], "negative": ["7", 0], "latent_image": sample_latent}, "class_type": "KSampler", "_meta": {"title": "Sample"}}
    graph["9"] = {"inputs": {"samples": ["8", 0], "vae": ["1", 2]}, "class_type": "VAEDecode", "_meta": {"title": "Decode"}}
    if candidate["Category"] == "Background":
        graph["10"] = {"inputs": {"upscale_method": "lanczos", "width": candidate["OutputWidth"], "height": candidate["OutputHeight"], "crop": "center", "image": ["9", 0]}, "class_type": "ImageScale", "_meta": {"title": "Scale Background"}}
        graph["11"] = {"inputs": {"filename_prefix": candidate["OutputPrefix"], "images": ["10", 0]}, "class_type": "SaveImage", "_meta": {"title": "Save Candidate"}}
    else:
        graph["10"] = {"inputs": {"filename_prefix": candidate["OutputPrefix"], "images": ["9", 0]}, "class_type": "SaveImage", "_meta": {"title": "Save Candidate"}}
    return graph


script_dir = pathlib.Path(sys.argv[1])
args = parse_args()
manifest_path = pathlib.Path(args.manifest_path) if args.manifest_path else script_dir / "prompts/ReferenceStyleCalibration.json"
manifest_path = manifest_path.resolve()
with manifest_path.open(encoding="utf-8-sig") as stream:
    manifest = json.load(stream)

all_candidates = candidate_list(manifest, args.run_name, args.compare_without_reference)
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
        print(f"{candidate['Category']}\t{candidate['Id']}\t{candidate['Name']}\t{candidate['Mode']}\tv{candidate['Variant']}\t{candidate['Seed']}\t{candidate['Checkpoint']}\t{candidate['ReferenceImage']}\t{candidate['OutputPrefix']}")
    raise SystemExit(0)

base_url = args.comfy_url.rstrip("/")
for node_type in ("CheckpointLoaderSimple", "LoadImage", "IPAdapterUnifiedLoader", "IPAdapterPreciseStyleTransfer"):
    node_info = request_json(f"{base_url}/object_info/{node_type}")
    if node_type not in node_info:
        raise RuntimeError(f"ComfyUI node not found: {node_type}")
checkpoint_info = request_json(f"{base_url}/object_info/CheckpointLoaderSimple")
available_checkpoints = checkpoint_info["CheckpointLoaderSimple"]["input"]["required"]["ckpt_name"][0]
required_checkpoints = dict.fromkeys(asset.get("Checkpoint", manifest["BackgroundCheckpoint"] if asset["Category"] == "Background" else manifest["IconCheckpoint"]) for asset in manifest["Assets"])
for checkpoint in required_checkpoints:
    if checkpoint not in available_checkpoints:
        raise RuntimeError(f"ComfyUI checkpoint not found: {checkpoint}")

client_id = uuid.uuid4().hex
for index, candidate in enumerate(selected, 1):
    response = request_json(f"{base_url}/prompt", method="POST", body={"prompt": prompt_graph(manifest, candidate), "client_id": client_id})
    print(f"[{index}/{len(selected)}] {candidate['Category']}/{candidate['Id']}/{candidate['Mode']}/v{candidate['Variant']} seed={candidate['Seed']} prompt_id={response['prompt_id']}")
print(f"Submitted {len(selected)} reference candidates to the ComfyUI queue.")
PY
