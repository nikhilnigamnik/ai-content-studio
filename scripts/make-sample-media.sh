#!/usr/bin/env bash
# Creates a short synthetic test video (four visual "scenes" plus spoken audio)
# and a 120 BPM click track, so the pipeline can be tested without real footage.
set -euo pipefail

DATA_DIR="${STUDIO_DATA_DIR:-./data}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$DATA_DIR/inbox" "$DATA_DIR/music"

say -o "$WORK/speech.aiff" \
  "Welcome to the launch night. Thank you all for coming. The new collection is finally here. Let's make some noise for the team."

ffmpeg -hide_banner -loglevel error -y \
  -f lavfi -i "testsrc2=size=1920x1080:rate=30:duration=8" \
  -f lavfi -i "smptehdbars=size=1920x1080:rate=30:duration=8" \
  -f lavfi -i "mandelbrot=size=1920x1080:rate=30,trim=duration=8" \
  -f lavfi -i "life=size=1920x1080:rate=30:mold=10:ratio=0.3:death_color=#C83232:life_color=#00ff00,trim=duration=8" \
  -i "$WORK/speech.aiff" \
  -filter_complex "[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0,format=yuv420p[v];[4:a]apad,atrim=0:32,aresample=48000[a]" \
  -map "[v]" -map "[a]" -c:v h264_videotoolbox -b:v 8M -c:a aac -t 32 "$WORK/sample-event.mp4"

ffmpeg -hide_banner -loglevel error -y \
  -f lavfi -i "aevalsrc='0.6*sin(2*PI*880*t)*exp(-30*mod(t,0.5))|0.6*sin(2*PI*880*t)*exp(-30*mod(t,0.5))':s=44100:d=60" \
  -f lavfi -i "sine=frequency=110:sample_rate=44100:duration=60" \
  -filter_complex "[1:a]volume=0.3,aformat=channel_layouts=stereo[bass];[0:a][bass]amix=inputs=2:normalize=0[a]" \
  -map "[a]" -c:a libmp3lame -b:a 192k "$WORK/click-120bpm.mp3"

# Move into place last so the worker never sees a half-written file
mv "$WORK/sample-event.mp4" "$DATA_DIR/inbox/sample-event.mp4"
mv "$WORK/click-120bpm.mp3" "$DATA_DIR/music/click-120bpm.mp3"
echo "Wrote $DATA_DIR/inbox/sample-event.mp4 and $DATA_DIR/music/click-120bpm.mp3"
