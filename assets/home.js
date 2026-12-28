// Ardenspan Corporate Services · Local preview · Codex
'use strict';
const $ = (q, root = document) => root.querySelector(q);
const all = (q, root = document) => [...root.querySelectorAll(q)];
const header = $('#header');
const toggle = $('.hamburger');
const compact = matchMedia('(max-width:960px)');
const menuItems = all('.nav-item');
const expanded = (button, open) => button.setAttribute('aria-expanded', String(open));
let opened = null;
let hoverOnly = false;
function openMenu(next, byHover = false) {
  opened = next;
  hoverOnly = byHover;
  for (const item of menuItems) {
    $('.dropdown', item).hidden = item !== next;
    expanded($('.menu-button', item), item === next);
  }
}
function setMobile(open) {
  header.classList.toggle('menu-open',open);
  expanded(toggle, open);
  openMenu(null);
}
toggle.addEventListener('click', () => {
  const show = !header.classList.contains('menu-open');
  setMobile(show);
  if (show) $('.menu-button').focus({preventScroll:true});
});
for (const item of menuItems) {
  const button = $('.menu-button',item);
  item.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse' && !compact.matches && opened !== item) openMenu(item,true);
  });
  item.addEventListener('pointerleave', e => {
    if (!compact.matches && e.pointerType === 'mouse' && opened === item) openMenu(null);
  });
  button.addEventListener('click', () => openMenu(opened === item && !hoverOnly ? null : item));
  button.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      openMenu(item);
      $('a',item).focus();
    }
  });
}
document.addEventListener('keydown', e => {
  if(e.key !== 'Escape') return;
  if(opened) {
    $('.menu-button',opened).focus();
    openMenu(null);
  } else if (header.classList.contains('menu-open')) {
    setMobile(false);
    toggle.focus();
  }
});
document.addEventListener('pointerdown', e => {
  if (!header.contains(e.target)) setMobile(false);
});
header.addEventListener('focusout', e => {
  if (e.relatedTarget && !header.contains(e.relatedTarget)) setMobile(false);
  else if (opened && e.relatedTarget && !opened.contains(e.relatedTarget)) openMenu(null);
});
header.addEventListener('click', e => { if (e.target.closest('a')) setMobile(false); });
compact.addEventListener('change', () => setMobile(false));

