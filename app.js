/* Golf Car Services — site script */
(()=>{
'use strict';
const CFG=window.GCS_CFG||{};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TZ='America/New_York';
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DOW=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function nowParts(d=new Date()){const f=new Intl.DateTimeFormat('en-US',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,weekday:'long'}).formatToParts(d);const o={};f.forEach(p=>o[p.type]=p.value);const hh=+o.hour%24;return{ymd:`${o.year}-${o.month}-${o.day}`,dow:DOW.indexOf(o.weekday),min:hh*60+ +o.minute}}
const toMin=t=>{if(!t)return null;const[a,b]=t.split(':');return +a*60+ +(b||0)};
const fmtT=t=>{const m=toMin(t);if(m==null)return'';let h=Math.floor(m/60),mm=m%60;const ap=h>=12?'PM':'AM';h=h%12||12;return mm?`${h}:${String(mm).padStart(2,'0')} ${ap}`:`${h} ${ap}`};
const fmtD=(ymd,long)=>{if(!ymd)return'';const[y,m,d]=ymd.split('-').map(Number);const dt=new Date(Date.UTC(y,m-1,d,12));const w=DOW[dt.getUTCDay()];return long?`${w}, ${MON[m-1]} ${d}`:`${w.slice(0,3)}, ${MON[m-1]} ${d}`};
const money=n=>n==null||n===''?null:'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:0});
const base=(()=>{const l=document.querySelector('link[href$="styles.css"]');return l?l.getAttribute('href').replace(/styles\.css$/,''):''})();
const asset=u=>!u?'':/^(https?:|data:|\/)/.test(u)?u:base+u;
/* ---------- data ---------- */
let _data=null;
async function sbGet(path){const r=await fetch(CFG.url+'/rest/v1/'+path,{headers:{apikey:CFG.key,Authorization:'Bearer '+CFG.key},cache:'no-store'});if(!r.ok)throw new Error('http '+r.status);return r.json()}
function loadData(){if(_data)return _data;_data=(async()=>{try{const[u,p]=await Promise.all([sbGet('gcs_units?select=*&order=sort.asc,created_at.asc'),sbGet('gcs_promos?select=*&order=sort.asc,created_at.asc')]);return{units:u,promos:p,live:true}}catch(e){try{const r=await fetch(base+'data/seed.json');const j=await r.json();return{units:j.units,promos:j.promos,live:false}}catch(e2){return{units:[],promos:[],live:false}}}})();return _data}
window.GCS_loadData=loadData;
/* ---------- promos ---------- */
function promoLive(p,today){if(!p||!p.active)return false;if(p.starts_on&&p.starts_on>today)return false;if(p.ends_on&&p.ends_on<today)return false;if(p.kind==='hours'){const hs=(p.hours||[]).filter(h=>h.date>=today);if(!hs.length)return false}return true}
function applies(p,u){const a=p.applies||{};const keys=['years','conditions','lines','stocks','power'];if(!keys.some(k=>a[k]&&a[k].length)&&!a.all)return false;if(a.all)return true;if(a.years&&a.years.length&&!a.years.map(Number).includes(Number(u.year)))return false;if(a.conditions&&a.conditions.length&&!a.conditions.includes(u.condition))return false;if(a.lines&&a.lines.length&&!a.lines.includes(u.line))return false;if(a.stocks&&a.stocks.length&&!a.stocks.includes(u.stock))return false;if(a.power&&a.power.length&&!a.power.some(x=>(u.power||'').toLowerCase().includes(x.toLowerCase())))return false;return true}
function livePromos(d){const t=nowParts().ymd;return d.promos.filter(p=>promoLive(p,t))}
function unitPromos(d,u){if(u.status==='sold')return[];return livePromos(d).filter(p=>p.kind!=='hours'&&applies(p,u))}
function specialHours(d){const t=nowParts().ymd;const out=[];livePromos(d).filter(p=>p.kind==='hours').forEach(p=>(p.hours||[]).forEach(h=>{if(h.date>=t)out.push({...h,promo:p})}));return out.sort((a,b)=>a.date.localeCompare(b.date))}
/* ---------- hours / status ---------- */
const WEEK=CFG.hours||[];
function statusOf(d){const n=nowParts();const sp=d?specialHours(d).find(h=>h.date===n.ymd):null;let o,c,note='';
 if(sp){o=toMin(sp.open);c=toMin(sp.close);note=sp.note||''}else{const w=WEEK[(n.dow+6)%7];o=toMin(w&&w[1]);c=toMin(w&&w[2])}
 if(o!=null&&n.min>=o&&n.min<c)return{cls:sp?'special':'open',txt:sp?`Open today ${fmtT(sp.open)}–${fmtT(sp.close)}${note?' · '+note:''}`:`Open now · until ${fmtT(WEEK[(n.dow+6)%7][2])}`};
 // find next opening
 for(let i=(o!=null&&n.min<o)?0:1;i<9;i++){const dt=new Date(Date.now()+i*864e5);const p=nowParts(dt);const s=d?specialHours(d).find(h=>h.date===p.ymd):null;if(s)return{cls:'closed',txt:`Closed · opens ${i===0?'today':i===1?'tomorrow':fmtD(p.ymd)} ${fmtT(s.open)}${s.note?' ('+s.note.toLowerCase()+')':''}`};const w=WEEK[(p.dow+6)%7];if(w&&w[1])return{cls:'closed',txt:`Closed · opens ${i===0?'today':i===1?'tomorrow':DOW[p.dow]} ${fmtT(w[1])}`}}
 return{cls:'closed',txt:'Closed'}}
function paintStatus(d){const s=statusOf(d);$$('[data-status]').forEach(el=>{el.className='status '+s.cls;el.innerHTML=`<i class="lamp"></i><span>${esc(s.txt)}</span>`})}
/* ---------- price ---------- */
function priceHTML(u,big){const p=money(u.price),s=money(u.sale_price);if(u.status==='sold')return`<div class="price"><span class="call">Sold</span></div>`;
 if(p&&s&&Number(u.sale_price)<Number(u.price))return`<div class="price"><span class="now red">${s}</span><s>Was ${p}</s><span class="save">Save ${money(u.price-u.sale_price)}</span></div>`;
 if(s)return`<div class="price"><span class="now">${s}</span></div>`;if(p)return`<div class="price"><span class="now">${p}</span></div>`;
 return`<div class="price"><span class="call">Call for price</span></div>`}
const STAT={available:'Available',hold:'On hold',sold:'Sold',order:'Available to order'};
const FLAG='<svg viewBox="0 0 26 34" aria-hidden="true"><path d="M3 2v31" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M4 3h17l-5 5.5 5 5.5H4z" fill="currentColor"/></svg>';
function photo(u,i=0){const p=(u.photos||[])[i];if(!p)return null;return typeof p==='string'?{src:p,thumb:p}:p}
function unitURL(u){return base+'unit.html?stock='+encodeURIComponent(u.stock)}
function quoteHref(u){const sub=`Quote request: ${u.title} (Stock ${u.stock})`;const body=`Hi Rob,\n\nI'm interested in the ${u.title}, stock #${u.stock}. Please send me a quote.\n\nName:\nPhone:\n`;return`mailto:${CFG.sales}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`}
function tagHTML(d,u,eager){const ph=photo(u);const pr=unitPromos(d,u);const sold=u.status==='sold';
 const specs=[u.year,u.condition,u.power,u.seats?u.seats+'-passenger':null,u.lifted?'Lifted':null].filter(Boolean);
 return`<article class="tag${sold?' is-sold':''}" data-stock="${esc(u.stock)}">
 <div class="ph">${ph?`<img src="${esc(asset(ph.thumb||ph.src))}" alt="${esc(u.title)}" width="640" height="480" ${eager?'':'loading="lazy"'} decoding="async">`:''}
 <span class="st ${esc(u.status)}">${esc(STAT[u.status]||u.status)}</span>${u.featured?`<span class="feat" title="Featured">${FLAG}</span>`:''}
 ${sold?'<span class="soldstamp" aria-hidden="true">SOLD</span>':''}
 ${pr.length?`<div class="htags">${pr.map(p=>`<span class="htag${p.kind==='notice'?' gold':''}">${esc(p.badge||p.title)}</span>`).join('')}</div>`:''}</div>
 <div class="bd"><span class="stk">Stock #${esc(u.stock)}</span><h3><a href="${esc(unitURL(u))}">${esc(u.title)}</a></h3>
 <div class="specs">${specs.map(s=>`<span>${esc(s)}</span>`).join('')}</div>${priceHTML(u)}
 <div class="act"><a class="btn sm" href="${esc(unitURL(u))}">Build sheet</a>${sold?'':`<a class="btn sm ghost" href="${esc(quoteHref(u))}">Get a quote</a>`}</div></div></article>`}
window.GCS={loadData,livePromos,unitPromos,applies,promoLive,tagHTML,priceHTML,statusOf,specialHours,fmtD,fmtT,esc,asset,nowParts,photo,quoteHref,unitURL,STAT};

/* ---------- notice strip ---------- */
function renderStrip(d){const el=$('#strip');if(!el)return;const t=nowParts().ymd;
 const items=livePromos(d).filter(p=>p.on_strip);if(!items.length){el.hidden=true;return}
 const key='gcs-strip-'+items.map(p=>p.id||p.title).join('|');if(sessionStorage.getItem(key)){el.hidden=true;return}
 const p=items[0];let msg=`<b>${esc(p.title)}</b>`;
 if(p.kind==='hours'){const hs=(p.hours||[]).filter(h=>h.date>=t);msg+=': '+hs.map(h=>`<u>${esc(fmtD(h.date))}, ${esc(fmtT(h.open))}–${esc(fmtT(h.close))}</u>`).join(' &amp; ')+(hs[0]&&hs[0].note?` · ${esc(hs[0].note.toLowerCase())}`:'')}
 else if(p.body)msg+=' · '+esc(p.body.split('. ')[0]);
 el.innerHTML=`<div class="wrap"><span class="tagx">${p.kind==='hours'?'Hours':'Now'}</span><span class="msg">${msg}</span>${p.cta_href?`<a class="more" href="${esc(asset(p.cta_href))}">${esc(p.cta_label||'Details')} →</a>`:''}<button class="x" aria-label="Dismiss notice">×</button></div>`;
 el.hidden=false;$('.x',el).onclick=()=>{sessionStorage.setItem(key,1);el.hidden=true}}
/* ---------- leaderboard ---------- */
function boardThru(p){if(p.kind==='hours'){const hs=(p.hours||[]).filter(h=>h.date>=nowParts().ymd);return hs.length?'Thru '+fmtD(hs[hs.length-1].date).replace(/^\w+, /,''):''}
 return p.ends_on?'Thru '+fmtD(p.ends_on).replace(/^\w+, /,''):'Ongoing'}
function boardHTML(list,opts={}){if(!list.length)return`<div class="board-empty">No specials posted right now. Call ${esc(CFG.phone)} for today's best deal.</div>`;
 const t=nowParts().ymd;
 return `<div class="board-cols" aria-hidden="true"><span>Pos</span><span>Promotion</span><span>Thru</span><span>Value</span></div>`+list.map((p,i)=>{const id='bd'+(opts.pfx||'')+i;
 let det=`<h3>${esc(p.title)}</h3>${p.body?`<p>${esc(p.body)}</p>`:''}`;
 if(p.kind==='hours'){det+=`<div class="hrs">${(p.hours||[]).filter(h=>h.date>=t).map(h=>`<span>${esc(fmtD(h.date))} <b>${esc(fmtT(h.open))}–${esc(fmtT(h.close))}</b></span>`).join('')}</div>`}
 if(p.fine_print)det+=`<p class="fine">${esc(p.fine_print)}</p>`;
 if(p.cta_href)det+=`<a class="btn gold sm" href="${esc(asset(p.cta_href))}">${esc(p.cta_label||'Details')}</a>`;
 return`<button class="brow" aria-expanded="${i===0&&opts.open?'true':'false'}" aria-controls="${id}"><span class="slot pos" style="--i:${i*4}">${i===0?'1':(i+1)}</span><span class="slot nm" style="--i:${i*4+1}">${esc(p.board_line||p.title)}</span><span class="slot thru" style="--i:${i*4+2}">${esc(boardThru(p))}</span><span class="slot val" style="--i:${i*4+3}">${esc(p.board_value||'')}</span></button><div class="bdet" id="${id}" ${i===0&&opts.open?'':'hidden'}>${det}</div>`}).join('')}
function wireBoard(el){$$('.brow',el).forEach(b=>b.onclick=()=>{const open=b.getAttribute('aria-expanded')==='true';$$('.brow',el).forEach(x=>{x.setAttribute('aria-expanded','false');$('#'+x.getAttribute('aria-controls')).hidden=true});if(!open){b.setAttribute('aria-expanded','true');$('#'+b.getAttribute('aria-controls')).hidden=false}})}
function renderBoards(d){$$('[data-board]').forEach(el=>{const list=livePromos(d).filter(p=>p.on_board);const tgt=$('.board-body',el)||el;tgt.innerHTML=boardHTML(list,{open:el.dataset.board==='open',pfx:Math.random().toString(36).slice(2,6)});wireBoard(tgt);
 if(RM){el.classList.add('go')}else{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){el.classList.add('go');io.disconnect()}}),{threshold:.25});io.observe(el)}})}
