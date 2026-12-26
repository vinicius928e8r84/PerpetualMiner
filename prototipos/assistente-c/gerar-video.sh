#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ffmpeg -y -v error \
  -f lavfi -i "gradients=s=960x540:c0=0x0b1430:c1=0x2a3a66:x0=0:y0=0:x1=0:y1=540:d=19:speed=0.00001:r=24" \
  -f lavfi -i "gradients=s=960x540:c0=0xf2a65a:c1=0x5b6fa8:x0=0:y0=380:x1=0:y1=0:d=19:speed=0.00001:r=24" \
  -f lavfi -i "color=c=black@0:s=960x540:d=19:r=24,format=rgba,geq=r=255:g=214:b=120:a='if(lt(X,742)*lt(abs(Y-170-(742-X)*0.32),8+(742-X)*0.13),120*(1-(742-X)/900)*clip(lt(T,1)+between(T,9.6,16.4)*(0.6+0.4*sin(T*3)),0,1),0)'" \
  -f lavfi -i "color=c=black@0:s=150x120:d=19:r=24,format=rgba,geq=r='if(gt(Y,80),120,238)':g='if(gt(Y,80),62,232)':b='if(gt(Y,80),44,214)':a='255*(gt(Y,82)*lt(Y,112)*gt(X,(Y-82)*0.8)*lt(X,150-(Y-82)*0.8)+between(X,72,76)*lt(Y,82)+gt(X,78)*lt(Y,76)*lt(X,80+Y*0.75))'" \
  -filter_complex "
  [1]format=rgba,fade=in:st=16.2:d=1.2:alpha=1[dia];[0][dia]overlay[ceu];
  [ceu]drawbox=x=0:y=370:w=960:h=170:color=0x0a1c33:t=fill,drawbox=x=0:y=370:w=960:h=2:color=0x6d86b8@0.6:t=fill[mar];
  [mar][2]overlay[luz];
  [luz][3]overlay=x='if(lt(t,11.5),60+t*32,428-(t-11.5)*48)':y='300+5*sin(t*2)'[barco];
  [barco]drawbox=x=660:y=400:w=300:h=140:color=0x15120f:t=fill,drawbox=x=620:y=430:w=60:h=110:color=0x15120f:t=fill,drawbox=x=575:y=470:w=60:h=70:color=0x15120f:t=fill,
  drawbox=x=735:y=200:w=70:h=200:color=0xd9d2c4:t=fill,drawbox=x=735:y=240:w=70:h=34:color=0xa8432f:t=fill,drawbox=x=735:y=310:w=70:h=34:color=0xa8432f:t=fill,
  drawbox=x=728:y=192:w=84:h=8:color=0x2a2622:t=fill,drawbox=x=742:y=150:w=56:h=42:color=0x3a3f4d:t=fill,drawbox=x=742:y=150:w=56:h=42:color=0xffd678:t=fill:enable='lt(t,1)+between(t,9.6,16.4)',drawbox=x=734:y=138:w=72:h=12:color=0xa8432f:t=fill,
  drawbox=x=850:y=350:w=80:h=50:color=0x4a4038:t=fill,drawbox=x=872:y=366:w=16:h=16:color=0xffd678:t=fill,format=yuv420p[v]" \
  -map "[v]" -t 18 -c:v libx264 -crf 27 -preset slow -movflags +faststart video.mp4
ffmpeg -y -v error -i video.mp4 -c:v libvpx-vp9 -crf 38 -b:v 0 video.webm
