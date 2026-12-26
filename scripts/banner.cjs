// From the repo root, run node scripts/banner.cjs with @napi-rs/canvas and
// ffmpeg installed. All artwork, fonts and frame timing are local.
const {createCanvas,loadImage,GlobalFonts} = require('@napi-rs/canvas');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const W=1200, H=490, FPS=20, frames=160;
const canvas=createCanvas(W,H), ctx=canvas.getContext('2d');
const ink='#12122c', shade='#6b4a78', pink='#ff829a', mint='#7fffd7';
const cream='#ffdfb0', white='#fff4dc', lilac='#b191b7';
const tau=Math.PI*2;
function box(x,y,w,h,fill){
  ctx.fillStyle=fill;
  ctx.fillRect(x,y,w,h);
}
function round(x,y,w,h,r,fill){
  for(let j=0;j<h;j++){
    const d=Math.min(j,h-j-1);
    const inset=d>=r?0:Math.round(r-Math.sqrt(r*r-(r-d-.5)**2));
    box(x+inset,y+j,w-2*inset,1,fill);
  }
}
function sprite(x,y,rows,color){
  rows.forEach((row,j)=>[...row].forEach((c,i)=>{if(c!==' ')box(x+i,y+j,1,1,color)}));
}
const heart=[' xx xx ','xxxxxxx','xxxxxxx',' xxxxx ','  xxx  ','   x   '];
const grin=['x   x',' xxx '];
const eye=[' xx ','xxxx','xxxx','xxxx',' xx '];
const happy=[' xx ','x  x','x  x'];
function sparkle(x,y,scale,fill){
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  sprite(-2,-3,['  x  ','  x  ',' xxx ','xxxxx',' xxx ','  x  ','  x  '],fill);
  ctx.restore();
}
function bot(t){
  const wave=t>=.95&&t<2.85;
  const glance=t>=3.42&&t<5.05;
  const love=t>=5.05&&t<6.6;
  const blink=(t>.5&&t<.7)||(t>3.1&&t<3.3)||(t>7.25&&t<7.45);
  const bounce=wave?Math.abs(Math.sin((t-.95)*Math.PI*1.6)):0;
  ctx.save();
  ctx.translate(435,437);
  ctx.scale(4,4);
  // Shadow and dangling boots sit on the front edge of the desk.
  round(-17,-3,34,5,3,'#100e27bb');
  round(-11,-12,22,14,5,ink);
  round(-10,-11,20,12,4,lilac);
  round(-8,-10,17,10,4,cream);
  round(-6,-9,12,7,2,shade);
  round(-5,-9,10,6,2,ink);
  sprite(-3,-9,heart,pink);
  for(const side of [-1,1]){
    const x=side*7-4, y=-2+Math.round(Math.sin(t*tau)*side);
    round(x,y,9,8,3,ink);
    round(x+1,y+1,7,6,2,shade);
    round(x+1,y+1,7,4,2,cream);
    box(x+2,y+1,4,1,white);
    box(x+2,y+5,5,1,lilac);
  }
  // One paw waves while the other rests against the body.
  for(const side of [-1,1]){
    const lift=wave&&side===-1;
    const a=lift?Math.sin((t-.95)*tau*1.65):0;
    const x=side*(lift?20+Math.round(a*2):12);
    const y=lift?-13+Math.round(a*2):-6;
    if(lift){
      round(-20,-10,12,5,2,ink);
      round(-20,-9,10,3,1,lilac);
    }
    round(x-4,y-4,9,9,4,ink);
    round(x-3,y-3,7,7,3,shade);
    round(x-3,y-3,7,5,2,cream);
    box(x-2,y-3,4,1,white);
    if(lift)box(x-1,y-1,3,3,pink);
  }
  ctx.translate(glance?1:0,Math.round(.65*Math.sin(t*Math.PI)-bounce*1.6));
  // Two aerials echo the pixel mascot in the portfolio header.
  for(const side of [-1,1]){
    box(side*8-1,-31,3,6,ink);
    box(side*8,-31,1,6,lilac);
    round(side*9-2,-34,5,5,2,ink);
    round(side*9-1,-33,3,3,1,side===1?mint:pink);
    box(side*9,-33,1,1,white);
    round(side*15-2,-23,6,11,2,ink);
    round(side*15-1,-22,4,9,1,shade);
    box(side*15,-21,2,6,side===1?'#ffae71':pink);
  }
  round(-15,-30,31,22,6,ink);
  round(-14,-29,29,20,5,shade);
  round(-14,-29,29,18,5,'#f6a77e');
  round(-14,-29,27,18,5,cream);
  round(-12,-29,23,3,2,white);
  box(-13,-25,2,9,white);
  round(-12,-27,25,16,5,shade);
  round(-12,-26,25,15,4,'#191932');
  round(-10,-26,21,4,2,'#262848');
  ctx.translate(glance?2:0,0);
  for(const side of [-1,1]){
    const x=side*6-2+(side<0?1:0);
    if(blink)box(x,-19,4,1,mint);
    else if(love)sprite(x-1,-23,heart,'#ff719e');
    else if(wave||t>=6.6&&t<7.2)sprite(x,-21,happy,mint);
    else{
      sprite(x,-23,eye,mint);
      box(x+1,-22,2,2,'#effff5');
    }
    box(x,-17,4,1,pink);
  }
  if(glance) round(-1,-18,3,4,2,mint);
  else if(wave||love) {
    round(-2,-18,5,4,2,mint);
    box(-1,-16,3,2,pink);
  } else sprite(-2,-17,grin,mint);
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
