{
// ---------- utilidades ----------
const $=id=>document.getElementById(id);
const nf=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
const nf0=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl=v=>{v*=1e3;const a=Math.abs(v);return a>=1e9?'R$ '+nf.format(v/1e9)+' bi':a>=1e6?'R$ '+nf.format(v/1e6)+' mi':'R$ '+nf.format(v/1e3)+' mil'}; // entrada em R$ mil
const pc=(a,b)=>b?nf.format(100*a/b)+'%':'—';
const nfs=new Intl.NumberFormat('pt-BR',{maximumSignificantDigits:3});
const fmt=v=>v==null||!isFinite(v)?'—':Math.abs(v)>=100?nf0.format(v):Math.abs(v)>=1?nf.format(v):nfs.format(v);
const S=(rows,k)=>rows.reduce((a,r)=>a+(r[k]||0),0);
const kpi=(v,l)=>`<div class="kpi"><span>${l}</span><b>${v}</b></div>`;
const bar=(lab,w,val,c,dim)=>`<div class="row"${dim?' style="opacity:.35"':''}><span>${esc(lab)}</span><div class="track"><i style="width:${Math.max(0,w)}%;background:${c||'var(--main)'}"></i></div><span class="v">${val}</span></div>`;
const opt=(v,l,s)=>`<option value="${esc(v)}"${s?' selected':''}>${esc(l)}</option>`;

const AG={agroextrativismo:'Agroextrativismo',aves_e_suinos:'Aves e suínos',bovinos_e_bubalinos:'Bovinos e bubalinos',caprinos_e_ovinos:'Caprinos e ovinos',fruticultura_rustica:'Fruticultura rústica',lavouras_de_sequeiro:'Lavouras de sequeiro',lavouras_de_aeh:'Lavouras de AEH',fibras_xerofitas:'Fibras xerófitas',outra_producao:'Outra produção',base_forrageira:'Base forrageira',nao_classificado:'Não classificado'};
const COL={agroextrativismo:'#7b8f3a',aves_e_suinos:'#c9a227',bovinos_e_bubalinos:'#8c4a2f',caprinos_e_ovinos:'#d17a3a',fruticultura_rustica:'#b84a6b',lavouras_de_sequeiro:'#4f6b55',lavouras_de_aeh:'#3d7ea6',fibras_xerofitas:'#6f5ba7',outra_producao:'#9aa79f',base_forrageira:'#5a9e8c',nao_classificado:'#c7ccc8'};
const PAL={lr:['Laranja → roxo',['#fde0b6','#f6a75f','#d9744a','#a3568a','#6b4c9a','#3b2a6e']],az:['Cinza → azul',['#e8edf1','#b7cde0','#7fa9cc','#4c84b5','#2b5f93','#173f6b']],gr:['Verde → vermelho',['#1a9850','#91cf60','#d9ef8b','#fee08b','#fc8d59','#d73027']],rg:['Vermelho → verde',['#d73027','#fc8d59','#fee08b','#d9ef8b','#91cf60','#1a9850']]};
const METH={q4:'Quartis',q5:'Quintis',q10:'Decis',eq:'Intervalos iguais (5)',jk:'Quebras naturais (5)',fx:'Limites fixos'};
const OPS={'>':'>','>=':'≥','<':'<','<=':'≤'};

let PTS=[],PTSALL=[],PTS_SEL=new Set(),PTS_OPEN=false,PTS_Q='';const PCL={A:'#1a7f3c',B:'#2f6fb0',C:'#c4761a',D:'#7a5a8c'},PRL={municipio:'município citado',municipio_inferido:'município inferido (conferir)',regiao_aprox:'região aproximada'};
let R=[],RM=new Map(),UF='',UFS=[],POLY={},AREA=new Map(),IM=null,BASEAGG=null;

// ---------- variáveis municipais ----------
const prA=k=>'pr_ag_'+k+'_rs',crA=k=>'cr_ag_'+k+'_vol_rs';
const mi=v=>v==null?null:v/1000; // R$ mil -> R$ mi
const rat=(a,b,m=100)=>a==null||!b?null:m*a/b;
const V={
 vbp:{l:'VBP agropecuário',u:'R$ mi',g:'IBGE',ext:1,ag:'pr',f:(r,a)=>mi(a?r[prA(a)]:r.pr_agropecuaria_rs)},
 vbp_sh:{l:'Participação do agrupamento no VBP',u:'%',g:'IBGE',ag:'need',f:(r,a)=>a?rat(r[prA(a)],r.pr_agropecuaria_rs):null},
 vbp_agri:{l:'VBP agrícola e extrativo',u:'R$ mi',g:'IBGE',ext:1,f:r=>mi(r.pr_agricola_rs)},
 vbp_pec:{l:'VBP pecuário',u:'R$ mi',g:'IBGE',ext:1,f:r=>mi(r.pr_pecuaria_rs)},
 pec_med:{l:'Pecuária apurada pelo IBGE',u:'%',g:'IBGE',f:r=>rat(r.pr_pec_medido_rs,r.pr_pecuaria_rs)},
 estab:{l:'Estabelecimentos (2017)',u:'n',g:'IBGE',ext:1,f:r=>r.ca_estabelecimentos},
 af:{l:'Agricultura familiar (2017)',u:'%',g:'IBGE',f:r=>rat(r.ca_af_estab,r.ca_estabelecimentos)},
 pbe:{l:'Estabelecimentos Pronaf B (2017)',u:'%',g:'IBGE',f:r=>rat(r.ca_pronafb_estab,r.ca_estabelecimentos)},
 a20:{l:'Estabelecimentos até 20 ha (2017)',u:'%',g:'IBGE',f:r=>r.ca_estab_ate20ha_pct},
 ater:{l:'Receberam ATER (2017)',u:'%',g:'IBGE',f:r=>r.ca_ater_pct},
 mul:{l:'Dirigidos por mulheres (2017)',u:'%',g:'IBGE',f:r=>r.ca_prod_fem_pct},
 neg:{l:'Dirigidos por pretos ou pardos (2017)',u:'%',g:'IBGE',f:r=>r.ca_prod_negra_pct},
 cred:{l:'Crédito rural',u:'R$ mi',g:'SICOR',ext:1,ag:'cr',f:(r,a)=>mi(a?r[crA(a)]:r.cr_volume_rs)},
 cred_sh:{l:'Participação do agrupamento no crédito',u:'%',g:'SICOR',ag:'need',f:(r,a)=>a?rat(r[crA(a)],r.cr_volume_rs):null},
 contr:{l:'Contratos de crédito',u:'n',g:'SICOR',ext:1,f:r=>r.cr_contratos},
 ticket:{l:'Ticket médio',u:'R$ mil',g:'SICOR',f:r=>rat(r.cr_volume_rs,r.cr_contratos,1)},
 pronaf:{l:'Pronaf no volume',u:'%',g:'SICOR',f:r=>rat(r.cr_pronaf_volume_rs,r.cr_volume_rs)},
 pronafb:{l:'Pronaf B no volume',u:'%',g:'SICOR',f:r=>rat(r.cr_pronafb_volume_rs,r.cr_volume_rs)},
 inv:{l:'Investimento no volume',u:'%',g:'SICOR',f:r=>rat(r.cr_investimento_rs,r.cr_volume_rs)},
 femc:{l:'Contratos de mulheres (PF)',u:'%',g:'SICOR',f:r=>rat(r.cr_fem_contratos,r.cr_pf_contratos)},
 femv:{l:'Volume de mulheres (PF)',u:'%',g:'SICOR',f:r=>rat(r.cr_fem_volume_rs,r.cr_pf_volume_rs)},
 trad:{l:'Volume de povos tradicionais (PF)',u:'%',g:'SICOR',f:r=>rat(r.cr_trad_volume_rs,r.cr_pf_volume_rs)},
 cvbp:{l:'Crédito por R$ produzido',u:'centavos',g:'SICOR',ag:'both',f:(r,a)=>a?rat(r[crA(a)],r[prA(a)]):rat(r.cr_volume_rs,r.pr_agropecuaria_rs)},
 n_im:{l:'Imóveis (CAR)',u:'n',g:'Geo',ext:1,geo:1,f:(r,a,g)=>g?.n??null},
 ar_im:{l:'Área dos imóveis',u:'ha',g:'Geo',ext:1,geo:1,f:(r,a,g)=>g?.area??null},
 deg:{l:'Área potencialmente degradada',u:'ha',g:'Geo',ext:1,geo:1,f:(r,a,g)=>g?.deg??null},
 degp:{l:'Área degradada / área dos imóveis',u:'%',g:'Geo',geo:1,f:(r,a,g)=>g?rat(g.deg,g.area):null},
 eleg:{l:'Área degradada em imóveis elegíveis',u:'ha',g:'Geo',ext:1,geo:1,f:(r,a,g)=>g?.elig??null},
 aptp:{l:'Imóveis elegíveis (todas as salvaguardas)',u:'%',g:'Geo',geo:1,f:(r,a,g)=>g?rat(g.apt,g.n):null},
 ...Object.fromEntries([['ag','Agricultura',0],['pa','Pastagem',1],['mo','Mosaico de usos',2],['vn','Vegetação nativa',3]].flatMap(([k,l,i])=>[
  ['u_'+k,{l:'Área de '+l.toLowerCase(),u:'ha',g:'Geo',ext:1,geo:1,f:(r,a,g)=>g?g.u[i]:null}],
  ['f_'+k,{l:l+' potencialmente degradada',u:'ha',g:'Geo',ext:1,geo:1,f:(r,a,g)=>g?g.f[i]:null}],
  ['p_'+k,{l:l+': % degradada',u:'%',g:'Geo',geo:1,f:(r,a,g)=>g?rat(g.f[i],g.u[i]):null}]])),
};
// APLs (Observatório Brasileiro de APLs, out/2022) — dados reais exportados do BI
const APLG=[['bovinocultura','Bovinocultura e pecuária','#8c4a2f'],['caprinovinocultura','Caprinovinocultura','#d17a3a'],['agricultura','Agricultura e agropecuária','#4f6b55'],['fruticultura','Fruticultura','#b84a6b'],['apicultura','Apicultura','#c9a227'],['avicultura','Avicultura','#e39a6f'],['pesca','Pesca e aquicultura','#2f6fb0'],['textil','Têxtil, confecção e artesanato','#6f5ba7'],['mineral','Mineral e cerâmica','#7a7f7c'],['turismo','Turismo','#3d9e8c'],['outros','Outros (indústria e serviços)','#b0b6b2']];
let APL=[],APLM=new Map();const aplOf=c=>APLM.get(c)||[];
V.tem_apl={l:'Tem APL (Observatório 2022)',u:'1 = sim',g:'APL',f:r=>APL.length?(aplOf(r.codmun).length?1:0):null};
for(const[k,l]of APLG)V['tem_apl_setor_'+k]={l:'Tem APL — '+l.toLowerCase(),u:'1 = sim',g:'APL',f:r=>APL.length?(aplOf(r.codmun).some(a=>a.s===k)?1:0):null};
V.n_apls={l:'Nº de APLs no município',u:'n',g:'APL',f:r=>APL.length?aplOf(r.codmun).length:null};
const varsOf=gs=>Object.keys(V).filter(k=>gs.includes(V[k].g));
function varOptions(keys,sel){const gs=[...new Set(keys.map(k=>V[k].g))];return gs.map(g=>`<optgroup label="${g}">`+keys.filter(k=>V[k].g===g).map(k=>opt(k,V[k].u==='1 = sim'?V[k].l+'?':V[k].l+' ('+V[k].u+')',k===sel)).join('')+'</optgroup>').join('')}
function agOptions(sel,kind){const ks=Object.keys(AG).filter(k=>kind==='cr'?k!=='nao_classificado':kind==='pr'?k!=='base_forrageira':k!=='nao_classificado'&&k!=='base_forrageira');return opt('','Todos',!sel)+ks.map(k=>opt(k,AG[k],k===sel)).join('')}

// ---------- imóveis (simulados) ----------
const USOS=[['a','Agricultura','#E974ED'],['p','Pastagem','#EDDE8E'],['m','Mosaico de usos','#FFEFC3'],['v','Vegetação nativa','#1F8D49']]; // cores da legenda MapBiomas
const DEF_USO=new Set([0,1,2]); // definição de Pedro (24/11, 20h): agricultura + pastagem + mosaico, fixa
const z4=()=>[0,0,0,0];
function aggImoveis(fi,cods){
 const c=IM.cols,w=IM.w,by=new Map(),tip=IM.tip.map(()=>({n:0,area:0,deg:0,elig:0,u:z4(),f:z4()})),ar=Array(6).fill(0),rf=Array(5).fill(0),arN=Array(6).fill(0),rfN=Array(5).fill(0),uso=fi?fi.uso:DEF_USO,UA=USOS.map(u=>c['u'+u[0]]),UF=USOS.map(u=>c['f'+u[0]]);
 for(let i=0;i<c.m.length;i++){
  const t=c.t[i];if(cods&&!cods.has(c.m[i]))continue;
  let dg=0;for(const u of uso)dg+=UF[u][i];
  if(fi){let ok=true;for(let u=0;u<4;u++){const f=fi.up&&fi.up[u];if(!f)continue;const sh=c.a[i]?100*UA[u][i]/c.a[i]:0;if(f.op==='>='?sh<f.x:sh>f.x){ok=false;break}}if(!ok)continue;if(!fi.tip.has(t)||!fi.ar.has(c.ar[i])||!fi.rf.has(c.rf[i]))continue;
   if(fi.degmin!=null&&dg<fi.degmin)continue;
   if(fi.apt==='s'&&!c.ok[i])continue;if(fi.apt==='n'&&c.ok[i])continue;}
  const k=w[t];let o=by.get(c.m[i]);if(!o){o={n:0,area:0,deg:0,elig:0,apt:0,u:z4(),f:z4()};by.set(c.m[i],o)}
  o.n+=k;o.area+=k*c.a[i];o.deg+=k*dg;if(c.ok[i]){o.elig+=k*dg;o.apt+=k}
  const T=tip[t];T.n+=k;T.area+=k*c.a[i];T.deg+=k*dg;if(c.ok[i])T.elig+=k*dg;
  for(let u=0;u<4;u++){const a=k*UA[u][i],f=k*UF[u][i];o.u[u]+=a;o.f[u]+=f;T.u[u]+=a;T.f[u]+=f}
  ar[c.ar[i]]+=k*c.a[i];rf[c.rf[i]]+=k*c.a[i];arN[c.ar[i]]+=k;rfN[c.rf[i]]+=k;
 }
 return{by,tip,ar,rf,arN,rfN,uso};
}
const TIPG=[['af','Agricultura familiar',[0,1,2,3]],['hib','Grupo híbrido',[4,5]],['eco','Potencial Eco Invest',[6,7]]];
const ARG=[['up','Aumentou a aridez',[[0,'A','já estava em ASD'],[1,'B','entrou na ASD']]],['eq','Estável',[[2,'C','em ASD'],[3,'D','fora da ASD']]],['dn','Diminuiu a aridez',[[4,'E','segue em ASD'],[5,'F','saiu da ASD']]]];
const ARL=['A · aumentou, já em ASD','B · aumentou, entrou na ASD','C · estável, em ASD','D · estável, fora da ASD','E · diminuiu, segue em ASD','F · diminuiu, saiu da ASD'];
const RFL=[['Muito baixo','par com SIGEF, AST ou PCT'],['Baixo','>70% em imóvel privado; pequeno/minifúndio em assentamento ou gleba pública'],['Moderado-baixo','>70% em área sem registro georreferenciado'],['Moderado','demais casos'],['Alto','sobreposição com TI, UCPI, TQ ou floresta pública tipo B']];
function ImovelFilters(el,onChange){
 const grp=(cls,gk,label,items,name)=>`<div class="grp g-${cls}"><label><input type="checkbox" data-grp="${gk}" checked> ${label}</label><div class="chk">${items.map(([i,l,sm])=>`<label><input type="checkbox" data-g="${name}" data-gr="${gk}" value="${i}" checked> ${esc(l)}${sm?` <small>${esc(sm)}</small>`:''}</label>`).join('')}</div></div>`;
 el.innerHTML=`<fieldset class="sg"><legend>Salvaguardas e elegibilidade (Eco Invest)</legend><div class="seg" role="group" aria-label="Salvaguardas e elegibilidade">${[['s','Elegíveis'],['n','Não elegíveis'],['t','Todos']].map(([k,l])=>`<button type="button" data-apt="${k}" aria-pressed="${k==='t'}">${l}</button>`).join('')}</div><p class="hint">Elegível = apto em todos os critérios de salvaguarda (status do CAR, desmatamento, embargos, florestas públicas, UC, TI/TQ).</p></fieldset>
 <div class="maps2">
 <fieldset><legend>Tipologia<button type="button" class="info" data-fig="tip">ⓘ Como foi classificado</button></legend>${TIPG.map(([k,l,ix])=>grp(k,'t-'+k,l,ix.map(i=>[i,IM.tip[i]]),'tip')).join('')}</fieldset>
 <fieldset><legend>Dinâmica da aridez (ASD = área suscetível à desertificação)<button type="button" class="info" data-fig="ar2">ⓘ Como foi classificado</button><button type="button" class="info" data-fig="ar">ⓘ Mapa</button></legend>${ARG.map(([k,l,it])=>grp(k,'a-'+k,l,it.map(([i,c,d])=>[i,c,d]),'ar')).join('')}
 <div class="quick"><button data-q="asd">Só em ASD hoje (A, B, C, E)</button><button data-q="noasd">Só fora de ASD (D, F)</button><button data-q="all">Todas</button></div></fieldset>
 <fieldset><legend>Risco fundiário<button type="button" class="info" data-fig="rf">ⓘ Como foi classificado</button></legend><div class="chk" style="display:grid;gap:4px">${RFL.map(([l,d],i)=>`<label><input type="checkbox" data-g="rf" value="${i}" checked> ${l} <small>(${esc(d)})</small></label>`).join('')}</div></fieldset>
 <fieldset><legend>Uso da terra (% da área do imóvel)</legend><div class="uf">${USOS.map(([k,l,col],u)=>`<div class="urow"><span><span class="dot" style="--bc:${col}"></span>${l}</span><div class="seg" role="group" aria-label="Filtro de ${l}">${[['none','Sem filtro'],['>=','≥'],['<=','≤']].map(([v,t])=>`<button type="button" data-u="${u}" data-uop="${v}" aria-pressed="${v==='none'}">${t}</button>`).join('')}</div><input type="number" data-upx="${u}" min="0" max="100" placeholder="%" disabled><span class="u">% do imóvel</span></div>`).join('')}</div></fieldset>
 <fieldset><legend>Área potencialmente degradada<button type="button" class="info" data-fig="deg">ⓘ Como foi classificado</button></legend>
 <div class="fr">Área potencialmente degradada ≥ <input type="number" data-k="degmin" min="0" placeholder="ha"><span class="u">ha</span></div>
 <div><button class="clr" data-reset style="--bc:#4f6b55">Limpar filtros de imóvel</button></div></fieldset></div>`;
 const up=[null,null,null,null];const setUp=(u,op)=>{el.querySelectorAll(`[data-u="${u}"]`).forEach(b=>b.setAttribute('aria-pressed',b.dataset.uop===op));const inp=el.querySelector(`[data-upx="${u}"]`);inp.disabled=op==='none';if(op==='none'){inp.value='';up[u]=null}else up[u]={op,x:inp.value===''?null:+inp.value}};
 let apt='t';const setApt=v=>{apt=v;el.querySelectorAll('[data-apt]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.apt===v))};
 const sync=()=>el.querySelectorAll('[data-grp]').forEach(g=>{const ch=[...el.querySelectorAll(`[data-gr="${g.dataset.grp}"]`)],n=ch.filter(x=>x.checked).length;g.checked=n===ch.length;g.indeterminate=n>0&&n<ch.length});
 el.addEventListener('change',e=>{const g=e.target.dataset.grp;if(g)el.querySelectorAll(`[data-gr="${g}"]`).forEach(x=>x.checked=e.target.checked);sync();onChange()});
 el.addEventListener('input',e=>{const u=e.target.dataset.upx;if(u!=null&&up[+u])up[+u].x=e.target.value===''?null:+e.target.value;if(e.target.type==='number')onChange()});
 el.addEventListener('click',e=>{const q=e.target.dataset.q;if(q){el.querySelectorAll('[data-g=ar]').forEach(x=>x.checked=q==='all'||(q==='asd')===[0,1,2,4].includes(+x.value));sync();onChange()}
  if(e.target.dataset.reset!=null){el.querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=true);[0,1,2,3].forEach(u=>setUp(u,'none'));el.querySelector('[data-k=degmin]').value='';setApt('t');sync();onChange()}
  const a=e.target.dataset.apt;if(a){setApt(a);onChange()}
  const uo=e.target.dataset.uop;if(uo){setUp(+e.target.dataset.u,uo);onChange()}});
 return{get(){const g=n=>new Set([...el.querySelectorAll(`[data-g=${n}]:checked`)].map(x=>+x.value));const v=el.querySelector('[data-k=degmin]').value;
  return{tip:g('tip'),ar:g('ar'),rf:g('rf'),uso:DEF_USO,up:up.map(f=>f&&f.x!=null&&isFinite(f.x)?f:null),degmin:v===''?null:+v,apt}},
 json(){const f=this.get();return{tipologias:[...f.tip].map(i=>IM.tip[i]),aridez:[...f.ar].map(i=>IM.ar[i]),risco_fundiario:[...f.rf].map(i=>RFL[i][0]),filtros_uso_pct:f.up.map((x,i)=>x?{uso:USOS[i][1],op:x.op,pct:x.x}:null).filter(Boolean),area_degradada_min_ha:f.degmin,salvaguardas:{s:'elegiveis',n:'nao_elegiveis',t:'todos'}[f.apt]}}};
}

// ---------- filtros municipais ----------
// Seletor de municípios por busca com caixas de marcar (recorte "Escolher municípios")
function MunPicker(el,onChange){const picked=new Set();let qq='';
 const lista=()=>{const n=norm(qq),cs=universe().map(c=>RM.get(c)).filter(Boolean).filter(r=>!n||norm(r.municipio+' '+r.uf).includes(n)).sort((a,b)=>a.municipio.localeCompare(b.municipio));
  return cs.slice(0,80).map(r=>`<label><input type="checkbox" data-mc="${r.codmun}"${picked.has(r.codmun)?' checked':''}> ${esc(r.municipio)} <em>${r.uf}</em></label>`).join('')+(cs.length>80?`<p class="hint">Mostrando 80 de ${cs.length}. Refine a busca.</p>`:cs.length?'':'<p class="hint">Nenhum município com esse nome.</p>')};
 const chips=()=>[...picked].map(c=>RM.get(c)).filter(Boolean).sort((a,b)=>a.municipio.localeCompare(b.municipio)).map(r=>`<span class="chip">${esc(r.municipio)}/${r.uf}<button data-mx="${r.codmun}" aria-label="Remover">×</button></span>`).join('');
 const draw=()=>{el.innerHTML=`<div class="mp"><input type="search" data-mq placeholder="Buscar município: Petrolina, Juazeiro, Picos…" value="${esc(qq)}" aria-label="Buscar município"><div class="fr"><button class="btn" data-mall>Marcar os visíveis</button><button class="btn" data-mnone>Limpar escolha</button><span class="hint" data-mn>${picked.size} escolhido${picked.size===1?'':'s'}</span></div><div class="chips" data-mch>${chips()}</div><div class="mpl" data-ml>${lista()}</div></div>`};
 const upd=()=>{el.querySelector('[data-mch]').innerHTML=chips();el.querySelector('[data-mn]').textContent=`${picked.size} escolhido${picked.size===1?'':'s'}`;onChange()};
 el.addEventListener('input',e=>{if(e.target.dataset.mq==null)return;qq=e.target.value;el.querySelector('[data-ml]').innerHTML=lista()});
 el.addEventListener('change',e=>{const c=e.target.dataset.mc;if(c==null)return;e.target.checked?picked.add(c):picked.delete(c);upd()});
 el.addEventListener('click',e=>{const t=e.target;if(t.dataset.mx!=null){picked.delete(t.dataset.mx);el.querySelector('[data-ml]').innerHTML=lista();upd()}
  if(t.dataset.mall!=null){el.querySelectorAll('[data-mc]').forEach(i=>picked.add(i.dataset.mc));el.querySelector('[data-ml]').innerHTML=lista();upd()}
  if(t.dataset.mnone!=null){picked.clear();el.querySelector('[data-ml]').innerHTML=lista();upd()}});
 draw();return{get:()=>picked,set(a){picked.clear();a.forEach(c=>picked.add(c));draw()},json:()=>[...picked]}}
function FilterList(el,keys,onChange,title,single){
 let rows=[];
 const rowHTML=(f,i)=>{const v=V[f.v];return `<div class="fr" data-i="${i}"><select data-k="v">${varOptions(keys,f.v)}</select>${v.ag?`<select data-k="ag" aria-label="Agrupamento">${agOptions(f.ag,v.ag)}</select>`:''}${v.u==='1 = sim'?'<span class="u bin">sim</span>':`<select data-k="op">${Object.entries(OPS).map(([k,l])=>opt(k,l,k===f.op)).join('')}</select><input type="number" data-k="x" value="${f.x??''}" step="any"><span class="u">${esc(v.u)}</span>`}${single?'':`<button class="x" data-rm="${i}" aria-label="Remover condição">×</button>`}<span class="imp" data-imp></span></div>`};
 const draw=()=>{el.innerHTML=(title?`<div class="hint">${title}</div>`:'')+rows.map(rowHTML).join('')+(single?'':'<div><button class="btn add" data-add>+ Adicionar condição</button></div>')};
 const api={on:!single,get:()=>!api.on?[]:rows.filter(f=>f.x!==''&&f.x!=null&&isFinite(f.x)),
  set(r){rows=r;draw()},rows:()=>rows,remove(i){rows.splice(i,1);draw();onChange()},impact(fn){el.querySelectorAll('[data-i]').forEach(d=>{const f=rows[+d.dataset.i],t=d.querySelector('[data-imp]');if(t)t.textContent=f&&f.x!=null&&f.x!==''&&isFinite(f.x)?fn(f):''})},json:()=>api.get().map(f=>({variavel:f.v,agrupamento:f.ag||null,op:f.op,valor:f.x,unidade:V[f.v].u}))};
 el.addEventListener('click',e=>{if(e.target.dataset.add!=null){const v0=keys[0];rows.push(V[v0].u==='1 = sim'?{v:v0,ag:'',op:'>=',x:1}:{v:v0,ag:'',op:'>',x:null});draw()}else if(e.target.dataset.rm!=null){rows.splice(+e.target.dataset.rm,1);draw();onChange()}});
 el.addEventListener('change',e=>{const d=e.target.closest('[data-i]');if(!d)return;const f=rows[+d.dataset.i],k=e.target.dataset.k;
  if(k==='v'){f.v=e.target.value;f.ag='';if(V[f.v].u==='1 = sim'){f.op='>=';f.x=1}else if(f.x===1&&f.op==='>='){f.x=null;f.op='>'}draw()}else if(k==='ag')f.ag=e.target.value;else if(k==='op')f.op=e.target.value;onChange()});
 el.addEventListener('input',e=>{if(e.target.dataset.k!=='x')return;const d=e.target.closest('[data-i]');rows[+d.dataset.i].x=e.target.value===''?null:+e.target.value;onChange()});
 draw();return api;
}
const val=(cod,k,ag,g)=>{const r=RM.get(cod);return r?V[k].f(r,ag||'',g?g.get(cod):null):null};
function passes(cod,filters){for(const f of filters){const x=val(cod,f.v,f.ag,BASEAGG.by);if(x==null)return false;
 if(f.op==='>'&&!(x>f.x)||f.op==='>='&&!(x>=f.x)||f.op==='<'&&!(x<f.x)||f.op==='<='&&!(x<=f.x))return false}return true}
const universe=()=>R.filter(r=>!UF||r.uf===UF).map(r=>r.codmun);

// ---------- classificação e cores ----------
function jenks(d,k){const n=d.length;if(n<=k)return d.slice(0,-1);const L=[...Array(n+1)].map(()=>Array(k+1).fill(0)),Vv=[...Array(n+1)].map(()=>Array(k+1).fill(Infinity));
 for(let j=1;j<=k;j++){L[1][j]=1;Vv[1][j]=0}
 for(let l=2;l<=n;l++){let s1=0,s2=0,w=0,v=0;for(let m=1;m<=l;m++){const i3=l-m+1,x=d[i3-1];s2+=x*x;s1+=x;w++;v=s2-s1*s1/w;const i4=i3-1;if(i4)for(let j=2;j<=k;j++)if(Vv[l][j]>=v+Vv[i4][j-1]){L[l][j]=i3;Vv[l][j]=v+Vv[i4][j-1]}}L[l][1]=1;Vv[l][1]=v}
 const b=[];let kk=n;for(let j=k;j>=2;j--){const id=L[kk][j]-2;b.unshift(d[id]);kk=L[kk][j]-1}return b}
function breaksFor(vals,m,fixed){const v=vals.filter(x=>x!=null&&isFinite(x)&&x!==0).sort((a,b)=>a-b);if(!v.length)return[];
 if(m==='fx')return String(fixed||'').split(/[;\s]+/).map(s=>parseFloat(s.replace(/\./g,'').replace(',','.'))).filter(isFinite).sort((a,b)=>a-b);
 if(m==='eq'){const a=v[0],z=v[v.length-1];return[1,2,3,4].map(i=>a+(z-a)*i/5)}
 if(m==='jk'){const s=v.length>800?v.filter((_,i)=>i%Math.ceil(v.length/800)===0):v;return jenks(s,5)}
 const n={q4:4,q5:5,q10:10}[m];return[...new Set([...Array(n-1)].map((_,i)=>v[Math.min(v.length-1,Math.floor((i+1)*v.length/n))]))]}
const clsOf=(x,b)=>{let i=0;while(i<b.length&&x>b[i])i++;return i};
function ramp(p,n){const s=PAL[p][1];if(n<=1)return[s[s.length-1]];return[...Array(n)].map((_,i)=>{const t=i/(n-1)*(s.length-1),a=Math.floor(t),f=t-a,c1=s[a],c2=s[Math.min(a+1,s.length-1)];const h=(c,o)=>parseInt(c.substr(o,2),16);return'#'+[1,3,5].map(o=>Math.round(h(c1,o)+(h(c2,o)-h(c1,o))*f).toString(16).padStart(2,'0')).join('')})}

// ---------- desenho do mapa ----------
let HID=0;
const PCD={A:'Combinação explícita e em operação',B:'Combinação em proposta ou teste',C:'Inclusão consolidada, recuperação a construir',D:'Recuperação ou financiamento, inclusão a construir'};
const ptsU=()=>{const m=new Map();for(const p of PTS)if(!m.has(p.id))m.set(p.id,p);return[...m.values()]};
const norm=t=>String(t).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const ptsTxt=p=>norm(`#${p.id} ${p.org} ${p.cadeia} ${p.local} ${p.obs||''} classe ${p.classe}`);
function ptsBtn(){const U=ptsU(),n=PTS_SEL.size;
 return `<div class="ptswrap"><button class="ptsbtn" data-ptsopen aria-expanded="${PTS_OPEN}" aria-pressed="${n>0}">${n?'●':'○'} Arranjos citados nas entrevistas (${n?n+' de '+U.length:U.length}) ▾</button>${PTS_OPEN?ptsPanel(U):''}</div>`}
function ptsPanel(U){const q=norm(PTS_Q);
 return `<div class="ptspan" role="dialog" aria-label="Escolher arranjos"><input type="search" data-ptsq placeholder="Buscar: SAF, mel, Coopercuc, Pajeú…" value="${esc(PTS_Q)}" aria-label="Buscar arranjos">
 <div class="fr"><button class="btn" data-ptsall>Marcar os visíveis</button><button class="btn" data-ptsnone>Nenhum</button></div><div class="ptslist">`+
 ['A','B','C','D'].map(c=>{const it=U.filter(p=>p.classe===c);return `<div class="ptsg" data-cls="${c}"><div class="ptsgh"><i style="background:${PCL[c]}"></i><b>${c}</b> ${PCD[c]}</div>`+
  it.map(p=>`<label data-ptxt="${esc(ptsTxt(p))}"${q&&!ptsTxt(p).includes(q)?' hidden':''}><input type="checkbox" data-ptsid="${p.id}"${PTS_SEL.has(p.id)?' checked':''}> <span>#${p.id} ${esc(p.org)} <em>${esc(p.cadeia)}</em></span></label>`).join('')+'</div>'}).join('')+`</div></div>`}
function ptsFilter(panel){const q=norm(PTS_Q);panel.querySelectorAll('label[data-ptxt]').forEach(l=>l.hidden=!!q&&!l.dataset.ptxt.includes(q));panel.querySelectorAll('.ptsg').forEach(g=>g.hidden=!g.querySelector('label:not([hidden])'))}
// centroide (lon/lat) do maior anel do município, para o losango da cidade polo
const CENT=new Map();function centro(c){if(CENT.has(c))return CENT.get(c);let best=null,ba=0;for(const r of POLY[c]||[]){let a=0,cx=0,cy=0;for(let i=0;i<r.length-1;i++){const[x0,y0]=r[i],[x1,y1]=r[i+1],f=x0*y1-x1*y0;a+=f;cx+=(x0+x1)*f;cy+=(y0+y1)*f}if(Math.abs(a)>ba){ba=Math.abs(a);best=[cx/(3*a),cy/(3*a)]}}CENT.set(c,best);return best}
function drawMap(box,o){ // o:{cods, inSet, showOut, vals:Map, breaks, colors, hatch:Set, unit, title}
 const W=box.clientWidth,H=box.clientHeight;if(!W)return;
 const drawn=o.showOut?o.cods:o.cods.filter(c=>o.inSet.has(c));
 if(!drawn.length){box.innerHTML='<p class="q" style="padding:16px">Nenhum município na seleção.</p>';return}
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const c of drawn)for(const r of POLY[c]||[])for(const[x,y]of r){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 const k=Math.cos((y0+y1)/2*Math.PI/180),pad=12,s=Math.min((W-2*pad)/((x1-x0)*k||1),(H-2*pad)/((y1-y0)||1));
 const ox=(W-(x1-x0)*k*s)/2,oy=(H-(y1-y0)*s)/2,P=([x,y])=>((x-x0)*k*s+ox).toFixed(1)+','+((y1-y)*s+oy).toFixed(1);
 const path=c=>(POLY[c]||[]).map(r=>'M'+r.map(P).join('L')+'Z').join('');
 const id='h'+(++HID);
 let g=`<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--ink);stroke-width:1.3"/></pattern></defs>`;
 for(const c of drawn){const inn=o.inSet.has(c),x=o.vals.get(c);
  const fill=!inn?'var(--out)':o.blank?'var(--blank)':x==null?'var(--nd)':x===0?'var(--zero)':o.colors[clsOf(x,o.breaks)];
  g+=`<path class="m" data-c="${c}" d="${path(c)}" fill="${fill}"/>`;}
 if(o.hatch)for(const c of drawn)if(o.hatch.has(c)&&o.inSet.has(c))g+=`<path d="${path(c)}" fill="url(#${id})" pointer-events="none"/>`;
 const ptsSty=o.pts||((p)=>PTS_SEL.has(p.id)?{fill:p.prec==='regiao_aprox'?'#fff':PCL[p.classe],stroke:PCL[p.classe],w:p.prec==='regiao_aprox'?2.5:1.5}:null);
 {const dset=new Set(o.showOut?drawn:drawn.filter(c=>o.inSet.has(c))),grp={};
  PTS.forEach((p,i)=>{if(dset.has(p.codmun)&&ptsSty(p))(grp[p.codmun]=grp[p.codmun]||[]).push(i)});
  if(o.marks)for(const m of o.marks){if(!dset.has(m.c))continue;const ct=centro(m.c);if(!ct)continue;const[x,y]=P(ct).split(',').map(Number);g+=`<path data-mk="${esc(m.t)}" d="M${x},${y-8}L${x+7},${y}L${x},${y+8}L${x-7},${y}Z" style="fill:#111;stroke:#fff;stroke-width:1.5;cursor:pointer"/>`}
  for(const ids of Object.values(grp))ids.forEach((i,k)=>{const p=PTS[i],[x,y]=P([p.lon,p.lat]).split(',').map(Number),n=ids.length,off=ptsSty(p).lab?10.5:7,dx=n>1?off*Math.cos(2*Math.PI*k/n):0,dy=n>1?off*Math.sin(2*Math.PI*k/n):0,col=PCL[p.classe],oco=p.prec==='regiao_aprox';
   const cx_=(x+dx).toFixed(1),cy_=(y+dy).toFixed(1),st_=ptsSty(p),r_=st_.lab?9:6;g+=`<circle cx="${cx_}" cy="${cy_}" r="${r_+2.5}" fill="#fff" pointer-events="none"/><circle data-pt="${i}" cx="${cx_}" cy="${cy_}" r="${r_}" style="fill:${st_.fill};stroke:${st_.stroke};stroke-width:${st_.w};${st_.dash?'stroke-dasharray:3 2;':''}cursor:pointer"/>`+(st_.lab?`<text x="${cx_}" y="${cy_}" dy=".35em" text-anchor="middle" style="font:700 9.5px system-ui,sans-serif;fill:${st_.tc||'#fff'};pointer-events:none">${esc(st_.lab)}</text>`:'')})}
 box.innerHTML=`<svg role="img" aria-label="${esc(o.title||'Mapa municipal')}"${o.blank?' class="blank"':''}>${g}</svg>${PTS.length&&!o.pts?ptsBtn():''}<div class="tip" hidden></div>`;
 {const pp=box.querySelector('.ptspan');if(pp)pp.style.maxHeight=Math.max(160,H-56)+'px'}
 const tip=box.querySelector('.tip');
 box.querySelector('svg').onmousemove=e=>{if(e.target.dataset?.mk!=null){const b=box.getBoundingClientRect();tip.textContent=e.target.dataset.mk;tip.hidden=false;tip.style.left=(e.clientX-b.left+12)+'px';tip.style.top=(e.clientY-b.top+12)+'px';return}const pi=e.target.dataset?.pt;if(pi!=null){const p=PTS[+pi],b=box.getBoundingClientRect();tip.textContent=`${p.org} · classe ${p.classe} · ${p.cadeia} · ${p.local} (${PRL[p.prec]}${p.prec!=='municipio'?': '+p.mun+'/'+p.uf:''})`;tip.hidden=false;let lx=e.clientX-b.left+12;if(lx>W-tip.offsetWidth-4)lx=Math.max(4,e.clientX-b.left-tip.offsetWidth-12);tip.style.left=lx+'px';tip.style.top=(e.clientY-b.top+12)+'px';return}
  const c=e.target.dataset?.c;if(!c){tip.hidden=true;return}const r=RM.get(c),x=o.vals.get(c),b=box.getBoundingClientRect();if(o.tipf){tip.textContent=o.tipf(c,r);tip.hidden=false;let lx=e.clientX-b.left+12;if(lx>W-tip.offsetWidth-4)lx=e.clientX-b.left-tip.offsetWidth-12;tip.style.left=lx+'px';tip.style.top=(e.clientY-b.top+12)+'px';return}
  tip.textContent=`${r.municipio} (${r.uf})${o.blank?(o.inSet.has(c)?'':' · fora do recorte'):': '+(o.inSet.has(c)?(x==null?'sem dado':fmt(x)+' '+o.unit):'fora do recorte')}${o.hatch&&o.hatch.has(c)?' · hachura':''}`;tip.hidden=false;
  let lx=e.clientX-b.left+12;if(lx>W-tip.offsetWidth-4)lx=e.clientX-b.left-tip.offsetWidth-12;tip.style.left=lx+'px';tip.style.top=(e.clientY-b.top+12)+'px'};
 box.querySelector('svg').onmouseleave=()=>tip.hidden=true;
}
function legendHTML(o){if(o.blank){const k=o.cods.filter(c=>o.inSet.has(c)).length;return `<b>${esc(o.title)}</b><div><i style="background:var(--blank)"></i>no recorte <span class="u">(${k})</span></div>`+(o.cods.length>k?`<div><i style="background:var(--out)"></i>fora do recorte <span class="u">(${o.cods.length-k})</span></div>`:'')}
 const n=o.breaks.length+1,cnt=Array(n).fill(0);let nd=0,z=0,out=0;
 for(const c of o.cods){if(!o.inSet.has(c)){out++;continue}const x=o.vals.get(c);if(x==null)nd++;else if(x===0)z++;else cnt[clsOf(x,o.breaks)]++}
 const lab=i=>i===0?`até ${fmt(o.breaks[0])}`:i===n-1?`acima de ${fmt(o.breaks[n-2])}`:`${fmt(o.breaks[i-1])} – ${fmt(o.breaks[i])}`;
 const idx=[...Array(n).keys()].reverse(); // do maior para o menor
 let h=`<b>${esc(o.title)} (${esc(o.unit)})</b>`+(n===1?`<div><i style="background:${o.colors[0]}"></i>valores &gt; 0 (${cnt[0]})</div>`:idx.map(i=>`<div><i style="background:${o.colors[i]}"></i>${lab(i)} <span class="u">(${cnt[i]})</span></div>`).join(''));
 if(z)h+=`<div><i style="background:var(--zero)"></i>zero <span class="u">(${z})</span></div>`;if(nd)h+=`<div><i style="background:var(--nd)"></i>sem dado na fonte <span class="u">(${nd})</span></div>`;
 if(out&&o.showOut)h+=`<div><i style="background:var(--out)"></i>fora do recorte <span class="u">(${out})</span></div>`;
 if(o.hatch)h+=`<div><i style="background:repeating-linear-gradient(45deg,var(--ink) 0 1.5px,transparent 1.5px 5px)"></i>hachura: ${esc(o.hatchLabel)} <span class="u">(${[...o.hatch].filter(c=>o.inSet.has(c)).length})</span></div>`;
 if(PTS_SEL.size&&!o.pts&&!o.noPtsLeg)h+=`<div style="margin-top:4px"><b>Arranjos citados nas entrevistas</b></div>`+Object.entries(PCL).map(([k,c])=>`<div><i style="background:${c};border-radius:50%;width:13px"></i>classe ${k} · ${PCD[k].toLowerCase()}</div>`).join('')+`<div><i style="background:var(--bg);border:2.5px solid var(--mut);border-radius:50%;width:13px"></i>ponto em região aproximada</div>`;
 return h}
const flabel=fs=>fs.map(f=>V[f.v].u==='1 = sim'&&(f.op==='>='&&f.x===1||f.op==='>'&&f.x===0)?`${V[f.v].l}: sim`:`${V[f.v].l}${f.ag?' — '+AG[f.ag]:''} ${OPS[f.op]} ${fmt(f.x)} ${V[f.v].u}`).join(' e ');

// ---------- métrica automática recorte × hachura ----------
function hatchMetric(cods,inSet,hatch,hlab){if(!hatch)return'';const Y=cods.filter(c=>hatch.has(c)).length,X=inSet.size,A=cods.filter(c=>inSet.has(c)&&hatch.has(c)).length;
 return `<div class="hm"><div class="hmt"><b>Recorte × hachura</b><span>${esc(hlab||'')}</span></div><div class="hmg">
 <div><span>Recorte</span><b>${nf0.format(X)}</b></div><div><span>Hachura</span><b>${nf0.format(Y)}</b></div>
 <div class="hmA"><span>Coincidência (nos dois)</span><b>${nf0.format(A)}</b><em>${pc(A,X)} do recorte · ${pc(A,Y)} da hachura</em></div>
 <div><span>Só no recorte</span><b>${nf0.format(X-A)}</b></div><div><span>Só na hachura</span><b>${nf0.format(Y-A)}</b><em>fora do mapa</em></div></div></div>`}

// ---------- construtor de mapas ----------
let MBID=0;
const legendCtl=()=>`<label>Classificação <select data-k="m">${Object.entries(METH).map(([k,l])=>opt(k,l,k==='q5')).join('')}</select></label>
 <label data-fx hidden>Limites (separados por ;) <input type="text" data-k="fx" placeholder="10; 50; 100"></label>
 <label>Paleta <select data-k="p">${Object.entries(PAL).map(([k,[l]])=>opt(k,l,k==='lr')).join('')}</select></label>`;
function MapBuilder(el,{keys,filterKeys,agSel,geoAgg}){
 const id=++MBID,st={rc:null,v:'',norm:'abs',m:'q5',fx:'',p:'lr',only:true,h:false};
 el.innerHTML=`<div class="mb"><div class="ctl">
 <div class="box b1"><div class="bh"><span class="n">1</span>Recorte de municípios<button class="clr" data-clr="1">Limpar</button></div>
  <div class="chk"><label><input type="radio" name="rc${id}" value="todos"> Todos</label><label><input type="radio" name="rc${id}" value="sel"> Seleção por condições</label><label><input type="radio" name="rc${id}" value="mun"> Escolher municípios</label></div>
  <div data-f hidden></div><div data-mp hidden></div></div>
 <div class="box b2 off" data-b="2"><div class="bh"><span class="n">2</span>Variável e unidade<button class="clr" data-clr="2">Limpar</button></div>
  <p class="hint" data-hint>Escolha o recorte primeiro.</p>
  <div data-c hidden class="ctl"><label>Variável <select data-k="v"><option value="">Escolha uma variável…</option>${varOptions(keys,'')}</select></label>
  <label>Normalização <select data-k="norm">${opt('abs','Valor absoluto')}${opt('estab','Por estabelecimento (Censo 2017)')}${opt('km2','Por km² (área do município)')}</select></label></div></div>
 <div class="box b3 off" data-b="3"><div class="bh"><span class="n">3</span>Legenda<button class="clr" data-clr="3">Limpar</button></div>
  <p class="hint" data-hint>Escolha a variável primeiro.</p>
  <div data-c hidden class="ctl">${legendCtl()}<label class="chk"><label><input type="checkbox" data-k="only" checked> Classes calculadas só no recorte</label></label></div></div>
 <div class="box b4 off" data-b="4"><div class="bh"><span class="n">4</span>Hachura<button class="clr" data-clr="4" hidden>Remover</button></div>
  <button class="btn add" data-addh disabled>+ Adicionar variável secundária?</button><div data-h hidden></div></div>
 <div class="fr"><button class="clr" data-clr="all" style="--bc:var(--ink)">Limpar tudo</button><button class="btn" data-cp>Copiar visão (JSON)</button><button class="btn" data-csv>Copiar tabela (CSV)</button></div><pre data-j hidden></pre></div>
 <div><div class="map" data-map></div><div class="leg" data-leg></div><div data-hm></div><h3 data-th></h3><div class="scroll tall"><table data-t></table></div></div></div>`;
 const q=s=>el.querySelector(s),render=()=>api.render();
 const fl=FilterList(q('[data-f]'),filterKeys,render,'Municípios que atendem a todas as condições:'),mp=MunPicker(q('[data-mp]'),render);
 const hl=FilterList(q('[data-h]'),filterKeys,render,'Municípios com esta característica recebem hachura:',true);hl.set([{v:'pronafb',ag:'',op:'>',x:30}]);hl.on=false;
 const box=n=>q(`[data-b="${n}"]`);
 const steps=()=>{const open2=!!st.rc,open3=open2&&!!st.v;
  for(const[n,o]of[[2,open2],[3,open3],[4,open3]]){const b=box(n);b.classList.toggle('off',!o);const c=b.querySelector('[data-c]'),h=b.querySelector('[data-hint]');if(c)c.hidden=!o;if(h)h.hidden=o}
  q('[data-addh]').disabled=!open3;q('[data-addh]').hidden=st.h;q('[data-h]').hidden=!st.h;q('[data-clr="4"]').hidden=!st.h;
  q('[data-f]').hidden=st.rc!=='sel';q('[data-mp]').hidden=st.rc!=='mun';q('[data-k=norm]').disabled=!st.v||!V[st.v].ext;q('[data-fx]').hidden=st.m!=='fx'};
 const resetLeg=()=>{st.m='q5';st.fx='';st.p='lr';st.only=true;q('[data-k=m]').value='q5';q('[data-k=fx]').value='';q('[data-k=p]').value='lr';q('[data-k=only]').checked=true};
 const clear=n=>{if(n==='1'||n==='all'){st.rc=null;el.querySelectorAll(`[name=rc${id}]`).forEach(x=>x.checked=false);fl.set([]);mp.set([])}
  if(n==='2'||n==='all'){st.v='';st.norm='abs';q('[data-k=v]').value='';q('[data-k=norm]').value='abs'}
  if(n==='3'||n==='all')resetLeg();
  if(n==='4'||n==='all'){st.h=false;hl.on=false}steps();render()};
 el.addEventListener('click',e=>{const c=e.target.dataset.clr;if(c)clear(c);if(e.target.dataset.addh!=null){st.h=true;hl.on=true;steps();render()}});
 el.addEventListener('change',e=>{if(e.target.name===`rc${id}`){st.rc=e.target.value;if(st.rc==='sel'&&!fl.get().length&&!q('[data-f] [data-i]'))fl.set([{v:filterKeys[0],ag:'',op:'>',x:null}]);steps();render();return}
  const k=e.target.dataset.k;if(!k||!(k in st)||e.target.closest('[data-f],[data-h]'))return;st[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;
  if(k==='v'&&!(st.v&&V[st.v].ext)){st.norm='abs';q('[data-k=norm]').value='abs'}steps();render()});
 q('[data-k=fx]').addEventListener('input',e=>{st.fx=e.target.value;render()});
 let last=[];
 const api={render(){
  const cods=universe(),fs=st.rc==='sel'?fl.get():[],inSet=new Set(st.rc==='mun'?cods.filter(c=>mp.get().has(c)):st.rc?cods.filter(c=>passes(c,fs)):cods);
  if(!st.v){const o={cods,inSet,showOut:true,blank:true,vals:new Map(),title:st.rc?'Recorte de municípios':'Mapa em branco — comece pelo recorte'};drawMap(q('[data-map]'),o);q('[data-leg]').innerHTML=legendHTML(o);q('[data-hm]').innerHTML='';
   q('[data-th]').textContent=st.rc?`${inSet.size} municípios no recorte${st.rc==='mun'?' (escolhidos)':fs.length?': '+flabel(fs):''}`:'';q('[data-t]').innerHTML='';last=[];api.view={recorte:st.rc,filtros_municipio:fl.json(),municipios_escolhidos:st.rc==='mun'?mp.json():[]};return}
  const v=V[st.v],ag=v.ag?agSel():'',g=v.geo?geoAgg():null;
  let unit=v.u;const vals=new Map();
  for(const c of cods){let x=val(c,st.v,ag,g?g.by:null);
   if(x!=null&&st.norm==='estab'){const e=RM.get(c).ca_estabelecimentos;x=e?x/e*(v.u==='R$ mi'?1000:1):null}
   if(x!=null&&st.norm==='km2'){const a=AREA.get(c);x=a?x/a:null}vals.set(c,x)}
  if(st.norm==='estab')unit=(v.u==='R$ mi'?'R$ mil':v.u)+' por estab.';if(st.norm==='km2')unit=v.u+'/km²';
  const base=(st.only?cods.filter(c=>inSet.has(c)):cods).map(c=>vals.get(c)),breaks=breaksFor(base,st.m,st.fx),colors=ramp(st.p,breaks.length+1);
  const hs=hl.get(),hatch=hs.length?new Set(cods.filter(c=>passes(c,hs))):null;
  const title=v.l+(ag?' — '+AG[ag]:'')+(v.ag==='need'&&!ag?' (escolha um agrupamento no topo da aba)':'');
  const o={cods,inSet,showOut:true,vals,breaks,colors,hatch,hatchLabel:flabel(hs),unit,title};
  drawMap(q('[data-map]'),o);q('[data-leg]').innerHTML=legendHTML(o);q('[data-hm]').innerHTML=hatchMetric(cods,inSet,hatch,flabel(hs));
  last=cods.filter(c=>inSet.has(c)).map(c=>[c,vals.get(c)]).sort((a,b)=>(b[1]??-1e18)-(a[1]??-1e18));
  q('[data-th]').textContent=`${inSet.size} municípios no recorte${fs.length?': '+flabel(fs):''} — do maior para o menor`;
  q('[data-t]').innerHTML=`<thead><tr><th>Município</th><th>UF</th><th>${esc(title)} (${esc(unit)})</th>${hatch?'<th>Hachura</th>':''}</tr></thead><tbody>`+last.slice(0,200).map(([c,x])=>{const r=RM.get(c);return`<tr><td>${esc(r.municipio)}</td><td>${r.uf}</td><td>${fmt(x)}</td>${hatch?`<td>${hatch.has(c)?'sim':''}</td>`:''}</tr>`}).join('')+'</tbody>';
  api.view={recorte:st.rc,filtros_municipio:fl.json(),municipios_escolhidos:st.rc==='mun'?mp.json():[],variavel:st.v,agrupamento:ag||null,normalizacao:st.norm,legenda:st.m,limites_fixos:st.m==='fx'?st.fx:null,paleta:st.p,classes_so_recorte:st.only,uf:UF||null,hachura:hl.json(),limites_calculados:breaks};
 },view:null};
 q('[data-cp]').onclick=()=>{const t=JSON.stringify(api.view,null,1);q('[data-j]').hidden=false;q('[data-j]').textContent=t;navigator.clipboard?.writeText(t).catch(()=>{})};
 q('[data-csv]').onclick=()=>{const t='codmun;municipio;uf;valor\n'+last.map(([c,x])=>{const r=RM.get(c);return`${c};${r.municipio};${r.uf};${x==null?'':String(x).replace('.',',')}`}).join('\n');q('[data-j]').hidden=false;q('[data-j]').textContent=t;navigator.clipboard?.writeText(t).catch(()=>{})};
 new ResizeObserver(()=>{if(el.offsetParent)render()}).observe(q('[data-map]'));
 steps();return api;
}

// ---------- abas 1 e 2 ----------
const sel=()=>UF?R.filter(r=>r.uf===UF):R;
const agKeys=p=>Object.keys(R[0]).filter(k=>k.startsWith(p)).map(k=>k.replace(p,'').replace(/_vol_rs$|_rs$/,''));
function ibge(){
 const rs=sel(),ag=$('ag-ibge').value,vbpT=S(rs,'pr_agropecuaria_rs'),key=ag?prA(ag):'pr_agropecuaria_rs',vbp=S(rs,key);
 $('k-ibge').innerHTML=kpi(brl(vbp),ag?'VBP — '+AG[ag]:'Valor da produção agropecuária')+(ag?kpi(pc(vbp,vbpT),'do VBP agropecuário'):kpi(pc(S(rs,'pr_agricola_rs'),vbpT),'Agricultura e extrativismo')+kpi(pc(S(rs,'pr_pecuaria_rs'),vbpT),'Pecuária'))+kpi(nf0.format(rs.filter(r=>(r[key]||0)>0).length),'Municípios com produção');
 $('pecmed').textContent=pc(S(rs,'pr_pec_medido_rs'),S(rs,'pr_pecuaria_rs'));
 const comp=agKeys('pr_ag_').map(k=>[k,S(rs,prA(k))]).sort((a,b)=>b[1]-a[1]),mx=comp[0][1];
 $('h-comp').textContent=`${AG[comp[0][0]]}, ${AG[comp[1][0]].toLowerCase()} e ${AG[comp[2][0]].toLowerCase()} somam ${pc(comp[0][1]+comp[1][1]+comp[2][1],vbpT)} da produção`;
 $('comp').innerHTML=comp.map(([k,v])=>bar(AG[k],100*v/mx,pc(v,vbpT),COL[k],ag&&k!==ag)).join('');
 const top=[...rs].sort((a,b)=>(b[key]||0)-(a[key]||0)),t15=top.slice(0,15),t10=S(top.slice(0,10),key);
 $('h-conc').textContent=`Os 10 maiores municípios concentram ${pc(t10,vbp)} da produção${ag?' de '+AG[ag].toLowerCase():''}${UF?' na UF':''}`;
 $('conc').innerHTML=t15.map(r=>bar(r.municipio+' ('+r.uf+')',100*(r[key]||0)/(t15[0][key]||1),brl(r[key]||0))).join('');
 const ks=agKeys('pr_ag_');$('leg-uf').innerHTML=ks.map(k=>`<span style="--c:${COL[k]}">${AG[k]}</span>`).join('');
 $('ufmix').innerHTML=UFS.map(u=>{const ru=R.filter(r=>r.uf===u),t=S(ru,'pr_agropecuaria_rs');return `<div class="row"${UF&&u!==UF?' style="opacity:.35"':''}><span>${u}</span><div class="track">${ks.map(k=>`<i title="${AG[k]}: ${pc(S(ru,prA(k)),t)}" style="width:${100*S(ru,prA(k))/t}%;background:${COL[k]};${ag&&k!==ag?'opacity:.2':''}"></i>`).join('')}</div><span class="v">${brl(t)}</span></div>`}).join('');
 const w=(ru,k)=>{let a=0,b=0;for(const r of ru)if(r[k]!=null&&r.ca_estabelecimentos){a+=r[k]*r.ca_estabelecimentos;b+=r.ca_estabelecimentos}return b?nf.format(a/b)+'%':'—'};
 const line=(lab,ru,c)=>`<tr${c}><td>${lab}</td><td>${nf0.format(S(ru,'ca_estabelecimentos'))}</td><td>${pc(S(ru,'ca_af_estab'),S(ru,'ca_estabelecimentos'))}</td><td>${pc(S(ru,'ca_pronafb_estab'),S(ru,'ca_estabelecimentos'))}</td><td>${w(ru,'ca_estab_ate20ha_pct')}</td><td>${w(ru,'ca_ater_pct')}</td><td>${w(ru,'ca_prod_fem_pct')}</td><td>${w(ru,'ca_prod_negra_pct')}</td><td>${w(ru,'ca_prod_ate25_pct')}</td></tr>`;
 $('censo').innerHTML='<thead><tr><th>UF</th><th>Estabelecimentos</th><th>Agric. familiar</th><th>Pronaf B</th><th>Até 20 ha</th><th>Recebeu ATER</th><th>Dirigente mulher</th><th>Preto ou pardo</th><th>Menos de 25 anos</th></tr></thead><tbody>'+UFS.map(u=>line(u,R.filter(r=>r.uf===u),u===UF?' class="sel"':'')).join('')+line('Caatinga',R,' class="sel"')+'</tbody>';
}
function sicor(){
 const rs=sel(),ag=$('ag-sicor').value,volT=S(rs,'cr_volume_rs'),vol=ag?S(rs,crA(ag)):volT,ct=S(rs,'cr_contratos'),vbp=ag?S(rs,prA(ag)):S(rs,'pr_agropecuaria_rs');
 $('k-sicor').innerHTML=kpi(brl(vol),ag?'Crédito — '+AG[ag]:'Crédito rural contratado')+(ag?kpi(pc(vol,volT),'do crédito total'):kpi(nf0.format(ct),'Contratos')+kpi(brl(volT/ct),'Ticket médio')+kpi(pc(S(rs,'cr_pronaf_volume_rs'),volT),'Volume no Pronaf')+kpi(pc(S(rs,'cr_pronafb_volume_rs'),volT),'Volume no Pronaf B')+kpi(pc(S(rs,'cr_investimento_rs'),volT),'Investimento'))+kpi(vbp?nf.format(100*vol/vbp)+' centavos':'—','Crédito por R$ 1 produzido');
 const keys=[...new Set([...agKeys('cr_ag_'),...agKeys('pr_ag_')])],vbT=S(rs,'pr_agropecuaria_rs');
 const d=keys.map(k=>({k,c:100*S(rs,crA(k))/volT,p:100*S(rs,prA(k))/vbT})).sort((a,b)=>b.c-a.c),m=Math.max(...d.map(x=>Math.max(x.c,x.p)));
 const big=d.reduce((a,x)=>x.c-x.p>a.c-a.p?x:a),low=d.reduce((a,x)=>x.p-x.c>a.p-a.c?x:a);
 $('h-cad').textContent=`${AG[big.k]}: ${nf.format(big.c)}% do crédito e ${nf.format(big.p)}% da produção; ${AG[low.k].toLowerCase()}: ${nf.format(low.c)}% e ${nf.format(low.p)}%`;
 $('cad').innerHTML=d.map(x=>`<div class="row pair"${ag&&x.k!==ag?' style="opacity:.35"':''}><span>${AG[x.k]}</span><div><div class="track"><i style="width:${100*x.c/m}%;background:var(--acc)"></i></div><div class="track"><i style="width:${100*x.p/m}%;background:var(--main)"></i></div></div><span class="v">${nf.format(x.c)}% · ${nf.format(x.p)}%</span></div>`).join('');
 const L=['cr_pronaf_b_vol_rs','cr_pronaf_outros_vol_rs','cr_fora_pronaf_vol_rs'],LC=['var(--acc)','var(--main)','#9aa79f'];
 $('linhas').innerHTML=UFS.map(u=>{const ru=R.filter(r=>r.uf===u),t=L.reduce((a,k)=>a+S(ru,k),0);return `<div class="row"${UF&&u!==UF?' style="opacity:.35"':''}><span>${u}</span><div class="track">${L.map((k,i)=>`<i style="width:${100*S(ru,k)/t}%;background:${LC[i]}"></i>`).join('')}</div><span class="v">${pc(S(ru,L[0]),t)} B</span></div>`}).join('');
 $('cob').textContent=pc(L.reduce((a,k)=>a+S(rs,k),0),volT);
 const fv=S(rs,'cr_fem_volume_rs'),fc=S(rs,'cr_fem_contratos'),pv=S(rs,'cr_pf_volume_rs'),pcn=S(rs,'cr_pf_contratos');
 $('h-incl').textContent=`Mulheres fazem ${pc(fc,pcn)} dos contratos e recebem ${pc(fv,pv)} do volume`;
 $('k-incl').innerHTML=kpi(pc(fc,pcn),'Contratos de mulheres')+kpi(pc(fv,pv),'Volume de mulheres')+kpi(brl(fv/fc),'Ticket médio, mulheres')+kpi(brl((pv-fv)/(pcn-fc)),'Ticket médio, homens')+kpi(pc(S(rs,'cr_trad_volume_rs'),pv),'Volume de povos tradicionais');
}

// ---------- aba 3 ----------
let geoF,geoAgg;
const T4=[['Alagoas',1321078,1.5],['Bahia',35135735,40.7],['Ceará',14886858,17.3],['Minas Gerais',3260954,3.8],['Paraíba',5235875,6.1],['Pernambuco',8258865,9.6],['Piauí',11873378,13.8],['Rio Grande do Norte',5074649,5.9],['Sergipe',1213721,1.4]];
const T7C=[['Vegetação nativa','#1F8D49'],['Pastagem','#EDDE8E'],['Agricultura','#E974ED'],['Mosaico de usos','#FFEFC3'],['Não vegetado','#bdbdbd'],['Massa d’água','#2f6fb0']];
const T7=[['Alagoas',340311,930423,6696,19256,11440,12949],['Bahia',21056124,11139103,416753,1768315,299026,456393],['Ceará',10071953,3194065,576690,538910,264930,240317],['Minas Gerais',1634534,1476670,71916,31617,22685,23538],['Paraíba',3010055,1996858,19989,104138,57685,47149],['Pernambuco',5107962,2611486,174316,165352,100206,99536],['Piauí',9894872,1476507,125757,258302,88006,29938],['Rio Grande do Norte',2722478,1461214,407525,257994,113684,111757],['Sergipe',277809,817535,92248,7667,9084,9383]];
const TIPC=['#1a5e34','#2f7d4a','#4f9a63','#7cb88a','#c4761a','#e0a35a','#2b5f93','#6f9cc8'];
let pieM='n',arrfM='area';
function bioma(){
 const s4=[...T4].sort((a,b)=>b[1]-a[1]);$('t4').innerHTML=s4.map(([u,a,p])=>bar(u,100*a/s4[0][1],`${nf.format(p)}% · ${nf.format(a/1e6)} mi ha`)).join('');
 $('t7bars').innerHTML=[...T7].sort((a,b)=>b.slice(1).reduce((x,y)=>x+y)-a.slice(1).reduce((x,y)=>x+y)).map(r=>{const t=r.slice(1).reduce((x,y)=>x+y);return `<div class="row"><span>${r[0]}</span><div class="track">${r.slice(1).map((v,i)=>`<i title="${T7C[i][0]}: ${nf0.format(v)} ha (${pc(v,t)})" style="width:${100*v/t}%;background:${T7C[i][1]}"></i>`).join('')}</div><span class="v">${pc(r[2],t)} pasto</span></div>`}).join('');
 const tot=T7C.map((_,i)=>T7.reduce((a,r)=>a+r[i+1],0)),G=tot.reduce((a,b)=>a+b);
 $('t7').innerHTML='<thead><tr><th>UF</th>'+T7C.map(c=>`<th>${c[0]}</th>`).join('')+'<th>Total</th></tr></thead><tbody>'+T7.map(r=>`<tr><td>${r[0]}</td>${r.slice(1).map(v=>`<td>${nf0.format(v)}</td>`).join('')}<td>${nf0.format(r.slice(1).reduce((a,b)=>a+b))}</td></tr>`).join('')+`<tr class="sel"><td>Total</td>${tot.map(v=>`<td>${nf0.format(v)}</td>`).join('')}<td>${nf0.format(G)}</td></tr></tbody>`;
}
function geo(){
 const fi=geoF.get(),cods=new Set(universe());geoAgg=aggImoveis(fi,null);const st=aggImoveis(fi,cods);
 const all={tip:new Set(IM.tip.keys()),ar:new Set([0,1,2,3,4,5]),rf:new Set([0,1,2,3,4]),uso:DEF_USO,degmin:null,apt:'t'},s0=aggImoveis(all,cods);
 const sum=a=>{let n=0,area=0,deg=0;for(const o of a.by.values()){n+=o.n;area+=o.area;deg+=o.deg}return{n,area,deg}},A=sum(s0),B=sum(st);
 const card=(l,k,u)=>`<div class="kc"><span class="l">${l}</span><b>${nf0.format(B[k])}${u}</b><div class="f">${UF||'Caatinga'} ${nf0.format(A[k])} → filtros <em>${pc(B[k],A[k])}</em></div></div>`;
 $('k-geo').innerHTML=card('Imóveis (CAR)','n','')+card('Área dos imóveis','area',' ha')+card('Área pot. degradada','deg',' ha')+`<div class="kc"><span class="l">% da área degradada</span><b>${pc(B.deg,B.area)}</b><div class="f">agricultura + pastagem + mosaico</div></div>`;
 const ff=fi,ch=[];const off=(set,n,labs,name)=>set.size<n?`<span class="chip" style="--bc:#c4761a">${name}: ${[...set].sort().map(i=>labs[i]).join(', ')||'nenhum'}</span>`:'';
 ch.push(off(ff.tip,8,IM.tip,'Tipologias'),off(ff.ar,6,IM.ar,'Aridez'),off(ff.rf,5,RFL.map(r=>r[0]),'Risco'));
 ff.up.forEach((x,i)=>{if(x)ch.push(`<span class="chip" style="--bc:#c4761a">${USOS[i][1]} ${x.op==='>='?'≥':'≤'} ${fmt(x.x)}% do imóvel</span>`)});
 if(ff.degmin!=null)ch.push(`<span class="chip" style="--bc:#c4761a">Degradada ≥ ${fmt(ff.degmin)} ha</span>`);
 if(ff.apt!=='t')ch.push(`<span class="chip" style="--bc:#c4761a">${ff.apt==='s'?'Só elegíveis':'Só não elegíveis'}</span>`);
 $('chips-geo').innerHTML=ch.join('')||'<span class="hint">Sem filtros de imóvel: todos os imóveis.</span>';
 tipUsoTable($('tip-geo'),st.tip);pie(st.tip);usoBlock(st);
 const isA=arrfM==='area',un=isA?' ha':'';$('ar-t').textContent=(isA?'Área':'Nº de CAR')+' por classe de aridez';$('rf-t').textContent=(isA?'Área':'Nº de CAR')+' por risco fundiário';
 const ar=isA?st.ar:st.arN,am=Math.max(...ar,1),AC=['#b5543a','#b5543a','#8a8f8c','#8a8f8c','#3d6e8f','#3d6e8f'],at=ar.reduce((a,b)=>a+b,0);$('ar-geo').innerHTML=ARL.map((l,i)=>bar(l,100*ar[i]/am,`${nf0.format(ar[i])}${un} · ${pc(ar[i],at)}`,AC[i])).join('');
 const rf=isA?st.rf:st.rfN,rm=Math.max(...rf,1),rt=rf.reduce((a,b)=>a+b,0);$('rf-geo').innerHTML=RFL.map(([l,d],i)=>bar(`${l} (${d})`,100*rf[i]/rm,`${nf0.format(rf[i])}${un} · ${pc(rf[i],rt)}`)).join('');
}
function tipUsoTable(el,t){const add=(a,x)=>({n:a.n+x.n,area:a.area+x.area,u:a.u.map((v,i)=>v+x.u[i])}),Z={n:0,area:0,u:z4()},T=t.reduce(add,Z);
 const tr=(l,x,c='',st='')=>`<tr${c}${st}><td>${l}</td><td>${nf0.format(x.n)}</td><td>${nf0.format(x.area)}</td>${x.u.map(v=>`<td>${nf0.format(v)}</td>`).join('')}</tr>`;
 const CL={af:'#4f6b55',hib:'#c4761a',eco:'#3d6e8f'};
 el.innerHTML=`<thead><tr><th>Tipologia</th><th>Imóveis</th><th>Área (ha)</th>${USOS.map(([k,l,col])=>`<th><span class="dot" style="--bc:${col}"></span>${l} (ha)</th>`).join('')}</tr></thead><tbody>`+
  TIPG.map(([k,l,ix])=>tr(`<span class="dot"></span>Subtotal ${l}`,ix.reduce((a,i)=>add(a,t[i]),Z),' class="gt"',` style="--bc:${CL[k]}"`)+ix.map(i=>tr('&nbsp;&nbsp;&nbsp;&nbsp;'+IM.tip[i],t[i])).join('')).join('')+tr('Total',T,' class="sel"')+'</tbody>'}
function pie(t){const v=t.map(x=>pieM==='n'?x.n:x.area),T=v.reduce((a,b)=>a+b,0)||1;let a0=-Math.PI/2,g='';
 v.forEach((x,i)=>{const a1=a0+2*Math.PI*x/T,lg=a1-a0>Math.PI?1:0,p=(a)=>`${(100*Math.cos(a)).toFixed(2)},${(100*Math.sin(a)).toFixed(2)}`;if(x>0)g+=x>=T?`<circle r="100" fill="${TIPC[i]}"/>`:`<path d="M0,0L${p(a0)}A100,100 0 ${lg} 1 ${p(a1)}Z" fill="${TIPC[i]}" stroke="var(--bg)" stroke-width="1"><title>${IM.tip[i]}: ${pc(x,T)}</title></path>`;a0=a1});
 $('pie-geo').innerHTML=g;$('pie-leg').innerHTML=IM.tip.map((l,i)=>`<div><i style="background:${TIPC[i]}"></i>${l} <span class="u">${pc(v[i],T)}</span></div>`).join('')}
// pop-ups com figuras do Relatório 2
const FIG={tip:{t:'Classificação dos imóveis por tipologia',cap:'Figura 45. Árvore de classificação dos imóveis (Relatório 2, p. 79). Cada cadastro recebe uma só tipologia: a do primeiro critério atendido.',img:'assets/fig45_arvore_tipologia.png',dl:'assets/fig46_mapa_tipologia.jpg',dlt:'Baixar Figura 46 (mapa do CAR por tipologia)'},
 ar2:{t:'Classes de dinâmica da aridez',cap:'Diagrama das classes A–F (a partir dos Quadros 4 e 5 e das Tabelas 14 e 15 do Relatório 2).',img:'assets/diagrama_dinamica_aridez.png',dl:'assets/diagrama_dinamica_aridez.png',dlt:'Baixar diagrama'},
 ar:{t:'Dinâmica da aridez e ASD',cap:'Figura 51. Distribuição espacial das classes A–F de dinâmica da aridez e enquadramento climático como ASD no bioma Caatinga (Relatório 2, p. 107).',img:'assets/fig51_mapa_aridez.jpg',dl:'assets/fig51_mapa_aridez.jpg',dlt:'Baixar Figura 51'},
 rf:{t:'Classificação do risco fundiário',cap:'Figura 50. Árvore de classificação do risco fundiário (Relatório 2, p. 102).',img:'assets/fig50_arvore_risco.png',dl:'assets/fig50_arvore_risco.png',dlt:'Baixar Figura 50'},
 deg:{t:'Área potencialmente degradada',cap:'Árvore de classificação das áreas potencialmente degradadas (a partir do Quadro 3 e da Tabela 8 do Relatório 2). No BI: agricultura + pastagem + mosaico.',img:'assets/diagrama_areas_degradadas.png',dl:'assets/diagrama_areas_degradadas.png',dlt:'Baixar diagrama'}};
function openFig(k){const f=FIG[k];$('fig-t').textContent=f.t;$('fig-cap').textContent=f.cap;
 $('fig-body').innerHTML=f.html||`<img src="${f.img}" alt="${esc(f.cap)}">`;
 const im=$('fig-body').querySelector('img');if(im)im.onerror=()=>{$('fig-body').innerHTML=`<div class="ph-fig">A imagem desta figura entra quando o PDF do Relatório 2 for anexado.<br><b>${esc(f.cap)}</b></div>`};
 const dl=$('fig-dl');dl.hidden=!f.dl;if(f.dl){dl.href=f.dl;dl.textContent=f.dlt}
 $('fig-ov').hidden=false;$('fig-x').focus()}
const figClose=()=>{$('fig-ov').hidden=true;document.querySelector('.figm').classList.remove('full');$('fig-ov').classList.remove('fig-ov-full');$('fig-exp').textContent='Expandir'};
function tipTable(el,t,uso){const add=(a,x)=>({n:a.n+x.n,area:a.area+x.area,deg:a.deg+x.deg,elig:a.elig+x.elig,f:a.f.map((v,i)=>v+x.f[i])}),Z={n:0,area:0,deg:0,elig:0,f:z4()},T=t.reduce(add,Z);
 const us=[...uso].sort();
 const tr=(l,x,c='',st='')=>`<tr${c}${st}><td>${l}</td><td>${nf0.format(x.n)}</td><td>${nf0.format(x.area)}</td><td>${nf0.format(x.deg)}</td>${us.map(u=>`<td>${nf0.format(x.f[u])}</td>`).join('')}<td>${pc(x.deg,T.deg)}</td><td>${pc(x.deg,x.area)}</td><td>${nf0.format(x.elig)}</td></tr>`;
 const CL={af:'#4f6b55',hib:'#c4761a',eco:'#3d6e8f'};
 el.innerHTML=`<thead><tr><th>Tipologia</th><th>Imóveis</th><th>Área (ha)</th><th>Área pot. degradada (ha)</th>${us.map(u=>`<th>…em ${USOS[u][1].toLowerCase()}</th>`).join('')}<th>% do total degradado</th><th>% da área do grupo</th><th>Degradada em elegíveis (ha)</th></tr></thead><tbody>`+
  TIPG.map(([k,l,ix])=>tr(`<span class="dot"></span>Subtotal ${l}`,ix.reduce((a,i)=>add(a,t[i]),Z),' class="gt"',` style="--bc:${CL[k]}"`)+ix.map(i=>tr('&nbsp;&nbsp;&nbsp;&nbsp;'+IM.tip[i],t[i])).join('')).join('')+tr('Total',T,' class="sel"')+'</tbody>'}
function usoBlock(st){ // quadro de uso da terra
 const U=st.tip.reduce((a,x)=>a.map((v,i)=>v+x.u[i]),z4()),F=st.tip.reduce((a,x)=>a.map((v,i)=>v+x.f[i]),z4()),mx=Math.max(...U,1);
 $('uso-geo').innerHTML=USOS.map(([k,l,col],i)=>`<div class="row"><span><span class="dot" style="--bc:${col}"></span>${l}</span><div class="track"><i style="width:${100*F[i]/mx}%;background:#d73027"></i><i style="width:${100*(U[i]-F[i])/mx}%;background:${col}"></i></div><span class="v">${nf0.format(U[i])} ha · <b class="red">${pc(F[i],U[i])} degradada</b></span></div>`).join('');
 $('usog-geo').innerHTML=TIPG.map(([g,l,ix])=>{const u=ix.reduce((a,i)=>a.map((v,j)=>v+st.tip[i].u[j]),z4()),t=u.reduce((a,b)=>a+b,0)||1;
  return `<div class="row"><span>${l}</span><div class="track">${USOS.map(([k,lb,col],j)=>`<i title="${lb}: ${pc(u[j],t)}" style="width:${100*u[j]/t}%;background:${col}"></i>`).join('')}</div><span class="v">${pc(u[1],t)} pastagem</span></div>`}).join('');
}
// ---------- aba 4 ----------
let intU,intMP,intF,intH,intSt={m:'q5',p:'lr',fx:'',mv:'n',h:false};
const TIPGC={af:'#2f7d4a',hib:'#c4761a',eco:'#2b5f93'};
function compBars(t){ // barras de composição por tipologia, com os três agrupamentos
 const row=(k,lab,u)=>{const T=t.reduce((a,x)=>a+x[k],0);if(!T)return`<div class="cb"><div class="cbl">${lab}</div><p class="hint">Sem imóveis na seleção.</p></div>`;
  const seg=t.map((x,i)=>{const w=100*x[k]/T;return w<=0?'':`<i data-ti="${i}" style="width:${w}%;background:${TIPC[i]}">${w>=7?esc(IM.tip[i]):''}</i>`}).join('');
  const grp=TIPG.map(([g,gl,ix])=>{const v=ix.reduce((a,i)=>a+t[i][k],0),w=100*v/T;return w<=0?'':`<span style="width:${w}%;--gc:${TIPGC[g]}" title="${esc(gl)}: ${pc(v,T)}">${w>=12?esc(gl)+' '+pc(v,T):w>=5?pc(v,T):''}</span>`}).join('');
  return `<div class="cb"><div class="cbl">${lab} <em>${nf0.format(T)} ${u}</em></div><div class="cbg">${grp}</div><div class="cbb">${seg}</div></div>`};
 const med=TIPG.map(([g,gl,ix])=>{const n=ix.reduce((a,i)=>a+t[i].n,0),ar=ix.reduce((a,i)=>a+t[i].area,0),dg=ix.reduce((a,i)=>a+t[i].deg,0);
  return `<div style="--gc:${TIPGC[g]}"><b>${esc(gl)}</b><span>${n?fmt(ar/n)+' ha':'—'} <em>área média</em></span><span>${n?fmt(dg/n)+' ha':'—'} <em>degradada média</em></span></div>`}).join('');
 return `<div class="comp"><div class="comph"><b>Composição da seleção por tipologia</b><button class="info" data-fig="tip" type="button">ⓘ Como foi classificado</button></div>${row('n','Imóveis','imóveis')}${row('deg','Área pot. degradada','ha')}<div class="cbm">${med}</div><div class="cbtip" hidden></div></div>`}
function ptsDic(){if(!PTS_SEL.size)return'';const U=ptsU().filter(p=>PTS_SEL.has(p.id));
 return `<div class="pdic"><b>Pontos das entrevistas</b>${['A','B','C','D'].map(c=>{const n=U.filter(p=>p.classe===c).length;return`<div${n?'':' class="z"'}><i style="background:${PCL[c]}"></i><b>${c}</b><span>${PCD[c]}</span><em>${n}</em></div>`}).join('')}<div class="pdicn">○ contorno vazio = região aproximada</div></div>`}
function integ(){
 const cods=universe(),fs=intSt.rc==='sel'?intU.get():[],uni=new Set(intSt.rc==='mun'?cods.filter(c=>intMP.get().has(c)):cods.filter(c=>passes(c,fs))),fi=intF.get();
 const all={tip:new Set(IM.tip.keys()),ar:new Set([0,1,2,3,4,5]),rf:new Set([0,1,2,3,4]),uso:fi.uso,degmin:null,apt:'t'};
 const a0=aggImoveis(all,new Set(cods)),a1=aggImoveis(all,uni),agg=aggImoveis(fi,uni);
 const sum=a=>{let n=0,area=0,deg=0,m=0;for(const o of a.by.values()){n+=o.n;area+=o.area;deg+=o.deg;if(o.n>0)m++}return{n,area,deg,m}};
 const s0=sum(a0),s1=sum(a1),s2=sum(agg);s0.m=cods.length;s1.m=uni.size;
 const sh=(a,b)=>b?` <em>(${nf.format(100*a/b)}%)</em>`:'';
 const card=(l,k,u)=>`<div class="kc"><span class="l">${l}</span><b>${nf0.format(s2[k])}${u}</b><div class="f">${UF||'Caatinga'} ${nf0.format(s0[k])} → recorte ${nf0.format(s1[k])}${sh(s1[k],s0[k])} → filtros ${nf0.format(s2[k])}${sh(s2[k],s0[k])}</div></div>`;
 $('k-int').innerHTML=card('Municípios','m','')+card('Imóveis','n','')+card('Área dos imóveis','area',' ha')+card('Área pot. degradada','deg',' ha');
 $('comp-int').innerHTML=compBars(agg.tip);$('comp-int')._t=agg.tip;
 // impacto de cada condição do recorte (quantos municípios ela elimina sozinha)
 intU.impact(f=>{const k=cods.filter(c=>!passes(c,[f])).length;return `elimina ${nf0.format(k)}`});
 // etiquetas das condições ativas
 const ff=intF.get(),ch=[];
 if(intSt.rc==='mun')ch.push(`<span class="chip">${intMP.get().size} municípios escolhidos</span>`);if(intSt.rc==='sel')intU.rows().forEach((f,i)=>{if(f.x!=null&&f.x!==''&&isFinite(f.x))ch.push(`<span class="chip">${esc(flabel([f]))}<button data-rmf="${i}" aria-label="Remover">×</button></span>`)});
 const off=(set,n,labs,name)=>set.size<n?`<span class="chip" style="--bc:#c4761a">${name}: ${[...set].sort().map(i=>labs[i]).join(', ')||'nenhum'}</span>`:'';
 ch.push(off(ff.tip,8,IM.tip,'Tipologias'),off(ff.ar,6,IM.ar,'Aridez'),off(ff.rf,5,RFL.map(r=>r[0]),'Risco'));
 ff.up.forEach((x,i)=>{if(x)ch.push(`<span class="chip" style="--bc:#c4761a">${USOS[i][1]} ${x.op==='>='?'≥':'≤'} ${fmt(x.x)}% do imóvel</span>`)});
 if(ff.degmin!=null)ch.push(`<span class="chip" style="--bc:#c4761a">Degradada ≥ ${fmt(ff.degmin)} ha</span>`);
 if(ff.apt!=='t')ch.push(`<span class="chip" style="--bc:#c4761a">${ff.apt==='s'?'Só elegíveis':'Só não elegíveis'}</span>`);
 $('chips-int').innerHTML=ch.join('');
 // mapa único com alternância
 const vals=new Map();for(const c of uni){const o=agg.by.get(c);vals.set(c,o?(intSt.mv==='n'?o.n:o.deg):0)}
 const b=breaksFor([...vals.values()],intSt.m,intSt.fx),unit=intSt.mv==='n'?'n':'ha',title=intSt.mv==='n'?'Imóveis':'Área pot. degradada';
 const hs=intSt.h?intH.get():[],hatch=hs.length?new Set(cods.filter(c=>passes(c,hs))):null;
 const o={cods,inSet:uni,showOut:false,noPtsLeg:true,vals,breaks:b,colors:ramp(intSt.p,b.length+1),hatch,hatchLabel:flabel(hs),unit,title};
 drawMap($('m1'),o);$('l1').innerHTML=legendHTML(o);$('pdic-int').innerHTML=ptsDic();$('hm-int').innerHTML=hatchMetric(cods,uni,hatch,flabel(hs));
 tipTable($('tip-int'),agg.tip,agg.uso);
 intSt.view={uf:UF||null,universo_municipios:intSt.rc==='mun'?[]:intU.json(),municipios_escolhidos:intSt.rc==='mun'?intMP.json():[],filtros_imovel:intF.json(),hachura:intSt.h?intH.json():[],mapa:intSt.mv,legenda:intSt.m,limites_fixos:intSt.m==='fx'?intSt.fx:null,paleta:intSt.p};
}

// ---------- aba 4, seção 5: APLs × pontos das entrevistas ----------
// RASCUNHO de correspondência setor do APL → pontos das entrevistas. p = cadeia principal do ponto; c = cadeia citada entre outras. Pedro revisa.
const CORR={apicultura:{13:'p',4:'c',6:'c'},caprinovinocultura:{12:'p',16:'p',4:'c'},bovinocultura:{17:'p'},fruticultura:{1:'p',4:'c',6:'c'},agricultura:{3:'p',8:'p',14:'p',21:'p',4:'c',18:'c'},textil:{15:'p',14:'c'},avicultura:{},pesca:{},mineral:{},turismo:{},outros:{}};
const RELT={p:'cadeia principal',c:'cadeia citada',e:'escolhido'};
let aplSt={sel:null,open:new Set(),q:'',off:new Set(),cor:'so',pp:{cad:true,polo:true,out:false},outSel:new Set(),oq:'',pc:'df'};
const CATP=['#1b9e77','#d95f02','#7570b3','#e7298a','#66a61e','#e6ab02','#a6761d','#1f78b4','#b2df8a','#fb9a99'];
function aplTree(inUF){ // seleção como na tipologia: setor (agrupamento) com os APLs isolados dentro, com busca
 const n=norm(aplSt.q),by=new Map();for(const a of inUF){if(!by.has(a.id))by.set(a.id,{id:a.id,n:a.n,s:a.s,cp:a.cp,m:0});by.get(a.id).m++}
 return APLG.map(([k,l,c])=>{const it=[...by.values()].filter(a=>a.s===k).sort((a,b)=>a.n.localeCompare(b.n));if(!it.length)return'';
  const vis=it.filter(a=>!n||norm(a.n+' '+(a.cp||'')+' '+l).includes(n));if(n&&!vis.length)return'';
  const ns=it.filter(a=>aplSt.sel.has(a.id)).length,op=aplSt.open.has(k)||!!n;
  return `<div class="atg"><div class="atgh"><button class="atx" data-ag="${k}" aria-expanded="${op}" aria-label="Abrir ${esc(l)}">${op?'▾':'▸'}</button><label><input type="checkbox" data-as="${k}"${ns===it.length?' checked':''}${ns&&ns<it.length?' data-ind':''}> <i style="background:${c}"></i><b>${esc(l)}</b> <em>${ns?ns+' de ':''}${it.length} APL${it.length===1?'':'s'}</em></label></div>`+
   (op?`<div class="atgl">${vis.map(a=>`<label><input type="checkbox" data-ai="${a.id}"${aplSt.sel.has(a.id)?' checked':''}> ${esc(a.n)} <em>${a.m} mun.${a.cp?' · polo: '+esc(a.cp):''}</em></label>`).join('')}</div>`:'')+'</div>'}).join('')||'<p class="hint">Nenhum APL com esse nome.</p>'}
function aplCmp(){const el=$('apl-cmp');if(!el||!APL.length)return;const cods=universe(),cs=new Set(cods);
 const inUF=APL.filter(a=>cs.has(a.c));
 if(!aplSt.sel){aplSt.sel=new Set(inUF.filter(a=>a.s==='apicultura').map(a=>a.id));aplSt.open.add('apicultura')}
 const selA=[...new Map(inUF.filter(a=>aplSt.sel.has(a.id)).map(a=>[a.id,a])).values()],mset=new Set(inUF.filter(a=>aplSt.sel.has(a.id)).map(a=>a.c));
 const setSel=[...new Set(selA.map(a=>a.s))],SG=APLG.filter(g=>setSel.includes(g[0]));
 const polos=new Map();if(aplSt.pp.polo)for(const a of selA)if(a.cpc){const t=polos.get(a.cpc);polos.set(a.cpc,(t?t+'; ':'')+a.n)}
 const semPolo=selA.filter(a=>!a.cpc).length;
 const rel={};for(const g of setSel)for(const[i,r]of Object.entries(CORR[g]||{}))if(rel[i]!=='p')rel[i]=r;
 if(!aplSt.pp.cad)for(const k of Object.keys(rel))delete rel[k];
 if(aplSt.pp.out)for(const i of aplSt.outSel)if(!rel[i])rel[i]='e';
 const ORD={p:0,c:1,e:2},ids=Object.keys(rel).map(Number).sort((a,b)=>ORD[rel[a]]-ORD[rel[b]]||a-b);
 const locsOf=i=>PTS.filter(p=>p.id===i&&cs.has(p.codmun));
 const rows=ids.map(i=>{const L=locsOf(i),d=L.filter(p=>mset.has(p.codmun)).length,p0=PTS.find(p=>p.id===i)||PTSALL.find(p=>p.id===i);return{i,r:rel[i],org:p0?p0.org:'#'+i,L,d,f:L.length-d}});
 const ON=rows.filter(r=>!aplSt.off.has(r.i)),nl=ON.reduce((a,r)=>a+r.L.length,0),nd=ON.reduce((a,r)=>a+r.d,0),nf=nl-nd,npts=ON.filter(r=>r.L.length).length;
 const allOf=k=>new Set(inUF.filter(a=>a.s===k).map(a=>a.id)),full=SG.length===1&&[...allOf(SG[0][0])].every(i=>aplSt.sel.has(i))&&selA.length===allOf(SG[0][0]).size;
 const nomeSel=!selA.length?'Nenhum APL escolhido':full?'APLs de '+SG[0][1].toLowerCase():selA.length===1?selA[0].n:`${selA.length} APLs escolhidos`;
 const corS=SG.length===1?SG[0][2]:'#7a5a8c';
 if(!el.dataset.ok){el.dataset.ok=1;el.innerHTML=`<div class="aplq"><div><div class="box b1"><div class="bh"><span class="n">1</span>Recorte: APLs<button class="clr" data-aclr>Limpar</button></div><p class="hint">Marque um setor inteiro (agrupamento) ou abra o setor ▸ e marque APLs isolados, como na tipologia.</p><input type="search" data-aq placeholder="Buscar APL, setor ou cidade polo: mel, Seridó, Picos…" aria-label="Buscar APL"><div class="atree" data-at></div></div>
  <div class="box b2" style="margin-top:12px"><div class="bh"><span class="n">2</span>Pontos no mapa</div><div class="ppo">
   <label><input type="checkbox" data-pp="cad" checked> <b>Pontos das entrevistas da mesma cadeia</b><em>Ligados aos setores marcados pela correspondência setor → pontos (rascunho). Entram na tabela e na conta dentro/fora.</em></label>
   <label><input type="checkbox" data-pp="out"> <b>Outros pontos das entrevistas</b><em>Escolha qualquer ponto pela busca; também entra na tabela.</em></label><div data-opk hidden></div>
   <label><input type="checkbox" data-pp="polo" checked> <b>Cidades polo dos APLs</b> ◆<em>Coluna "Cidade Polo*" da planilha.</em></label>
   <div class="fr" style="margin-top:4px"><span class="hint">Cor dos pontos:</span><div class="seg" role="group" aria-label="Cor dos pontos"><button type="button" data-pc="df" aria-pressed="true">Dentro / fora do APL</button><button type="button" data-pc="cl" aria-pressed="false">Classe A–D</button></div></div></div></div>
  <div class="box b3" style="margin-top:12px"><div class="bh"><span class="n">3</span>Cores dos municípios</div><div class="seg" role="group" aria-label="Colorir municípios por" data-acs></div><p class="hint" data-ach></p></div>
  <div data-am></div></div><div class="aplr"><div class="map" id="m-apl"></div><div class="leg" id="l-apl"></div></div></div>`;
  el.addEventListener('input',e=>{if(e.target.dataset.aq==null)return;aplSt.q=e.target.value;aplCmp()});
  el.addEventListener('click',e=>{const t=e.target;if(t.dataset.acor!=null){aplSt.cor=t.dataset.acor;aplCmp();return}if(t.dataset.pc!=null){aplSt.pc=t.dataset.pc;el.querySelectorAll('[data-pc]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pc===aplSt.pc));aplCmp();return}if(t.dataset.ag!=null){const k=t.dataset.ag;aplSt.open.has(k)?aplSt.open.delete(k):aplSt.open.add(k);aplCmp()}if(t.dataset.aclr!=null){aplSt.sel=new Set();aplCmp()}});
  el.addEventListener('change',e=>{const t=e.target;const ins=APL.filter(a=>universe().includes(a.c));
   if(t.dataset.as!=null){const ids_=new Set(ins.filter(a=>a.s===t.dataset.as).map(a=>a.id));ids_.forEach(i=>t.checked?aplSt.sel.add(i):aplSt.sel.delete(i))}
   if(t.dataset.ai!=null){const i=+t.dataset.ai;t.checked?aplSt.sel.add(i):aplSt.sel.delete(i)}
   if(t.dataset.on!=null){const i=+t.dataset.on;t.checked?aplSt.off.delete(i):aplSt.off.add(i)}
   if(t.dataset.pp!=null){aplSt.pp[t.dataset.pp]=t.checked;el.querySelector('[data-opk]').hidden=!aplSt.pp.out}
   if(t.dataset.opi!=null){const i=+t.dataset.opi;t.checked?aplSt.outSel.add(i):aplSt.outSel.delete(i)}aplCmp()});
  el.addEventListener('input',e=>{if(e.target.dataset.oq==null)return;aplSt.oq=e.target.value;const n=norm(aplSt.oq);el.querySelectorAll('[data-opk] label[data-ptxt]').forEach(l=>l.hidden=!!n&&!l.dataset.ptxt.includes(n))});
  el.querySelector('[data-opk]').innerHTML=`<input type="search" data-oq placeholder="Buscar ponto: SAF, mel, Pajeú…" aria-label="Buscar ponto das entrevistas"><div class="mpl">${ptsU().sort((a,b)=>a.id-b.id).map(p=>`<label data-ptxt="${esc(ptsTxt(p))}"><input type="checkbox" data-opi="${p.id}"> <span><b>#${p.id}</b> ${esc(p.org)} <em>${esc(p.cadeia)} · classe ${p.classe}</em></span></label>`).join('')}</div>`;
  new ResizeObserver(()=>{if($('m-apl').offsetParent)aplCmp()}).observe($('m-apl'))}
 const at=el.querySelector('[data-at]'),sy=at.scrollTop;at.innerHTML=aplTree(inUF);at.scrollTop=sy;at.querySelectorAll('[data-ind]').forEach(i=>i.indeterminate=true);
 const muns=L=>[...new Set(L.map(p=>p.mun+'/'+p.uf))].join(', ');
 const tab=ids.length?`<table class="apt"><thead><tr><th></th><th>Ponto das entrevistas</th><th class="r">Locais</th><th class="r">Dentro</th><th class="r">Fora</th></tr></thead><tbody>`+
  rows.map(r=>`<tr class="${aplSt.off.has(r.i)?'off':''}"><td><input type="checkbox" data-on="${r.i}"${aplSt.off.has(r.i)?'':' checked'} aria-label="Mostrar #${r.i}"${r.L.length?'':' disabled'}></td><td><span class="nb ${r.r}">${r.i}</span>${esc(r.org)} <span class="rt ${r.r}">${RELT[r.r]}</span><em>${r.L.length?esc(muns(r.L)):'sem local no mapa'}</em></td><td class="r">${r.L.length}</td><td class="r ok">${r.d}</td><td class="r no">${r.f}</td></tr>`).join('')+
  `</tbody><tfoot><tr><td></td><td>Total marcados (${npts} ponto${npts===1?'':'s'})</td><td class="r">${nl}</td><td class="r ok">${nd}</td><td class="r no">${nf}</td></tr></tfoot></table>`:'';
 const mComLocal=new Set(ON.flatMap(r=>r.L.filter(p=>mset.has(p.codmun)).map(p=>p.codmun))).size;
 const setTxt=SG.map(g=>g[1].toLowerCase()).join(', ');
 el.querySelector('[data-am]').innerHTML=!selA.length?'<p class="hint" style="margin-top:12px">Escolha pelo menos um APL ou setor.</p>':`<div class="amr"><div><span>${esc(nomeSel)}</span><b>${nf0.format(mset.size)}</b><em>municípios${UF?' em '+UF:''} · ${polos.size} cidade${polos.size===1?'':'s'} polo ◆</em></div><div><span>Locais dos pontos das entrevistas</span><b>${nl}</b><em>de ${npts} ponto${npts===1?'':'s'} marcado${npts===1?'':'s'}</em></div><div class="ok"><span>Locais dentro dos municípios dos APLs</span><b>${nd}</b></div><div class="no"><span>Locais fora</span><b>${nf}</b></div></div>
  <p class="ams">${nl?`<b>${nd} de ${nl}</b> locais dos pontos das entrevistas no mapa${aplSt.pp.out&&aplSt.outSel.size?'':' (ligados a '+esc(setTxt)+')'} ficam em município ${selA.length===1?'desse APL':'desses APLs'}.`:'Nenhum ponto das entrevistas no mapa (veja o passo 2).'} ${mset.size?`${nf0.format(mset.size-mComLocal)} dos ${nf0.format(mset.size)} municípios não têm nenhum local.`:''}</p>
  ${tab}<p class="hint">Cada linha é um ponto das entrevistas, e o número no círculo do mapa é o número do ponto. Um ponto pode ter vários locais (municípios onde atua). Dentro e fora contam locais. Cadeia <b>principal</b> = o ponto é dessa cadeia; <b>citada</b> = a cadeia aparece entre outras do ponto (círculo tracejado). Os pontos vêm dos setores dos APLs escolhidos. Correspondência setor → pontos: <b>rascunho para revisão</b>.${semPolo?` ${semPolo} APL${semPolo===1?'':'s'} sem cidade polo no mapa (fora da base ou grafia não reconhecida).`:''}</p>`;
 // cor: setor original da planilha (subgrupos do agrupamento), APL isolado, ou cor única
 const catOf=new Map();for(const a of inUF)if(aplSt.sel.has(a.id)){const k=aplSt.cor==='so'?a.so:aplSt.cor==='apl'?a.n:'u';if(!catOf.has(a.c))catOf.set(a.c,new Set());catOf.get(a.c).add(k)}
 let cats=[...new Set([...catOf.values()].flatMap(x=>[...x]))],cnt=new Map(cats.map(k=>[k,[...catOf.values()].filter(x=>x.has(k)).length]));cats.sort((a,b)=>cnt.get(b)-cnt.get(a)||a.localeCompare(b));
 const MAXC=CATP.length,top=cats.slice(0,cats.length>MAXC?MAXC-1:MAXC),rest=cats.length>MAXC;
 const colOf=k=>aplSt.cor==='u'?corS:top.includes(k)?CATP[top.indexOf(k)]:'#9a9a9a';
 const catCol=c=>{const x=catOf.get(c);if(!x)return null;if(x.size>1)return'#3a3a3a';return colOf([...x][0])};
 const palette=[...new Set(cods.map(catCol).filter(Boolean))],vals=new Map(cods.map(c=>{const k=catCol(c);return[c,k?1+palette.indexOf(k):0]}));
 const o={cods,inSet:new Set(cods),showOut:true,vals,breaks:palette.map((_,i)=>i+0.5),colors:['var(--blank)',...palette],hatch:null,unit:'',title:nomeSel,
  tipf:(c,r)=>{const x=catOf.get(c),a=inUF.filter(a=>a.c===c&&aplSt.sel.has(a.id));return `${r.municipio} (${r.uf})`+(a.length?': '+[...new Map(a.map(z=>[z.id,z])).values()].map(z=>z.n+' ['+z.so+']').join('; '):' · sem APL escolhido')+(polos.has(c)?' · cidade polo':'')},
  marks:[...polos].map(([c,n])=>({c,t:`Cidade polo: ${(RM.get(c)||{}).municipio||c} · ${n}`})),
  pts:p=>!rel[p.id]||aplSt.off.has(p.id)?null:aplSt.pc==='cl'?(p.prec==='regiao_aprox'?{fill:'#fff',stroke:PCL[p.classe],w:2.5,lab:String(p.id),tc:PCL[p.classe],dash:rel[p.id]==='c'}:{fill:PCL[p.classe],stroke:'#fff',w:1.5,lab:String(p.id),tc:'#fff',dash:rel[p.id]==='c'}):(mset.has(p.codmun)?{fill:'#1a7f3c',stroke:'#fff',w:1.5,lab:String(p.id),tc:'#fff',dash:rel[p.id]==='c'}:{fill:'#fff',stroke:'#d73027',w:2.5,lab:String(p.id),tc:'#d73027',dash:rel[p.id]==='c'})};
 drawMap($('m-apl'),o);
 const legCat=aplSt.cor==='u'?`<div><i style="background:${corS}"></i>município ${selA.length===1?'do APL escolhido':'dos APLs escolhidos'}</div>`:top.map(k=>`<div><i style="background:${colOf(k)}"></i>${esc(k)} <span class="u">(${cnt.get(k)})</span></div>`).join('')+(rest?`<div><i style="background:#9a9a9a"></i>outros ${aplSt.cor==='so'?'setores':'APLs'} (${cats.length-top.length})</div>`:'')+([...catOf.values()].some(x=>x.size>1)?`<div><i style="background:#3a3a3a"></i>mais de um ${aplSt.cor==='so'?'setor':'APL'} <span class="u">(${[...catOf.values()].filter(x=>x.size>1).length})</span></div>`:'');
 el.querySelector('[data-acs]').innerHTML=[['so','Subgrupo (Setor Produtivo da planilha)'],['apl','APL'],['u','Cor única']].map(([k,l])=>`<button type="button" data-acor="${k}" aria-pressed="${aplSt.cor===k}">${l}</button>`).join('');
 el.querySelector('[data-ach]').textContent=aplSt.cor==='so'?'Cada cor é um valor da coluna "Setor Produtivo*" da planilha, que o BI agrupa no setor do passo 1.':aplSt.cor==='apl'?'Cada cor é um APL. Até 10 cores; o resto fica cinza.':'Uma cor para todos os municípios dos APLs marcados.';
 const pleg=aplSt.pc==='cl'?Object.entries(PCL).map(([k,c])=>`<div><i style="background:${c};border-radius:50%"></i>ponto classe ${k}</div>`).join(''):`<div><i style="background:#1a7f3c;border-radius:50%"></i>local dentro (número = ponto)</div><div><i style="background:#fff;border:2.5px solid #d73027;border-radius:50%"></i>local fora</div>`;
 $('l-apl').innerHTML=`${legCat}<div><i style="background:var(--blank)"></i>sem APL escolhido</div>${polos.size?'<div><i style="background:#111;transform:rotate(45deg) scale(.8)"></i>cidade polo do APL</div>':''}${ids.length?pleg+'<div><i style="background:#fff;border:2px dashed #555;border-radius:50%"></i>cadeia citada (não principal)</div>':''}`}

// ---------- v2: um construtor de mapa só (contínuo ou APLs), cards, barras e pontos ----------
let MODE='cont';intSt.mv='__n';
function v2(){
 const cods=universe(),cs=new Set(cods),fs=intSt.rc==='sel'?intU.get():[],uni=new Set(intSt.rc==='mun'?cods.filter(c=>intMP.get().has(c)):cods.filter(c=>passes(c,fs))),fi=intF.get();
 const all={tip:new Set(IM.tip.keys()),ar:new Set([0,1,2,3,4,5]),rf:new Set([0,1,2,3,4]),uso:fi.uso,degmin:null,apt:'t'};
 const a0=aggImoveis(all,cs),a1=aggImoveis(all,uni),agg=aggImoveis(fi,uni);
 const sum=a=>{let n=0,area=0,deg=0;for(const o of a.by.values()){n+=o.n;area+=o.area;deg+=o.deg}return{n,area,deg}};
 const s0=sum(a0),s1=sum(a1),s2=sum(agg);s0.m=cods.length;s1.m=uni.size;s2.m=uni.size;
 const sh=(a,b)=>b?` <em>(${nf.format(100*a/b)}%)</em>`:'';
 const card=(l,k,u)=>`<div class="kc"><span class="l">${l}</span><b>${nf0.format(s2[k])}${u}</b><div class="f">${UF||'Caatinga'} ${nf0.format(s0[k])} → recorte ${nf0.format(s1[k])}${sh(s1[k],s0[k])} → filtros ${nf0.format(s2[k])}${sh(s2[k],s0[k])}</div></div>`;
 $('k-int').innerHTML=card('Municípios','m','')+card('Imóveis','n','')+card('Área dos imóveis','area',' ha')+card('Área pot. degradada','deg',' ha');
 $('comp-int').innerHTML=compBars(agg.tip);$('comp-int')._t=agg.tip;
 intU.impact(f=>{const k=cods.filter(c=>!passes(c,[f])).length;return `elimina ${nf0.format(k)}`});
 // APLs
 const inUF=APL.filter(a=>cs.has(a.c));
 if(!aplSt.sel){aplSt.sel=new Set(inUF.filter(a=>a.s==='apicultura').map(a=>a.id));aplSt.open.add('apicultura')}
 const cat=MODE==='cat',selA=[...new Map(inUF.filter(a=>aplSt.sel.has(a.id)).map(a=>[a.id,a])).values()],mset=new Set(inUF.filter(a=>aplSt.sel.has(a.id)).map(a=>a.c));
 const setSel=[...new Set(selA.map(a=>a.s))],SG=APLG.filter(g=>setSel.includes(g[0])),corS=SG.length===1?SG[0][2]:'#7a5a8c';
 if(cat){const at=$('v2-show').querySelector('[data-at]'),sy=at.scrollTop;at.innerHTML=aplTree(inUF);at.scrollTop=sy;at.querySelectorAll('[data-ind]').forEach(x=>x.indeterminate=true);
  $('v2-show').querySelector('[data-acs]').innerHTML=[['so','Subgrupo (Setor Produtivo)'],['apl','APL'],['u','Cor única']].map(([k,l])=>`<button type="button" data-acor="${k}" aria-pressed="${aplSt.cor===k}">${l}</button>`).join('');
  $('v2-show').querySelector('[data-ach]').textContent=aplSt.cor==='so'?'Cada cor é um valor da coluna "Setor Produtivo*" da planilha, que o BI agrupa no setor.':aplSt.cor==='apl'?'Cada cor é um APL. Até 10 cores; o resto fica cinza.':'Uma cor para todos os municípios dos APLs marcados.'}
 const polos=new Map();if(cat&&aplSt.pp.polo)for(const a of selA)if(a.cpc&&uni.has(a.cpc)){const t=polos.get(a.cpc);polos.set(a.cpc,(t?t+'; ':'')+a.n)}
 // pontos
 const rel={};if(cat&&aplSt.pp.cad)for(const g of setSel)for(const[i,r]of Object.entries(CORR[g]||{}))if(rel[i]!=='p')rel[i]=r;
 if(aplSt.pp.out)for(const i of aplSt.outSel)if(!rel[i])rel[i]='e';
 const ORD={p:0,c:1,e:2},ids=Object.keys(rel).map(Number).sort((a,b)=>ORD[rel[a]]-ORD[rel[b]]||a-b),ref=cat?mset:uni,refN=cat?(selA.length===1?'do APL':'dos APLs'):'do recorte';
 const rows=ids.map(i=>{const L=PTS.filter(p=>p.id===i&&cs.has(p.codmun)),d=L.filter(p=>ref.has(p.codmun)).length,p0=PTS.find(p=>p.id===i)||PTSALL.find(p=>p.id===i);return{i,r:rel[i],org:p0?p0.org:'#'+i,cls:p0&&p0.classe,L,d,f:L.length-d}});
 const ON=rows.filter(r=>!aplSt.off.has(r.i)),nl=ON.reduce((a,r)=>a+r.L.length,0),nd=ON.reduce((a,r)=>a+r.d,0),nfo=nl-nd,npts=ON.filter(r=>r.L.length).length;
 const nomeSel=!selA.length?'Nenhum APL marcado':selA.length===1?selA[0].n:SG.length===1&&selA.length===new Set(inUF.filter(a=>a.s===SG[0][0]).map(a=>a.id)).size?'APLs de '+SG[0][1].toLowerCase():`${selA.length} APLs marcados`;
 const mInRec=[...mset].filter(c=>uni.has(c)).length;
 $('k-apl').innerHTML=(cat?`<div class="kc"><span class="l">${esc(nomeSel)}</span><b>${nf0.format(mInRec)}</b><div class="f">municípios no recorte (de ${nf0.format(mset.size)} ${UF?'em '+UF:'na Caatinga'}) · ${polos.size} cidade${polos.size===1?'':'s'} polo ◆</div></div>`:'')+
  (ids.length?`<div class="kc"><span class="l">Locais dos pontos das entrevistas</span><b>${nl}</b><div class="f">de ${npts} ponto${npts===1?'':'s'} no mapa</div></div><div class="kc"><span class="l">Locais dentro ${refN}</span><b style="color:#1a7f3c">${nd}</b><div class="f">${pc(nd,nl)} dos locais</div></div><div class="kc"><span class="l">Locais fora</span><b style="color:#d73027">${nfo}</b><div class="f">${pc(nfo,nl)} dos locais</div></div>`:'');
 // mapa
 const hs=intSt.h?intH.get():[],hatch=hs.length?new Set(cods.filter(c=>passes(c,hs))):null;
 const ptsF=p=>!rel[p.id]||aplSt.off.has(p.id)?null:aplSt.pc==='cl'?(p.prec==='regiao_aprox'?{fill:'#fff',stroke:PCL[p.classe],w:2.5,lab:String(p.id),tc:PCL[p.classe],dash:rel[p.id]==='c'}:{fill:PCL[p.classe],stroke:'#fff',w:1.5,lab:String(p.id),tc:'#fff',dash:rel[p.id]==='c'}):(ref.has(p.codmun)?{fill:'#1a7f3c',stroke:'#fff',w:1.5,lab:String(p.id),tc:'#fff',dash:rel[p.id]==='c'}:{fill:'#fff',stroke:'#d73027',w:2.5,lab:String(p.id),tc:'#d73027',dash:rel[p.id]==='c'});
 let o,leg='';
 if(!cat){const k=intSt.mv,vals=new Map();for(const c of uni){const ob=agg.by.get(c);vals.set(c,k==='__n'?(ob?ob.n:0):k==='__deg'?(ob?ob.deg:0):val(c,k,'',agg.by))}
  const b=breaksFor([...vals.values()],intSt.m,intSt.fx),unit=k==='__n'?'n':k==='__deg'?'ha':V[k].u,title=k==='__n'?'Imóveis (filtrados)':k==='__deg'?'Área pot. degradada (filtrados)':V[k].l;
  o={cods,inSet:uni,showOut:false,noPtsLeg:true,vals,breaks:b,colors:ramp(intSt.p,b.length+1),hatch,hatchLabel:flabel(hs),unit,title,pts:ptsF};leg=legendHTML(o)}
 else{const catOf=new Map();for(const a of inUF)if(aplSt.sel.has(a.id)&&uni.has(a.c)){const k=aplSt.cor==='so'?a.so:aplSt.cor==='apl'?a.n:'u';if(!catOf.has(a.c))catOf.set(a.c,new Set());catOf.get(a.c).add(k)}
  const cats=[...new Set([...catOf.values()].flatMap(x=>[...x]))],cnt=new Map(cats.map(k=>[k,[...catOf.values()].filter(x=>x.has(k)).length]));cats.sort((a,b)=>cnt.get(b)-cnt.get(a)||a.localeCompare(b));
  const MAXC=CATP.length,top=cats.slice(0,cats.length>MAXC?MAXC-1:MAXC),rest=cats.length>MAXC,colOf=k=>aplSt.cor==='u'?corS:top.includes(k)?CATP[top.indexOf(k)]:'#9a9a9a';
  const catCol=c=>{const x=catOf.get(c);if(!x)return null;if(x.size>1)return'#3a3a3a';return colOf([...x][0])},palette=[...new Set([...uni].map(catCol).filter(Boolean))];
  const vals=new Map([...uni].map(c=>{const k=catCol(c);return[c,k?1+palette.indexOf(k):0]}));
  o={cods,inSet:uni,showOut:false,vals,breaks:palette.map((_,i)=>i+0.5),colors:['var(--blank)',...palette],hatch,hatchLabel:flabel(hs),unit:'',title:nomeSel,pts:ptsF,
   marks:[...polos].map(([c,n])=>({c,t:`Cidade polo: ${(RM.get(c)||{}).municipio||c} · ${n}`})),
   tipf:(c,r)=>{const a=inUF.filter(a=>a.c===c&&aplSt.sel.has(a.id));return `${r.municipio} (${r.uf})`+(a.length?': '+[...new Map(a.map(z=>[z.id,z])).values()].map(z=>z.n+' ['+z.so+']').join('; '):' · sem APL marcado')+(polos.has(c)?' · cidade polo':'')}};
  leg=`<b>${esc(nomeSel)}</b>`+(aplSt.cor==='u'?`<div><i style="background:${corS}"></i>município ${selA.length===1?'do APL':'dos APLs marcados'}</div>`:top.map(k=>`<div><i style="background:${colOf(k)}"></i>${esc(k)} <span class="u">(${cnt.get(k)})</span></div>`).join('')+(rest?`<div><i style="background:#9a9a9a"></i>outros (${cats.length-top.length})</div>`:'')+([...catOf.values()].some(x=>x.size>1)?`<div><i style="background:#3a3a3a"></i>mais de um ${aplSt.cor==='so'?'subgrupo':'APL'}</div>`:''))+`<div><i style="background:var(--blank)"></i>sem APL marcado</div>`+(hatch?`<div><i style="background:repeating-linear-gradient(45deg,var(--ink) 0 1.5px,transparent 1.5px 6px)"></i>hachura: ${esc(flabel(hs))}</div>`:'')+(polos.size?'<div><i style="background:#111;transform:rotate(45deg) scale(.8)"></i>cidade polo do APL</div>':'')}
 drawMap($('m1'),o);
 const pleg=!ids.length?'':(aplSt.pc==='cl'?['A','B','C','D'].map(c=>`<div><i style="background:${PCL[c]};border-radius:50%"></i><b>${c}</b> ${PCD[c]}</div>`).join(''):`<div><i style="background:#1a7f3c;border-radius:50%"></i>local dentro ${refN} (número = ponto)</div><div><i style="background:#fff;border:2.5px solid #d73027;border-radius:50%"></i>local fora</div>`)+(ids.some(i=>rel[i]==='c')?'<div><i style="background:#fff;border:2px dashed #555;border-radius:50%"></i>cadeia citada (não principal)</div>':'');
 $('l1').innerHTML=leg;$('pdic-int').innerHTML=pleg?`<div class="pdic"><b>Pontos das entrevistas</b>${pleg}</div>`:'';
 $('hm-int').innerHTML=hatchMetric(cods,uni,hatch,flabel(hs));
 // tabela recolhida dos pontos
 const tb=$('ptab');tb.hidden=!ids.length;
 if(ids.length){const muns=L=>[...new Set(L.map(p=>p.mun+'/'+p.uf))].join(', ');
  tb.querySelector('summary').textContent=`Ver pontos no mapa (${npts} ponto${npts===1?'':'s'}, ${nl} locais)`;
  tb.querySelector('div').innerHTML=`<table class="apt"><thead><tr><th></th><th>Ponto das entrevistas</th><th class="r">Locais</th><th class="r">Dentro</th><th class="r">Fora</th></tr></thead><tbody>`+rows.map(r=>`<tr class="${aplSt.off.has(r.i)?'off':''}"><td><input type="checkbox" data-on="${r.i}"${aplSt.off.has(r.i)?'':' checked'}${r.L.length?'':' disabled'} aria-label="Mostrar #${r.i}"></td><td><span class="nb ${r.r}">${r.i}</span>${esc(r.org)} <span class="rt ${r.r}">${RELT[r.r]}</span><em>${r.L.length?esc(muns(r.L)):'sem local no mapa'}${r.cls?' · classe '+r.cls:''}</em></td><td class="r">${r.L.length}</td><td class="r ok">${r.d}</td><td class="r no">${r.f}</td></tr>`).join('')+`</tbody><tfoot><tr><td></td><td>Total marcados</td><td class="r">${nl}</td><td class="r ok">${nd}</td><td class="r no">${nfo}</td></tr></tfoot></table><p class="hint">Um ponto pode ter vários locais (municípios onde atua); dentro e fora contam locais. Correspondência setor → pontos: rascunho para revisão.</p>`}
 // etiquetas
 const ff=intF.get(),ch=[];
 if(intSt.rc==='mun')ch.push(`<span class="chip">${intMP.get().size} municípios escolhidos</span>`);if(intSt.rc==='sel')intU.rows().forEach((f,i)=>{if(f.x!=null&&f.x!==''&&isFinite(f.x))ch.push(`<span class="chip">${esc(flabel([f]))}<button data-rmf="${i}" aria-label="Remover">×</button></span>`)});
 const offc=(set,n,labs,name)=>set.size<n?`<span class="chip" style="--bc:#c4761a">${name}: ${[...set].sort().map(i=>labs[i]).join(', ')||'nenhum'}</span>`:'';
 ch.push(offc(ff.tip,8,IM.tip,'Tipologias'),offc(ff.ar,6,IM.ar,'Aridez'),offc(ff.rf,5,RFL.map(r=>r[0]),'Risco'));
 if(ff.apt!=='t')ch.push(`<span class="chip" style="--bc:#c4761a">${ff.apt==='s'?'Só elegíveis':'Só não elegíveis'}</span>`);
 $('chips-int').innerHTML=ch.join('');
}
function renderAll(){BASEAGG||(BASEAGG=aggImoveis(null));v2()}
fetch('apl.json').then(r=>r.ok?r.json():{rows:[]}).catch(()=>({rows:[]})).then(j=>{APL=j.rows||[];APLM=new Map();for(const a of APL){if(!APLM.has(a.c))APLM.set(a.c,[]);APLM.get(a.c).push(a)}if(R.length)renderAll()});
fetch('arranjos_pontos.json').then(r=>r.ok?r.json():{pontos:[]}).catch(()=>({pontos:[]})).then(j=>{PTS=j.pontos||[];PTSALL=j.todos||[];if(R.length){fillPts();renderAll()}});
function fillPts(){const k=$('v2-p').querySelector('[data-opk]');k.innerHTML=`<input type="search" data-oq placeholder="Buscar ponto: SAF, mel, Pajeú…" aria-label="Buscar ponto das entrevistas"><div class="mpl">${ptsU().sort((a,b)=>a.id-b.id).map(p=>`<label data-ptxt="${esc(ptsTxt(p))}"><input type="checkbox" data-opi="${p.id}"${aplSt.outSel.has(p.id)?' checked':''}> <span><b>#${p.id}</b> ${esc(p.org)} <em>${esc(p.cadeia)} · classe ${p.classe}</em></span></label>`).join('')}</div>`}
Promise.all(['data.json','geo.json','imoveis_simulados.json'].map(f=>fetch(f).then(r=>{if(!r.ok)throw new Error(f);return r.json()}))).then(([d,g,im])=>{
 R=d.rows.map(a=>Object.fromEntries(d.cols.map((c,i)=>[c,a[i]])));
 POLY=g;IM=im;
 for(const r of R)RM.set(r.codmun,r);
 for(const[c,rings]of Object.entries(POLY)){let a=0;for(const r of rings){let s=0;for(let i=0;i<r.length-1;i++){const[x1,y1]=r[i],[x2,y2]=r[i+1],k=111.32*Math.cos(y1*Math.PI/180);s+=x1*k*y2*110.57-x2*k*y1*110.57}a+=Math.abs(s)/2}AREA.set(c,a)}
 BASEAGG=aggImoveis(null);
 UFS=[...new Set(R.map(r=>r.uf))].sort();
 $('uf').innerHTML=opt('','Caatinga (todas)')+UFS.map(u=>opt(u,u)).join('');
 const all=Object.keys(V);
 // 1 recorte
 $('fl-int').innerHTML=`<div class="box b1"><div class="bh"><span class="n">1</span>Recorte de municípios<button class="clr" data-clr>Limpar</button></div><div class="chk"><label><input type="radio" name="rc-int" value="todos" checked> Todos</label><label><input type="radio" name="rc-int" value="sel"> Seleção por condições</label><label><input type="radio" name="rc-int" value="mun"> Escolher municípios</label></div><div data-f hidden></div><div data-mp hidden></div></div>`;
 intU=FilterList($('fl-int').querySelector('[data-f]'),all,v2,'Municípios que atendem a todas as condições (o número cinza é quantos cada uma elimina sozinha):');intMP=MunPicker($('fl-int').querySelector('[data-mp]'),v2);intU.set([{v:'vbp',ag:'',op:'>',x:null}]);intSt.rc='todos';
 $('fl-int').addEventListener('change',e=>{if(e.target.name==='rc-int'){intSt.rc=e.target.value;$('fl-int').querySelector('[data-f]').hidden=intSt.rc!=='sel';$('fl-int').querySelector('[data-mp]').hidden=intSt.rc!=='mun';v2()}});
 $('fl-int').addEventListener('click',e=>{if(e.target.dataset.clr==null)return;intU.set([]);intMP.set([]);intSt.rc='todos';$('fl-int').querySelector('[value=todos]').checked=true;$('fl-int').querySelector('[data-f]').hidden=true;$('fl-int').querySelector('[data-mp]').hidden=true;v2()});
 // 2 filtros de imóvel
 intF=ImovelFilters($('if-int'),v2);
 // 3 o que o mapa mostra
 const sh_=$('v2-show');sh_.querySelector('[data-k=mv]').innerHTML=`<optgroup label="Imóveis (com os filtros do passo 2)"><option value="__n" selected>Nº de imóveis</option><option value="__deg">Área pot. degradada (ha)</option></optgroup>`+varOptions(all.filter(k=>!V[k].u||V[k].u!=='1 = sim'),'');
 sh_.querySelector('[data-legctl]').innerHTML=legendCtl();
 sh_.addEventListener('click',e=>{const t=e.target;
  if(t.dataset.mode!=null){MODE=t.dataset.mode;sh_.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===MODE));sh_.querySelector('[data-cont]').hidden=MODE!=='cont';sh_.querySelector('[data-cat]').hidden=MODE!=='cat';v2();return}
  if(t.dataset.acor!=null){aplSt.cor=t.dataset.acor;v2();return}
  if(t.dataset.ag!=null){const k=t.dataset.ag;aplSt.open.has(k)?aplSt.open.delete(k):aplSt.open.add(k);v2()}});
 sh_.addEventListener('change',e=>{const t=e.target,k=t.dataset.k;
  if(k){intSt[k]=t.value;const fx=sh_.querySelector('[data-fx]');if(fx)fx.hidden=intSt.m!=='fx';v2();return}
  const ins=APL.filter(a=>universe().includes(a.c));
  if(t.dataset.as!=null){new Set(ins.filter(a=>a.s===t.dataset.as).map(a=>a.id)).forEach(i=>t.checked?aplSt.sel.add(i):aplSt.sel.delete(i));v2()}
  if(t.dataset.ai!=null){const i=+t.dataset.ai;t.checked?aplSt.sel.add(i):aplSt.sel.delete(i);v2()}});
 sh_.addEventListener('input',e=>{if(e.target.dataset.aq!=null){aplSt.q=e.target.value;v2()}if(e.target.dataset.k==='fx'){intSt.fx=e.target.value;v2()}});
 // 4 hachura
 const hb=$('v2-h');intH=FilterList(hb.querySelector('[data-h]'),all,v2,'Municípios com esta característica recebem hachura:',true);intH.set([{v:'tem_apl',ag:'',op:'>=',x:1}]);intH.on=false;
 const hUI=()=>{hb.querySelector('[data-addh]').hidden=intSt.h;hb.querySelector('[data-h]').hidden=!intSt.h;hb.querySelector('[data-clrh]').hidden=!intSt.h};
 hb.addEventListener('click',e=>{if(e.target.dataset.addh!=null){intSt.h=true;intH.on=true;hUI();v2()}if(e.target.dataset.clrh!=null){intSt.h=false;intH.on=false;hUI();v2()}});
 // 5 pontos
 const pb=$('v2-p');fillPts();
 pb.addEventListener('change',e=>{const t=e.target;if(t.dataset.pp!=null){aplSt.pp[t.dataset.pp]=t.checked;pb.querySelector('[data-opk]').hidden=!aplSt.pp.out}if(t.dataset.opi!=null){const i=+t.dataset.opi;t.checked?aplSt.outSel.add(i):aplSt.outSel.delete(i)}v2()});
 pb.addEventListener('input',e=>{if(e.target.dataset.oq==null)return;const n=norm(e.target.value);pb.querySelectorAll('[data-opk] label[data-ptxt]').forEach(l=>l.hidden=!!n&&!l.dataset.ptxt.includes(n))});
 pb.addEventListener('click',e=>{if(e.target.dataset.pc!=null){aplSt.pc=e.target.dataset.pc;pb.querySelectorAll('[data-pc]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pc===aplSt.pc));v2()}});
 $('ptab').addEventListener('change',e=>{if(e.target.dataset.on==null)return;const i=+e.target.dataset.on;e.target.checked?aplSt.off.delete(i):aplSt.off.add(i);v2()});
 $('chips-int').addEventListener('click',e=>{const i=e.target.dataset.rmf;if(i!=null)intU.remove(+i)});
 const setBar=()=>document.documentElement.style.setProperty('--barh',document.querySelector('.bar').offsetHeight+'px');setBar();new ResizeObserver(setBar).observe(document.querySelector('.bar'));
 new ResizeObserver(()=>v2()).observe($('m1'));
 $('uf').onchange=()=>{UF=$('uf').value;v2()};
 document.addEventListener('click',e=>{const fb=e.target.closest('[data-fig]');if(fb){e.preventDefault();openFig(fb.dataset.fig)}});
 $('comp-int').addEventListener('mousemove',e=>{const s_=e.target.closest('[data-ti]'),tp=$('comp-int').querySelector('.cbtip');if(!tp)return;if(!s_){tp.hidden=true;return}const t=$('comp-int')._t,i=+s_.dataset.ti,x=t[i],Tn=t.reduce((a,y)=>a+y.n,0),Td=t.reduce((a,y)=>a+y.deg,0),gl=TIPG.find(g=>g[2].includes(i))[1];
  tp.innerHTML=`<b>${esc(IM.tip[i])}</b> · ${esc(gl)}<br>${nf0.format(x.n)} imóveis (${pc(x.n,Tn)}) · ${nf0.format(x.deg)} ha degradados (${pc(x.deg,Td)})<br>Área média ${x.n?fmt(x.area/x.n):'—'} ha · degradada média ${x.n?fmt(x.deg/x.n):'—'} ha`;tp.hidden=false;
  const b=$('comp-int').getBoundingClientRect();let lx=e.clientX-b.left+12;if(lx>b.width-tp.offsetWidth-4)lx=Math.max(4,e.clientX-b.left-tp.offsetWidth-12);tp.style.left=lx+'px';tp.style.top=(e.clientY-b.top+14)+'px'});
 $('comp-int').addEventListener('mouseleave',()=>{const tp=$('comp-int').querySelector('.cbtip');if(tp)tp.hidden=true});
 $('fig-x').onclick=figClose;$('fig-ov').addEventListener('click',e=>{if(e.target.id==='fig-ov')figClose()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('fig-ov').hidden)figClose()});
 $('fig-exp').onclick=()=>{const m=document.querySelector('.figm'),f=m.classList.toggle('full');$('fig-ov').classList.toggle('fig-ov-full',f);$('fig-exp').textContent=f?'Reduzir':'Expandir'};
 renderAll();
}).catch(e=>{document.querySelector('main').textContent='Não foi possível carregar os dados: '+e.message;console.error(e)});
}

// ---------- caixa de feedback (protótipo: sem receptor; mostra o que seria enviado) ----------
{
const $=id=>document.getElementById(id),ov=$('fb-ov'),cv=$('fb-cv'),cx=cv.getContext('2d');
let img=null,marks=[],drag=null,audio=null,rec=null,chunks=[],timer=null;
const valid=()=>{$('fb-send').disabled=!($('fb-nome').value.trim()&&($('fb-txt').value.trim()||audio))};
const open=()=>{ov.hidden=false;$('fb-msg').textContent='';$('fb-nome').focus();valid()};
const close=()=>{ov.hidden=true;if(rec&&rec.state==='recording')rec.stop()};
$('fb-open').onclick=open;$('fb-x').onclick=close;ov.addEventListener('click',e=>{if(e.target===ov)close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden)close()});
['fb-nome','fb-txt'].forEach(i=>$(i).addEventListener('input',valid));
// imagem + anotação
const draw=()=>{if(!img)return;cx.drawImage(img,0,0,cv.width,cv.height);cx.lineWidth=Math.max(3,cv.width/300);cx.strokeStyle='#e0301e';for(const m of marks.concat(drag?[drag]:[]))cx.strokeRect(m.x,m.y,m.w,m.h)};
const setImg=src=>{const im=new Image();im.onload=()=>{img=im;const s=Math.min(1,1600/im.width);cv.width=im.width*s;cv.height=im.height*s;marks=[];cv.hidden=false;$('fb-undo').hidden=false;$('fb-rmimg').hidden=false;draw()};im.src=src};
const pt=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height}};
cv.addEventListener('pointerdown',e=>{const p=pt(e);drag={x:p.x,y:p.y,w:0,h:0,x0:p.x,y0:p.y};cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!drag)return;const p=pt(e);drag.x=Math.min(p.x,drag.x0);drag.y=Math.min(p.y,drag.y0);drag.w=Math.abs(p.x-drag.x0);drag.h=Math.abs(p.y-drag.y0);draw()});
cv.addEventListener('pointerup',()=>{if(drag&&drag.w>4&&drag.h>4)marks.push(drag);drag=null;draw()});
$('fb-undo').onclick=()=>{marks.pop();draw()};
$('fb-rmimg').onclick=()=>{img=null;marks=[];cv.hidden=true;$('fb-undo').hidden=true;$('fb-rmimg').hidden=true};
$('fb-img').onclick=()=>$('fb-imgf').click();
$('fb-imgf').onchange=e=>{const f=e.target.files[0];if(f)setImg(URL.createObjectURL(f))};
document.addEventListener('paste',e=>{if(ov.hidden)return;const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(it)setImg(URL.createObjectURL(it.getAsFile()))});
$('fb-cap').onclick=async()=>{
 try{ov.hidden=true;const st=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},preferCurrentTab:true,audio:false});
  const v=document.createElement('video');v.srcObject=st;await v.play();await new Promise(r=>setTimeout(r,300));
  const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);st.getTracks().forEach(t=>t.stop());ov.hidden=false;setImg(c.toDataURL('image/png'))}
 catch(err){ov.hidden=false;$('fb-caph').textContent='Este navegador ou visualizador não deixou capturar a tela. Use "Abrir imagem" ou cole um print (Ctrl+V).'}};
// áudio
const setAudio=(blob,label)=>{audio=blob;$('fb-play').src=URL.createObjectURL(blob);$('fb-play').hidden=false;$('fb-audh').textContent=label;valid()};
$('fb-aud').onclick=()=>$('fb-audf').click();
$('fb-audf').onchange=e=>{const f=e.target.files[0];if(f)setAudio(f,'Arquivo: '+f.name)};
$('fb-rec').onclick=async()=>{
 if(rec&&rec.state==='recording'){rec.stop();return}
 try{const st=await navigator.mediaDevices.getUserMedia({audio:true});chunks=[];rec=new MediaRecorder(st);
  rec.ondataavailable=e=>chunks.push(e.data);
  rec.onstop=()=>{st.getTracks().forEach(t=>t.stop());clearInterval(timer);$('fb-rec').textContent='Gravar de novo';setAudio(new Blob(chunks,{type:rec.mimeType}),'Áudio gravado.')};
  rec.start();let s=0;$('fb-rec').textContent='Parar';timer=setInterval(()=>{s++;$('fb-audh').innerHTML=`<span class="rec">● gravando</span> ${s}s de 120s`;if(s>=120)rec.stop()},1000)}
 catch(err){$('fb-audh').textContent='Este navegador ou visualizador não deixou usar o microfone. Use "Enviar arquivo".'}};
// envio (no protótipo, só mostra o pacote)
$('fb-send').onclick=()=>{
 const aba=document.querySelector('[role=tab][aria-selected=true]')?.textContent||'';
 const pacote={categoria:$('fb-cat').value,nome:$('fb-nome').value.trim(),texto:$('fb-txt').value.trim(),aba,uf:$('uf').value||null,
  quando:new Date().toISOString(),navegador:navigator.userAgent,imagem:img?{marcas:marks.length,largura:cv.width,altura:cv.height}:null,audio:audio?{tipo:audio.type,bytes:audio.size}:null};
 $('fb-msg').innerHTML='<b>Recebido, obrigado!</b> No protótipo nada é enviado; no BI real, isto vai para o receptor na VM.';
 console.log('feedback',pacote);
 $('fb-txt').value='';$('fb-rmimg').click();audio=null;$('fb-play').hidden=true;$('fb-audh').textContent='Nenhum áudio anexado.';valid()};
}
