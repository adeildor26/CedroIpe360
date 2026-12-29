(function () {
  // CI360: primeiro acesso, esqueci a senha, criar senha pelo link do e-mail e olho para ver a senha.
  var FN = 'https://wrumtnnumqnchbrjagil.supabase.co/functions/v1/ci360-convite-acesso';
  var hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  var rec = hash.get('type') === 'recovery' && hash.get('access_token') ? { a: hash.get('access_token'), r: hash.get('refresh_token') } : null;
  var convite = /^[0-9a-f]{48}$/.test(hash.get('convite') || '') ? hash.get('convite') : '';
  if (convite) history.replaceState(null, '', location.pathname);
  var erroLink = hash.get('error_code') || hash.get('error');
  var css = '.ci-olho{position:relative;display:block}.ci-olho input{padding-right:46px!important;width:100%;box-sizing:border-box}' +
    '.ci-olho button{position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none!important;border:0!important;box-shadow:none!important;font-size:20px;line-height:1;cursor:pointer;padding:6px;width:auto!important;margin:0!important;color:#333}' +
    '.ci-links{display:flex;flex-wrap:wrap;gap:8px 18px;margin:14px 0 6px}.ci-primeiro{display:block;font-size:14px;color:#1d4ed8;text-decoration:underline;cursor:pointer;background:none!important;border:0!important;padding:0!important;width:auto!important}.ci-forte{font-weight:700;font-size:15px}' +
    '#ciSenhaBox{position:fixed;inset:0;z-index:99999;background:rgba(0,10,40,.55);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '#ciSenhaBox form{background:#fff;color:#111;border-radius:14px;max-width:380px;width:100%;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.35);font:15px/1.45 system-ui,sans-serif}' +
    '#ciSenhaBox h2{margin:0 0 6px;font-size:20px}#ciSenhaBox label{display:block;margin:12px 0 4px;font-weight:600}' +
    '#ciSenhaBox input{padding:10px;border:1px solid #bbb;border-radius:8px;font-size:16px}' +
    '#ciSenhaBox .ok{margin-top:16px;width:100%;padding:12px;border:0;border-radius:10px;background:#001651;color:#fff;font-weight:700;font-size:16px;cursor:pointer}' +
    '#ciSenhaBox .msg{margin-top:10px;min-height:20px;color:#9a1b1b}';
  function pronto(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  function olho(inp) {
    if (!inp || inp.dataset.ciOlho) return; inp.dataset.ciOlho = '1';
    var w = document.createElement('span'); w.className = 'ci-olho';
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    var b = document.createElement('button'); b.type = 'button'; b.textContent = '👁'; b.setAttribute('aria-label', 'Mostrar senha');
    b.onclick = function () { var ver = inp.type === 'password'; inp.type = ver ? 'text' : 'password'; b.textContent = ver ? '🙈' : '👁'; b.setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha'); };
    w.appendChild(b);
  }
  function telaSenha() {
    var box = document.createElement('div'); box.id = 'ciSenhaBox';
    box.innerHTML = '<form><h2>Criar sua senha</h2><div>Escolha a senha que você vai usar para entrar no CRM.</div>' +
      '<label for="ciS1">Nova senha</label><input id="ciS1" type="password" minlength="8" autocomplete="new-password" required>' +
      '<label for="ciS2">Repita a senha</label><input id="ciS2" type="password" minlength="8" autocomplete="new-password" required>' +
      '<button class="ok">Salvar senha</button><div class="msg" role="status"></div></form>';
    document.body.appendChild(box);
    var f = box.querySelector('form'), s1 = box.querySelector('#ciS1'), s2 = box.querySelector('#ciS2'), m = box.querySelector('.msg');
    olho(s1); olho(s2); s1.focus();
    f.onsubmit = async function (ev) {
      ev.preventDefault();
      if (s1.value.length < 8) { m.textContent = 'Use pelo menos 8 caracteres.'; return; }
      if (s1.value !== s2.value) { m.textContent = 'As duas senhas não são iguais.'; return; }
      var C = window.CONFIG || {};
      if (!window.supabase || !C.supabaseUrl) { m.textContent = 'Não consegui conectar. Atualize a página.'; return; }
      m.style.color = '#333'; m.textContent = 'Salvando...';
      try {
        var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'ci360-senha' } });
        var s = await sb.auth.setSession({ access_token: rec.a, refresh_token: rec.r });
        if (s.error) throw s.error;
        var u = await sb.auth.updateUser({ password: s1.value });
        if (u.error) throw u.error;
        await sb.auth.signOut();
        history.replaceState(null, '', location.pathname);
        f.innerHTML = '<h2>Senha criada ✅</h2><div>Agora entre com seu e-mail e a nova senha.</div><button class="ok" type="button">Entrar no CRM</button>';
        f.querySelector('button').onclick = function () { location.href = '/central-v48'; };
      } catch (e) {
        m.style.color = '#9a1b1b';
        m.textContent = /expired|invalid/i.test(String(e && e.message)) ? 'O link expirou. Volte e clique em "Esqueci minha senha" para receber outro.' : 'Não consegui salvar: ' + (e && e.message || 'erro');
      }
    };
  }
  // V280: a senha só é criada com o link de uso único do administrador ou com o link que chega no e-mail.
  function telaPrimeiro(mailLogin, statusLogin) {
    var box = document.createElement('div'); box.id = 'ciSenhaBox';
    var topo = convite
      ? '<h2>Primeiro acesso</h2><div>Confirme o WhatsApp que a empresa cadastrou para você e crie sua senha.</div>' +
        '<label for="ciPt">WhatsApp com DDD</label><input id="ciPt" type="tel" inputmode="tel" autocomplete="tel" placeholder="(11) 91234-5678" required>' +
        '<label for="ciPc">CRECI (opcional)</label><input id="ciPc" type="text" maxlength="60">' +
        '<label for="ciS1">Crie sua senha</label><input id="ciS1" type="password" minlength="8" autocomplete="new-password" required>' +
        '<label for="ciS2">Repita a senha</label><input id="ciS2" type="password" minlength="8" autocomplete="new-password" required><button class="ok">Criar meu acesso</button>'
      : '<h2>Primeiro acesso</h2><div>Abra o link que o administrador da empresa mandou no seu WhatsApp. Se não recebeu, peça a ele.</div><div style="margin-top:10px">Ou receba o link no e-mail que foi cadastrado para você:</div>' +
        '<label for="ciPe">E-mail</label><input id="ciPe" type="email" autocomplete="email" style="width:100%;box-sizing:border-box" required><button class="ok">Receber link por e-mail</button>';
    box.innerHTML = '<form>' + topo + '<button type="button" class="ci-primeiro" style="margin:12px auto 0">Voltar</button><div class="msg" role="status"></div></form>';
    document.body.appendChild(box);
    var $ = function (q) { return box.querySelector(q); }, f = $('form'), m = $('.msg'), ok = $('.ok');
    $('button.ci-primeiro').onclick = function () { box.remove(); };
    var erro = function (t) { m.style.color = '#9a1b1b'; m.textContent = t; ok.disabled = false; };
    var enviar = async function (d) { try { var r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); return await r.json(); } catch (e) { return { ok: false, msg: 'Sem conexão. Tente de novo.' }; } };
    if (!convite) {
      $('#ciPe').value = (mailLogin && mailLogin.value) || ''; $('#ciPe').focus();
      f.onsubmit = async function (ev) {
        ev.preventDefault(); ok.disabled = true; m.style.color = '#333'; m.textContent = 'Enviando...';
        var j = await enviar({ email: $('#ciPe').value.trim() });
        if (!j.ok) { erro(j.msg || 'Confira o e-mail digitado.'); return; }
        m.style.color = '#0b6b3a'; m.textContent = 'Pronto! Se este e-mail foi liberado, o link chega em alguns minutos. Veja também o spam.';
      };
      return;
    }
    ['#ciS1', '#ciS2'].forEach(function (q) { olho($(q)); }); $('#ciPt').focus();
    f.onsubmit = async function (ev) {
      ev.preventDefault();
      if ($('#ciS1').value.length < 8) { erro('Use pelo menos 8 caracteres.'); return; }
      if ($('#ciS1').value !== $('#ciS2').value) { erro('As duas senhas não são iguais.'); return; }
      ok.disabled = true; m.style.color = '#333'; m.textContent = 'Criando seu acesso...';
      var j = await enviar({ acao: 'criar_senha', token: convite, telefone: $('#ciPt').value, creci: $('#ciPc').value.trim(), senha: $('#ciS1').value });
      if (!j.ok) { erro(j.msg || 'Não consegui criar o acesso.'); return; }
      convite = ''; box.remove();
      if (mailLogin) mailLogin.value = j.email || '';
      var campoSenha = document.getElementById('senha') || document.getElementById('password'); if (campoSenha) { campoSenha.value = ''; campoSenha.focus(); }
      if (statusLogin) statusLogin.textContent = j.msg || 'Acesso criado! Agora digite sua senha e clique em Entrar.';
    };
  }
  function carregarSupabase(fn) {
    if (window.supabase && window.supabase.createClient) return fn();
    var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; sc.onload = fn; document.head.appendChild(sc);
  }
  pronto(function () {
    if (window.__ciAcessoExtra || document.querySelector('.ci-links')) return; window.__ciAcessoExtra = 1;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    olho(document.getElementById('senha')); olho(document.getElementById('password'));
    var form = document.getElementById('loginForm') || document.getElementById('form');
    var status = document.getElementById('loginStatus') || document.getElementById('msg');
    var mail = document.getElementById('email');
    if (form && mail) {
      var linha = document.createElement('div'); linha.className = 'ci-links';
      var bp = document.createElement('button'); bp.type = 'button'; bp.className = 'ci-primeiro ci-forte'; bp.textContent = 'Primeiro acesso: criar minha senha';
      var be = document.createElement('button'); be.type = 'button'; be.className = 'ci-primeiro'; be.textContent = 'Esqueci minha senha';
      linha.appendChild(bp); linha.appendChild(be);
      var antes = form.querySelector('a') || null; form.insertBefore(linha, antes);
      bp.onclick = function () { telaPrimeiro(mail, status); };
      be.onclick = async function () {
        var em = (mail.value || '').trim();
        if (!/^\S+@\S+\.\S+$/.test(em)) { if (status) status.textContent = 'Digite seu e-mail no campo acima e clique de novo em "Esqueci minha senha".'; mail.focus(); return; }
        if (status) status.textContent = 'Enviando...';
        try { await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em }) }); } catch (e) {}
        if (status) status.textContent = 'Pronto! Se este e-mail tem acesso, enviamos um link para você criar uma nova senha. Confira também a caixa de spam.';
      };
    }
    if (convite && form && mail) telaPrimeiro(mail, status);
    else if (rec) carregarSupabase(telaSenha);
    else if (erroLink && status) status.textContent = 'O link do e-mail expirou ou já foi usado. Digite seu e-mail e clique em "Esqueci minha senha" para receber outro.';
  });
})();