/* ---------- tee sheet ---------- */
function renderTeesheets(d){const n=nowParts();const sp=specialHours(d);
 $$('[data-teesheet]').forEach(el=>{let rows=WEEK.map((w,i)=>{const today=(n.dow+6)%7===i;return`<tr class="${today?'today':''}"><td>${w[0]}${today?' <span class="pill">Today</span>':''}</td><td>${w[1]?`${fmtT(w[1])} – ${fmtT(w[2])}`:'Closed'}</td></tr>`}).join('');
  const sprows=sp.slice(0,6).map(h=>`<tr class="spx"><td>${esc(fmtD(h.date,true))}<small>${esc(h.promo.title)}${h.note?' · '+esc(h.note):''}</small></td><td>${esc(fmtT(h.open))} – ${esc(fmtT(h.close))}</td></tr>`).join('');
  el.innerHTML=`<div class="hd"><span>Tee sheet · hours</span><span class="status" data-status></span></div><table><tbody>${rows}${sprows?`<tr><td colspan="2" style="padding:8px 16px;background:var(--cream);font-family:var(--fc);font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:.8rem;color:var(--red2)">Special hours</td></tr>${sprows}`:''}</tbody></table><div class="ft">Eastern Time · ${esc(CFG.addr)}</div>`});
 paintStatus(d)}
