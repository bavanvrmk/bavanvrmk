const menu = document.querySelector('#menu');
const nav = document.querySelector('nav');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const image = document.querySelector('.scene img');
const desk = document.querySelector('.desk');
const bot = typeof createDeskBot==='function' && typeof pixelArt==='function'
  ? createDeskBot(document.querySelector('.desk-bot'),motion) : null;
const clock = document.querySelector('time');
const local = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit'
});
function updateTime() {
  clock.textContent = local.format(new Date());
}
updateTime();
setInterval(updateTime, 15000);

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
}
menu.hidden = false;
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('header')) setMenu(false);
});

function showProject() {
  const project = document.getElementById(location.hash.slice(1));
  if (project instanceof HTMLDetailsElement) project.open = true;
}
showProject();
window.addEventListener('hashchange', showProject);
// Move subsequent rows from their previous position without animating height.
const shifts = new WeakMap();
for (const project of document.querySelectorAll('details')) {
  project.querySelector('summary').addEventListener('click', event => {
    if (motion.matches) return;
    event.preventDefault();
    const below = [...document.querySelectorAll('details, #about, #skyline, footer')]
      .filter(node => project.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
    const before = below.map(node => node.getBoundingClientRect().top);
    project.open = !project.open;
    below.forEach(node => shifts.get(node)?.cancel());
    const offsets = below.map((node, i) => before[i] - node.getBoundingClientRect().top);
    below.forEach((node, i) => {
      shifts.set(node, node.animate([
        {transform: 'translateY(' + offsets[i] + 'px)'},
        {transform: 'translateY(0)'}
      ], {duration:260, easing:'cubic-bezier(.2,.75,.25,1)'}));
    });
  });
  project.addEventListener('toggle', () => {
    if (project.open) history.replaceState(null, '', '#' + project.id);
    else if (location.hash === '#' + project.id) history.replaceState(null, '', '#work');
  });
}

// A small amount of camera travel, only while a mouse is over the desk.
const fine = matchMedia('(hover: hover) and (min-width: 1051px)');
function resetCamera() {
  desk.style.transform = '';
}
hero.addEventListener('pointermove', event => {
  if (hero.querySelector('.scene > canvas, .desk-bot:disabled') || !fine.matches || motion.matches || event.pointerType !== 'mouse') return;
  const offset = 1 - 2 * event.clientX / innerWidth;
  desk.style.transform = 'scale(1.018) translateX(' + offset * .75 + '%)';
});
hero.addEventListener('pointerleave', resetCamera);


document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});

