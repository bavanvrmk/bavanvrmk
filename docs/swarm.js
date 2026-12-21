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
    if (motion.matches || !controls.hidden) return;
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

// The optional cursor build runs on the browser animation timeline.
// Measure once, then animate transforms and opacity without frame-by-frame layout.
const play = document.querySelector('#play');
const controls = document.querySelector('#controls');
const speed = document.querySelector('#speed');
const tour = document.querySelector('#tour');
const stop = document.querySelector('#stop');
const colors = ['#ff8fce','#b8a0ff','#8be0c5','#ffd18c','#8acbff','#f7a199'];
let animations = [];
let pointers = [];
let rate = 1;
let touring = false;

function setTour(enabled) {
  touring = enabled;
  tour.setAttribute('aria-pressed', String(enabled));
}

function finish() {
  const active = controls.contains(document.activeElement);
  animations.forEach(animation => animation.cancel());
  pointers.forEach(pointer => pointer.remove());
  animations = [];
  pointers = [];
  controls.hidden = true;
  play.hidden = motion.matches;
  setTour(false);
  if (active && !play.hidden) play.focus({preventScroll:true});
}

function build() {
  if (motion.matches || !controls.hidden) return;
  const targets = [...document.querySelectorAll(
    '.intro > *, .scene, .heading, #work details, .bio > *, figure, .credits'
  )];
  const blocks = targets.map(element => {
    const {left, top, width, height} = element.getBoundingClientRect();
    return {element, x:left + scrollX, y:top + scrollY, width, height};
  }).sort((a,b) => a.y - b.y);
  play.hidden = true;
  controls.hidden = false;
  stop.focus({preventScroll:true});
  pointers = colors.map(color => {
    const pointer = document.createElement('div');
    pointer.className = 'pointer';
    pointer.style.background = color;
    pointer.setAttribute('aria-hidden', 'true');
    document.body.append(pointer);
    return pointer;
  });
  const at = (x,y) => 'translate(' + x + 'px,' + y + 'px)';
  blocks.forEach(({element,x,y,width,height}, index) => {
    const delay = Math.floor(index / pointers.length) * 2000 + (index % pointers.length) * 180;
    const pointer = pointers[index % pointers.length];
    const timing = {delay, duration:970, easing:'cubic-bezier(.2,.65,.3,1)'};
    const sweep = pointer.animate([
      {transform:at(x+6,y+height*.5), opacity:0},
      {transform:at(x+18,y+height*.2), opacity:1, offset:.25},
      {transform:at(x+width*.85,y+height*.7), opacity:1, offset:.8},
      {transform:at(x+width-25,y+height*.8), opacity:0}
    ], timing);
    const reveal = element.animate([
      {opacity:.03, transform:'translateY(14px)'},
      {opacity:1, transform:'translateY(0)'}
    ], {...timing, delay:delay+120, fill:'backwards'});
    sweep.onfinish = () => {
      if (!touring) return;
      const next = blocks[index+1];
      if (next && next.y > scrollY + innerHeight*.8) {
        window.scrollTo({top:next.y-40, behavior:'smooth'});
      }
    };
    animations.push(sweep, reveal);
  });
  animations.forEach(animation => animation.playbackRate = rate);
  animations.at(-1).onfinish = finish;
}

play.onclick = build;
stop.onclick = finish;
tour.onclick = () => setTour(!touring);
speed.onclick = () => {
  rate = rate % 3 + 1;
  speed.textContent = rate + '×';
  animations.forEach(animation => animation.updatePlaybackRate(rate));
};
for (const type of ['wheel','touchstart']) {
  window.addEventListener(type, event => {
    if (touring && !controls.contains(event.target)) setTour(false);
  }, {passive:true});
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
    finish();
  }
});
document.addEventListener('click', event => {
  if (!controls.hidden && event.target.closest('a,summary')) finish();
});
window.addEventListener('resize', () => {
  resetCamera();
  if (!controls.hidden) finish();
});
motion.addEventListener('change', () => {
  resetCamera();
  finish();
});
finish();