/* ---------- cart barn (hero) ---------- */
function renderBarn(d){const el=$('[data-barn]');if(!el)return;
 let list=d.units.filter(u=>u.featured&&u.status!=='sold'&&photo(u));if(!list.length)list=d.units.filter(u=>u.status!=='sold'&&photo(u)).slice(0,5);
 if(!list.length){el.hidden=true;return}
 const img=$('.barn-bay img',el),plate=$('.barn-plate',el),tag=$('.barn-tag',el),capB=$('.barn-cap b',el),capS=$('.barn-cap small',el),go=$('.barn-cap a.go',el),dots=$('.barn-dots',el);
 dots.innerHTML=list.map(()=>'<i></i>').join('');let i=0,timer=null;
 // preload
 list.forEach(u=>{const im=new Image();im.src=asset(photo(u).src)});
 function show(k,anim){i=(k+list.length)%list.length;const u=list[i];const set=()=>{img.src=asset(photo(u).src);img.alt=u.title;plate.textContent='STOCK #'+u.stock;capB.textContent=u.title;capS.textContent=[u.condition,u.power,u.seats?u.seats+'-passenger':null].filter(Boolean).join(' · ');go.href=unitURL(u);
  const pr=unitPromos(d,u);if(pr.length){tag.hidden=false;tag.href=unitURL(u);$('span',tag).textContent=pr[0].badge||pr[0].title}else tag.hidden=true;
  $$('i',dots).forEach((x,j)=>x.classList.toggle('on',j===i))};
  if(anim&&!RM){el.classList.add('shut');setTimeout(()=>{set();setTimeout(()=>el.classList.remove('shut'),120)},430)}else set()}
 show(0,false);const nx=()=>show(i+1,true);
 const start=()=>{if(RM)return;clearInterval(timer);timer=setInterval(nx,5200)};
 $('.barn-ctl .p',el).onclick=()=>{show(i-1,true);start()};$('.barn-ctl .n',el).onclick=()=>{nx();start()};
 el.addEventListener('mouseenter',()=>clearInterval(timer));el.addEventListener('mouseleave',start);
 document.addEventListener('visibilitychange',()=>document.hidden?clearInterval(timer):start());start()}
