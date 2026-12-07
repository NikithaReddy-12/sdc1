const hero = document.querySelector('.hero');
const canvas = hero.querySelector('canvas');
const ctx = canvas.getContext('2d');
const motion = document.querySelector('#motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let width, height, frame, visible = true, paused = reduced.matches, time = 0, previousTime = 0;
let pointerX = 0, pointerY = 0, driftX = 0, driftY = 0;
const stars = Array.from({length: 140}, (_, index) => [
  (Math.sin(index * 72.34) * 43758.54) % 1,
  (Math.sin(index * 47.13) * 27921.73) % 1,
  index % 11 === 0 ? 1.35 : .55
]);

// Sample the surface once. Its moving camera and directional light share this geometry.
const surface = [];
const segments = 112, sides = 12;
function spine(t) {
  const r = .65 + .28 * Math.cos(3*t);
  return [r*Math.cos(2*t), r*Math.sin(2*t), .39*Math.sin(3*t)];
}
function unit(v) {const length=Math.hypot(...v); return v.map(n=>n/length);}
function cross(a,b) {return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];}
for(let i=0;i<segments;i++){
  const t=i*2*Math.PI/segments, c=spine(t), ahead=spine(t+.001);
  const tangent=unit(ahead.map((n,j)=>n-c[j]));
  const normal=unit(cross(tangent,[0,0,1])), binormal=cross(tangent,normal);
  for(let j=0;j<sides;j++){
    const a=j*2*Math.PI/sides;
    const n=normal.map((v,k)=>v*Math.cos(a)+binormal[k]*Math.sin(a));
    surface.push({pos:c.map((v,k)=>v+.17*n[k]),n});
  }
}
const flight=document.querySelector('.flight');
let flightProgress=0;
function render() {
  ctx.clearRect(0,0,width,height);
  const t=time*.00036,p=flightProgress, small=width<660;
  const cx=width*(small?.70:.73)+driftX, cy=height*(small?.33:.48)+driftY;
  const scale=Math.min(width*(small?.42:.26),height*.41)*(1+p*1.9);
  const yaw=t+2.8*p, pitch=.45+.32*Math.sin(t*.7)+p*.8;
  const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
  function rotate(v){const z=v[2]*ca-v[0]*sa;return [v[0]*ca+v[2]*sa,v[1]*cb-z*sb,v[1]*sb+z*cb];}
  ctx.lineWidth=1;
  stars.forEach(([x,y,size],i)=>{
    const depth=(Math.abs(x)+t*.22+p*.8)%1;
    const a=i*2.39996, extent=depth*depth*Math.max(width,height);
    const dx=Math.cos(a)*extent,dy=Math.sin(a)*extent*.68;
    ctx.strokeStyle='rgba(211,243,182,'+(.12+.55*depth)+')';
    ctx.beginPath();ctx.moveTo(cx+dx,cy+dy);ctx.lineTo(cx+dx*(1.008+.04*p)+size,cy+dy*(1.008+.04*p));ctx.stroke();
  });
  const projected=surface.map(({pos,n})=>{
    const [x,y,z]=rotate(pos), norm=rotate(n), perspective=3.6/(3.6-z);
    return {x:cx+x*scale*perspective,y:cy+y*scale*perspective,z,light:norm[0]*-.38+norm[1]*-.65+norm[2]*.65};
  });
  const faces=[];
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
    const k=(i+1)%segments,l=(j+1)%sides;
    const points=[projected[i*sides+j],projected[k*sides+j],projected[k*sides+l],projected[i*sides+l]];
    faces.push({points,z:points.reduce((a,v)=>a+v.z,0),rib:i%7===0});
  }
  faces.sort((a,b)=>a.z-b.z);
  for(const {points,rib} of faces){
    const light=Math.max(0,points[0].light);
    const highlight=Math.pow(light,7);
    ctx.fillStyle='rgb('+[24+light*112+highlight*110,39+light*156+highlight*58,20+light*32+highlight*155].map(v=>Math.round(v*(rib?.68:1))).join(',')+')';
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.8;
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
    for(let n=1;n<4;n++)ctx.lineTo(points[n].x,points[n].y);
    ctx.closePath();ctx.fill();ctx.stroke();
  }
}
function trackFlight(){
  const rect=flight.getBoundingClientRect();
  flightProgress=reduced.matches||paused?0:Math.min(1,Math.max(0,(74-rect.top)/Math.max(1,rect.height-hero.offsetHeight)));
  hero.style.setProperty('--lift',(-58*flightProgress)+'px');
}
window.addEventListener('scroll',trackFlight,{passive:true});
function animate(now) {
  frame = undefined;
  time += previousTime ? Math.min(now - previousTime, 34) : 0;
  previousTime = now;
  driftX += (pointerX - driftX) * .04;
  driftY += (pointerY - driftY) * .04;
  render();
  schedule();
}

