#!/bin/bash
# Пережимает ролики для сайта: полный файл со звуком (до 2,5 МБ) и немой отрывок 10–13 с для карусели.
# Запуск: bash tools/media.sh   (исходники лежат в папке проекта bogdan_ai_reels, в репозиторий не попадают)
# Пересобрать один ролик: FORCE=1 ONLY=wifi bash tools/media.sh
# Пересобрать только немой отрывок: FORCE=1 PREVIEW_ONLY=1 ONLY=wifi bash tools/media.sh
set -e
FF=$(python3 -c "import imageio_ffmpeg as i; print(i.get_ffmpeg_exe())")
R=/Users/bogdan/Claude_projects/bogdan_ai_reels
SRC=${SRC:-/private/tmp/claude-501/s/153933209741/scratchpad/rz-src}
OUT=$(cd "$(dirname "$0")/.." && pwd)/public/media
mkdir -p "$OUT" "$SRC"
S3=https://remotionlambda-eucentral1-ivtm1yiu7y.s3.eu-central-1.amazonaws.com/serafim
[ -f "$SRC/nasmork.mp4" ] || curl -s -o "$SRC/nasmork.mp4" "$S3/2026-09-18/14-57-47-out.mp4"
# sharf.mp4: ролик Серафима «Шарф» (27.11), копия готового файла из папки проекта Серафима, кладётся в $SRC руками
[ -f "$SRC/domashka.mp4" ] || curl -s -o "$SRC/domashka.mp4" "$S3/2026-09-05/07-49-00-out.mp4"
[ -f "$SRC/kupili.mp4" ] || curl -s -o "$SRC/kupili.mp4" "$S3/2026-08-15/08-19-39-out.mp4"
[ -f "$SRC/sup.mp4" ] || curl -s -o "$SRC/sup.mp4" "$S3/2026-11-10/07-46-41-out.mp4"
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
kupili|$SRC/kupili.mp4|2.5
sup|$SRC/sup.mp4|2.5
rieltor|$R/.lab/2026-12-09-noch/pokaz/rolik-rieltora/final.mp4|2.5
sharf|$SRC/sharf.mp4|2.5
insta|$R/.lab/2026-11-11-west-donors/zygis-instagram/claude-insta-final.mp4|2.5
golos|$R/.lab/2026-11-28-golos/itog-v3.mp4|2.5
chatgpt-rilsy|$R/.claude/worktrees/rilsy/.lab/2026-12-06-reklama-zavod/out/itog.mp4|2.5
narezka|$R/.lab/2026-11-19-gta-howto/narezka-v1.mp4|2.5
podliza|$R/.lab/2026-11-28-poddakivaet/itog.mp4|2.5
chto-esli|$R/.claude/worktrees/rilsy/.lab/2026-12-05-chto-esli/out/itog.mp4|2.5
gta6|$R/.lab/2026-11-15-new-hit/gta6-v1.mp4|2.5
rabota|$R/.lab/2026-12-09-noch/rilsy-b/rilsy-b-otkliki.mp4|2.5
effekty|$R/.lab/2026-11-16-effects-donor/effects-donor-v2.mp4|2.5
"
TARGET_KB=${TARGET_KB:-2350}
echo "$LIST" | while IFS='|' read -r name src poster_t; do
  [ -z "$name" ] && continue
  [ -n "$ONLY" ] && [ "$ONLY" != "$name" ] && continue
  if [ -f "$OUT/$name.mp4" ] && [ -z "$FORCE" ]; then echo "есть $name"; continue; fi
  if [ -z "$PREVIEW_ONLY" ]; then
    dur=$("$FF" -nostdin -i "$src" 2>&1 | sed -n 's/.*Duration: \([0-9:.]*\).*/\1/p' | awk -F: '{print $1*3600+$2*60+$3}')
    # битрейт видео под целевой размер: размер*8/длина минус звук 48k и запас на упаковку
    vb=$(python3 -c "print(int(($TARGET_KB*8.0/$dur) - 48 - 8))")
    VF="scale=720:1280:flags=lanczos,hqdn3d=3:2:5:4,fps=30"
    nice -n 10 "$FF" -nostdin -y -v error -i "$src" -vf "$VF" -c:v libx264 -preset slow -b:v ${vb}k -pass 1 -passlogfile "$SRC/$name" -an -f mp4 /dev/null
    nice -n 10 "$FF" -nostdin -y -v error -i "$src" -vf "$VF" -c:v libx264 -preset slow -b:v ${vb}k -maxrate $((vb*2))k -bufsize $((vb*3))k -pass 2 -passlogfile "$SRC/$name" \
      -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
      -c:a aac -b:a 48k -ac 1 -ar 44100 -movflags +faststart "$OUT/$name.mp4"
  fi
  # Немой отрывок для карусели. Мерило: лицо в кадре большую часть времени, крупная графика с числом
  # или результатом, нет кусков длиннее 3 с, где на экране одно окно с мелким текстом.
  # Куски «начало:конец» в секундах исходника; у остальных роликов первые 10 с проходят мерило как есть.
  Q=29   # сжатие отрывка: больше число, меньше вес
  case "$name" in
    wifi)    SEG="0:7.7 25.2:30.5"; Q=32 ;;             # лицо и спидометр 161 → 432, потом «23 исправления» и 161 → 432
    pamyat)  SEG="0:4.1 18.3:21.5 24.3:27.55" ;;  # +20 ГБ, минус 16 ГБ в Telegram, +4 ГБ из удалённых фото
    komandy) SEG="0:6.9 17:23.2"; Q=31 ;;               # команда и фото снизу, потом крупный план и размытие
    laptop)  SEG="0:5.9 15.3:21.7"; Q=30 ;;             # 99 % памяти, кто съел, потом 16,0 → 0,8 ГБ и 9 → 2 программы
    # хиты блога (11.12); в роликах про GTA куски без слов «авария», «драка», «погоня» на экране
    insta)   SEG="0:5 11:13 16.5:19.5"; Q=32 ;;               # Claude подключается 4 из 4, 26 формул хуков, план 7 из 7
    golos)   SEG="7:10.5 13.5:16 27.5:31.5" ;;          # «сделала нейросеть», копия голоса за 0:30, перевод на чужую карту
    chatgpt-rilsy) SEG="0:5.5 19.5:22.5 27:29"; Q=31 ;;       # 770 470 просмотров, ролик 40 → 286 тыс., ИИ-двойник
    narezka) SEG="0:4 13:15.5 33.3:35.8"; Q=31 ;;             # нарезки и $$$, нарезчик за 0 $, «Миссия выполнена»
    podliza) SEG="0:7 28:31" ;;                         # подлиза 96 → 100 %, починка за 10 секунд, 100 → 0 %
    chto-esli) SEG="0:4.5 12:15.5 30:32.5" ;;           # 3D-ролики, Эверест 8 849 м на дне, Луна в 10 раз ближе
    gta6)    SEG="0:5 14.5:19.5" ;;                     # постер GTA VI, 1 000 000 просмотров ≈ $1 000
    rabota)  SEG="0:4 15:18.5 32.5:35" ;;               # вакансия, резюме за 10 секунд, 20 писем готово
    effekty) SEG="2.2:3.2 5.2:6.25 8.4:9.3 11.4:12.3 14.4:15.4 17.7:18.5 20.7:21.6"; Q=32 ;; # семь эффектов на весь кадр подряд
    kupili)  SEG="0:3 9:11 12:14.5 27:29 31.5:34.5" ;;  # «Купили всё», «выспавшийся ребёнок», рюкзак, 14 дней, список режима
    sup)     SEG="0:2.8 4:6 9:12 13.2:15.5 24:26.5" ;;   # «Суп ночевал», «кипяток берёт не всё», 1 → 2 часа, кастрюля, контейнеры
    *)       SEG="0:10" ;;
  esac
  fc=""; lab=""; n=0
  for s in $SEG; do
    fc="$fc[0:v]trim=${s%%:*}:${s##*:},setpts=PTS-STARTPTS[s$n];"; lab="$lab[s$n]"; n=$((n+1))
  done
  fc="$fc${lab}concat=n=$n:v=1:a=0,scale=480:854:flags=lanczos,hqdn3d=3:2:5:4,fps=30[v]"
  nice -n 10 "$FF" -nostdin -y -v error -i "$src" -filter_complex "$fc" -map "[v]" -c:v libx264 -preset slow -crf $Q -maxrate 800k -bufsize 1600k \
    -pix_fmt yuv420p -an -movflags +faststart "$OUT/$name-p.mp4"
  ls -la "$OUT/$name.mp4" "$OUT/$name-p.mp4" | awk '{print $5, $9}'
done
