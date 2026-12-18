'use strict';
const db = window.GAME_DB, {text:t, rules:r, start, nav} = db;
const app = document.getElementById('app'), dialog = document.getElementById('dialog');
document.title = db.title;
let saved;
try { saved = JSON.parse(localStorage.getItem(db.saveKey)); } catch {}
let game = createGame(db,saved), s = game.s;
let fraction = 0, previousFrame = 0, resumeSpeed = 1;
let page = 'home', speed = 0, timer, toastTimer, range = r.range[0], ranking = -1;
let benchSize = game.active().at(-1)?.size ?? start.size;
let menuOpen = false, previousSpeed = 0, saveFailed = false;
const f = game.fmt;
const esc = str => String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num = n => Math.round(n).toLocaleString(db.locale);
const money = n => (n < 0 ? '−' : '') + db.currency + Math.abs(Math.round(n)).toLocaleString(db.locale);
const shortMoney = n => Math.abs(n)<r.compactAt ? money(n) :
  db.currency + (n/r.compactAt).toFixed(r.shareDigits) + r.compactUnit;
const price = n => db.currency + n.toLocaleString(db.locale);
const pct = n => (n*r.percent).toFixed(r.shareDigits)+'%';
const people = n => f('people',{n:num(n)});
const days = n => f('days',{n});
const date = day => new Date(Date.parse(start.date) + day*r.dayMs);
const dayString = day => date(day).toISOString().split('T')[0].replaceAll('-','. ');
const btn = (action,label,cls='',attrs='') => `<button type="button" data-action="${action}" class="${cls}" ${attrs}>${label}</button>`;
const tool = (action,label,symbol,cls='') => btn(action,icon(symbol),'tool '+cls,`title="${label}" aria-label="${label}"`);
const dot = color => `<i class="dot" style="--c:${color}"></i>`;
const brand = c => `<span class="brand" style="--c:${c.color}">${icon(c.logo,17)}${esc(c.company)}</span>`;
const row = (key,value,cls='') => `<div class="row ${cls}"><span>${key}</span><b>${value}</b></div>`;
const title = (heading,extra='') => `<div class="section-head"><h2>${heading}</h2>${extra}</div>`;
const field = (label,value) => `<label>${label}${value}</label>`;
const nameInput = (name,value) => `<input name="name" aria-label="${name}" maxlength="${r.maxName}" value="${esc(value)}" placeholder="${name}" required autocomplete="off">`;
const submit = label => `<button class="primary">${label}${icon('arrow',17)}</button>`;
const panel = content => `<section class="panel">${content}</section>`;
const wrap = (content,cls='') => `<div class="stack ${cls}">${content}</div>`;
const more = (dest,label=t.more) => tool('go '+dest,label,'right','plain');
const empty = (heading,action,label) => panel(`<div class="empty">${icon('box',36)}<h2>${heading}</h2>${btn(action,label,'primary')}</div>`);
function sidebar() {
  return `<aside>
    <div class="logo"><img src="mark.svg" alt="">${db.title}</div>
    <nav>${nav.map(([id,name,symbol])=>btn('go '+id,icon(symbol)+name,page===id?'selected':'')).join('')}</nav>
    <div class="side-bottom">${btn('help',icon('help')+t.help)}${btn('save',icon('save')+t.save)}${btn('settings',icon('settings')+t.settings)}</div>
  </aside>`;
}
function timeOfDay() {
  const minutes = Math.floor(fraction*r.hours*r.minutes);
  return [Math.floor(minutes/r.minutes),minutes%r.minutes]
    .map(n=>String(n).padStart(r.clockDigits,'0')).join(':');
}
function header() {
  const heading = nav.find(([id])=>id===page)[1];
  return `<header>
    ${tool('menu',t.menu,'menu','mobile')}
    <h1>${heading}</h1>
    ${s.name?`<span class="company">${icon('building',16)}${esc(s.name)}</span>`:''}
    <div class="time" title="${t.shortcut}">${icon('calendar',17)}${dayString(s.day)}
      <time id="clock-time">${timeOfDay()}</time>
      <span class="day-track"><span id="day-fill" style="transform:scaleX(${fraction})"></span></span></div>
    <div class="clock">${r.speeds.map(v=>{
      const label = !v?t.pause:v===1?t.play:f('speed',{n:v});
      return btn('speed '+v,!v?icon('pause',16):v===1?icon('play',16):v+'×',speed===v?'selected':'',`title="${label}" aria-label="${label}"`);
    }).join('')}</div>
    ${tool('log',t.notify,'bell','plain notice'+(s.unread?' unread':''))}
  </header>`;
}
function stats() {
  const fin = game.finances();
  const values = {cash:shortMoney(s.cash),profit:shortMoney(fin.net),users:people(fin.users),share:pct(game.share())};
  return `<div class="stats">${db.stats.map(([id,label,symbol,color])=>`<section style="--c:${color}">
    <div class="stat-label">${icon(symbol,19)}${label}</div><strong>${values[id]}</strong>
    <svg class="waves" viewBox="0 0 130 70" preserveAspectRatio="none" aria-hidden="true">
    ${Array.from({length:12},(_,i)=>`<path d="M0 ${68+i*2} C58 ${69-i*3} 60 ${5+i*6} 132 ${8+i*3}" />`).join('')}</svg>
  </section>`).join('')}</div>`;
}
function hero() {
  let badge = t.setup, heading = t.intro;
  let controls = `<form id="found"><div class="input-wrap">${icon('building',18)}${nameInput(t.company,start.company)}${icon('pen',16)}</div>${submit(t.found)}</form>`;
  const p = s.project;
  const cta = (action,label,hint='') => `<div class="actions">${btn(action,label+icon('arrow',17),'primary')}${hint?`<small>${hint}</small>`:''}</div>`;
  if (s.name) {
    if (!game.staffed()) {
      badge=t.hiring; heading=t.hireTitle; controls=cta('go team',t.hireGo,t.hireHint);
    } else if (p) {
      badge=p.stage===db.stages.length?t.finished:t.dev;
      heading=esc(p.name)+(db.stages[p.stage]?' · '+db.stages[p.stage].name:'');
      controls = p.task ? progress()+cta('speed '+(speed?0:1),speed?t.pause:t.advance)
        : cta('go lab',p.stage===db.stages.length?t.release:t.choice);
    } else {
      const last = game.active().at(-1);
      if (last && last.reviews.some(item=>!item)) {
        badge=t.compare; heading=t.benchmarkTitle; controls=cta('bench '+last.size,t.request,t.benchHint);
      } else {
        badge=s.won?t.leader:t.ready;
        heading=s.models.length?t.next:t.first;
        controls=cta('go lab',t.new,s.models.length?t.share+' '+pct(game.share()):'');
      }
    }
  }
  return `<section class="hero ${p?.task?'working':''}"><div class="hero-content"><span class="badge">${dot('var(--mint)')}${badge}</span><h2>${heading}</h2>${controls}</div></section>`;
}
function seriesData() {
  const series = db.rivals.slice(0,r.series).map((c,i)=>({...c,index:i}));
  if (s.records.some(row=>row.at(-1)!=null)) series.push({...db.player,index:db.rivals.length,name:s.name});
  const at = (day,c) => {
    if (day>0) return s.records.at(day-s.day-1)?.[c.index] ?? null;
    if (!c.history) return null;
    const x = (1+day/r.range[0])*(c.history.length-1);
    const low = Math.floor(x);
    return c.history[low]+(c.history[Math.ceil(x)]-c.history[low])*(x-low);
  };
  const times = Array.from({length:r.chartPoints+1},(_,i)=>s.day-range+Math.round(range*i/r.chartPoints));
  return {times, series:series.map(c=>({...c,values:times.map(day=>at(day,c))}))};
}
function performanceChart() {
  const {series,times} = seriesData();
  const values=series.flatMap(c=>c.values).filter(Number.isFinite);
  const step = Math.max(r.axisStep, Math.ceil((Math.max(...values)-Math.min(...values))/r.ticks/r.axisStep)*r.axisStep);
  const bottom = Math.max(r.scoreFloor,Math.floor(Math.min(...values)/step)*step);
  const top = Math.min(r.scoreTop,Math.max(bottom+step*r.ticks,Math.ceil(Math.max(...values)/step)*step));
  const ticks = Array.from({length:r.ticks+1},(_,i)=>i/r.ticks);
  const x = i=>600*i/r.chartPoints, y = v=>180*(top-v)/(top-bottom);
  const curves = series.map(({values,color},index)=>{
    let lines='',fills='',path='',first,last,prev;
    const finish = ()=>{
      if (path) {
        lines+=path;
        fills+=path+' L'+last+' 180 H'+first+'Z ';
        path='';
      }
    };
    const slope = i => {
      const a = values[i-1], b = values[i], c = values[i+1];
      if (a==null || c==null || (b-a)*(c-b)<=0) return 0;
      return (y(c)-y(a))/2;
    };
    values.forEach((v,i)=>{
      if (v==null) return finish();
      if (!path) {
        first=x(i);
        path='M'+first+' '+y(v);
      } else {
        const dx = (x(i)-last)/3;
        path+=' C'+(last+dx)+' '+(prev+slope(i-1)/3)+' '+(x(i)-dx)+' '+(y(v)-slope(i)/3)+' '+x(i)+' '+y(v);
      }
      last=x(i); prev=y(v);
    });
    finish();
    return `<linearGradient id="fill${index}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".19"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>
    <path fill="url(#fill${index})" d="${fills}"/><path fill="none" stroke="${color}" stroke-width="2.35" vector-effect="non-scaling-stroke" d="${lines}"/>
    ${values.at(-1)==null?'':`<circle cx="600" cy="${prev}" r="3.6" fill="${color}" stroke="#fff" stroke-width="1.5"/>`}`;
  }).join('');
  const picker = `<div class="range"><select id="range" aria-label="${t.chart}">${r.range.map(n=>`<option value="${n}" ${range===n?'selected':''}>${f('recent',{n:n/r.month})}</option>`).join('')}</select>${icon('down',13)}</div>`;
  return `<section class="panel graph">${title(t.chart,picker)}
    <div class="legend">${series.map(c=>`<span>${dot(c.color)}${esc(c.name)}</span>`).join('')}</div>
    <div class="plot">
      ${ticks.map(v=>`<div class="gridline" style="top:${v*100}%"><span>${Math.round(top-v*(top-bottom))}</span></div>`).join('')}
      <svg viewBox="0 0 600 180" preserveAspectRatio="none">${curves}</svg>
      <div class="xlabels">${Array.from({length:r.dateTicks+1},(_,i)=>{
        const v = i/r.dateTicks;
        const d = date(times[Math.round(v*r.chartPoints)]);
        return '<span>'+(range===r.range[0]?f('month',{n:d.getUTCMonth()+1}):(d.getUTCMonth()+1)+'/'+d.getUTCDate())+'</span>';
      }).join('')}</div><div class="tip"></div>
    </div>
  </section>`;
}
function companies() {
  const list = game.rivals();
  if (s.name) list.push({...db.player,company:s.name,share:game.share(),
    models:game.active().map(m=>({...m,prices:game.prices(m)}))});
  for (const c of list) c.models.sort((a,b)=>b.share-a.share);
  return list.sort((a,b)=>b.share-a.share);
}
function breakdown(index) {
  const c=companies()[index];
  const rows=c.models.map(m=>[esc(m.name),c.share?pct(m.share/c.share):'—',pct(m.share),people(m.share*s.users)]);
  openDialog(esc(c.company)+' · '+t.breakdown,rows.length ?
    table([t.model,t.within,t.market,t.users],rows) : '<p>'+t.emptyModels+'</p>');
}
function donut() {
  const list = companies();
  let offset=0;
  const arcs = list.map(c=>{
    const length=c.share*100;
    const arc = `<circle cx="60" cy="60" r="50" pathLength="100" fill="none" stroke="${c.color}" stroke-width="14" stroke-dasharray="${Math.max(0,length-.55)} 100" stroke-dashoffset="${-offset}"/>`;
    offset+=length;
    return arc;
  }).join('');
  return `<section class="panel market">${title(t.market,more('market',t.market))}
    <div class="split"><div class="donut"><svg viewBox="0 0 120 120">${arcs}</svg><div><span>${t.totalUsers}</span><strong>${f('many',{n:num(s.users/r.largeUnit)})}</strong></div></div>
    <div class="shares">${list.map((c,i)=>btn('breakdown '+i,
      '<span>'+dot(c.color)+esc(c.company)+'</span><b>'+pct(c.share)+'</b>'+icon('right',13),
      'row plain','title="'+t.breakdown+'"')).join('')}</div></div></section>`;
}
function home() {
  return wrap(stats()+hero()+`<div class="charts">${performanceChart()}${donut()}</div>`,'dashboard');
}


