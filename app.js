/* AGRO SL — dados: IndexedDB (aparelho) + sincronização opcional com Supabase */
const $=s=>document.querySelector(s),app=$('#app');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const R$=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fd=s=>s?s.split('-').reverse().join('/'):'';
const toast=(m,e)=>{const t=$('#toast');t.textContent=m;t.className='on'+(e?' err':'');clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='',2500)};
/* ---------- armazenamento ---------- */
let idb,cache=[];
const idbOpen=()=>new Promise((ok,no)=>{const q=indexedDB.open('agrosl',1);q.onupgradeneeded=()=>q.result.createObjectStore('r',{keyPath:'id'});q.onsuccess=()=>{idb=q.result;ok()};q.onerror=no});
const idbAll=()=>new Promise(ok=>{const q=idb.transaction('r').objectStore('r').getAll();q.onsuccess=()=>ok(q.result)});
const idbPut=o=>idb.transaction('r','readwrite').objectStore('r').put(o);
const idbDel=id=>idb.transaction('r','readwrite').objectStore('r').delete(id);
const SB=()=>window.CFG&&CFG.url&&CFG.key;
const H=()=>({apikey:CFG.key,Authorization:'Bearer '+CFG.key,'Content-Type':'application/json'});
const pend=()=>JSON.parse(localStorage.getItem('agrosl_del')||'[]');
async function flush(){if(!SB()||!navigator.onLine)return;
 try{const d=cache.filter(r=>r.dirty);
  if(d.length){const x=await fetch(CFG.url+'/rest/v1/records',{method:'POST',headers:{...H(),Prefer:'resolution=merge-duplicates'},body:JSON.stringify(d.map(({id,c,d,u})=>({id,c,d,u})))});
   if(x.ok)d.forEach(r=>{delete r.dirty;idbPut(r)});else throw 0}
  for(const id of pend()){const x=await fetch(CFG.url+'/rest/v1/records?id=eq.'+id,{method:'DELETE',headers:H()});if(!x.ok)throw 0}
  localStorage.setItem('agrosl_del','[]');localStorage.setItem('agrosl_sync',new Date().toLocaleString('pt-BR'))}catch(e){}}
async function pull(){if(!SB()||!navigator.onLine)return;
 try{const x=await fetch(CFG.url+'/rest/v1/records?select=*',{headers:H()});if(!x.ok)return;const gone=pend();
  for(const r of await x.json()){if(gone.includes(r.id))continue;const l=cache.find(k=>k.id===r.id);
   if(!l){cache.push(r);idbPut(r)}else if(r.u>l.u&&!l.dirty){Object.assign(l,r);idbPut(l)}}}catch(e){}}