// Swarm Rebuild
(() => {
  const $ = selector => document.querySelector(selector);
  const layer = $('#swarm-layer'), controls = $('.swarm-controls');
  const status = $('#swarm-status'), replay = $('#replay'), skip = $('#skip');
  const tourButton = $('#tour'), speedButton = $('#speed'), percent = $('#percent');
  const toggle = $('#swarm-toggle'), panel = $('#swarm-panel');
  const palette = [
    ['Layout','#ff98cf','#ba8dff'], ['Typography','#bea1ff','#78ddff'],
    ['Hardware','#80f7ce','#65bdff'], ['Architecture','#ffda87','#ff957e'],
    ['Pixels','#81ccff','#a897ff'], ['Detail','#ff9c92','#ff84cf']
  ];
  const intro = 420;
  let jobs = [], agents = [], frame = 0, running = false, tour = false, speed = 1;
  let last = 0, clock = 0, completed = 0, art, measuring = false;
  let tourTarget = null;
  const clamp = n => Math.min(1,Math.max(0,n));
  const smooth = n => n*n*(3-2*n);
  const move = (x,y) => 'translate3d('+x+'px,'+y+'px,0)';
  function announce(text) {
    if (status.textContent !== text) status.textContent = text;
  }
  function progress(fraction) {
    const value = Math.floor(fraction*100) + '%';
    if (percent.textContent === value) return;
    controls.style.setProperty('--progress',fraction);
    percent.textContent = value;
  }
  function setTour(enabled) {
    tour = enabled;
    tourTarget = null;
    tourButton.setAttribute('aria-pressed',String(tour));
  }
  function restore(job) {
    if (job.kind === 'paint') { job.cells = null; return; }
    job.el.style.opacity = '';
    job.el.style.clipPath = '';
    job.texts?.forEach(({node,host}) => host.replaceWith(node));
    job.texts = null;
    job.chars = null;
  }
  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    running = false;
    jobs.forEach(restore);
    jobs = [];
    agents = [];
    layer.replaceChildren();
    art?.canvas.remove();
    art = null;
    bot?.complete();
    document.querySelectorAll('.city-mask').forEach(el => el.remove());
    document.body.classList.remove('swarm-active');
    skip.hidden = true;
    replay.hidden = false;
    controls.hidden = motion.matches;
    setTour(false);
    progress(1);
    announce('Build complete');
  }

  // A continuous stroke through each region, with slower, rounded reversals.
  // Use the same curve for the brush and pointer so they agree at any frame rate.
  function brushPoint(part,t) {
    const across = part%2 === 0;
    const phase = t*Math.PI*8 + .18*Math.sin(6*Math.PI*t);
    const sweep = .5-.49*Math.cos(phase);
    const drift = .035*Math.sin(phase*1.5+part)*Math.sin(Math.PI*t);
    const advance = .02+.96*t+drift;
    const u = across ? sweep : advance;
    const v = across ? advance : sweep;
    return warp(part%3 + (part%3===1 ? 1-u : u), Math.floor(part/3) + (part<3 ? v : 1-v));
  }

  // Shared, gently winding boundaries let the six brushes meet without seams.
  function warp(x,y) {
    const px = x+.085*Math.sin(7*y)*Math.sin(Math.PI*x/3);
    const py = y+.08*Math.sin(6*px)*Math.sin(Math.PI*y/2);
    return {x:px,y:py};
  }

  // Rasterize the strokes once, recording the closest pass to each cell.
  // The center of a stroke appears first, then its irregular, feathered edge.
  const strokeCache = new Map();
  function brushCells(part,size) {
    const key = size*6+part;
    if (strokeCache.has(key)) return strokeCache.get(key);
    const cells = [];
    const samples = 320;
    const path = Array.from({length:samples+1},(_,i)=>brushPoint(part,i/samples));
    const margin = Math.ceil(size*.09);
    const ox = part%3*size, oy = Math.floor(part/3)*size;
    for (let y=Math.max(0,oy-margin);y<Math.min(2*size,oy+size+margin);y++) {
      for (let x=Math.max(0,ox-margin);x<Math.min(3*size,ox+size+margin);x++) {
        const u = (x+.5)/size, v = (y+.5)/size;
        const row = v < warp(u,1).y ? 0 : 1;
        const col = u < warp(1,v).x ? 0 : u < warp(2,v).x ? 1 : 2;
        if (row*3+col !== part) continue;
        let best = Infinity, nearest = 0;
        for (let i=0;i<path.length;i++) {
          const dx = path[i].x-u, dy = path[i].y-v;
          const distance = dx*dx+dy*dy;
          if (distance < best) {
            best = distance;
            nearest = i;
          }
        }
        const grain = ((x*97 ^ y*193 ^ x*y*11) & 255)/255;
        const delay = Math.sqrt(best)*(.13+.19*grain);
        cells.push({x,y,at:nearest/samples*.93+delay});
      }
    }
    cells.sort((a,b)=>a.at-b.at);
    strokeCache.set(key,cells);
    return cells;
  }

  function createArt() {
    resetCamera();
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    const edge = innerWidth <= 800 ? 0 : .25;
    const size = innerWidth <= 800 ? 42 : 64;
    canvas.width = size*3;
    canvas.height = size*2;
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    if (!ctx) return;
    ctx.fillStyle = '#07091a';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    canvas.style.left = edge*100+'%';
    canvas.style.width = (1-edge)*100+'%';
    $('.scene').append(canvas);
    art = {canvas,ctx,remaining:6,ready:image.complete,queue:[],size};
    if (!art.ready) {
      const onReady = () => {
        if (art?.canvas !== canvas) return;
        art.ready = true;
        wake();
      };
      image.addEventListener('load',onReady,{once:true});
      image.addEventListener('error',onReady,{once:true});
    }
    for (const part of [1,3,5,0,4,2]) {
      const job = {el:canvas,kind:'paint',duration:4540+part*96,part,painted:0,settled:0};
      art.queue.push(job);
      jobs.push(job);
    }
  }

  function paint(job,agent,p,r) {
    const {ctx} = art;
    const {cells,part} = job;
    // Ease in and out of each pass without stopping the brush mid-stroke.
    const phase = p-.055*Math.sin(2*Math.PI*p);
    const tip = brushPoint(part,clamp(phase/.93));
    ctx.fillStyle = agent.color+'40';
    while (job.painted<cells.length && (p===1 || cells[job.painted].at<=phase)) {
      const {x,y} = cells[job.painted++];
      ctx.clearRect(x,y,1,1);
      ctx.fillRect(x,y,1,1);
    }
    while (job.settled<job.painted && (p===1 || cells[job.settled].at<phase-.012)) {
      const {x,y} = cells[job.settled++];
      ctx.clearRect(x,y,1,1);
    }
    return {x:r.left+tip.x*r.width/3,y:r.top+tip.y*r.height/2};
  }


  function addJob(el,kind,duration) {
    jobs.push({el,kind,duration});
    if (kind !== 'skyline') el.style.opacity = '0';
  }
  function prepareText(job) {
    const walker = document.createTreeWalker(job.el,NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    job.texts = [];
    job.chars = [];
    job.visible = 0;
    for (const node of nodes) {
      if (!node.textContent.trim()) continue;
      const host = document.createElement('span');
      const visible = document.createElement('span');
      visible.setAttribute('aria-hidden','true');
      for (const char of node.textContent) {
        const span = document.createElement('span');
        span.textContent = char;
        span.style.opacity = '0';
        span.className = 'typing-char';
        visible.append(span);
        job.chars.push(span);
      }
      const accessible = document.createElement('span');
      accessible.className = 'sr-only';
      node.replaceWith(host);
      accessible.append(node);
      host.append(visible,accessible);
      job.texts.push({node,host});
    }
    job.el.style.opacity = '1';
  }

  function spawn([name,color,end],i) {
    function item(type) {
      const el = document.createElement('div');
      el.className = type;
      el.style.setProperty('--cursor',color);
      el.hidden = type !== 'cursor';
      layer.append(el);
      return el;
    }
    const cursor = item('cursor');
    const id = 'edge-'+i;
    cursor.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="1" x2="1" y2="0">
        <stop stop-color="${color}"/><stop offset=".5" stop-color="${color}"/><stop offset="1" stop-color="${end}"/>
      </linearGradient></defs>
      <path d="M1.55 3.1C1.2 2 2 1.2 3.1 1.55L17.5 7.4C18.8 7.94 18.73 9.48 17.36 9.86L11.92 11.4Q11.52 11.52 11.4 11.92L9.86 17.36C9.48 18.73 7.94 18.8 7.4 17.5Z" fill="#08090c" stroke="url(#${id})" stroke-width="1.75" stroke-linejoin="round"/>
    </svg><span>${name}</span>`;
    const box = item('build-outline');
    const label = document.createElement('span');
    label.className = 'measurement';
    box.append(label);
    const angle = i*Math.PI/3;
    return {cursor,box,label,color,index:i,gx:item('guide-x'),gy:item('guide-y'),
      x:innerWidth/2+Math.cos(angle)*24, y:innerHeight/2+Math.sin(angle)*24};
  }

  // Cache document coordinates. Scroll frames only need a viewport offset.
  function measure() {
    for (const job of jobs) {
      if (job.done) continue;
      const r = job.el.getBoundingClientRect();
      job.rect = {left:r.left,top:r.top+scrollY,width:r.width,height:r.height};
      if (job.chars && !job.carets) job.carets = job.chars.map(char => {
        const c = char.getBoundingClientRect();
        return {x:c.right,y:c.bottom+scrollY};
      });
    }
    measuring = false;
  }
  function eligible(job) {
    if (job.done || job.assigned) return false;
    if (job.kind==='bot' && art?.remaining) return false;
    if (job.kind==='paint' && (!art.ready || !job.cells)) return false;
    const r = job.rect;
    return r.top < scrollY+innerHeight-30 && r.top+r.height > scrollY;
  }

  function start() {
    finish();
    if (motion.matches) return;
    clock = completed = 0;
    running = true;
    progress(0);
    replay.hidden = true;
    skip.hidden = false;
    document.body.classList.add('swarm-active');
    layer.innerHTML = '<div class="ruler-top"></div><div class="ruler-left"></div>';
    const text = el => addJob(el,'text',Math.min(2300,660+el.textContent.length*14));
    // The first three cursors paint while the others set the headline and copy.
    createArt();
    const later = jobs.splice(3);
    text($('h1'));
    text($('.intro p'));
    addJob($('.location'),'box',780);
    document.querySelectorAll('.intro a').forEach(text);
    jobs.push(...later);
    if (bot) jobs.push(...bot.begin());
    document.querySelectorAll('h2,summary h3,summary .mono,.bio p,.heading a,.credits,summary img,figcaption')
      .forEach(el => el.matches('img,figcaption') ? addJob(el,'box',820) : text(el));
    const city = $('figure > a');
    const strips = 27;
    for (let i=0;i<strips;i++) {
      const mask = document.createElement('span');
      mask.className = 'city-mask';
      mask.setAttribute('aria-hidden','true');
      mask.style.left = i*100/strips+'%';
      mask.style.right = (strips-i-1)*100/strips+'%';
      city.append(mask);
      addJob(mask,'skyline',880);
    }
    agents = palette.map(spawn);
    measuring = true;
    announce('Assembling swarm');
    wake();
  }
  function assign(agent,job) {
    agent.job = job;
    job.assigned = true;
    const r = job.rect;
    const tip = job.kind === 'paint' ? brushPoint(job.part,0) : {x:0,y:0};
    const dx = r.left+tip.x*r.width/3-agent.x;
    const dy = r.top+tip.y*r.height/2-scrollY-agent.y;
    const distance = Math.hypot(dx,dy);
    job.travel = 120+Math.min(290,distance*.44)+agent.index*12;
    job.bend = Math.min(78,distance*.18)*(agent.index%2 ? 1 : -1);
    job.begin = clock+job.travel;
    job.fromX = agent.x;
    job.fromY = agent.y;
    agent.cursor.classList.toggle('paint',job.kind==='paint' || job.kind==='bot');
    if (job.kind==='text') {
      prepareText(job);
      measuring = true;
    }
    const {width,height} = job.rect;
    agent.box.style.width = width+'px';
    agent.box.style.height = height+'px';
    agent.label.textContent = Math.round(width)+' × '+Math.round(height);
  }

  function draw(job,agent,p,r) {
    const {box,label,gx,gy} = agent;
    const draw = smooth(clamp(p/.24));
    const reveal = clamp((p-.24)/.76);
    const typing = job.kind==='text';
    const city = job.kind==='skyline';
    box.hidden = city || p===0;
    box.classList.toggle('typing',typing && p>.24);
    box.style.transform = move(r.left,r.top)+' scale('+draw+')';
    label.hidden = draw<.75 || innerWidth<500;
    if (draw===1 && !job.labeled) {
      label.textContent += typing?' / TYPE':' / FILL';
      job.labeled = true;
    }
    gx.hidden = gy.hidden = city || p===0 || p>.25;
    if (!gx.hidden) {
      gx.style.transform = move(0,r.top);
      gy.style.transform = move(r.left,0);
    }
    let x = r.left+r.width*draw, y = r.top+r.height*draw;
    if (typing) {
      // Small variations in typing cadence keep the agents out of lockstep.
      const typed = reveal-.012*Math.sin(reveal*Math.PI*6);
      const count = Math.floor(typed*job.chars.length);
      while (job.visible<count) job.chars[job.visible++].style.opacity='1';
      // Follow the baseline and ease back to the next line, without
      // racing to the opposite corner of the text box before typing.
      const caret = job.carets[Math.max(0,count-1)];
      if (caret) {
        x = count ? caret.x : r.left;
        y = caret.y-scrollY;
      }
    } else if (city) {
      job.el.style.transform = 'scaleY('+(1-reveal)+')';
      x = r.left+r.width/2;
      y = r.top+r.height*(1-reveal);
    } else {
      job.el.style.opacity = '1';
      job.el.style.clipPath = 'inset('+(1-smooth(reveal))*100+'% 0 0 0)';
      x = r.left+r.width*smooth(reveal);
      y = r.top+r.height*(1-smooth(reveal));
    }
    return {x,y};
  }

  function update(agent,i,dt) {
    const {cursor,job} = agent;
    if (!job) {
      const angle = clock/520+i*Math.PI/3;
      const radius = Math.min(95,innerWidth*.23)*smooth(clamp(clock/intro));
      if (clock<intro) {
        agent.x = innerWidth/2+Math.cos(angle)*radius;
        agent.y = innerHeight/2+Math.sin(angle)*radius;
      }
      cursor.style.opacity = clock<intro ? '1':'0';
    } else {
      const p = clamp((clock-job.begin)/job.duration);
      const r = {...job.rect,top:job.rect.top-scrollY};
      const painting = job.kind==='paint';
      const tracing = job.kind==='bot';
      const target = tracing ? bot.trace(job,p,r) :
        painting ? paint(job,agent,p,r) : draw(job,agent,p,r);
      // Approach along a shallow arc, then track the actual brush tip.
      const flight = smooth(clamp(1+(clock-job.begin)/job.travel));
      if (flight<1) {
        const dx = target.x-job.fromX, dy = target.y-job.fromY;
        const bend = 4*flight*(1-flight)*job.bend/Math.max(1,Math.hypot(dx,dy));
        agent.x = job.fromX+dx*flight-dy*bend;
        agent.y = job.fromY+dy*flight+dx*bend;
      } else if (painting || tracing) {
        agent.x = target.x;
        agent.y = target.y;
      } else {
        const follow = 1-Math.exp(-dt/48);
        agent.x += (target.x-agent.x)*follow;
        agent.y += (target.y-agent.y)*follow;
      }
      cursor.style.opacity = '1';
      cursor.classList.toggle('flip',agent.x>innerWidth-108);
      if (p===1) {
        restore(job);
        if (painting && --art.remaining===0) art.canvas.remove();
        if (job.kind==='skyline') job.el.style.visibility='hidden';
        job.done = true;
        if (tracing && !jobs.some(j=>j.kind==='bot' && !j.done)) bot.complete(true);
        completed++;
        agent.job = null;
        cursor.style.opacity = '0';
        agent.box.hidden = agent.gx.hidden = agent.gy.hidden = true;
      }
    }
    cursor.style.transform = move(agent.x-2,agent.y-2);
  }

  function wake() {
    if (running && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    frame = 0;
    if (!running) return;
    try {
      // Spread planning over the opening orbit, and avoid big jumps after
      // a stalled frame (for example, while the browser decodes the art).
      if (art?.queue.length) {
        const job = art.queue.shift();
        job.cells = brushCells(job.part,art.size);
      }
      const dt = Math.min(40,now-last)*speed;
      last = now;
      clock += dt;
      if (measuring) measure();
      if (clock>=intro) {
        for (const agent of agents) {
          if (agent.job) continue;
          const next = jobs.find(eligible);
          if (next) assign(agent,next);
        }
      }
      // Batch all glyph measurements before moving any pointer.
      if (measuring) measure();
      agents.forEach((a,i) => update(a,i,dt));
      if (completed===jobs.length) return finish();
      const active = agents.filter(a => a.job);
      const partial = active.reduce((sum,{job})=>sum+clamp((clock-job.begin)/job.duration),0);
      progress((completed+partial)/jobs.length);
      if (clock>=intro) {
        announce(active.some(a=>a.job.kind==='bot')?'Drawing desk bot':
          active.some(a=>a.job.kind==='paint')?'Painting workbench':
          active.some(a=>a.job.kind==='skyline')?'Building skyline':
          active.length?'Building page':tour?'Touring page':'Scroll to build');
        if (tour && !active.length) {
          const next = jobs.find(job=>!job.done);
          if (next && tourTarget!==next) {
            tourTarget = next;
            window.scrollTo({top:Math.max(0,next.rect.top-80),behavior:'smooth'});
          }
        }
      }
      if (active.length || clock<intro || tour || jobs.some(eligible)) frame=requestAnimationFrame(tick);
    } catch (error) {
      finish();
      console.error('Swarm Rebuild stopped',error);
    }
  }

  let pinned = false;
  function setPanel(open) {
    if (!open) pinned = false;
    controls.classList.toggle('is-expanded',open);
    panel.inert = !open;
    panel.setAttribute('aria-hidden',String(!open));
    toggle.setAttribute('aria-expanded',String(open));
  }
  const isOpen = () => toggle.getAttribute('aria-expanded')==='true';
  // A hover previews the panel. Click once to pin it and again to close.
  toggle.onclick = event => {
    pinned = event.pointerType==='mouse' ? !pinned : !isOpen();
    setPanel(pinned);
  };
  $('#close-panel').onclick = () => {
    toggle.focus({preventScroll:true});
    setPanel(false);
  };
  controls.addEventListener('pointerenter',event => {
    if (event.pointerType==='mouse') setPanel(true);
  });
  controls.addEventListener('pointerleave',event => {
    if (event.pointerType==='mouse' && !pinned && !panel.contains(document.activeElement)) setPanel(false);
  });
  controls.addEventListener('focusout',()=>queueMicrotask(()=>{
    if (!controls.contains(document.activeElement) && !controls.matches(':hover')) setPanel(false);
  }));
  document.addEventListener('pointerdown',event=>{
    if (!controls.contains(event.target)) setPanel(false);
  });
  replay.onclick = () => {
    window.scrollTo({top:0,behavior:'instant'});
    start();
    skip.focus({preventScroll:true});
  };
  skip.onclick = () => {
    finish();
    replay.focus({preventScroll:true});
  };
  speedButton.onclick = () => {
    speed = speed%3+1;
    speedButton.textContent = speed+'×';
  };
  tourButton.onclick = () => {
    if (!running) {
      window.scrollTo({top:0,behavior:'instant'});
      start();
    }
    setTour(!tour);
    wake();
  };
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape') {
      if (isOpen()) $('#close-panel').click();
      else finish();
    }
    if (event.key==='Tab' && !controls.contains(event.target)) finish();
  });
  document.addEventListener('click',event=>{
    if (running && event.target.closest('a,summary,#menu')) finish();
  });
  window.addEventListener('scroll',wake,{passive:true});
  for (const type of ['wheel','touchstart']) {
    window.addEventListener(type,event=>{
      if (tour && !controls.contains(event.target)) setTour(false);
    },{passive:true});
  }
  let screenWidth = innerWidth;
  window.addEventListener('resize',()=>{
    if (running && innerWidth!==screenWidth) finish();
    screenWidth = innerWidth;
    measuring = true;
  });
  document.addEventListener('visibilitychange',()=>{if (document.hidden) finish();});
  motion.addEventListener('change',finish);
  document.fonts.ready.then(()=>{
    for (const job of jobs) job.carets = null;
    measuring = true;
  });
  setPanel(false);
  if (location.hash && location.hash!=='#top') finish();
  else if (document.hidden) document.addEventListener('visibilitychange',start,{once:true});
  else start();
})();