function team() {
  const card = (id,member) => {
    const [name,role,skill,salary] = db.candidates[id], job=db.roles[role];
    return panel(`<div class="person"><span style="--c:${job.color}">${icon(job.icon,23)}</span><div><h3>${name}</h3><small>${job.name}</small></div><b>${t.skill} ${member?.skill??skill}</b></div>
      <p>${job.focus}</p>${row(t.salary,money(salary))}
      ${member ? btn('dismiss '+id,t.dismiss,'subtle wide') : btn('hire '+id,t.hire+' · '+t.fee+' '+money(salary*r.hireMonths),'wide')}`);
  };
  return wrap(
    title(t.staff+' '+s.team.length+' / '+r.maxTeam, t.payroll+' '+money(game.payroll()))+
    `<div class="tags">${db.roles.filter(job=>job.required).map(job=>`<span class="${game.has(db.roles.indexOf(job))?'ok':''}">${icon('check',15)}${job.name} · ${t.required}</span>`).join('')}
    ${game.staffed()?btn('go lab',t.new+icon('arrow',15),'primary'):''}</div>`+
    (s.team.length?`<div class="cards">${s.team.map(p=>card(p.id,p)).join('')}</div>`:'')+
    title(t.applicants,btn('refresh',t.replace+' '+money(r.refresh),'subtle'))+
    `<div class="cards">${s.candidates.map(id=>card(id)).join('')}</div>`);
}
function progress() {
  const task=s.project.task, left=task.end-s.day;
  return `<div class="progress"><div class="row"><time id="task-time">${timeOfDay()}</time>
    <span>${f('left',{n:left})}</span></div>
    <progress id="task-progress" max="${task.duration}" value="${task.duration-left+fraction}"></progress></div>`;
}
function lab() {
  if (!game.staffed()) return empty(t.hireHint,'go team',t.hireGo);
  const p = s.project;
  if (!p) {
    const min = db.stages.reduce((a,c)=>a+Math.min(...c.options.map(o=>o[2])),0);
    return panel(title(t.design)+`<form id="design" class="stack">
      <div class="fields">${field(t.modelName,nameInput(t.modelName,start.model+' '+(s.models.length+1)))}
      ${field(t.base,`<select name="base"><option value="-1">${t.scratch}</option>${s.models.map((m,i)=>`<option value="${i}" ${i===s.models.length-1?'selected':''}>${esc(m.name)}</option>`).join('')}</select>`)}</div>
      <h3>${t.size}</h3>
      <div class="cards">${db.sizes.map((size,i)=>`<label class="size"><input type="radio" name="size" value="${i}" ${i===start.size?'checked':''}><strong>${size.name}</strong> · ${size.hint}
        ${row(t.minCost,money(min*size.cost))}${row(t.infer,price(size.inference))}<small>${t.unit} · ${t.minNote}</small></label>`).join('')}</div>
      <div class="actions">${submit(t.begin)}</div></form>`);
  }
  const ready = p.stage===db.stages.length;
  const curr = db.stages[p.stage];
  const timeline = `<div class="steps">${db.stages.map((stage,i)=>`<span class="${i<p.stage?'ok':i===p.stage?'current':''}">${i<p.stage?icon('check',16):i+1} ${stage.name}</span>`).join('')}</div>`;
  let body;
  if (ready) body = panel(title(t.finished)+row(t.estimate,game.estimate(p).map((n,i)=>db.agencies[i].field+' '+n).join(' · '))+priceForm());
  else if (p.task) body = panel(title(f('inProgress',{name:p.task.name}))+progress()+`<div class="actions">
    ${btn('speed '+(speed?0:1),speed?t.pause:t.advance,'primary')}${btn('step',f('step',{n:r.step}))}</div>`);
  else body = title(curr.name,db.roles[curr.role].name)+`<div class="cards">${curr.options.map((_,i)=>{
    const o = game.option(i);
    return panel(`<h3>${o.name}</h3><p>${o.desc}</p>${row(t.development,money(o.cost))}${row(t.duration,days(o.duration))}${btn('choose '+i,t.choose,'wide primary')}`);
  }).join('')}</div>`;
  return wrap(title(esc(p.name)+' · '+db.sizes[p.size].name,btn('stop',t.stop,'subtle'))+timeline+body);
}
const priceInput = (name,value,[min,max,step]) =>
  `<input type="number" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}" required>`;
