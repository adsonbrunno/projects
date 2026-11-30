// Monta a árvore de elementos de cada slide da Finnex.
// Código puro (sem dependências): usado pelo Satori (generate.mjs) e pela prévia em HTML (scripts/preview.mjs).

export const W = 1080;
export const H = 1350;
export const M = 92;            // margem interna
const LINE_Y = 1258;            // fio condutor
const CONTENT_BOTTOM = 1206;    // fim da área de conteúdo (logo acima do fio)

/* ---------- utilidades ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
const mix = (a, b, t) =>
  '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const b64 = s => (typeof Buffer !== 'undefined'
  ? Buffer.from(s).toString('base64')
  : btoa(unescape(encodeURIComponent(s))));
const svgUri = s => 'data:image/svg+xml;base64,' + b64(s);
const pad = n => String(n).padStart(2, '0');

function el(style, ...children) {
  const kids = children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false);
  return {
    type: 'div',
    props: { style: { display: 'flex', ...style }, children: kids.length === 1 && typeof kids[0] === 'string' ? kids[0] : kids },
  };
}
const img = (src, width, height, style = {}) => ({ type: 'img', props: { src, width, height, style: { display: 'flex', ...style } } });

/* ---------- cores por fundo (seção 6.3) ---------- */
function theme(c, bg) {
  if (bg === 'marinho') return {
    bg: c.marinho, title: c.gelo, hl: c.verde, hlMode: 'texto', body: rgba(c.gelo, 0.9), strong: c.gelo,
    kicker: c.verde, meta: c.cinza_claro, number: c.verde, card: c.tinta, num: c.verde,
    btnBg: c.verde, btnFg: c.marinho, btn2Border: c.contorno_escuro, btn2Fg: c.gelo,
    logoTop: c.verde, logoBottom: c.gelo, ghost: [c.gelo, 0.07],
    inv: { card: c.verde, text: c.marinho, label: rgba(c.marinho, 0.7), num: c.marinho },
  };
  if (bg === 'gelo') return {
    bg: c.gelo, title: c.marinho, hl: c.verde_escuro, hlMode: 'texto', body: c.grafite, strong: c.marinho,
    kicker: c.verde_escuro, meta: c.cinza, number: c.marinho, card: c.nevoa, num: c.verde_escuro,
    btnBg: c.marinho, btnFg: c.gelo, btn2Border: c.linha, btn2Fg: c.marinho,
    logoTop: c.verde_escuro, logoBottom: c.marinho, ghost: [c.nevoa, 1],
    inv: { card: c.marinho, text: c.gelo, label: c.verde, num: c.verde },
  };
  return { // verde
    bg: c.verde, title: c.marinho, hl: c.verde, hlMode: 'tarja', hlBg: c.marinho, body: c.marinho, strong: c.marinho,
    kicker: rgba(c.marinho, 0.7), meta: rgba(c.marinho, 0.6), number: c.marinho, card: rgba(c.marinho, 0.08), num: c.marinho,
    btnBg: c.marinho, btnFg: c.verde, btn2Border: c.marinho, btn2Fg: c.marinho,
    logoTop: c.gelo, logoBottom: c.marinho, ghost: [c.marinho, 0.06],
    inv: { card: c.marinho, text: c.gelo, label: c.verde, num: c.verde },
  };
}

/* ---------- símbolo da marca (6.5) ---------- */
const symbolSvg = (top, bottom, opacity = 1) =>
  `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">` +
  `<path d="M20 42 A36 36 0 0 1 92 42 Z" fill="${top}" fill-opacity="${opacity}"/>` +
  `<path d="M8 58 A36 36 0 0 0 80 58 Z" fill="${bottom}" fill-opacity="${opacity}"/></svg>`;

const arrowSvg = color =>
  `<svg viewBox="0 0 40 24" xmlns="http://www.w3.org/2000/svg"><path d="M2 12 H36 M26 3 L36 12 L26 21" ` +
  `fill="none" stroke="${color}" stroke-width="3" stroke-linecap="square"/></svg>`;