// Section navigation and matching language URLs, including direct file previews.
const dots = all('.rail a');
const sections = dots.map(a => $(a.hash));
const locales = all('.language a');
if (location.protocol !== 'file:') {
  for (const link of all('a[href*="index.html"]')) link.href = link.href.replace(/index\.html(?=[#?]|$)/,'');
  document.body.dataset.home = document.body.dataset.home.replace(/index\.html$/,'');
}
if (dots.length) {
  let current = -1;
  let ticking = false;
  function updateSection() {
    ticking = false;
    const line = innerHeight * .38;
    const index = Math.max(0,sections.findLastIndex(s => s.getBoundingClientRect().top <= line));
    if(current === index) return;
    current = index;
    for (const dot of dots) dot.removeAttribute('aria-current');
    dots[index].setAttribute('aria-current','location');
    for (const link of locales) link.hash = index === 0 ? '' : dots[index].hash;
  }
  function updateOnFrame(){
    if (!ticking) requestAnimationFrame(updateSection);
    ticking = true;
  }
  addEventListener('scroll',updateOnFrame,{passive:true});
  addEventListener('resize',updateOnFrame);
  addEventListener('pageshow',updateOnFrame);
  updateSection();
} else {
  const matchAnchor = () => {
    const id = location.hash.slice(1);
    for (const link of locales) link.hash = document.getElementById(id) ? id : '';
  };
  matchAnchor();
  addEventListener('hashchange', matchAnchor);
}

// The Shanghai image has first priority. Decode Hong Kong in the background.
if ($('.hero')) {
  const hero = $('.hero');
  const buttons = all('[data-city]');
  const play = $('.play');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let paused = reduced.matches, ready = false, visible = true, city = 0, timer;
  function schedule() {
    clearInterval(timer);
    play.toggleAttribute('data-paused', paused);
    play.setAttribute('aria-label', paused ? play.dataset.play : play.dataset.pause);
    if (!paused && ready && visible && !document.hidden) timer = setInterval(() => selectCity(1 - city), 5000);
  }
  function selectCity(n) {
    city = n;
    hero.classList.toggle('show-hk', n === 1 && ready);
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed', String(i===n)));
  }
  buttons.forEach((button,i)=>button.addEventListener('click',()=>{selectCity(i);schedule();}));
  play.addEventListener('click',()=>{paused=!paused;schedule();});
  reduced.addEventListener('change',()=>{paused=reduced.matches;schedule();});
  document.addEventListener('visibilitychange',schedule);
  new IntersectionObserver(([entry])=>{
    if (entry.isIntersecting !== visible) {visible=entry.isIntersecting;schedule();}
  }).observe(hero);
  schedule();
  async function prepare() {
    await $('.city-photo img').decode().catch(()=>{});
    const tpl = $('#harbour');
    tpl.replaceWith(tpl.content.cloneNode(true));
    const hk = $('.city-photo + .city-photo img');
    await hk.decode().catch(()=>{});
    ready = hk.naturalWidth > 0;
    if(!ready) {buttons[1].disabled=true;play.hidden=true;city=0;}
    selectCity(city);
    schedule();
  }
  prepare();
}

// Form validation and live Web3Forms submission.
const form = $('#message');
const source = $('#source');
const subject = $('#subject');
const emailSubject = $('#email-subject');
const statusLine = $('.submit [role=status]');
const initialMessage = statusLine?.textContent;
const fields = form ? all('[required]',form) : [];
function validate(input) {
  const blank = input.type === 'checkbox' ? !input.checked : !input.value.trim();
  const error = blank ? input.dataset.empty : input.validity.typeMismatch ? input.dataset.format : '';
  input.setAttribute('aria-invalid',String(Boolean(error)));
  document.getElementById(input.id+'-error').textContent = error;
  return !error;
}
function resetStatus() {
  statusLine.textContent = initialMessage;
  statusLine.removeAttribute('data-passed');
  statusLine.removeAttribute('data-failed');
}
if (form) {
  const submitBtn = $('button[type=submit]',form);
  const liveEndpoint = form.getAttribute('action')?.includes('api.web3forms.com');
  submitBtn.disabled = false;
  form.addEventListener('input',e=>{
    if(e.target.matches('[aria-invalid=true]')) validate(e.target);
    resetStatus();
  });
  for (const field of fields) field.addEventListener('blur',()=>validate(field));
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const missing = fields.filter(field=>!validate(field));
    if (missing.length) {
      resetStatus();
      missing[0].focus();
      return;
    }
    if (!liveEndpoint) {
      statusLine.textContent = statusLine.dataset.ok;
      statusLine.setAttribute('data-passed','');
      return;
    }
    const langTag = (form.dataset.lang || 'ru').toUpperCase();
    const selectedText = subject.selectedIndex > 0 ? subject.options[subject.selectedIndex].text : '';
    if (emailSubject) {
      emailSubject.value = selectedText
        ? `New inquiry · ${selectedText} (${langTag})`
        : `New inquiry · Ardenspan (${langTag})`;
    }
    const formData = new FormData(form);
    if (selectedText) {
      formData.set('service_id', subject.value);
      formData.set('service', selectedText);
    }
    if (!formData.get('source')) formData.set('source', location.pathname + '#contact');
    submitBtn.disabled = true;
    statusLine.removeAttribute('data-passed');
    statusLine.removeAttribute('data-failed');
    statusLine.textContent = statusLine.dataset.sending || 'Sending…';
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: formData
      });
      const result = await res.json().catch(()=>({}));
      if (res.ok && result.success) {
        statusLine.textContent = statusLine.dataset.ok;
        statusLine.setAttribute('data-passed','');
        const prevSource = source.value;
        form.reset();
        source.value = prevSource;
      } else {
        statusLine.textContent = statusLine.dataset.error || 'Submission failed.';
        statusLine.setAttribute('data-failed','');
      }
    } catch {
      statusLine.textContent = statusLine.dataset.error || 'Submission failed.';
      statusLine.setAttribute('data-failed','');
    } finally {
      submitBtn.disabled = false;
    }
  });
}
const details = JSON.parse($('#details').textContent);
const ids = details.serviceIDs.map(String);
const dialog = $('dialog');
const action = $('#continue');
const go = (hash, service='') => {
  if (!form || !$(hash)) {
    const url = new URL(document.body.dataset.home, location.href);
    if (service) url.searchParams.set('subject', service);
    url.hash = hash;
    location.assign(url);
    return;
  }
  if(location.hash === hash) $(hash).scrollIntoView();
  else location.hash = hash;
};
if (form) {
  source.value = location.pathname+'#contact';
  const requested = new URLSearchParams(location.search).get('subject');
  if (Array.from(subject.options).some(option=>option.value===requested)) subject.value = requested;
  if (/^2[2-7]$/.test(requested)) {
    subject.add(new Option(details.solutions[Number(requested)-22][0], requested, false, true));
  }
  if (form.hasAttribute('data-contact-page')) {
    const params = new URLSearchParams(location.search);
    const hs = params.get('hs-code') || '';
    const hsValid = /^(?:\d{8}|\d{10,11})$/.test(hs);
    const product = hsValid ? (params.get('product') || '').slice(0,240) : '';
    const localProd = hsValid ? (params.get('local') || '').slice(0,180) : '';
    const needsEl = $('#needs',form);
    if (hsValid) {
      const prodDisplay = (localProd && product && localProd !== product) ? `${localProd} (${product})` : (localProd || product);
      const prefix = prodDisplay ? `HS ${hs} · ${prodDisplay}` : `HS ${hs}`;
      if (needsEl && !needsEl.value.trim()) needsEl.value = prefix;
    } else if (needsEl && subject.value === '7') {
      const pLang = form.dataset.lang || 'ru';
      needsEl.placeholder = pLang === 'zh'
        ? '例如：计划在上海招聘 1 名岗位（入职月份、税前预算区间），希望核对雇主总成本与用工办理流程。'
        : pLang === 'en'
          ? 'e.g. Hiring 1 role in Shanghai (start month, rough gross range). We would like to confirm employer cost and onboarding steps.'
          : 'Например: планируем нанять 1 сотрудника в Шанхае (месяц выхода, ориентир оклада). Хотим уточнить расходы компании и порядок оформления.';
    }
    const keepSubject = () => {
      for (const link of locales) {
        const url = new URL(link.href);
        if (subject.value) url.searchParams.set('subject',subject.value);
        else url.searchParams.delete('subject');
        if (hsValid) url.searchParams.set('hs-code',hs);
        if (product) url.searchParams.set('product',product);
        if (localProd) url.searchParams.set('local',localProd);
        link.search = url.search;
      }
    };
    keepSubject();
    subject.addEventListener('change',keepSubject);
  }
  const syncSource = (overrideRoute = '') => {
    if (overrideRoute) { source.value = overrideRoute; return; }
    const opt = subject.options[subject.selectedIndex];
    if (opt && opt.dataset && opt.dataset.route) { source.value = opt.dataset.route; return; }
    const link = all('[data-page], [data-live]').find(a=>(a.dataset.page||a.dataset.live)===subject.value);
    source.value = link ? (link.dataset.route || link.getAttribute('href')) : location.pathname+'#contact';
  };
  if (form.hasAttribute('data-contact-page')) {
    const pInit = new URLSearchParams(location.search);
    const hsInit = pInit.get('hs-code') || '';
    const langPrefix = location.pathname.startsWith('/en/') ? '/en' : location.pathname.startsWith('/zh/') ? '/zh' : '';
    if (/^(?:\d{8}|\d{10,11})$/.test(hsInit)) syncSource(langPrefix + '/tools/export-refund/');
    else if (subject.value) syncSource();
  } else if (subject.value) {
    syncSource();
  }
  subject.addEventListener('change',()=>syncSource());
}
function showPreview(link) {
  const {page:id,title} = link.dataset;
  if (id === '42') return go('#contact');
  const sid = ids.indexOf(id), cid = details.caseIDs.indexOf(id);
  let lines = [], label = details.ui[21], destination = '';
  if (sid >= 0 || id === '12') {
    const hk = id === '8#hk-trademark';
    lines = hk ? details.hk.slice(0,3) : [id === '12' ? details.finance : details.descriptions[sid]];
    label = hk ? details.hk[3] : details.ui[11];
    destination = '#message';
  } else if (+id >= 22 && +id <= 27) {
    lines = [details.solutions[+id - 22][1]];
    label = details.ui[17];
    destination = '#message';
  } else if (cid >= 0) {
    lines = [details.cases[cid][1]];
  } else if (id === '40' || id === '41') {
    label = details.ui[id === '40' ? 18 : 5];
    destination = '#cases';
  } else if (id === '35' || id === '36') {
    lines = [details.tools[+id - 35][1]];
    label = details.ui[20];
    destination = '#tools';
  }
  $('#preview-title').textContent = title;
  $('#summary').replaceChildren(...lines.map(s=>Object.assign(document.createElement('p'),{textContent:s})));
  $('span',action).textContent = label;
  action.onclick = () => {
    dialog.close();
    if (form && destination === '#message') {
      subject.value = sid>=0 || id==='12' ? id : '';
      source.value = (link.dataset.route || link.getAttribute('href'));
      resetStatus();
    }
    if (destination) go(destination, sid>=0 || id==='12' ? id : '');
  };
  dialog.showModal();
}
const previewId = new URLSearchParams(location.search).get('preview');
if (previewId) {
  const entry = all('a[data-page]').find(a => a.dataset.page === previewId);
  if (entry) showPreview(entry);
}
$('.close',dialog).addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
document.addEventListener('click', e=>{
  const link = e.target.closest('a[data-page]');
  if(!link) return;
  e.preventDefault();
  showPreview(link);
});
$('[data-copy]')?.addEventListener('click',async()=>{
  const notice = $('.copy-status');
  try {
    await navigator.clipboard.writeText($('.wechat').textContent);
    notice.textContent = notice.dataset.success;
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren($('.wechat'));
    notice.textContent = notice.dataset.manual;
  }
});


