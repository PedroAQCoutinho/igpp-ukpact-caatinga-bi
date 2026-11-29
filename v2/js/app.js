// BI Caatinga v2 — página única (especificação 22), porte do prototipo-v2/ (versão 2.1) para os dados reais.
// Reaproveita a camada de dados do v1 (js/db.js e js/geo.js: DuckDB-WASM + Parquet de data/) e o feedback (js/feedback.js).
// O v1 (raiz) não muda: este arquivo copia do js/app.js só o que a página única usa.
import { init, q, status, dataUrl } from '../../js/db.js';
import { TIP, AR, RF, CRIT, USOS, aggAll, sumBy } from '../../js/geo.js';
import { initFeedback } from '../../js/feedback.js';

// ---------- utilidades ----------
const $ = id => document.getElementById(id);
const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const nfs = new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 3 });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pc = (a, b) => b ? nf.format(100 * a / b) + '%' : '—';
const fmt = v => v == null || !isFinite(v) ? '—' : Math.abs(v) >= 100 ? nf0.format(v) : Math.abs(v) >= 1 ? nf.format(v) : nfs.format(v);
const opt = (v, l, s) => `<option value="${esc(v)}"${s ? ' selected' : ''}>${esc(l)}</option>`;
const norm = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// nome sem acento e sem pontuação, como norm() de scripts/preparar_apl.py (casa cidade polo com a base)
const normNome = t => norm(t).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).join(' ');

const AG = { agroextrativismo: 'Agroextrativismo', aves_e_suinos: 'Aves e suínos', bovinos_e_bubalinos: 'Bovinos e bubalinos', caprinos_e_ovinos: 'Caprinos e ovinos', fruticultura_rustica: 'Fruticultura rústica', lavouras_de_sequeiro: 'Lavouras de sequeiro', lavouras_de_aeh: 'Lavouras de AEH', fibras_xerofitas: 'Fibras xerófitas', outra_producao: 'Outra produção', base_forrageira: 'Base forrageira', nao_classificado: 'Não classificado' };
const PAL = { lr: ['Laranja → roxo', ['#fde0b6', '#f6a75f', '#d9744a', '#a3568a', '#6b4c9a', '#3b2a6e']], az: ['Cinza → azul', ['#e8edf1', '#b7cde0', '#7fa9cc', '#4c84b5', '#2b5f93', '#173f6b']], gr: ['Verde → vermelho', ['#1a9850', '#91cf60', '#d9ef8b', '#fee08b', '#fc8d59', '#d73027']], rg: ['Vermelho → verde', ['#d73027', '#fc8d59', '#fee08b', '#d9ef8b', '#91cf60', '#1a9850']] };
const METH = { q4: 'Quartis', q5: 'Quintis', q10: 'Decis', eq: 'Intervalos iguais (5)', jk: 'Quebras naturais (5)', fx: 'Limites fixos' };
const OPS = { '>': '>', '>=': '≥', '<': '<', '<=': '≤' };

let R = [], RM = new Map(), UF = '', UFS = [], POLY = {}, BIOMA = [], UFL = [], BASEAGG = { by: new Map() };
// Pontos das entrevistas (seção 12.1): PTS = locais com coordenada (um ponto pode ter vários); PTSALL = todos os pontos, com ou sem local
let PTS = [], PTSALL = [];
const PCL = { A: '#1a7f3c', B: '#2f6fb0', C: '#c4761a', D: '#7a5a8c' }, PRL = { municipio: 'município citado', municipio_inferido: 'município inferido (conferir)', regiao_aprox: 'região aproximada' };
const PCD = { A: 'Combinação explícita e em operação', B: 'Combinação em proposta ou teste', C: 'Inclusão consolidada, recuperação a construir', D: 'Recuperação ou financiamento, inclusão a construir' };

// ---------- variáveis municipais (as mesmas do v1) ----------
const prA = k => 'pr_ag_' + k + '_rs', crA = k => 'cr_ag_' + k + '_vol_rs';
const mi = v => v == null ? null : v / 1e6; // R$ -> R$ mi
const rat = (a, b, m = 100) => a == null || !b ? null : m * a / b;
const V = {
  vbp: { l: 'VBP agropecuário', u: 'R$ mi', g: 'IBGE', ag: 'pr', f: (r, a) => mi(a ? r[prA(a)] : r.pr_agropecuaria_rs) },
  vbp_sh: { l: 'Participação do agrupamento no VBP', u: '%', g: 'IBGE', ag: 'need', f: (r, a) => a ? rat(r[prA(a)], r.pr_agropecuaria_rs) : null },
  vbp_agri: { l: 'VBP agrícola e extrativo', u: 'R$ mi', g: 'IBGE', f: r => mi(r.pr_agricola_rs) },
  vbp_pec: { l: 'VBP pecuário', u: 'R$ mi', g: 'IBGE', f: r => mi(r.pr_pecuaria_rs) },
  pec_med: { l: 'Pecuária apurada pelo IBGE', u: '%', g: 'IBGE', f: r => rat(r.pr_pec_medido_rs, r.pr_pecuaria_rs) },
  estab: { l: 'Estabelecimentos (2017)', u: 'n', g: 'IBGE', f: r => r.ca_estabelecimentos },
  af: { l: 'Agricultura familiar (2017)', u: '%', g: 'IBGE', f: r => rat(r.ca_af_estab, r.ca_estabelecimentos) },
  pbe: { l: 'Estabelecimentos Pronaf B (2017)', u: '%', g: 'IBGE', f: r => rat(r.ca_pronafb_estab, r.ca_estabelecimentos) },
  a20: { l: 'Estabelecimentos até 20 ha (2017)', u: '%', g: 'IBGE', f: r => r.ca_estab_ate20ha_pct },
  ater: { l: 'Receberam ATER (2017)', u: '%', g: 'IBGE', f: r => r.ca_ater_pct },
  mul: { l: 'Dirigidos por mulheres (2017)', u: '%', g: 'IBGE', f: r => r.ca_prod_fem_pct },
  neg: { l: 'Dirigidos por pretos ou pardos (2017)', u: '%', g: 'IBGE', f: r => r.ca_prod_negra_pct },
  cred: { l: 'Crédito rural', u: 'R$ mi', g: 'SICOR', ag: 'cr', f: (r, a) => mi(a ? r[crA(a)] : r.cr_volume_rs) },
  cred_sh: { l: 'Participação do agrupamento no crédito', u: '%', g: 'SICOR', ag: 'need', f: (r, a) => a ? rat(r[crA(a)], r.cr_volume_rs) : null },
  contr: { l: 'Contratos de crédito', u: 'n', g: 'SICOR', f: r => r.cr_contratos },
  ticket: { l: 'Ticket médio', u: 'R$ mil', g: 'SICOR', f: r => rat(r.cr_volume_rs, r.cr_contratos, 1e-3) },
  pronaf: { l: 'Pronaf no volume', u: '%', g: 'SICOR', f: r => rat(r.cr_pronaf_volume_rs, r.cr_volume_rs) },
  pronafb: { l: 'Pronaf B no volume', u: '%', g: 'SICOR', f: r => rat(r.cr_pronafb_volume_rs, r.cr_volume_rs) },
  inv: { l: 'Investimento no volume', u: '%', g: 'SICOR', f: r => rat(r.cr_investimento_rs, r.cr_volume_rs) },
  femc: { l: 'Contratos de mulheres (PF)', u: '%', g: 'SICOR', f: r => rat(r.cr_fem_contratos, r.cr_pf_contratos) },
  femv: { l: 'Volume de mulheres (PF)', u: '%', g: 'SICOR', f: r => rat(r.cr_fem_volume_rs, r.cr_pf_volume_rs) },
  trad: { l: 'Volume de povos tradicionais (PF)', u: '%', g: 'SICOR', f: r => rat(r.cr_trad_volume_rs, r.cr_pf_volume_rs) },
  cvbp: { l: 'Crédito por R$ produzido', u: 'centavos', g: 'SICOR', ag: 'both', f: (r, a) => a ? rat(r[crA(a)], r[prA(a)]) : rat(r.cr_volume_rs, r.pr_agropecuaria_rs) },
  n_im: { l: 'Imóveis (CAR)', u: 'n', g: 'Geo', geo: 1, f: (r, a, g) => g?.n ?? null },
  ar_im: { l: 'Área dos imóveis', u: 'ha', g: 'Geo', geo: 1, f: (r, a, g) => g?.area ?? null },
  deg: { l: 'Área potencialmente degradada', u: 'ha', g: 'Geo', geo: 1, f: (r, a, g) => g?.deg ?? null },
  ...Object.fromEntries([['ag', 'Agricultura', 0], ['pa', 'Pastagem', 1], ['mo', 'Mosaico de usos', 2], ['vn', 'Vegetação nativa', 3]].flatMap(([k, l, i]) => [
    ['u_' + k, { l: 'Área de ' + l.toLowerCase(), u: 'ha', g: 'Geo', geo: 1, f: (r, a, g) => g?.u?.[i] ?? null }],
    ['f_' + k, { l: l + ' potencialmente degradada', u: 'ha', g: 'Geo', geo: 1, f: (r, a, g) => g?.f?.[i] ?? null }],
    ['p_' + k, { l: l + ': % degradada', u: '%', g: 'Geo', geo: 1, f: (r, a, g) => g?.f ? rat(g.f[i], g.u[i]) : null }]])),
  degp: { l: 'Área degradada / área dos imóveis', u: '%', g: 'Geo', geo: 1, f: (r, a, g) => g ? rat(g.deg, g.area) : null },
  eleg: { l: 'Área degradada em imóveis elegíveis', u: 'ha', g: 'Geo', geo: 1, f: (r, a, g) => g?.elig ?? null },
  aptp: { l: 'Imóveis elegíveis (todas as salvaguardas)', u: '%', g: 'Geo', geo: 1, f: (r, a, g) => g ? rat(g.apt, g.n) : null },
};
// APLs (seção 12.2). Variáveis sim/não (bin) só no recorte e na hachura; escolher a variável = "sim" (seção 22)
const APLG = [['bovinocultura', 'Bovinocultura e pecuária', '#8c4a2f'], ['caprinovinocultura', 'Caprinovinocultura', '#d17a3a'], ['agricultura', 'Agricultura e agropecuária', '#4f6b55'],
  ['fruticultura', 'Fruticultura', '#b84a6b'], ['apicultura', 'Apicultura', '#c9a227'], ['avicultura', 'Avicultura', '#e39a6f'], ['pesca', 'Pesca e aquicultura', '#2f6fb0'],
  ['textil', 'Têxtil, confecção e artesanato', '#6f5ba7'], ['mineral', 'Mineral e cerâmica', '#7a7f7c'], ['turismo', 'Turismo', '#3d9e8c'], ['outros', 'Outros (indústria e serviços)', '#b0b6b2']];
