#!/bin/bash
# Пережимает ролики для сайта: полный файл со звуком (до 2,5 МБ), немое превью 10 с для первого экрана, обложка.
# Запуск: bash tools/media.sh   (исходники лежат в папке проекта bogdan_ai_reels, в репозиторий не попадают)
# Пересобрать один ролик: FORCE=1 ONLY=wifi bash tools/media.sh
set -e
FF=$(python3 -c "import imageio_ffmpeg as i; print(i.get_ffmpeg_exe())")
R=/Users/bogdan/Claude_projects/bogdan_ai_reels
SRC=${SRC:-/private/tmp/claude-501/s/153933209741/scratchpad/rz-src}
OUT=$(cd "$(dirname "$0")/.." && pwd)/public/media
IMG=$(cd "$(dirname "$0")/.." && pwd)/public/img
mkdir -p "$OUT" "$SRC"
S3=https://remotionlambda-eucentral1-ivtm1yiu7y.s3.eu-central-1.amazonaws.com/serafim
[ -f "$SRC/nasmork.mp4" ] || curl -s -o "$SRC/nasmork.mp4" "$S3/2026-09-18/14-57-47-out.mp4"
[ -f "$SRC/domashka.mp4" ] || curl -s -o "$SRC/domashka.mp4" "$S3/2026-09-05/07-49-00-out.mp4"
LIST="
wifi|$R/.lab/2026-11-17-wifi/wifi-v4.mp4|2.5
laptop|$R/.lab/2026-11-18-laptop/laptop-v1.mp4|2.5
komandy|$R/.lab/2026-11-13-komandy/komandy-v1.mp4|2.5
dom|$R/.claude/worktrees/rilsy/.lab/2026-12-01-3d-dom/itog.mp4|2.5
professiya|$R/.claude/worktrees/rilsy/.lab/2026-12-02-novaya-professiya/itog.mp4|2.5
lenta|$R/.claude/worktrees/rilsy/.lab/2026-12-03-telegram-lenta/out/itog.mp4|2.5
pamyat|$R/.lab/2026-12-09-noch/rilsy/pamyat.mp4|2.5
nasmork|$SRC/nasmork.mp4|2.5
domashka|$SRC/domashka.mp4|2.5
rieltor|$R/.lab/2026-12-09-noch/pokaz/rolik-rieltora/final.mp4|2.5
"
TARGET_KB=${TARGET_KB:-2350}
echo "$LIST" | while IFS='|' read -r name src poster_t; do
  [ -z "$name" ] && continue
  [ -n "$ONLY" ] && [ "$ONLY" != "$name" ] && continue
  if [ -f "$OUT/$name.mp4" ] && [ -z "$FORCE" ]; then echo "есть $name"; continue; fi
  dur=$("$FF" -nostdin -i "$src" 2>&1 | sed -n 's/.*Duration: \([0-9:.]*\).*/\1/p' | awk -F: '{print $1*3600+$2*60+$3}')
  # битрейт видео под целевой размер: размер*8/длина минус звук 48k и запас на упаковку
  vb=$(python3 -c "print(int(($TARGET_KB*8.0/$dur) - 48 - 8))")
  VF="scale=720:1280:flags=lanczos,hqdn3d=3:2:5:4,fps=30"
  nice -n 10 "$FF" -nostdin -y -v error -i "$src" -vf "$VF" -c:v libx264 -preset slow -b:v ${vb}k -pass 1 -passlogfile "$SRC/$name" -an -f mp4 /dev/null
  nice -n 10 "$FF" -nostdin -y -v error -i "$src" -vf "$VF" -c:v libx264 -preset slow -b:v ${vb}k -maxrate $((vb*2))k -bufsize $((vb*3))k -pass 2 -passlogfile "$SRC/$name" \
    -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
    -c:a aac -b:a 48k -ac 1 -ar 44100 -movflags +faststart "$OUT/$name.mp4"
  # немое превью 10 с для первого экрана
  nice -n 10 "$FF" -nostdin -y -v error -ss 0 -t 10 -i "$src" -vf "scale=480:854:flags=lanczos,hqdn3d=3:2:5:4,fps=30" -c:v libx264 -preset slow -crf 29 -maxrate 800k -bufsize 1600k \
    -pix_fmt yuv420p -an -movflags +faststart "$OUT/$name-p.mp4"
  # у ролика про Wi-Fi в начале дым за графикой: без звука он читается как грязь.
  # Превью собрано из двух чистых отрезков: просьба к Claude (8,35–13,75 с) и что он нашёл (18,6–25,8 с).
  if [ "$name" = wifi ]; then
    # немой отрывок Wi-Fi: полторы секунды обложки, потом два чистых куска середины (в начале ролика за графикой дым)
    nice -n 10 "$FF" -nostdin -y -v error -loop 1 -framerate 30 -t 1.5 -i "$IMG/c-wifi.webp" -i "$src" -filter_complex "[0:v]scale=480:854:flags=lanczos,setsar=1,fps=30,format=yuv420p[c];[1:v]trim=8.35:13.75,setpts=PTS-STARTPTS[a];[1:v]trim=18.6:25.8,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0,scale=480:854:flags=lanczos,hqdn3d=3:2:5:4,fps=30,setsar=1,format=yuv420p[m];[c][m]concat=n=2:v=1:a=0[v]" -map "[v]" \
      -c:v libx264 -preset slow -crf 29 -maxrate 800k -bufsize 1600k -pix_fmt yuv420p -an -movflags +faststart "$OUT/$name-p.mp4"
  fi
  # обложка: кадр из начала ролика
  "$FF" -nostdin -y -v error -ss "$poster_t" -i "$src" -frames:v 1 -vf "scale=480:854:flags=lanczos" -c:v libwebp -quality 74 "$OUT/$name.webp"
  "$FF" -nostdin -y -v error -ss "$poster_t" -i "$src" -frames:v 1 -vf "scale=480:854:flags=lanczos" -q:v 5 "$OUT/$name.jpg"
  ls -la "$OUT/$name.mp4" "$OUT/$name-p.mp4" "$OUT/$name.webp" | awk '{print $5, $9}'
done
