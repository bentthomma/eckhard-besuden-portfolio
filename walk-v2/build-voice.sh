#!/usr/bin/env bash
# Regenerate the original, deterministic synthetic simulation announcements.
# Requires eSpeak (or eSpeak NG) and FFmpeg. No paid voice provider.
set -euo pipefail
out="${1:-walk-v2/audio}"
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
tts="$(command -v espeak || command -v espeak-ng)"
render() {
  local name="$1" phrase="$2"
  "$tts" -v 'en-us+f3' -s 152 -p 44 -a 100 -g 1 -w "$tmp/$name.wav" "$phrase"
  ffmpeg -hide_banner -loglevel error -y -i "$tmp/$name.wav" \
    -af 'highpass=f=140,lowpass=f=4800,acompressor=threshold=0.10:ratio=2.4:attack=8:release=70,tremolo=f=34:d=0.11,aecho=0.85:0.90:43|88:0.15|0.07,alimiter=limit=0.85' \
    -ac 1 -ar 24000 -b:a 48k "$out/$name.mp3"
  ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$out/$name.mp3"
}
render initializing 'Gallery simulation. Initializing.'
render construct 'Constructing gallery.'
render ready 'Environment ready.'
