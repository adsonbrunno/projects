// Servico de renderizacao dos carrosseis da Finnex.
//  POST /renderizar  (so pela rede interna do Docker, com chave) -> gera PNGs 1080x1350
//  GET  /img/<id>/<NN>.png (publico, via Traefik) -> serve os PNGs por tempo limitado
//  GET  /saude -> verificacao de saude
import http from 'node:http';
import fs from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { buildCarousel, validate, W, H } from './lib/slides.mjs';

const PORT = Number(process.env.PORT || 3000);
const KEY = process.env.RENDER_KEY || '';
const PUBLIC_BASE = (process.env.PUBLIC_BASE || '').replace(/\/+$/, '');
const TTL_MS = Number(process.env.TTL_MIN || 60) * 60 * 1000;
const OUT = process.env.OUT_DIR || '/data/out';
const MAX_BODY = 10 * 1024 * 1024;   // 10 MB (inclui a foto de capa em base64)
const MAX_SLIDES = 10;
const MAX_QUEUE = 3;

if (KEY.length < 32) { console.error('RENDER_KEY ausente ou curta (minimo 32 caracteres).'); process.exit(1); }
if (!/^https:\/\/[a-z0-9.-]+$/i.test(PUBLIC_BASE)) { console.error('PUBLIC_BASE invalida (use https://host).'); process.exit(1); }

const brand = JSON.parse(readFileSync(new URL('./marca.json', import.meta.url), 'utf8'));
const font = (f) => readFileSync(new URL(`./fonts/${f}`, import.meta.url));
const fonts = [
  { name: 'Space Grotesk', data: font('space-grotesk-400.woff'), weight: 400, style: 'normal' },
  { name: 'Space Grotesk', data: font('space-grotesk-500.woff'), weight: 500, style: 'normal' },
  { name: 'Space Grotesk', data: font('space-grotesk-700.woff'), weight: 700, style: 'normal' },
  { name: 'JetBrains Mono', data: font('jetbrains-mono-500.woff'), weight: 500, style: 'normal' },
];

const sha = (s) => createHash('sha256').update(String(s)).digest();
const keyOk = (v) => timingSafeEqual(sha(v || ''), sha(KEY));
const json = (res, code, obj) => {
  const b = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(b), 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  res.end(b);
};

/* ---------- fila: um render por vez ---------- */
let busy = false; const waiting = [];
function lock() {
  if (!busy) { busy = true; return Promise.resolve(); }
  if (waiting.length >= MAX_QUEUE) return Promise.reject(Object.assign(new Error('fila cheia'), { code: 429 }));
  return new Promise((r) => waiting.push(r));
}
function unlock() { const n = waiting.shift(); if (n) n(); else busy = false; }

/* ---------- foto de capa: so aceita base64/data URI; recorta para 1080x1350 ---------- */
async function prepararFoto(raw) {
  if (typeof raw !== 'string' || raw.length < 100) throw Object.assign(new Error('imagem invalida'), { code: 400 });
  const b64 = raw.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(b64)) throw Object.assign(new Error('imagem invalida'), { code: 400 });
  const buf = Buffer.from(b64, 'base64');
  const out = await sharp(buf, { limitInputPixels: 60e6, failOn: 'error' })
    .rotate().resize(W, H, { fit: 'cover', position: 'centre' }).jpeg({ quality: 88 }).toBuffer();
  return 'data:image/jpeg;base64,' + out.toString('base64');
}

/* ---------- esquema dos slides: erros claros em vez de 500 ---------- */
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isArr = (v, min = 1) => Array.isArray(v) && v.length >= min;
function checarEsquema(slides) {
  const e = [];
  slides.forEach((s, i) => {
    const t = `Slide ${i + 1} (${s.tipo})`;
    const exige = (ok, campo, forma) => { if (!ok) e.push(`${t}: campo "${campo}" ausente ou invalido (${forma})`); };
    switch (s.tipo) {
      case 'capa': exige(isStr(s.titulo), 'titulo', 'texto'); break;
      case 'texto':
        exige(isStr(s.titulo), 'titulo', 'texto');
        if (s.ranking !== undefined) exige(isArr(s.ranking) && s.ranking.every((r) => r && isStr(String(r.pos)) && isStr(r.nome)), 'ranking', 'lista de {pos, nome}');
        if (s.chips !== undefined) exige(isArr(s.chips) && s.chips.every((c) => c && isStr(String(c.valor))), 'chips', 'lista de {rotulo, valor}');
        break;
      case 'lista': exige(isStr(s.titulo), 'titulo', 'texto'); exige(isArr(s.itens, 1) && s.itens.every(isStr), 'itens', 'lista de textos'); break;
      case 'dado':
        exige(s.numero && typeof s.numero === 'object' && isStr(String(s.numero.valor ?? '')), 'numero', '{prefixo?, valor, sufixo?}');
        exige(isStr(s.legenda), 'legenda', 'texto');
        if (s.barras !== undefined) exige(isArr(s.barras) && s.barras.every((b) => b && typeof b.valor === 'number' && b.valor > 0), 'barras', 'lista de {valor numerico > 0, rotulo, texto, destaque?}');
        break;
      case 'comparacao': exige(isStr(s.titulo), 'titulo', 'texto'); exige(isArr(s.cards, 2) && s.cards.every((c) => c && isStr(String(c.destaque)) && isStr(c.texto)), 'cards', 'lista de {rotulo, destaque, texto, bolso?}'); break;
      case 'virada': exige(isStr(s.titulo), 'titulo', 'texto'); exige(isArr(s.itens, 1) && s.itens.every((it) => it && isStr(it.texto)), 'itens', 'lista de {rotulo, texto}'); break;
      case 'cta': exige(isStr(s.titulo), 'titulo', 'texto'); exige(isArr(s.botoes, 1) && s.botoes.every(isStr), 'botoes', 'lista de textos'); break;
      default: e.push(`${t}: tipo desconhecido (use capa, texto, lista, dado, comparacao, virada, cta)`);
    }
  });
  return e;
}