// APL: uma linha por município × APL, com nomes curtos: c codmun, id apl_id, n nome, s setor_grupo, so setor da planilha, cp cidade polo, uf, cpc codmun da cidade polo (ou null)
let APL = [], APLM = new Map();
const aplOf = c => APLM.get(c) || [];
Object.assign(V, {
  tem_apl: { l: 'Tem APL (Observatório 2022)', u: '1 = sim', g: 'APL', bin: 1, f: r => APL.length ? (aplOf(r.codmun).length ? 1 : 0) : null },
  n_apls: { l: 'Nº de APLs no município', u: 'n', g: 'APL', f: r => APL.length ? aplOf(r.codmun).length : null },
  ...Object.fromEntries(APLG.map(([k, l]) => ['tem_apl_setor_' + k, { l: 'Tem APL — ' + l.toLowerCase(), u: '1 = sim', g: 'APL', bin: 1, f: r => APL.length ? (aplOf(r.codmun).some(a => a.s === k) ? 1 : 0) : null }])),
});
for (const [c, l] of CRIT) V['n_' + c] = { l: 'Imóveis aptos — ' + l, u: 'n', g: 'Geo', geo: 1, f: (r, a, g) => g ? g[c] ?? null : null };
const vlab = k => V[k].bin ? V[k].l + '?' : V[k].l + ' (' + V[k].u + ')';
function varOptions(keys, sel) { const gs = [...new Set(keys.map(k => V[k].g))]; return gs.map(g => `<optgroup label="${g}">` + keys.filter(k => V[k].g === g).map(k => opt(k, vlab(k), k === sel)).join('') + '</optgroup>').join('') }
function agOptions(sel, kind) { const ks = Object.keys(AG).filter(k => kind === 'cr' ? k !== 'nao_classificado' : kind === 'pr' ? k !== 'base_forrageira' : k !== 'nao_classificado' && k !== 'base_forrageira'); return opt('', 'Todos', !sel) + ks.map(k => opt(k, AG[k], k === sel)).join('') }