function schedule() {
  if (!paused && visible && !document.hidden && frame === undefined) frame = requestAnimationFrame(animate);
}

function stop() {
  cancelAnimationFrame(frame);
  frame = undefined;
  previousTime = 0;
}

function resize() {
  width = hero.clientWidth;
  height = hero.clientHeight;
  const scale = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  render();
}

function setPaused(value) {
  paused = value;
  document.documentElement.classList.toggle("motion-paused",value);
  trackFlight();
  motion.textContent = paused ? 'Play animation' : 'Pause animation';
  if (paused) stop();
  else schedule();
}

if (ctx) {
  resize();
  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
    else stop();
  }).observe(hero);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : schedule());
  motion.hidden = false;
  setPaused(paused);
  motion.addEventListener('click', () => setPaused(!paused));
  reduced.addEventListener('change', event => setPaused(event.matches));
  hero.addEventListener('pointermove', event => {
    if (paused || event.pointerType !== 'mouse') return;
    const rect = hero.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / width - .5) * 46;
    pointerY = ((event.clientY - rect.top) / height - .5) * 36;
  });
  hero.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; });
}

const revealObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('arrived');
    revealObserver.unobserve(entry.target);
  }
}, {threshold: .12});
document.querySelectorAll('.reveal').forEach(section => revealObserver.observe(section));

const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const mobile = matchMedia('(max-width: 660px)');
function setMenu(open) {
  nav.hidden = mobile.matches && !open;
  menu.hidden = !mobile.matches;
  menu.setAttribute('aria-expanded', String(open)); menu.textContent = open ? 'Close' : 'Menu';
}
setMenu(false);
mobile.addEventListener('change', () => setMenu(false));
menu.addEventListener('click', () => setMenu(nav.hidden));
nav.addEventListener('click', event => {
  if (!(event.target instanceof HTMLAnchorElement) || !mobile.matches) return;
  setMenu(false);
  const section = document.querySelector(event.target.hash);
  section.tabIndex = -1;
  section.focus({preventScroll: true});
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobile.matches && !nav.hidden) {
    setMenu(false);
    menu.focus();
  }
});

const filters = document.querySelector('.filters');
const cards = [...document.querySelectorAll('[data-type]')];
filters.hidden = false;
filters.addEventListener('click', event => {
  const chosen = event.target.closest('[data-filter]');
  if (!chosen) return;
  for (const button of filters.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button === chosen));
  for (const card of cards) card.hidden = chosen.dataset.filter !== 'all' && card.dataset.type !== chosen.dataset.filter;
  const count = cards.filter(card => !card.hidden).length;
  document.querySelector('#filter-status').textContent = count === 1 ? 'Showing 1 event.' : `Showing ${count} events.`;
});

const slides = [
  {title: 'Hackathon floor', style: 'hack', symbol: '</>', caption: 'Placeholder illustration for a club hackathon photo.'},
  {title: 'Workshop lab', style: 'workshop', symbol: '⌘', caption: 'Placeholder illustration for a hands-on workshop photo.'},
  {title: 'Seminar stage', style: 'seminar', symbol: '◉', caption: 'Placeholder illustration for a seminar or speaker photo.'}
];
const lightbox = document.querySelector('#lightbox');
let slideIndex = 0;
function showSlide(index) {
  slideIndex = (index + slides.length) % slides.length;
  const slide = slides[slideIndex];
  const art = document.querySelector('#gallery-art');
  art.className = `poster ${slide.style}`;
  art.textContent = slide.symbol;
  document.querySelector('#gallery-title').textContent = slide.title;
  document.querySelector('#gallery-caption').textContent = slide.caption;
}
document.querySelector('#gallery-title').setAttribute('aria-live', 'polite');
document.querySelectorAll('[data-gallery]').forEach(button => {
  button.addEventListener('click', () => {
    showSlide(Number(button.dataset.gallery));
    lightbox.showModal();
  });
});
document.querySelector('#previous').addEventListener('click', () => showSlide(slideIndex - 1));
document.querySelector('#next').addEventListener('click', () => showSlide(slideIndex + 1));
lightbox.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showSlide(slideIndex - 1);
  if (event.key === 'ArrowRight') showSlide(slideIndex + 1);
});