/* ---------- inventory ---------- */
const POWER=u=>{const p=(u.power||'').toLowerCase();return p.includes('gas')?'gas':p.includes('lith')?'lithium':p.includes('elec')?'electric':'other'};
function renderFeaturedRow(d){$$('[data-featured]').forEach(el=>{const n=+el.dataset.featured||3;const filt=el.dataset.filter||'';let L=d.units.filter(u=>u.status!=='sold');
 if(filt==='limited')L=L.filter(u=>u.line==='limited');else if(filt==='onward')L=L.filter(u=>u.condition==='New'&&(u.line==='onward'||u.line==='limited'));else if(filt==='used')L=L.filter(u=>u.condition!=='New');
 L.sort((a,b)=>(b.featured-a.featured)||(a.sort-b.sort));el.innerHTML=L.slice(0,n).map(u=>tagHTML(d,u)).join('')||'<p class="inv-empty">Check back soon. New arrivals post here first.</p>'})}
function renderInventory(d){const root=$('#inv');if(!root)return;const grid=$('.tags',root),count=$('.inv-count',root);
 const qs=new URLSearchParams(location.search);const st={cond:root.dataset.cond||qs.get('cond')||'all',power:qs.get('power')||'all',seats:qs.get('seats')||'all',promo:qs.get('promo')==='1',q:qs.get('q')||'',sort:qs.get('sort')||'featured',year:qs.get('year')||'',line:root.dataset.line||qs.get('line')||'',sold:qs.get('sold')==='1'};
 const hasPromo=u=>unitPromos(d,u).length>0;
 function apply(){let L=d.units.slice();
  if(st.line)L=L.filter(u=>u.line===st.line||(st.line==='onward'&&u.line==='limited'));
  if(st.cond==='new')L=L.filter(u=>u.condition==='New');else if(st.cond==='used')L=L.filter(u=>u.condition!=='New');
  if(st.power!=='all')L=L.filter(u=>POWER(u)===st.power);
  if(st.seats!=='all')L=L.filter(u=>String(u.seats)===st.seats||(st.seats==='6'&&u.seats>=6));
  if(st.year)L=L.filter(u=>String(u.year)===st.year);
  if(st.promo)L=L.filter(hasPromo);
  if(!st.sold)L=L.filter(u=>u.status!=='sold'||(Date.now()-new Date(u.updated_at||0))<14*864e5);
  if(st.q){const q=st.q.toLowerCase();L=L.filter(u=>[u.title,u.stock,u.color,u.power,u.condition,u.model,...(u.features||[])].join(' ').toLowerCase().includes(q))}
  const pv=u=>Number(u.sale_price||u.price||0)||Infinity;const so={featured:(a,b)=>((a.status==='sold')-(b.status==='sold'))||(b.featured-a.featured)||(a.sort-b.sort),newest:(a,b)=>b.year-a.year||(a.sort-b.sort),plow:(a,b)=>pv(a)-pv(b),phigh:(a,b)=>(pv(b)===Infinity?-1:pv(b))-(pv(a)===Infinity?-1:pv(a))};
  L.sort(so[st.sort]||so.featured);
  grid.innerHTML=L.map((u,i)=>tagHTML(d,u,i<3)).join('');
  count.textContent=L.length?`${L.length} ${L.length===1?'car':'cars'} in the barn`:'';
  $('.inv-empty',root).hidden=!!L.length;
  $$('[data-k]',root).forEach(b=>{const k=b.dataset.k,v=b.dataset.v;b.setAttribute('aria-pressed',String(k==='promo'?st.promo:st[k]===v))});
  const p=new URLSearchParams();if(!root.dataset.cond&&st.cond!=='all')p.set('cond',st.cond);['power','seats'].forEach(k=>st[k]!=='all'&&p.set(k,st[k]));if(st.year)p.set('year',st.year);if(st.promo)p.set('promo','1');if(st.q)p.set('q',st.q);if(st.sort!=='featured')p.set('sort',st.sort);
  history.replaceState(null,'',location.pathname+(p.toString()?'?'+p:''))}
 $$('[data-k]',root).forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(k==='promo')st.promo=!st.promo;else st[k]=b.dataset.v;apply()});
 const qi=$('#inv-q',root),so=$('#inv-sort',root);if(qi){qi.value=st.q;qi.oninput=()=>{st.q=qi.value.trim();apply()}}if(so){so.value=st.sort;so.onchange=()=>{st.sort=so.value;apply()}}
 const yr=$('#inv-year',root);if(yr){if(st.year){yr.hidden=false;$('b',yr).textContent=st.year;$('button',yr).onclick=()=>{st.year='';yr.hidden=true;apply()}}}
 const pc=$('[data-k=promo]',root);if(pc&&!d.units.some(hasPromo))pc.hidden=true;
 const clr=$('.inv-clear',root);if(clr)clr.onclick=()=>{Object.assign(st,{cond:root.dataset.cond||'all',power:'all',seats:'all',promo:false,q:'',year:''});if(qi)qi.value='';if(yr)yr.hidden=true;apply()};
 apply()}

