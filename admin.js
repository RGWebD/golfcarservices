/* Golf Car Services — dealer admin */
(()=>{'use strict';
const CFG=window.GCS_CFG,G=window.GCS;const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];const esc=G.esc;
const H={apikey:CFG.key,Authorization:'Bearer '+CFG.key,'Content-Type':'application/json'};
let PASS=sessionStorage.getItem('gcs-pass')||'';let D={units:[],promos:[]};
async function rpc(fn,args){const r=await fetch(CFG.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:H,body:JSON.stringify(args)});const j=await r.json().catch(()=>null);if(!r.ok){if(r.status===401||r.status===403||(j&&j.code==='42501')){logout('Your session expired. Sign in again.');}throw new Error((j&&(j.message||j.hint))||('Error '+r.status))}return j}
async function get(path){const r=await fetch(CFG.url+'/rest/v1/'+path,{headers:H,cache:'no-store'});if(!r.ok)throw new Error('Could not load ('+r.status+')');return r.json()}
async function reload(){const[u,p]=await Promise.all([get('gcs_units?select=*&order=sort.asc,created_at.asc'),get('gcs_promos?select=*&order=sort.asc,created_at.asc')]);D={units:u,promos:p};renderUnits();renderPromos()}
function toast(msg,bad){const t=$('#toast');t.textContent=msg;t.className='toast show'+(bad?' bad':'');clearTimeout(t._t);t._t=setTimeout(()=>t.className='toast',3200)}
/* ---------- login ---------- */
async function login(p){try{const ok=await rpc('gcs_login',{p_pass:p});return ok===true}catch(e){return false}}
function logout(msg){PASS='';sessionStorage.removeItem('gcs-pass');$('#app').hidden=true;$('#gate').hidden=false;if(msg)$('#gate .err').textContent=msg;$('#gate input').value='';$('#gate input').focus()}
$('#gate form').onsubmit=async e=>{e.preventDefault();const p=$('#gate input').value;const b=$('#gate button');b.disabled=true;b.textContent='Checking…';const ok=await login(p);b.disabled=false;b.textContent='Sign in';
 if(!ok){$('#gate .err').textContent='That password didn\'t work.';return}PASS=p;sessionStorage.setItem('gcs-pass',p);enter()};
