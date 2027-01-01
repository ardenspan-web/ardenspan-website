(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const form = el('lookup'), term = el('term'), picker = el('category');
  const lang = document.querySelector('.toolkit').dataset.lang;
  const i = {zh:0,en:1,ru:2}[lang];
  const t = (zh,en,ru) => [zh,en,ru][i];
  const norm = s => s.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[\s\p{Pd},.，、/]+/gu,' ').trim();
  const status = el('match-status'), cards = el('cards'), more = el('more-matches');
  let generation = 0;
  let data, pending, found = [], shown = 0, lastCode = '';
  const dockLink = document.querySelector('.dock a + a');
  const defaultDockHref = dockLink ? dockLink.getAttribute('href') : '';
  const syncDock = (href) => {
    if (!dockLink) return;
    dockLink.setAttribute('href', href || defaultDockHref);
  };
  const ui = key => data.ui[key][i];
  const unit = id => {
    const name = data.units[id];
    if (!name || !i) return name;
    return ({
      '千克':t('','kg','кг'),'千升':t('','kL','кл'),'升':t('','L','л'),'吨':t('','t','т'),
      '千瓦时':t('','kWh','кВт·ч'),'克':t('','g','г'),'米':t('','m','м'),'平方米':t('','m²','м²'),
      '套':t('','set','компл.'),'双':t('','pair','пара'),'副':t('','pair','пара'),'克拉':t('','ct','кар.'),
      '百个':t('','100 pcs','100 шт.')
    })[name] || t('','pc','шт.');
  };
  // Only the Chinese nomenclature is definitive. Distinguish broad headings from precise names.
  const level = [t('章','Chapter','Группа'),t('品目','Heading','Товарная позиция'),t('商品','Product','Товар')];
  const dual = t('','Check technical specifications and end use. Under the 2024 Dual-Use Export Control Regulations (Order No. 792), listed items require an export licence before customs clearance.','Сверьте технические параметры и конечное использование. По правилам экспортного контроля 2024 года (постановление № 792) для позиций из контрольного списка до таможенного оформления нужна экспортная лицензия.');
  const chemicals = t('','A trading licence is required only for substances in the catalogue of hazardous chemicals.','Лицензия на торговлю нужна только для веществ из перечня опасных химикатов.');
  const devices = t('','Class I is exempt from trading formalities, class II requires filing and class III requires a medical device trading licence.','Для торговли изделиями класса I специальное оформление не требуется, для класса II нужно уведомление, для класса III — лицензия.');
  const screening = [
    ['Standard import and export registrations','Базовое оформление импорта и экспорта',
      'Check customs registration, e-port access, bank FX registration and refund filing. Customs brokerage is outside the scope of this service.',
      'Проверьте регистрацию в таможне и системе электронного порта, включение в валютный реестр банка и постановку на учёт для возврата НДС. Таможенное представительство в услугу не входит.',[3]],
    ['Food trading licence or filing','Лицензия или уведомление для торговли продуктами',
      'Selling only prepackaged food requires filing. Check the food business licence for bulk, cold-chain and health foods or catering.',
      'При продаже только фасованных продуктов достаточно уведомления. Для развесных продуктов, холодовой цепи, БАД и общепита проверьте требование о лицензии.',[2]],
    ['Dual-use export licence','Экспортная лицензия на товары двойного назначения',dual,dual,[0]],
    ['Hazardous chemicals','Опасные химикаты',chemicals,chemicals,[3]],
    ['Hazardous chemicals and dual-use controls','Опасные химикаты и двойное назначение',chemicals+' '+dual,chemicals+' '+dual,[0,3]],
    ['Pharmaceutical trading licence','Лицензия на торговлю лекарствами',
      'Check the drug regulator’s licence and the relevant import or export clearance permit.',
      'Проверьте лицензию фармацевтического регулятора и соответствующее разрешение для таможенного оформления ввоза или вывоза.',[3]],
    ['Medical dressings and pharmaceuticals','Медицинские перевязочные материалы и лекарства',
      'Check how the product is registered. Class II devices require filing, class III devices a trading licence. Medicines require a pharmaceutical trading licence.',
      'Уточните категорию при регистрации. Для торговли изделиями класса II нужно уведомление, класса III — лицензия. Для лекарств требуется фармацевтическая лицензия.',[1,3]],
    ['Medical device trading','Торговля медицинскими изделиями',devices,devices,[1]],
    ['Publications trading licence','Лицензия на торговлю изданиями',
      'Applies to wholesale or retail sales of books, periodicals and audiovisual publications. Ordinary commercial drawings, flyers and packaging are excluded.',
      'Проверьте при оптовой или розничной продаже книг, периодики и аудиовизуальных изданий. Обычные коммерческие чертежи, листовки и упаковка исключены.',[3]],
    ['Medical devices and dual-use controls','Медицинские изделия и двойное назначение',devices+' '+dual,devices+' '+dual,[0,1]]
  ];
  function result(group, item, inputCode = '', matchRank = 0) {
    const article = document.importNode(el('result').content.firstElementChild,true);
    for (const a of article.querySelectorAll('a')) {
      if (location.protocol !== 'file:') a.href = a.href.replace(/index\.html(?=[#?]|$)/,'');
    }
    const get = s => article.querySelector(s);
    const [name,,rate,,items] = group;
    const goods = get('.goods'), screen = get('.screening');
    const subject = get('.consult'), links = [...article.querySelectorAll('.destinations a')];
    const regular = rate.endsWith('%');
    const rateText = regular ? ui('r_normal').replace('{rate}',rate) : rate === 'fixed' ? ui('r_fixed') : ui('no');
    const defaultNote = regular || rate === 'fixed' ? '' : ui('r_'+rate);
    // Keep reading order: ① code & match type ② rate & effective dates ③ risk/licence alert ④ consult button
    const consultRow = subject.parentNode === goods ? subject : null;
    if (screen && consultRow) {
      goods.append(get('.hs-key'), get('h2'), get('.detail-name'), get('.refund-line'), get('.refund-note'));
      screen.after(consultRow);
    }
    function choose([code,cn,u,p,label], isInitial = false) {
      const exact = cn || name, localized = data.labels[label], units = unit(u);
      const isPrefix = isInitial && matchRank === 2 && inputCode && inputCode !== code;
      const consultCode = isPrefix ? inputCode : code;
      const matchBadge = isPrefix
        ? t(` · 已保留您输入的 ${inputCode}（按 8 位目录编码 ${code} 匹配）`,` · Keeping your input ${inputCode} (matched to 8-digit code ${code})`,` · Сохранён ваш код ${inputCode} (сопоставлено с 8-значным кодом ${code})`)
        : '';
      get('.hs-key').textContent = 'HS ' + consultCode + (units ? '  ·  '+units : '') + matchBadge;
      get('h2').textContent = i ? localized[i-1] : exact;
      get('.detail-name').textContent = [i ? level[localized[2]]+' · '+exact : '',cn ? t('商品组','Group','Группа товаров')+' · '+name : ''].filter(Boolean).join('  /  ');
      const isBattery = code.startsWith('85076000') || consultCode.startsWith('85076000');
      get('.refund-line').textContent = isBattery
        ? t('2026-04-01 至 2026-12-31 出口退税率 6%；2027-01-01 起取消出口退税','2026-04-01 to 2026-12-31: 6% export VAT refund; cancelled from 2027-01-01','С 01.04.2026 по 31.12.2026: возврат НДС 6%; с 01.01.2027 отменён')
        : rateText;
      get('.refund-note').textContent = isBattery
        ? t('依据财政部、税务总局公告 2026 年第 2 号（附件 2 第 19 项）：以出口报关单注明的出口日期为准，2026-12-31 及以前出口暂按 6% 执行，2027-01-01 起取消。','Per MOF/STA Announcement 2026 No. 2 (Annex 2, Item 19): the export date on the customs declaration governs eligibility. Exports on or before 31 Dec 2026 use 6%; refund is cancelled from 1 Jan 2027.','По уведомлению Минфина и ГНУ КНР 2026 г. № 2 (приложение 2, п. 19): дата определяется по отметке об экспорте в таможенной декларации. До 31.12.2026 действует 6%, с 01.01.2027 возврат отменяется.')
        : defaultNote;
      const [check,title,priority,note] = data.licenses[p], loc = screening[p];
      const high = priority.includes('重点');
      screen.classList.toggle('high',high);
      get('.risk').textContent = t(check+' · '+priority,
        high ? 'Priority check · High' : p ? 'Licence check · Medium' : 'Routine check · Generally no special licence',
        high ? 'Приоритетная проверка · Высокий риск' : p ? 'Проверка лицензий · Средний риск' : 'Обычная проверка · Как правило, без специальной лицензии');
      get('h3').textContent = t(title,loc[0],loc[1]);
      get('.screen-note').textContent = t(note,loc[2],loc[3]);
      links.forEach((a,k) => {a.hidden = !loc[4].includes(k);});
      const target = new URL(subject.href, document.baseURI);
      target.searchParams.set('hs-code', consultCode);
      if (!target.hash) target.hash = '#message';
      subject.href = target.href;
      if (!isInitial || found.length === 1) syncDock(target.href);
    }
    choose(item, true);
    const list = document.createElement('details');
    list.className = 'codes';
    const summary = document.createElement('summary');
    summary.textContent = t('查看精确 HS 编码明细','View individual HS codes','Коды ТН ВЭД Китая')+' · '+items.length;
    list.append(summary);
    list.addEventListener('toggle', () => {
      if (!list.open || list.childElementCount > 1) return;
      for (const row of items) {
        const button = document.createElement('button');
        button.type = 'button';
        const text = row[1] || name;
        button.textContent = row[0]+' · '+text+(unit(row[2]) ? ' / '+unit(row[2]) : '');
        button.setAttribute('aria-pressed',String(row === item));
        button.addEventListener('click', () => {
          choose(row, false);
          list.querySelector('[aria-pressed=true]').setAttribute('aria-pressed','false');
          button.setAttribute('aria-pressed','true');
          list.open = false;
          summary.focus({preventScroll:true});
          article.scrollIntoView({block:'start'});
        });
        list.append(button);
      }
    });
    subject.before(list);
    return article;
  }
  function appendPage() {
    const next = found.slice(shown,shown+6);
    const start = shown;
    for (const [group,item,rank] of next) cards.append(result(group,item,lastCode,rank));
    shown += next.length;
    more.hidden = shown >= found.length;
    if (start && next.length) {
      cards.children[start].tabIndex = -1;
      cards.children[start].focus();
    }
  }
  function matches(query, category) {
    const byCode = /^\d+( \d+)*$/.test(query);
    const code = byCode ? query.replaceAll(' ','') : '';
    const terms = query.split(' ');
    const match = str => terms.every(word=>str.includes(word));
    const prefixes = new Set();
    if (category !== '') {
      data.categories[Number(category)][6].split(',').forEach(p=>prefixes.add(p.trim()));
    } else if (!byCode) {
      for (const row of data.categories) {
        if (row.slice(0,6).flatMap(v=>v.split('|')).some(v=>norm(v)===query))
          row[6].split(',').forEach(p=>prefixes.add(p.trim()));
      }
      for (const row of [...data.headings,...data.chapters]) {
        if (match(norm(row.slice(1).join(' ')))) prefixes.add(row[0]);
      }
    }
    const labels = data.labels.map(v=>norm(v[0]+' '+v[1]));
    const subset = [...prefixes], hits = [];
    for (const group of data.groups) {
      let best, rank = 99;
      for (const item of group[4]) {
        const [hs,name,,,label] = item;
        let score = 99;
        if (byCode) {
          if (hs === code) score = 0;
          else if (hs.startsWith(code)) score = 1;
          else if (code.length === 10 && hs.length === 8 && code.startsWith(hs)) score = 2;
        } else {
          if (category === '') {
            const zh = norm(name || group[0]);
            if (zh === query || data.labels[label].slice(0,2).some(v=>norm(v)===query)) score = 0;
            else if (match(zh) || match(norm(group[0]))) score = 1;
            else if (match(labels[label])) score = 4-data.labels[label][2];
          }
          if (score === 99 && subset.some(p=>hs.startsWith(p))) score = 5;
        }
        if (score < rank) {best=item;rank=score;}
        if (rank === 0) break;
      }
      if (best) hits.push([group,best,rank]);
    }
    hits.sort((a,b)=>a[2]-b[2]);
    if (byCode && hits.some(h=>!h[2])) return hits.filter(h=>!h[2]);
    return hits;
  }
  function clearResults() {
    generation++;
    cards.replaceChildren();
    syncDock('');
    found = [];
    lastCode = '';
    shown = 0;
    more.hidden = true;
    status.textContent = '';
  }
  async function search() {
    clearResults();
    const current = generation;
    const query = norm(term.value), category = picker.value;
    if (!query && category === '') {
      status.textContent = t('请输入编码、商品名称或选择品类。','Enter an HS code or product name, or choose a category.','Введите код, название товара или выберите категорию.');
      term.focus();
      return;
    }
    status.textContent = t('正在查询…','Searching…','Идёт поиск…');
    try {
      pending ??= fetch(form.dataset.source)
        .then(r=>{if (!r.ok) throw new Error();return r.json();})
        .catch(error=>{pending=null;throw error;});
      data = await pending;
    } catch {
      if (current !== generation) return;
      status.textContent = t('数据暂时无法载入，请重试。','Could not load the data. Please try again.','Не удалось загрузить данные. Повторите попытку.');
      return;
    }
    if (current !== generation || query !== norm(term.value) || category !== picker.value) return;
    if (typeof ym === 'function') ym(115545007, 'reachGoal', 'tool_query');
    found = matches(query,category);
    if (!found.length) {
      status.textContent = t('未找到匹配商品。请核对编码或换用常见品类词。','No match. Check the code or try a broader category.','Совпадений нет. Проверьте код или выберите более широкую категорию.');
      return;
    }
    const byCode = /^\d+( \d+)*$/.test(query);
    lastCode = byCode ? query.replaceAll(' ','') : '';
    const prefix = byCode && found[0][2] !== 0;
    status.textContent = (prefix ? t('仅按前缀匹配，请核对完整编码。','Prefix matches only. Check the full code. ','Совпадение по началу кода. Проверьте полный код. ') : '')+t('商品组','Product groups','Группы товаров')+' · '+found.length;
    appendPage();
  }
  term.addEventListener('input',()=>{picker.value=''; clearResults();});
  picker.addEventListener('change',()=>{term.value='';search();});
  form.addEventListener('submit',e=>{e.preventDefault();search();});
  more.addEventListener('click',appendPage);
})();
