#!/usr/bin/env python3
"""hexforge-art.py — generate HEXFORGE art through OpenRouter (gemini image models).

    art.py anchor                 generate the style anchor
    art.py batch <file.json>      generate a list, using the anchor as style reference
    art.py crop <dir>             square-crop + resize everything in dir

Each item is saved as <id>.png at 1408x768; the crop step makes a 256px square tile.
"""
import base64
import json
import os
import re
import sys
import urllib.request

ROOT = "/root/projects/hexforge/art"
ANCHOR = os.path.join(ROOT, "anchor.png")
MODEL = "google/gemini-3.1-flash-image"

STYLE = (
    "Style: flat vector game icon, thick dark outline, limited palette of violet #A98BFF, "
    "spring green #57E39B, warm gold #F5C86B and near-black #0B0913, one soft inner glow, "
    "centred on a plain near-black background, no text, no frame, no drop shadow outside the subject. "
)


def key():
    for line in open("/root/.hermes/.env"):
        if line.startswith("OPENROUTER_API_KEY"):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("no key")


def data_url(path):
    with open(path, "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode()


def generate(prompt, out, ref=None):
    content = [{"type": "text", "text": prompt}]
    if ref and os.path.exists(ref):
        content.append({"type": "image_url", "image_url": {"url": data_url(ref)}})
        content.append({"type": "text", "text": "Match the drawing style, outline weight and palette of the reference image exactly."})
    body = json.dumps({"model": MODEL, "messages": [{"role": "user", "content": content}],
                       "modalities": ["image", "text"]}).encode()
    req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=body,
                                 headers={"Authorization": "Bearer " + key(), "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        d = json.load(r)
    if "error" in d:
        return False, str(d["error"])[:200]
    imgs = d["choices"][0]["message"].get("images") or []
    if not imgs:
        return False, "no image returned"
    url = imgs[0].get("image_url", {}).get("url") if isinstance(imgs[0], dict) else imgs[0]
    m = re.match(r"data:image/(\w+);base64,(.*)", url or "", re.S)
    if not m:
        return False, "unexpected image payload"
    with open(out, "wb") as f:
        f.write(base64.b64decode(m.group(2)))
    return True, round(d.get("usage", {}).get("cost", 0), 4)


def main():
    os.makedirs(ROOT, exist_ok=True)
    cmd = sys.argv[1] if len(sys.argv) > 1 else "anchor"

    if cmd == "anchor":
        ok, info = generate(
            STYLE + "Subject: a cut emerald-green herb bundle tied with violet cord, three leaves, "
            "glowing softly from inside. This is the style anchor for a whole icon set.", ANCHOR)
        print("anchor", "ok" if ok else "fail", info)
        return 0 if ok else 1

    if cmd == "batch":
        items = json.load(open(sys.argv[2]))
        total = 0
        for it in items:
            out = os.path.join(ROOT, it["id"] + ".png")
            if os.path.exists(out):
                print(it["id"], "skip (exists)")
                continue
            ok, info = generate(STYLE + "Subject: " + it["prompt"], out, ANCHOR)
            if ok:
                total += float(info or 0)
            print(it["id"], "ok" if ok else "FAIL", info, flush=True)
        print("spent $", round(total, 3))
        return 0

    if cmd == "crop":
        from PIL import Image
        d = sys.argv[2] if len(sys.argv) > 2 else ROOT
        for f in sorted(os.listdir(d)):
            if not f.endswith(".png") or f.startswith("t_"):
                continue
            im = Image.open(os.path.join(d, f)).convert("RGB")
            w, h = im.size
            s = min(w, h)
            im = im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2))
            im = im.resize((256, 256), Image.Resampling.LANCZOS)
            im.save(os.path.join(d, "t_" + f.replace(".png", ".webp")), "WEBP", quality=88, method=6)
            print("cropped", f)
        return 0
    return 2


if __name__ == "__main__":
    sys.exit(main())
