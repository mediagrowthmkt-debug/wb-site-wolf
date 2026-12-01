/* lead-reserva (site Wolf) · envio reserva + sinais anti-spam do formulário. MediaGrowth · Frank · 2026-11-24
 * 1) Envio reserva: todo POST pro webhook do n8n (wolf-site-lead) que falhar, der erro (não 2xx) ou passar de 8 s
 *    vai, com o MESMO corpo, pra /api/lead-reserva.php (Hostinger). Se o principal responde OK, nada muda (sem lead duplicado).
 * 2) Anti-spam: anota quanto tempo a pessoa levou preenchendo (mg_fill_s) e se o campo escondido "company" veio
 *    preenchido (mg_hp). O lead suspeito NÃO some mais: segue com esses sinais e o n8n põe a etiqueta de revisão.
 * 3) Anti-spam v2 (01-12-26, Theo): pergunta obrigatória "Is this for your own home project?" (passo próprio no popup e nos formulários curtos, que
 *    viram passo a passo), honeypot em todo formulário, tempo mínimo de preenchimento e envio com mg_home_project/mg_spam_flag.
 * Carregar com defer ANTES de mg-clid.js (o mg-clid embrulha por fora e já entrega o corpo com a origem). No envio reserva
 * este arquivo mesmo completa os campos de IA (window.mgIa) e dispara o generate_lead no GA4, que o main.js só faz no principal. */