// ---------- filtros de imóvel (iguais aos da aba 4 do v1) ----------
const TIPG = [['af', 'Agricultura familiar', [0, 1, 2, 3]], ['hib', 'Grupo híbrido', [4, 5]], ['eco', 'Potencial Eco Invest', [6, 7]]];
const ARG = [['up', 'Aumentou a aridez', [[0, 'A', 'já estava em ASD'], [1, 'B', 'entrou na ASD']]], ['eq', 'Estável', [[2, 'C', 'em ASD'], [3, 'D', 'fora da ASD']]], ['dn', 'Diminuiu a aridez', [[4, 'E', 'segue em ASD'], [5, 'F', 'saiu da ASD']]]];
const RFL = [['Muito baixo', 'par com SIGEF, AST ou PCT'], ['Baixo', '>70% em imóvel privado; pequeno/minifúndio em assentamento ou gleba pública'], ['Moderado-baixo', '>70% em área sem registro georreferenciado'], ['Moderado', 'demais casos'], ['Alto', 'sobreposição com TI, UCPI, TQ ou floresta pública tipo B']];
const SEM_F = () => ({ tip: new Set(TIP.keys()), ar: new Set(AR.keys()), rf: new Set(RF.keys()), up: [null, null, null, null], degmin: null, apt: 't' });
function ImovelFilters(el, onChange) {
  const grp = (cls, gk, label, items, name) => `<div class="grp g-${cls}"><label><input type="checkbox" data-grp="${gk}" checked> ${label}</label><div class="chk">${items.map(([i, l, sm]) => `<label><input type="checkbox" data-g="${name}" data-gr="${gk}" value="${i}" checked> ${esc(l)}${sm ? ` <small>${esc(sm)}</small>` : ''}</label>`).join('')}</div></div>`;
  el.innerHTML = `<fieldset class="sg"><legend>Salvaguardas e elegibilidade (Eco Invest)</legend><div class="seg" role="group" aria-label="Salvaguardas e elegibilidade">${[['s', 'Elegíveis'], ['n', 'Não elegíveis'], ['t', 'Todos']].map(([k, l]) => `<button type="button" data-apt="${k}" aria-pressed="${k === 't'}">${l}</button>`).join('')}</div><p class="hint">Elegível = apto em todos os critérios de salvaguarda (status do CAR, desmatamento, embargos, florestas públicas, UC, TI/TQ).</p></fieldset>
 <div class="maps2">
 <fieldset><legend>Tipologia<button type="button" class="info" data-fig="tip">ⓘ Como foi classificado</button></legend>${TIPG.map(([k, l, ix]) => grp(k, 't-' + k, l, ix.map(i => [i, TIP[i]]), 'tip')).join('')}</fieldset>
 <fieldset><legend>Dinâmica da aridez (ASD = área suscetível à desertificação)<button type="button" class="info" data-fig="ar2">ⓘ Como foi classificado</button><button type="button" class="info" data-fig="ar">ⓘ Mapa</button></legend>${ARG.map(([k, l, it]) => grp(k, 'a-' + k, l, it.map(([i, c, d]) => [i, c, d]), 'ar')).join('')}
 <div class="quick"><button data-q="asd">Só em ASD hoje (A, B, C, E)</button><button data-q="noasd">Só fora de ASD (D, F)</button><button data-q="all">Todas</button></div></fieldset>
 <fieldset><legend>Risco fundiário<button type="button" class="info" data-fig="rf">ⓘ Como foi classificado</button></legend><div class="chk" style="display:grid;gap:4px">${RFL.map(([l, d], i) => `<label><input type="checkbox" data-g="rf" value="${i}" checked> ${l} <small>(${esc(d)})</small></label>`).join('')}</div></fieldset>
 <fieldset><legend>Uso da terra (% da área do imóvel)</legend><div class="uf">${USOS.map(([l, col], u) => `<div class="urow"><span><span class="dot" style="--bc:${col}"></span>${l}</span><div class="seg" role="group" aria-label="Filtro de ${l}">${[['none', 'Sem filtro'], ['>=', '≥'], ['<=', '≤']].map(([v, t]) => `<button type="button" data-u="${u}" data-uop="${v}" aria-pressed="${v === 'none'}">${t}</button>`).join('')}</div><input type="number" data-upx="${u}" min="0" max="100" placeholder="%" disabled><span class="u">% do imóvel</span></div>`).join('')}</div></fieldset>
 <fieldset><legend>Área potencialmente degradada<button type="button" class="info" data-fig="deg">ⓘ Como foi classificado</button></legend>
 <div class="fr">Área potencialmente degradada ≥ <input type="number" data-k="degmin" min="0" placeholder="ha"><span class="u">ha</span></div>
 <div><button class="clr" data-reset style="--bc:#4f6b55">Limpar filtros de imóvel</button></div></fieldset></div>`;
  const up = [null, null, null, null];
  const setUp = (u, op) => { el.querySelectorAll(`[data-u="${u}"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.uop === op)); const inp = el.querySelector(`[data-upx="${u}"]`); inp.disabled = op === 'none'; if (op === 'none') { inp.value = ''; up[u] = null } else up[u] = { op, x: inp.value === '' ? null : +inp.value } };
  let apt = 't'; const setApt = v => { apt = v; el.querySelectorAll('[data-apt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.apt === v)) };
  const sync = () => el.querySelectorAll('[data-grp]').forEach(g => { const ch = [...el.querySelectorAll(`[data-gr="${g.dataset.grp}"]`)], n = ch.filter(x => x.checked).length; g.checked = n === ch.length; g.indeterminate = n > 0 && n < ch.length });
  let t = null; const deb = () => { clearTimeout(t); t = setTimeout(onChange, 250) };
  el.addEventListener('change', e => { const g = e.target.dataset.grp; if (g) el.querySelectorAll(`[data-gr="${g}"]`).forEach(x => x.checked = e.target.checked); sync(); onChange() });
  el.addEventListener('input', e => { const u = e.target.dataset.upx; if (u != null && up[+u]) up[+u].x = e.target.value === '' ? null : +e.target.value; if (e.target.type === 'number') deb() });
  el.addEventListener('click', e => {
    const qk = e.target.dataset.q; if (qk) { el.querySelectorAll('[data-g=ar]').forEach(x => x.checked = qk === 'all' || (qk === 'asd') === [0, 1, 2, 4].includes(+x.value)); sync(); onChange() }
    if (e.target.dataset.reset != null) { el.querySelectorAll('input[type=checkbox]').forEach(x => x.checked = true); [0, 1, 2, 3].forEach(u => setUp(u, 'none')); el.querySelector('[data-k=degmin]').value = ''; setApt('t'); sync(); onChange() }
    const a = e.target.dataset.apt; if (a) { setApt(a); onChange() }
    const uo = e.target.dataset.uop; if (uo) { setUp(+e.target.dataset.u, uo); onChange() }
  });
  return {
    get() {
      const g = n => new Set([...el.querySelectorAll(`[data-g=${n}]:checked`)].map(x => +x.value)); const v = el.querySelector('[data-k=degmin]').value;
      return { tip: g('tip'), ar: g('ar'), rf: g('rf'), up: up.map(f => f && f.x != null && isFinite(f.x) ? { ...f } : null), degmin: v === '' ? null : +v, apt }
    },
    json() { const f = this.get(); return { tipologias: [...f.tip].map(i => TIP[i]), aridez: [...f.ar].map(i => AR[i]), risco_fundiario: [...f.rf].map(i => RFL[i][0]), filtros_uso_pct: f.up.map((x, i) => x ? { uso: USOS[i][0], op: x.op, pct: x.x } : null).filter(Boolean), area_degradada_min_ha: f.degmin, salvaguardas: { s: 'elegiveis', n: 'nao_elegiveis', t: 'todos' }[f.apt] } }
  };
}
function imovelChips(fi) {
  const ch = [], off = (set, n, labs, name) => set.size < n ? `<span class="chip" style="--bc:#c4761a">${name}: ${[...set].sort().map(i => labs[i]).join(', ') || 'nenhum'}</span>` : '';
  ch.push(off(fi.tip, 8, TIP, 'Tipologias'), off(fi.ar, 6, AR, 'Aridez'), off(fi.rf, 5, RFL.map(r => r[0]), 'Risco'));
  fi.up.forEach((x, i) => { if (x) ch.push(`<span class="chip" style="--bc:#c4761a">${USOS[i][0]} ${x.op === '>=' ? '≥' : '≤'} ${fmt(x.x)}% do imóvel</span>`) });
  if (fi.degmin != null) ch.push(`<span class="chip" style="--bc:#c4761a">Degradada ≥ ${fmt(fi.degmin)} ha</span>`);
  if (fi.apt !== 't') ch.push(`<span class="chip" style="--bc:#c4761a">${fi.apt === 's' ? 'Só elegíveis' : 'Só não elegíveis'}</span>`);
  return ch.filter(Boolean);
}

// ---------- recorte: condições e escolha de municípios ----------
const universe = () => R.filter(r => !UF || r.uf === UF).map(r => r.codmun);
// Seletor de municípios por busca com caixas de marcar (recorte "Escolher municípios", seção 21.5)
function MunPicker(el, onChange) {
  const picked = new Set(); let qq = '';
  const lista = () => {
    const n = norm(qq), cs = universe().map(c => RM.get(c)).filter(Boolean).filter(r => !n || norm(r.municipio + ' ' + r.uf).includes(n)).sort((a, b) => a.municipio.localeCompare(b.municipio, 'pt'));
    return cs.slice(0, 80).map(r => `<label><input type="checkbox" data-mc="${r.codmun}"${picked.has(r.codmun) ? ' checked' : ''}> ${esc(r.municipio)} <em>${r.uf}</em></label>`).join('') + (cs.length > 80 ? `<p class="hint">Mostrando 80 de ${cs.length}. Refine a busca.</p>` : cs.length ? '' : '<p class="hint">Nenhum município com esse nome.</p>')
  };
  const chips = () => [...picked].map(c => RM.get(c)).filter(Boolean).sort((a, b) => a.municipio.localeCompare(b.municipio, 'pt')).map(r => `<span class="chip">${esc(r.municipio)}/${r.uf}<button data-mx="${r.codmun}" aria-label="Remover">×</button></span>`).join('');
  const draw = () => { el.innerHTML = `<div class="mp"><input type="search" data-mq placeholder="Buscar município: Petrolina, Juazeiro, Picos…" value="${esc(qq)}" aria-label="Buscar município"><div class="fr"><button class="btn" data-mall>Marcar os visíveis</button><button class="btn" data-mnone>Limpar escolha</button><span class="hint" data-mn>${picked.size} escolhido${picked.size === 1 ? '' : 's'}</span></div><div class="chips" data-mch>${chips()}</div><div class="mpl" data-ml>${lista()}</div></div>` };
  const upd = () => { el.querySelector('[data-mch]').innerHTML = chips(); el.querySelector('[data-mn]').textContent = `${picked.size} escolhido${picked.size === 1 ? '' : 's'}`; onChange() };
  el.addEventListener('input', e => { if (e.target.dataset.mq == null) return; qq = e.target.value; el.querySelector('[data-ml]').innerHTML = lista() });
  el.addEventListener('change', e => { const c = e.target.dataset.mc; if (c == null) return; e.target.checked ? picked.add(c) : picked.delete(c); upd() });
  el.addEventListener('click', e => {
    const t = e.target;
    if (t.dataset.mx != null) { picked.delete(t.dataset.mx); el.querySelector('[data-ml]').innerHTML = lista(); upd() }
    if (t.dataset.mall != null) { el.querySelectorAll('[data-mc]').forEach(i => picked.add(i.dataset.mc)); el.querySelector('[data-ml]').innerHTML = lista(); upd() }
    if (t.dataset.mnone != null) { picked.clear(); el.querySelector('[data-ml]').innerHTML = lista(); upd() }
  });
  draw(); return { get: () => picked, set(a) { picked.clear(); a.forEach(c => picked.add(c)); draw() }, refresh() { el.querySelector('[data-ml]').innerHTML = lista() }, json: () => [...picked] }
}
// Lista de condições. Variável sim/não (bin): sem operador nem valor; escolher a variável = "sim" (seção 22)
function FilterList(el, keys, onChange, title, single) {
  let rows = [];
  const novo = v => V[v].bin ? { v, ag: '', op: '>=', x: 1 } : { v, ag: '', op: '>', x: null };
  const rowHTML = (f, i) => { const v = V[f.v]; return `<div class="fr" data-i="${i}"><select data-k="v" aria-label="Variável">${varOptions(keys, f.v)}</select>${v.ag ? `<select data-k="ag" aria-label="Agrupamento">${agOptions(f.ag, v.ag)}</select>` : ''}${v.bin ? '<span class="u bin">sim</span>' : `<select data-k="op" aria-label="Operador">${Object.entries(OPS).map(([k, l]) => opt(k, l, k === f.op)).join('')}</select><input type="number" data-k="x" value="${f.x ?? ''}" step="any" aria-label="Valor"><span class="u">${esc(v.u)}</span>`}${single ? '' : `<button class="x" data-rm="${i}" aria-label="Remover condição">×</button>`}<span class="imp" data-imp></span></div>` };
  const draw = () => { el.innerHTML = (title ? `<div class="hint">${title}</div>` : '') + rows.map(rowHTML).join('') + (single ? '' : '<div><button class="btn add" data-add>+ Adicionar condição</button></div>') };
  const ok = f => f.x !== '' && f.x != null && isFinite(f.x);
  const api = {
    on: !single, get: () => !api.on ? [] : rows.filter(ok),
    set(r) { rows = r; draw() }, rows: () => rows, remove(i) { rows.splice(i, 1); draw(); onChange() },
    impact(fn) { el.querySelectorAll('[data-i]').forEach(d => { const f = rows[+d.dataset.i], t = d.querySelector('[data-imp]'); if (t) t.textContent = f && ok(f) ? fn(f) : '' }) },
    json: () => api.get().map(f => V[f.v].bin ? { variavel: f.v, valor: 'sim' } : { variavel: f.v, agrupamento: f.ag || null, op: f.op, valor: f.x, unidade: V[f.v].u })
  };
  el.addEventListener('click', e => { if (e.target.dataset.add != null) { rows.push(novo(keys[0])); draw(); onChange() } else if (e.target.dataset.rm != null) { rows.splice(+e.target.dataset.rm, 1); draw(); onChange() } });
  el.addEventListener('change', e => {
    const d = e.target.closest('[data-i]'); if (!d) return; const f = rows[+d.dataset.i], k = e.target.dataset.k;
    if (k === 'v') { const era = V[f.v]?.bin; f.v = e.target.value; f.ag = ''; if (V[f.v].bin) { f.op = '>='; f.x = 1 } else if (era) { f.op = '>'; f.x = null } draw() }
    else if (k === 'ag') f.ag = e.target.value; else if (k === 'op') f.op = e.target.value; onChange()
  });
  el.addEventListener('input', e => { if (e.target.dataset.k !== 'x') return; const d = e.target.closest('[data-i]'); rows[+d.dataset.i].x = e.target.value === '' ? null : +e.target.value; onChange() });
  draw(); return api;
}
const flabel = fs => fs.map(f => V[f.v].bin ? `${V[f.v].l}: sim` : `${V[f.v].l}${f.ag ? ' — ' + AG[f.ag] : ''} ${OPS[f.op]} ${fmt(f.x)} ${V[f.v].u}`).join(' e ');
// Geo: município com CAR mas sem imóvel que passe nos filtros vale zero (não "sem dado na fonte")
const GZ = Object.freeze({ n: 0, area: 0, deg: 0, elig: 0, apt: 0, u: [0, 0, 0, 0], f: [0, 0, 0, 0], ...Object.fromEntries(CRIT.map(([c]) => [c, 0])) });
const val = (cod, k, ag, g) => { const r = RM.get(cod); if (!r) return null; let o = g ? g.get(cod) : null; if (g && !o && BASEAGG.by.has(cod)) o = GZ; return V[k].f(r, ag || '', o) };
// Variáveis geo no recorte e na hachura contam todos os imóveis do município (agregação "todos", em cache)
function passes(cod, filters) {
  for (const f of filters) {
    const x = val(cod, f.v, f.ag, BASEAGG.by); if (x == null) return false;
    if (f.op === '>' && !(x > f.x) || f.op === '>=' && !(x >= f.x) || f.op === '<' && !(x < f.x) || f.op === '<=' && !(x <= f.x)) return false
  } return true
}

// ---------- classificação e cores ----------
function jenks(d, k) {
  const n = d.length; if (n <= k) return d.slice(0, -1); const L = [...Array(n + 1)].map(() => Array(k + 1).fill(0)), Vv = [...Array(n + 1)].map(() => Array(k + 1).fill(Infinity));
  for (let j = 1; j <= k; j++) { L[1][j] = 1; Vv[1][j] = 0 }
  for (let l = 2; l <= n; l++) { let s1 = 0, s2 = 0, w = 0, v = 0; for (let m = 1; m <= l; m++) { const i3 = l - m + 1, x = d[i3 - 1]; s2 += x * x; s1 += x; w++; v = s2 - s1 * s1 / w; const i4 = i3 - 1; if (i4) for (let j = 2; j <= k; j++)if (Vv[l][j] >= v + Vv[i4][j - 1]) { L[l][j] = i3; Vv[l][j] = v + Vv[i4][j - 1] } } L[l][1] = 1; Vv[l][1] = v }
  const b = []; let kk = n; for (let j = k; j >= 2; j--) { const id = L[kk][j] - 2; b.unshift(d[id]); kk = L[kk][j] - 1 } return b
}
function breaksFor(vals, m, fixed) {
  const v = vals.filter(x => x != null && isFinite(x) && x !== 0).sort((a, b) => a - b); if (!v.length) return [];
  if (m === 'fx') return String(fixed || '').split(/[;\s]+/).map(s => parseFloat(s.replace(/\./g, '').replace(',', '.'))).filter(isFinite).sort((a, b) => a - b);
  if (m === 'eq') { const a = v[0], z = v[v.length - 1]; return [1, 2, 3, 4].map(i => a + (z - a) * i / 5) }
  if (m === 'jk') { const s = v.length > 800 ? v.filter((_, i) => i % Math.ceil(v.length / 800) === 0) : v; return jenks(s, 5) }
  const n = { q4: 4, q5: 5, q10: 10 }[m]; return [...new Set([...Array(n - 1)].map((_, i) => v[Math.min(v.length - 1, Math.floor((i + 1) * v.length / n))]))]
}
const clsOf = (x, b) => { let i = 0; while (i < b.length && x > b[i]) i++; return i };
function ramp(p, n) { const s = PAL[p][1]; if (n <= 1) return [s[s.length - 1]]; return [...Array(n)].map((_, i) => { const t = i / (n - 1) * (s.length - 1), a = Math.floor(t), f = t - a, c1 = s[a], c2 = s[Math.min(a + 1, s.length - 1)]; const h = (c, o) => parseInt(c.substr(o, 2), 16); return '#' + [1, 3, 5].map(o => Math.round(h(c1, o) + (h(c2, o) - h(c1, o)) * f).toString(16).padStart(2, '0')).join('') }) }
const legendCtl = () => `<label>Classificação <select data-k="m">${Object.entries(METH).map(([k, l]) => opt(k, l, k === 'q5')).join('')}</select></label>
 <label data-fx hidden>Limites (separados por ;) <input type="text" data-k="fx" placeholder="10; 50; 100"></label>
 <label>Paleta <select data-k="p">${Object.entries(PAL).map(([k, [l]]) => opt(k, l, k === 'lr')).join('')}</select></label>`;

// ---------- desenho do mapa (drawMap do v1 + número no ponto, tracejado e losango da cidade polo) ----------
let HID = 0;
const ptsU = () => { const m = new Map(); for (const p of PTS) if (!m.has(p.id)) m.set(p.id, p); return [...m.values()] };
const ptsTxt = p => norm(`#${p.id} ${p.org} ${p.cadeia} ${p.local} ${p.mun} ${p.obs || ''} classe ${p.classe}`);
const ZOOM_UI = `<div class="zoomc" role="group" aria-label="Zoom do mapa"><button type="button" data-z="in" aria-label="Aproximar" title="Aproximar">+</button><button type="button" data-z="out" aria-label="Afastar" title="Afastar">−</button><button type="button" data-z="0" aria-label="Voltar à seleção" title="Voltar à seleção">⟲</button><button type="button" data-z="all" aria-label="Ver o bioma inteiro" title="Ver o bioma inteiro">⤢</button></div><div class="zhint" hidden>Use Ctrl + roda do mouse (⌘ no Mac) ou os botões para aproximar</div>`;
// Zoom e arrasto (seção 16). Os marcadores (pontos e losangos) não escalam: só mudam de posição.
function zoomable(box, W, H, pid, C) {
  const svg = box.querySelector('svg'), zg = svg.querySelector('.zg'), pat = svg.querySelector('#' + pid), zp = svg.querySelector('.zp'), hint = box.querySelector('.zhint'), Z = box._z;
  const M = 12, SMIN = Math.min(1, (W - 2 * M) / (C[2] - C[0]), (H - 2 * M) / (C[3] - C[1])), lim = (t, a, b, L) => { const lo = Math.min(M - a * Z.s, L - M - b * Z.s), hi = Math.max(M - a * Z.s, L - M - b * Z.s); return Math.min(hi, Math.max(lo, t)) };
  const clamp = () => { Z.s = Math.min(12, Math.max(SMIN, Z.s)); Z.tx = lim(Z.tx, C[0], C[2], W); Z.ty = lim(Z.ty, C[1], C[3], H) };
  const apply = () => {
    clamp(); zg.setAttribute('transform', `translate(${Z.tx.toFixed(2)},${Z.ty.toFixed(2)}) scale(${Z.s.toFixed(4)})`);
    if (pat) pat.setAttribute('patternTransform', `scale(${(1 / Z.s).toFixed(4)}) rotate(45)`);
    zp.querySelectorAll('[data-bx]').forEach(m => m.setAttribute('transform', `translate(${(+m.dataset.bx * Z.s + Z.tx).toFixed(1)},${(+m.dataset.by * Z.s + Z.ty).toFixed(1)})`));
    const ini = Math.abs(Z.s - 1) < 1e-3 && Math.abs(Z.tx) < .5 && Math.abs(Z.ty) < .5, todo = Z.s <= SMIN + 1e-3;
    box.classList.toggle('zoomed', !ini); box.querySelector('[data-z=out]').disabled = todo; box.querySelector('[data-z="0"]').disabled = ini; box.querySelector('[data-z=all]').disabled = todo || SMIN > .999; box.querySelector('[data-z=in]').disabled = Z.s >= 11.999;
  };
  const toSvg = (cx, cy) => { const r = svg.getBoundingClientRect(); return [(cx - r.left) * W / r.width, (cy - r.top) * H / r.height] };
  const zoomAt = (f, px = W / 2, py = H / 2) => { const s1 = Math.min(12, Math.max(SMIN, Z.s * f)), k = s1 / Z.s; Z.tx = px - (px - Z.tx) * k; Z.ty = py - (py - Z.ty) * k; Z.s = s1; apply() };
  box.querySelector('.zoomc').onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; const z = b.dataset.z; if (z === '0') { Z.s = 1; Z.tx = Z.ty = 0; apply() } else if (z === 'all') { Z.s = SMIN; Z.tx = (W - (C[0] + C[2]) * SMIN) / 2; Z.ty = (H - (C[1] + C[3]) * SMIN) / 2; apply() } else zoomAt(z === 'in' ? 1.6 : 1 / 1.6) };
  let ht;
  svg.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey)) { if (hint) { hint.hidden = false; clearTimeout(ht); ht = setTimeout(() => hint.hidden = true, 1400) } return }
    e.preventDefault(); const [px, py] = toSvg(e.clientX, e.clientY); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)), px, py);
  }, { passive: false });
  svg.addEventListener('dblclick', e => { e.preventDefault(); const [px, py] = toSvg(e.clientX, e.clientY); zoomAt(e.shiftKey ? 1 / 2 : 2, px, py) });
  let drag = null;
  svg.addEventListener('pointerdown', e => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, tx: Z.tx, ty: Z.ty, moved: false }; svg.setPointerCapture(e.pointerId) });
  svg.addEventListener('pointermove', e => {
    if (!drag) return; const r = svg.getBoundingClientRect(), dx = (e.clientX - drag.x) * W / r.width, dy = (e.clientY - drag.y) * H / r.height;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return; drag.moved = true; box.classList.add('panning'); Z.tx = drag.tx + dx; Z.ty = drag.ty + dy; apply();
  });
  const end = () => { drag = null; box.classList.remove('panning') }; svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  apply();
}
// Divisas entre UFs derivadas das bordas compartilhadas da malha (seção 18), quando a malha não traz a camada uf
function limitesUF() {
  const seg = new Map();
  for (const [c, rs] of Object.entries(POLY)) for (const r of rs) for (let i = 0; i < r.length - 1; i++) {
    const a = r[i], b = r[i + 1], ka = a.join(), kb = b.join(), k = ka < kb ? ka + '|' + kb : kb + '|' + ka;
    const e = seg.get(k); if (e) e.u.add(c.slice(0, 2)); else seg.set(k, { a, b, u: new Set([c.slice(0, 2)]) });
  }
  return [...seg.values()].filter(e => e.u.size > 1).map(e => [e.a, e.b]);
}
// centroide (lon/lat) do maior anel do município, para o losango da cidade polo
const CENT = new Map();
function centro(c) {
  if (CENT.has(c)) return CENT.get(c); let best = null, ba = 0;
  for (const r of POLY[c] || []) { let a = 0, cx = 0, cy = 0; for (let i = 0; i < r.length - 1; i++) { const [x0, y0] = r[i], [x1, y1] = r[i + 1], f = x0 * y1 - x1 * y0; a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f } if (Math.abs(a) > ba) { ba = Math.abs(a); best = [cx / (3 * a), cy / (3 * a)] } }
  CENT.set(c, best); return best
}
// o: {cods, inSet, vals:Map, breaks, colors, cat:Map(cod→cor)|null, hatch:Set, hatchLabel, unit, title, pts:(p)→estilo|null, marks:[{c,t}], tipf}
function drawMap(box, o) {
  const W = box.clientWidth, H = box.clientHeight; if (!W) return;
  const drawn = o.cods.filter(c => o.inSet.has(c));
  if (!drawn.length) { box.innerHTML = '<p class="q" style="padding:16px">Nenhum município na seleção.</p>'; return }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const c of drawn) for (const r of POLY[c] || []) for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  const k = Math.cos((y0 + y1) / 2 * Math.PI / 180), pad = 12, s = Math.min((W - 2 * pad) / ((x1 - x0) * k || 1), (H - 2 * pad) / ((y1 - y0) || 1));
  const ox = (W - (x1 - x0) * k * s) / 2, oy = (H - (y1 - y0) * s) / 2, PX = ([x, y]) => [(x - x0) * k * s + ox, (y1 - y) * s + oy], P = q => PX(q).map(v => v.toFixed(1)).join(',');
  const ringsPath = rs => rs.map(r => 'M' + r.map(P).join('L') + 'Z').join('');
  const path = c => ringsPath(POLY[c] || []);
  const id = 'h' + (++HID);
  const zkey = [x0, x1, y0, y1, W, H].map(v => v.toFixed(4)).join();
  if (box._zk !== zkey) { box._z = { s: 1, tx: 0, ty: 0 }; box._zk = zkey }
  let g = `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--ink);stroke-width:1.3"/></pattern></defs><g class="zg">`;
  for (const c of drawn) {
    const x = o.vals.get(c);
    const fill = o.cat ? (o.cat.get(c) || 'var(--blank)') : x == null ? 'var(--nd)' : x === 0 ? 'var(--zero)' : o.colors[clsOf(x, o.breaks)];
    g += `<path class="m" data-c="${c}" d="${path(c)}" fill="${fill}" fill-rule="evenodd"/>`;
  }
  if (o.hatch) for (const c of drawn) if (o.hatch.has(c)) g += `<path d="${path(c)}" fill="url(#${id})" fill-rule="evenodd" pointer-events="none"/>`;
  if (UFL.length) g += `<path class="ufl" d="${UFL.map(l => 'M' + l.map(P).join('L')).join('')}" pointer-events="none"/>`;
  if (BIOMA.length) g += `<path class="bioma" d="${ringsPath(BIOMA)}" pointer-events="none"/>`;
  // marcadores: losangos das cidades polo e pontos (vários no mesmo município ficam lado a lado)
  let pts = '';
  const mk = (x, y, inner) => `<g class="pm" data-bx="${x.toFixed(1)}" data-by="${y.toFixed(1)}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})">${inner}</g>`;
  const dset = new Set(drawn);
  for (const m of o.marks || []) { if (!dset.has(m.c)) continue; const ct = centro(m.c); if (!ct) continue; const [x, y] = PX(ct); pts += mk(x, y, `<path data-mk="${esc(m.t)}" d="M0,-8L7,0L0,8L-7,0Z" style="fill:#111;stroke:#fff;stroke-width:1.5;cursor:pointer"/>`) }
  if (o.pts) {
    const grp = {};
    PTS.forEach((p, i) => { if (dset.has(p.codmun) && o.pts(p)) (grp[p.codmun] = grp[p.codmun] || []).push(i) });
    for (const ids of Object.values(grp)) ids.forEach((i, j) => {
      const p = PTS[i], st = o.pts(p), [x, y] = PX([p.lon, p.lat]), n = ids.length, off = st.lab ? 10.5 : 7, r = st.lab ? 9 : 6;
      const dx = n > 1 ? off * Math.cos(2 * Math.PI * j / n) : 0, dy = n > 1 ? off * Math.sin(2 * Math.PI * j / n) : 0;
      pts += mk(x + dx, y + dy, `<circle r="${r + 2.5}" fill="#fff" pointer-events="none"/><circle data-pt="${i}" r="${r}" style="fill:${st.fill};stroke:${st.stroke};stroke-width:${st.w};${st.dash ? 'stroke-dasharray:3 2;' : ''}cursor:pointer"/>` + (st.lab ? `<text dy=".35em" text-anchor="middle" style="fill:${st.tc || '#fff'}">${esc(st.lab)}</text>` : ''));
    });
  }
  g += `</g><g class="zp">${pts}</g>`;
  box.innerHTML = `<svg role="img" viewBox="0 0 ${W} ${H}" aria-label="${esc(o.title || 'Mapa municipal')}">${g}</svg>${ZOOM_UI}<div class="tip" hidden></div>`;
  let cx0 = 0, cy0 = 0, cx1 = W, cy1 = H; // área navegável: quadro inicial ∪ bioma inteiro
  for (const r of (BIOMA.length ? BIOMA : Object.values(POLY).flat())) for (const q of r) { const [px, py] = PX(q); if (px < cx0) cx0 = px; if (px > cx1) cx1 = px; if (py < cy0) cy0 = py; if (py > cy1) cy1 = py }
  zoomable(box, W, H, id, [cx0, cy0, cx1, cy1]);
  const tip = box.querySelector('.tip');
  const show = (e, t) => { const b = box.getBoundingClientRect(); tip.textContent = t; tip.hidden = false; let lx = e.clientX - b.left + 12; if (lx > W - tip.offsetWidth - 4) lx = Math.max(4, e.clientX - b.left - tip.offsetWidth - 12); tip.style.left = lx + 'px'; tip.style.top = (e.clientY - b.top + 12) + 'px' };
  box.querySelector('svg').onmousemove = e => {
    const d = e.target.dataset || {};
    if (d.mk != null) return show(e, d.mk);
    if (d.pt != null) { const p = PTS[+d.pt]; return show(e, `#${p.id} ${p.org} · classe ${p.classe} · ${p.cadeia} · ${p.local} (${PRL[p.prec] || p.prec}${p.prec !== 'municipio' ? ': ' + p.mun + '/' + p.uf : ''})`) }
    const c = d.c; if (!c) { tip.hidden = true; return } const r = RM.get(c);
    if (o.tipf) return show(e, o.tipf(c, r) + (o.hatch && o.hatch.has(c) ? ' · hachura' : ''));
    const x = o.vals.get(c); show(e, `${r.municipio} (${r.uf}): ${x == null ? 'sem dado' : fmt(x) + ' ' + o.unit}${o.hatch && o.hatch.has(c) ? ' · hachura' : ''}`)
  };
  box.querySelector('svg').onmouseleave = () => tip.hidden = true;
}
const hatchLeg = o => o.hatch ? `<div><i style="background:repeating-linear-gradient(45deg,var(--ink) 0 1.5px,transparent 1.5px 5px)"></i>hachura: ${esc(o.hatchLabel)} <span class="u">(${[...o.hatch].filter(c => o.inSet.has(c)).length})</span></div>` : '';
const biomaLeg = () => (UFL.length ? `<div><i style="background:none;border:0;border-top:1.5px solid var(--ink);opacity:.6;height:0"></i>limite de UF</div>` : '') + (BIOMA.length ? `<div><i style="background:none;border:0;border-top:2px dashed var(--mut);height:0"></i>limite do bioma Caatinga (IBGE 2019)</div>` : '');
function legendHTML(o) {
  const n = o.breaks.length + 1, cnt = Array(n).fill(0); let nd = 0, z = 0;
  for (const c of o.cods) { if (!o.inSet.has(c)) continue; const x = o.vals.get(c); if (x == null) nd++; else if (x === 0) z++; else cnt[clsOf(x, o.breaks)]++ }
  const lab = i => i === 0 ? `até ${fmt(o.breaks[0])}` : i === n - 1 ? `acima de ${fmt(o.breaks[n - 2])}` : `${fmt(o.breaks[i - 1])} – ${fmt(o.breaks[i])}`;
  const idx = [...Array(n).keys()].reverse(); // do maior para o menor
  let h = `<b>${esc(o.title)} (${esc(o.unit)})</b>` + (n === 1 ? `<div><i style="background:${o.colors[0]}"></i>valores &gt; 0 (${cnt[0]})</div>` : idx.map(i => `<div><i style="background:${o.colors[i]}"></i>${lab(i)} <span class="u">(${cnt[i]})</span></div>`).join(''));
  if (z) h += `<div><i style="background:var(--zero)"></i>zero <span class="u">(${z})</span></div>`; if (nd) h += `<div><i style="background:var(--nd)"></i>sem dado na fonte <span class="u">(${nd})</span></div>`;
  return h + hatchLeg(o) + biomaLeg()
}
// Recorte = municípios no mapa; hachura = municípios da UF do topo que atendem à condição (dentro ou fora do recorte) (seção 19.5)
function hatchMetric(cods, inSet, hatch, hlab) {
  if (!hatch) return '';
  const Y = cods.filter(c => hatch.has(c)).length, X = inSet.size, A = cods.filter(c => inSet.has(c) && hatch.has(c)).length;
  return `<div class="hm"><div class="hmt"><b>Recorte × hachura</b><span>${esc(hlab || '')}</span></div><div class="hmg">
 <div><span>Recorte</span><b>${nf0.format(X)}</b></div><div><span>Hachura</span><b>${nf0.format(Y)}</b></div>
 <div class="hmA"><span>Coincidência (nos dois)</span><b>${nf0.format(A)}</b><em>${pc(A, X)} do recorte · ${pc(A, Y)} da hachura</em></div>
 <div><span>Só no recorte</span><b>${nf0.format(X - A)}</b></div><div><span>Só na hachura</span><b>${nf0.format(Y - A)}</b><em>fora do mapa</em></div></div></div>`
}

