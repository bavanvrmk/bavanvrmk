// Keep the desk bot at sprite resolution. CSS enlarges the pixel grid.
function createDeskBot(button, reduced) {
  const canvas = button.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const {robot, sprite, heart, sparkle} = pixelArt(ctx);
  const {width, height} = canvas;
  let x = 0, y = 0, aimX = 0, aimY = 0;
  let frame = 0, last = 0, expression = '', since = 0, timer;
  let building = false;

  function draw(now) {
    ctx.clearRect(0, 0, width, height);
    const elapsed = (now-since)/1000;
    const love = expression === 'love';
    const wave = expression === 'wave';
    const t = reduced.matches || !expression ? 0 : elapsed + (wave ? .95 : 0);
    ctx.save();
    ctx.translate(32, 44);
    robot({
      t, wave, love, lookX:x, lookY:y,
      blink:expression === 'blink' || (expression === 'wake' && elapsed < .18),
      happyEyes:expression === 'wake' && elapsed >= .18
    });
    ctx.restore();
    if (love) {
      const rise = reduced.matches ? 0 : Math.round(11*elapsed);
      sprite(49,14-rise,heart,'#ff7e9e');
      sparkle(59,20-rise,1,'#ffdc94');
    } else if (wave) {
      sparkle(6,18+Math.round(Math.sin(t*6)),1,'#ffdc94');
    }
  }

  function tick(now) {
    frame = 0;
    if (building) return;
    const step = 1-Math.exp(-Math.min(50,now-last)/70);
    last = now;
    x += (aimX-x)*step;
    y += (aimY-y)*step;
    draw(now);
    if (!reduced.matches && (expression || Math.abs(aimX-x)+Math.abs(aimY-y)>.01)) {
      frame = requestAnimationFrame(tick);
    }
  }
  function wake() {
    if (!frame && !building) frame = requestAnimationFrame(tick);
  }
  function react(name, duration) {
    if (building) return;
    clearTimeout(timer);
    expression = name;
    since = performance.now();
    wake();
    timer = setTimeout(() => { expression = ''; wake(); },duration);
  }

  // A brief reaction on approach, with heart eyes on tap, click or Enter.
  button.addEventListener('pointerenter',event => {
    if (event.pointerType==='mouse' && !reduced.matches && expression!=='love') react('wave',1250);
  });
  button.addEventListener('click',()=>react('love',1150));
  document.addEventListener('pointermove',event => {
    if (event.pointerType==='touch' || reduced.matches) return;
    const r = button.getBoundingClientRect();
    if (r.bottom<0 || r.top>innerHeight) return;
    aimX = Math.tanh((event.clientX-r.left-r.width*.5)/r.width);
    aimY = Math.tanh((event.clientY-r.top-r.height*.35)/r.height);
    wake();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{
    aimX = aimY = 0;
    wake();
  });

  // Stop drawing between interactions, including after each occasional blink.
  const blink = () => {
    if (!document.hidden && !building && !expression && !reduced.matches &&
        button.getBoundingClientRect().bottom>0) react('blink',145);
    setTimeout(blink,3600+Math.random()*2400);
  };
  setTimeout(blink,4200);
  button.hidden = false;
  draw(0);

  // Each of two agents draws one half of the sprite in short horizontal
  // strokes. Trace actual opaque pixels, from the boots up to the antennae.
  const still = document.createElement('canvas');
  still.width = width;
  still.height = height;
  still.getContext('2d').drawImage(canvas,0,0);
  const pixels = ctx.getImageData(0,0,width,height).data;
  function strokes(side) {
    const path = [];
    for (let bottom=height-1, row=0; bottom>=0; bottom-=4,row++) {
      for (let i=0; i<width/2; i++) {
        const col = row%2 ? width/2-1-i : i;
        const px = side ? width-1-col : col;
        for (let py=bottom; py>=bottom-3; py--) {
          if (pixels[4*(py*width+px)+3]) path.push([px,py]);
        }
      }
    }
    return path;
  }
  const paths = [strokes(0), strokes(1)];

  function begin() {
    building = button.disabled = true;
    clearTimeout(timer);
    expression = '';
    ctx.clearRect(0,0,width,height);
    return paths.map(path=>({el:canvas,kind:'bot',path,drawn:0,duration:1780}));
  }
  function trace(job,p,r) {
    const count = Math.floor(p*job.path.length);
    while (job.drawn<count) {
      const [px,py] = job.path[job.drawn++];
      ctx.drawImage(still,px,py,1,1,px,py,1,1);
    }
    // Track the center of the brush instead of jittering up and down
    // between the four pixels in a single column.
    let x = 0, y = 0;
    for (let i=-5;i<=5;i++) {
      const point = job.path[Math.max(0,Math.min(count+i,job.path.length-1))];
      x += point[0];
      y += point[1];
    }
    return {x:r.left+(x/11+.5)*r.width/width,y:r.top+(y/11+.5)*r.height/height};
  }
  function complete(greet=false) {
    building = button.disabled = false;
    if (reduced.matches) x = y = aimX = aimY = 0;
    draw(performance.now());
    if (greet && !reduced.matches) react('wake',680);
    else wake();
  }
  return {begin, trace, complete};
}
