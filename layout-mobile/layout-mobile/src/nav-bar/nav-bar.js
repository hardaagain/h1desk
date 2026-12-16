/* src/nav-bar/nav-bar.js — NavBar.mount(host,{items,size,start,onChange}) component (shared) */
/* NAV BAR: global component. Full contract in nav-bar.md.
   NavBar.mount(host,{items,size,start,onChange}) -> {el, select(index,animate)}
   items: [{label, icon}]  icon = 24x24 stroked SVG content (without the <svg> tag)
   labels:true (tab bars): tiles are as wide as their content; an item may bring its own html ({label, html}) instead of an icon; the bar gets role=tablist, the tiles role=tab + aria-selected.
   returns {el, select(index,animate), index (getter)}
   onChange(index,item) is called when the user switches (click, arrow, drag). An external select() does not call it. */
(function(){
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function mount(host,{items=[],size='m',start=0,onChange,onReselect,labels=false}={}){
  const nav=document.createElement('nav');nav.className='nb';nav.dataset.size=size;nav.setAttribute('aria-label','Navigasi utama');
  nav.innerHTML='<span class="nb-ind" aria-hidden="true"></span>'+items.map(it=>labels?`<button class="nb-tile lbl" type="button" role="tab" aria-selected="false" aria-label="${esc(it.label)}">${it.html||''}</button>`:`<button class="nb-tile" type="button" aria-label="${esc(it.label)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${it.icon}</svg></button>`).join('');
  if(labels)nav.setAttribute('role','tablist');
  host.append(nav);
  const ind=nav.querySelector('.nb-ind'),ts=[...nav.querySelectorAll('.nb-tile')];let cur=0,sup=false;
  // indicator = a tile the size of an icon tile; leading edge fast, trailing edge stretches
  const put=(i,anim)=>{const t=ts[i],l=t.offsetLeft,r=nav.clientWidth-l-t.offsetWidth,f=i>=cur;
    ind.style.transition=anim?`left ${f?.55:.3}s var(--nav-ease),right ${f?.3:.55}s var(--nav-ease),transform .3s var(--nav-pop)`:'none';
    ind.style.left=l+'px';ind.style.right=r+'px';
    if(anim){ind.classList.remove('go');void ind.offsetWidth;ind.classList.add('go')}
    ts.forEach((b,j)=>{j===i?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');if(labels)b.setAttribute('aria-selected',j===i)});cur=i};
  const pick=i=>{const ch=i!==cur;put(i,true);if(ch&&onChange)onChange(i,items[i]);if(!ch&&onReselect)onReselect(i,items[i])};
  ts.forEach((b,i)=>b.addEventListener('click',()=>{if(!sup)pick(i)}));
  nav.addEventListener('keydown',e=>{const k={ArrowLeft:-1,ArrowRight:1}[e.key];if(!k)return;
    const i=Math.max(0,Math.min(ts.length-1,cur+k));ts[i].focus();pick(i);e.preventDefault()});
  // glow follows the cursor over the icon tiles
  nav.addEventListener('pointermove',e=>{nav.classList.add('hov');const bs=ts.map(t=>t.getBoundingClientRect());ts.forEach((t,i)=>{t.style.setProperty('--x',e.clientX-bs[i].left+'px');t.style.setProperty('--y',e.clientY-bs[i].top+'px')})});
  nav.addEventListener('pointerleave',()=>nav.classList.remove('hov'));
  // drag: the indicator follows the finger/cursor, release = snaps to the nearest tile
  const near=cx=>ts.reduce((b,t,j)=>Math.abs(t.offsetLeft+t.offsetWidth/2-cx)<Math.abs(ts[b].offsetLeft+ts[b].offsetWidth/2-cx)?j:b,0);
  let dn=null,drag=false,dw=0;
  nav.addEventListener('pointerdown',e=>{if(!e.button)dn={x:e.clientX,id:e.pointerId}});
  nav.addEventListener('pointermove',e=>{if(!dn)return;
    if(!drag){if(Math.abs(e.clientX-dn.x)<6)return;drag=true;dw=ts[cur].offsetWidth;nav.setPointerCapture(dn.id);ind.style.transition='transform .3s var(--nav-pop)';ind.classList.add('drag');nav.classList.add('dragging')}
    const f=ts[0],l=ts[ts.length-1],cx=Math.max(f.offsetLeft+f.offsetWidth/2,Math.min(l.offsetLeft+l.offsetWidth/2,e.clientX-nav.getBoundingClientRect().left-nav.clientLeft));
    ind.style.left=cx-dw/2+'px';ind.style.right=nav.clientWidth-cx-dw/2+'px';
    const i=near(cx);ts.forEach((b,j)=>b.classList.toggle('near',j===i))});
  const end=()=>{if(drag){const i=near(parseFloat(ind.style.left)+dw/2);
      ts.forEach(b=>b.classList.remove('near'));ind.classList.remove('drag');nav.classList.remove('dragging');sup=true;setTimeout(()=>sup=false,0);pick(i)}
    dn=null;drag=false};
  nav.addEventListener('pointerup',end);nav.addEventListener('pointercancel',end);
  const first=Math.max(0,Math.min(ts.length-1,start));put(first,false);
  new ResizeObserver(()=>put(cur,false)).observe(nav);
  return {el:nav,get index(){return cur},select:(i,anim=true)=>put(Math.max(0,Math.min(ts.length-1,i)),anim)};
}
window.NavBar={mount};
})();