const interest = document.querySelector('#interest');
const joinButton = document.querySelector('#join-button');
const preference = document.querySelector('#preference');
const status = document.querySelector('#join-status');
const error = document.querySelector('#form-error');
const storageKey = 'sdc-demo-preference';
joinButton.hidden = false;
joinButton.addEventListener('click', () => {
  error.textContent = '';
  try { preference.value = localStorage.getItem(storageKey) || ''; } catch { preference.value = ''; }
  interest.showModal();
});
document.querySelector('#preference-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    localStorage.setItem(storageKey, preference.value);
  } catch {
    error.textContent = 'This browser could not save your preference.';
    return;
  }
  interest.close();
  status.textContent = `Saved on this device · ${preference.value}`;
});
 
const journey = document.querySelector('.journey');
const steps = [...journey.querySelectorAll('.journey-steps li')];
const clamp = value => Math.max(0, Math.min(1, value));
let sceneFrame;
function updateJourney() {
  sceneFrame = undefined;
  if (reduced.matches) return;
  const bounds = journey.getBoundingClientRect();
  const stage = journey.querySelector('.journey-stage');
  const offset = parseFloat(getComputedStyle(stage).top) || 0;
  const progress = clamp((offset - bounds.top) / Math.max(1, bounds.height - stage.offsetHeight));
  journey.style.setProperty('--rotation', `${progress * 225}deg`);
  journey.style.setProperty('--zoom', 1 + Math.sin(progress * Math.PI) * .36);
  journey.style.setProperty('--shape', .48 + Math.sin(progress * Math.PI) * .39);
  journey.style.setProperty('--progress', progress);
  steps.forEach((step, index) => {
    const distance = progress * 2 - index;
    step.style.setProperty('--phase', clamp((.5 - Math.abs(distance)) * 3.7));
    step.style.setProperty('--travel', `${distance * -45}px`);
  });
}
function queueJourney() {
  if (!reduced.matches && sceneFrame === undefined) sceneFrame = requestAnimationFrame(updateJourney);
}
function configureJourney() {
  journey.classList.toggle('scroll-scene', !reduced.matches);
  updateJourney();
}
configureJourney();
reduced.addEventListener('change', configureJourney);
window.addEventListener('scroll', queueJourney, {passive: true});
window.addEventListener('resize', queueJourney);

 
// A single connected mesh unfolds from a wave into a sphere and then a torus.
const meshCanvas = document.querySelector('.morph');
const mesh = meshCanvas.getContext('2d');
function paintMesh(progress) {
  if (!mesh) return;
  const w = meshCanvas.clientWidth, h = meshCanvas.clientHeight;
  const density = Math.min(devicePixelRatio || 1, 1.5);
  if (meshCanvas.width !== Math.round(w*density) || meshCanvas.height !== Math.round(h*density)) {
    meshCanvas.width = Math.round(w*density);
    meshCanvas.height = Math.round(h*density);
  }
  mesh.setTransform(density,0,0,density,0,0);
  mesh.clearRect(0,0,w,h);
  const size = Math.min(w*.33,h*.38);
  const rotation = progress * Math.PI * 1.8;
  const stage = Math.min(progress*2,1);
  const ring = Math.max(progress*2-1,0);
  const mix = (a,b,t) => a+(b-a)*t;
  let prior = [];
  for (let row=0;row<=27;row++) {
    const v=row/27*Math.PI, line=[];
    mesh.beginPath();
    for(let col=0;col<=60;col++){
      const u=col/60*Math.PI*2;
      const tube=.68+.34*Math.cos(v*2);
      const x=mix(mix(col/30-1,Math.sin(v)*Math.cos(u),stage),tube*Math.cos(u),ring);
      const y=mix(mix(row/18-.75,Math.cos(v),stage),.34*Math.sin(v*2),ring);
      const z=mix(mix(.32*Math.sin(u*1.4+v),Math.sin(v)*Math.sin(u),stage),tube*Math.sin(u),ring);
      const depth=z*Math.cos(rotation)-x*Math.sin(rotation);
      const scale=size/(1.32-depth*.26);
      const px=w*.73+(x*Math.cos(rotation)+z*Math.sin(rotation))*scale;
      const py=h*.49+(y*.89-depth*.4)*scale;
      if(col) mesh.lineTo(px,py); else mesh.moveTo(px,py);
      if(row && col%3===0){mesh.lineTo(...prior[col]);mesh.moveTo(px,py);}
      line.push([px,py]);
    }
    mesh.strokeStyle='rgba(198,255,100,'+(w<660?.35:.72)+')';
    mesh.lineWidth=.9;mesh.stroke();prior=line;
  }
}
function renderMeshFrame(){
  const bounds=journey.getBoundingClientRect();
  if(bounds.bottom<0 || bounds.top>innerHeight)return;
  const stage=journey.querySelector('.journey-stage');
  const top=parseFloat(getComputedStyle(stage).top)||0;
  paintMesh(reduced.matches?.5:clamp((top-bounds.top)/Math.max(1,bounds.height-stage.offsetHeight)));
}
let meshPending=false;
function queueMesh(){if(meshPending)return;meshPending=true;requestAnimationFrame(()=>{meshPending=false;renderMeshFrame();});}
window.addEventListener('scroll',queueMesh,{passive:true});
new ResizeObserver(queueMesh).observe(meshCanvas);
reduced.addEventListener('change',queueMesh);


