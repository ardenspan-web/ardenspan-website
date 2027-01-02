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
if (location.protocol === 'file:') {
  // Double-clicking a published page: resolve site paths beside assets/home.js.
  // The explicit preview build already uses relative filenames.
  const siteRoot = new URL('../',document.currentScript.src);
  const localPage = path => {
    if (!/^\/(?!\/)/.test(path)) return path;
    const url = new URL(path.slice(1),siteRoot);
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    return url.href;
  };
  for (const root of [document,...all('template').map(template=>template.content)]) {
    for (const link of all('a[href^="/"]',root)) link.href = localPage(link.getAttribute('href'));
  }
  document.body.dataset.home = localPage(document.body.dataset.home);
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

// An explicit section link can refine the mobile action. Scrolling alone never changes it.
const dockMessage = $('.dock a + a');
if (dockMessage && ($('.p5') || $('.p8'))) {
  const updateDock = () => {
    const fragment = location.hash.slice(1);
    let topic = '5';
    if ($('.p8')) topic = fragment === 'hk-trademark' ? '8#hk-trademark' : '8';
    else if (fragment === 'outsourcing') topic = '12';
    else if (['accounting','monthly-documents','deliverables'].includes(fragment)) topic = '4';
    const url = new URL(dockMessage.href);
    url.searchParams.set('subject',topic);
    dockMessage.href = url.href;
  };
  for (const event of ['hashchange','pageshow']) addEventListener(event,updateDock);
  updateDock();
}

const details = JSON.parse($('#details').textContent);
const form = $('#message');
const subject = $('#subject');
const statusLine = $('.submit [role=status]');
const initialMessage = statusLine?.textContent;
function resetStatus() {
  statusLine.textContent = initialMessage;
  statusLine.removeAttribute('data-passed');
  statusLine.removeAttribute('data-failed');
}
function validate(input) {
  const blank = input.type === 'checkbox' ? !input.checked : !input.value.trim();
  const error = blank && input.required ? input.dataset.empty : input.validity.typeMismatch ? input.dataset.format : '';
  input.setAttribute('aria-invalid',String(Boolean(error)));
  document.getElementById(input.id+'-error').textContent = error;
  return !error;
}

// Resolve names against our own catalogue. No typed query or product description travels in a URL.
async function describeProduct(summary, code, language) {
  if (location.protocol === 'file:') return '';
  const response = await fetch(summary.dataset.source);
  if (!response.ok) return '';
  const data = await response.json();
  const candidates = code.length===10 ? [code,code.slice(0,8)] : [code];
  for (const key of candidates) {
    for (const group of data.groups) {
      const item = group[4].find(row=>row[0]===key);
      if (!item) continue;
      const name = item[1] || group[0];
      const category = data.labels[item[4]][{en:0,ru:1}[language]];
      const prefix = key===code ? '' : `HS ${key} · `;
      return prefix+name+(category ? ` · ${summary.dataset.category} — ${category}` : '');
    }
  }
  return '';
}

if (form) {
  const submitBtn = $('button[type=submit]',form);
  const needs = $('#needs',form);
  const fields = all('[required]',form);
  const summary = $('#product-summary',form);
  const params = new URLSearchParams(location.search);
  let revision = 0;
  const lang = form.dataset.lang;
  const isContact = form.hasAttribute('data-contact-page');
  const pages = details.publicPages;
  const sourcePage = $('#source-page',form);
  const original = params.get('source');
  const requested = params.get('subject');
  const code = params.get('hs-code') || '';
  const hasTopic = id => Array.from(subject.options).some(o=>o.value===id);
  let hs = isContact && /^(?:\d{8}|\d{10,11})$/.test(code) ? code : '';
  if (hasTopic(requested)) subject.value = requested;
  else if (hs && !requested) subject.value = '5';

  // A public page identifier is enough to reconstruct the source, even after a language change.
  // A new service choice must never overwrite the source with that service's URL.
  if (Object.hasOwn(pages,original)) sourcePage.value = original;
  else if (hs) sourcePage.value = 'P35';
  const sourceLang = ['ru','en','zh'].includes(params.get('source-lang')) ? params.get('source-lang') : lang;
  const sourcePath = pages[sourcePage.value].replace(/^\/(en|zh)\//,'/');
  $('#source',form).value = (sourceLang==='ru'?'':'/'+sourceLang) + sourcePath;

  function syncRoutingParams(url) {
    url.searchParams.delete('product');
    url.searchParams.delete('local');
    if (subject.value) url.searchParams.set('subject',subject.value);
    else url.searchParams.delete('subject');
    if (hs) url.searchParams.set('hs-code',hs);
    else url.searchParams.delete('hs-code');
    if (Object.hasOwn(pages,original) || sourcePage.value==='P35') url.searchParams.set('source',sourcePage.value);
    else url.searchParams.delete('source');
    if (url.searchParams.has('source-lang')) url.searchParams.set('source-lang',sourceLang);
  }
  function refreshTopic() {
    if (!['5','6','13','23'].includes(subject.value)) hs = '';
    if (summary) {
      summary.hidden = !hs;
      $('#product-code').textContent = hs ? 'HS '+hs : '';
      if (!hs) $('#product-name').textContent = '';
      needs.required = !hs;
      $('#needs-mark').textContent = hs ? summary.dataset.optional : '*';
    }
    const option = subject.options[subject.selectedIndex] || subject.options[0];
    // Show the complete service name on narrow screens, keeping the native select for touch and keyboard.
    $('#current-topic').textContent = option.text;
    $('.selected-service',form).hidden = !subject.value;
    const hint = hs && subject.value==='5' ? summary.dataset.hint : option.dataset.hint;
    needs.placeholder = hint;
    $('#needs-hint').textContent = hint;
    for (const link of locales) {
      const url = new URL(link.href);
      url.search = '';
      syncRoutingParams(url);
      if (link.lang!==sourceLang && url.searchParams.has('source')) url.searchParams.set('source-lang',sourceLang);
      link.search = url.search;
    }
    // Remove old product bindings from this history entry as well as the language links.
    if (location.protocol!=='file:') {
      const url = new URL(location.href);
      syncRoutingParams(url);
      if (url.href!==location.href) history.replaceState(history.state,'',url.href);
    }
  }
  refreshTopic();
  if (hs) {
    const initialCode = hs;
    describeProduct(summary,initialCode,lang).then(name=>{
      if (name && hs===initialCode) $('#product-name').textContent = name;
    }).catch(()=>{}); // The code alone remains usable if the catalogue is offline.
  }
  subject.addEventListener('change',refreshTopic);
  addEventListener('pageshow',refreshTopic);
  addEventListener('hashchange',refreshTopic);
  $('#remove-product')?.addEventListener('click',()=>{
    revision++;
    hs = '';
    refreshTopic();
    resetStatus();
    needs.focus();
  });
  // Only structured routing data survives a language switch. Never persist a draft.
  function hasDraft() {
    return all('input:not([type=hidden],[name=botcheck]),textarea',form)
      .some(input=>input.type==='checkbox'||input.type==='radio' ? input.checked : Boolean(input.value.trim()));
  }
  for (const link of locales) {
    link.addEventListener('click',event=>{
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (link.lang===lang || (hasDraft() && !window.confirm(form.dataset.discard))) event.preventDefault();
    });
  }
  form.addEventListener('input',e=>{
    revision++;
    if (e.target.matches('[aria-invalid=true]')) validate(e.target);
    if (!submitBtn.disabled) resetStatus();
  });
  form.addEventListener('reset',()=>{
    hs = '';
    for (const field of fields) {
      field.removeAttribute('aria-invalid');
      document.getElementById(field.id+'-error').textContent = '';
    }
    queueMicrotask(refreshTopic);
  });
  for (const field of fields) field.addEventListener('blur',()=>validate(field));
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if (submitBtn.disabled) return;
    const missing = fields.filter(field=>!validate(field));
    resetStatus();
    if (missing.length) {
      missing[0].focus();
      return;
    }
    const selected = subject.selectedIndex>0 ? subject.options[subject.selectedIndex].text : '';
    $('#email-subject').value = `New inquiry · ${selected || 'Ardenspan'} (${lang.toUpperCase()})`;
    const formData = new FormData(form);
    if (selected) {
      formData.set('service_id',subject.value);
      formData.set('service',selected);
    }
    if (hs) {
      formData.set('hs_code',hs);
      const name = $('#product-name').textContent;
      if (name) formData.set('product',name);
      if (!needs.value.trim()) formData.set('message','HS '+hs);
    }
    const sentRevision = revision;
    submitBtn.disabled = true;
    statusLine.textContent = statusLine.dataset.sending;
    try {
      if (!formData.get('access_key')) throw new Error('Contact endpoint is not configured');
      const res = await fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body:formData});
      if (!res.ok || !(await res.json()).success) throw new Error('Delivery failed');
      if (revision===sentRevision) form.reset();
      statusLine.textContent = statusLine.dataset.ok;
      statusLine.setAttribute('data-passed','');
      try { if (typeof ym==='function') ym(115545007,'reachGoal','inquiry_submitted'); } catch {}
    } catch {
      statusLine.textContent = statusLine.dataset.error;
      statusLine.setAttribute('data-failed','');
    } finally {
      submitBtn.disabled = false;
    }
  });
}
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
      subject.value = id;
      subject.dispatchEvent(new Event('change'));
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
    const single = $('#checked-count');
    if (single) single.textContent = count;
    for (const group of all('output[data-count]',checklist)) {
      const checked = boxes.filter(box=>box.checked && box.dataset.group===group.dataset.count).length;
      const value = $('b',group);
      if (value.textContent!==String(checked)) value.textContent = checked;
    }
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