const gearSvg = (color, opacity = 1) => {
  const teeth = Array.from({ length: 8 }).map((_, i) => {
    const a = (i * 45 * Math.PI) / 180;
    const x1 = (60 + Math.cos(a) * 38).toFixed(1), y1 = (60 + Math.sin(a) * 38).toFixed(1);
    const x2 = (60 + Math.cos(a) * 50).toFixed(1), y2 = (60 + Math.sin(a) * 50).toFixed(1);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <g fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="7">
      <circle cx="60" cy="60" r="26"/>
      ${teeth}
      <circle cx="60" cy="60" r="10" fill="${color}" fill-opacity="${opacity}" stroke="none"/>
    </g>
  </svg>`;
};

/* ---------- tipografia ---------- */
const mono = (text, size, color, extra = {}) => el({
  fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: size, letterSpacing: size * 0.16,
  lineHeight: `${Math.round(size * 1.35)}px`, color, ...extra,
}, String(text).toUpperCase());

const body = (text, t, size, extra = {}) => el({
  fontFamily: 'Space Grotesk', fontWeight: 400, fontSize: size,
  lineHeight: `${Math.round(size * 1.45)}px`, color: t.body, ...extra,
}, text);

function richTitle(text, size, weight, t, extra = {}) {
  const words = [];
  text.split('**').forEach((part, i) =>
    part.split(/\s+/).filter(Boolean).forEach(w => words.push({ w, hl: i % 2 === 1 })));
  return el({ flexWrap: 'wrap', alignItems: 'flex-start', ...extra }, words.map(({ w, hl }) => {
    const base = {
      fontFamily: 'Space Grotesk', fontSize: size, fontWeight: hl ? 700 : weight,
      letterSpacing: -0.02 * size, lineHeight: `${Math.round(size * 1.05)}px`, marginRight: Math.round(size * 0.26),
      color: hl ? t.hl : t.title,
    };
    if (hl && t.hlMode === 'tarja') {
      return el({ ...base, backgroundColor: t.hlBg, borderRadius: 8, padding: `0 ${Math.round(size * 0.08)}px`,
        marginRight: Math.round(size * 0.14), marginBottom: Math.round(size * 0.06) }, w);
    }
    return el(base, w);
  }));
}

/* ---------- logotipo ---------- */
const logoFull = t => el({ alignItems: 'center', height: 72 },
  img(svgUri(symbolSvg(t.logoTop, t.logoBottom)), 72, 72),
  el({ marginLeft: 24, fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 64, letterSpacing: -1,
    lineHeight: '72px', color: t.logoBottom }, 'Finnex'));

/* ---------- 3D: barras isométricas ---------- */
function bars3d(s, t, c, width) {
  const h = 340, bottom = 330, bw = 210, dx = 70, dy = 40, maxH = 270;
  const maxV = Math.max(...s.barras.map(b => b.valor));
  const faces = b => {
    if (b.destaque) {
      if (t.bgName === 'marinho') return { front: c.verde, side: c.verde_escuro, top: mix(c.verde, c.gelo, 0.4) };
      return { front: c.marinho, side: c.tinta, top: c.grafite }; // fundo gelo ou verde
    }
    if (t.bgName === 'marinho') return { front: c.cinza_claro, side: mix(c.cinza_claro, c.marinho, 0.35), top: mix(c.cinza_claro, c.gelo, 0.3) };
    if (t.bgName === 'gelo') return { front: c.cinza, side: mix(c.cinza, c.marinho, 0.3), top: mix(c.cinza, c.gelo, 0.3) };
    return { front: mix(c.verde, c.marinho, 0.28), side: mix(c.verde, c.marinho, 0.40), top: mix(c.verde, c.marinho, 0.16) }; // fundo verde
  };
  const step = (width - 60 - bw - dx) / Math.max(1, s.barras.length - 1);
  let shapes = `<line x1="0" y1="${bottom}" x2="${width}" y2="${bottom}" stroke="${c.marinho}" stroke-opacity="0.35" stroke-width="3"/>`;
  const xs = [];
  s.barras.forEach((b, i) => {
    const x = 30 + i * step, bh = Math.round((b.valor / maxV) * maxH), y = bottom - bh, f = faces(b);
    xs.push(x);
    shapes +=
      `<polygon points="${x + bw},${y} ${x + bw + dx},${y - dy} ${x + bw + dx},${bottom - dy} ${x + bw},${bottom}" fill="${f.side}"/>` +
      `<polygon points="${x},${y} ${x + dx},${y - dy} ${x + bw + dx},${y - dy} ${x + bw},${y}" fill="${f.top}"/>` +
      `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="${f.front}"/>`;
  });
  const svg = `<svg viewBox="0 0 ${width} ${h}" xmlns="http://www.w3.org/2000/svg">${shapes}</svg>`;
  return el({ position: 'relative', width, height: h + 96, flexDirection: 'column' },
    img(svgUri(svg), width, h, { position: 'absolute', left: 0, top: 0 }),
    ...s.barras.map((b, i) => el({ position: 'absolute', left: xs[i], top: h + 8, width: bw + dx + 40, flexDirection: 'column' },
      mono(b.rotulo, 24, t.meta),
      el({ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 36, lineHeight: '46px', color: t.strong }, b.texto))));
}

/* ---------- layouts ---------- */
const layouts = {
  capa(s, t, ctx) {
  const pos = { inferior: 'flex-end', centro: 'center', superior: 'flex-start' }[ctx.typo.capaPosicao];
  return el({ flex: 1, flexDirection: 'column', justifyContent: pos, paddingTop: 48, paddingBottom: 20 },
    mono(s.kicker, 26, t.kicker, { marginBottom: 32 }),
    richTitle(s.titulo, ctx.typo.capa, 700, t),
    s.ticker ? el({ alignItems: 'center', marginTop: 36 },
      img(svgUri(gearSvg(t.kicker)), 56, 56, { marginRight: 18 }),
      mono(s.ticker, 30, t.kicker)) : null,
    s.corpo ? body(s.corpo, t, ctx.typo.corpo, { marginTop: s.ticker ? 24 : 40 }) : null);
  },

  texto(s, t, ctx) {
    return el({ flex: 1, flexDirection: 'column', marginTop: 52 },
      richTitle(s.titulo, ctx.typo.titulo, ctx.typo.tituloPeso, t),
      s.corpo ? body(s.corpo, t, ctx.typo.corpo, { marginTop: 36 }) : null,
      s.ranking ? el({ flexDirection: 'column', marginTop: 52 }, s.ranking.map((r, i) => {
        const inv = r.destaque;
        return el({ alignItems: 'center', height: 96, padding: '0 32px', borderRadius: 20, marginTop: i ? 14 : 0,
          backgroundColor: inv ? t.inv.card : t.card },
          el({ width: 120, fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 46, letterSpacing: -1,
            color: inv ? t.inv.num : t.num }, r.pos),
          el({ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 40, letterSpacing: -0.8,
            color: inv ? t.inv.text : t.strong }, r.nome));
      })) : null,
      s.chips ? el({ marginTop: 52 }, s.chips.map((ch, i) =>
        el({ flex: 1, flexDirection: 'column', backgroundColor: t.card, borderRadius: 20, padding: '32px 36px', marginLeft: i ? 20 : 0 },
          mono(ch.rotulo, 22, t.meta),
          el({ marginTop: 10, fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 104, lineHeight: '110px', letterSpacing: -3,
            color: ch.riscado ? t.meta : t.number, textDecoration: ch.riscado ? 'line-through' : 'none' }, ch.valor)))) : null);
  },

  lista(s, t, ctx) {
    return el({ flex: 1, flexDirection: 'column', marginTop: 52 },
      richTitle(s.titulo, ctx.typo.titulo, ctx.typo.tituloPeso, t),
      el({ flexDirection: 'column', marginTop: 52 }, s.itens.map((it, i) =>
        el({ alignItems: 'flex-start', backgroundColor: t.card, borderRadius: 20, padding: '34px 36px', marginTop: i ? 18 : 0 },
          mono(pad(i + 1), 30, t.num, { width: 84, marginTop: 6 }),
          el({ flex: 1, fontFamily: 'Space Grotesk', fontWeight: 500, fontSize: 38, lineHeight: '52px', color: t.strong }, it)))));
  },

  dado(s, t, ctx) {
    const big = ctx.typo.dado, small = Math.round(big * 0.3);
    return el({ flex: 1, flexDirection: 'column', marginTop: 44 },
      el({ alignItems: 'flex-end' },
        s.numero.prefixo ? el({ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: small, color: t.number,
          lineHeight: `${small}px`, marginRight: 16, marginBottom: Math.round(big * 0.16) }, s.numero.prefixo) : null,
        el({ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: big, letterSpacing: -0.04 * big,
          lineHeight: `${Math.round(big * 0.98)}px`, color: t.number }, s.numero.valor),
        s.numero.sufixo ? el({ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: small, color: t.number,
          lineHeight: `${small}px`, marginLeft: 16, marginBottom: Math.round(big * 0.16) }, s.numero.sufixo) : null),
      body(s.legenda, t, ctx.typo.corpo, { marginTop: 24 }),
      el({ flex: 1 }),
      s.barras ? bars3d(s, t, ctx.c, W - 2 * M) : null);
  },

  comparacao(s, t, ctx) {
    // Tamanho do número de destaque se adapta ao comprimento do texto: evita que
    // valores longos (ou uma única palavra sem espaço, que não pode quebrar linha)
    // estourem a largura do card e sejam cortados pela borda da imagem.
    const destaqueSize = (txt) => {
      const len = String(txt).replace(/\s+/g, ' ').trim().length;
      if (len <= 5) return 150;
      if (len <= 8) return 104;
      if (len <= 12) return 78;
      if (len <= 18) return 60;
      return 48;
    };
    return el({ flex: 1, flexDirection: 'column', marginTop: 52 },
      richTitle(s.titulo, ctx.typo.titulo, ctx.typo.tituloPeso, t),
      el({ marginTop: 52, alignItems: 'stretch' }, s.cards.map((cd, i) => {
        const inv = cd.bolso;
        const size = destaqueSize(cd.destaque);
        return el({ flex: 1, minWidth: 0, flexDirection: 'column', borderRadius: 24, padding: '40px 40px 44px', marginLeft: i ? 24 : 0,
          backgroundColor: inv ? t.inv.card : t.card },
          mono(cd.rotulo, 24, inv ? t.inv.label : t.kicker),
          el({ marginTop: 18, flexWrap: 'wrap', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: size,
            lineHeight: `${Math.round(size * 1.02)}px`, letterSpacing: -0.04 * size,
            color: inv ? t.inv.text : t.title }, cd.destaque),
          el({ marginTop: 18, fontFamily: 'Space Grotesk', fontWeight: 500, fontSize: 34, lineHeight: '46px',
            color: inv ? t.inv.text : t.body }, cd.texto));
      })),
      s.corpo ? body(s.corpo, t, ctx.typo.corpo, { marginTop: 44 }) : null);
  },

  virada(s, t, ctx) {
    return el({ flex: 1, flexDirection: 'column', marginTop: 52 },
      richTitle(s.titulo, ctx.typo.titulo, ctx.typo.tituloPeso, t),
      s.corpo ? body(s.corpo, t, ctx.typo.corpo, { marginTop: 32 }) : null,
      el({ flexDirection: 'column', marginTop: 44 }, s.itens.map((it, i) =>
        el({ flexDirection: 'column', backgroundColor: t.card, borderRadius: 20, padding: '28px 36px', marginTop: i ? 16 : 0 },
          mono(it.rotulo, 24, t.kicker),
          el({ marginTop: 8, fontFamily: 'Space Grotesk', fontWeight: 500, fontSize: 34, lineHeight: '46px', color: t.strong }, it.texto)))));
  },

  cta(s, t, ctx) {
    const pill = (label, primary, i) => el({
      alignSelf: 'flex-start', alignItems: 'center', height: 84, padding: '0 44px', borderRadius: 42, marginTop: i ? 18 : 0,
      backgroundColor: primary ? t.btnBg : 'transparent', border: `3px solid ${primary ? t.btnBg : t.btn2Border}`,
      fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 34, letterSpacing: -0.5,
      color: primary ? t.btnFg : t.btn2Fg }, label);
    return el({ flex: 1, flexDirection: 'column', justifyContent: 'center' },
      richTitle(s.titulo, ctx.typo.titulo, ctx.typo.tituloPeso, t),
      el({ flexDirection: 'column', marginTop: 60 }, s.botoes.map((b, i) => pill(b, i === 0, i))),
      mono(ctx.brand.disclaimer, 20, t.meta, { marginTop: 52 }));
  },
};

/* ---------- moldura comum: transições, fio condutor e rodapé ---------- */
function frame(s, i, ctx) {
  const { c, seq, N } = ctx;
  const bg = seq[i], raw = theme(c, bg);
  raw.bgName = bg;

  // Capa com foto: substitui o fundo chapado por imagem + degradê.
  // `s.imagem` deve ser uma data URI (já recortada/redimensionada para 1080x1350
  // por quem monta o post — o microserviço de render, não este arquivo).
  // Só afeta a capa; todos os outros tipos de slide seguem 100% no sistema de cor chapada.
  const hasPhoto = s.tipo === 'capa' && !!s.imagem;
  // O conteúdo da capa com foto é empurrado pra baixo (capaPosicao: 'inferior'), bem onde
  // o degradê fica mais opaco — ali o texto some DENTRO da cor de fundo da sequência (raw.bg).
  // Só "marinho" é escuro o bastante pra legenda clara; "verde" e "gelo" são fundos claros
  // e precisam de texto escuro, senão o título/corpo ficam ilegíveis sobre eles.
  const fotoEscura = bg === 'marinho';
  const t = hasPhoto
    ? (fotoEscura
        ? { ...raw, title: c.gelo, body: rgba(c.gelo, 0.92), strong: c.gelo,
            meta: rgba(c.gelo, 0.75), logoTop: c.verde, logoBottom: c.gelo }
        : { ...raw, title: c.marinho, body: c.marinho, strong: c.marinho,
            meta: rgba(c.marinho, 0.75), logoTop: c.verde, logoBottom: c.gelo })
    : raw;

  const next = seq[i + 1], tn = next ? theme(c, next) : null;
  const hasLogo = s.tipo === 'capa' || s.tipo === 'cta';
  const layers = [];

  if (hasPhoto) {
    layers.push(img(s.imagem, W, H, { position: 'absolute', left: 0, top: 0 }));
    layers.push(el({
      position: 'absolute', left: 0, top: 0, width: W, height: H,
      backgroundImage: `linear-gradient(180deg, ${rgba(raw.bg, 0)} 38%, ${rgba(raw.bg, 0.55)} 62%, ${rgba(raw.bg, 0.97)} 86%)`,
    }));
  }

  // Transição 1: símbolo partido entre CADA par de slides consecutivos (não só no primeiro
  // par) — a metade que fica cortada na borda direita de um slide é a mesma que continua
  // cortada na borda esquerda do próximo, dando sensação de elemento contínuo ao arrastar
  // por todo o carrossel. Pulado no slide 1 quando a capa tem foto, pra não sujar a imagem.
  if (!(i === 0 && hasPhoto)) {
    const S = 1120, [col, op] = t.ghost, par = i % 2;
    layers.push(img(svgUri(symbolSvg(col, col, op)), S, S,
      { position: 'absolute', left: W - S / 2 - par * W, top: -60 }));
  }

  // Conteúdo (capa com foto força posição "inferior" — é onde o degradê garante contraste)
  const header = hasLogo
    ? logoFull(t)
    : el({ height: 56, alignItems: 'center' }, mono(s.kicker, 26, t.kicker));
  const slideCtx = hasPhoto ? { ...ctx, typo: { ...ctx.typo, capaPosicao: 'inferior' } } : ctx;
  layers.push(el({ position: 'absolute', left: M, top: M, width: W - 2 * M, height: CONTENT_BOTTOM - M, flexDirection: 'column' },
    header,
    layouts[s.tipo](s, t, slideCtx),
    s.fonte ? mono(s.fonte, 20, t.meta, { marginTop: 28 }) : null));

  // Símbolo do miolo (topo à direita)
  if (!hasLogo) layers.push(img(svgUri(symbolSvg(t.logoTop, t.logoBottom)), 56, 56, { position: 'absolute', left: W - M - 56, top: M }));

  // Transição 2: faixa-ponte na cor do próximo fundo
  const bridge = next && next !== bg;
  if (bridge) layers.push(el({ position: 'absolute', left: W - 28, top: 0, width: 28, height: H, backgroundColor: tn.bg }));

  // Transição 3: fio condutor + marcador de posição
  layers.push(el({ position: 'absolute', left: 0, top: LINE_Y - 2, width: bridge ? W - 28 : W, height: 4, backgroundColor: t.kicker, opacity: 0.35 }));
  if (bridge) layers.push(el({ position: 'absolute', left: W - 28, top: LINE_Y - 2, width: 28, height: 4, backgroundColor: tn.kicker, opacity: 0.35 }));
  const hx = Math.round(M + i * ((W - 2 * M - 48) / (N - 1)));
  layers.push(el({ position: 'absolute', left: hx, top: LINE_Y - 5, width: 48, height: 10, borderRadius: 5, backgroundColor: t.kicker }));

  // Rodapé
  layers.push(el({ position: 'absolute', left: M, top: LINE_Y + 22, width: W - 2 * M, justifyContent: 'space-between', alignItems: 'center' },
    mono(ctx.brand.handle, 22, t.meta),
    el({ alignItems: 'center' },
      i === 0 ? mono('Arraste', 22, t.kicker) : null,
      i === 0 ? img(svgUri(arrowSvg(t.kicker)), 34, 20, { marginLeft: 12, marginRight: 36 }) : null,
      mono(`${pad(i + 1)}/${pad(N)}`, 22, t.meta))));

  return el({ width: W, height: H, position: 'relative', backgroundColor: t.bg, overflow: 'hidden' }, layers);
}

/* ---------- validação das regras do prompt mestre ---------- */
export function validate(brand, post) {
  const warn = [], N = post.slides.length;
  const seq = brand.sequencias[post.capa]?.[N];
  if (!seq) warn.push(`Não há sequência de fundos para capa "${post.capa}" com ${N} slides (use 5 a 10).`);
  const len = (v, max, what) => v && v.replace(/\*\*/g, '').length > max && warn.push(`${what}: ${v.replace(/\*\*/g, '').length}/${max} caracteres`);
  post.slides.forEach((s, i) => {
    const tag = `Slide ${i + 1} (${s.tipo})`;
    if (!layouts[s.tipo]) warn.push(`${tag}: tipo desconhecido`);
    len(s.kicker, 22, `${tag} kicker`);
    len(s.titulo, s.tipo === 'capa' ? 60 : 70, `${tag} título`);
    len(s.corpo, 240, `${tag} corpo`);
    if (s.tipo === 'lista' && (s.itens.length < 3 || s.itens.length > 5)) warn.push(`${tag}: lista precisa de 3 a 5 itens`);
    (s.itens || []).forEach((it, k) => len(typeof it === 'string' ? it : it.texto, 80, `${tag} item ${k + 1}`));
    if (s.tipo === 'comparacao') {
      (s.cards || []).forEach((cd, k) => {
        const destaqueLimpo = String(cd?.destaque ?? '').replace(/\s+/g, ' ').trim();
        if (destaqueLimpo.length > 12) warn.push(`${tag} card ${k + 1} destaque: ${destaqueLimpo.length}/12 caracteres (o número fica pequeno para caber no card)`);
        len(cd?.texto, 80, `${tag} card ${k + 1} texto`);
      });
    }
    if (i > 0 && s.tipo === post.slides[i - 1].tipo && s.tipo !== 'texto') warn.push(`${tag}: mesmo tipo do slide anterior`);
  });
  if (post.slides[0]?.tipo !== 'capa') warn.push('O slide 1 precisa ser "capa".');
  if (post.slides[N - 1]?.tipo !== 'cta') warn.push('O último slide precisa ser "cta".');
  if (post.slides[N - 2]?.tipo !== 'virada') warn.push('O penúltimo slide precisa ser "virada".');
  if (!post.slides.some(s => s.tipo === 'dado')) warn.push('Falta um slide "dado".');
  return warn;
}

export function buildCarousel(brand, post) {
  const N = post.slides.length;
  const ctx = { brand, c: brand.cores, seq: brand.sequencias[post.capa][N], N, typo: brand.tipografia[post.capa] };
  return post.slides.map((s, i) => frame(s, i, ctx));
}