/* ===== Polish layer ===== */
const rootEl = document.documentElement;
const siteHeader = document.querySelector('.header');
let scrollTick = false;
function updateChrome() {
  scrollTick = false;
  const max = rootEl.scrollHeight - innerHeight;
  rootEl.style.setProperty('--scroll', max > 0 ? clamp(scrollY / max) : 0);
  siteHeader.classList.toggle('scrolled', scrollY > 8);
}
window.addEventListener('scroll', () => { if (!scrollTick) { scrollTick = true; requestAnimationFrame(updateChrome); } }, {passive: true});
window.addEventListener('resize', updateChrome);
updateChrome();

// Highlight the nav link for the section in the middle of the screen.
const navLinks = [...nav.querySelectorAll('a')];
const spyAlias = {legacy: '#crew'};
const inView = new Set();
const spy = new IntersectionObserver(entries => {
  for (const entry of entries) entry.isIntersecting ? inView.add(entry.target.id) : inView.delete(entry.target.id);
  navLinks.forEach(a => a.removeAttribute('aria-current'));
  const id = [...inView].pop();
  const link = id && navLinks.find(a => a.hash === (spyAlias[id] || '#' + id));
  if (link) link.setAttribute('aria-current', 'true');
}, {rootMargin: '-45% 0px -50% 0px'});
['about', 'events', 'crew', 'legacy', 'gallery'].forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });

// Stagger index for grouped items.
document.querySelectorAll('.cards, .gallery').forEach(group => [...group.children].forEach((child, i) => child.style.setProperty('--i', i)));


// Cursor glow on cards and magnetic buttons (mouse only).
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('pointermove', event => {
    if (!(event.target instanceof Element)) return;
    const glow = event.target.closest('.cards article, .join');
    if (glow) {
      const r = glow.getBoundingClientRect();
      glow.style.setProperty('--mx', (event.clientX - r.left) + 'px');
      glow.style.setProperty('--my', (event.clientY - r.top) + 'px');
    }
    if (reduced.matches) return;
    const magnet = event.target.closest('.hero .pill, #join-button');
    if (magnet) {
      const r = magnet.getBoundingClientRect();
      magnet.style.setProperty('--tx', ((event.clientX - r.left - r.width / 2) * .18).toFixed(1) + 'px');
      magnet.style.setProperty('--ty', ((event.clientY - r.top - r.height / 2) * .3).toFixed(1) + 'px');
    }
  }, {passive: true});
  document.querySelectorAll('.hero .pill, #join-button').forEach(btn => btn.addEventListener('pointerleave', () => {
    btn.style.removeProperty('--tx'); btn.style.removeProperty('--ty');
  }));
}

// Events re-enter in sequence when a filter is chosen.
filters.addEventListener('click', event => {
  if (!event.target.closest('[data-filter]') || reduced.matches) return;
  cards.filter(card => !card.hidden).forEach((card, i) => {
    card.style.setProperty('--i', i);
    card.classList.remove('shown');
    void card.offsetWidth;
    card.classList.add('shown');
    card.onanimationend = e => { if (e.target === card) card.classList.remove('shown'); };
  });
});

