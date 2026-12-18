function createGame(db, saved) {
  const { rules: r, start, agencies, stages } = db;
  const sum = list => list.reduce((a,b) => a + b, 0);
  const avg = list => sum(list) / list.length;
  const clamp = n => Math.min(r.limit, Math.max(r.scoreFloor, n));
  const score = n => +clamp(n).toFixed(r.scoreDigits);
  const random = ([min,max]) => min + Math.random() * (max-min);
  const fmt = (key, vars = {}) => db.text[key].replace(/\{(\w+)\}/g, (_,k) => vars[k]);
  const state = saved || {
    name: '', cash: start.cash, day: 0, users: start.users, team: [], models: [],
    candidates: db.candidates.slice(0, r.candidateCount).map((_,i) => i), project: null,
    rivals: db.rivals.map(c => ({
      version:c.version, next:c.next, share:c.share, rating:c.history.at(-1)
    })),
    log: [], ledger: [], unread: false, investments: 0, records: [], won: false, target: false
  };
  const s = state;
  // Older saves stored two prices per model. The newest active model sets its tier's initial fee.
  if (!s.plans) {
    s.plans = db.plans.map(plan => plan.monthly);
    for (const m of s.models) {
      m.plan = m.size;
      if (!m.retired) s.plans[m.plan] = m.prices[0];
      m.api = m.prices[1];
      delete m.prices;
    }
  }
  const prices = m => [s.plans[m.plan], m.api];
  function setPlans(monthly) {
    s.plans = monthly;
    news('plansChanged');
  }
  const limitPush = (list, item) => {
    list.unshift(item);
    list.length = Math.min(list.length, r.logLimit);
  };
  function news(key, vars) {
    limitPush(s.log, {day:s.day, message:fmt(key,vars)});
    s.unread = true;
  }
  function transaction(amount, label) {
    s.cash += amount;
    limitPush(s.ledger, {day:s.day, amount, label});
  }
  function spend(amount, label) {
    if (s.cash < amount) throw Error(db.text.noCash);
    if (amount) transaction(-amount, label);
  }
  function validate(name, others) {
    if (!name.trim()) throw Error(db.text.emptyName);
    if (others.some(n => n.toLowerCase() === name.trim().toLowerCase())) throw Error(db.text.taken);
    return name.trim();
  }
  function found(name) {
    if (s.name) return;
    s.name = validate(name, db.rivals.map(c => c.name));
    s.cash = 0;
    transaction(start.cash, db.text.fund);
    news('started',{name:s.name});
  }
  const roleOf = person => db.candidates[person.id][1];
  const has = role => s.team.some(p => roleOf(p) === role);
  const staffed = () => db.roles.every((role,i) => !role.required || has(i));
  const payroll = () => sum(s.team.map(p => db.candidates[p.id][3]));
  function refill(shuffle) {
    const pool = db.candidates.map((_,i) => i).filter(i => !s.team.some(p => p.id === i) && !s.candidates.includes(i));
    if (shuffle) {
      spend(r.refresh, db.text.replace);
      pool.push(...s.candidates);
      s.candidates = [];
    }
    while (pool.length && s.candidates.length < r.candidateCount) {
      const index = Math.floor(Math.random()*pool.length);
      s.candidates.push(...pool.splice(index,1));
    }
  }
  function hire(id) {
    if (s.team.length >= r.maxTeam) throw Error(db.text.full);
    if (!s.candidates.includes(id)) return;
    const [name,,skill,salary] = db.candidates[id];
    spend(salary*r.hireMonths, fmt('buy',{name,item:db.text.fee}));
    s.team.push({id,skill});
    s.candidates.splice(s.candidates.indexOf(id),1);
    refill(false);
    news('hired',{name});
  }
  function dismiss(id) {
    if (s.project) throw Error(db.text.teamBusy);
    s.team = s.team.filter(p => p.id !== id);
    news('fired',{name:db.candidates[id][0]});
  }
  function begin(name, size, base) {
    if (!staffed() || s.project) return;
    name = validate(name,[...s.models.map(m=>m.name),...rivals().flatMap(c=>c.models.map(m=>m.name))]);
    const prior = s.models[base];
    const learning = Math.min(s.models.length * r.learning, r.learningLimit);
    const abilities = agencies.map((_,i) => startAbility(i));
    function startAbility(i) {
      const transfer = prior ? Math.min(r.reuseLimit, (prior.abilities[i]-r.initialAbility)*r.reuse) : 0;
      return r.initialAbility + learning + transfer + db.sizes[size].bonus;
    }
    s.project = {name, size, abilities, stage:0, task:null};
  }
  function option(index) {
    const p = s.project;
    const stage = stages[p.stage], size = db.sizes[p.size];
    const [name,desc,cost,days,gain] = stage.options[index];
    const skill = sum(s.team.filter(person => roleOf(person) === stage.role).map(p => p.skill)) / r.skillUnit;
    return {
      name, desc, cost: Math.round(cost*size.cost),
      duration: Math.ceil(days*size.days/(1+skill*r.speedBonus)),
      gain: gain.map(value => value ? value + Math.sqrt(skill)*r.skillBonus : 0)
    };
  }
  function complete() {
    const p = s.project;
    p.abilities = p.abilities.map((v,i) => v+p.task.gain[i]);
    news('stage',{name:stages[p.stage].name});
    p.task = null;
    p.stage++;
  }
  function choose(index) {
    const p = s.project;
    if (!p || p.task) return;
    const task = option(index);
    spend(task.cost,fmt('buy',{name:p.name,item:task.name}));
    p.task = {...task,end:s.day + task.duration};
    if (!task.duration) complete();
  }
  function cancel() {
    news('stopped',{name:s.project.name});
    s.project = null;
  }
  const estimate = p => p.abilities.map(n => score(n <= r.softCap ? n :
    r.softCap + (r.limit-r.softCap)*(1-Math.exp(-(n-r.softCap)/r.tail))));
  function launch(plan,api) {
    const p = s.project;
    if (!p || p.stage !== stages.length) return;
    s.models.push({
      name:p.name, day:s.day, size:p.size, abilities:estimate(p), reviews:agencies.map(()=>null),
      share:0, plan, api, retired:false
    });
    s.team.forEach(p => p.skill = Math.min(r.experienceCap,p.skill+r.experience));
    news('released',{name:p.name});
    s.project = null;
  }
  function review(id,i) {
    const m = s.models[id], a = agencies[i];
    if (m.retired || m.reviews[i]) return;
    spend(a.fee,fmt('buy',{name:m.name,item:a.name}));
    m.reviews[i] = {end:s.day+a.days};
    news('ordered',{model:m.name,agency:a.name});
  }
  function reprice(id,plan,api) {
    Object.assign(s.models[id],{plan,api});
    news('changed',{name:s.models[id].name});
  }
  function retire(id) {
    const m = s.models[id];
    s.rivals.forEach(c => c.share += m.share/s.rivals.length);
    m.share = 0;
    m.retired = true;
  }
  function attraction(quality,[sub,api]) {
    return Math.exp(quality*r.sensitivity)*(start.subscription/sub)**r.priceWeight*(start.api/api)**r.apiWeight;
  }
  function rivals() {
    return s.rivals.map((c,i) => {
      const info = db.rivals[i];
      const identity = {company:info.name, logo:info.logo, color:info.color};
      const models = db.npcLineup.map((spec,size)=>{
        // Smaller variants close part of the gap as the company's research improves.
        const rating = c.rating - spec.penalty*Math.min(1,(r.limit-c.rating)/r.npcGap);
        const scores = info.offsets.map(n=>score(rating+n*(r.scoreTop-rating)/r.npcGap));
        const prices = [Math.round(info.prices[0]*spec.subFactor), info.prices[1]*spec.apiFactor];
        return {...identity, size, name:info.model+' '+c.version+spec.suffix, scores, rating:score(avg(scores)), prices};
      });
      const weights = models.map(m=>attraction(m.rating,m.prices));
      const total = sum(weights);
      models.forEach((m,j)=>m.share=c.share*weights[j]/total);
      const best = models.reduce((a,b)=>a.rating>b.rating?a:b);
      return {...best, ...c, rating:best.rating, models, demand:Math.max(...weights)};
    });
  }
  const active = () => s.models.filter(m => !m.retired);
  const share = () => sum(active().map(m=>m.share));
  const reports = m => m.reviews.map(item=>item?.score);
  function leaderboard() {
    return rivals().flatMap(c=>c.models).concat(active().map(m => {
      const scores = reports(m);
      return {...m, ...db.player, company:s.name, scores, rating:scores.every(Number.isFinite) ? score(avg(scores)) : null};
    }));
  }
  function modelIncome(m) {
    const [sub,api] = prices(m);
    const users = Math.round(s.users*m.share);
    const subscribers = Math.round(users * r.paidRate * (start.subscription/sub)**r.conversion);
    const tokens = users*r.apiVolume*(start.api/api)**r.apiElasticity;
    const subIncome = subscribers * sub, apiIncome = tokens * api;
    const compute = (tokens + users*r.freeVolume + subscribers*r.paidVolume)*db.sizes[m.size].inference;
    return {users,subscribers,tokens,subIncome,apiIncome,compute};
  }
  function finances() {
    const models = active().map(modelIncome);
    const total = key => sum(models.map(m => m[key]));
    const subIncome = total('subIncome'), apiIncome = total('apiIncome'), compute = total('compute');
    const revenue = subIncome + apiIncome, shareOut = revenue*s.investments*r.loanRate;
    const infra = models.length*r.runningCost, cost = payroll()+compute+infra+shareOut;
    return {subIncome,apiIncome,revenue,compute,infra,payroll:payroll(),shareOut,cost,net:revenue-cost,
      subscribers:total('subscribers'),tokens:total('tokens'),users:total('users')};
  }
  function invest() {
    if (s.investments >= r.loans) return;
    s.investments++;
    transaction(r.loan,db.text.funding);
  }
  function compete() {
    const ours = active(), companies = rivals();
    const weights = companies.map(c=>c.demand);
    const own = ours.map(m => {
      const verified = reports(m).filter(Number.isFinite);
      const quality = verified.length ? avg(m.abilities)*r.mix+avg(verified)*(1-r.mix) : avg(m.abilities);
      return attraction(quality,prices(m))*(r.trust+verified.length*r.reviewBonus);
    });
    // Multiple releases share one brand's demand, split by each model's appeal.
    const brand = own.length ? Math.max(...own)*(r.brand+r.loyalty*share()) : 0;
    const demand = sum(weights)+brand;
    const move = (m,w) => m.share += (w/demand-m.share)*r.adoption;
    s.rivals.forEach((c,i)=>move(c,weights[i]));
    const ownSum = sum(own);
    ours.forEach((m,i)=>move(m,brand*own[i]/ownSum));
    s.users = Math.min(r.userCap, Math.round(s.users*(1+r.userGrowth)));
  }
  function tick() {
    if (!s.name || s.cash < 0) return true;
    s.day++;
    let pause = false;
    s.rivals.forEach((c,i)=>{
      if (s.day < c.next) return;
      c.version++;
      const gap = Math.max(0, ...active().map(m=>avg(m.abilities)-c.rating));
      c.rating = score(c.rating + random(r.npcGain)*(r.limit-c.rating)/r.npcGap + gap*r.npcReversion);
      c.next += Math.round(random(r.npcInterval));
      const other = rivals()[i];
      news('rivalLaunch',{company:other.company,model:other.name,score:other.rating});
    });
    s.models.forEach(m=>m.reviews.forEach((item,i)=>{
      if (item && item.end === s.day) {
        item.score = score(m.abilities[i]+random([-r.reviewNoise,r.reviewNoise]));
        news('result',{model:m.name,agency:agencies[i].name,score:item.score});
        pause = true;
      }
    }));
    if (s.project?.task?.end === s.day) {
      complete();
      pause = true;
    }
    compete();
    s.cash += finances().net/r.month;
    const best = Math.max(0,...active().map(m=>reports(m)).filter(scores=>scores.every(Number.isFinite)).map(scores=>score(avg(scores))));
    s.records.push([...s.rivals.map(c=>c.rating),best || null]);
    if (s.records.length > r.history) s.records.shift();
    if (!s.target && share()*r.percent>=r.target) {
      s.target = true;
      news('target',{n:r.target});
      pause = true;
    }
    if (!s.won && share()>Math.max(...s.rivals.map(c=>c.share))) {
      s.won = true;
      news('win');
      pause = true;
    }
    return pause || s.cash < 0;
  }
  return {s,fmt,found,hire,dismiss,refill,staffed,has,payroll,begin,choose,option,cancel,estimate,launch,review,
    setPlans,prices,reprice,retire,active,share,reports,rivals,leaderboard,modelIncome,finances,invest,tick};
}
