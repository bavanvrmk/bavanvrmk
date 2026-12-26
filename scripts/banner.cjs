// From the repo root, run node scripts/banner.cjs with @napi-rs/canvas and
// ffmpeg installed. All artwork, fonts and frame timing are local.
const {createCanvas,loadImage,GlobalFonts} = require('@napi-rs/canvas');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const W=1200, H=490, FPS=20, frames=160;
const canvas=createCanvas(W,H), ctx=canvas.getContext('2d');
const {box, sprite, sparkle, robot, heart, grin, happy, mint, pink, white} = require('../docs/pixel-art.js')(ctx);
function bot(t){
  const wave=t>=.95&&t<2.85;
  const glance=t>=3.42&&t<5.05;
  const love=t>=5.05&&t<6.6;
  const blink=(t>.5&&t<.7)||(t>3.1&&t<3.3)||(t>7.25&&t<7.45);
  ctx.save();
  ctx.translate(435,437);
  ctx.scale(4,4);
  robot({t, wave, glance, love, blink, happyEyes:t>=6.6&&t<7.2});
  ctx.restore();
  if(love){
    const rise=(t-5.05)/1.55;
    ctx.save();
    ctx.translate(508,Math.round(344-rise*64));
    const size=rise<.12||rise>.88?2:4;
    ctx.scale(size,size);
    sprite(-3,-3,heart,'#ff759a');
    box(-2,-2,1,1,white);
    ctx.restore();
  }
  if(wave){
    sparkle(327,348,t<1.8?3:2,'#ffdc94');
    sparkle(352,320,t<1.8?1:3,mint);
  }
}

function monitor(t){
  // The desk terminal blinks, then grins back at the bot.
  if(t<3.95||t>=6.85){
    if(t%.95>.57)box(873,302,27,12,'#171741');
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(837,263,86,66,14);
  ctx.clip();
  box(837,263,86,66,'#171741');
  ctx.translate(879,296);
  ctx.scale(4,4);
  const wink=t>4.55&&t<4.9;
  sprite(-7,-5,happy,mint);
  if(wink)box(3,-3,4,1,mint);
  else sprite(3,-5,happy,mint);
  sprite(-3,1,grin,mint);
  box(-8,0,3,1,pink);
  box(5,0,3,1,pink);
  ctx.restore();
}

async function run(){
  GlobalFonts.registerFromPath('docs/space.woff2','Space');
  GlobalFonts.registerFromPath('docs/mono.woff2','Plex');
  box(0,0,W,H,'#07091c');
  ctx.drawImage(await loadImage('docs/lab.webp'),80,0,1120,498);
  const fade=ctx.createLinearGradient(0,0,546,0);
  fade.addColorStop(0,'#07091c');
  fade.addColorStop(.6,'#07091ce6');
  fade.addColorStop(1,'#07091c00');
  box(0,0,550,H,fade);
  ctx.font='22px Plex';
  ctx.fillStyle=mint;
  ctx.fillText('Bavan Vijaya Raja M K',48,76);
  ctx.font='bold 56px Space';
  ctx.fillStyle='#faf8ff';
  ctx.fillText('I build the tools',45,155);
  ctx.fillStyle=mint;
  ctx.fillText('I wish existed.',45,217);
  ctx.font='21px Space';
  ctx.fillStyle='#d5d6f0';
  ctx.fillText('Software · Applied AI · Embedded systems',48,266);
  const base=ctx.getImageData(0,0,W,H);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bavan-banner-'));
  for(let i=0;i<frames;i++){
    const t=i/FPS;
    ctx.putImageData(base,0,0);
    bot(t);
    monitor(t);
    for(const [j,x,y] of [[0,691,64],[1,1024,82],[2,824,31]]){
      const a=Math.sin(t*Math.PI+j*2);
      if(a>.48)sparkle(x,y,a>.92?2:1,'#fff4dc');
    }
    const frame=canvas.toBuffer('image/png');
    fs.writeFileSync(path.join(dir,i+'.png'),frame);
    if(!i)fs.writeFileSync('assets/workbench.png',frame);
  }
  const filter='split[a][b];[a]palettegen=stats_mode=full:reserve_transparent=1[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle';
  const result=spawnSync('ffmpeg',['-v','error','-y','-framerate',String(FPS),'-i',path.join(dir,'%d.png'),'-filter_complex',filter,'-loop','0','assets/workbench.gif'],{stdio:'inherit'});
  if(result.status!==0)throw Error('Could not encode GIF');
  for(let i=0;i<frames;i++)fs.unlinkSync(path.join(dir,i+'.png'));
  fs.rmdirSync(dir);
}
run();
