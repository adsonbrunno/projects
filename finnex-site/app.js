// Formulário da lista do ebook.
// Envio: site -> /api/leads (mesmo domínio) -> Traefik -> n8n.
// Nenhum segredo aqui: só a Site Key do Turnstile, que é pública (data-sitekey no <form>).
(function () {
  const form = document.getElementById('form-lista');
  if (!form) return;
  const sucesso = document.querySelector('.sucesso');
  const erro = form.querySelector('.erro');
  const botao = form.querySelector('button[type=submit]');
  const caixaCaptcha = document.getElementById('captcha');
  // Inscrições pausadas: remova data-fechado do <form> para reabrir.
  if (form.dataset.fechado) {
    botao.disabled = true;
    form.addEventListener('submit', (e) => e.preventDefault());
    return;
  }
  const TEXTO_BOTAO = 'Quero o ebook grátis';
  const ORIGENS = ['site', 'instagram', 'tiktok', 'youtube', 'facebook', 'whatsapp', 'email', 'outro'];
  const emailOk = (v) => /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(v) && v.length <= 150;
  const nomeOk = (v) => v.length >= 2 && v.length <= 80 && /^[\p{L}\p{M} .'-]+$/u.test(v);

  // Modo de teste: localhost, arquivo local ou prévia fora do domínio. Não envia nada.
  const producao = /(^|\.)finnexbr\.com\.br$/.test(location.hostname) && location.protocol === 'https:';
  const siteKey = form.dataset.sitekey || '';
  const inicio = performance.now();
  let token = '';
  let widget = null;

  const origem = (() => {
    const u = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase().trim();
    if (!u) return 'site';
    return ORIGENS.includes(u) ? u : 'outro';
  })();

  const zap = form.whatsapp;
  zap.addEventListener('input', () => {
    const d = zap.value.replace(/\D/g, '').slice(0, 11);
    let v = d;
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    zap.value = v;
  });

  // Mensagens sempre como texto puro (textContent), nunca HTML.
  function falha(msg, campo) {
    erro.textContent = msg;
    erro.hidden = false;
    if (campo) { campo.classList.add('invalido'); campo.focus(); }
  }

  const liberar = (ok) => { botao.disabled = !ok; };

  // A cada falha a verificação é refeita.
  function reiniciarCaptcha() {
    token = '';
    liberar(!producao);
    if (widget !== null && window.turnstile) window.turnstile.reset(widget);
  }

  // Turnstile: o botão só libera depois da verificação.
  window.finnexTurnstile = function () {
    widget = window.turnstile.render(caixaCaptcha, {
      sitekey: siteKey,
      action: 'lead_form',
      language: 'pt-br',
      theme: 'dark',
      callback: (t) => { token = t; liberar(true); erro.hidden = true; },
      'expired-callback': () => { token = ''; liberar(false); },
      'error-callback': () => { token = ''; liberar(false); falha('Não foi possível carregar a verificação de segurança. Recarregue a página.'); },
    });
  };

  if (producao) {
    if (!siteKey) {
      falha('Formulário temporariamente indisponível. Tente novamente mais tarde.');
    } else {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=finnexTurnstile';
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
  } else {
    liberar(true);
  }

  form.addEventListener('input', (e) => e.target.classList.remove('invalido'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    erro.hidden = true;
    const nome = form.nome.value.trim().replace(/\s+/g, ' ');
    const email = form.email.value.trim().toLowerCase();
    const whatsapp = zap.value.replace(/\D/g, '');

    if (!nomeOk(nome)) return falha('Digite seu nome (só letras).', form.nome);
    if (!emailOk(email)) return falha('Digite um e-mail válido.', form.email);
    if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 11)) return falha('Confira o número do WhatsApp (com DDD).', zap);
    if (!form.consentimento.checked) return falha('Para receber o ebook, aceite a Política de Privacidade.');
    if (producao && !token) return falha('Conclua a verificação de segurança.');

    const dados = {
      nome, email, whatsapp, origem,
      consentimento: true,
      website: form.website.value,
      tempo_preenchimento_ms: Math.round(performance.now() - inicio),
      captcha_token: token,
    };

    botao.disabled = true;
    botao.textContent = 'Enviando...';
    try {
      if (producao) {
        const r = await fetch(form.dataset.endpoint || '/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dados),
          credentials: 'omit',
          cache: 'no-store',
        });
        let corpo = null;
        try { corpo = await r.json(); } catch (_) { /* resposta sem JSON */ }
        if (!r.ok || !corpo || corpo.ok !== true) {
          const msg = r.status === 429
            ? 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'
            : (corpo && typeof corpo.message === 'string' ? corpo.message.slice(0, 200) : 'Não conseguimos enviar agora. Tente novamente em instantes.');
          throw new Error(msg);
        }
      } else {
        sucesso.querySelector('.sucesso-msg').textContent = 'Modo de teste: nada foi enviado. No site oficial (finnexbr.com.br), esta mensagem confirma a entrada na lista.';
      }
      form.hidden = true;
      sucesso.hidden = false;
      sucesso.focus();
    } catch (err) {
      falha(err && err.message ? err.message : 'Não conseguimos enviar agora. Tente novamente em instantes.');
      botao.textContent = TEXTO_BOTAO;
      reiniciarCaptcha();
    }
  });
})();