// Gallery: animated slide change, swipe on touch, tap outside to close.
const galleryArt = document.querySelector('#gallery-art');
function slideTransition() {
  if (reduced.matches || !galleryArt.animate) return;
  galleryArt.animate([{opacity: 0, transform: 'scale(.95)'}, {opacity: 1, transform: 'none'}], {duration: 340, easing: 'cubic-bezier(.16,1,.3,1)'});
}
document.querySelector('#previous').addEventListener('click', slideTransition);
document.querySelector('#next').addEventListener('click', slideTransition);
lightbox.addEventListener('keydown', event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') slideTransition(); });
let swipeStart = null;
lightbox.addEventListener('pointerdown', event => { swipeStart = event.target.closest('button, select') ? null : event.clientX; });
lightbox.addEventListener('pointerup', event => {
  if (swipeStart === null) return;
  const dx = event.clientX - swipeStart;
  swipeStart = null;
  if (Math.abs(dx) > 50) { showSlide(slideIndex + (dx < 0 ? 1 : -1)); slideTransition(); }
});
[lightbox, interest].forEach(dialog => dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
}));

// Tapping outside the open mobile menu closes it.
document.addEventListener('click', event => {
  if (mobile.matches && !nav.hidden && !siteHeader.contains(event.target)) setMenu(false);
});


/* ===== Current crew: looping cinematic carousel ===== */
document.querySelectorAll('img[data-fallback]').forEach(img => {
  const hide = () => { img.hidden = true; };
  img.addEventListener('error', hide);
  if (img.complete && img.naturalWidth === 0) hide();
});

const crewTrack = document.querySelector('.crew-grid');
if (crewTrack) {
  const crewMembers = [...crewTrack.children];
  const crewCount = document.querySelector('.crew-count');
  const crewBar = document.querySelector('.crew-bar i');
  const previousCrew = document.querySelector('.crew-prev');
  const nextCrew = document.querySelector('.crew-next');
  const carousel = document.querySelector('.crew-carousel');
  let activeCrew = 0;
  let crewTimer;
  const padCrew = n => String(n).padStart(2, '0');
  const paintCrew = () => {
    const member = crewMembers[activeCrew];
    const x = member.offsetLeft - (carousel.clientWidth - member.offsetWidth) / 2;
    crewTrack.style.transform = `translate3d(${-Math.max(0, x)}px,0,0)`;
    crewMembers.forEach((card, index) => card.classList.toggle('is-active', index === activeCrew));
    crewCount.textContent = `${padCrew(activeCrew + 1)} / ${padCrew(crewMembers.length)}`;
    crewBar.style.transform = `scaleX(${(activeCrew + 1) / crewMembers.length})`;
  };
  const moveCrew = direction => {
    activeCrew = (activeCrew + direction + crewMembers.length) % crewMembers.length;
    paintCrew();
  };
  const stopCrew = () => clearInterval(crewTimer);
  const startCrew = () => {
    stopCrew();
    if (!reduced.matches) crewTimer = setInterval(() => moveCrew(1), 2800);
  };
  previousCrew?.addEventListener('click', () => { moveCrew(-1); startCrew(); });
  nextCrew?.addEventListener('click', () => { moveCrew(1); startCrew(); });
  carousel.addEventListener('mouseenter', stopCrew);
  carousel.addEventListener('mouseleave', startCrew);
  carousel.addEventListener('focusin', stopCrew);
  carousel.addEventListener('focusout', startCrew);
  document.addEventListener('visibilitychange', () => document.hidden ? stopCrew() : startCrew());
  window.addEventListener('resize', paintCrew, {passive:true});
  paintCrew();
  startCrew();
}

// Group photo unveils as you scroll; event cards stack and recede (sticky stack).
const legacyPhoto = document.querySelector('.legacy-photo');
let sceneFrame2 = false;
function updateLegacy() {
  sceneFrame2 = false;
  const still = reduced.matches || rootEl.classList.contains('motion-paused');
  if (legacyPhoto) {
    const raw = still ? 1 : clamp((innerHeight * .92 - legacyPhoto.getBoundingClientRect().top) / (innerHeight * .55));
    legacyPhoto.style.setProperty('--p', (1 - Math.pow(1 - raw, 3)).toFixed(3));
  }
  const stack = cards.filter(card => !card.hidden);
  stack.forEach((card, i) => {
    const next = stack[i + 1];
    let t = 0;
    if (next && !still) t = clamp(1 - (next.getBoundingClientRect().top - card.getBoundingClientRect().top) / card.offsetHeight);
    card.style.setProperty('--t', t.toFixed(3));
  });
}
const queueLegacy = () => { if (!sceneFrame2) { sceneFrame2 = true; requestAnimationFrame(updateLegacy); } };
window.addEventListener('scroll', queueLegacy, {passive: true});
window.addEventListener('resize', queueLegacy);
motion.addEventListener('click', queueLegacy);
filters.addEventListener('click', queueLegacy);
document.querySelectorAll('.cards details').forEach(d => d.addEventListener('toggle', queueLegacy));
updateLegacy();