// ---------- pop-ups "ⓘ Como foi classificado" (figuras em ../assets/) ----------
const FIG = {
  tip: { t: 'Classificação dos imóveis por tipologia', cap: 'Figura 45. Árvore de classificação dos imóveis (Relatório 2, p. 79). Cada cadastro recebe uma só tipologia: a do primeiro critério atendido.', img: '../assets/fig45_arvore_tipologia.png', dl: '../assets/fig46_mapa_tipologia.jpg', dlt: 'Baixar Figura 46 (mapa do CAR por tipologia)' },
  ar2: { t: 'Classes de dinâmica da aridez', cap: 'Diagrama das classes A–F de dinâmica da aridez e das ASD, a partir dos Quadros 4 e 5 e das Tabelas 14 e 15 do Relatório 2.', img: '../assets/diagrama_dinamica_aridez.png', dl: '../assets/diagrama_dinamica_aridez.png', dlt: 'Baixar diagrama' },
  ar: { t: 'Dinâmica da aridez e ASD', cap: 'Figura 51. Distribuição espacial das classes A–F de dinâmica da aridez e enquadramento climático como ASD no bioma Caatinga (Relatório 2, p. 107).', img: '../assets/fig51_mapa_aridez.jpg', dl: '../assets/fig51_mapa_aridez.jpg', dlt: 'Baixar Figura 51' },
  rf: { t: 'Classificação do risco fundiário', cap: 'Figura 50. Árvore de classificação do risco fundiário (Relatório 2, p. 102).', img: '../assets/fig50_arvore_risco.png', dl: '../assets/fig50_arvore_risco.png', dlt: 'Baixar Figura 50' },
  deg: { t: 'Área potencialmente degradada', cap: 'Árvore de classificação das áreas potencialmente degradadas, a partir do Quadro 3 e da Tabela 8 do Relatório 2. No BI, a área potencialmente degradada considera agricultura + pastagem + mosaico de usos.', img: '../assets/diagrama_areas_degradadas.png', dl: '../assets/diagrama_areas_degradadas.png', dlt: 'Baixar diagrama' },
};
function openFig(k) {
  const f = FIG[k]; $('fig-t').textContent = f.t; $('fig-cap').textContent = f.cap;
  $('fig-body').innerHTML = `<img src="${f.img}" alt="${esc(f.cap)}">`;
  const im = $('fig-body').querySelector('img'); if (im) im.onerror = () => { $('fig-body').innerHTML = `<div class="ph-fig">Não foi possível abrir a imagem.<br><b>${esc(f.cap)}</b></div>` };
  const dl = $('fig-dl'); dl.hidden = !f.dl; if (f.dl) { dl.href = f.dl; dl.textContent = f.dlt; dl.setAttribute('download', f.dl.split('/').pop()) }
  $('fig-ov').hidden = false; $('fig-x').focus();
}
const figClose = () => { $('fig-ov').hidden = true; document.querySelector('.figm').classList.remove('full'); $('fig-ov').classList.remove('fig-ov-full'); $('fig-exp').textContent = 'Expandir' };