const checklist = $('.doc-list');
if (checklist) {
  const boxes = all('input',checklist);
  const reset = $('#clear-docs');
  const update = ()=>{
    const count = boxes.filter(input=>input.checked).length;
    $('#checked-count').textContent = count;
    reset.disabled = count === 0;
  };
  checklist.addEventListener('change',update);
  reset.addEventListener('click',()=>{
    boxes.forEach(input=>{input.checked=false;});
    update();
    boxes[0].focus({preventScroll:true});
  });
  addEventListener('pageshow',update);
  update();
}

// Restrained desktop WhatsApp outer-edge pulse (max twice per page load, stops on interaction)
(() => {
  const btn = document.querySelector(".wa-float");
  if (!btn || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  let count = 0, stopped = false, timer = null;
  const stop = () => { stopped = true; clearTimeout(timer); btn.classList.remove("wa-pulse"); };
  const fire = () => {
    if (stopped || count >= 2 || document.hidden) return;
    if (header && header.classList.contains("menu-open")) return stop();
    if (document.querySelector("dialog[open]")) return stop();
    btn.classList.remove("wa-pulse");
    void btn.offsetWidth;
    btn.classList.add("wa-pulse");
    count += 1;
    if (count < 2) timer = setTimeout(fire, 15000);
  };
  btn.addEventListener("pointerenter", stop, { once: true });
  btn.addEventListener("focus", stop, { once: true });
  btn.addEventListener("animationend", () => btn.classList.remove("wa-pulse"));
  document.addEventListener("input", stop, { once: true, capture: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  timer = setTimeout(fire, 3000);
})();
