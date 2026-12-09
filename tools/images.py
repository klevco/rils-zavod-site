#!/usr/bin/env python3
"""Картинки для сайта: обложки роликов, фото автора, значки нейросетей, картинка для ссылки (og.jpg).
Запуск: python3 tools/images.py   (исходники лежат в папке проекта bogdan_ai_reels, в репозиторий не попадают)"""
import io
import os
import shutil
import urllib.request

from PIL import Image, ImageDraw, ImageFilter, ImageFont

R = "/Users/bogdan/Claude_projects/bogdan_ai_reels"
RW = R + "/.claude/worktrees/rilsy"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "img")
os.makedirs(OUT, exist_ok=True)
S3 = "https://remotionlambda-eucentral1-ivtm1yiu7y.s3.eu-central-1.amazonaws.com/serafim"

COVERS = {
    "wifi": R + "/.lab/2026-11-17-wifi/oblozhka.jpg",
    "laptop": R + "/.lab/2026-11-18-laptop/oblozhka.jpg",
    "komandy": R + "/.lab/2026-11-13-komandy/oblozhka.jpg",
    "dom": RW + "/.lab/2026-12-01-3d-dom/cover/cover.jpg",
    "professiya": RW + "/.lab/2026-12-02-novaya-professiya/cover/cover.jpg",
    "lenta": RW + "/.lab/2026-12-03-telegram-lenta/cover/cover.jpg",
    "pamyat": R + "/.lab/2026-12-09-noch/rilsy/cover.png",
    "rieltor": R + "/.lab/2026-12-09-noch/pokaz/rolik-rieltora/cover.png",
    "nasmork": S3 + "/2026-09-18/14-58-02-cover.png",
    "domashka": S3 + "/2026-09-05/07-49-19-cover.png",
}


def load(src):
    if src.startswith("http"):
        with urllib.request.urlopen(src) as r:
            return Image.open(io.BytesIO(r.read())).convert("RGB")
    return Image.open(src).convert("RGB")


def fit(im, w, h):
    """Обрезка по центру до пропорции w:h и уменьшение."""
    sw, sh = im.size
    if sw / sh > w / h:
        nw = int(sh * w / h)
        im = im.crop(((sw - nw) // 2, 0, (sw - nw) // 2 + nw, sh))
    else:
        nh = int(sw * h / w)
        im = im.crop((0, (sh - nh) // 2, sw, (sh - nh) // 2 + nh))
    return im.resize((w, h), Image.LANCZOS)


covers = {}
for name, src in COVERS.items():
    im = fit(load(src), 1080, 1920)
    covers[name] = im
    im.resize((480, 854), Image.LANCZOS).save(os.path.join(OUT, f"c-{name}.webp"), "WEBP", quality=78, method=6)
    im.resize((240, 427), Image.LANCZOS).save(os.path.join(OUT, f"c-{name}-s.webp"), "WEBP", quality=74, method=6)
    print("обложка", name)

# фото автора: неподвижный исходник облика, голова и плечи
src = Image.open(R + "/.lab/2026-11-12-avatarka/work/look-source.png").convert("RGB")
w, h = src.size  # 1536x2752
side = int(w * 0.56)
cx, cy = int(w * 0.5), int(h * 0.30)
face = src.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2))
face.resize((320, 320), Image.LANCZOS).save(os.path.join(OUT, "bogdan.webp"), "WEBP", quality=80, method=6)
face.resize((160, 160), Image.LANCZOS).save(os.path.join(OUT, "bogdan-s.webp"), "WEBP", quality=80, method=6)
print("фото автора")

# значки нейросетей (из набора проекта)
for n in ["chatgpt.png", "claude.svg", "gemini.svg"]:
    shutil.copy(os.path.join(R, "public", "logos", n), os.path.join(OUT, n))

# картинка для ссылки 1200x630: тёмный фон, свет, три телефона с обложками, заголовок
FONT = R + "/public/frost/SFNS.ttf"


def font(size, weight=800):
    f = ImageFont.truetype(FONT, size)
    f.set_variation_by_axes([100, 80, 400, weight])  # ширина, оптический размер, GRAD, жирность
    return f


W, H = 1200, 630
bg = Image.new("RGB", (W, H), (11, 9, 8))
glow = Image.new("RGB", (W, H), (0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse((560, -160, 1360, 640), fill=(150, 62, 18))
gd.ellipse((-200, 380, 500, 900), fill=(70, 28, 12))
glow = glow.filter(ImageFilter.GaussianBlur(140))
bg = Image.blend(bg, glow, 0.85)
canvas = bg.convert("RGBA")


def phone(im, pw):
    ph = int(pw * 1920 / 1080)
    pad = max(6, pw // 28)
    shot = im.resize((pw, ph), Image.LANCZOS)
    body = Image.new("RGBA", (pw + pad * 2, ph + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(body)
    d.rounded_rectangle((0, 0, pw + pad * 2 - 1, ph + pad * 2 - 1), radius=pw // 7, fill=(24, 20, 18, 255), outline=(90, 78, 70, 255), width=2)
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw - 1, ph - 1), radius=pw // 8, fill=255)
    body.paste(shot, (pad, pad), mask)
    return body


def shadowed(layer, pos, blur=30, off=(14, 22), alpha=150):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    a = layer.split()[3].point(lambda v: alpha if v else 0)
    blk = Image.new("RGBA", layer.size, (0, 0, 0, 255))
    blk.putalpha(a)
    sh.paste(blk, (pos[0] + off[0], pos[1] + off[1]), blk)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(sh)
    canvas.alpha_composite(layer, pos)


p1 = phone(covers["laptop"], 210).rotate(8, resample=Image.BICUBIC, expand=True)
p3 = phone(covers["pamyat"], 210).rotate(-8, resample=Image.BICUBIC, expand=True)
p2 = phone(covers["wifi"], 250)
shadowed(p1, (760, 130))
shadowed(p3, (1000, 130))
shadowed(p2, (870, 70))

d = ImageDraw.Draw(canvas)
x0 = 64
d.text((x0, 70), "РИЛС-ЗАВОД", font=font(30, 700), fill=(255, 176, 92))
lines = [("Ты даёшь тему.", None), ("Завод отдаёт", None), ("готовый рилс.", "plate")]
y = 128
big = font(66, 820)
for text, kind in lines:
    bb = d.textbbox((0, 0), text, font=big)
    if kind == "plate":
        tw = bb[2] - bb[0]
        d.rounded_rectangle((x0 - 14, y + bb[1] - 12, x0 + tw + 14, y + bb[3] + 14), radius=14, fill=(255, 214, 10))
        d.text((x0, y), text, font=big, fill=(12, 10, 8))
    else:
        d.text((x0, y), text, font=big, fill=(255, 255, 255))
    y += 92
d.text((x0, y + 30), "ChatGPT, Claude и Gemini · от 4 900 ₽", font=font(30, 500), fill=(255, 255, 255, 200))
canvas.convert("RGB").save(os.path.join(OUT, "og.jpg"), "JPEG", quality=86, optimize=True, progressive=True)
print("og.jpg")