// ---------- barras de composição por tipologia (seção 19.1) ----------
const TIPC = ['#1a5e34', '#2f7d4a', '#4f9a63', '#7cb88a', '#c4761a', '#e0a35a', '#2b5f93', '#6f9cc8'];
const TIPGC = { af: '#2f7d4a', hib: '#c4761a', eco: '#2b5f93' };
let COMP_T = [];
function compBars(t) { // t: [{n, area, deg}] na ordem de TIP
  const row = (k, lab, u) => {
    const T = t.reduce((a, x) => a + x[k], 0); if (!T) return `<div class="cb"><div class="cbl">${lab}</div><p class="hint">Sem imóveis na seleção.</p></div>`;
    const seg = t.map((x, i) => { const w = 100 * x[k] / T; return w <= 0 ? '' : `<i data-ti="${i}" style="width:${w}%;background:${TIPC[i]}">${w >= 7 ? esc(TIP[i]) : ''}</i>` }).join('');
    const grp = TIPG.map(([g, gl, ix]) => { const v = ix.reduce((a, i) => a + t[i][k], 0), w = 100 * v / T; return w <= 0 ? '' : `<span style="width:${w}%;--gc:${TIPGC[g]}" title="${esc(gl)}: ${pc(v, T)}">${w >= 12 ? esc(gl) + ' ' + pc(v, T) : w >= 5 ? pc(v, T) : ''}</span>` }).join('');
    return `<div class="cb"><div class="cbl">${lab} <em>${nf0.format(T)} ${u}</em></div><div class="cbg">${grp}</div><div class="cbb">${seg}</div></div>`
  };
  const med = TIPG.map(([g, gl, ix]) => {
    const n = ix.reduce((a, i) => a + t[i].n, 0), ar = ix.reduce((a, i) => a + t[i].area, 0), dg = ix.reduce((a, i) => a + t[i].deg, 0);
    return `<div style="--gc:${TIPGC[g]}"><b>${esc(gl)}</b><span>${n ? fmt(ar / n) + ' ha' : '—'} <em>área média</em></span><span>${n ? fmt(dg / n) + ' ha' : '—'} <em>degradada média</em></span></div>`
  }).join('');
  return `<div class="comp"><div class="comph"><b>Composição da seleção por tipologia</b><button class="info" data-fig="tip" type="button">ⓘ Como foi classificado</button></div>${row('n', 'Imóveis', 'imóveis')}${row('deg', 'Área pot. degradada', 'ha')}<div class="cbm">${med}</div><div class="cbtip" hidden></div></div>`
}

