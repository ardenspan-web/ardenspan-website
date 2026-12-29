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
      // Official Shanghai Housing Fund caps/floors round each side to whole yuan (5%: 274–3,774, 6%: 328–4,528, 7%: 384–5,282).
      const contribution = (!custom && j === 4)
        ? Math.round(bases[1] * rate / 10000) * 100
        : Math.round(bases[+(j===4)] * Math.round(rate*100) / 10000);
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
    const lowSalary = net < 0;
    result.classList.toggle('is-low-salary', lowSalary);
    for (const [key,n] of Object.entries({gross,employee,employer,total,tax,sum0:employee,sum1:employer,base0:bases[0],base1:bases[1]})) set(key,number(n));
    set('net', lowSalary
      ? t('月薪低于社保公积金的最低缴费标准，暂时算不出到手工资。请调高月薪，或联系我们按实际情况估算。','This salary is below the minimum social insurance and housing fund contribution level, so take-home pay cannot be estimated. Please enter a higher salary, or contact us for an estimate based on your actual situation.','Эта зарплата ниже минимального уровня взносов на социальное страхование и жилищный фонд, поэтому сумму на руки рассчитать нельзя. Укажите более высокую зарплату или свяжитесь с нами для расчёта по вашей ситуации.')
      : number(net));
    set('multiple', (gross && !lowSalary)
      ? (total/gross).toLocaleString(lang,{minimumFractionDigits:2,maximumFractionDigits:2})+'×'
      : '—');
    set('basis',custom ? t('自定义比例与基数 · 按输入值估算','Custom rates and contribution limits','Свои ставки и пределы базы') :
      t('上海 · 2026 年度 · 单位医保 9% 阶段性执行至 2027 年 2 月底','Shanghai · 2026 · Temporary employer medical rate of 9% through February 2027','Шанхай · 2026 · Временный медицинский взнос работодателя 9% до конца февраля 2027 г.'));
    set('tax-note', lowSalary
      ? t('当前输入的税前月薪低于法定最低社保与公积金缴费基数合计扣款，预计月均到手工资与用工倍数已隐藏；请输入实际全职月薪或在高级设置中调整基数。','The entered salary is below mandatory minimum contributions, so negative take-home pay and cost multiple are hidden. Enter a full-time monthly salary or adjust contribution bases in Advanced settings.','Введённая зарплата ниже минимальных обязательных взносов, поэтому отрицательная сумма на руки и коэффициент скрыты. Укажите реальный оклад или измените базу в настройках.')
      : t('应纳税所得额（个税按累计预扣法计税，此处为月均估算）','Taxable income (cumulative withholding applies; monthly average estimate)','Налоговая база (применяется накопительный расчёт НДФЛ; среднемесячная оценка)')+' · '+number(taxable)+' × '+pct(taxable ? rate : 0)+' − '+rateFmt.format(offset)+' = '+number(tax)+' CNY');
    result.hidden = false;
    if (focus) {
      if (typeof ym === 'function') ym(115545007, 'reachGoal', 'tool_query');
      result.focus({preventScroll:true});
      if (matchMedia('(max-width: 900px)').matches || result.getBoundingClientRect().top < 0)
        result.scrollIntoView({block:'start'});
    }
  }
  form.addEventListener('input',()=>calculate());
  form.addEventListener('submit',e=>{e.preventDefault();calculate(true);});
  const dockLink = document.querySelector('.dock a + a');
  if (dockLink) {
    const du = new URL(dockLink.href, document.baseURI);
    du.searchParams.set('subject', '7');
    du.hash = '#message';
    dockLink.href = du.href;
  }
  calculate();
})();
