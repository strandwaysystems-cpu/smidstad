// Runs on every client site. No libraries.
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Panel switchers
  $$('[data-tabs]').forEach((bar) => {
    const panels = document.getElementById(bar.dataset.tabs);
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      $$('[data-tab]', bar).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $$('[data-panel]', panels).forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.tab; });
    });
  });

  // Phone menu closes after a choice, on Escape, or on a tap elsewhere
  $$('.menu').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target.closest('a')) m.open = false; });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && m.open) { m.open = false; m.querySelector('summary').focus(); } });
    document.addEventListener('click', (e) => { if (!m.contains(e.target)) m.open = false; });
  });

  // Links that have no address yet (previews only)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-unset]');
    if (!a) return;
    e.preventDefault();
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('p'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = 'Preview: this link gets its real address before launch.';
    clearTimeout(t.timer); t.timer = setTimeout(() => t.remove(), 2600);
  });

  // Forms. Success only shows once the form service has accepted the message.
  $$('form[data-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type=submit]'), err = form.querySelector('.form-error');
      const done = form.parentElement.querySelector('[data-done]'), url = form.getAttribute('action');
      if (form.elements._gotcha?.value) return;
      err.hidden = true;
      if (btn) btn.disabled = true;
      try {
        if (url) {
          const r = await fetch(url, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
          if (!r.ok) throw new Error(r.status);
        } else done.querySelector('[data-preview-note]').hidden = false;
        $$('[data-echo]', done).forEach((x) => { x.textContent = x.dataset.echo.split(' ').map((n) => new FormData(form).get(n)).filter(Boolean).join(' at '); });
        form.hidden = true; done.hidden = false; done.focus();
        form.dispatchEvent(new CustomEvent('form:sent', { bubbles: true }));
      } catch { err.hidden = false; } finally { if (btn) btn.disabled = false; }
    });
  });

  // Before and after bar
  $$('[data-split]').forEach((box) => box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    $$('[data-view]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('[data-values]', box).forEach((el) => {
      const v = JSON.parse(el.dataset.values)[+b.dataset.view];
      if (el.classList.contains('seg')) el.style.width = v + '%'; else el.textContent = el.dataset.prefix + v + el.dataset.suffix;
    });
  }));

  // Scorecard: yes counts as a leak
  $$('[data-score]').forEach((box) => {
    const qs = $$('[data-q]', box), result = box.querySelector('[data-result]'), form = box.querySelector('form');
    const tiers = JSON.parse(box.dataset.score);
    let i = 0, yes = [];
    const show = () => {
      qs.forEach((q, n) => { q.hidden = n !== i; });
      result.hidden = i < qs.length;
      if (i < qs.length) return;
      const n = yes.length, t = tiers.find((x) => n <= x.upTo) || tiers.at(-1);
      result.querySelector('[data-title]').textContent = t.title.replace('{n}', n);
      result.querySelector('[data-text]').textContent = t.text;
      form.elements.score.value = `${n} of ${qs.length}`;
      form.elements.answers.value = yes.map((x) => qs[x].querySelector('.q').textContent).join(' | ');
      form.parentElement.hidden = n === 0;
      $$('[data-fix]', box).forEach((f) => { f.hidden = !yes.includes(+f.dataset.fix); });
      result.focus();
    };
    box.addEventListener('click', (e) => {
      const a = e.target.closest('[data-answer]');
      if (a) { if (a.dataset.answer === 'yes') yes.push(i); i++; show(); if (i < qs.length) qs[i].querySelector('button').focus(); }
      if (e.target.closest('[data-retake]')) { i = 0; yes = []; form.hidden = false; form.parentElement.querySelector('[data-done]').hidden = true; show(); qs[0].querySelector('button').focus(); }
    });
  });

  // Application: a few questions, then contact details
  $$('[data-apply]').forEach((box) => {
    const steps = $$('[data-step]', box), early = box.querySelector('[data-early]'), form = box.querySelector('form');
    let i = 0;
    const show = (stop) => {
      steps.forEach((s, n) => { s.hidden = stop || n !== i; });
      if (early) early.hidden = !stop;
      (stop ? early : steps[i]).querySelector('button, input:not([type=hidden]), a')?.focus({ preventScroll: true });
    };
    form.addEventListener('click', (e) => {
      const o = e.target.closest('[data-option]');
      if (o) {
        steps[i].querySelector('input[type=hidden]').value = o.dataset.option;
        if ('stop' in o.dataset) return show(true);
        i++; show();
      }
      if (e.target.closest('[data-back]')) { i--; show(); }
      if (e.target.closest('[data-change]')) show();
    });
  });

  // Gentle reveal on scroll, skipped for people who ask for less motion
  if (!still && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('main > section:not(.hero):not(.page-head) > .wrap').forEach((el) => {
      if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('reveal'); io.observe(el); }
    });
  }
})();