// ---------- APLs × pontos das entrevistas ----------
// RASCUNHO de correspondência setor do APL → pontos das entrevistas (seção 20). p = cadeia principal do ponto; c = cadeia citada entre outras. Pedro revisa.
const CORR = { apicultura: { 13: 'p', 4: 'c', 6: 'c' }, caprinovinocultura: { 12: 'p', 16: 'p', 4: 'c' }, bovinocultura: { 17: 'p' }, fruticultura: { 1: 'p', 4: 'c', 6: 'c' }, agricultura: { 3: 'p', 8: 'p', 14: 'p', 21: 'p', 4: 'c', 18: 'c' }, textil: { 15: 'p', 14: 'c' }, avicultura: {}, pesca: {}, mineral: {}, turismo: {}, outros: {} };
const RELT = { p: 'cadeia principal', c: 'cadeia citada', e: 'escolhido' };
const CATP = ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e', '#e6ab02', '#a6761d', '#1f78b4', '#b2df8a', '#fb9a99'];
const aplSt = { sel: null, open: new Set(), q: '', off: new Set(), cor: 'so', pp: { cad: true, polo: true, out: false }, outSel: new Set(), pc: 'df' };
let POLO_OK = 0, POLO_TOT = 0; // APLs da base com cidade polo reconhecida no mapa
// Árvore setor → APLs isolados com busca (como a tipologia)
function aplTree(inUF) {
  const n = norm(aplSt.q), by = new Map(); for (const a of inUF) { if (!by.has(a.id)) by.set(a.id, { id: a.id, n: a.n, s: a.s, cp: a.cp, m: 0 }); by.get(a.id).m++ }
  return APLG.map(([k, l, c]) => {
    const it = [...by.values()].filter(a => a.s === k).sort((a, b) => a.n.localeCompare(b.n, 'pt')); if (!it.length) return '';
    const vis = it.filter(a => !n || norm(a.n + ' ' + (a.cp || '') + ' ' + l).includes(n)); if (n && !vis.length) return '';
    const ns = it.filter(a => aplSt.sel.has(a.id)).length, op = aplSt.open.has(k) || !!n;
    return `<div class="atg"><div class="atgh"><button class="atx" data-ag="${k}" aria-expanded="${op}" aria-label="Abrir ${esc(l)}">${op ? '▾' : '▸'}</button><label><input type="checkbox" data-as="${k}"${ns === it.length ? ' checked' : ''}${ns && ns < it.length ? ' data-ind' : ''}> <i style="background:${c}"></i><b>${esc(l)}</b> <em>${ns ? ns + ' de ' : ''}${it.length} APL${it.length === 1 ? '' : 's'}</em></label></div>` +
      (op ? `<div class="atgl">${vis.map(a => `<label><input type="checkbox" data-ai="${a.id}"${aplSt.sel.has(a.id) ? ' checked' : ''}> ${esc(a.n)} <em>${a.m} mun.${a.cp ? ' · polo: ' + esc(a.cp) : ''}</em></label>`).join('')}</div>` : '') + '</div>'
  }).join('') || '<p class="hint">Nenhum APL com esse nome.</p>'
}