function planForm() {
  return `<form id="plans"><p>${t.plansHint}</p>
    ${db.plans.map((plan,i)=>field(plan.name+' · '+t.subscription+' ('+db.currency+')',priceInput('plan'+i,s.plans[i],r.subscriptionRange))).join('')}
    ${submit(t.change)}</form>`;
}
function priceForm(id) {
  const m = s.models[id], plan=m?.plan??s.project.size;
  const select = '<select name="plan">'+db.plans.map((tier,i)=>
    `<option value="${i}" ${i===plan?'selected':''}>${tier.name} · ${price(s.plans[i])}</option>`).join('')+'</select>';
  return `<form id="pricing" data-id="${id??''}"><div class="fields">
    ${field(t.plan,select)}
    ${field(t.api+' ('+db.currency+' / '+t.unit+')',priceInput('api',m?.api??start.api,r.apiRange))}</div>
    <p>${t.priceHint}</p>${submit(m?t.change:t.release)}</form>`;
}
function models() {
  const plans=panel(title(t.plans,btn('plans',t.subscription+' '+t.change,'subtle'))+
    '<div class="tiers">'+db.plans.map((plan,i)=>row(plan.name,price(s.plans[i]))).join('')+'</div>');
  if (!s.models.length) return wrap(plans+empty(t.emptyModels,'go lab',t.new));
  return wrap(plans+title(t.myModels,btn('go lab',t.new,'primary'))+s.models.map((m,id)=>{
    const income=game.modelIncome(m);
    return panel(title(esc(m.name)+' · '+db.sizes[m.size].name, m.retired?t.retired:t.active)+`
      <small>${t.releaseDate} ${dayString(m.day)} · ${t.market} ${pct(m.share)}</small>
      <div class="summary">${row(t.users,people(income.users))}${row(t.revenue,money(income.apiIncome+income.subIncome))}${row(db.plans[m.plan].name,price(s.plans[m.plan]))}${row(t.api,price(m.api))}</div>
      ${m.retired?'':`<div class="actions">${btn('price '+id,t.price)}${btn('bench '+m.size,t.compare)}${btn('retire '+id,t.retire,'subtle')}</div>`}`);
  }).reverse().join(''));
}
function table(heads,rows) {
  return `<div class="table-wrap"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
}
function bench() {
  const tabs = '<div class="tags">'+db.sizes.map((size,i)=>
    btn('bench '+i,size.hint+' · '+size.name,i===benchSize?'selected':'subtle',`aria-pressed="${i===benchSize}"`)).join('')+'</div>';
  const value = m => ranking<0?m.rating:m.scores[ranking];
  const board = game.leaderboard().filter(m=>m.size===benchSize && value(m)!=null).sort((a,b)=>value(b)-value(a));
  const filters = `<div class="tags">${[t.overall,...db.agencies.map(a=>a.field)].map((label,i)=>btn('rank '+(i-1),label,ranking===i-1?'selected':'subtle')).join('')}</div>`;
  const requests = s.models.map((m,id)=>m.retired||m.size!==benchSize?'':panel(title(esc(m.name),t.compare)+`<div class="cards">${db.agencies.map((a,i)=>{
    const item = m.reviews[i];
    return `<div class="agency"><h3>${icon(a.icon)} ${a.name}</h3><p>${a.field} · ${money(a.fee)} · ${days(a.days)}</p>
      ${!item ? btn('review '+id+' '+i,t.request,'wide') : item.score==null? f('left',{n:item.end-s.day}):`<strong>${f('points',{n:item.score})}</strong>`}</div>`;
  }).join('')}</div>`)).reverse().join('');
  const reviews = requests ? '<div class="stack scroll reviews">'+requests+'</div>' :
    s.name ? panel(title(t.sizeEmpty,btn('go lab',t.new,'subtle'))) : '';
  return wrap(tabs+reviews+panel(title(t.rankings,filters)+'<div class="rank-list">'+table([t.rank,t.business,t.model,...db.agencies.map(a=>a.field),t.overall],
    board.map((m,i)=>[i+1,brand(m),esc(m.name),...m.scores.map(n=>n??'—'),`<b>${m.rating??'—'}</b>`]))+`</div><small>${t.scoreInfo}</small>`));
}
function messages(items) {
  return items.length ? items.map(item=>row(dayString(item.day),esc(item.message))).join(''):`<p>${t.noNews}</p>`;
}
function market() {
  return wrap(`<div class="charts">${performanceChart()}${donut()}</div>`+panel(title(t.race)+
    table([t.business,t.users,t.share,t.bestModel,t.within,t.subscription,t.api],companies().map((c,i)=>{
      const model = c.share ? c.models[0] : null;
      return [btn('breakdown '+i,brand(c)+icon('right',14),'plain company-link'),people(c.share*s.users),pct(c.share),
        esc(model?.name??'—'),model?pct(model.share/c.share):'—',...(model?model.prices.map(price):['—','—'])];
    })))+(s.log.length?panel(title(t.news)+'<div class="scroll news">'+messages(s.log)+'</div>'):''));
}
function funding() {
  return s.investments<r.loans ? `<div class="actions">${btn('invest',t.invest)}<small>${f('offer',{cash:money(r.loan),rate:pct(r.loanRate)})}</small></div>`:'';
}
function moneyPage() {
  const fin=game.finances();
  return wrap(stats()+panel(title(t.finance,t.monthly)+`<div class="fields"><div>
    ${row(t.subscribers,people(fin.subscribers))}${row(t.tokens,f('million',{n:num(fin.tokens)}))}
    ${row(t.subIncome,money(fin.subIncome))}${row(t.apiIncome,money(fin.apiIncome))}${row(t.revenue,money(fin.revenue),'ok')}</div><div>
    ${['payroll','compute','infra','shareOut','cost'].map(key=>row(t[key],money(fin[key]))).join('')}</div></div>
    ${row(t.net,money(fin.net),'total')}${funding()}`)+
    panel(title(t.history)+s.ledger.map(item=>row(dayString(item.day)+' · '+esc(item.label),money(item.amount),item.amount>0?'ok':'')).join('')));
}


const screens = {home,team,lab,models,bench,market,money:moneyPage};
function display() {
  const offsets = new Map([...app.querySelectorAll('.scroll,.table-wrap')].map(el=>
    [el.className,[el.scrollTop,el.scrollLeft]]));
  const draft = app.querySelector('form');
  app.innerHTML = `<div class="shell ${menuOpen?'open':''}">${sidebar()}<main>${header()}
    ${page!=='home' && s.name ? `<div class="strip"><span>${f('day',{n:s.day})}</span><span>${t.cash} <b>${money(s.cash)}</b></span>${btn('step',f('step',{n:r.step}),'subtle')}</div>`:''}
    ${screens[page]()}</main></div>`;
  if (app.dataset.screen===page && app.dataset.size===String(benchSize)) {
    app.querySelectorAll('.scroll,.table-wrap').forEach(el=>{
      const offset=offsets.get(el.className);
      if (offset) [el.scrollTop,el.scrollLeft]=offset;
    });
  }
  app.dataset.screen=page;
  app.dataset.size=benchSize;
  if (draft && !draft.dataset.submitted) app.querySelector('#'+draft.id)?.replaceWith(draft);
}
function toast(message) {
  const el=document.getElementById('toast');
  el.textContent=message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
}
function save(manual=false) {
  try {
    localStorage.setItem(db.saveKey,JSON.stringify(s));
    if (manual) toast(t.saved);
  } catch {
    if (!saveFailed || manual) toast(t.saveFail);
    saveFailed=true;
  }
}
function animateClock(now) {
  fraction+=Math.max(0,now-previousFrame)*speed/r.tickMs;
  previousFrame=now;
  if (fraction>=1) {
    const elapsed=Math.floor(fraction);
    fraction-=elapsed;
    advance(elapsed);
  }
  const clock=timeOfDay();
  document.getElementById('clock-time').textContent=clock;
  document.getElementById('day-fill').style.transform='scaleX('+fraction+')';
  const gauge=document.getElementById('task-progress');
  if (gauge && s.project?.task) {
    const task=s.project.task;
    document.getElementById('task-time').textContent=clock;
    gauge.value=task.duration-task.end+s.day+fraction;
  }
  if (speed) timer=requestAnimationFrame(animateClock);
}
function setSpeed(n) {
  cancelAnimationFrame(timer);
  speed=n;
  if (speed) {
    resumeSpeed=n;
    previousFrame=performance.now();
    timer=requestAnimationFrame(animateClock);
  }
}
function openDialog(heading,body,locked=false) {
  if (!dialog.open) {
    previousSpeed=speed;
    setSpeed(0);
  }
  dialog.dataset.locked=locked?'yes':'';
  dialog.innerHTML=title(heading,locked?'':tool('close',t.close,'close','plain'))+body;
  if (!dialog.open) dialog.showModal();
}
function closeDialog() {
  dialog.close();
  setSpeed(previousSpeed);
}
function ask(heading,question,action,locked=false) {
  openDialog(heading,`<p>${question}</p><div class="actions">${btn(action,t.confirm,'primary')}${locked?'':btn('close',t.cancel)}</div>`,locked);
}
function checkFunds() {
  if (s.cash>=0) return;
  setSpeed(0);
  const over=s.investments>=r.loans;
  openDialog(over?t.bankrupt:t.loss,`<p>${over?t.ended:t.lossHint}</p>${funding()}${btn('reset',t.reset,'wide')}`,true);
}
function advance(n) {
  let stop=false;
  for (let i=0;i<n && !stop;i++) stop=game.tick();
  if (stop) {
    fraction=0;
    setSpeed(0);
    if (s.log[0]?.day===s.day) toast(s.log[0].message);
  }
  save();
  // Keep form input and focus intact as the simulation clock runs.
  if (app.querySelector('#design, #pricing') || page==='team' || (menuOpen && !stop)) {
    app.querySelector('header').outerHTML=header();
    if (app.querySelector('.strip')) {
      app.querySelector('.strip span').textContent=f('day',{n:s.day});
      app.querySelector('.strip b').textContent=money(s.cash);
    }
  } else display();
  checkFunds();
}
function go(dest) {
  if (!s.name && !['home','market','bench'].includes(dest)) {
    page='home';
    toast(t.beforeHint);
  } else page=dest;
  menuOpen=false;
  window.scrollTo(0,0);
}
function act(action,a,b) {
  if (!s.name && ['speed','step'].includes(action)) return toast(t.clockHint);
  switch(action) {
    case 'menu': menuOpen=!menuOpen; break;
    case 'go': go(a); break;
    case 'speed': setSpeed(+a); display();
      return;
    case 'step': fraction=0; setSpeed(0); return advance(r.step);
    case 'save': menuOpen=false; save(true); break;
    case 'log': s.unread=false; openDialog(t.notify,messages(s.log)); break;
    case 'help': openDialog(t.help,'<ol>'+t.guide.map(line=>'<li>'+line+'</li>').join('')+'</ol>'); return;
    case 'settings': openDialog(t.settings,`${row(t.auto,icon('check'))}${btn('saveClose',t.save,'wide')}${btn('reset',t.reset,'wide subtle')}`); return;
    case 'saveClose': closeDialog(); save(true); break;
    case 'close': closeDialog(); break;
    case 'reset': return ask(t.reset,t.resetAsk,'restart',s.cash<0);
    case 'restart': fraction=0; resumeSpeed=1; previousSpeed=0; closeDialog(); game=createGame(db); s=game.s; ranking=-1; benchSize=start.size; range=r.range[0]; go('home'); break;
    case 'hire': game.hire(+a); toast(s.log[0].message); break;
    case 'dismiss':
      if (s.project) return toast(t.teamBusy);
      return ask(t.dismiss,f('fireAsk',{name:db.candidates[a][0]}),'fire '+a);
    case 'fire': game.dismiss(+a); closeDialog(); break;
    case 'refresh': game.refill(true); break;
    case 'choose': game.choose(+a); if (s.project.task && !speed) setSpeed(1); break;
    case 'stop': return ask(t.stop,t.stopAsk,'cancel');
    case 'cancel': game.cancel(); previousSpeed=0; closeDialog(); break;
    case 'breakdown': return breakdown(+a);
    case 'plans': return openDialog(t.plans,planForm());
    case 'bench': benchSize=+a; go('bench'); break;
    case 'price': return openDialog(esc(s.models[a].name)+' · '+t.price,priceForm(+a));
    case 'retire': return ask(t.retire,f('retireAsk',{name:esc(s.models[a].name)}),'remove '+a);
    case 'remove': game.retire(+a); closeDialog(); break;
    case 'rank': ranking=+a; break;
    case 'review': game.review(+a,+b); if (!speed) setSpeed(1); break;
    case 'invest': game.invest(); if (dialog.open) closeDialog(); break;
    default: return;
  }
  save();
  display();
  checkFunds();
}
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if (menuOpen && !event.target.closest('aside') && el?.dataset.action!=='menu' && !dialog.open) {
    menuOpen=false;
    display();
    return;
  }
  if (!el) return;
  try { act(...el.dataset.action.split(' ')); } catch(error) { toast(error.message); }
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target, data=new FormData(form), name=data.get('name');
  try {
    if (form.id==='found') {
      game.found(name);
      toast(s.log[0].message);
    } else if (form.id==='design') {
      game.begin(name,+data.get('size'),+data.get('base'));
      setSpeed(0);
    } else if (form.id==='plans') {
      game.setPlans(db.plans.map((_,i)=>+data.get('plan'+i)));
      closeDialog();
      toast(t.plansChanged);
    } else if (form.id==='pricing') {
      const plan=+data.get('plan'), api=+data.get('api');
      if (form.dataset.id==='') {
        benchSize=s.project.size;
        game.launch(plan,api);
        setSpeed(0);
        go('bench');
      } else {
        game.reprice(+form.dataset.id,plan,api);
        closeDialog();
      }
      toast(s.log[0].message);
    }
    form.dataset.submitted='yes';
    save();
    display();
  } catch(error) { toast(error.message); }
});
dialog.addEventListener('cancel',e=>{
  e.preventDefault();
  if (!dialog.dataset.locked) act('close');
});
app.addEventListener('change',e=>{
  if (e.target.id==='range') {
    range=+e.target.value;
    display();
  }
});
app.addEventListener('pointermove',e=>{
  const plot=e.target.closest('.plot');
  if (!plot) return;
  const {times,series}=seriesData();
  const box=plot.getBoundingClientRect();
  const i=Math.max(0,Math.min(r.chartPoints,Math.round((e.clientX-box.left)/box.width*r.chartPoints)));
  const tip=plot.querySelector('.tip');
  tip.style.left=Math.max(0,Math.min(box.width-tip.offsetWidth,e.clientX-box.left))+'px';
  tip.innerHTML=dayString(times[i])+series.map(c=>row(dot(c.color)+esc(c.name),c.values[i]?.toFixed(r.scoreDigits)??'—')).join('');
});
document.addEventListener('keydown',event=>{
  if (event.code!=='Space' || !s.name || dialog.open || event.altKey || event.ctrlKey || event.metaKey ||
      event.isComposing || event.target.isContentEditable || event.target.closest('input,textarea,select')) return;
  event.preventDefault();
  if (!event.repeat) act('speed',speed?0:resumeSpeed);
});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && speed) {
    setSpeed(0);
    app.querySelector('header').outerHTML=header();
    if (s.project?.task) display();
  }
});
display();
checkFunds();