async function enter(){$('#gate').hidden=true;$('#app').hidden=false;try{await reload()}catch(e){toast(e.message,true)}}
$('#logout').onclick=()=>logout('Signed out.');
/* ---------- tabs ---------- */
$$('.atabs button').forEach(b=>b.onclick=()=>{$$('.atabs button').forEach(x=>x.setAttribute('aria-selected',String(x===b)));$$('.apanel').forEach(p=>p.hidden=p.id!==b.dataset.p)});
/* ---------- inventory list ---------- */
const STAT=G.STAT;
function thumbOf(u){const p=G.photo(u);return p?G.asset(p.thumb||p.src):''}
function renderUnits(){const q=($('#u-q').value||'').toLowerCase();const fs=$('#u-fs').value;const L=D.units.filter(u=>(!fs||u.status===fs)&&(!q||[u.title,u.stock,u.color,u.condition].join(' ').toLowerCase().includes(q)));
 const c={available:0,hold:0,sold:0,order:0};D.units.forEach(u=>c[u.status]=(c[u.status]||0)+1);
 $('#u-stats').innerHTML=`<span><b>${D.units.length}</b> total</span><span><b>${c.available}</b> available</span><span><b>${c.hold}</b> on hold</span><span><b>${c.order}</b> to order</span><span><b>${c.sold}</b> sold</span><span><b>${D.units.filter(u=>u.featured).length}</b> featured</span>`;
 $('#u-list').innerHTML=L.map(u=>{const pr=G.unitPromos(D,u);return`<div class="urow" data-id="${u.id}">
 <img src="${esc(thumbOf(u))}" alt="" loading="lazy" width="96" height="72">
 <div class="ui"><b>${esc(u.title)}</b><small>Stock #${esc(u.stock)} · ${esc(u.condition)}${u.power?' · '+esc(u.power):''}</small>${pr.length?`<div class="mini">${pr.map(p=>`<span>${esc(p.badge||p.title)}</span>`).join('')}</div>`:''}</div>
 <div class="up">${u.sale_price&&u.price?`<s>${G.esc('$'+Number(u.price).toLocaleString())}</s> <b class="red">$${Number(u.sale_price).toLocaleString()}</b>`:u.price||u.sale_price?`<b>$${Number(u.sale_price||u.price).toLocaleString()}</b>`:'<span class="muted">Call for price</span>'}</div>
 <label class="sel"><span class="sr">Status</span><select data-act="status">${Object.entries(STAT).map(([k,v])=>`<option value="${k}" ${u.status===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <button class="star" data-act="feat" aria-pressed="${!!u.featured}" title="Feature in the cart barn on the homepage">★<span class="sr">Featured</span></button>
 <button class="abtn" data-act="edit">Edit</button></div>`}).join('')||'<p class="muted" style="padding:20px">No cars match.</p>'}
$('#u-q').oninput=renderUnits;$('#u-fs').onchange=renderUnits;
async function saveUnit(u){const r=await rpc('gcs_save_unit',{p_pass:PASS,p_unit:u});const i=D.units.findIndex(x=>x.id===r.id);if(i>=0)D.units[i]=r;else D.units.push(r);return r}
$('#u-list').addEventListener('change',async e=>{const s=e.target.closest('[data-act=status]');if(!s)return;const u=D.units.find(x=>x.id===s.closest('.urow').dataset.id);try{await saveUnit({...u,status:s.value});toast(`${u.stock} marked ${STAT[s.value].toLowerCase()}.`);renderUnits()}catch(err){toast(err.message,true)}});
$('#u-list').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const u=D.units.find(x=>x.id===b.closest('.urow').dataset.id);
 if(b.dataset.act==='feat'){try{await saveUnit({...u,featured:!u.featured});toast(u.featured?`${u.stock} removed from featured.`:`${u.stock} is now featured on the homepage.`);renderUnits()}catch(err){toast(err.message,true)}}
 if(b.dataset.act==='edit')openUnit(u)});
$('#u-add').onclick=()=>openUnit(null);
/* ---------- unit editor ---------- */
const UF=$('#uform');let photos=[];let editing=null;
function openUnit(u){editing=u;UF.reset();$('#ud-h').textContent=u?'Edit '+u.stock:'Add a car';$('#u-del').hidden=!u;
 const v=u||{make:'Club Car',condition:'New',line:'onward',status:'available',seats:4,year:new Date().getFullYear(),sort:100};
 ['stock','year','make','model','title','color','condition','line','power','seats','warranty','price','sale_price','status','sort','description'].forEach(k=>{const f=UF.elements[k];if(f)f.value=v[k]??''});
 UF.elements.lifted.checked=!!v.lifted;UF.elements.featured.checked=!!v.featured;UF.elements.features.value=(v.features||[]).join('\n');
 photos=(v.photos||[]).map(p=>typeof p==='string'?{src:p,thumb:p}:{...p});renderPhotos();$('#udrawer').hidden=false;document.body.style.overflow='hidden';UF.elements.stock.focus()}
function closeUnit(){$('#udrawer').hidden=true;document.body.style.overflow=''}
$$('#udrawer [data-close]').forEach(b=>b.onclick=closeUnit);$('#udrawer').addEventListener('keydown',e=>{if(e.key==='Escape')closeUnit()});
function renderPhotos(){$('#ph-grid').innerHTML=photos.map((p,i)=>`<figure><img src="${esc(G.asset(p.thumb||p.src))}" alt="">${i===0?'<span class="cov">Cover</span>':''}<div><button type="button" data-m="-1" data-i="${i}" aria-label="Move left">‹</button><button type="button" data-m="1" data-i="${i}" aria-label="Move right">›</button><button type="button" data-x="${i}" aria-label="Remove photo">×</button></div></figure>`).join('')||'<p class="muted">No photos yet. The first photo is the cover.</p>'}
$('#ph-grid').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.x!=null){photos.splice(+b.dataset.x,1)}else{const i=+b.dataset.i,j=i+ +b.dataset.m;if(j<0||j>=photos.length)return;[photos[i],photos[j]]=[photos[j],photos[i]]}renderPhotos()};
function resize(file,max){return new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);let url=c.toDataURL('image/webp',.82);let type='image/webp';if(!url.startsWith('data:image/webp')){url=c.toDataURL('image/jpeg',.85);type='image/jpeg'}URL.revokeObjectURL(img.src);res({type,data:url.split(',')[1]})};img.onerror=()=>rej(new Error('Could not read that image'));img.src=URL.createObjectURL(file)})}
$('#ph-file').onchange=async e=>{const files=[...e.target.files];e.target.value='';const st=$('#ph-st');
 for(const [n,f] of files.entries()){st.textContent=`Uploading ${n+1} of ${files.length}…`;try{const big=await resize(f,1600),sm=await resize(f,640);const nm=(UF.elements.stock.value||'car')+'-'+f.name.replace(/\.[^.]+$/,'');
  const r=await fetch(CFG.url+'/functions/v1/gcs-upload',{method:'POST',headers:H,body:JSON.stringify({pass:PASS,files:[{name:nm,...big},{name:nm+'-sm',...sm}]})});const j=await r.json();if(!r.ok||!j.ok)throw new Error(j.error||'Upload failed');photos.push({src:j.urls[0],thumb:j.urls[1]});renderPhotos()}catch(err){toast(err.message,true)}}
 st.textContent=files.length?'Photos added. Save to publish them.':''};
function autoTitle(){const f=UF.elements;if(f.title.dataset.touched)return;f.title.value=[f.year.value,f.color.value,f.model.value&&!/^club car/i.test(f.model.value)&&f.make.value==='Club Car'?f.model.value:[f.make.value,f.model.value].filter(Boolean).join(' ')].filter(Boolean).join(' ')}
['year','color','model','make'].forEach(k=>UF.elements[k].addEventListener('input',()=>{if(!editing)autoTitle()}));UF.elements.title.addEventListener('input',e=>e.target.dataset.touched=1);
UF.onsubmit=async e=>{e.preventDefault();const f=UF.elements;const u={id:editing?editing.id:null};
 ['stock','year','make','model','title','color','condition','line','power','seats','warranty','price','sale_price','status','sort','description'].forEach(k=>u[k]=f[k].value.trim());
 u.stock=u.stock.toUpperCase();if(!u.stock||!u.title){toast('Stock # and title are required.',true);return}
 if(D.units.some(x=>x.stock===u.stock&&(!editing||x.id!==editing.id))){toast('That stock number is already in use.',true);return}
 ['price','sale_price'].forEach(k=>u[k]=u[k].replace(/[$,\s]/g,''));if(u.sale_price&&u.price&&+u.sale_price>=+u.price){toast('Sale price should be lower than the regular price.',true);return}
 u.lifted=f.lifted.checked;u.featured=f.featured.checked;u.features=f.features.value.split('\n').map(s=>s.trim()).filter(Boolean);u.photos=photos;
 const b=$('#u-save');b.disabled=true;try{const r=await saveUnit(u);toast(editing?`Saved ${r.stock}. It's live on the site.`:`Added ${r.stock} to the inventory.`);
  if(editing){const removed=(editing.photos||[]).filter(p=>!photos.some(q=>q.src===p.src)).flatMap(p=>[p.src,p.thumb]).filter(s=>s&&s.includes('/gcs-inventory/units/')).map(s=>s.split('/gcs-inventory/')[1]);if(removed.length)fetch(CFG.url+'/functions/v1/gcs-upload',{method:'POST',headers:H,body:JSON.stringify({pass:PASS,action:'delete',paths:removed})})}
  closeUnit();renderUnits()}catch(err){toast(err.message,true)}finally{b.disabled=false}};
$('#u-del').onclick=async()=>{if(!editing)return;if(!confirm(`Remove ${editing.stock} (${editing.title}) from the site? Tip: mark it Sold instead to keep it visible as sold for two weeks.`))return;
 try{await rpc('gcs_delete_unit',{p_pass:PASS,p_id:editing.id});const paths=(editing.photos||[]).flatMap(p=>[p.src,p.thumb]).filter(s=>s&&s.includes('/gcs-inventory/units/')).map(s=>s.split('/gcs-inventory/')[1]);if(paths.length)fetch(CFG.url+'/functions/v1/gcs-upload',{method:'POST',headers:H,body:JSON.stringify({pass:PASS,action:'delete',paths})});
  D.units=D.units.filter(x=>x.id!==editing.id);toast(`Removed ${editing.stock}.`);closeUnit();renderUnits()}catch(err){toast(err.message,true)}};

/* ---------- promotions ---------- */
const KIND={sale:'Sale',financing:'Financing',hours:'Special hours',notice:'Announcement'};
function pstate(p){const t=G.nowParts().ymd;if(!p.active)return['off','Off'];if(p.starts_on&&p.starts_on>t)return['sched','Starts '+G.fmtD(p.starts_on)];
 if(p.ends_on&&p.ends_on<t)return['ended','Ended'];if(p.kind==='hours'&&!(p.hours||[]).some(h=>h.date>=t))return['ended','Dates passed'];return['live','Live now']}
function scopeTxt(p){const a=p.applies||{};const parts=[];if(a.all)return'Every car';if(a.years&&a.years.length)parts.push(a.years.join(', '));if(a.conditions&&a.conditions.length)parts.push(a.conditions.join('/'));if(a.lines&&a.lines.length)parts.push(a.lines.map(l=>LINES[l]||l).join('/'));if(a.power&&a.power.length)parts.push(a.power.join('/'));if(a.stocks&&a.stocks.length)parts.push('#'+a.stocks.join(', #'));return parts.length?parts.join(' · '):'No cars (sitewide message only)'}
const LINES={onward:'Onward',limited:'Limited edition',tempo:'Tempo',villager:'Villager',other:'Other'};
function renderPromos(){$('#p-list').innerHTML=D.promos.map(p=>{const[s,l]=pstate(p);const n=p.kind==='hours'?0:D.units.filter(u=>u.status!=='sold'&&G.applies(p,u)).length;
 const t=G.nowParts().ymd;return`<article class="pcard ${s}" data-id="${p.id}"><div class="pc-h"><span class="pk">${esc(KIND[p.kind]||p.kind)}</span><span class="ps ${s}">${esc(l)}</span></div>
 <h3>${esc(p.title)}</h3><p class="muted">${p.kind==='hours'?(p.hours||[]).map(h=>`${G.fmtD(h.date)} ${G.fmtT(h.open)}–${G.fmtT(h.close)}`).join(' · ')||'No dates':`Applies to: ${esc(scopeTxt(p))}${n?` (${n} car${n>1?'s':''})`:''}`}</p>
 <p class="dates">${p.starts_on?'From '+G.fmtD(p.starts_on):'Starts now'} · ${p.ends_on?'through '+G.fmtD(p.ends_on):'no end date'}</p>
 <div class="pc-f"><label class="sw"><input type="checkbox" data-act="active" ${p.active?'checked':''}><span></span> On</label><span class="where">${[p.on_board?'Leaderboard':'',p.on_strip?'Top notice':'',p.badge&&p.kind!=='hours'?'Car tags':''].filter(Boolean).join(' · ')}</span><button class="abtn" data-act="edit">Edit</button></div></article>`}).join('')||'<p class="muted">No promotions yet.</p>';
 const live=D.promos.filter(p=>G.promoLive(p,G.nowParts().ymd)&&p.on_board);
 $('#p-board .board-body').innerHTML=live.length?live.map((p,i)=>`<div class="brow"><span class="slot pos">${i+1}</span><span class="slot nm">${esc(p.board_line||p.title)}</span><span class="slot thru">${p.ends_on?'Thru '+esc(G.fmtD(p.ends_on).replace(/^\w+, /,'')):'Ongoing'}</span><span class="slot val">${esc(p.board_value||'')}</span></div>`).join(''):'<div class="board-empty">Nothing live on the leaderboard. The homepage shows a "call for today\'s best deal" line instead.</div>'}
async function savePromo(p){const r=await rpc('gcs_save_promo',{p_pass:PASS,p_promo:p});const i=D.promos.findIndex(x=>x.id===r.id);if(i>=0)D.promos[i]=r;else D.promos.push(r);return r}
$('#p-list').addEventListener('change',async e=>{const c=e.target.closest('[data-act=active]');if(!c)return;const p=D.promos.find(x=>x.id===c.closest('.pcard').dataset.id);try{await savePromo({...p,active:c.checked});toast(c.checked?`"${p.title}" is on.`:`"${p.title}" is off.`);renderPromos();renderUnits()}catch(err){toast(err.message,true);c.checked=!c.checked}});
$('#p-list').addEventListener('click',e=>{const b=e.target.closest('[data-act=edit]');if(b)openPromo(D.promos.find(x=>x.id===b.closest('.pcard').dataset.id))});
$('#p-add').onclick=()=>openPromo(null);
const PF=$('#pform');let pedit=null;
function chk(name,vals,sel){return vals.map(([v,l])=>`<label class="ck"><input type="checkbox" name="${name}" value="${esc(v)}" ${sel.map(String).includes(String(v))?'checked':''}><span>${esc(l)}</span></label>`).join('')}
function openPromo(p){pedit=p;PF.reset();$('#pd-h').textContent=p?'Edit promotion':'New promotion';$('#p-del').hidden=!p;
 const v=p||{kind:'sale',active:true,on_board:true,on_strip:false,applies:{},hours:[],sort:50};
 ['kind','title','board_line','board_value','badge','body','fine_print','cta_label','cta_href','starts_on','ends_on','sort'].forEach(k=>{if(PF.elements[k])PF.elements[k].value=v[k]??''});
 ['active','on_board','on_strip'].forEach(k=>PF.elements[k].checked=!!v[k]);
 const a=v.applies||{};const years=[...new Set(D.units.map(u=>u.year).filter(Boolean))].sort();
 $('#ap-years').innerHTML=chk('years',years.map(y=>[y,y]),a.years||[]);
 $('#ap-cond').innerHTML=chk('conditions',[...new Set(D.units.map(u=>u.condition))].map(c=>[c,c]),a.conditions||[]);
 $('#ap-lines').innerHTML=chk('lines',Object.entries(LINES),a.lines||[]);
 $('#ap-power').innerHTML=chk('power',[['Gas','Gas'],['Lithium','Lithium'],['Electric','Electric (lead-acid)']],a.power||[]);
 $('#ap-stocks').innerHTML=D.units.filter(u=>u.status!=='sold').map(u=>`<option value="${esc(u.stock)}" ${(a.stocks||[]).includes(u.stock)?'selected':''}>#${esc(u.stock)} · ${esc(u.title)}</option>`).join('');
 PF.elements.everycar.checked=!!a.all;
 $('#hrs-rows').innerHTML='';(v.hours||[]).forEach(addHrs);kindUI();preview();$('#pdrawer').hidden=false;document.body.style.overflow='hidden';PF.elements.title.focus()}
function addHrs(h={}){const r=document.createElement('div');r.className='hrow';r.innerHTML=`<input type="date" name="h_date" value="${esc(h.date||'')}" aria-label="Date" required><input type="time" name="h_open" value="${esc(h.open||'10:00')}" aria-label="Opens"><input type="time" name="h_close" value="${esc(h.close||'15:00')}" aria-label="Closes"><input name="h_note" value="${esc(h.note||'')}" placeholder="Note (e.g. Sales only)" aria-label="Note"><button type="button" aria-label="Remove day">×</button>`;$('button',r).onclick=()=>{r.remove();preview()};$('#hrs-rows').appendChild(r)}
$('#hrs-add').onclick=()=>{addHrs();preview()};
function kindUI(){const k=PF.elements.kind.value;$('#f-hours').hidden=k!=='hours';$('#f-applies').hidden=k==='hours';$('#f-badge').hidden=k==='hours'}
function readPromo(){const f=PF.elements;const p={id:pedit?pedit.id:null};['kind','title','board_line','board_value','badge','body','fine_print','cta_label','cta_href','starts_on','ends_on','sort'].forEach(k=>p[k]=f[k].value.trim()||null);
 ['active','on_board','on_strip'].forEach(k=>p[k]=f[k].checked);const vals=n=>$$(`#pform input[name=${n}]:checked`).map(i=>i.value);
 p.applies=p.kind==='hours'?{}:{years:vals('years').map(Number),conditions:vals('conditions'),lines:vals('lines'),power:vals('power'),stocks:[...$('#ap-stocks').selectedOptions].map(o=>o.value)};if(f.everycar.checked&&p.kind!=='hours')p.applies={all:true};
 Object.keys(p.applies).forEach(k=>{if(Array.isArray(p.applies[k])&&!p.applies[k].length)delete p.applies[k]});
 p.hours=p.kind==='hours'?$$('#hrs-rows .hrow').map(r=>({date:$('[name=h_date]',r).value,open:$('[name=h_open]',r).value,close:$('[name=h_close]',r).value,note:$('[name=h_note]',r).value.trim()})).filter(h=>h.date).sort((a,b)=>a.date.localeCompare(b.date)):[];
 if(p.kind==='hours'&&!p.ends_on&&p.hours.length)p.ends_on=p.hours[p.hours.length-1].date;
 if(!p.board_line&&p.title)p.board_line=p.title.toUpperCase();if(p.sort==null)p.sort=50;return p}
function preview(){const p=readPromo();const[s,l]=pstate(p);const n=p.kind==='hours'?0:D.units.filter(u=>u.status!=='sold'&&G.applies(p,u)).length;
 $('#pv').innerHTML=`<div class="pv-st ${s}">${esc(l)}</div><div class="board mini"><div class="brow"><span class="slot pos">1</span><span class="slot nm">${esc(p.board_line||'YOUR HEADLINE')}</span><span class="slot val">${esc(p.board_value||'')}</span></div></div>
 ${p.kind!=='hours'&&p.badge?`<p>Hang tag on ${n} car${n===1?'':'s'}: <span class="htag">${esc(p.badge)}</span></p>`:p.kind!=='hours'?`<p class="muted">Add a tag label to badge ${n} matching car${n===1?'':'s'}.</p>`:''}
 ${p.kind==='hours'?`<p>Adds ${p.hours.length} dated row${p.hours.length===1?'':'s'} to the hours table and updates the open/closed light on those days.</p>`:''}`}
PF.addEventListener('input',()=>{kindUI();preview()});PF.addEventListener('change',()=>{kindUI();preview()});
function closePromo(){$('#pdrawer').hidden=true;document.body.style.overflow=''}
$$('#pdrawer [data-close]').forEach(b=>b.onclick=closePromo);$('#pdrawer').addEventListener('keydown',e=>{if(e.key==='Escape')closePromo()});
PF.onsubmit=async e=>{e.preventDefault();const p=readPromo();if(!p.title){toast('Give the promotion a title.',true);return}
 if(p.starts_on&&p.ends_on&&p.ends_on<p.starts_on){toast('The end date is before the start date.',true);return}
 if(p.kind==='hours'&&!p.hours.length){toast('Add at least one date for special hours.',true);return}
 const b=$('#p-save');b.disabled=true;try{const r=await savePromo(p);toast(`Saved "${r.title}".`);closePromo();renderPromos();renderUnits()}catch(err){toast(err.message,true)}finally{b.disabled=false}};
$('#p-del').onclick=async()=>{if(!pedit||!confirm(`Delete "${pedit.title}"? To pause it instead, just switch it off.`))return;try{await rpc('gcs_delete_promo',{p_pass:PASS,p_id:pedit.id});D.promos=D.promos.filter(x=>x.id!==pedit.id);toast('Promotion deleted.');closePromo();renderPromos();renderUnits()}catch(err){toast(err.message,true)}};
/* ---------- start ---------- */
if(PASS){login(PASS).then(ok=>ok?enter():logout())}else{$('#gate input').focus()}
})();