// ---------- página única ----------
let intU, intMP, intF, intH, MODE = 'cont', VIEW = null, RSEQ = 0;
const intSt = { rc: 'todos', m: 'q5', p: 'lr', fx: '', mv: '__n', mag: '', h: false };
async function v2() {
  const my = ++RSEQ;
  const cods = universe(), cs = new Set(cods), fs = intSt.rc === 'sel' ? intU.get() : [], fi = intF.get();
  const uni = new Set(intSt.rc === 'mun' ? cods.filter(c => intMP.get().has(c)) : cods.filter(c => passes(c, fs)));
  // imóveis: funil sem filtros de imóvel → recorte → filtros
  let a0 = BASEAGG, agg = BASEAGG;
  if (status.imoveis) { a0 = await aggAll(SEM_F()); if (a0 === undefined) return; agg = await aggAll(fi); if (agg === undefined) return }
  if (my !== RSEQ) return;
  const sum = (a, set) => { let n = 0, area = 0, deg = 0; for (const [c, o] of a.by) if (set.has(c)) { n += o.n || 0; area += o.area || 0; deg += o.deg || 0 } return { n, area, deg } };
  const s0 = sum(a0, cs), s1 = sum(a0, uni), s2 = sum(agg, uni); s0.m = cods.length; s1.m = s2.m = uni.size;
  const sh = (a, b) => b ? ` <em>(${nf.format(100 * a / b)}%)</em>` : '';
  const card = (l, k, u) => `<div class="kc"><span class="l">${l}</span><b>${nf0.format(s2[k])}${u}</b><div class="f">${UF || 'Caatinga'} ${nf0.format(s0[k])} → recorte ${nf0.format(s1[k])}${sh(s1[k], s0[k])} → filtros ${nf0.format(s2[k])}${sh(s2[k], s0[k])}</div></div>`;
  $('k-int').innerHTML = card('Municípios', 'm', '') + card('Imóveis', 'n', '') + card('Área dos imóveis', 'area', ' ha') + card('Área pot. degradada', 'deg', ' ha');
  if (status.imoveis) { const tipSel = sumBy(agg.tip, uni, TIP); COMP_T = TIP.map(k => tipSel.get(k)); $('comp-int').innerHTML = compBars(COMP_T) } else $('comp-int').innerHTML = '';
  intU.impact(f => `elimina ${nf0.format(cods.filter(c => !passes(c, [f])).length)}`);
  // APLs marcados
  const inUF = APL.filter(a => cs.has(a.c)), cat = MODE === 'cat';
  if (!aplSt.sel) { aplSt.sel = new Set(inUF.filter(a => a.s === 'apicultura').map(a => a.id)); aplSt.open.add('apicultura') }
  const selA = [...new Map(inUF.filter(a => aplSt.sel.has(a.id)).map(a => [a.id, a])).values()], mset = new Set(inUF.filter(a => aplSt.sel.has(a.id)).map(a => a.c));
  const setSel = [...new Set(selA.map(a => a.s))], SG = APLG.filter(g => setSel.includes(g[0])), corS = SG.length === 1 ? SG[0][2] : '#7a5a8c';
  const sv = $('v2-show');
  if (cat) {
    const at = sv.querySelector('[data-at]'), sy = at.scrollTop; at.innerHTML = aplTree(inUF); at.scrollTop = sy; at.querySelectorAll('[data-ind]').forEach(x => x.indeterminate = true);
    sv.querySelector('[data-acs]').innerHTML = [['so', 'Subgrupo (Setor Produtivo)'], ['apl', 'APL'], ['u', 'Cor única']].map(([k, l]) => `<button type="button" data-acor="${k}" aria-pressed="${aplSt.cor === k}">${l}</button>`).join('');
    sv.querySelector('[data-ach]').textContent = (aplSt.cor === 'so' ? 'Cada cor é um valor da coluna "Setor Produtivo*" da planilha (apl_municipio.setor), que o BI agrupa no setor.' : aplSt.cor === 'apl' ? 'Cada cor é um APL. Até 10 cores; o resto fica cinza.' : 'Uma cor para todos os municípios dos APLs marcados.') +
      ` Cidade polo reconhecida em ${POLO_OK} de ${POLO_TOT} APLs da base; as demais estão fora da base ou com grafia não reconhecida.`;
  }
  const polos = new Map(); if (cat && aplSt.pp.polo) for (const a of selA) if (a.cpc && uni.has(a.cpc)) { const t = polos.get(a.cpc); polos.set(a.cpc, (t ? t + '; ' : '') + a.n) }
  const semPolo = selA.filter(a => !a.cpc).length, poloFora = selA.filter(a => a.cpc && !uni.has(a.cpc)).length;
  // pontos: da mesma cadeia (só APLs) e escolhidos; se o ponto é principal em algum setor, conta como principal
  const rel = {}; if (cat && aplSt.pp.cad) for (const g of setSel) for (const [i, r] of Object.entries(CORR[g] || {})) if (rel[i] !== 'p') rel[i] = r;
  if (aplSt.pp.out) for (const i of aplSt.outSel) if (!rel[i]) rel[i] = 'e';
  const ORD = { p: 0, c: 1, e: 2 }, ids = Object.keys(rel).sort((a, b) => ORD[rel[a]] - ORD[rel[b]] || a - b), ref = cat ? mset : uni, refN = cat ? (selA.length === 1 ? 'do APL' : 'dos APLs') : 'do recorte';
  const rows = ids.map(i => { const L = PTS.filter(p => p.id === i && uni.has(p.codmun)), d = L.filter(p => ref.has(p.codmun)).length, p0 = PTS.find(p => p.id === i) || PTSALL.find(p => p.id === i); return { i, r: rel[i], org: p0 ? p0.org : '#' + i, cls: p0 && p0.classe, L, d, f: L.length - d } });
  const ON = rows.filter(r => !aplSt.off.has(r.i)), nl = ON.reduce((a, r) => a + r.L.length, 0), nd = ON.reduce((a, r) => a + r.d, 0), nfo = nl - nd, npts = ON.filter(r => r.L.length).length;
  const nomeSel = !selA.length ? 'Nenhum APL marcado' : selA.length === 1 ? selA[0].n : SG.length === 1 && selA.length === new Set(inUF.filter(a => a.s === SG[0][0]).map(a => a.id)).size ? 'APLs de ' + SG[0][1].toLowerCase() : `${selA.length} APLs marcados`;
  const mInRec = [...mset].filter(c => uni.has(c)).length;
  const avisoPolo = aplSt.pp.polo && (semPolo || poloFora) ? `<br>${semPolo ? `${semPolo} sem polo reconhecido` : ''}${semPolo && poloFora ? ' · ' : ''}${poloFora ? `${poloFora} com polo fora do recorte` : ''}` : '';
  $('k-apl').innerHTML = (cat ? `<div class="kc"><span class="l">${esc(nomeSel)}</span><b>${nf0.format(mInRec)}</b><div class="f">municípios no recorte (de ${nf0.format(mset.size)} ${UF ? 'em ' + UF : 'na Caatinga'}) · ${polos.size} cidade${polos.size === 1 ? '' : 's'} polo ◆${avisoPolo}</div></div>` : '') +
    (ids.length ? `<div class="kc"><span class="l">Locais dos pontos das entrevistas</span><b>${nl}</b><div class="f">de ${npts} ponto${npts === 1 ? '' : 's'} no mapa</div></div><div class="kc"><span class="l">Locais dentro ${refN}</span><b style="color:#1a7f3c">${nd}</b><div class="f">${pc(nd, nl)} dos locais</div></div><div class="kc"><span class="l">Locais fora</span><b style="color:#d73027">${nfo}</b><div class="f">${pc(nfo, nl)} dos locais</div></div>` : '');
  // mapa
  const hs = intSt.h ? intH.get() : [], hatch = hs.length ? new Set(cods.filter(c => passes(c, hs))) : null, hlab = flabel(hs);
  const ptsF = p => !rel[p.id] || aplSt.off.has(p.id) ? null : aplSt.pc === 'cl'
    ? (p.prec === 'regiao_aprox' ? { fill: '#fff', stroke: PCL[p.classe], w: 2.5, lab: String(p.id), tc: PCL[p.classe], dash: rel[p.id] === 'c' } : { fill: PCL[p.classe] || '#555', stroke: '#fff', w: 1.5, lab: String(p.id), tc: '#fff', dash: rel[p.id] === 'c' })
    : (ref.has(p.codmun) ? { fill: '#1a7f3c', stroke: '#fff', w: 1.5, lab: String(p.id), tc: '#fff', dash: rel[p.id] === 'c' } : { fill: '#fff', stroke: '#d73027', w: 2.5, lab: String(p.id), tc: '#d73027', dash: rel[p.id] === 'c' });
  let o, leg = '', mapa;
  if (!cat) {
    const k = intSt.mv, ag = V[k]?.ag ? intSt.mag : '', vals = new Map();
    for (const c of uni) { const ob = agg.by.get(c); vals.set(c, k === '__n' ? (ob ? ob.n : 0) : k === '__deg' ? (ob ? ob.deg : 0) : val(c, k, ag, agg.by)) }
    const b = breaksFor([...vals.values()], intSt.m, intSt.fx), unit = k === '__n' ? 'n' : k === '__deg' ? 'ha' : V[k].u;
    const title = k === '__n' ? 'Imóveis (filtrados)' : k === '__deg' ? 'Área pot. degradada (filtrados)' : V[k].l + (ag ? ' — ' + AG[ag] : '') + (V[k].ag === 'need' && !ag ? ' (escolha um agrupamento)' : '');
    o = { cods, inSet: uni, vals, breaks: b, colors: ramp(intSt.p, b.length + 1), hatch, hatchLabel: hlab, unit, title, pts: ptsF };
    leg = legendHTML(o);
    mapa = { modo: 'continuo', variavel: k === '__n' ? 'imoveis_filtrados' : k === '__deg' ? 'area_degradada_filtrada' : k, agrupamento: ag || null, legenda: intSt.m, limites_fixos: intSt.m === 'fx' ? intSt.fx : null, paleta: intSt.p, limites_calculados: b };
  } else {
    const catOf = new Map(); for (const a of inUF) if (aplSt.sel.has(a.id) && uni.has(a.c)) { const k = aplSt.cor === 'so' ? a.so : aplSt.cor === 'apl' ? a.n : 'u'; if (!catOf.has(a.c)) catOf.set(a.c, new Set()); catOf.get(a.c).add(k) }
    const cats = [...new Set([...catOf.values()].flatMap(x => [...x]))], cnt = new Map(cats.map(k => [k, [...catOf.values()].filter(x => x.has(k)).length])); cats.sort((a, b) => cnt.get(b) - cnt.get(a) || a.localeCompare(b, 'pt'));
    const MAXC = CATP.length, top = cats.slice(0, cats.length > MAXC ? MAXC - 1 : MAXC), rest = cats.length > MAXC, colOf = k => aplSt.cor === 'u' ? corS : top.includes(k) ? CATP[top.indexOf(k)] : '#9a9a9a';
    const catCol = c => { const x = catOf.get(c); if (!x) return null; if (x.size > 1) return '#3a3a3a'; return colOf([...x][0]) };
    const catM = new Map([...uni].map(c => [c, catCol(c)]));
    o = { cods, inSet: uni, vals: new Map(), cat: catM, hatch, hatchLabel: hlab, unit: '', title: nomeSel, pts: ptsF,
      marks: [...polos].map(([c, n]) => ({ c, t: `Cidade polo: ${(RM.get(c) || {}).municipio || c} · ${n}` })),
      tipf: (c, r) => { const a = inUF.filter(a => a.c === c && aplSt.sel.has(a.id)); return `${r.municipio} (${r.uf})` + (a.length ? ': ' + [...new Map(a.map(z => [z.id, z])).values()].map(z => z.n + ' [' + z.so + ']').join('; ') : ' · sem APL marcado') + (polos.has(c) ? ' · cidade polo' : '') } };
    leg = `<b>${esc(nomeSel)}</b>` + (aplSt.cor === 'u' ? `<div><i style="background:${corS}"></i>município ${selA.length === 1 ? 'do APL' : 'dos APLs marcados'} <span class="u">(${catOf.size})</span></div>` : top.map(k => `<div><i style="background:${colOf(k)}"></i>${esc(k)} <span class="u">(${cnt.get(k)})</span></div>`).join('') + (rest ? `<div><i style="background:#9a9a9a"></i>outros (${cats.length - top.length})</div>` : '') + ([...catOf.values()].some(x => x.size > 1) ? `<div><i style="background:#3a3a3a"></i>mais de um ${aplSt.cor === 'so' ? 'subgrupo' : 'APL'}</div>` : '')) +
      `<div><i style="background:var(--blank)"></i>sem APL marcado <span class="u">(${uni.size - catOf.size})</span></div>` + hatchLeg(o) + (polos.size ? '<div><i style="background:#111;transform:rotate(45deg) scale(.8)"></i>cidade polo do APL</div>' : '') + biomaLeg();
    mapa = { modo: 'apls', cor: { so: 'subgrupo_setor_produtivo', apl: 'apl', u: 'unica' }[aplSt.cor], apls_marcados: selA.map(a => a.id).sort((a, b) => a - b), busca: aplSt.q || null };
  }
  drawMap($('m1'), o);
  const pleg = !ids.length ? '' : (aplSt.pc === 'cl' ? ['A', 'B', 'C', 'D'].map(c => `<div><i style="background:${PCL[c]}"></i><b>${c}</b><span>${PCD[c]}</span><em>${ON.filter(r => r.cls === c && r.L.length).length}</em></div>`).join('') : `<div><i style="background:#1a7f3c"></i><span></span><span>local dentro ${refN} (número = ponto)</span><em>${nd}</em></div><div><i style="background:#fff;border:2.5px solid #d73027"></i><span></span><span>local fora</span><em>${nfo}</em></div>`) + (ids.some(i => rel[i] === 'c') ? '<div><i style="background:#fff;border:2px dashed #555"></i><span></span><span>cadeia citada (não principal)</span><em></em></div>' : '');
  $('l1').innerHTML = leg; $('pdic-int').innerHTML = pleg ? `<div class="pdic"><b>Pontos das entrevistas</b>${pleg}</div>` : '';
  $('hm-int').innerHTML = hatchMetric(cods, uni, hatch, hlab);
  // tabela recolhida dos pontos
  const tb = $('ptab'); tb.hidden = !ids.length;
  if (ids.length) {
    const muns = L => [...new Set(L.map(p => p.mun + '/' + p.uf))].join(', ');
    tb.querySelector('summary').textContent = `Ver pontos no mapa (${npts} ponto${npts === 1 ? '' : 's'}, ${nl} locais)`;
    tb.querySelector('div').innerHTML = `<table class="apt"><thead><tr><th></th><th>Ponto das entrevistas</th><th class="r">Locais</th><th class="r">Dentro</th><th class="r">Fora</th></tr></thead><tbody>` + rows.map(r => `<tr class="${aplSt.off.has(r.i) ? 'off' : ''}"><td><input type="checkbox" data-on="${esc(r.i)}"${aplSt.off.has(r.i) ? '' : ' checked'}${r.L.length ? '' : ' disabled'} aria-label="Mostrar #${esc(r.i)}"></td><td><span class="nb ${r.r}">${esc(r.i)}</span>${esc(r.org)} <span class="rt ${r.r}">${RELT[r.r]}</span><em>${r.L.length ? esc(muns(r.L)) : 'sem local no mapa (no recorte)'}${r.cls ? ' · classe ' + r.cls : ''}</em></td><td class="r">${r.L.length}</td><td class="r ok">${r.d}</td><td class="r no">${r.f}</td></tr>`).join('') + `</tbody><tfoot><tr><td></td><td>Total marcados</td><td class="r">${nl}</td><td class="r ok">${nd}</td><td class="r no">${nfo}</td></tr></tfoot></table><p class="hint">Um ponto pode ter vários locais (municípios onde atua); dentro e fora contam locais. Correspondência setor → pontos: rascunho para revisão.</p>`
  }
  // etiquetas
  const ch = [];
  if (intSt.rc === 'mun') ch.push(`<span class="chip">${intMP.get().size} municípios escolhidos</span>`);
  if (intSt.rc === 'sel') intU.rows().forEach((f, i) => { if (f.x != null && f.x !== '' && isFinite(f.x)) ch.push(`<span class="chip">${esc(flabel([f]))}<button data-rmf="${i}" aria-label="Remover">×</button></span>`) });
  ch.push(...imovelChips(fi));
  $('chips-int').innerHTML = ch.join('');
  // visão salva no feedback (seção 22): a do construtor v2
  VIEW = {
    versao: 'v2', uf: UF || null, recorte: intSt.rc, filtros_municipio: intSt.rc === 'sel' ? intU.json() : [], municipios_escolhidos: intSt.rc === 'mun' ? intMP.json() : [],
    filtros_imovel: intF.json(), mapa, hachura: intSt.h ? intU && intH.json() : [],
    pontos: { mesma_cadeia: aplSt.pp.cad, escolhidos: aplSt.pp.out ? [...aplSt.outSel] : [], cidades_polo: aplSt.pp.polo, cor: aplSt.pc === 'cl' ? 'classe' : 'dentro_fora', desligados: [...aplSt.off], no_mapa: ON.filter(r => r.L.length).map(r => r.i) },
  };
}
function fillPts() {
  const k = $('v2-p').querySelector('[data-opk]');
  k.innerHTML = `<input type="search" data-oq placeholder="Buscar ponto: SAF, mel, Pajeú…" aria-label="Buscar ponto das entrevistas"><div class="mpl">${ptsU().sort((a, b) => a.id - b.id).map(p => `<label data-ptxt="${esc(ptsTxt(p))}"><input type="checkbox" data-opi="${esc(p.id)}"${aplSt.outSel.has(p.id) ? ' checked' : ''}> <span><b>#${esc(p.id)}</b> ${esc(p.org)} <em>${esc(p.cadeia)} · classe ${esc(p.classe)}</em></span></label>`).join('')}</div>`
}
function semImoveis() {
  $('v2').insertAdjacentHTML('beforebegin', `<div class="warn"><b>Dados por imóvel indisponíveis.</b> ${esc(status.imoveisMsg)} Esse arquivo não fica no git: é gerado por Pedro com <code>scripts/extrair_imoveis.py</code>. Copie-o para <code>data/local/imoveis.parquet</code> e recarregue a página. Os cards de imóveis usam o resumo municipal versionado, sem os filtros de imóvel.</div>`);
}

