(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const form = el('salary-form'), manual = el('manual'), result = el('estimate'), error = el('pay-error');
  const lang = document.querySelector('.toolkit').dataset.lang;
  const t = (zh,en,ru) => ({zh,en,ru})[lang];
  const value = id => Number(el(id).value);
  const money = new Intl.NumberFormat(lang,{minimumFractionDigits:2,maximumFractionDigits:2});
  const rateFmt = new Intl.NumberFormat(lang,{maximumFractionDigits:2});
  const number = n => money.format(n/100);
  const pct = n => rateFmt.format(n)+'%';
  const brackets = [[3000,3,0],[12000,10,210],[25000,20,1410],[35000,25,2660],[55000,30,4410],[80000,35,7160],[Infinity,45,15160]];
  const set = (id,text) => {el(id).textContent=text;};
  let customStarted = false;
  function settings() {
    const custom = manual.checked;
    el('foreign').hidden = form.elements.staff.value !== 'foreign';
    if (custom && !customStarted) {
      el('rate31').value = value('injury');
      el('rate40').value = el('rate41').value = value('housing');
      customStarted = true;
    }
    el('housing').disabled = el('injury').disabled = custom;
    el('city').hidden = el('city').disabled = !custom;
  }
  function invalid(field,msg,focus) {
    if (field.closest('#advanced')) el('advanced').open = true;
    result.hidden = true;
    error.textContent = msg;
    field.setAttribute('aria-invalid','true');
    if (focus) field.focus();
  }
  function calculate(focus = false) {
    settings();
    error.textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach(node=>node.removeAttribute('aria-invalid'));
    const bad = form.querySelector('input:invalid');
    if (bad) return invalid(bad,bad.id==='salary'
      ? t('请输入大于 0 的税前月薪，最多保留两位小数。','Enter a gross monthly salary greater than 0, with up to two decimal places.','Введите зарплату больше 0, не более двух знаков после запятой.')
      : t('请填写有效的非负金额或 0–100 之间的比例，最多保留两位小数。','Enter a non-negative amount or a rate from 0 to 100, with up to two decimal places.','Введите неотрицательную сумму или ставку от 0 до 100, не более двух знаков после запятой.'),focus);
    // All amounts are in fen. Round each contribution before totalling either side.
    const fen = id => Math.round(value(id)*100);
    const gross = fen('salary'), custom = manual.checked;
    if (gross <= 0) return invalid(el('salary'),t('请输入大于 0 的税前月薪。','Enter a gross monthly salary greater than 0.','Введите зарплату больше 0.'),focus);
    const limits = custom ? [0,1].map(j=>[fen('limit'+j+'0'),fen('limit'+j+'1')]) : [[754600,3773100],[274000,3773100]];
    const badLimit = limits.findIndex(([lo,hi])=>lo>hi);
    if (badLimit !== -1) return invalid(el('limit'+badLimit+'1'),t('基数上限应大于或等于下限。','The maximum base must be at least the minimum.','Верхний предел базы не может быть ниже минимального.'),focus);
    const bases = limits.map(([lo,hi])=>Math.min(hi,Math.max(lo,gross)));
    const rates = custom ? [0,1,2,3,4].map(j=>[value('rate'+j+'0'),value('rate'+j+'1')]) :
      [[8,16],[2,9],[0.5,0.5],[0,value('injury')],[value('housing'),value('housing')]];
    const sums = [0,0];
    rates.forEach((row,j)=>row.forEach((rate,k)=>{
      const contribution = Math.round(bases[+(j===4)]*Math.round(rate*100)/10000);
      sums[k] += contribution;
      const cell = el('part'+j+k), hint = document.createElement('small');
      cell.textContent = number(contribution);
      hint.textContent = pct(rate);
      cell.append(hint);
    }));
    const [employee,employer] = sums;
    const taxable = Math.max(0,gross-employee-500000-fen('deduction'));
    const [,rate,offset] = brackets.find(([top])=>taxable<=top*100);
    const tax = Math.max(0,Math.round(taxable*rate/100)-offset*100);
    const total = gross+employer, net = gross-employee-tax;
    for (const [key,n] of Object.entries({gross,employee,employer,total,tax,net,sum0:employee,sum1:employer,base0:bases[0],base1:bases[1]})) set(key,number(n));
    set('multiple',gross ? (total/gross).toLocaleString(lang,{minimumFractionDigits:2,maximumFractionDigits:2})+'×' : '—');
    set('basis',custom ? t('自定义比例与基数 · 按输入值估算','Custom rates and contribution limits','Свои ставки и пределы базы') :
      t('上海 · 2026 年度 · 单位医保 9% 阶段性执行至 2027 年 2 月底','Shanghai · 2026 · Temporary employer medical rate of 9% through February 2027','Шанхай · 2026 · Временный медицинский взнос работодателя 9% до конца февраля 2027 г.'));
    set('tax-note',t('应纳税所得额','Taxable income','Налоговая база')+' · '+number(taxable)+' × '+pct(taxable ? rate : 0)+' − '+rateFmt.format(offset)+' = '+number(tax)+' CNY');
    result.hidden = false;
    if (focus) {
      result.focus({preventScroll:true});
      if (matchMedia('(max-width: 900px)').matches || result.getBoundingClientRect().top < 0)
        result.scrollIntoView({block:'start'});
    }
  }
  form.addEventListener('input',()=>calculate());
  form.addEventListener('submit',e=>{e.preventDefault();calculate(true);});
  calculate();
})();