/* ---------- unit build sheet ---------- */
function renderUnit(d){const root=$('#unit');if(!root)return;const stock=new URLSearchParams(location.search).get('stock');const u=d.units.find(x=>x.stock===stock);
 if(!u){root.innerHTML=`<div class="inv-empty"><h2>That car has left the barn</h2><p>Stock #${esc(stock||'')} isn't listed anymore. It may have sold. Here's what's in stock now.</p><a class="btn" href="${base}inventory.html">See the inventory</a></div>`;return}
 document.title=`${u.title} · Stock #${u.stock} | Golf Car Services, Orange Park FL`;
 const h1=$('#unit-h1');if(h1)h1.textContent=u.title;const cr=$('#unit-crumb');if(cr)cr.textContent='Stock #'+u.stock;
 const ps=(u.photos||[]).map((p,i)=>photo(u,i));const pr=unitPromos(d,u);
 const rows=[['Stock #',u.stock],['Year',u.year],['Make',u.make],['Model',u.model],['Color',u.color],['Condition',u.condition],['Power',u.power],['Seating',u.seats?u.seats+'-passenger':null],['Lift',u.lifted?'Lifted':null],['Warranty',u.warranty],['Status',STAT[u.status]||u.status]].filter(r=>r[1]!=null&&r[1]!=='');
 root.innerHTML=`<div class="unit"><div class="ugal"><div class="main">${ps[0]?`<img id="u-main" src="${esc(asset(ps[0].src))}" alt="${esc(u.title)}" width="1600" height="1200">`:''}${pr.length?`<div class="htags">${pr.map(p=>`<span class="htag${p.kind==='notice'?' gold':''}">${esc(p.badge||p.title)}</span>`).join('')}</div>`:''}</div>
 ${ps.length>1?`<div class="thumbs">${ps.map((p,i)=>`<button aria-label="Photo ${i+1}" aria-current="${i===0}"><img src="${esc(asset(p.thumb||p.src))}" alt="" loading="lazy"></button>`).join('')}</div>`:''}
 ${u.description?`<div class="prose" style="margin-top:22px"><h2 style="font-size:1.5rem">About this car</h2><p>${esc(u.description)}</p></div>`:''}</div>
 <aside class="sheet"><div class="sh-h"><div><small>Build sheet</small><h2 class="sh-t">${esc(u.title)}</h2></div><span class="stk">#${esc(u.stock)}</span></div>
 <div class="pr"><span class="lbl">Price</span>${priceHTML(u,true)}</div>
 ${pr.map(p=>`<div class="promo-note"><b>${esc(p.badge||p.title)}</b> · ${esc(p.title)}${p.body?`<br>${esc(p.body)}`:''}${p.fine_print?`<small>${esc(p.fine_print)}</small>`:''}</div>`).join('')}
 <table><tbody>${rows.map(r=>`<tr><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>
 ${(u.features||[]).length?`<div class="eq"><h2>Equipped with</h2><ul class="ticks">${u.features.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>`:''}
 <div class="ctas">${u.status==='sold'?`<a class="btn" href="${base}inventory.html">See what's in stock</a>`:`<a class="btn red" href="tel:${esc(CFG.tel)}">Call ${esc(CFG.phone)}</a><a class="btn ghost" href="${esc(quoteHref(u))}">Email for a quote</a><a class="btn gold" href="${esc(CFG.apply)}" target="_blank" rel="noopener">Apply for financing</a>`}</div></aside></div>`;
 const main=$('#u-main');$$('.thumbs button',root).forEach((b,i)=>b.onclick=()=>{main.src=asset(ps[i].src);$$('.thumbs button',root).forEach(x=>x.setAttribute('aria-current','false'));b.setAttribute('aria-current','true')});
 const ld={"@context":"https://schema.org","@type":"Vehicle","name":u.title,"brand":{"@type":"Brand","name":u.make},"model":u.model,"vehicleModelDate":String(u.year),"color":u.color||undefined,"sku":u.stock,"itemCondition":u.condition==='New'?"https://schema.org/NewCondition":"https://schema.org/UsedCondition","image":ps.map(p=>new URL(asset(p.src),location.href).href),"offers":{"@type":"Offer","availability":u.status==='sold'?"https://schema.org/SoldOut":"https://schema.org/InStock","priceCurrency":"USD","price":u.sale_price||u.price||undefined,"seller":{"@type":"AutoDealer","name":"Golf Car Services, Inc."}}};
 const s=document.createElement('script');s.type='application/ld+json';s.textContent=JSON.stringify(ld);document.head.appendChild(s);
 const more=$('#unit-more');if(more){const L=d.units.filter(x=>x.stock!==u.stock&&x.status!=='sold'&&x.line===u.line).slice(0,3);more.innerHTML=L.map(x=>tagHTML(d,x)).join('');if(!L.length)more.closest('section').hidden=true}}
/* ---------- tabs (yardage book) ---------- */
function wireTabs(){$$('[data-tabs]').forEach(t=>{const bs=$$('[role=tab]',t);bs.forEach((b,i)=>{b.onclick=()=>{bs.forEach(x=>{x.setAttribute('aria-selected','false');x.tabIndex=-1;$('#'+x.getAttribute('aria-controls')).hidden=true});b.setAttribute('aria-selected','true');b.tabIndex=0;$('#'+b.getAttribute('aria-controls')).hidden=false};b.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const n=bs[(i+(e.key==='ArrowRight'?1:-1)+bs.length)%bs.length];n.click();n.focus()}}})})}
/* ---------- caddie: gas or electric ---------- */
function wireCaddie(){const f=$('#caddie');if(!f)return;const out=$('.ans',f);
 const upd=()=>{const v=k=>(f.querySelector(`input[name=${k}]:checked`)||{}).value;const ch=v('charge'),mi=v('miles'),mech=v('mech'),wat=v('water');
  if(!ch||!mi||!mech){return}
  let pick,why;
  if(ch==='none'){pick='Gas';why='With no way to charge the car, gas is the best option.'}
  else if(ch==='part'){pick='Gas';why='If charging is available but not for a full 12 hours, gas is the best option.'}
  else if(mi==='far'){pick='Gas';why='Driving more than 15–20 miles a day, or two full rounds of golf, makes gas the best option.'}
  else if(mech==='no'){pick='Electric';why='Your usage works for electric, and gas cars need much more maintenance. Electric is less expensive in the long run.'}
  else{pick='Either';why='Your usage fits both, and you\'re comfortable with maintenance. Electric is usually less expensive in the long run.'}
  let extra='';if(pick!=='Gas'&&wat==='no')extra=' Skip the weekly battery watering: go lithium-ion.';
  $('.pick',out).textContent=pick==='Electric'&&wat==='no'?'Lithium':pick;$('p',out).textContent=why+extra;
  $('a',out).href=base+'inventory.html'+(pick==='Gas'?'?power=gas':pick==='Either'?'':wat==='no'?'?power=lithium':'?power=electric');$('a',out).hidden=false};
 f.addEventListener('change',upd)}
/* ---------- serial decoder ---------- */
function wireSerial(){const el=$('#serial');if(!el)return;const inp=$('input',el),c=$$('.cells b',el);
 const upd=()=>{const s=inp.value.toUpperCase().replace(/[^A-Z0-9]/g,'');const m=s.match(/^([A-Z]{2})(\d{2})(\d{2})/);
  if(!m){c[0].textContent='—';c[1].textContent='—';c[2].textContent='—';return}
  const yy=+m[2];c[0].textContent=m[1]+(m[1]==='PR'?' · Precedent Electric':'');c[1].textContent=(yy>50?1900:2000)+yy;c[2].textContent='Week '+(+m[3])};
 inp.addEventListener('input',upd);upd()}
/* ---------- parts search ---------- */
function wireParts(){const el=$('#parts');if(!el)return;const inp=$('input',el),lis=$$('.plist li',el),cnt=$('.pcount',el);
 lis.forEach(li=>li.dataset.t=li.textContent);
 inp.addEventListener('input',()=>{const q=inp.value.trim().toLowerCase();let n=0;lis.forEach(li=>{const t=li.dataset.t;const k=t.toLowerCase().indexOf(q);if(!q){li.hidden=false;li.textContent=t;n++;return}if(k<0){li.hidden=true;return}li.hidden=false;n++;li.innerHTML=esc(t.slice(0,k))+'<mark>'+esc(t.slice(k,k+q.length))+'</mark>'+esc(t.slice(k+q.length))});cnt.textContent=q?`${n} match${n===1?'':'es'}`:`${lis.length} parts`;
  const a=$('.pask',el);if(a)a.href=`mailto:${CFG.parts}?subject=${encodeURIComponent('Parts request'+(q?': '+inp.value.trim():''))}`})}
/* ---------- gallery lightbox ---------- */
function wireGallery(){$$('[data-gal]').forEach(g=>{const bs=$$('button',g);let i=0,lb=null;
 const close=()=>{lb.remove();lb=null;bs[i].focus();document.removeEventListener('keydown',key)};
 const show=k=>{i=(k+bs.length)%bs.length;$('img',lb).src=bs[i].dataset.full;$('img',lb).alt=$('img',bs[i]).alt};
 const key=e=>{if(e.key==='Escape')close();if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)};
 bs.forEach((b,k)=>b.onclick=()=>{lb=document.createElement('div');lb.className='tlb';lb.setAttribute('role','dialog');lb.setAttribute('aria-modal','true');lb.setAttribute('aria-label','Photo viewer');lb.innerHTML='<img alt=""><button class="x" aria-label="Close">×</button><button class="pv" aria-label="Previous">‹</button><button class="nx" aria-label="Next">›</button>';document.body.appendChild(lb);show(k);$('.x',lb).onclick=close;$('.pv',lb).onclick=()=>show(i-1);$('.nx',lb).onclick=()=>show(i+1);lb.onclick=e=>{if(e.target===lb)close()};document.addEventListener('keydown',key);$('.x',lb).focus()})})}
/* ---------- reviews carousel ---------- */
function wireReviews(){$$('.rv-car').forEach(c=>{const tr=$('.rv-track',c),items=$$('.rv',tr);let i=0;const per=()=>innerWidth<=640?1:innerWidth<=1000?2:3;
 const go=k=>{const p=per();const max=Math.max(0,items.length-p);i=k<0?max:k>max?0:k;tr.style.transform=`translateX(${-i*(items[0].getBoundingClientRect().width+22)}px)`};
 const ctl=c.nextElementSibling;if(ctl&&ctl.classList.contains('rv-ctl')){$('.p',ctl).onclick=()=>go(i-1);$('.n',ctl).onclick=()=>go(i+1)}addEventListener('resize',()=>go(i));
 let sx=null;tr.addEventListener('touchstart',e=>sx=e.touches[0].clientX,{passive:true});tr.addEventListener('touchend',e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40)go(i+(dx<0?1:-1));sx=null})})}
/* ---------- contact form -> email ---------- */
function wireContact(){const f=$('#cform');if(!f)return;f.onsubmit=e=>{e.preventDefault();const v=n=>f.elements[n].value.trim();const sub=`Website message from ${v('n')}`;const body=`${v('m')}\n\n${v('n')}${v('p')?'\n'+v('p'):''}`;location.href=`mailto:${f.elements.to.value}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`}}

/* ---------- effects ---------- */
function reveal(){const els=$$('[data-r]');if(RM||!('IntersectionObserver' in window)){els.forEach(e=>e.classList.add('in'));return}
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});els.forEach(e=>io.observe(e));
 setTimeout(()=>els.forEach(e=>{const r=e.getBoundingClientRect();if(r.top<innerHeight)e.classList.add('in')}),1200)}
function counters(){$$('[data-count]').forEach(el=>{const to=parseFloat(el.dataset.count),dec=(el.dataset.count.split('.')[1]||'').length;if(RM){el.textContent=to.toFixed(dec);return}el.textContent=(0).toFixed(dec);
 const io=new IntersectionObserver(es=>{if(!es[0].isIntersecting)return;io.disconnect();const t0=performance.now();const step=t=>{const k=Math.min(1,(t-t0)/1300);el.textContent=(to*(1-Math.pow(1-k,3))).toFixed(dec);if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)});io.observe(el)})}
function scrollFx(){const yard=$('.yard'),mb=$('.mbar'),rounds=$$('.round');const yt=yard&&$('b',yard);let tick=false;
 const f=()=>{tick=false;const h=document.documentElement;const sp=Math.min(1,h.scrollTop/Math.max(1,h.scrollHeight-innerHeight));
  if(yard){yard.style.setProperty('--sp',sp.toFixed(3));yt.textContent=Math.round(380*(1-sp))+' yds'}
  if(mb)mb.classList.toggle('show',h.scrollTop>420);
  rounds.forEach(r=>{const b=r.getBoundingClientRect();const p=RM?1:Math.max(0,Math.min(1,(innerHeight*.8-b.top)/(b.height+innerHeight*.3)));r.style.setProperty('--rp',p.toFixed(3));$$('.hole',r).forEach((h,i,a)=>h.classList.toggle('on',p>=(i+.3)/a.length))})};
 addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(f)}},{passive:true});addEventListener('resize',f);f()}
function nav(){const b=$('.burger'),m=$('#mnav');if(b&&m){const open=v=>{m.hidden=!v;b.setAttribute('aria-expanded',String(v));document.body.style.overflow=v?'hidden':'';if(v)$('.close',m).focus();else b.focus()};b.onclick=()=>open(true);$('.close',m).onclick=()=>open(false);m.addEventListener('keydown',e=>{if(e.key==='Escape')open(false)});$$('a',m).forEach(a=>a.addEventListener('click',()=>{m.hidden=true;document.body.style.overflow=''}))}
 $$('.dd>button').forEach(btn=>{btn.onclick=()=>{const dd=btn.parentElement;const o=!dd.classList.contains('open');$$('.dd').forEach(x=>{x.classList.remove('open');$('button',x).setAttribute('aria-expanded','false')});dd.classList.toggle('open',o);btn.setAttribute('aria-expanded',String(o))}});
 document.addEventListener('click',e=>{if(!e.target.closest('.dd'))$$('.dd.open').forEach(x=>{x.classList.remove('open');$('button',x).setAttribute('aria-expanded','false')})});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.dd.open').forEach(x=>{x.classList.remove('open');$('button',x).focus()})})}
function intro(){const el=$('#intro');if(!el)return;if(RM||sessionStorage.getItem('gcs-intro')){el.remove();return}sessionStorage.setItem('gcs-intro',1);el.hidden=false;
 const sp=$$('.fnr span',el);const done=()=>{el.classList.add('out');setTimeout(()=>el.remove(),500)};el.onclick=done;document.addEventListener('keydown',done,{once:true});
 setTimeout(()=>{sp[1].classList.remove('on');sp[0].classList.add('on')},450);setTimeout(()=>el.classList.add('go'),700);setTimeout(done,1700)}
function egg(){let buf='';document.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select'))return;buf=(buf+e.key.toUpperCase()).slice(-4);if(buf==='FORE'){buf='';fore()}});
 const lg=$('.foot .logo');let n=0,t;if(lg)lg.addEventListener('click',e=>{n++;clearTimeout(t);t=setTimeout(()=>n=0,900);if(n>=3){e.preventDefault();n=0;fore()}})}
function fore(){if(RM){return}const m=document.createElement('div');m.className='egg-msg';m.textContent='Fore!';const b=document.createElement('div');b.className='egg-ball';document.body.append(m,b);
 const W=innerWidth,H=innerHeight;b.animate([{transform:`translate(${-40}px,${H-60}px) scale(.6)`},{transform:`translate(${W*.5}px,${H*.08}px) scale(1.2)`,offset:.55},{transform:`translate(${W+40}px,${H*.45}px) scale(.5)`}],{duration:1600,easing:'cubic-bezier(.3,.6,.4,1)'}).onfinish=()=>b.remove();
 m.animate([{opacity:0,transform:'translateX(-50%) scale(.6)'},{opacity:1,transform:'translateX(-50%) scale(1)',offset:.2},{opacity:1,offset:.8},{opacity:0,transform:'translateX(-50%) scale(1.1)'}],{duration:1700}).onfinish=()=>m.remove()}
/* ---------- init ---------- */
document.documentElement.classList.add('js');
nav();reveal();counters();scrollFx();intro();egg();wireTabs();wireCaddie();wireSerial();wireParts();wireGallery();wireReviews();wireContact();paintStatus(null);$$('[data-year]').forEach(e=>e.textContent=nowParts().ymd.slice(0,4));
loadData().then(d=>{try{renderStrip(d)}catch(e){console.warn(e)}
 [renderBoards,renderTeesheets,renderBarn,renderFeaturedRow,renderInventory,renderUnit].forEach(fn=>{try{fn(d)}catch(e){console.warn(fn.name,e)}});
 $$('[data-instock]').forEach(e=>e.textContent=d.units.filter(u=>u.status!=='sold').length);
 $$('[data-r]').forEach(e=>{if(e.getBoundingClientRect().top<innerHeight)e.classList.add('in')});
 setInterval(()=>paintStatus(d),60000)});
})();
