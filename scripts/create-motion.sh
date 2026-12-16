#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p src/motion
# A silent, gentle push-in and pull-back from the original photo; ends at the
# same framing for seamless looping. No brand claims or simulated operation.
ffmpeg -hide_banner -loglevel error -y -i src/assets/hero.jpg -vf "scale=2100:-1,zoompan=z='1+0.045*(1-cos(2*PI*on/167))/2':x='(iw-iw/zoom)*0.65':y='(ih-ih/zoom)/2':d=168:s=960x492:fps=24,setsar=1" -t 7 -an -c:v libx264 -threads 2 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart src/motion/hero.mp4
reel(){
  local a="$1" b="$2" out="$3"
  ffmpeg -hide_banner -loglevel error -y -i "src/assets/$a.jpg" -i "src/assets/$b.jpg" -i "src/assets/$a.jpg" -filter_complex_threads 1 -filter_complex "[0:v]scale=1050:1050,zoompan=z='1+0.065*(1-cos(PI*on/83))/2':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=84:s=512x512:fps=24,setsar=1,format=yuv420p[a];[1:v]scale=1050:1050,zoompan=z='1.05+0.05*(1-cos(2*PI*on/83))/2':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=84:s=512x512:fps=24,setsar=1,format=yuv420p[b];[2:v]scale=1050:1050,zoompan=z='1.065-0.065*(1-cos(PI*on/47))/2':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=48:s=512x512:fps=24,setsar=1,format=yuv420p[c];[a][b]xfade=transition=fade:duration=0.5:offset=3.0[ab];[ab][c]xfade=transition=fade:duration=0.5:offset=6.0[v]" -map '[v]' -t 8 -an -c:v libx264 -threads 2 -preset slow -crf 25 -pix_fmt yuv420p -movflags +faststart "src/motion/$out.mp4"
}
reel watch headphones technology
reel handbag sneaker fashion
