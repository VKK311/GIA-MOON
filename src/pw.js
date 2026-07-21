<!-- ============================================================
     ЛУННА КОТВА — логика на премиум модула
     ============================================================ -->
<script>
(function(){
"use strict";

/* ---------------- ENTITLEMENT (ДЕМО — локално, без сървър) ---------------- */
var LSKEY_UNLOCK="lunara_premium_unlocked", LSKEY_PLAN="lunara_premium_plan";
function isUnlocked(){ try{ return localStorage.getItem(LSKEY_UNLOCK)==="1"; }catch(e){ return false; } }
function setUnlocked(plan){ try{ localStorage.setItem(LSKEY_UNLOCK,"1"); localStorage.setItem(LSKEY_PLAN,plan||"monthly"); }catch(e){} }

/* ---------------- ЛОГ ЗА ПРОЗРЕНИЯ (симптоми + употреба на ритуала) ---------------- */
var LSKEY_SYMPTOM_LOG="lunara_symptom_log", LSKEY_RITUAL_LOG="lunara_ritual_log";
function pwToday(){ var d=new Date(); function p(n){ return n<10?"0"+n:""+n; } return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()); }
function pwSafeGet(k){ try{ return JSON.parse(localStorage.getItem(k)||"[]"); }catch(e){ return []; } }
function pwSafeSet(k,arr){ try{ localStorage.setItem(k, JSON.stringify(arr)); }catch(e){} }
function pwLogSymptom(label){
  var d=pwToday(); var log=pwSafeGet(LSKEY_SYMPTOM_LOG);
  var already=false; for(var i=0;i<log.length;i++){ if(log[i].date===d && log[i].symptom===label){ already=true; break; } }
  if(!already){ log.push({date:d, symptom:label}); pwSafeSet(LSKEY_SYMPTOM_LOG, log); }
}
function pwLogRitual(){
  var d=pwToday(); var log=pwSafeGet(LSKEY_RITUAL_LOG);
  var already=false; for(var i=0;i<log.length;i++){ if(log[i].date===d){ already=true; break; } }
  if(!already){ log.push({date:d}); pwSafeSet(LSKEY_RITUAL_LOG, log); }
}

/* ---------------- МОДАЛ ---------------- */
function pwOpen(){
  var m=document.getElementById('pwModal'); if(!m) return;
  m.classList.add('open');
  refreshPwState();
}
function pwClose(){
  var m=document.getElementById('pwModal'); if(m) m.classList.remove('open');
}
function refreshPwState(){
  var locked=document.getElementById('pwLocked');
  var processing=document.getElementById('pwProcessing');
  var success=document.getElementById('pwSuccess');
  var unlockedView=document.getElementById('pwUnlocked');
  var cardLock=document.getElementById('pwCardLock');
  var cardBtn=document.getElementById('pwCardBtn');
  if(isUnlocked()){
    locked.style.display='none'; processing.style.display='none'; success.style.display='none';
    unlockedView.style.display='block';
    if(cardLock) cardLock.textContent='✓';
    if(cardBtn) cardBtn.textContent='Отвори →';
    initRitual(); initCycle();
  } else {
    locked.style.display='block'; processing.style.display='none'; success.style.display='none';
    unlockedView.style.display='none';
    if(cardLock) cardLock.textContent='🔒';
    if(cardBtn) cardBtn.textContent='Разгледай →';
  }
}

/* ---------------- ИЗБОР НА ПЛАН ---------------- */
var selectedPlan="monthly";
var PLAN_LABEL={ monthly:"9.90 лв/мес", yearly:"79 лв/год" };
function selectPlan(p){
  selectedPlan=p;
  var mb=document.getElementById('pwPlanMonthly'), yb=document.getElementById('pwPlanYearly');
  mb.setAttribute('aria-pressed', p==="monthly"); yb.setAttribute('aria-pressed', p==="yearly");
  document.getElementById('pwBuyPrice').textContent=PLAN_LABEL[p];
}

/* ---------------- ФАЛШИВ CHECKOUT (демо) ---------------- */
function startCheckout(){
  document.getElementById('pwLocked').style.display='none';
  document.getElementById('pwProcessing').style.display='block';
  setTimeout(function(){
    setUnlocked(selectedPlan);
    document.getElementById('pwProcessing').style.display='none';
    document.getElementById('pwSuccess').style.display='block';
  }, 1400);
}
function enterModule(){
  document.getElementById('pwSuccess').style.display='none';
  refreshPwState();
}

/* ---------------- ТАБОВЕ ---------------- */
function switchTab(tab){
  document.getElementById('pwTabRitual').setAttribute('aria-pressed', tab==='ritual');
  document.getElementById('pwTabCycle').setAttribute('aria-pressed', tab==='cycle');
  document.getElementById('pwTabInsights').setAttribute('aria-pressed', tab==='insights');
  document.getElementById('pwPaneRitual').style.display = tab==='ritual' ? 'block':'none';
  document.getElementById('pwPaneCycle').style.display = tab==='cycle' ? 'block':'none';
  document.getElementById('pwPaneInsights').style.display = tab==='insights' ? 'block':'none';
  if(tab==='insights') renderInsights();
}

/* ---------------- СВЪРЗВАНЕ НА СТАТИЧНИТЕ БУТОНИ ---------------- */
function wire(id,evt,fn){ var el=document.getElementById(id); if(el) el.addEventListener(evt,fn); }
wire('pwCardBtn','click',pwOpen);
wire('pwModalClose','click',pwClose);
(function(){ var o=document.getElementById('pwModal'); if(o) o.addEventListener('click', function(e){ if(e.target===o) pwClose(); }); })();
wire('pwPlanMonthly','click', function(){ selectPlan('monthly'); });
wire('pwPlanYearly','click', function(){ selectPlan('yearly'); });
wire('pwBuyBtn','click',startCheckout);
wire('pwEnterBtn','click',enterModule);
wire('pwTabRitual','click', function(){ switchTab('ritual'); });
wire('pwTabCycle','click', function(){ switchTab('cycle'); });
wire('pwTabInsights','click', function(){ switchTab('insights'); });
refreshPwState();

/* ================================================================
   РИТУАЛ — дневна котва (реален Web Audio, бинаурален/изохронен)
   ================================================================ */
/* ================================================================
   ДВИГАТЕЛ ЗА ПЕРСОНАЛИЗАЦИЯ — реална фаза (ако има данни) → лунна котва (ако няма),
   пренастроен по логнати симптоми от последните дни. Прозрачен, не скрит.
   ================================================================ */
var RITUAL_LIBRARY = {
  rest:  [ {name:"Йога Нидра за сън", desc:"Тих NSDR ритуал за дълбока почивка на нервната система.", carrier:174, beat:4},
           {name:"Соматично отпускане", desc:"Бавно сканиране на тялото, дъх по дъх, за да пуснеш напрежението.", carrier:136, beat:5} ],
  build: [ {name:"Дишане за яснота", desc:"Стимулира блуждаещия нерв и събужда фокуса за деня.", carrier:210, beat:10},
           {name:"Кутийно дишане", desc:"Равномерен ритъм 4-4-4-4 за лек тласък напред.", carrier:220, beat:11} ],
  peak:  [ {name:"Активна осъзнатост", desc:"Кратка практика за връзка с тялото в пика на енергията.", carrier:256, beat:13},
           {name:"Заземяващ дъх", desc:"5 минути, за да останеш центрирана, докато енергията е висока.", carrier:200, beat:10} ],
  ground:[ {name:"Тета за спокойствие", desc:"По-дълга практика срещу тревожност преди спада на енергията.", carrier:174, beat:6},
           {name:"Вечерно издишване", desc:"Бавно, удължено издишване за спад на кортизола.", carrier:160, beat:5} ]
};
var FOOD_LIBRARY = {
  rest:  ["топла чорба с леща и спанак", "печени тиквени семки", "какао с канела"],
  build: ["ленено семе в овесена каша", "тиквени семки с авокадо", "спанак и нахут"],
  peak:  ["пресни зеленчуци с тахан", "цитруси и орехи", "леща или риба, богата на омега-3"],
  ground:["сусамов тахан", "слънчогледови семки", "тъмен шоколад с високо съдържание на какао"]
};
var PURPOSE_LABEL = { rest:"Почивка", build:"Изграждане", peak:"Пик", ground:"Заземяване" };

function pwPickByDate(list, salt){
  var d=new Date(); var n=d.getFullYear()*400 + d.getMonth()*31 + d.getDate() + (salt||0);
  return list[Math.abs(n) % list.length];
}

function pwGetActivePhase(){
  var pc=pwPeriodStarts(), starts=pc.starts, tdy=pwToday();
  if(starts.length>=2){
    var cLens=[];
    for(var i=1;i<starts.length;i++) cLens.push(pc.diffDays(starts[i-1],starts[i]));
    var avgC=Math.round(cLens.reduce(function(a,b){return a+b;},0)/cLens.length);
    var range=Math.max.apply(null,cLens)-Math.min.apply(null,cLens);
    if(range<=9){
      var lastStart=starts[starts.length-1];
      var dayIn=pc.diffDays(lastStart,tdy)+1;
      if(dayIn>=1 && dayIn<=avgC+10){
        var pLen=1, cur=lastStart;
        while(pc.periods[pc.addDays(cur,pLen)]!==undefined) pLen++;
        if(dayIn<=pLen) return {source:"cycle", label:"Менструална фаза · ден "+dayIn, purpose:"rest"};
        if(dayIn<=Math.round(avgC*0.45)) return {source:"cycle", label:"Фоликуларна фаза · ден "+dayIn, purpose:"build"};
        if(dayIn<=Math.round(avgC*0.55)) return {source:"cycle", label:"Овулаторна фаза · ден "+dayIn, purpose:"peak"};
        return {source:"cycle", label:"Лутеална фаза · ден "+dayIn, purpose:"ground"};
      }
    }
  }
  var dayInfo=(window.LUNAR && window.LUNAR.days && window.LUNAR.days[tdy]) ? window.LUNAR.days[tdy] : null;
  var illum=dayInfo?dayInfo.illum:0.5, waxing=dayInfo?!!dayInfo.waxing:true;
  if(illum<0.15) return {source:"moon", label:"Новолуние", purpose:"rest"};
  if(illum>0.85) return {source:"moon", label:"Пълнолуние", purpose:"peak"};
  return waxing ? {source:"moon", label:"Растяща луна", purpose:"build"} : {source:"moon", label:"Намаляваща луна", purpose:"ground"};
}

function pwGetRecentBias(){
  var log=pwSafeGet(LSKEY_SYMPTOM_LOG);
  function daysAgo(n){ var dt=new Date(); dt.setDate(dt.getDate()-n); function p(x){return x<10?"0"+x:""+x;} return dt.getFullYear()+"-"+p(dt.getMonth()+1)+"-"+p(dt.getDate()); }
  var recent={};
  for(var i=0;i<3;i++){
    var day=daysAgo(i);
    log.forEach(function(e){ if(e.date===day){ recent[e.symptom]=(recent[e.symptom]||0)+1; } });
  }
  var top=null, topCount=0;
  Object.keys(recent).forEach(function(s){ if(recent[s]>topCount){ topCount=recent[s]; top=s; } });
  if(topCount>=2 && (top==="Тревожност"||top==="Крампи"||top==="Умора")) return top;
  return null;
}

var ritualInited=false;
function initRitual(){
  if(ritualInited) return; ritualInited=true;

  var tk=pwToday();
  var dayInfo=(window.LUNAR && window.LUNAR.days && window.LUNAR.days[tk]) ? window.LUNAR.days[tk] : null;
  var illum = dayInfo ? dayInfo.illum : 0.5;

  var phase=pwGetActivePhase();
  var bias=pwGetRecentBias();
  var purpose=phase.purpose;
  var whyNote=document.getElementById('pwWhyNote');
  if(bias){
    purpose="ground";
    if(whyNote){ whyNote.textContent="Забелязахме, че напоследък отбелязваш повече „"+bias.toLowerCase()+"“ — затова днес предлагаме по-успокояваща практика вместо стандартната за фазата."; whyNote.classList.add('show'); }
  } else if(whyNote){
    whyNote.textContent = phase.source==="cycle"
      ? "Базирано на реалния ти цикъл, изчислен от логнатите дати."
      : "Нямаме достатъчно данни за цикъла ти още, затова следваме лунната фаза като котва.";
    whyNote.classList.add('show');
  }

  var ritual=pwPickByDate(RITUAL_LIBRARY[purpose], 0);
  var food=pwPickByDate(FOOD_LIBRARY[purpose], 7);

  var pn=document.getElementById('pwPhaseName'); if(pn) pn.textContent=phase.label+" · "+PURPOSE_LABEL[purpose];
  var ad=document.getElementById('pwAnchorDay');
  if(ad) ad.textContent = dayInfo ? ("Лунен ден "+dayInfo.lunar_day+" · "+Math.round(illum*100)+"% осветена") : "—";
  var rn=document.getElementById('pwRitualName'); if(rn) rn.textContent=ritual.name;
  var rd=document.getElementById('pwRitualDesc'); if(rd) rd.textContent=ritual.desc;
  var ft=document.getElementById('pwFoodText'); if(ft) ft.textContent="Добави, не ограничавай — днес например "+food+", ако ти се яде. Без правила, без числа, без вина.";
  var lt=document.getElementById('pwLightText');
  if(lt) lt.textContent = (illum<0.15||illum>0.85)
    ? "Тази вечер: пълна тъмнина. Без екрани час преди сън — така мелатонинът се вдига най-силно."
    : "Дръж вечерите тъмни и хладни. Синята светлина късно вечер обърква вътрешния часовник.";

  /* --- Web Audio двигател: истински бинаурален (слушалки) / изохронен (колонка) --- */
  var ctx=null, nodes=null, playing=false, mode="binaural";
  var CARRIER=ritual.carrier, BEAT=ritual.beat;
  function startAudio(){
    if(!ctx){ var AC=window.AudioContext||window.webkitAudioContext; ctx=new AC(); }
    if(ctx.state==="suspended") ctx.resume();
    var master=ctx.createGain(); master.gain.value=0; master.connect(ctx.destination);
    if(mode==="binaural"){
      var oL=ctx.createOscillator(), oR=ctx.createOscillator();
      var pL=ctx.createStereoPanner(), pR=ctx.createStereoPanner();
      pL.pan.value=-1; pR.pan.value=1; oL.type=oR.type="sine";
      oL.frequency.value=CARRIER; oR.frequency.value=CARRIER+BEAT;
      oL.connect(pL).connect(master); oR.connect(pR).connect(master);
      oL.start(); oR.start(); nodes={osc:[oL,oR],master:master};
    } else {
      var o=ctx.createOscillator(); o.type="sine"; o.frequency.value=CARRIER;
      var gate=ctx.createGain(); gate.gain.value=0.5;
      var lfo=ctx.createOscillator(); lfo.type="square"; lfo.frequency.value=BEAT;
      var lg=ctx.createGain(); lg.gain.value=0.5;
      lfo.connect(lg).connect(gate.gain); o.connect(gate).connect(master);
      o.start(); lfo.start(); nodes={osc:[o,lfo],master:master};
    }
    master.gain.linearRampToValueAtTime(0.055, ctx.currentTime+1.2);
  }
  function stopAudio(){
    if(!nodes) return; var n=nodes; nodes=null;
    try{ n.master.gain.linearRampToValueAtTime(0, ctx.currentTime+0.6); }catch(e){}
    setTimeout(function(){ n.osc.forEach(function(o){ try{ o.stop(); }catch(e){} }); },700);
  }
  var modeBin=document.getElementById('pwModeBin'), modeIso=document.getElementById('pwModeIso'), modeNote=document.getElementById('pwModeNote');
  function setMode(m){
    mode=m;
    if(modeBin) modeBin.setAttribute('aria-pressed', m==="binaural");
    if(modeIso) modeIso.setAttribute('aria-pressed', m==="isochronic");
    if(modeNote) modeNote.textContent = m==="binaural" ? "Бинаурален режим — работи само със слушалки." : "Изохронен режим — работи и през колонката.";
    if(playing){ stopAudio(); startAudio(); }
  }
  if(modeBin) modeBin.addEventListener('click', function(){ setMode('binaural'); });
  if(modeIso) modeIso.addEventListener('click', function(){ setMode('isochronic'); });

  var playBtn=document.getElementById('pwPlayBtn');
  var breath=document.getElementById('pwBreath'), breathLabel=document.getElementById('pwBreathLabel');
  var breathTimer=null;
  function runBreath(){
    breath.classList.add('run'); var t0=Date.now();
    function tick(){ var t=((Date.now()-t0)%10000)/1000; breathLabel.textContent = t<4 ? "Вдишай…" : "Издишай…"; }
    tick(); breathTimer=setInterval(tick,250);
  }
  function stopBreath(){ breath.classList.remove('run'); breathLabel.textContent=""; if(breathTimer){ clearInterval(breathTimer); breathTimer=null; } }
  if(playBtn) playBtn.addEventListener('click', function(){
    playing=!playing;
    if(playing){ startAudio(); runBreath(); playBtn.textContent="Спри"; playBtn.classList.add('playing'); pwLogRitual(); }
    else { stopAudio(); stopBreath(); playBtn.textContent="Пусни"; playBtn.classList.remove('playing'); }
  });
  var openPlayerBtn=document.getElementById('pwOpenPlayer');
  if(openPlayerBtn) openPlayerBtn.addEventListener('click', function(){ document.getElementById('pwPlayer').classList.add('open'); });

  /* симптом-логър (без чат, адаптивни отговори) */
  var notes={
    "Тревожност":"Подбрах ти по-дълъг успокояващ ритуал — нервната система е приоритет днес.",
    "Крампи":"Топлина, бавно дишане и магнезий-богата храна може да отпуснат спазъма.",
    "Подуване":"Нежно движение и вода помагат повече от ограничения.",
    "Умора":"Това е сигнал за почивка, не за повече. Дай си тих ден.",
    "Енергия":"Хубаво. Насочи я към нещо, което те храни — без да се пресилваш.",
    "Спокойствие":"Задръж това усещане. То е целта на котвата."
  };
  var chipsWrap=document.getElementById('pwChips'), loggerNote=document.getElementById('pwLoggerNote');
  var cardNerve=document.getElementById('pwCardNerve');
  if(chipsWrap) chipsWrap.addEventListener('click', function(e){
    var chip=e.target.closest('.pwchip'); if(!chip) return;
    var on=chip.getAttribute('aria-pressed')==="true";
    chip.setAttribute('aria-pressed', !on);
    var label=chip.textContent.trim();
    if(!on) pwLogSymptom(label);
    if(!on && notes[label]){ loggerNote.textContent=notes[label]; loggerNote.classList.add('show'); }
    if(!on && (label==="Тревожност"||label==="Крампи") && cardNerve){
      cardNerve.classList.add('flash'); setTimeout(function(){ cardNerve.classList.remove('flash'); },2200);
    }
    if(!chipsWrap.querySelector('[aria-pressed="true"]')) loggerNote.classList.remove('show');
  });

  var careBtn=document.getElementById('pwCareBtn'), careReveal=document.getElementById('pwCareReveal');
  if(careBtn) careBtn.addEventListener('click', function(){
    var open=careReveal.classList.toggle('show');
    careBtn.textContent = open ? "Скрий" : "Покажи към кого";
  });
}

/* ================================================================
   МОЯТ ЦИКЪЛ — календар с реални лунни фази + честни прогнози
   ================================================================ */
var cycleInited=false;
function initCycle(){
  if(cycleInited) return; cycleInited=true;

  var mem={};
  var store={
    get:function(k){ try{ var v=localStorage.getItem(k); return v==null?null:v; }catch(e){ return mem[k]!=null?mem[k]:null; } },
    set:function(k,v){ try{ localStorage.setItem(k,v); }catch(e){ mem[k]=v; } }
  };
  var KEY="lunara_cycle_periods";
  function loadPeriods(){ try{ return JSON.parse(store.get(KEY)||"{}"); }catch(e){ return {}; } }
  function savePeriods(o){ store.set(KEY, JSON.stringify(o)); }
  var periods=loadPeriods();

  var MONTHS=["Януари","Февруари","Март","Април","Май","Юни","Юли","Август","Септември","Октомври","Ноември","Декември"];
  function pad(n){ return n<10?"0"+n:""+n; }
  function key(y,m,d){ return y+"-"+pad(m+1)+"-"+pad(d); }
  function fromKey(s){ var p=s.split("-"); return new Date(+p[0],+p[1]-1,+p[2]); }
  function addDays(s,n){ var d=fromKey(s); d.setDate(d.getDate()+n); return key(d.getFullYear(),d.getMonth(),d.getDate()); }
  function diffDays(a,b){ return Math.round((fromKey(b)-fromKey(a))/86400000); }
  function todayKeyC(){ var d=new Date(); return key(d.getFullYear(),d.getMonth(),d.getDate()); }

  function getMoon(s){
    if(window.LUNAR && window.LUNAR.days && window.LUNAR.days[s]){
      var d=window.LUNAR.days[s];
      return { illum:(typeof d.illum==="number"?d.illum:0.5), waxing:!!d.waxing };
    }
    var ref=Date.UTC(2000,0,6,18,14,0), syn=29.530588853;
    var days=(fromKey(s).getTime()-ref)/86400000, p=(days/syn)%1; if(p<0)p+=1;
    return { illum:(1-Math.cos(2*Math.PI*p))/2, waxing:p<0.5 };
  }
  function nextNewMoon(fromS){
    if(window.LUNAR && window.LUNAR.phases){
      for(var i=0;i<window.LUNAR.phases.length;i++){
        var ph=window.LUNAR.phases[i];
        if(ph.type==="NM" && ph.date>=fromS) return ph;
      }
    }
    return null;
  }

  function analyze(){
    var keys=Object.keys(periods).sort();
    var starts=[];
    for(var i=0;i<keys.length;i++){ if(periods[addDays(keys[i],-1)]===undefined) starts.push(keys[i]); }
    var pLens=[];
    for(var s=0;s<starts.length;s++){
      var len=1, cur=starts[s];
      while(periods[addDays(cur,len)]!==undefined) len++;
      pLens.push(len);
    }
    var cLens=[];
    for(var c=1;c<starts.length;c++) cLens.push(diffDays(starts[c-1],starts[c]));
    function mean(a){ return a.length? a.reduce(function(x,y){return x+y;},0)/a.length : null; }
    var avgC=cLens.length? Math.round(mean(cLens)) : null;
    var avgP=pLens.length? Math.round(mean(pLens)) : null;
    var range=cLens.length? Math.max.apply(null,cLens)-Math.min.apply(null,cLens) : null;
    var regular=cLens.length>=2 && range!==null && range<=9;
    return { starts:starts, avgC:avgC, avgP:avgP, range:range, regular:regular, lastStart: starts.length? starts[starts.length-1] : null };
  }

  function buildPrediction(a){
    var pred={ period:{}, fertile:{}, ovu:null };
    if(a.regular && a.lastStart && a.avgC){
      for(var c=0;c<2;c++){
        var st=addDays(a.lastStart, a.avgC*(c+1));
        for(var d=0; d<(a.avgP||4); d++) pred.period[addDays(st,d)]=true;
        var ovu=addDays(st,-14);
        pred.ovu=pred.ovu||ovu;
        for(var f=-5; f<=1; f++) pred.fertile[addDays(ovu,f)]=true;
      }
    }
    return pred;
  }

  var view=(function(){ var t=new Date(); var m=(t.getFullYear()===2026)?t.getMonth():5; return {y:2026,m:m}; })();
  var selected=null;

  var grid=document.getElementById('pwGrid');
  var calTitle=document.getElementById('pwCalTitle');

  function render(){
    var a=analyze();
    var pred=buildPrediction(a);
    calTitle.textContent=MONTHS[view.m]+" 2026";
    document.getElementById('pwPrev').disabled=(view.m===0);
    document.getElementById('pwNext').disabled=(view.m===11);

    grid.innerHTML="";
    var first=new Date(view.y,view.m,1);
    var startDow=(first.getDay()+6)%7;
    var daysIn=new Date(view.y,view.m+1,0).getDate();
    var tdy=todayKeyC();

    for(var i=0;i<startDow;i++){ var e=document.createElement('div'); e.className='pwc-cell empty'; grid.appendChild(e); }

    for(var d=1;d<=daysIn;d++){
      var ks=key(view.y,view.m,d);
      var cell=document.createElement('div');
      var cls=['pwc-cell'];
      if(ks===tdy) cls.push('today');
      if(periods[ks]!==undefined) cls.push('period');
      else if(pred.period[ks]) cls.push('pred');
      if(pred.fertile[ks] && periods[ks]===undefined) cls.push('fertile');
      if(selected===ks) cls.push('sel');
      cell.className=cls.join(' ');
      cell.setAttribute('data-k',ks);
      cell.textContent=d;
      cell.addEventListener('click', function(e){ selected=e.currentTarget.getAttribute('data-k'); render(); });
      grid.appendChild(cell);
    }
    renderStatus(a);
    renderStats(a);
    renderFlow();
  }

  function renderStats(a){
    document.getElementById('pwSCycle').innerHTML = a.avgC? a.avgC+'<small> дни</small>' : "—";
    document.getElementById('pwSPeriod').innerHTML = a.avgP? a.avgP+'<small> дни</small>' : "—";
    document.getElementById('pwSVar').innerHTML = (a.range!==null)? '±'+a.range+'<small> дни</small>' : "—";
  }

  function fmtDate(s){ var d=fromKey(s); return d.getDate()+" "+MONTHS[d.getMonth()].toLowerCase(); }

  function renderStatus(a){
    var box=document.getElementById('pwStatus'), big=document.getElementById('pwStatusBig'), sub=document.getElementById('pwStatusSub');
    box.className="pwc-status";
    var tdy=todayKeyC();
    if(!a.lastStart){
      big.textContent="Започни да следиш";
      sub.textContent="Докосни дните с менструация в календара. След 2 цикъла ще виждаш и прогноза.";
      return;
    }
    var since=diffDays(a.lastStart, tdy);
    if(since>90){
      box.className="pwc-status care";
      big.textContent="Над 3 месеца без менструация";
      sub.textContent="Това заслужава поглед от акушер-гинеколог или ендокринолог.";
      return;
    }
    if(a.regular){
      var dayInCycle=(since>=0 && since<(a.avgC||35)+10)? (since+1) : null;
      big.textContent = dayInCycle ? ("Ден "+dayInCycle+" от цикъла") : "Цикълът тече";
      var nextStart=addDays(a.lastStart, a.avgC);
      var toNext=diffDays(tdy,nextStart);
      sub.textContent = toNext>=0 ? ("Следваща менструация след около "+toNext+" дни (ориентировъчно).") : "Следващата менструация наближава.";
      return;
    }
    box.className="pwc-status anchor";
    big.textContent="Нередовен ритъм";
    var nm=nextNewMoon(tdy);
    sub.textContent = nm
      ? ("Цикълът варира твърде много за точна прогноза — затова те водим по Луната. Следващо новолуние: "+fmtDate(nm.date)+".")
      : "Цикълът варира твърде много за точна прогноза — затова те водим по лунния ритъм, а не по фалшива дата.";
  }

  function renderFlow(){
    var flow=document.getElementById('pwFlow');
    if(!selected){ flow.classList.remove('show'); return; }
    flow.classList.add('show');
    document.getElementById('pwFlowDate').textContent=fmtDate(selected)+" 2026";
    var cur=periods[selected];
    flow.querySelectorAll('.pwc-fbtn[data-flow]').forEach(function(b){
      b.setAttribute('aria-pressed', b.getAttribute('data-flow')===cur ? "true":"false");
    });
  }

  document.getElementById('pwFlow').addEventListener('click', function(e){
    var b=e.target.closest('.pwc-fbtn'); if(!b) return;
    if(b.id==='pwFlowClear'){ if(selected){ delete periods[selected]; savePeriods(periods); render(); } return; }
    var f=b.getAttribute('data-flow');
    if(selected){
      if(periods[selected]===f) delete periods[selected];
      else periods[selected]=f;
      savePeriods(periods); render();
    }
  });
  document.getElementById('pwPrev').addEventListener('click', function(){ if(view.m>0){ view.m--; selected=null; render(); } });
  document.getElementById('pwNext').addEventListener('click', function(){ if(view.m<11){ view.m++; selected=null; render(); } });

  render();
}

/* ================================================================
   ПРОЗРЕНИЯ — лични модели, какво помага, тенденция, науката зад това
   Работи изцяло с вече натрупаните локални логове. Честен праг:
   не показва модел, докато няма достатъчно данни да го подкрепят.
   ================================================================ */
function pwPeriodStarts(){
  var periods; try{ periods=JSON.parse(localStorage.getItem('lunara_cycle_periods')||'{}'); }catch(e){ periods={}; }
  function pad(n){ return n<10?"0"+n:""+n; }
  function fromKey(s){ var p=s.split('-'); return new Date(+p[0],+p[1]-1,+p[2]); }
  function toKey(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  function addDays(s,n){ var d=fromKey(s); d.setDate(d.getDate()+n); return toKey(d); }
  function diffDays(a,b){ return Math.round((fromKey(b)-fromKey(a))/86400000); }
  var keys=Object.keys(periods).sort();
  var starts=[];
  for(var i=0;i<keys.length;i++){ if(periods[addDays(keys[i],-1)]===undefined) starts.push(keys[i]); }
  return { starts:starts, periods:periods, addDays:addDays, diffDays:diffDays };
}

function computePatterns(){
  var pc=pwPeriodStarts(), starts=pc.starts;
  var symptomLog=pwSafeGet(LSKEY_SYMPTOM_LOG);
  if(symptomLog.length<3 || starts.length<1) return null;

  function bucketFor(date){
    var bestOffset=null;
    for(var i=0;i<starts.length;i++){
      var off=pc.diffDays(date, starts[i]);
      if(bestOffset===null || Math.abs(off)<Math.abs(bestOffset)) bestOffset=off;
    }
    if(bestOffset===null) return "среда на цикъла";
    if(bestOffset>=1 && bestOffset<=7) return "преди менструация";
    if(bestOffset<=0 && bestOffset>=-5) return "по време на менструация";
    return "среда на цикъла";
  }

  var bySymptom={};
  symptomLog.forEach(function(e){
    var b=bucketFor(e.date);
    bySymptom[e.symptom]=bySymptom[e.symptom]||{};
    bySymptom[e.symptom][b]=(bySymptom[e.symptom][b]||0)+1;
  });

  var results=[];
  Object.keys(bySymptom).forEach(function(sym){
    var buckets=bySymptom[sym], total=0;
    Object.keys(buckets).forEach(function(b){ total+=buckets[b]; });
    if(total<3) return;
    var topBucket=null, topCount=0;
    Object.keys(buckets).forEach(function(b){ if(buckets[b]>topCount){ topCount=buckets[b]; topBucket=b; } });
    if(topBucket!=="среда на цикъла" && topCount/total>=0.5){
      results.push({ symptom:sym, bucket:topBucket, count:topCount, total:total });
    }
  });
  return results.length ? results : null;
}

function computeRitualHelp(){
  var ritualLog=pwSafeGet(LSKEY_RITUAL_LOG);
  var symptomLog=pwSafeGet(LSKEY_SYMPTOM_LOG);
  if(ritualLog.length<3) return null;

  var ritualDays={}; ritualLog.forEach(function(e){ ritualDays[e.date]=true; });
  var byDay={}; symptomLog.forEach(function(e){ byDay[e.date]=byDay[e.date]||[]; byDay[e.date].push(e.symptom); });

  var calmWith=0, totalWith=0, calmWithout=0, totalWithout=0;
  Object.keys(byDay).forEach(function(d){
    var hasCalm=byDay[d].indexOf("Спокойствие")>=0;
    if(ritualDays[d]){ totalWith++; if(hasCalm) calmWith++; }
    else { totalWithout++; if(hasCalm) calmWithout++; }
  });
  if(totalWith<3) return null;
  return {
    ritualCount: ritualLog.length,
    pctWith: Math.round(100*calmWith/totalWith),
    pctWithout: totalWithout>0 ? Math.round(100*calmWithout/totalWithout) : null,
    totalWith: totalWith
  };
}

function computeTrend(){
  var pc=pwPeriodStarts(), starts=pc.starts;
  if(starts.length<2) return null;
  var cLens=[];
  for(var i=1;i<starts.length;i++) cLens.push(pc.diffDays(starts[i-1],starts[i]));
  var pLens=[];
  for(var s=0;s<starts.length;s++){
    var len=1, cur=starts[s];
    while(pc.periods[pc.addDays(cur,len)]!==undefined) len++;
    pLens.push(len);
  }
  function mean(a){ var s=0; for(var i=0;i<a.length;i++) s+=a[i]; return a.length? Math.round(s/a.length*10)/10 : null; }
  return { cLens:cLens, pLens:pLens, avgC:mean(cLens), avgP:mean(pLens), cycleCount:starts.length, firstDate:starts[0], lastDate:starts[starts.length-1] };
}

function renderTrendChart(trend){
  var barW=Math.max(9, Math.min(26, 220/trend.cLens.length - 6));
  var maxLen=Math.max.apply(null, trend.cLens.concat([35]));
  var bars="";
  for(var i=0;i<trend.cLens.length;i++){
    var len=trend.cLens[i];
    var h=Math.round((len/maxLen)*68);
    var x=10+i*(barW+6), y=78-h;
    var color=(len>=21 && len<=35) ? "#93c5fd" : "#f2789f";
    bars+='<rect x="'+x+'" y="'+y+'" width="'+barW+'" height="'+h+'" rx="3" fill="'+color+'" opacity="0.85"/>'+
          '<text x="'+(x+barW/2)+'" y="92" font-size="8" fill="#8b93b0" text-anchor="middle">'+len+'</text>';
  }
  var vbW=20+trend.cLens.length*(barW+6);
  var svg='<svg viewBox="0 0 '+vbW+' 98" style="width:100%;height:96px;margin:8px 0">'+bars+'</svg>';
  var stats='<div class="pwi-trend-stats">'+
    '<div><b>'+trend.avgC+'</b><span>ср. дни цикъл</span></div>'+
    '<div><b>'+trend.avgP+'</b><span>ср. дни менстр.</span></div>'+
    '<div><b>'+trend.cycleCount+'</b><span>цикъла</span></div>'+
  '</div>';
  return svg+stats;
}

function buildDoctorSummary(trend){
  return "ЛУНАРА — обобщение на цикъла\n"+
    "Период: "+trend.firstDate+" — "+trend.lastDate+"\n"+
    "Проследени цикли: "+trend.cycleCount+"\n"+
    "Средна дължина на цикъла: "+trend.avgC+" дни\n"+
    "Средна продължителност на менструация: "+trend.avgP+" дни\n"+
    "Дължини на отделните цикли (дни): "+trend.cLens.join(", ")+"\n\n"+
    "Това е обобщение на самоотчетени данни от потребителката. Не е медицинска диагноза.";
}

function renderScienceAccordion(){
  var items=[
    { t:"Защо дишането и почивката влияят на цикъла",
      b:"Хроничният стрес повишава кортизола, който потиска отделянето на GnRH в хипоталамуса — хормонът, който задвижва целия цикъл. По-малко GnRH означава по-нередовна овулация. NSDR и бавното дишане активират блуждаещия нерв и понижават кортизола — измерено в клинични изследвания." },
    { t:"Защо тъмнината вечер има значение",
      b:"В яйчниците има рецептори за мелатонин — хормонът на съня. Той действа като антиоксидант и подкрепя здравето на яйцеклетките. Изкуствената синя светлина вечер потиска мелатонина, затова тъмнината около лягане е повече от навик за сън." },
    { t:"Луната наистина ли влияе на цикъла?",
      b:"По-голямо проучване от 2024 г. (около 3000 жени) намира слаба, непостоянна връзка между лунната светлина и менструалния цикъл — но механизмът е светлинен (циркаден), не гравитационен. Връзката отслабва в съвремието заради изкуственото осветление — затова котвата тук е полезна: връща естествен, постоянен ритъм." },
    { t:"Какво още не е напълно доказано",
      b:"„Циклично хранене“ със семена по фази няма солидна клинична подкрепа като протокол, макар отделните семена да имат хранителна стойност. Не твърдим, че времето на хранене балансира хормони." }
  ];
  var html="";
  for(var i=0;i<items.length;i++){
    html+='<div class="pwi-acc"><button class="pwi-acc-head" aria-expanded="false">'+items[i].t+'<span class="car">⌄</span></button>'+
          '<div class="pwi-acc-body"><p>'+items[i].b+'</p></div></div>';
  }
  return html;
}

function renderInsights(){
  var container=document.getElementById('pwInsightsBody');
  if(!container) return;
  var html="";

  html+='<div class="pwi-section"><div class="pwi-h">Твоите лични модели</div>';
  var patterns=computePatterns();
  if(patterns){
    patterns.slice(0,3).forEach(function(p){
      html+='<div class="pwi-card"><span class="pwi-dot"></span>През последните '+p.total+' пъти, когато си отбелязала <b>'+p.symptom.toLowerCase()+'</b>, това е било най-често <b>'+p.bucket+'</b> ('+p.count+' от '+p.total+').</div>';
    });
  } else {
    html+='<div class="pwi-empty">Продължавай да отбелязваш как се чувстваш в „Дневен ритуал“ — след няколко записа тук ще видиш дали има модел.</div>';
  }
  html+='</div>';

  html+='<div class="pwi-section"><div class="pwi-h">Какво ти помага</div>';
  var help=computeRitualHelp();
  if(help){
    html+='<div class="pwi-card"><span class="pwi-dot"></span>От '+help.ritualCount+' пъти, когато си пускала дишащия ритуал, в '+help.pctWith+'% от тези дни си отбелязала и „Спокойствие“'+
      (help.pctWithout!==null ? (' — спрямо '+help.pctWithout+'% в дните без ритуал') : '')+'.</div>'+
      '<div class="pwi-caveat">Това не доказва причина и следствие — просто е твоят модел. Ако работи за теб, продължавай.</div>';
  } else {
    html+='<div class="pwi-empty">Пускай ритуала и отбелязвай как се чувстваш — след няколко пъти ще видиш дали има връзка за теб.</div>';
  }
  html+='</div>';

  html+='<div class="pwi-section"><div class="pwi-h">Дългосрочна тенденция</div>';
  var trend=computeTrend();
  if(trend){
    html+=renderTrendChart(trend);
    html+='<button class="pwi-copy" id="pwCopySummary">Копирай обобщение за лекар</button>';
    window._pwTrendSummary=buildDoctorSummary(trend);
  } else {
    html+='<div class="pwi-empty">Нужни са поне 2 логнати цикъла в „Моят цикъл“, за да видиш тенденция.</div>';
  }
  html+='</div>';

  html+='<div class="pwi-section"><div class="pwi-h">Науката зад това</div>'+renderScienceAccordion()+'</div>';

  container.innerHTML=html;

  var copyBtn=document.getElementById('pwCopySummary');
  if(copyBtn) copyBtn.addEventListener('click', function(){
    var text=window._pwTrendSummary||"";
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){
        copyBtn.textContent="Копирано ✓";
        setTimeout(function(){ copyBtn.textContent="Копирай обобщение за лекар"; },1800);
      });
    }
  });
  var accHeads=container.querySelectorAll('.pwi-acc-head');
  accHeads.forEach(function(h){
    h.addEventListener('click', function(){
      var body=h.nextElementSibling;
      var open=body.classList.toggle('open');
      h.setAttribute('aria-expanded', open);
    });
  });
}

})();
</script>

