(() => {
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fino = matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Título: divide em palavras mantendo <em>
  $$('.split').forEach((el) => {
    let i = 0;
    const embrulha = (n) => {
      if (n.nodeType === 3) {
        const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) return f.append(' ');
          const w = document.createElement('span'); w.className = 'w';
          const s = document.createElement('span'); s.textContent = p; s.style.setProperty('--i', i++);
          w.append(s); f.append(w);
        });
        n.replaceWith(f);
      } else if (n.nodeType === 1) {
        [...n.childNodes].forEach(embrulha);
      }
    };
    [...el.childNodes].forEach(embrulha);
  });

  // Abertura
  const intro = $('.intro');
  const inicia = () => {
    document.body.classList.add('pronto');
    document.body.classList.remove('carregando');
    const base = intro && !reduz ? 650 : 0;
    $$('.split').forEach((el) => { el.style.setProperty('--base', base + 'ms'); requestAnimationFrame(() => el.classList.add('on')); });
    setTimeout(() => $$('[data-stagger], .hero-visual').forEach((el) => el.classList.add('on')), base);
    if (intro) setTimeout(() => intro.remove(), 1600);
  };
  if (intro && !reduz) {
    let feito = false;
    const vai = () => { if (!feito) { feito = true; setTimeout(inicia, 700); } };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(vai);
    setTimeout(vai, 1500);
  } else { inicia(); }

  // Revelar ao rolar, com escalonamento por grupo
  $$('.cards, .pilares, .numeros-grid').forEach((g) => [...g.children].forEach((c, k) => c.style.setProperty('--d', k * 110 + 'ms')));
  const contador = (el) => {
    const alvo = +el.dataset.count, t0 = performance.now(), dur = 1600;
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(alvo * e);
      if (p < 1) requestAnimationFrame(passo);
    };
    reduz ? (el.textContent = alvo) : requestAnimationFrame(passo);
  };
  const io = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting) return;
    const alvo = en.target._revela || en.target;
    alvo.classList.add('on');
    $$('[data-count]', alvo).forEach(contador);
    io.unobserve(en.target);
  }), { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]').forEach((el) => {
    // elemento recortado (clip-path) não é visto pelo observer: observa o pai
    if (el.dataset.reveal === 'mascara' || el.dataset.reveal === 'palco') { el.parentElement._revela = el; io.observe(el.parentElement); }
    else io.observe(el);
  });

  // Rolagem: barra de progresso, nav compacta/oculta, parallax
  const nav = $('.nav'), barra = $('.progresso');
  const par = $$('.cta-simbolo');
  let ultimo = 0, tick = false;
  const rolou = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    if (barra) barra.style.setProperty('--p', h > 0 ? y / h : 0);
    if (nav) {
      nav.classList.toggle('compacta', y > 40);
      nav.classList.toggle('oculta', y > 400 && y > ultimo + 4);
      if (y < ultimo - 4) nav.classList.remove('oculta');
    }
    ultimo = y; tick = false;
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(rolou); } }, { passive: true });
  rolou();

  if (reduz || !fino) return;

  // Brilho que segue o mouse
  const brilho = $('.brilho');
  addEventListener('pointermove', (e) => {
    if (brilho) { brilho.style.setProperty('--mx', e.clientX + 'px'); brilho.style.setProperty('--my', e.clientY + 'px'); }
  }, { passive: true });

  // Profundidade no hero (foto, ebook e selo em camadas)
  const visual = $('.hero-visual');
  if (visual) {
    const ret = $('.palco-recorte', visual), eb = $('.ebook', visual), se = $('.selo', visual);
    if (eb && !eb.querySelector('.ebook-inner')) {
      const inner = document.createElement('div'); inner.className = 'ebook-inner';
      eb.parentNode.insertBefore(inner, eb); inner.append(eb);
      inner.style.cssText = 'position:absolute;left:-40px;bottom:0;';
      eb.style.position = 'relative'; eb.style.left = '0';
    }
    [ret, eb, se].forEach((n) => n && n.classList.add('camada'));
    const hero = $('.hero');
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      ret.style.transform = `perspective(1200px) rotateY(${x * 4}deg) rotateX(${-y * 4}deg)`;
      ret.style.setProperty('--px', x); ret.style.setProperty('--py', y);
      eb.style.transform = `rotate(-6deg) translate(${x * -28}px, ${y * -20}px)`;
      if (se) se.style.transform = `translate(${x * 36}px, ${y * 30}px)`;
    });
    hero.addEventListener('pointerleave', () => { ret.style.transform = ''; ret.style.setProperty('--px', 0); ret.style.setProperty('--py', 0); eb.style.transform = 'rotate(-6deg)'; if (se) se.style.transform = ''; });
  }

  // Palco do autor: profundidade com o mouse
  $$('.pr-autor').forEach((p) => {
    p.addEventListener('pointermove', (e) => {
      const r = p.getBoundingClientRect();
      p.style.setProperty('--px', (e.clientX - r.left) / r.width - 0.5);
      p.style.setProperty('--py', (e.clientY - r.top) / r.height - 0.5);
    });
    p.addEventListener('pointerleave', () => { p.style.setProperty('--px', 0); p.style.setProperty('--py', 0); });
  });

  // Cards: luz e inclinação
  $$('.card').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      c.style.setProperty('--cx', x + 'px'); c.style.setProperty('--cy', y + 'px');
      c.style.transform = `perspective(900px) rotateX(${(y / r.height - 0.5) * -7}deg) rotateY(${(x / r.width - 0.5) * 7}deg) translateY(-4px)`;
    });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });

  // Botões magnéticos
  $$('.btn').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
})();
