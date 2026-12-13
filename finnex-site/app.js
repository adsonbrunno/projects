// Formulário da lista de espera.
// Para enviar os dados a um serviço (n8n, Formspree, Mailchimp...), preencha
// data-endpoint no <form> com a URL que recebe um POST em JSON.
(function () {
  const form = document.getElementById('form-lista');
  const sucesso = document.querySelector('.sucesso');
  const erro = form.querySelector('.erro');
  const botao = form.querySelector('button[type=submit]');
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  const zap = form.whatsapp;
  zap.addEventListener('input', () => {
    const d = zap.value.replace(/\D/g, '').slice(0, 11);
    let v = d;
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    zap.value = v;
  });

  function falha(msg, campo) {
    erro.textContent = msg;
    erro.hidden = false;
    if (campo) { campo.classList.add('invalido'); campo.focus(); }
  }

  form.addEventListener('input', (e) => e.target.classList.remove('invalido'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    erro.hidden = true;
    const nome = form.nome.value.trim();
    const email = form.email.value.trim();
    const whatsapp = zap.value.replace(/\D/g, '');

    if (nome.length < 2) return falha('Digite seu nome.', form.nome);
    if (!emailOk(email)) return falha('Digite um e-mail válido.', form.email);
    if (whatsapp && whatsapp.length < 10) return falha('Confira o número do WhatsApp (com DDD).', zap);
    if (!form.consentimento.checked) return falha('Para receber o ebook, aceite a Política de Privacidade.');

    const endpoint = form.dataset.endpoint;
    botao.disabled = true;
    botao.textContent = 'Enviando...';
    try {
      if (endpoint) {
        const r = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome, email, whatsapp, consentimento: true, origem: new URLSearchParams(location.search).get('utm_source') || 'site', data: new Date().toISOString() }),
        });
        if (!r.ok) throw new Error(r.status);
      }
      if (!endpoint) {
        sucesso.querySelector('.sucesso-msg').textContent = 'Modo de prévia: o cadastro ainda não foi enviado para lugar nenhum. Com o site no ar e ligado ao n8n, esta mensagem confirma a entrada na lista.';
      }
      form.hidden = true;
      sucesso.hidden = false;
      sucesso.focus();
    } catch (_) {
      falha('Não conseguimos enviar agora. Tente novamente em instantes.');
      botao.disabled = false;
      botao.textContent = 'Quero o ebook grátis';
    }
  });
})();
