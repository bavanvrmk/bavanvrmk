const menu = document.querySelector('#menu');
const nav = document.querySelector('nav');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const image = document.querySelector('.scene img');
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
  image.style.transform = '';
}
hero.addEventListener('pointermove', event => {
  if (hero.querySelector('canvas') || !fine.matches || motion.matches || event.pointerType !== 'mouse') return;
  const offset = 1 - 2 * event.clientX / innerWidth;
  image.style.transform = 'scale(1.018) translateX(' + offset * .75 + '%)';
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
    if (job.kind === 'paint') return;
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
    document.querySelectorAll('.city-mask').forEach(el => el.remove());
    document.body.classList.remove('swarm-active');
    skip.hidden = true;
    replay.hidden = false;
    controls.hidden = motion.matches;
    setTour(false);
    progress(1);
    announce('Build complete');
  }

  // The image stays at native CSS resolution. A small opaque canvas covers
  // the unfinished area, so erasing a cell exposes the actual responsive art.
  function createArt() {
    resetCamera();
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    const columns = 33, rows = 18, cell = 8;
    canvas.width = columns*cell;
    canvas.height = rows*cell;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#07091a';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    const edge = innerWidth <= 800 ? 0 : .32;
    canvas.style.left = edge*100+'%';
    canvas.style.width = (1-edge)*100+'%';
    $('.scene').append(canvas);
    art = {canvas,ctx,remaining:6,ready:image.complete};
    if (!art.ready) {
      const onReady = () => {
        if (art?.canvas !== canvas) return;
        art.ready = true;
        wake();
      };
      image.addEventListener('load',onReady,{once:true});
      image.addEventListener('error',onReady,{once:true});
    }
    // Each route crosses three bands of three patches. Odd patch dimensions
    // keep consecutive cells adjacent, including at the turns between bands.
    for (const part of [1,3,5,0,4,2]) {
      const path = [];
      for (let band=0;band<3;band++) {
        for (const [patch,left,width] of [[0,0,3],[1,3,5],[2,8,3]]) {
          for (let k=0;k<width*3;k++) {
            const vertical = (part+band+patch)%2;
            const line = Math.floor(k/(vertical ? 3 : width));
            const dx = vertical ? line : line%2 ? width-1-k%width : k%width;
            const dy = vertical ? (line%2 ? 2-k%3 : k%3) : line;
            const col = left+dx;
            const row = band*3+(patch%2 ? 2-dy : dy);
            const x = part%3*11+((band+part)%2 ? 10-col : col);
            const y = part<3 ? row : rows/2-1-row;
            path.push({x:x*cell,y:y*cell});
          }
        }
      }
      jobs.push({el:canvas,kind:'paint',duration:3850+part*68,path,painted:0});
    }
  }
  function paint(job,agent,p,r) {
    const {path} = job;
    const phase = p===1 ? path.length : clamp((p-.07)/.93)*path.length;
    const index = Math.min(path.length-1,Math.floor(phase));
    const tile = path[index];
    const next = path[index+1] || tile;
    // Fill every missed cell even when a frame is delayed or playback is sped up.
    while (job.painted < Math.floor(phase)) {
      const item = path[job.painted++];
      art.ctx.clearRect(item.x,item.y,8,8);
    }
    const t = phase-index;
    if (phase>0 && phase<path.length) {
      const {ctx} = art;
      ctx.clearRect(tile.x,tile.y,8,8);
      ctx.fillStyle = agent.color+'33';
      ctx.fillRect(tile.x,tile.y,8,8);
      // Leave a few unpainted pixels at the brush's leading edge.
      ctx.fillStyle = '#07091a';
      for (let n=Math.floor(t*16);n<16;n++) {
        const pos = (n*7+index)%16;
        ctx.fillRect(tile.x+2*(pos%4),tile.y+2*Math.floor(pos/4),2,2);
      }
    }
    // Round each corner with a quadratic arc between edge midpoints.
    const prev = path[index-1] || tile;
    const curve = key => tile[key]+4 + (prev[key]-tile[key])*(1-t)**2/2 +
      (next[key]-tile[key])*t*t/2;
    const x = r.left + curve('x')*r.width/art.canvas.width;
    const y = r.top + curve('y')*r.height/art.canvas.height;
    return {x,y};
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
    return {cursor,box,label,color,gx:item('guide-x'),gy:item('guide-y'),
      x:innerWidth/2+Math.cos(angle)*24, y:innerHeight/2+Math.sin(angle)*24};
  }

  // Cache document coordinates. Scroll frames only need a viewport offset.
  function measure() {
    for (const job of jobs) {
      if (job.done) continue;
      const r = job.el.getBoundingClientRect();
      job.rect = {left:r.left,top:r.top+scrollY,width:r.width,height:r.height};
      if (job.chars) job.carets = job.chars.map(char => {
        const c = char.getBoundingClientRect();
        return {x:c.right,y:c.bottom+scrollY};
      });
    }
    measuring = false;
  }
  function eligible(job) {
    if (job.done || job.assigned) return false;
    if (job.kind==='paint' && !art.ready) return false;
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
    job.begin = clock;
    job.fromX = agent.x;
    job.fromY = agent.y;
    agent.cursor.classList.toggle('paint',job.kind==='paint');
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
    box.hidden = city;
    box.classList.toggle('typing',typing && p>.24);
    box.style.transform = move(r.left,r.top)+' scale('+draw+')';
    label.hidden = draw<.75 || innerWidth<500;
    if (draw===1 && !job.labeled) {
      label.textContent += typing?' / TYPE':' / FILL';
      job.labeled = true;
    }
    gx.hidden = gy.hidden = city || p>.25;
    if (!gx.hidden) {
      gx.style.transform = move(0,r.top);
      gy.style.transform = move(r.left,0);
    }
    let x = r.left+r.width*draw, y = r.top+r.height*draw;
    if (typing) {
      const count = Math.floor(reveal*job.chars.length);
      while (job.visible<count) job.chars[job.visible++].style.opacity='1';
      if (count) {
        x = job.carets[count-1].x;
        y = job.carets[count-1].y-scrollY;
      }
    } else if (city) {
      job.el.style.transform = 'scaleY('+(1-reveal)+')';
      x = r.left+r.width/2;
      y = r.top+r.height*(1-reveal);
    } else {
      job.el.style.opacity = '1';
      job.el.style.clipPath = 'inset('+(1-smooth(reveal))*100+'% 0 0 0)';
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
      const target = painting ? paint(job,agent,p,r) : draw(job,agent,p,r);
      // Fly to the start of each path, then lock the tip directly to the brush.
      const flight = smooth(clamp((clock-job.begin)/(painting?job.duration*.07:160)));
      const follow = painting ? 1 : 1-Math.exp(-dt/55);
      agent.x += (job.fromX+(target.x-job.fromX)*flight-agent.x)*follow;
      agent.y += (job.fromY+(target.y-job.fromY)*flight-agent.y)*follow;
      cursor.style.opacity = '1';
      cursor.classList.toggle('flip',agent.x>innerWidth-108);
      if (p===1) {
        restore(job);
        if (painting && --art.remaining===0) art.canvas.remove();
        if (job.kind==='skyline') job.el.style.visibility='hidden';
        job.done = true;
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
      const dt = Math.min(90,now-last)*speed;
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
      const partial = active.reduce((sum,{job})=>sum+(clock-job.begin)/job.duration,0);
      progress((completed+partial)/jobs.length);
      if (clock>=intro) {
        announce(active.some(a=>a.job.kind==='paint')?'Painting workbench':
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
  document.fonts.ready.then(()=>{measuring = true;});
  setPanel(false);
  if (location.hash && location.hash!=='#top') finish();
  else if (document.hidden) document.addEventListener('visibilitychange',start,{once:true});
  else start();
})();