const all=c=>cache.filter(r=>r.c===c);const get=id=>cache.find(r=>r.id===id);
function save(c,d,id){let r=id&&get(id);if(r){r.d=d;r.u=Date.now()}else{r={id:uid(),c,d,u:Date.now()};cache.push(r)}r.dirty=1;idbPut(r);flush();return r}
function del(id){cache=cache.filter(r=>r.id!==id);idbDel(id);if(SB()){localStorage.setItem('agrosl_del',JSON.stringify([...pend(),id]));flush()}}
/* ---------- esquemas ---------- */
const CULT=['Tabaco','Milho','Melancia','Feijão','Soja','Arroz','Mandioca','Trigo','Outras culturas'];
const EMO={Tabaco:'🍃',Milho:'🌽',Melancia:'🍉','Feijão':'🫘',Soja:'🌱',Arroz:'🌾',Mandioca:'🥔',Trigo:'🌾'};
const allCult=()=>[...CULT,...all('culturas').map(r=>r.d.nome)];
const cats=()=>['TABACO','MILHO','MELANCIA','FEIJÃO','SOJA','ARROZ',...all('culturas').map(r=>r.d.nome.toUpperCase()),'PECUÁRIA','OUTRAS'];
const catOf=n=>{const u=n.toUpperCase();return cats().includes(u)?u:'OUTRAS'};
const F=(k,l,t='text',o)=>({k,l,t,o});
const UN=()=>['kg','L','sacos','unidades','toneladas'],CA=()=>['Bezerro(a)','Novilha','Vaca','Boi','Touro','Outros'];
const SC={
terras:{t:'Terra',f:[F('nome','Nome da terra'),F('ha','Hectares (calculado pelo mapa)','number'),F('cultura','Cultura associada','select',()=>['',...allCult()]),F('desc','Descrição','area'),F('obs','Observações','area')],s:d=>`${d.ha||0} ha${d.cultura?' · '+d.cultura:''}`,i:'🗺️'},
info:{t:'Informação',f:[F('nome','Nome da cultura'),F('terra','Terra relacionada','select',()=>['',...all('terras').map(r=>r.d.nome)]),F('ha','Hectares plantados','number'),F('plantio','Data de plantio','date'),F('colheita','Previsão de colheita','date'),F('pes','Quantidade de pés plantados (obrigatório no tabaco)','number'),F('desc','Descrição','area')],s:d=>`${d.ha||0} ha · plantio ${fd(d.plantio)||'—'} · colheita ${fd(d.colheita)||'—'}${d.pes?' · '+d.pes+' pés':''}`,i:'ℹ️',chk:d=>d.cultura==='Tabaco'&&!d.pes?'Informe a quantidade de pés plantados':''},
pragas:{t:'Praga/doença',f:[F('nome','Nome da praga ou doença'),F('data','Data da ocorrência','date'),F('desc','Sintomas e informações','area'),F('obs','Observações','area'),F('foto','Fotografia','foto')],s:d=>fd(d.data)+' '+(d.desc||''),i:'🐛'},
insumos:{t:'Insumo',f:[F('nome','Nome do insumo'),F('qtd','Quantidade','number'),F('un','Unidade','select',UN),F('data','Data','date'),F('valor','Valor gasto (R$)','number'),F('desc','Descrição','area')],s:d=>`${d.qtd||0} ${d.un||''} · ${R$(d.valor)} · ${fd(d.data)}`,i:'🧪'},
herb:{t:'Herbicida',f:[F('nome','Nome do produto'),F('data','Data de aplicação','date'),F('area','Área aplicada (ha)','number'),F('qtd','Quantidade utilizada'),F('desc','Descrição','area'),F('obs','Observações','area')],s:d=>`${fd(d.data)} · ${d.area||0} ha · ${d.qtd||''}`,i:'💧'},
estoque:{t:'Anotação de estoque',f:[F('titulo','Título'),F('desc','Descrição','area')],s:d=>d.desc,i:'📦'},
fornadas:{t:'Fornada',f:[F('titulo','Título'),F('desc','Descrição','area'),F('foto','Fotografia','foto'),F('data','Data do registro','date')],s:d=>fd(d.data)+' '+(d.desc||''),i:'🔥',big:1},
animais:{t:'Animal',f:[F('nome','Nome / identificação'),F('marca','Número ou marca'),F('cat','Categoria','select',CA),F('raca','Raça'),F('sexo','Sexo','select',()=>['Fêmea','Macho']),F('nasc','Data de nascimento','date'),F('foto','Fotografia','foto'),F('desc','Descrição','area'),F('obs','Observações','area')],s:d=>`${d.cat||''} · ${d.raca||''} · ${d.sexo||''}${d.marca?' · '+d.marca:''}`,i:'🐄'},
movr:{t:'Compra/venda',f:[F('tipo','Tipo','select',()=>['Compra','Venda']),F('titulo','Título'),F('cat','Categoria','select',CA),F('qtd','Quantidade de animais','number'),F('valor','Valor total (R$)','number'),F('data','Data','date'),F('desc','Descrição','area'),F('lanca','Lançar no caixa?','select',()=>['Sim','Não'])],s:d=>`${d.tipo} · ${d.qtd||0} animais · ${R$(d.valor)} · ${fd(d.data)}`,i:'🔄'},
past:{t:'Pastagem',f:[F('nome','Nome da pastagem'),F('ha','Hectares','number'),F('loc','Localização'),F('animais','Animais associados'),F('desc','Descrição','area')],s:d=>`${d.ha||0} ha · ${d.loc||''}`,i:'🌿'},
prot:{t:'Proteiro',f:[F('nome','Nome'),F('loc','Localização'),F('desc','Descrição','area'),F('obs','Observações','area')],s:d=>d.loc,i:'🧂'},
caixa:{t:'Movimentação',f:[F('titulo','Título'),F('valor','Valor (R$)','number'),F('data','Data','date'),F('cat','Categoria','select',cats),F('desc','Descrição','area'),F('foto','Fotografia (opcional)','foto')],s:d=>`${fd(d.data)} · ${d.cat}`,i:'💰'}
};
const title=d=>d.nome||d.titulo||'(sem título)';
/* ---------- fotos ---------- */
function shrink(file){return new Promise(ok=>{const im=new Image();im.onload=()=>{const m=900,k=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.72))};im.src=URL.createObjectURL(file)})}
/* ---------- modal / formulário ---------- */
function modal(h){const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="sheet">${h}</div>`;m.onclick=e=>{if(e.target===m)m.remove()};document.body.appendChild(m);return m}
function form(c,id,defs={},after){const S=SC[c],r=id&&get(id),d={...defs,...(r?r.d:{})};let foto=d.foto||'';
 const m=modal(`<h3>${r?'Editar':'Novo'} · ${S.t}</h3>`+S.f.map(f=>{const v=d[f.k]??'',i='f_'+f.k;
  if(f.t==='area')return`<label>${f.l}<textarea id="${i}" rows="3">${esc(v)}</textarea></label>`;
  if(f.t==='select'){const o=f.o();return`<label>${f.l}<select id="${i}">${o.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`}
  if(f.t==='foto')return`<label>${f.l}<input type="file" accept="image/*" id="${i}">${foto?`<img class="pv" id="pv" src="${foto}">`:'<img class="pv" id="pv" style="display:none">'}</label>`;
  return`<label>${f.l}<input id="${i}" type="${f.t}" ${f.t==='number'?'step="any" inputmode="decimal"':''} value="${esc(v)}"></label>`}).join('')+
  `<div class="two" style="margin-top:16px"><button class="btn l" id="cx">Cancelar</button><button class="btn" id="ok">Salvar</button></div>`);
 const ft=S.f.find(f=>f.t==='foto');if(ft)m.querySelector('#f_'+ft.k).onchange=async e=>{if(e.target.files[0]){foto=await shrink(e.target.files[0]);const p=m.querySelector('#pv');p.src=foto;p.style.display='block'}};
 m.querySelector('#cx').onclick=()=>m.remove();
 m.querySelector('#ok').onclick=()=>{const n={...d};S.f.forEach(f=>{n[f.k]=f.t==='foto'?foto:f.t==='number'?(m.querySelector('#f_'+f.k).value===''?'':+m.querySelector('#f_'+f.k).value):m.querySelector('#f_'+f.k).value});
  if(!String(n[S.f[0].k]).trim())return toast('Preencha o '+S.f[0].l.toLowerCase(),1);
  if(c==='caixa'&&!(n.valor>0))return toast('Informe um valor maior que zero',1);
  const er=S.chk&&S.chk(n);if(er)return toast(er,1);
  const rec=save(c,n,id);
  if(c==='movr'){const x=all('caixa').find(k=>k.d.ref===rec.id);if(n.lanca==='Sim'&&n.valor>0)save('caixa',{titulo:(n.tipo==='Venda'?'Venda: ':'Compra: ')+n.titulo,valor:n.valor,data:n.data,cat:'PECUÁRIA',tipo:n.tipo==='Venda'?'lucro':'despesa',desc:n.desc,ref:rec.id},x&&x.id);else if(x)del(x.id)}
  m.remove();toast('Salvo com sucesso');after?after(rec):draw()}}
const remove=id=>{if(confirm('Excluir este registro? Não pode ser desfeito.')){const r=get(id);if(r&&r.c==='movr'){const x=all('caixa').find(k=>k.d.ref===id);x&&del(x.id)}del(id);toast('Excluído');draw()}};

function menu(id){const r=get(id);if(!r)return;const S=SC[r.c],d=r.d,cx=r.c==='caixa',nm=cx?(d.tipo==='lucro'?'lucro':'despesa'):S.t.toLowerCase();
 const m=modal(`<div class="row"><h3 class="g">${esc(title(d))}</h3><button class="mini" id="mx">✕</button></div><div class="dot"></div>
 <div class="lbl">DETALHES</div><div class="box" style="margin:0">${d.foto?`<img class="big" src="${d.foto}">`:''}${cx?`<b class="${d.tipo==='lucro'?'pos':'neg'}" style="font-size:20px">${d.tipo==='lucro'?'+':'−'}${R$(d.valor)}</b><br>`:''}<small>${esc(S.s(d)||'')}</small></div>
 <div class="lbl">OPERAÇÕES</div><button class="opt" id="me"><span>✏️</span>Editar ${nm}</button><button class="opt red" id="md"><span>🗑️</span>Excluir ${nm}</button>`);
 m.querySelector('#mx').onclick=()=>m.remove();m.querySelector('#me').onclick=()=>{m.remove();form(r.c,id)};m.querySelector('#md').onclick=()=>{m.remove();remove(id)}}
/* ---------- listas ---------- */
function items(c,fn,defs){const L=all(c).filter(r=>fn(r.d)).sort((a,b)=>(b.d.data||'').localeCompare(a.d.data||'')||b.u-a.u),S=SC[c];
 if(!L.length)return`<div class="empty"><div>${S.i}</div>Nada cadastrado ainda.<br>Toque em “+ Adicionar”.</div>`;
 return L.map(r=>`<div class="box tap" data-a="menu" data-id="${r.id}">${S.big&&r.d.foto?`<img class="big" src="${r.d.foto}">`:''}<div class="row">${!S.big?(r.d.foto?`<img class="thumb" src="${r.d.foto}">`:`<div class="thumb">${S.i}</div>`):''}<div class="g"><b>${esc(title(r.d))}</b><small>${esc(S.s(r.d)||'')}</small></div>
 <span class="dots">⋯</span></div></div>`).join('')}
const addBtn=(c,defs)=>`<button class="btn" style="margin-bottom:12px" data-a="new" data-c="${c}" data-defs='${esc(JSON.stringify(defs||{}))}'>+ Adicionar ${SC[c].t.toLowerCase()}</button>`;
const sect=(c,fn,defs)=>addBtn(c,defs)+items(c,fn,defs);
function caixaBlock(fn,defs,filters){const L=all('caixa').filter(r=>fn(r.d));const lu=L.filter(r=>r.d.tipo==='lucro').reduce((s,r)=>s+(+r.d.valor||0),0),de=L.filter(r=>r.d.tipo!=='lucro').reduce((s,r)=>s+(+r.d.valor||0),0);
 return`<div class="sum"><div>Lucros<b class="pos">${R$(lu)}</b></div><div>Despesas<b class="neg">${R$(de)}</b></div><div>Resultado<b class="${lu-de<0?'neg':'pos'}">${R$(lu-de)}</b></div></div>
 <div class="two"><button class="btn" data-a="cx" data-t="lucro" data-defs='${esc(JSON.stringify(defs))}'>+ NOVO LUCRO</button><button class="btn r" data-a="cx" data-t="despesa" data-defs='${esc(JSON.stringify(defs))}'>+ NOVA DESPESA</button></div>`+
 (L.length?L.sort((a,b)=>(b.d.data||'').localeCompare(a.d.data||'')).map(r=>{const p=r.d.tipo==='lucro';return`<div class="box tap" data-a="menu" data-id="${r.id}"><div class="row"><div class="thumb" style="background:${p?'#d9f5e5':'#fde2e2'}">${p?'⬆️':'⬇️'}</div><div class="g"><b>${esc(r.d.titulo)}</b><small>${fd(r.d.data)} · ${esc(r.d.cat)} · ${p?'Lucro':'Despesa'}</small></div><b class="${p?'pos':'neg'}">${p?'+':'−'}${R$(r.d.valor)}</b></div></div>`}).join(''):`<div class="empty"><div>💰</div>Nenhuma movimentação.</div>`)}
const chips=(a,list,cur,x='')=>`<div class="chips">${list.map(t=>`<button class="chip ${t===cur?'on':''}" data-a="${a}" data-t="${esc(t)}" ${x}>${esc(t)}</button>`).join('')}</div>`;
const head=(t,b=1)=>`<div class="top">${b?'<button class="bk" data-a="back">‹</button>':''}<h2>${t}</h2></div>`;
/* ---------- ilustrações ---------- */
const sky='<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9bd8f5"/><stop offset="1" stop-color="#e8f7d6"/></linearGradient></defs><rect width="120" height="90" fill="url(#s)"/><circle cx="98" cy="16" r="8" fill="#ffd54a"/>';
const mill=(x,y)=>`<path d="M${x} ${y+22}l5-22h2l5 22z" fill="#e9dcc0"/><g stroke="#c0392b" stroke-width="3"><path d="M${x+6} ${y}l-12-9M${x+6} ${y}l12 9M${x+6} ${y}l-9 12M${x+6} ${y}l9-12"/></g>`;
const ILL=[
`<svg viewBox="0 0 120 90">${sky}<ellipse cx="60" cy="95" rx="90" ry="34" fill="#6cc56a"/>${mill(14,28)}<rect x="62" y="44" width="34" height="26" fill="#d9453c"/><path d="M58 46l21-18 21 18z" fill="#a82b2b"/><rect x="73" y="54" width="9" height="16" fill="#fff3"/><rect x="40" y="56" width="18" height="14" fill="#f6e3b4"/><path d="M37 57l12-10 12 10z" fill="#c9733a"/></svg>`,
`<svg viewBox="0 0 120 90">${sky}<ellipse cx="60" cy="40" rx="80" ry="12" fill="#7fcf6a"/><rect y="48" width="120" height="42" fill="#f2c14e"/><path d="M0 58h120M0 68h120M0 78h120" stroke="#d9972b" stroke-width="2"/>${mill(52,14)}</svg>`,
`<svg viewBox="0 0 120 90">${sky}<ellipse cx="60" cy="100" rx="95" ry="40" fill="#5fbf5b"/>${[[30,62],[72,70]].map(([x,y])=>`<g><ellipse cx="${x}" cy="${y}" rx="17" ry="10" fill="#fff"/><ellipse cx="${x-4}" cy="${y-2}" rx="5" ry="4" fill="#333"/><rect x="${x-12}" y="${y+6}" width="3" height="10" fill="#fff"/><rect x="${x+8}" y="${y+6}" width="3" height="10" fill="#fff"/><circle cx="${x+18}" cy="${y-4}" r="6" fill="#fff"/><circle cx="${x+21}" cy="${y-4}" r="1.5" fill="#333"/></g>`).join('')}</svg>`,
`<svg viewBox="0 0 120 90">${sky}<ellipse cx="60" cy="98" rx="90" ry="30" fill="#8fd16a"/><rect x="14" y="58" width="30" height="14" rx="2" fill="#5bbd6e" transform="rotate(-12 29 65)"/><circle cx="92" cy="72" r="9" fill="#ffc83d" stroke="#e0a000" stroke-width="2"/><circle cx="80" cy="78" r="7" fill="#ffc83d" stroke="#e0a000" stroke-width="2"/><path d="M42 82c-12-6-4-24 6-28l-4-8h20l-4 8c10 4 18 22 6 28z" fill="#c68b4e"/><text x="60" y="76" text-anchor="middle" font-size="20" font-weight="700" fill="#fff">$</text></svg>`];
/* ---------- roteador ---------- */
let stack=[{v:'home',p:{}}],map=null;
const cur=()=>stack[stack.length-1];
function draw(){if(map){map.remove();map=null}const{v,p}=cur();V[v](p);window.scrollTo(0,0);
 const k={home:0,fazenda:1,culturas:2,cultura:2,caixa:3}[v];document.querySelectorAll('#nav button').forEach((b,i)=>b.classList.toggle('on',i===k))}
const V={};
const user=()=>({name:localStorage.getItem('agrosl_name')||'Produtor'});
V.home=()=>{const h=new Date().getHours(),sd=h<12?'Bom dia':h<18?'Boa tarde':'Boa noite',u=user().name;
 app.innerHTML=`<div class="hd"><button class="ic" data-a="notif">🔔<i id="nb"></i></button><div class="gr"><small>${sd}</small><b>${esc(u)}</b></div><button class="av" data-a="perfil">${esc(u[0].toUpperCase())}</button></div>
 <div style="font-size:22px;font-weight:800">AGRO SL</div>
 <h3 class="st">Clima de hoje</h3><div class="wx" id="wx"><small>Carregando clima…</small></div>
 <h3 class="st">Gerencie sua fazenda</h3><div class="grid">${[['fazenda','Minha Fazenda'],['culturas','Culturas'],['pecuaria','Pecuária'],['caixa','Caixa']].map(([v,n],i)=>`<button class="cd" data-a="go" data-v="${v}">${ILL[i]}${n}</button>`).join('')}</div>`;
 $('#nb').style.display=alerts().length?'block':'none';weather()};
const alerts=()=>{const t=Date.now();return all('info').filter(r=>r.d.colheita&&(new Date(r.d.colheita)-t)/864e5<=30&&(new Date(r.d.colheita)-t)/864e5>=-1).map(r=>`Colheita de ${esc(r.d.cultura)} em ${fd(r.d.colheita)}`)};
const WC=c=>c===0?['☀️','Céu limpo']:c<=3?['⛅','Parcialmente nublado']:c<=48?['🌫️','Neblina']:c<=67||c>=80&&c<=82?['🌧️','Chuva']:c>=95?['⛈️','Tempestade']:['☁️','Nublado'];
async function weather(){const box=$('#wx'),dt=new Date().toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'});
 const show=w=>{if(!$('#wx'))return;const[e,t]=WC(w.c);box.innerHTML=`<div><small>Hoje · ${dt}</small><b>${Math.round(w.t)}°C</b><div>${t}</div><small>📍 ${esc(w.l)}</small><br><small>${w.c<=3?'Bom dia para o trabalho no campo':w.c>=51?'Atenção: previsão de chuva':'Acompanhe o tempo'}</small></div><div class="em">${e}</div>`};
 try{const o=JSON.parse(localStorage.getItem('agrosl_wx')||'null');if(o)show(o)}catch(e){}
 if(!navigator.geolocation)return;navigator.geolocation.getCurrentPosition(async p=>{try{const{latitude:a,longitude:b}=p.coords;
  const w=await(await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${a}&longitude=${b}&current=temperature_2m,weather_code&timezone=auto`)).json();
  let l='Sua localização';try{const g=await(await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${a}&longitude=${b}&localityLanguage=pt`)).json();l=[g.city||g.locality,g.principalSubdivisionCode?.split('-')[1]].filter(Boolean).join(' - ')||l}catch(e){}
  const o={t:w.current.temperature_2m,c:w.current.weather_code,l};localStorage.setItem('agrosl_wx',JSON.stringify(o));show(o)}catch(e){}},()=>{if(!localStorage.getItem('agrosl_wx'))box.innerHTML='<small>Permita a localização para ver o clima.</small>'},{timeout:8000})}
/* Minha Fazenda + mapa */
let draw_pts=null,draw_lay=null;
const area=p=>{const R=6378137;let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=(b[1]-a[1])*Math.PI/180*(2+Math.sin(a[0]*Math.PI/180)+Math.sin(b[0]*Math.PI/180))}return Math.abs(s*R*R/2)/1e4};
V.fazenda=()=>{const T=all('terras'),tot=T.reduce((s,r)=>s+(+r.d.ha||0),0);
 app.innerHTML=head('Minha Fazenda',0)+`<div id="map"></div><div class="two"><button class="btn y" id="dr">✏️ Desenhar terra</button><button class="btn l" id="gp">📍 Minha posição</button></div><div id="dc" style="display:none" class="two"><button class="btn l" id="du">↩ Desfazer ponto</button><button class="btn" id="df">✔ Concluir</button></div>
 <div class="box"><b>${T.length} terra(s)</b> · ${tot.toFixed(2)} ha no total</div>`+items('terras',()=>1);
 map=L.map('map').setView([-15,-52],4);
 const sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Esri'}).addTo(map);
 L.control.layers({'Satélite':sat,'Mapa':L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'})}).addTo(map);
 const g=L.featureGroup().addTo(map);T.forEach(r=>{if(r.d.poly&&r.d.poly.length>2)L.polygon(r.d.poly,{color:'#ffd54a',weight:2,fillOpacity:.25}).bindTooltip(`${esc(r.d.nome)} · ${r.d.ha} ha`).on('click',()=>menu(r.id)).addTo(g)});
 if(g.getLayers().length)map.fitBounds(g.getBounds(),{padding:[20,20]});
 $('#gp').onclick=()=>navigator.geolocation&&navigator.geolocation.getCurrentPosition(p=>map.setView([p.coords.latitude,p.coords.longitude],16),()=>toast('Localização negada',1));
 let pts=[],lay=L.layerGroup().addTo(map);const dc=$('#dc');
 const rd=()=>{lay.clearLayers();pts.forEach(p=>L.circleMarker(p,{radius:5,color:'#fff',fillColor:'#ff8a00',fillOpacity:1}).addTo(lay));if(pts.length>1)L.polygon(pts,{color:'#ff8a00'}).addTo(lay)};
 $('#dr').onclick=()=>{pts=[];dc.style.display='grid';toast('Toque no mapa para marcar os limites');map.on('click',e=>{pts.push([e.latlng.lat,e.latlng.lng]);rd()})};
 $('#du').onclick=()=>{pts.pop();rd()};
 $('#df').onclick=()=>{if(pts.length<3)return toast('Marque ao menos 3 pontos',1);const ha=+area(pts).toFixed(2),poly=pts.slice();map.off('click');dc.style.display='none';lay.clearLayers();form('terras',null,{ha,poly})}};
/* Culturas */
V.culturas=()=>{app.innerHTML=head('Culturas',0)+`<div class="grid">${allCult().map(n=>`<button class="cd" data-a="go" data-v="cultura" data-n="${esc(n)}" style="padding:22px 8px"><div style="font-size:44px">${EMO[n]||'🌿'}</div>${esc(n)}</button>`).join('')}</div><button class="btn" style="margin-top:14px" data-a="newcult">+ Nova cultura personalizada</button>`};
const PR=[['Lagarta-do-cartucho','Folhas raspadas e furadas; fezes no cartucho. Comum no milho.'],['Pulgão','Colônias nos brotos, folhas enroladas, fumagina.'],['Percevejo','Grãos chochos e manchados; ataque na fase de enchimento.'],['Ferrugem','Pústulas alaranjadas nas folhas e queda precoce.'],['Mofo-branco','Micélio branco em hastes e vagens, apodrecimento.'],['Mosca-branca','Insetos brancos sob as folhas; transmite viroses.']];
V.cultura=({n,tab='Caixa'})=>{const T=['Caixa','Informações','Pragas','Insumos','Herbicidas','Estoque',...(n==='Tabaco'?['Fornadas']:[])],K={Informações:'info',Pragas:'pragas',Insumos:'insumos',Herbicidas:'herb',Estoque:'estoque',Fornadas:'fornadas'},d={cultura:n},fn=x=>x.cultura===n;let b;
 if(tab==='Caixa'){const ct=catOf(n),m=x=>ct!=='OUTRAS'?x.cat===ct:(x.cat==='OUTRAS'&&x.origem===n);b=caixaBlock(m,{cat:ct,origem:n})}
 else if(tab==='Informações')b=sect('info',fn,{cultura:n,nome:n});
 else if(tab==='Pragas')b=`<div class="box"><b>Catálogo de pragas e doenças</b>${PR.map(p=>`<p style="margin:8px 0 0"><b>${p[0]}</b><br><small>${p[1]}</small></p>`).join('')}</div><b>Meus registros</b><div style="height:8px"></div>`+sect('pragas',fn,d);
 else b=sect(K[tab],fn,d);
 const custom=all('culturas').find(r=>r.d.nome===n);
 app.innerHTML=head(`${EMO[n]||'🌿'} ${esc(n)}`)+chips('tab',T,tab)+b+(custom?`<button class="btn r" style="margin-top:10px" data-a="delcult" data-id="${custom.id}">Excluir esta cultura</button>`:'')};
/* Pecuária */
V.pecuaria=({tab='Animais'})=>{const T=['Animais','Rebanho','Pastagens','Proteiros','Caixa'];let b;
 if(tab==='Animais')b=sect('animais',()=>1);
 else if(tab==='Pastagens')b=sect('past',()=>1);else if(tab==='Proteiros')b=sect('prot',()=>1);
 else if(tab==='Caixa')b=caixaBlock(x=>x.cat==='PECUÁRIA',{cat:'PECUÁRIA'});
 else{const A=all('animais'),by={};A.forEach(r=>by[r.d.cat||'Outros']=(by[r.d.cat||'Outros']||0)+1);const M=all('movr'),s=t=>M.filter(r=>r.d.tipo===t).reduce((a,r)=>a+(+r.d.qtd||0),0);
  b=`<div class="sum"><div>Total<b>${A.length}</b></div><div>Entradas<b class="pos">${s('Compra')}</b></div><div>Saídas<b class="neg">${s('Venda')}</b></div></div><div class="box"><b>Por categoria</b>${Object.keys(by).map(k=>`<div class="row"><div class="g">${esc(k)}</div><b>${by[k]}</b></div>`).join('')||'<small>Sem animais cadastrados.</small>'}</div><b>Compras e vendas</b><div style="height:8px"></div>`+sect('movr',()=>1)}
 app.innerHTML=head('🐄 Pecuária')+chips('ptab',T,tab)+b};
/* Caixa geral */
V.caixa=({f='TODAS'})=>{app.innerHTML=head('Caixa',0)+`<div class="box" style="text-align:center"><small>Saldo atual</small><b class="${caixaSaldo()<0?'neg':'pos'}" style="font-size:30px;display:block">${R$(caixaSaldo())}</b></div>`+chips('filt',['TODAS',...cats()],f)+caixaBlock(x=>f==='TODAS'||x.cat===f,f==='TODAS'?{}:{cat:f})};
const caixaSaldo=()=>all('caixa').reduce((s,r)=>s+(r.d.tipo==='lucro'?1:-1)*(+r.d.valor||0),0);
/* ---------- ações ---------- */
const A={
 menu(el){menu(el.dataset.id)},
 back(){stack.length>1?stack.pop():0;draw()},go(el){stack.push({v:el.dataset.v,p:el.dataset.n?{n:el.dataset.n}:{}});draw()},nav(el){stack=[{v:el.dataset.v,p:{}}];draw()},
 tab(el){cur().p.tab=el.dataset.t;draw()},ptab(el){cur().p.tab=el.dataset.t;draw()},filt(el){cur().p.f=el.dataset.t;draw()},
 new(el){form(el.dataset.c,null,JSON.parse(el.dataset.defs||'{}'))},edit(el){form(el.dataset.c,el.dataset.id)},del(el){remove(el.dataset.id)},
 cx(el){form('caixa',null,{...JSON.parse(el.dataset.defs||'{}'),tipo:el.dataset.t,data:new Date().toISOString().slice(0,10),cat:JSON.parse(el.dataset.defs||'{}').cat||'OUTRAS'},null)},
 newcult(){const n=(prompt('Nome da nova cultura:')||'').trim();if(!n)return;if(allCult().some(x=>x.toLowerCase()===n.toLowerCase()))return toast('Cultura já existe',1);save('culturas',{nome:n});toast('Cultura criada');draw()},
 delcult(el){if(confirm('Excluir a cultura? Os registros dela continuam salvos.')){del(el.dataset.id);stack.pop();draw()}},
 notif(){const a=alerts();modal(`<h3>🔔 Notificações</h3>${a.length?a.map(x=>`<div class="box">${x}</div>`).join(''):'<div class="empty"><div>🔔</div>Sem avisos. Colheitas previstas nos próximos 30 dias aparecem aqui.</div>'}`)},
 perfil(){const m=modal(`<h3>Perfil e backup</h3><label>Seu nome<input id="un" value="${esc(user().name)}"></label>
 <p><small>Sincronização Supabase: ${SB()?'ativa · última: '+(localStorage.getItem('agrosl_sync')||'—'):'não configurada (dados só neste aparelho)'}</small></p>
 <button class="btn" id="b1">Salvar nome</button><div style="height:8px"></div><button class="btn y" id="b2">⬇ Exportar backup</button><div style="height:8px"></div>
 <label class="btn l" style="text-align:center;display:block">⬆ Restaurar backup<input type="file" accept=".json" id="b3" hidden></label><div style="height:8px"></div><button class="btn l" id="b4">🔄 Sincronizar agora</button>`);
 m.querySelector('#b1').onclick=()=>{localStorage.setItem('agrosl_name',m.querySelector('#un').value.trim()||'Produtor');m.remove();draw()};
 m.querySelector('#b2').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(cache.map(({id,c,d,u})=>({id,c,d,u})))],{type:'application/json'}));a.download='agrosl-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();toast('Backup exportado')};
 m.querySelector('#b3').onchange=async e=>{try{const L=JSON.parse(await e.target.files[0].text());if(!Array.isArray(L))throw 0;for(const r of L){const l=get(r.id);if(l)Object.assign(l,r,{dirty:1});else cache.push({...r,dirty:1});idbPut(get(r.id));}flush();m.remove();toast('Backup restaurado');draw()}catch(x){toast('Arquivo de backup inválido',1)}};
 m.querySelector('#b4').onclick=async()=>{if(!SB())return toast('Configure o Supabase em config.js',1);await pull();await flush();toast('Sincronizado');draw()}}
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(el&&A[el.dataset.a])A[el.dataset.a](el)});
/* ---------- início ---------- */
(async()=>{await idbOpen();cache=await idbAll();draw();await pull();await flush();draw();window.addEventListener('online',()=>{flush();pull()});
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()})();
