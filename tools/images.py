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
SO = R + "/.lab/2026-12-11-sajt/serafim-oblozhki/"  # обложки Серафима, сборка sborka.py там же
# Только часть: ONLY=avtor,stat python3 tools/images.py   (части: covers, avtor, logos, stat, og)
# Только одна обложка: ONLY=covers COVER=sharf python3 tools/images.py
ONLY = set(filter(None, os.environ.get("ONLY", "").split(",")))
COVER = os.environ.get("COVER", "")
SRC = os.environ.get("SRC", "/private/tmp/claude-501/s/153933209741/scratchpad/rz-src")  # та же папка, что у media.sh
P4 = R + "/.lab/2026-12-10-sajt-3"  # фото автора и скрины статистики от владельца (10.12)


def want(part):
    return not ONLY or part in ONLY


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
    # обложки Серафима (11.12): общий вид, заголовок слева внизу, правый нижний угол оставлен под число
    "nasmork": SO + "c-nasmork.png",
    "domashka": SO + "c-domashka.png",
    "kupili": SO + "c-kupili.png",
    "sup": SO + "c-sup.png",
    "sharf": "video:" + SRC + "/sharf.mp4@6.6",  # кадр из ролика: Серафим на кухне
    # хиты блога в ленте первого экрана (11.12): обложки, с которыми ролики вышли в Instagram
    "insta": R + "/.lab/2026-11-11-west-donors/zygis-instagram/oblozhka.jpg",
    "golos": RW + "/.lab/pokaz/golos/oblozhka.jpg",  # копия выданной папки «Голос из нейросети»
    "chatgpt-rilsy": RW + "/.lab/2026-12-06-reklama-zavod/cover/cover.jpg",
    "narezka": R + "/.lab/2026-11-19-gta-howto/oblozhka.jpg",
    "podliza": R + "/.lab/2026-11-28-poddakivaet/Обложка.jpg",
    "chto-esli": RW + "/.lab/2026-12-05-chto-esli/cover/cover.jpg",
    "gta6": R + "/.lab/2026-11-15-new-hit/cover/cover.jpg",  # вертикальная с лицом, как в профиле
    "rabota": R + "/.lab/2026-12-09-noch/rilsy-b/cover.png",
    "effekty": R + "/.lab/2026-11-16-effects-donor/oblozhka.jpg",
}


def load(src):
    if src.startswith("video:"):
        import subprocess
        import tempfile

        import imageio_ffmpeg

        path, t = src[6:].rsplit("@", 1)
        tmp = os.path.join(tempfile.mkdtemp(), "kadr.png")
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-nostdin", "-y", "-v", "error", "-ss", t, "-i", path, "-frames:v", "1", tmp], check=True)
        return Image.open(tmp).convert("RGB")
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
if want("covers") or want("og"):
    for name, src in COVERS.items():
        if COVER and name != COVER:
            continue
        im = fit(load(src), 1080, 1920)
        covers[name] = im
        if want("covers"):
            im.resize((480, 854), Image.LANCZOS).save(os.path.join(OUT, f"c-{name}.webp"), "WEBP", quality=78, method=6)
            im.resize((240, 427), Image.LANCZOS).save(os.path.join(OUT, f"c-{name}-s.webp"), "WEBP", quality=74, method=6)
            print("обложка", name)

# фото автора: настоящие снимки от владельца (аватарка и портрет для блока «два блога»)
if want("avtor"):
    face = Image.open(P4 + "/foto/bogdan-kvadrat-640.jpg").convert("RGB")
    face.resize((320, 320), Image.LANCZOS).save(os.path.join(OUT, "bogdan.webp"), "WEBP", quality=82, method=6)
    face.resize((160, 160), Image.LANCZOS).save(os.path.join(OUT, "bogdan-s.webp"), "WEBP", quality=82, method=6)
    port = Image.open(P4 + "/foto/bogdan-portret-1200x1500.jpg").convert("RGB")
    port.resize((960, 1200), Image.LANCZOS).save(os.path.join(OUT, "bogdan-p.webp"), "WEBP", quality=80, method=6)
    port.resize((480, 600), Image.LANCZOS).save(os.path.join(OUT, "bogdan-p-s.webp"), "WEBP", quality=80, method=6)
    # фигуры без фона: портрет для блока «два блога» и фигура с пальцем для финала (только компьютер)
    for src, name, widths in (("bogdan-vyrez-portret.png", "bogdan-v", (800, 480)), ("bogdan-vyrez-ukazyvaet.png", "bogdan-f", (760,))):
        fig = Image.open(P4 + "/foto/" + src).convert("RGBA")
        for i, w in enumerate(widths):
            h = round(fig.height * w / fig.width)
            fig.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, name + ("-s" if i else "") + ".webp"), "WEBP", quality=84, alpha_quality=90, method=6)
            print(name, w, h)
    print("фото автора")

# скрины статистики Instagram от владельца: карточка для страницы и крупная версия для просмотра
if want("stat"):
    # @klevopus за 90 дней по 23.12: срезаны только поля вокруг плиток. Имя файла с датой, чтобы кэш не отдал старый скрин
    k = Image.open(R + "/.lab/2026-12-24-sajt-cifry/skrin-klevopus.jpg").convert("RGB").crop((30, 22, 1290, 674))
    s6 = Image.open(P4 + "/skriny/skrin-06.jpg").convert("RGB")
    ImageDraw.Draw(s6).rectangle((1008, 0, 1320, 345), fill=s6.getpixel((1160, 400)))  # обрезанная третья плитка
    s6 = s6.crop((0, 0, 1240, 895))
    for name, im in (("klevopus-2412", k), ("serafim", s6)):
        im.save(os.path.join(OUT, f"st-{name}.webp"), "WEBP", quality=88, method=6)
        im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(os.path.join(OUT, f"st-{name}-s.webp"), "WEBP", quality=86, method=6)
        print("статистика", name, im.size)

# значки нейросетей (из набора проекта)
if want("logos"):
    for n in ["chatgpt.png", "claude.svg", "gemini.svg"]:
        shutil.copy(os.path.join(R, "public", "logos", n), os.path.join(OUT, n))

if not want("og"):
    raise SystemExit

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