/* ---------- renderizacao ---------- */
async function renderizar(body) {
  const post = body && body.post;
  if (!post || typeof post !== 'object' || !Array.isArray(post.slides) || post.slides.length < 5 || post.slides.length > MAX_SLIDES
    || !['marinho', 'verde', 'gelo'].includes(post.capa)) throw Object.assign(new Error('post invalido'), { code: 400 });
  // Nunca confiar em s.imagem vindo de fora: o Satori buscaria URLs remotas (SSRF).
  post.slides = post.slides.map((s) => { if (!s || typeof s !== 'object') throw Object.assign(new Error('slide invalido'), { code: 400 }); const { imagem, ...resto } = s; return resto; });
  const erros = checarEsquema(post.slides);
  if (erros.length) throw Object.assign(new Error('esquema invalido'), { code: 400, erros });
  const avisos = validate(brand, post);
  if (avisos.some((a) => a.startsWith('Não há sequência'))) throw Object.assign(new Error(avisos[0]), { code: 400 });
  if (body.imagem && post.slides[0].tipo === 'capa') post.slides[0].imagem = await prepararFoto(body.imagem);

  const arvores = buildCarousel(brand, post);
  const id = randomBytes(16).toString('hex');
  const dir = path.join(OUT, id);
  await fs.mkdir(dir, { recursive: true });
  const urls = [];
  for (let i = 0; i < arvores.length; i++) {
    const svg = await satori(arvores[i], { width: W, height: H, fonts });
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng();
    const nome = String(i + 1).padStart(2, '0') + '.png';
    await fs.writeFile(path.join(dir, nome), png);
    urls.push(`${PUBLIC_BASE}/img/${id}/${nome}`);
  }
  return { id, total: urls.length, urls, avisos, expira_em_min: Math.round(TTL_MS / 60000) };
}

/* ---------- limpeza ---------- */
async function limpar(tudo = false) {
  try {
    await fs.mkdir(OUT, { recursive: true });
    for (const d of await fs.readdir(OUT)) {
      const p = path.join(OUT, d); const st = await fs.stat(p).catch(() => null);
      if (st && (tudo || Date.now() - st.mtimeMs > TTL_MS)) await fs.rm(p, { recursive: true, force: true });
    }
  } catch (e) { console.error('limpeza:', e.message); }
}

/* ---------- servidor ---------- */
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && url.pathname === '/saude') return json(res, 200, { ok: true });

    const m = url.pathname.match(/^\/img\/([a-f0-9]{32})\/([0-9]{2})\.png$/);
    if (req.method === 'GET' && m) {
      const f = path.join(OUT, m[1], m[2] + '.png');
      const st = await fs.stat(f).catch(() => null);
      if (!st || Date.now() - st.mtimeMs > TTL_MS) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': st.size, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' });
      return res.end(await fs.readFile(f));
    }

    if (req.method === 'POST' && url.pathname === '/renderizar') {
      if (!keyOk(req.headers['x-render-key'])) return json(res, 401, { erro: 'nao autorizado' });
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 415, { erro: 'use application/json' });
      const chunks = []; let n = 0;
      for await (const c of req) { n += c.length; if (n > MAX_BODY) return json(res, 413, { erro: 'corpo grande demais' }); chunks.push(c); }
      let body; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return json(res, 400, { erro: 'JSON invalido' }); }
      await lock();
      try { return json(res, 200, await renderizar(body)); } finally { unlock(); }
    }
    res.writeHead(404); res.end();
  } catch (e) {
    const code = e.code === 400 || e.code === 429 ? e.code : 500;
    if (code === 500) console.error('erro:', e.stack || e.message);
    json(res, code, code === 500 ? { erro: 'falha ao renderizar', detalhe: String(e.message).slice(0, 300) } : { erro: e.message, ...(e.erros ? { erros: e.erros } : {}) });
  }
});
server.requestTimeout = 120000; server.headersTimeout = 15000;

await limpar(true);
setInterval(limpar, 5 * 60 * 1000).unref();
server.listen(PORT, '0.0.0.0', () => console.log(`finnex-render na porta ${PORT}`));
