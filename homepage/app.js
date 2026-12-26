document.documentElement.classList.replace('no-js','js');
const menu=document.querySelector('.menu-toggle');
const nav=document.querySelector('#primary-nav');
function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation');}
menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');});
const masthead = document.querySelector('.masthead');
document.querySelector('.home-link').addEventListener('click', closeMenu);
nav.addEventListener('click',event=>{if(event.target.closest('a'))closeMenu();});
document.addEventListener('click',event=>{if(!event.target.closest('.masthead'))closeMenu();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('open')){closeMenu();menu.focus();}});
matchMedia('(min-width:761px)').addEventListener('change',event=>{if(event.matches)closeMenu();});

const dialog=document.querySelector('#figure-dialog');
let trigger;
document.querySelectorAll('[data-figure]').forEach(link=>link.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||typeof dialog.showModal!=='function')return;
  event.preventDefault();trigger=link;
  const image=document.querySelector('#expanded-figure');image.src=link.href;image.alt=link.dataset.title;
  document.querySelector('#figure-caption').textContent=link.dataset.title;
  document.querySelector('#original-figure').href=link.href;
  dialog.showModal();document.querySelector('#close-figure').focus();
}));
document.querySelector('#close-figure').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>trigger?.focus({preventScroll:true}));
dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();});

function revealHash(){
  let target;try{target=document.getElementById(decodeURIComponent(location.hash.slice(1)));}catch{return;}
  if(!target)return;
  const details=target.closest('details');
  if(details&&!details.open){details.open=true;requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));}
}
window.addEventListener('hashchange',revealHash);revealHash();
const sections=[...document.querySelectorAll('main>section[id]')];
let pending=false;
function updateNavigation(){
  masthead.classList.toggle('elevated', window.scrollY > 8);
  let current=sections[0].id;
  for(const section of sections){if(section.getBoundingClientRect().top<=140)current=section.id;}
  if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3)current=sections.at(-1).id;
  nav.querySelectorAll('a').forEach(link=>{if(link.hash==='#'+current)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});
  pending=false;
}
window.addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(updateNavigation);}},{passive:true});
window.addEventListener('resize',updateNavigation);
updateNavigation();

// Zoom around the pointer or pinch midpoint, and keep panning inside the rendered figure.
function enableFigureZoom(dialog) {
  const stage = dialog.querySelector('.zoomstage');
  const image = document.querySelector('#expanded-figure');
  const [minus, reset, plus] = dialog.querySelectorAll('.zoomtools button');
  const pointers = new Map();
  let scale = 1, x = 0, y = 0;
  let origin = null, dragged = false, lastTap = null;

  function paint() {
    const w = stage.clientWidth, h = stage.clientHeight;
    const ratio = (image.naturalWidth || w || 1) / (image.naturalHeight || h || 1);
    // object-fit:contain can leave empty space on either side of the image.
    const maxX = Math.max(0, (Math.min(w, h * ratio) * scale - w) / 2);
    const maxY = Math.max(0, (Math.min(h, w / ratio) * scale - h) / 2);
    x = Math.max(-maxX, Math.min(maxX, x));
    y = Math.max(-maxY, Math.min(maxY, y));
    image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    stage.classList.toggle('magnified', scale > 1);
    reset.textContent = Math.round(scale * 100) + '%';
    minus.disabled = scale <= 1;
    plus.disabled = scale >= 8;
  }

  function zoom(value, cx = 0, cy = 0) {
    const next = Math.min(8, Math.max(1, value));
    x = cx - (cx - x) * next / scale;
    y = cy - (cy - y) * next / scale;
    scale = next;
    paint();
  }

  function point(event) {
    const box = stage.getBoundingClientRect();
    return {x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2};
  }

  function gesture() {
    const [a, b] = pointers.values();
    if (!a) return null;
    const cx = b ? (a.x + b.x) / 2 : a.x;
    const cy = b ? (a.y + b.y) / 2 : a.y;
    const distance = b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    return {cx, cy, distance, x, y, scale};
  }

  minus.addEventListener('click', () => zoom(scale / 1.5));
  plus.addEventListener('click', () => zoom(scale * 1.5));
  reset.addEventListener('click', () => zoom(1));
  dialog.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === '+' || event.key === '=') zoom(scale * 1.5);
    if (event.key === '-') zoom(scale / 1.5);
    if (event.key === '0') zoom(1);
  });
  stage.addEventListener('wheel', event => {
    event.preventDefault();
    const p = point(event);
    zoom(scale * Math.exp(-0.0025 * event.deltaY), p.x, p.y);
  }, {passive: false});

  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    stage.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, point(event));
    origin = gesture();
    dragged = pointers.size > 1;
  });

  stage.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, point(event));
    const now = gesture();
    if (!dragged && Math.hypot(now.cx - origin.cx, now.cy - origin.cy) <= 4) return;
    dragged = true;
    if (origin.distance) scale = Math.max(1, Math.min(8, origin.scale * now.distance / origin.distance));
    x = now.cx - (origin.cx - origin.x) * scale / origin.scale;
    y = now.cy - (origin.cy - origin.y) * scale / origin.scale;
    paint();
  });

  function finish(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (!dragged && event.type === 'pointerup') {
      const p = point(event);
      const doubleTap = lastTap && event.timeStamp - lastTap.time < 310 &&
        Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 40;
      if (event.pointerType === 'mouse' || doubleTap) {
        zoom(scale > 1 ? 1 : 2.5, p.x, p.y);
        lastTap = null;
      } else {
        lastTap = {...p, time: event.timeStamp};
      }
    } else {
      lastTap = null;
    }
    origin = gesture();
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(name, finish);
  }
  image.addEventListener('load', () => zoom(1));
  dialog.addEventListener('close', () => {
    pointers.clear();
    origin = lastTap = null;
    zoom(1);
  });
  window.addEventListener('resize', () => { if (dialog.open) paint(); });
}
enableFigureZoom(dialog);