(function () {
  'use strict';
  if (!window.fetch || window.fetch.__mgReserva) return;
  var RESERVA = 'https://wolfcarpenters.com/api/lead-reserva.php';
  var LIMITE_MS = 8000;
  var t0 = Date.now();
  var inicio = (typeof WeakMap === 'function') ? new WeakMap() : null;
  var ultimo = { form: null, hp: '', em: 0 };
  var MIN_MS = 4000;
  var HP_NAMES = ['company', 'mg_confirm_site'];
  var GATE = { val: '' };

  function isLead(u) { return /\/webhook\/wolf-site-lead(\?|$)/.test(String(u || '')); }

  function marcaInicio(e) {
    var f = e.target && e.target.form;
    if (f && inicio && !inicio.has(f)) inicio.set(f, Date.now());
  }
  document.addEventListener('focusin', marcaInicio, true);
  document.addEventListener('input', marcaInicio, true);
  document.addEventListener('click', function (e) { var f = e.target && e.target.closest && e.target.closest('form'); if (f && inicio && !inicio.has(f)) inicio.set(f, Date.now()); }, true);

  function hpEl(f) { for (var i = 0; i < HP_NAMES.length; i++) { var e = f.querySelector('[name="' + HP_NAMES[i] + '"]'); if (e && e.value) return e; } return null; }

  function msgEl(f) {
    if (f.id === 'leadModalSiteForm') return document.getElementById('ls_captcha_error') || document.createElement('p');
    var m = f.querySelector('.mg-as-msg');
    if (!m) { m = document.createElement('p'); m.className = 'mg-as-msg'; m.setAttribute('role', 'alert'); var b = f.querySelector('button[type="submit"]'); (b && b.parentNode ? b.parentNode : f).insertBefore(m, b || null); }
    return m;
  }

  // captura (antes do handler do formulário): confere os campos, o tempo mínimo e guarda o honeypot (o envio segue com a marca de revisão)
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.tagName !== 'FORM') return;
    if (f.id === 'leadModalSiteForm' || f.hasAttribute('data-feedback') || f.dataset.mgWiz) {
      var m = msgEl(f); m.textContent = '';
      var bad = null;
      f.querySelectorAll('[required]').forEach(function (el) { if (!bad && !String(el.value || '').trim() && el.type !== 'hidden') bad = el; });
      var em = f.querySelector('[name="email"]');
      if (!bad && em && em.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.value.trim())) bad = em;
      if (bad) {
        e.preventDefault(); e.stopImmediatePropagation();
        m.textContent = 'Please complete the highlighted field.';
        var st = bad.closest('.mg-wstep'); if (st && f.__mgShow) f.__mgShow(+st.dataset.sn);
        try { bad.focus(); } catch (_) {}
        return;
      }
      var base = (inicio && inicio.get(f)) || t0;
      if (Date.now() - base < MIN_MS) {
        e.preventDefault(); e.stopImmediatePropagation();
        m.textContent = 'Please review your details and tap send again.';
        return;
      }
    }
    var hp = hpEl(f);
    ultimo = { form: f, hp: hp ? String(hp.value).slice(0, 80) : '', em: Date.now() };
    HP_NAMES.forEach(function (n) { var x = f.querySelector('[name="' + n + '"]'); if (x && x.value) x.value = ''; });
  }, true);

  function sinais() {
    var f = ultimo.form, base = (f && inicio && inicio.get(f)) || t0;
    var s = { mg_fill_s: Math.max(0, Math.round((Date.now() - base) / 1000)) };
    if (ultimo.hp && Date.now() - ultimo.em < 60000) { s.mg_hp = ultimo.hp; s.mg_spam_flag = 'honeypot'; }
    if (GATE.val) { s.mg_home_project = GATE.val; if (!s.mg_spam_flag && GATE.val === 'offering_services') s.mg_spam_flag = 'offering_services'; }
    else s.mg_home_project = 'not_asked';
    return s;
  }

  function anexa(body) {
    if (typeof body !== 'string') return body;
    try {
      var d = JSON.parse(body);
      if (!d || typeof d !== 'object' || Array.isArray(d)) return body;
      var s = sinais();
      for (var k in s) if (d[k] === undefined || d[k] === '') d[k] = s[k];
      if (!d.mg_envio_id) d.mg_envio_id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      return JSON.stringify(d);
    } catch (_) { return body; }
  }

  function vazio(body) {
    try { var d = JSON.parse(body); return !(String(d.name || '').trim() && (String(d.email || '').trim() || String(d.phone || '').trim())); }
    catch (_) { return false; }
  }

  function ok(via) {
    return new Response(JSON.stringify({ ok: true, via: via }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  var f0 = window.fetch;
  var f1 = function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url);
    if (!isLead(u) || !init || typeof init.body !== 'string') return f0.apply(this, arguments);
    var body = anexa(init.body);
    // nunca manda lead vazio (sem nome ou sem telefone/e-mail) pro webhook
    if (vazio(body)) return Promise.resolve(new Response('{"ok":false,"error":"empty"}', { status: 422, headers: { 'Content-Type': 'application/json' } }));
    var opts = Object.assign({}, init, { body: body });
    var self = this;

    function reserva(motivo) {
      var d; try { d = JSON.parse(body); } catch (_) { d = {}; }
      d.mg_reserva_motivo = motivo;
      try { var ia = window.mgIa ? window.mgIa() : {}; for (var k in ia) if (!d[k]) d[k] = ia[k]; } catch (_) {}
      return f0.call(self, RESERVA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: true })
        .then(function (r) {
          if (!(r && r.ok)) throw new Error('reserva ' + (r && r.status));
          try { if (window.gtag) window.gtag('event', 'generate_lead', { lead_source: d.source || 'website', lead_path: 'reserva' }); } catch (_) {}
          return ok('reserva');
        });
    }

    return new Promise(function (resolve, reject) {
      var feito = false, ctl = (typeof AbortController === 'function') ? new AbortController() : null;
      if (ctl) opts.signal = ctl.signal;
      var timer = setTimeout(function () {
        if (feito) return; feito = true;
        if (ctl) try { ctl.abort(); } catch (_) {}
        reserva('timeout').then(resolve, reject);
      }, LIMITE_MS);
      f0.call(self, u, opts).then(function (r) {
        if (feito) return; feito = true; clearTimeout(timer);
        if (r && r.ok) return resolve(r);
        reserva('http_' + (r && r.status)).then(resolve, function () { resolve(r); });
      }, function (err) {
        if (feito) return; feito = true; clearTimeout(timer);
        reserva('rede').then(resolve, function () { reject(err); });
      });
    });
  };

  /* ── UI: pergunta "own home project?" + formulários curtos passo a passo ── */
  var OPTS = [
    ['own_home', "Yes, it's for my home"],
    ['business_rental', 'A business or rental property'],
    ['offering_services', "I'm offering services"]
  ];

  function css() {
    if (document.getElementById('mg-as-css')) return;
    var st = document.createElement('style'); st.id = 'mg-as-css';
    st.textContent = '.mg-wait,.mg-gate-done,.mg-wstep[hidden]{display:none!important}.mg-hide{display:none!important}' +
      '.mg-gate__n{font-size:11px;letter-spacing:.5px;text-transform:uppercase;color:#999;font-weight:700;margin:0 0 4px}' +
      '.mg-gate__opts{display:flex;flex-direction:column;gap:10px;margin-top:14px}' +
      '.mg-gate__opt{border:1px solid #3a3a3a;background:#0f0f0f;color:#eee;border-radius:10px;padding:16px;font-size:15px;font-weight:600;text-align:left;cursor:pointer;font-family:inherit;transition:.15s;width:100%}' +
      '.mg-gate__opt:hover,.mg-gate__opt:focus-visible{border-color:var(--gold,#F5C518);outline:0}' +
      '.mg-gate__opt.is-on{background:var(--gold,#F5C518);color:#111;border-color:var(--gold,#F5C518)}' +
      '.mg-wbar{height:5px;background:#2b2b2b;border-radius:999px;overflow:hidden;margin:0 0 6px}.mg-wbar i{display:block;height:100%;background:var(--gold,#F5C518);transition:width .3s}' +
      '.mg-wact{display:flex;gap:10px;margin-top:18px}.mg-wact .btn{flex:1;justify-content:center;padding:14px}' +
      '.mg-as-msg{color:#e5484d;font-size:13px;margin:10px 0 0;min-height:0}.mg-as-msg:empty{display:none}' +
      '.mg-hp{position:absolute!important;left:-9999px!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none}';
    document.head.appendChild(st);
  }

  function gateBox(n, total, onPick) {
    var d = document.createElement('div');
    d.innerHTML = '<p class="mg-gate__n">Step ' + n + ' of ' + total + '</p><h3 style="margin:0 0 4px;font-size:20px">Is this for your own home project?</h3>' +
      '<div class="mg-gate__opts">' + OPTS.map(function (o) { return '<button type="button" class="mg-gate__opt" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    d.addEventListener('click', function (e) {
      var b = e.target.closest('.mg-gate__opt'); if (!b) return;
      GATE.val = b.dataset.v;
      d.querySelectorAll('.mg-gate__opt').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      setTimeout(onPick, 120);
    });
    return d;
  }

  function addHp(f) {
    if (f.querySelector('[name="company"],[name="mg_confirm_site"]')) return;
    var h = document.createElement('input'); h.type = 'text'; h.name = 'mg_confirm_site'; h.className = 'mg-hp';
    h.tabIndex = -1; h.setAttribute('autocomplete', 'off'); h.setAttribute('aria-hidden', 'true');
    f.insertBefore(h, f.firstChild);
  }

  function popup(f) {
    var s1 = f.querySelector('.lm-step[data-step="1"]'), root = f.parentNode;
    if (!s1 || f.querySelector('.mg-gate')) return;
    var bar = root && root.querySelector('.lm-steps'), labels = bar && bar.querySelector('.lm-steps__labels');
    var g = document.createElement('div'); g.className = 'lm-step mg-gate'; g.setAttribute('data-step', '1');
    function pending(on) { s1.classList.toggle('mg-wait', on); g.classList.toggle('mg-gate-done', !on); if (bar) bar.classList.toggle('mg-hide', on); }
    g.appendChild(gateBox(1, 4, function () { pending(false); }));
    s1.parentNode.insertBefore(g, s1);
    if (labels) { var sp = document.createElement('span'); sp.setAttribute('data-lbl', '0'); sp.textContent = 'Home'; labels.insertBefore(sp, labels.firstChild); }
    pending(!GATE.val);
    if (GATE.val) g.querySelectorAll('.mg-gate__opt').forEach(function (x) { x.classList.toggle('is-on', x.dataset.v === GATE.val); });
  }

  function wizard(f) {
    if (f.dataset.mgWiz || f.id === 'leadModalSiteForm') return;
    var btn = f.querySelector('button[type="submit"]'); if (!btn) return;
    var kids = Array.prototype.slice.call(f.children), proj = [], cont = [];
    kids.forEach(function (el) {
      if (el === btn || el.tagName === 'INPUT' && el.type !== 'hidden' && HP_NAMES.indexOf(el.name) > -1) return;
      if (!el.querySelector('input,select,textarea')) return;
      (el.querySelector('[name="name"],[name="phone"],[name="email"]') ? cont : proj).push(el);
    });
    if (!cont.length) return;
    f.dataset.mgWiz = '1'; addHp(f);
    var TOTAL = proj.length ? 3 : 2, steps = [], cur = 1;
    function mk(n, items, last) {
      var d = document.createElement('div'); d.className = 'mg-wstep'; d.dataset.sn = n; d.hidden = true;
      items.forEach(function (x) { d.appendChild(x); });
      if (last) d.appendChild(btn);
      return d;
    }
    var gs = document.createElement('div'); gs.className = 'mg-wstep'; gs.dataset.sn = 1;
    var wbar = document.createElement('div'); wbar.className = 'mg-wbar'; wbar.innerHTML = '<i></i>';
    var wtxt = document.createElement('p'); wtxt.className = 'mg-gate__n';
    var anchor = btn.parentNode === f ? btn : null;
    gs.appendChild(gateBox(1, TOTAL + 1, function () { show(2); }));
    var s2 = proj.length ? mk(2, proj, false) : null, s3 = mk(proj.length ? 3 : 2, cont, true);
    function nav(d, next) {
      var a = document.createElement('div'); a.className = 'mg-wact';
      a.innerHTML = '<button type="button" class="btn btn--outline" data-b>&larr; Back</button>' + (next ? '<button type="button" class="btn btn--gold" data-nx>Continue &rarr;</button>' : '');
      d.appendChild(a); if (!next) a.appendChild(btn);
      a.addEventListener('click', function (e) { if (e.target.closest('[data-b]')) show(cur - 1); else if (e.target.closest('[data-nx]') && okStep(d)) show(cur + 1); });
    }
    function okStep(d) {
      var m = msgEl(f); m.textContent = ''; var bad = null;
      d.querySelectorAll('[required]').forEach(function (el) { if (!bad && !String(el.value || '').trim()) bad = el; });
      if (bad) { m.textContent = 'Please complete the highlighted field.'; try { bad.focus(); } catch (_) {} }
      return !bad;
    }
    var all = [gs]; if (s2) { nav(s2, true); all.push(s2); } nav(s3, false); all.push(s3);
    all.forEach(function (d) { f.insertBefore(d, f.querySelector('.form-success,[id$="_form_success"],#contact-success')); });
    f.insertBefore(wtxt, f.firstChild); f.insertBefore(wbar, f.firstChild);
    function show(n) {
      cur = Math.max(1, Math.min(TOTAL + 1, n));
      var map = {}; all.forEach(function (d, i) { map[i + 1] = d; });
      all.forEach(function (d, i) { d.hidden = (i + 1 !== cur); });
      wtxt.textContent = 'Step ' + cur + ' of ' + (TOTAL + 1);
      wbar.firstChild.style.width = Math.round(cur / (TOTAL + 1) * 100) + '%';
      if (cur > 1) { var h = map[cur].querySelector('input,select,textarea'); if (h && h.type !== 'hidden') try { h.focus({ preventScroll: true }); } catch (_) {} }
      var mm = f.querySelector('.mg-as-msg'); if (mm) mm.textContent = '';
    }
    f.__mgShow = function (n) { show(n + (proj.length ? 0 : 0)); };
    f.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA' || cur >= TOTAL + 1) return;
      e.preventDefault(); var d = all[cur - 1], nb = d.querySelector('[data-nx]'); if (nb) nb.click();
    });
    show(GATE.val ? 2 : 1);
  }

  function init() {
    css();
    var pf = document.getElementById('leadModalSiteForm'); if (pf) { addHp(pf); popup(pf); }
    document.querySelectorAll('form[data-feedback],#serviceContactForm,#contactForm').forEach(wizard);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  f1.__mgReserva = true;
  window.fetch = f1;
})();
