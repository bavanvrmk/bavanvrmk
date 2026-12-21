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
  if (!fine.matches || motion.matches || event.pointerType !== 'mouse') return;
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
// Original page-specific choreography; no code imported from the browser extension.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const layer = $('#swarm-layer'), controls = $('.swarm-controls');
  const status = $('#swarm-status'), replay = $('#replay'), skip = $('#skip');
  const tourButton = $('#tour'), speedButton = $('#speed'), progress = $('.build-progress');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = ['#ff8fce','#b8a0ff','#8be0c5','#ffd18c','#8acbff','#f7a199'];
  const names = ['Layout','Typography','Hardware','Architecture','Pixels','Detail'];
  let jobs = [], agents = [], frame = 0, running = false, tour = false, speed = 1;
  let last = 0, clock = 0, completed = 0, intro = 700, lastStatus = '';
  const point = {x:innerWidth/2,y:innerHeight/2};
  const ease = t => 1-Math.pow(1-t,3);
  function announce(text) { if (text !== lastStatus) { status.textContent=text; lastStatus=text; } }
  function restore(job) {
    job.elements.forEach((el,i)=>{el.style.opacity=job.original[i].opacity;el.style.clipPath=job.original[i].clip;});
    job.texts?.forEach(({node,host})=>host.replaceWith(node));
    job.texts = null;
  }
  function finish() {
    cancelAnimationFrame(frame); frame=0; running=false;
    jobs.forEach(restore); jobs=[]; agents=[]; layer.replaceChildren();
    document.body.classList.remove('swarm-active');
    document.querySelectorAll('.city-mask').forEach(el=>el.remove());
    skip.hidden=true; replay.hidden=false; tour=false;
    tourButton.setAttribute('aria-pressed','false');
    progress.style.width='100%'; announce(reduced.matches?'Reduced motion':'Live · explore');
  }
  function makeJob(elements,kind,duration) {
    const job={elements,kind,duration,state:'pending',original:elements.map(el=>({opacity:el.style.opacity,clip:el.style.clipPath}))};
    if(kind!=='skyline')elements.forEach(el=>el.style.opacity='0');
    jobs.push(job);
  }
  function prepareText(job) {
    const el=job.elements[0];
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    job.texts=[];job.chars=[];
    nodes.filter(node=>node.textContent.trim()).forEach(node=>{
      const host=document.createElement('span');
      for(const char of node.textContent){const span=document.createElement('span');span.textContent=char;span.style.opacity='0';span.className='typing-char';span.setAttribute('aria-hidden','true');host.append(span);job.chars.push(span);}
      node.replaceWith(host);const accessible=document.createElement('span');accessible.className='sr-only';accessible.append(node);host.append(accessible);job.texts.push({node,host});
    });
    el.style.opacity=job.original[0].opacity;
  }
  function spawn(i) {
    const cursor=document.createElement('div');cursor.className='cursor';cursor.style.setProperty('--cursor',palette[i]);
    cursor.innerHTML='<svg viewBox="0 0 20 25"><path d="M2 1 L18 16 L10 16 L6 23 Z" fill="currentColor" stroke="#100d19" stroke-width="1.5"/></svg><span>'+names[i]+'</span>';
    const box=document.createElement('div');box.className='build-outline';box.hidden=true;box.style.setProperty('--cursor',palette[i]);
    const label=document.createElement('span');label.className='measurement';box.append(label);
    const gx=document.createElement('div'),gy=document.createElement('div');gx.className='guide-x';gy.className='guide-y';
    [gx,gy].forEach(el=>{el.style.setProperty('--cursor',palette[i]);el.hidden=true;});
    layer.append(cursor,box,gx,gy);
    return {cursor,box,label,gx,gy,x:innerWidth/2,y:innerHeight/2,job:null};
  }
  function bounds(job){return job.elements[0].getBoundingClientRect();}
  function eligible(job){
    if(job.state!=='pending')return false;
    const r=bounds(job);
    return r.top<innerHeight-30&&r.bottom>0;
  }
  function start() {
    finish();if(reduced.matches)return;
    running=true;clock=0;last=performance.now();completed=0;progress.style.width='0%';
    replay.hidden=true;skip.hidden=false;document.body.classList.add('swarm-active');
    const rulers=document.createElement('div');rulers.innerHTML='<div class="ruler-top"></div><div class="ruler-left"></div>';layer.append(rulers);
    // Keep hidden project descriptions out of the queue until opened.
    const text = 'h1,h2,summary h3,summary .mono,.intro p,.intro a,.bio p,.heading a,.credits';
    document.querySelectorAll(text).forEach(el=>makeJob([el],'text',Math.min(2200,650+el.textContent.length*12)));
    document.querySelectorAll('.location,summary img,figcaption').forEach(el=>makeJob([el],'box',980));
    makeJob([$('.scene')],'box',2300);

    // Reveal the daily SVG in vertical strips without importing external markup.
    const city = $('figure > a');
    const strips = 27;
    for(let i=0;i<strips;i++){
      const mask = document.createElement('span');
      mask.className = 'city-mask';
      mask.setAttribute('aria-hidden','true');
      mask.style.left = i*100/strips+'%';
      mask.style.right = (strips-i-1)*100/strips+'%';
      city.append(mask);
      makeJob([mask],'skyline',950);
    }
    jobs.sort((a,b)=>bounds(a).top-bounds(b).top);
    agents=palette.map((_,i)=>spawn(i));
    announce('Assembling swarm');wake();
  }
  function wake(){if(running&&!frame){last=performance.now();frame=requestAnimationFrame(tick);}}
  function tick(now) {
    frame=0;if(!running)return;
    try {
      const dt=Math.min(250,now-last);last=now;clock+=dt*speed;
      let busy=false;
      agents.forEach((agent,i)=>{
        if(clock>intro&&!agent.job){
          const job=jobs.find(eligible);
          if(job){job.state='active';job.begin=clock;agent.job=job;if(job.kind==='text')prepareText(job);}
        }
        const job=agent.job;
        let tx,ty;
        if(job){
          busy=true;
          const r=bounds(job),p=Math.min(1,(clock-job.begin)/job.duration);
          const draw=Math.min(1,p/.25), reveal=Math.max(0,(p-.25)/.75);
          tx=r.left+r.width*ease(draw);ty=r.top+r.height*ease(draw);
          agent.box.hidden=false;agent.box.classList.toggle('typing',job.kind==='text'&&p>.25);
          Object.assign(agent.box.style,{left:r.left+'px',top:r.top+'px',width:r.width*ease(draw)+'px',height:r.height*ease(draw)+'px'});
          agent.label.textContent=job.kind==='skyline'?'EXTRUDE / CITY':Math.round(r.width*draw)+' × '+Math.round(r.height*draw)+(p<.25?' / DRAW':job.kind==='text'?' / TYPE':' / FILL');
          agent.gx.hidden=agent.gy.hidden=p>.3;
          agent.gx.style.top=r.top+'px';agent.gy.style.left=r.left+'px';
          if(job.kind==='text'){
            const count=Math.floor(reveal*job.chars.length);
            for(let j=job.visible||0;j<count;j++) job.chars[j].style.opacity='1';
            job.visible=count;
            if(count>0){const caret=job.chars[Math.min(count-1,job.chars.length-1)].getBoundingClientRect();tx=caret.right;ty=caret.bottom;}
          }else if(job.kind==='skyline'){
            job.elements[0].style.clipPath = 'inset(0 0 '+reveal*100+'% 0)';
            tx=r.left+r.width/2;ty=r.bottom-reveal*r.height;
          }else{
            job.elements[0].style.opacity='1';job.elements[0].style.clipPath=`inset(${(1-ease(reveal))*100}% 0 0 0)`;
          }
          if(p===1){restore(job);if(job.kind==='skyline')job.elements[0].style.visibility='hidden';job.state='done';completed++;agent.job=null;agent.box.hidden=agent.gx.hidden=agent.gy.hidden=true;}
        }else{
          // Orbit into position; idle agents gently gather near the pointer.
          const angle=clock/700+i*Math.PI/3;
          tx=point.x+Math.cos(angle)*(45+i*9);ty=point.y+Math.sin(angle)*(30+i*7);
          agent.box.hidden=agent.gx.hidden=agent.gy.hidden=true;
        }
        const follow=1-Math.exp(-dt/90);
        agent.x+=(tx-agent.x)*follow;agent.y+=(ty-agent.y)*follow;
        agent.cursor.style.transform=`translate(${Math.max(8,Math.min(innerWidth-82,agent.x))}px,${Math.max(8,Math.min(innerHeight-85,agent.y))}px)`;
        agent.cursor.style.opacity=job||clock<intro?'1':'.45';
      });
      progress.style.width=(completed/jobs.length*100)+'%';
      if(completed===jobs.length){finish();return;}
      announce(clock<intro?'Assembling swarm':busy?`${completed}/${jobs.length} built`: 'Scroll to build ↓');
      if(tour&&clock>intro&&!busy){
        const next=jobs.find(j=>j.state==='pending');
        if(next){const r=bounds(next);window.scrollBy({top:r.top-100,behavior:'instant'});}
      }
      if(busy||clock<intro||tour)frame=requestAnimationFrame(tick);
    }catch(error){finish();console.error('Rebuild recovered safely',error);}
  }
  replay.addEventListener('click',start);
  skip.addEventListener('click',finish);
  speedButton.addEventListener('click',()=>{speed=speed%3+1;speedButton.textContent=speed+'×';});
  tourButton.addEventListener('click',()=>{if(reduced.matches)return;if(!running)start();tour=!tour;tourButton.setAttribute('aria-pressed',String(tour));wake();});
  document.addEventListener('pointermove',e=>{point.x=e.clientX;point.y=e.clientY;},{passive:true});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='Tab')finish();});
  document.addEventListener('click',e=>{if(running&&e.target.closest('a,summary,#menu'))finish();});
  window.addEventListener('scroll',wake,{passive:true});
  // Manual scrolling takes over from Tour, without discarding the build.
  for(const event of ['wheel','touchstart'])window.addEventListener(event,e=>{if(controls.contains(e.target))return;tour=false;tourButton.setAttribute('aria-pressed','false');},{passive:true});
  let screenWidth=innerWidth;
  window.addEventListener('resize',()=>{if(running&&innerWidth!==screenWidth)finish();screenWidth=innerWidth;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();});
  reduced.addEventListener('change',finish);
  const toggle = $('#swarm-toggle'), panel = $('#swarm-panel');
  function setPanel(open) {
    controls.classList.toggle('is-expanded', open);
    panel.inert = !open;
    panel.setAttribute('aria-hidden', String(!open));
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', e => setPanel(e.pointerType === 'mouse' ? true : !controls.classList.contains('is-expanded')));
  controls.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') setPanel(true); });
  controls.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse' && !panel.contains(document.activeElement)) setPanel(false);
  });
  controls.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible') || panel.contains(e.target)) setPanel(true);
  });
  controls.addEventListener('focusout', () => queueMicrotask(() => {
    if (!controls.contains(document.activeElement) && !controls.matches(':hover')) setPanel(false);
  }));
  document.addEventListener('pointerdown', e => { if (!controls.contains(e.target)) setPanel(false); });
  controls.addEventListener('keydown', e => {
    if (e.key === 'Escape') { toggle.focus(); setPanel(false); }
  });
  setPanel(false);
  controls.hidden=false;
  // The initial orbit gives fonts time to settle before typing starts.
  if (location.hash && location.hash !== '#top') {
    finish();
  } else if (document.hidden) {
    document.addEventListener('visibilitychange', start, {once:true});
  } else {
    start();
  }
})();
