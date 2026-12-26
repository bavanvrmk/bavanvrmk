// Shared by the interactive portfolio and the GitHub banner renderer.
// The origin of the sprite is the seat, just above the dangling boots.
function pixelArt(ctx) {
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
  function robot({t=0, wave=false, love=false, blink=false, glance=false,
                  happyEyes=false, lookX=0, lookY=0}={}) {
    const bounce=wave?Math.abs(Math.sin((t-.95)*Math.PI*1.6)):0;
    ctx.save();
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
    ctx.translate(glance ? 1 : Math.round(lookX),Math.round(.65*Math.sin(t*Math.PI)-bounce*1.6+lookY));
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
    ctx.translate(glance ? 2 : Math.round(lookX*1.75),Math.round(lookY));
    for(const side of [-1,1]){
      const x=side*6-2+(side<0?1:0);
      if(blink)box(x,-19,4,1,mint);
      else if(love)sprite(x-1,-23,heart,'#ff719e');
      else if(wave||happyEyes)sprite(x,-21,happy,mint);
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
  }
  return {box, sprite, sparkle, robot, heart, grin, happy, mint, pink, white};
}

if (typeof module !== 'undefined') module.exports=pixelArt;