async function main() {
  const t0 = performance.now();
  $('load').textContent = 'Iniciando o DuckDB…';
  await init();
  $('load').textContent = 'Lendo os dados…';
  R = await q('SELECT * FROM socio_municipal ORDER BY codmun');
  const g = await (await fetch(dataUrl('data/malha_municipios.json'))).json();
  for (const [c, o] of Object.entries(g.mun)) POLY[c] = o.r;
  BIOMA = g.bioma || [];
  UFL = g.uf || limitesUF();
  for (const r of R) RM.set(r.codmun, r);
  if (status.pontos) {
    PTS = await q(`SELECT id, observacao AS obs, organizacao AS org, classe, cadeia, local_citado AS local, precisao AS prec, codmun, municipio AS mun, uf, lat::DOUBLE AS lat, lon::DOUBLE AS lon
      FROM arranjos_pontos WHERE precisao <> 'sem_local' AND coalesce(lat, '') <> '' AND coalesce(lon, '') <> '' ORDER BY id::INT, codmun`);
    PTSALL = await q(`SELECT id, any_value(organizacao) AS org, any_value(classe) AS classe FROM arranjos_pontos GROUP BY id ORDER BY id::INT`);
  }
  if (status.apl) {
    // cidade polo: "Cidade Polo*" da planilha casada com a base por UF + nome sem acento (só leitura; nada é gravado)
    const idx = new Map(R.map(r => [r.uf + '|' + normNome(r.municipio), r.codmun]));
    const rs = await q('SELECT codmun, apl_id, nome_apl, setor, setor_grupo, uf, cidade_polo FROM apl_municipio ORDER BY apl_id, codmun');
    APL = rs.map(a => ({ c: a.codmun, id: Number(a.apl_id), n: a.nome_apl, s: a.setor_grupo, so: a.setor, cp: a.cidade_polo || '', uf: a.uf, cpc: a.cidade_polo ? idx.get(a.uf + '|' + normNome(a.cidade_polo)) || null : null }));
    for (const a of APL) (APLM.get(a.c) || APLM.set(a.c, []).get(a.c)).push(a);
    const porApl = new Map(APL.map(a => [a.id, a])); POLO_TOT = porApl.size; POLO_OK = [...porApl.values()].filter(a => a.cpc).length;
    console.info(`[BI v2] cidade polo reconhecida em ${POLO_OK} de ${POLO_TOT} APLs; ${POLO_TOT - POLO_OK} não casaram`);
  }
  if (status.imoveis) BASEAGG = await aggAll(null);
  else if (status.resumo) { const rs = await q('SELECT * FROM geo_mun_resumo'); BASEAGG = { by: new Map(rs.map(r => [r.codmun, r])) } }
  UFS = [...new Set(R.map(r => r.uf))].sort();
  $('uf').innerHTML = opt('', 'Caatinga (todas)') + UFS.map(u => opt(u, u)).join('');
  const all = Object.keys(V);
  // 1 recorte
  const fl = $('fl-int');
  fl.innerHTML = `<div class="box b1"><div class="bh"><span class="n">1</span>Recorte de municípios<button class="clr" data-clr>Limpar</button></div><div class="chk"><label><input type="radio" name="rc-int" value="todos" checked> Todos</label><label><input type="radio" name="rc-int" value="sel"> Seleção por condições</label><label><input type="radio" name="rc-int" value="mun"> Escolher municípios</label></div><div data-f hidden></div><div data-mp hidden></div></div>`;
  intU = FilterList(fl.querySelector('[data-f]'), all, v2, 'Municípios que atendem a todas as condições (o número cinza é quantos cada uma elimina sozinha):'); intU.set([{ v: 'vbp', ag: '', op: '>', x: null }]);
  intMP = MunPicker(fl.querySelector('[data-mp]'), v2);
  const rcUI = () => { fl.querySelector('[data-f]').hidden = intSt.rc !== 'sel'; fl.querySelector('[data-mp]').hidden = intSt.rc !== 'mun' };
  fl.addEventListener('change', e => { if (e.target.name === 'rc-int') { intSt.rc = e.target.value; rcUI(); v2() } });
  fl.addEventListener('click', e => { if (e.target.dataset.clr == null) return; intU.set([]); intMP.set([]); intSt.rc = 'todos'; fl.querySelector('[value=todos]').checked = true; rcUI(); v2() });
  // 2 filtros de imóvel
  intF = ImovelFilters($('if-int'), v2);
  // 3 o que o mapa mostra
  const sv = $('v2-show');
  sv.querySelector('[data-k=mv]').innerHTML = (status.imoveis || status.resumo ? `<optgroup label="Imóveis (com os filtros do passo 2)"><option value="__n" selected>Nº de imóveis</option><option value="__deg">Área pot. degradada (ha)</option></optgroup>` : '') + varOptions(all.filter(k => !V[k].bin), '');
  intSt.mv = sv.querySelector('[data-k=mv]').value;
  sv.querySelector('[data-legctl]').innerHTML = legendCtl();
  const agUI = () => { const v = V[intSt.mv], w = sv.querySelector('[data-agw]'); w.hidden = !v?.ag; if (v?.ag) { const s = w.querySelector('select'); s.innerHTML = agOptions(intSt.mag, v.ag) } };
  sv.addEventListener('click', e => {
    const t = e.target;
    if (t.dataset.mode != null) { MODE = t.dataset.mode; sv.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === MODE)); sv.querySelector('[data-cont]').hidden = MODE !== 'cont'; sv.querySelector('[data-cat]').hidden = MODE !== 'cat'; v2(); return }
    if (t.dataset.acor != null) { aplSt.cor = t.dataset.acor; v2(); return }
    const ab = t.closest('[data-ag]'); if (ab) { const k = ab.dataset.ag; aplSt.open.has(k) ? aplSt.open.delete(k) : aplSt.open.add(k); v2() }
  });
  sv.addEventListener('change', e => {
    const t = e.target, k = t.dataset.k;
    if (k) { if (k === 'fx') return; intSt[k] = t.value; if (k === 'mv') { intSt.mag = ''; agUI() } sv.querySelector('[data-fx]').hidden = intSt.m !== 'fx'; v2(); return }
    const cs = new Set(universe()), ins = APL.filter(a => cs.has(a.c));
    if (t.dataset.as != null) { new Set(ins.filter(a => a.s === t.dataset.as).map(a => a.id)).forEach(i => t.checked ? aplSt.sel.add(i) : aplSt.sel.delete(i)); v2() }
    if (t.dataset.ai != null) { const i = +t.dataset.ai; t.checked ? aplSt.sel.add(i) : aplSt.sel.delete(i); v2() }
  });
  let tq = null;
  sv.addEventListener('input', e => { if (e.target.dataset.aq != null) { aplSt.q = e.target.value; clearTimeout(tq); tq = setTimeout(v2, 150) } if (e.target.dataset.k === 'fx') { intSt.fx = e.target.value; v2() } });
  // 4 hachura
  const hb = $('v2-h');
  intH = FilterList(hb.querySelector('[data-h]'), all, v2, 'Municípios com esta característica recebem hachura:', true); intH.set([{ v: 'tem_apl', ag: '', op: '>=', x: 1 }]); intH.on = false;
  const hUI = () => { hb.querySelector('[data-addh]').hidden = intSt.h; hb.querySelector('[data-h]').hidden = !intSt.h; hb.querySelector('[data-clrh]').hidden = !intSt.h };
  hb.addEventListener('click', e => { if (e.target.dataset.addh != null) { intSt.h = true; intH.on = true; hUI(); v2() } if (e.target.dataset.clrh != null) { intSt.h = false; intH.on = false; hUI(); v2() } });
  // 5 pontos
  const pb = $('v2-p'); fillPts();
  pb.addEventListener('change', e => { const t = e.target; if (t.dataset.pp != null) { aplSt.pp[t.dataset.pp] = t.checked; pb.querySelector('[data-opk]').hidden = !aplSt.pp.out } if (t.dataset.opi != null) { const i = t.dataset.opi; t.checked ? aplSt.outSel.add(i) : aplSt.outSel.delete(i) } v2() });
  pb.addEventListener('input', e => { if (e.target.dataset.oq == null) return; const n = norm(e.target.value); pb.querySelectorAll('[data-opk] label[data-ptxt]').forEach(l => l.hidden = !!n && !l.dataset.ptxt.includes(n)) });
  pb.addEventListener('click', e => { if (e.target.dataset.pc != null) { aplSt.pc = e.target.dataset.pc; pb.querySelectorAll('[data-pc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pc === aplSt.pc)); v2() } });
  $('ptab').addEventListener('change', e => { const i = e.target.dataset.on; if (i == null) return; e.target.checked ? aplSt.off.delete(i) : aplSt.off.add(i); v2() });
  $('chips-int').addEventListener('click', e => { const i = e.target.dataset.rmf; if (i != null) intU.remove(+i) });
  const setBar = () => document.documentElement.style.setProperty('--barh', document.querySelector('.bar').offsetHeight + 'px'); setBar(); new ResizeObserver(setBar).observe(document.querySelector('.bar'));
  let tr = null; new ResizeObserver(() => { clearTimeout(tr); tr = setTimeout(v2, 60) }).observe($('m1'));
  $('uf').onchange = () => { UF = $('uf').value; intMP.refresh(); v2() };
  document.addEventListener('click', e => { const fb = e.target.closest('[data-fig]'); if (fb) { e.preventDefault(); openFig(fb.dataset.fig) } });
  // dica das barras de composição
  $('comp-int').addEventListener('mousemove', e => {
    const s_ = e.target.closest('[data-ti]'), tp = $('comp-int').querySelector('.cbtip'); if (!tp) return; if (!s_) { tp.hidden = true; return }
    const t = COMP_T, i = +s_.dataset.ti, x = t[i], Tn = t.reduce((a, y) => a + y.n, 0), Td = t.reduce((a, y) => a + y.deg, 0), gl = TIPG.find(g => g[2].includes(i))[1];
    tp.innerHTML = `<b>${esc(TIP[i])}</b> · ${esc(gl)}<br>${nf0.format(x.n)} imóveis (${pc(x.n, Tn)}) · ${nf0.format(x.deg)} ha degradados (${pc(x.deg, Td)})<br>Área média ${x.n ? fmt(x.area / x.n) : '—'} ha · degradada média ${x.n ? fmt(x.deg / x.n) : '—'} ha`; tp.hidden = false;
    const b = $('comp-int').getBoundingClientRect(); let lx = e.clientX - b.left + 12; if (lx > b.width - tp.offsetWidth - 4) lx = Math.max(4, e.clientX - b.left - tp.offsetWidth - 12); tp.style.left = lx + 'px'; tp.style.top = (e.clientY - b.top + 14) + 'px'
  });
  $('comp-int').addEventListener('mouseleave', () => { const tp = $('comp-int').querySelector('.cbtip'); if (tp) tp.hidden = true });
  $('fig-x').onclick = figClose; $('fig-ov').addEventListener('click', e => { if (e.target.id === 'fig-ov') figClose() });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('fig-ov').hidden) figClose() });
  $('fig-exp').onclick = () => { const m = document.querySelector('.figm'), f = m.classList.toggle('full'); $('fig-ov').classList.toggle('fig-ov-full', f); $('fig-exp').textContent = f ? 'Reduzir' : 'Expandir' };
  $('load').hidden = true; $('v2').hidden = false;
  if (!status.imoveis) semImoveis();
  initFeedback(() => VIEW, { api: '../api/feedback', aba: () => 'BI v2 (página única)' }); // o botão aparece só se o receptor responder
  await v2();
  console.info(`[BI v2] pronto em ${Math.round(performance.now() - t0)} ms; imóveis: ${status.imoveis}`);
}
main().catch(e => { console.error(e); $('load').hidden = false; $('load').textContent = 'Não foi possível carregar os dados: ' + e.message });
