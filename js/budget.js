function renderBudget(){
  var view=document.getElementById('view-budget');
  if(view) view.classList.remove('bgt-plan-mode');
  if(bgtMonth) renderMonthDrill(bgtMonth);
  else renderYearGrid();
}

/*     YEAR GRID                                                 */
/*                                                                
   MONTHLY DJ $ BUDGET   a second dimension alongside BS/ROI.
   Editable per venue/year/month, persisted like the other rule sets.
   Populate with real figures via the "DJ Guest Budget" reference file
   (2025-2026 tab) once available   defaults to blank/editable for now.
                                                                   */
var MONTHLY_DJ_BUDGET = {"MILA Lounge":{"2025":{"10":52500,"11":57750,"12":220500,"01":105000,"02":73500,"03":131250,"04":57750,"05":220500,"06":36750,"07":36750,"08":36750,"09":36750},"2026":{"10":52500,"11":57750,"12":220500,"01":105000,"02":73500,"03":131250,"04":57750,"05":220500,"06":80000,"07":80000,"08":36750,"09":36750},"2027":{"10":90000,"11":90500,"12":260000,"01":150000,"02":110000,"03":200000,"04":85000,"05":170000,"06":80000,"07":50000,"08":50000,"09":60000}},"Casa Neos Lounge":{"2026":{"10":52500,"11":57750,"12":100000,"01":null,"02":null,"03":160000,"04":60000,"05":100000,"06":70000,"07":70000,"08":36750,"09":36750},"2027":{"10":79000,"11":85000,"12":191000,"01":135000,"02":85000,"03":243000,"04":75000,"05":179000,"06":80000,"07":40000,"08":36000,"09":50000}},"Casa Neos Beach Club":{"2025":{"10":30000,"11":37500,"12":150000,"01":109500,"02":103500,"03":94500,"04":55500,"05":85500,"06":21000,"07":21000,"08":21000,"09":21000},"2026":{"10":50000,"11":81000,"12":550000,"01":200000,"02":103500,"03":150000,"04":70000,"05":350000,"06":100000,"07":100000,"08":41000,"09":41000},"2027":{"10":100000,"11":130000,"12":1000000,"01":360000,"02":230000,"03":833000,"04":160000,"05":530000,"06":100000,"07":60000,"08":60000,"09":80000}}}; /* 2026 Jan–Oct and all of 2027 are the Guest DJ line. 2026 Nov–Dec stay as already set. */
function isMisassigned2024Budget(venue,year){
  return year==='2024'&&(venue==='MILA Lounge'||venue==='Casa Neos Beach Club');
}
function loadSavedMonthlyBudget(){
  try{
    var saved=localStorage.getItem('rdg_monthly_dj_budget');
    if(!saved) return;
    var parsed=JSON.parse(saved);
    if(!parsed||typeof parsed!=='object') return;
    /* Deep-merge saved edits ON TOP of the seeded defaults, so real reference
       data (e.g. from BUDGET_RDG.xlsx) survives unless a specific month was
       explicitly edited by the user. */
    Object.keys(parsed).forEach(function(venue){
      if(!MONTHLY_DJ_BUDGET[venue]) MONTHLY_DJ_BUDGET[venue]={};
      Object.keys(parsed[venue]).forEach(function(year){
        if(isMisassigned2024Budget(venue,year)) return;
        if(!MONTHLY_DJ_BUDGET[venue][year]) MONTHLY_DJ_BUDGET[venue][year]={};
        Object.keys(parsed[venue][year]).forEach(function(mm){
          var val=parsed[venue][year][mm];
          if(val!=null) MONTHLY_DJ_BUDGET[venue][year][mm]=val;
        });
      });
    });
  }catch(e){}
  applyOfficialGuestDjBudgets();
}
/* Guest DJ line from Budget RDG. 2026 is January–October only.
   November and December 2026 stay as already set. 2027 is every month. */
var GUEST_DJ_OFFICIAL = {
  "MILA Lounge":{
    "2026":{"01":105000,"02":73500,"03":131250,"04":57750,"05":220500,"06":80000,"07":80000,"08":36750,"09":36750,"10":52500},
    "2027":{"01":150000,"02":110000,"03":200000,"04":85000,"05":170000,"06":80000,"07":50000,"08":50000,"09":60000,"10":90000,"11":90500,"12":260000}
  },
  "Casa Neos Lounge":{
    "2026":{"01":null,"02":null,"03":160000,"04":60000,"05":100000,"06":70000,"07":70000,"08":36750,"09":36750,"10":52500},
    "2027":{"01":135000,"02":85000,"03":243000,"04":75000,"05":179000,"06":80000,"07":40000,"08":36000,"09":50000,"10":79000,"11":85000,"12":191000}
  },
  "Casa Neos Beach Club":{
    "2026":{"01":200000,"02":103500,"03":150000,"04":70000,"05":350000,"06":100000,"07":100000,"08":41000,"09":41000,"10":50000},
    "2027":{"01":360000,"02":230000,"03":833000,"04":160000,"05":530000,"06":100000,"07":60000,"08":60000,"09":80000,"10":100000,"11":130000,"12":1000000}
  },
  "HONO Lounge":{
    "2027":{"01":125000,"02":90000,"03":180000,"04":72000,"05":150000,"06":40000,"07":40000,"08":40000,"09":40000,"10":75000,"11":75000,"12":180000}
  }
};
/* 2027 other-expense budgets. Guest DJ stays on the calendar budget, except HONO which is set above. */
var OTHER_EXPENSE_BUDGET_2027 = {
  "Casa Neos Beach Club":{
    "Resident DJ":{"01":13500,"02":11500,"03":12500,"04":11500,"05":12500,"06":9500,"07":9500,"08":9500,"09":9500,"10":9500,"11":11500,"12":13500},
    "Hotel & Ground":{"01":20000,"02":12000,"03":12000,"04":6000,"05":20000,"06":6000,"07":6000,"08":5000,"09":5000,"10":4000,"11":5000,"12":20000},
    "Performers":{"01":9800,"02":7800,"03":9800,"04":7800,"05":8800,"06":3900,"07":3900,"08":3900,"09":3900,"10":3900,"11":7800,"12":9800},
    "Kryo":{"01":7200,"02":7200,"03":11000,"04":7200,"05":11000,"06":7200,"07":7200,"08":7200,"09":7200,"10":7200,"11":7200,"12":11000}
  },
  "Casa Neos Lounge":{
    "Resident DJ Lounge":{"01":11000,"02":10000,"03":11000,"04":10000,"05":11000,"06":10000,"07":10000,"08":10000,"09":10000,"10":10000,"11":10000,"12":12000},
    "Resident DJ Rooftop":{"01":4500,"02":4500,"03":4500,"04":4500,"05":4500,"06":4500,"07":4500,"08":4500,"09":4500,"10":4500,"11":4500,"12":4500},
    "Light":{"01":5200,"02":5200,"03":5200,"04":5200,"05":5200,"06":5200,"07":5200,"08":5200,"09":5200,"10":5200,"11":5200,"12":7500},
    "Hotel & Ground":{"01":20000,"02":9400,"03":9400,"04":8000,"05":11000,"06":6000,"07":6000,"08":6000,"09":6000,"10":6000,"11":6000,"12":15000},
    "Greeters":{"01":0,"02":0,"03":0,"04":0,"05":0,"06":0,"07":0,"08":0,"09":0,"10":0,"11":0,"12":0}
  },
  "MILA Lounge":{
    "Resident DJ":{"01":12000,"02":10000,"03":11000,"04":10000,"05":11000,"06":10000,"07":10000,"08":10000,"09":10000,"10":10000,"11":10000,"12":13000},
    "Light":{"01":5200,"02":5200,"03":5200,"04":5200,"05":5200,"06":5200,"07":5200,"08":5200,"09":5200,"10":5200,"11":5200,"12":5200},
    "Hotel & Ground":{"01":20000,"02":9400,"03":9400,"04":8000,"05":11000,"06":6000,"07":6000,"08":6000,"09":6000,"10":6000,"11":6000,"12":15000},
    "Greeters":{"01":9100,"02":9100,"03":9100,"04":9100,"05":9100,"06":9100,"07":9100,"08":9100,"09":9100,"10":9100,"11":9100,"12":9100}
  },
  "HONO Lounge":{
    "Resident DJ":{"01":12000,"02":10000,"03":11000,"04":10000,"05":11000,"06":10000,"07":10000,"08":10000,"09":10000,"10":10000,"11":10000,"12":13000},
    "Light":{"01":5200,"02":5200,"03":5200,"04":5200,"05":5200,"06":5200,"07":5200,"08":5200,"09":5200,"10":5200,"11":5200,"12":5200},
    "Hotel & Ground":{"01":20000,"02":9400,"03":9400,"04":8000,"05":11000,"06":6000,"07":6000,"08":6000,"09":6000,"10":6000,"11":6000,"12":15000}
  }
};
function applyOfficialGuestDjBudgets(){
  Object.keys(GUEST_DJ_OFFICIAL).forEach(function(venue){
    if(!MONTHLY_DJ_BUDGET[venue]) MONTHLY_DJ_BUDGET[venue]={};
    Object.keys(GUEST_DJ_OFFICIAL[venue]).forEach(function(year){
      if(!MONTHLY_DJ_BUDGET[venue][year]) MONTHLY_DJ_BUDGET[venue][year]={};
      Object.keys(GUEST_DJ_OFFICIAL[venue][year]).forEach(function(mm){
        var val=GUEST_DJ_OFFICIAL[venue][year][mm];
        if(val==null) delete MONTHLY_DJ_BUDGET[venue][year][mm];
        else MONTHLY_DJ_BUDGET[venue][year][mm]=val;
      });
    });
  });
}
applyOfficialGuestDjBudgets();
function saveMonthlyBudget(){
  try{ localStorage.setItem('rdg_monthly_dj_budget', JSON.stringify(MONTHLY_DJ_BUDGET)); }catch(e){}
  if(window._fbSave) window._fbSave('monthlyDjBudget', MONTHLY_DJ_BUDGET);
}

function getMonthlyBudget(venue, year, mm){
  var v=MONTHLY_DJ_BUDGET[venue]; if(!v) return null;
  var y=v[year]; if(!y) return null;
  return y[mm]!=null ? y[mm] : null;
}
function setMonthlyBudget(venue, year, mm, val){
  var before=_clone(MONTHLY_DJ_BUDGET);
  pushUndo('Change monthly DJ budget',function(){
    MONTHLY_DJ_BUDGET=_clone(before)||{};
    saveMonthlyBudget();
  });
  if(!MONTHLY_DJ_BUDGET[venue]) MONTHLY_DJ_BUDGET[venue]={};
  if(!MONTHLY_DJ_BUDGET[venue][year]) MONTHLY_DJ_BUDGET[venue][year]={};
  MONTHLY_DJ_BUDGET[venue][year][mm]=parseFloat(val)||null;
  saveMonthlyBudget();
}

/* ---- Budget Executive Tables helpers ---- */
function padMm(mi){ return mi<10?'0'+mi:''+mi; }
function miamiMonthNum(){
  try{
    var info=fiscalInfoForDate(String(TODAY||''));
    if(info && info.monthIndex!=null) return info.monthIndex+1;
  }catch(e){}
  return (new Date()).getMonth()+1;
}
function getBgtLastActualMonth(venue, year){
  var last=0;
  for(var mi=1;mi<=12;mi++){
    var mm=padMm(mi);
    if(getBgtActual(venue,year,mm,'sales')!=null||getBgtActual(venue,year,mm,'live')!=null) last=mi;
  }
  return last||null;
}
function getDjYtdCutoff(year){
  try{
    var info=fiscalInfoForDate(String(TODAY||''));
    if(+year===info.year) return info.monthIndex+1;
  }catch(e){}
  var cy=parseInt(String(TODAY||'').slice(0,4),10)||(new Date()).getFullYear();
  if(+year===cy) return miamiMonthNum();
  return 12;
}
function monthPerf(venue, year, mm){
  /* Prefer live SCHED for fees/BS; fall back to historical BS aggregate. */
  var shows=SCHED.filter(function(r){
    return (r.v||r.venue)===venue && r.d && r._s!=='empty' && inFiscalMonthFilter(r, year, mm);
  });
  var tFee=0, tBS=0, hasFee=false, hasBS=false;
  shows.forEach(function(r){
    var f=r.cost||r.fee||0;
    if(f){ tFee+=f; hasFee=true; }
    if(r.bs_a!=null){ tBS+=r.bs_a; hasBS=true; }
  });
  if(hasFee||hasBS){
    return {
      tFee:hasFee?Math.round(tFee):null,
      tBS:hasBS?Math.round(tBS):null,
      roi:(hasFee&&hasBS&&tFee>0)?+(tBS/tFee).toFixed(1):null
    };
  }
  var h=hs(venue,year,mm);
  if(!h) return {tFee:null,tBS:null,roi:null};
  return {
    tFee:h.tFee||null,
    tBS:h.tBS||null,
    roi:(h.tFee&&h.tBS)?+(h.tBS/h.tFee).toFixed(1):null
  };
}
function pctLive(sales, live){
  if(sales==null||live==null||!(sales>0)) return null;
  return Math.round(live/sales*1000)/10;
}
function dash(v){ return v==null||v===''?'-':v; }
function fmtPp(v){
  if(v==null) return '-';
  return (v>0?'+':'')+v+' pp';
}
function bgtMonthCellHeader(){
  var h='<div class="bgt-monthly-cell bgt-monthly-month"></div>';
  for(var i=0;i<12;i++) h+='<div class="bgt-monthly-cell bgt-monthly-month">'+MNS[i]+'</div>';
  h+='<div class="bgt-monthly-cell bgt-monthly-month bgt-monthly-ytd">Total</div>';
  return h;
}
function bgtMoneyCell(actual, budget, variance, favorableWhen){
  /* favorableWhen: 'under' (budget-actual>=0 good) | 'margin' (actual-budget<=0 good) */
  var actualText=actual!=null?$k(actual):'-';
  var budgetText=budget!=null?$k(budget):'-';
  var fav=true;
  if(variance!=null) fav=favorableWhen==='margin'?variance<=0:variance>=0;
  var status=variance==null?' bgt-status-neutral':(fav?' bgt-status-good':' bgt-status-bad');
  return '<div class="bgt-monthly-cell'+status+'"><div class="bgt-monthly-value">'+actualText+'</div>'
    +'<div class="bgt-monthly-vs">Target '+budgetText+'</div></div>';
}
function bgtPctCell(actual, budget, variancePp){
  var actualText=actual!=null?actual+'%':'-';
  var budgetText=budget!=null?budget+'%':'-';
  var varText='-';
  var cls='';
  if(variancePp!=null){
    varText=fmtPp(variancePp);
    cls=variancePp<=0?'pos':'neg';
  }
  var status=variancePp==null?' bgt-status-neutral':(variancePp<=0?' bgt-status-good':' bgt-status-bad');
  return '<div class="bgt-monthly-cell'+status+'"><div class="bgt-monthly-value">'+actualText+'</div>'
    +'<div class="bgt-monthly-vs">Target '+budgetText+'</div></div>';
}
function bgtRoiCompletion(venue, year, mm, through){
  var shows=SCHED.filter(function(r){
    if((r.v||r.venue)!==venue || r._s==='empty' || !r.d) return false;
    if(through&&String(r.d)>String(through)) return false;
    return inFiscalMonthFilter(r, year, mm);
  });
  var beats=0, misses=0, measured=0;
  shows.forEach(function(r){
    var fee=r.cost||r.fee||0;
    var target=showTargets(r);
    var tone=perfTone(r.bs_a,target.bs_m,fee,r.roi_a,target.roi_t);
    if(tone==='hit'||tone==='near'){ beats++; measured++; }
    else if(tone==='low'){ misses++; measured++; }
  });
  return {beats:beats, misses:misses, measured:measured, pct:measured?Math.round(beats/measured*100):null};
}
function bgtRoiCell(c, py){
  var neutral=!c||!c.measured;
  var pyNeutral=!py||!py.measured;
  var variance=(!neutral&&!pyNeutral)?(c.pct-py.pct):null;
  var tone=variance==null?(neutral?'':(c.misses===0?' pos':' neg')):(variance>=0?' pos':' neg');
  return '<div class="bgt-monthly-cell bgt-trio-cell"><div class="bgt-trio">'
    +bgtValueRow(neutral?'-':c.pct+'%', 'bgt-trio-act'+tone, '', '')
    +bgtValueRow(pyNeutral?'-':py.pct+'%', '', 'bgt-row-py', (!neutral&&!pyNeutral)?bgtMove(c.pct, py.pct, 'over'):'')
    +bgtValueRow(neutral?'-':(c.beats+' / '+c.misses), '', '', '')
    +'</div></div>';
}

/* YTD Budget decision totals (financial cutoff = latest P&L month) */
function computeBudgetYearTotals(venue, year){
  var ytDjBudget=0, ytDjSpend=0, hasDjBudget=false;
  var ytASales=0, ytALive=0, ytBSales=0, ytBLive=0;
  var hasActual=false;
  var lastActualMm=getBgtLastActualMonth(venue,year);
  var djCut=getDjYtdCutoff(year);
  for(var mi=1;mi<=12;mi++){
    var mm=padMm(mi);
    var budget=getMonthlyBudget(venue,year,mm);
    var spend=(monthAgg(mm).tFee)||0;
    if(mi<=djCut){
      if(budget!=null){ hasDjBudget=true; ytDjBudget+=budget; }
      ytDjSpend+=spend;
    }
  }
  for(var mi2=1;mi2<=12;mi2++){
    if(!lastActualMm||mi2>lastActualMm) break;
    var mm2=padMm(mi2);
    var aS=getBgtActual(venue,year,mm2,'sales');
    var aL=getBgtActual(venue,year,mm2,'live');
    var bS=getBgtPlan(venue,year,mm2,'sales');
    var bL=getBgtPlan(venue,year,mm2,'live');
    if(aS!=null){ ytASales+=aS; hasActual=true; }
    if(aL!=null){ ytALive+=aL; hasActual=true; }
    if(bS!=null) ytBSales+=bS;
    if(bL!=null) ytBLive+=bL;
  }
  var aPct=pctLive(ytASales,ytALive);
  var bPct=pctLive(ytBSales,ytBLive);
  return {
    djSpend:ytDjSpend,
    djBudget:hasDjBudget?ytDjBudget:null,
    djVar:hasDjBudget?(ytDjBudget-ytDjSpend):null,
    salesActual:hasActual?ytASales:null,
    salesBudget:lastActualMm?ytBSales:null,
    liveActual:hasActual?ytALive:null,
    liveBudget:lastActualMm?ytBLive:null,
    liveVar:hasActual?(ytBLive-ytALive):null,
    marginActual:aPct,
    marginBudget:bPct,
    marginVarPp:(aPct!=null&&bPct!=null)?Math.round((aPct-bPct)*10)/10:null,
    lastActualMm:lastActualMm||null,
    djCutoffMm:djCut
  };
}
function renderBudgetKpiStrip(t){
  var el=document.getElementById('budgetKPIs');
  if(!el) return;
  el.innerHTML='';
  el.style.display='none';
}

function bgtToday(){
  return (typeof miamiToday==='function')?miamiToday():String(typeof TODAY!=='undefined'?TODAY:'');
}
/* Open fiscal month is month-to-date through today. Prior year stops on the same weekday. */
function bgtPeriodCutoff(year, mm){
  var today=bgtToday();
  if(!today||typeof fiscalInfoForDate!=='function'||typeof datesInFiscalPeriod!=='function') return {mode:'full'};
  var info=fiscalInfoForDate(today);
  var mi=fiscalMonthIndexFromMm(mm);
  var y=+year;
  if(y>info.year||(y===info.year&&mi>info.monthIndex)) return {mode:'future'};
  if(y<info.year||mi<info.monthIndex) return {mode:'full'};
  var dates=datesInFiscalPeriod(y, mi);
  var pyDates=datesInFiscalPeriod(y-1, mi);
  var idx=dates.indexOf(today);
  if(idx<0){
    if(dates.length&&today<dates[0]) return {mode:'future'};
    idx=Math.max(0, dates.length-1);
  }
  return {
    mode:'mtd',
    through:dates[idx],
    pyThrough:pyDates[Math.min(idx, Math.max(0, pyDates.length-1))]||dates[idx],
    days:idx+1,
    total:dates.length||1
  };
}
/* Calendar bottle service for one fiscal month: actuals and targets. through caps an open month. */
function bgtMonthBottle(venue, year, mm, through){
  var shows=SCHED.filter(function(r){
    return (r.v||r.venue)===venue && r.d && r._s!=='empty' && inFiscalMonthFilter(r, year, mm);
  });
  var actual=0, target=0, hasA=false, hasT=false, kept=0;
  shows.forEach(function(r){
    if(through&&String(r.d)>String(through)) return;
    kept++;
    if(r.bs_a!=null){ actual+=+r.bs_a||0; hasA=true; }
    var tgt=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m};
    var bsT=(tgt&&tgt.bs_m!=null)?+tgt.bs_m:(r.bs_m!=null?+r.bs_m:null);
    if(bsT!=null){ target+=bsT; hasT=true; }
  });
  if(!shows.length&&!through){
    var h=hs(venue,year,mm);
    if(h&&h.tBS){ actual=h.tBS; hasA=true; }
  }
  if(through&&!kept) return {actual:null, target:null};
  return {actual:hasA?Math.round(actual):null, target:hasT?Math.round(target):null};
}
function bgtShowHasPlayed(r){
  if(!r||!r.d) return false;
  var today=(typeof miamiToday==='function')?miamiToday():(typeof TODAY!=='undefined'?TODAY:'');
  return !!(today && String(r.d)<=String(today));
}
function bgtMonthGuest(venue, year, mm, through){
  var shows=SCHED.filter(function(r){
    return (r.v||r.venue)===venue && r.d && r._s!=='empty' && inFiscalMonthFilter(r, year, mm);
  });
  var played=0, forecast=0, hasP=false, hasF=false, kept=0;
  shows.forEach(function(r){
    if(through&&String(r.d)>String(through)) return;
    kept++;
    var f=+(r.cost||r.fee)||0;
    if(!(f>0)) return;
    var playedNight=through?String(r.d)<=String(through):bgtShowHasPlayed(r);
    if(playedNight){ played+=f; hasP=true; }
    else { forecast+=f; hasF=true; }
  });
  if(!shows.length&&!through){
    var p=monthPerf(venue, year, mm);
    if(p.tFee!=null){ played=+p.tFee; hasP=true; }
  }
  if(through&&!kept){
    var g0=(typeof calGuestDjBudget==='function')?calGuestDjBudget(venue, year, mm):null;
    return {actual:null, forecast:null, target:g0&&g0.amount!=null?Math.round(+g0.amount):null};
  }
  var g=(typeof calGuestDjBudget==='function')?calGuestDjBudget(venue, year, mm):null;
  var target=g?g.amount:(typeof getMonthlyBudget==='function'?getMonthlyBudget(venue, year, mm):null);
  return {
    actual:hasP?Math.round(played):null,
    forecast:hasF?Math.round(forecast):null,
    target:target!=null?Math.round(+target):null
  };
}
/* Every Guest DJ fee in the month: played plus still scheduled. */
function bgtGuestAllFees(g){
  if(!g||(g.actual==null&&g.forecast==null)) return null;
  return (+g.actual||0)+(+g.forecast||0);
}
function bgtGuestMargin(guest, bs){
  if(guest==null||bs==null||!(+bs>0)) return null;
  return Math.round(+guest/+bs*1000)/10;
}
function bgtMove(actual, base, favorableWhen){
  if(actual==null||base==null||isNaN(+actual)||isNaN(+base)||!(Math.abs(+base)>0)||+actual===+base) return '';
  var higher=+actual>+base;
  var good=favorableWhen==='under'?+actual<+base:+actual>+base;
  var pct=Math.abs(Math.round((+actual-+base)/Math.abs(+base)*1000)/10);
  var pctTxt=(pct%1?pct:Math.round(pct))+'%';
  return '<em class="bgt-delta '+(good?'good':'bad')+'"><i class="bgt-arr '+(higher?'up':'dn')+'"></i>'+pctTxt+'</em>';
}
function bgtMoney1(n){
  if(n==null||isNaN(+n)) return '-';
  var a=Math.abs(+n), s=+n<0?'-':'';
  if(a>=1e6) return s+'$'+(a/1e6).toFixed(1)+'M';
  if(a>=1000) return s+'$'+(a/1000).toFixed(1)+'K';
  return s+'$'+Math.round(a);
}
function bgtValueRow(value, cls, rowCls, arrow){
  return '<div class="bgt-trio-row'+(rowCls?' '+rowCls:'')+'"><b class="'+(cls||'')+'">'+value+(arrow||'')+'</b></div>';
}
function bgtLabelCell(title, sub, lines){
  var h='<div class="bgt-monthly-cell bgt-monthly-label"><b>'+title+'</b>';
  if(sub) h+='<span>'+sub+'</span>';
  h+='<div class="bgt-legend">';
  (lines||[]).forEach(function(line){
    h+='<div class="bgt-legend-row'+(line.cls?' '+line.cls:'')+'">'+line.t+'</div>';
  });
  h+='</div></div>';
  return h;
}
function bgtCompareLines(kind){
  if(kind==='year') return [{t:String(bgtYear)},{t:'Target',cls:'bgt-row-tgt'},{t:String(+bgtYear-1),cls:'bgt-row-py'}];
  if(kind==='perf') return [{t:String(bgtYear),cls:'bgt-row-tgt'},{t:String(+bgtYear-1),cls:'bgt-row-py'}];
  return [{t:'Act'},{t:'Target',cls:'bgt-row-tgt'},{t:'Prior year',cls:'bgt-row-py'}];
}
/* noAct: the Guest DJ Performance table shows only this year's target and last year. */
function bgtCompareCell(actual, target, prior, favorableWhen, forecast, kind, noAct){
  var fmt=kind==='pct'?function(v){ return v==null?'-':(+v).toFixed(1)+'%'; }:function(v){ return bgtMoney1(v); };
  var basis=target!=null?target:prior;
  var variance=(actual!=null&&basis!=null)?(favorableWhen==='under'?(basis-actual):(actual-basis)):null;
  var tone=variance==null?'':(variance>=0?' pos':' neg');
  return '<div class="bgt-monthly-cell bgt-trio-cell"><div class="bgt-trio">'
    +(noAct?'':bgtValueRow(fmt(actual), 'bgt-trio-act'+tone, '', ''))
    +bgtValueRow(fmt(target), '', 'bgt-row-tgt', bgtMove(actual, target, favorableWhen))
    +bgtValueRow(fmt(prior), '', 'bgt-row-py', bgtMove(actual, prior, favorableWhen))
    +'</div></div>';
}
/* Four lines: this year's Budget and actual, last year's Budget and actual. */
function bgtCompare4Lines(){
  return [{t:String(bgtYear)},{t:bgtYear+' Budget',cls:'bgt-row-tgt'},{t:String(+bgtYear-1),cls:'bgt-row-py'},{t:(+bgtYear-1)+' Budget',cls:'bgt-row-pyb'}];
}
function bgtCompare4Cell(b, a, pb, pa, favorableWhen){
  var variance=(a!=null&&b!=null)?(favorableWhen==='under'?(b-a):(a-b)):null;
  var tone=variance==null?'':(variance>=0?' pos':' neg');
  return '<div class="bgt-monthly-cell bgt-trio-cell"><div class="bgt-trio">'
    +bgtValueRow(bgtMoney1(a), 'bgt-trio-act'+tone, '', bgtMove(a, b, favorableWhen))
    +bgtValueRow(bgtMoney1(b), '', 'bgt-row-tgt', '')
    +bgtValueRow(bgtMoney1(pa), '', 'bgt-row-py', bgtMove(pa, pb, favorableWhen))
    +bgtValueRow(bgtMoney1(pb), '', 'bgt-row-pyb', '')
    +'</div></div>';
}
function bgtMarginPyCell(actual, prior){
  var variance=(actual!=null&&prior!=null)?Math.round((actual-prior)*10)/10:null;
  var tone=variance==null?'':(variance<=0?' pos':' neg');
  var gap=variance==null?'-':((variance>0?'+':'')+variance.toFixed(1)+' pp');
  return '<div class="bgt-monthly-cell bgt-trio-cell"><div class="bgt-trio">'
    +bgtValueRow(actual!=null?(+actual).toFixed(1)+'%':'-', 'bgt-trio-act'+tone, '', '')
    +bgtValueRow(prior!=null?(+prior).toFixed(1)+'%':'-', '', 'bgt-row-py', bgtMove(actual, prior, 'under'))
    +bgtValueRow(gap, tone?'bgt-trio-act'+tone:'', '', '')
    +'</div></div>';
}

/* Table 1: Bottle Service and Guest DJ. The open month and the total stop at today. */
function renderBudgetFinancialTable(){
  var host=document.getElementById('budgetTopLine');
  if(!host) return;
  var pyYear=+bgtYear-1;
  var openNote='';
  var h='<div class="bgt-monthly"><div class="bgt-monthly-hd bgt-hd-center"><b>GUEST DJ PERFORMANCE</b>';
  h+='</div>';
  h+='<div class="bgt-monthly-grid">'+bgtMonthCellHeader();

  var bsA=0, bsT=0, bsP=0, hasBsA=false, hasBsT=false, hasBsP=false;
  var bsTP=0, hasBsTP=false, gTP=0, hasGTP=false;
  var gA=0, gT=0, gP=0, gF=0, hasGA=false, hasGT=false, hasGP=false, hasGF=false;
  var gPAll=0, hasGPAll=false, gAAll=0, hasGAAll=false;
  var months=[];
  for(var mi=1;mi<=12;mi++){
    var mm=padMm(mi);
    var cut=bgtPeriodCutoff(bgtYear, mm);
    var through=cut.mode==='mtd'?cut.through:null;
    var pyThrough=cut.mode==='mtd'?cut.pyThrough:null;
    var bs=bgtMonthBottle(bgtVenue,bgtYear,mm,through);
    var bsPy=bgtMonthBottle(bgtVenue,pyYear,mm,pyThrough);
    var guest=bgtMonthGuest(bgtVenue,bgtYear,mm,through);
    var guestPy=bgtMonthGuest(bgtVenue,pyYear,mm,pyThrough);
    /* Guest DJ row uses the whole calendar for the month (played and still scheduled), not year-to-date. Margin keeps played-only above. */
    var guestAll=bgtMonthGuest(bgtVenue,bgtYear,mm,null);
    var guestPyAll=bgtMonthGuest(bgtVenue,pyYear,mm,null);
    var gAllFees=bgtGuestAllFees(guestAll), gPyAllFees=bgtGuestAllFees(guestPyAll);
    if(cut.mode==='mtd'&&guest.target!=null&&cut.total) guest.target=Math.round(guest.target*cut.days/cut.total);
    if(cut.mode==='mtd'&&!openNote){
      var dayName=function(ds){ var d=_parseYmd(ds); return MNS[d.getMonth()]+' '+d.getDate(); };
      openNote='Through '+dayName(through)+' · prior year through '+dayName(pyThrough);
    }
    /* The Total column is the sum of every period, including months still ahead. */
    var inTotal=true;
    if(inTotal&&bs.actual!=null){ bsA+=bs.actual; hasBsA=true; }
    if(inTotal&&bs.target!=null){ bsT+=bs.target; hasBsT=true; }
    if(inTotal&&bsPy.actual!=null){ bsP+=bsPy.actual; hasBsP=true; }
    if(inTotal&&bsPy.target!=null){ bsTP+=bsPy.target; hasBsTP=true; }
    if(inTotal&&guestPyAll.target!=null){ gTP+=guestPyAll.target; hasGTP=true; }
    if(inTotal&&guest.actual!=null){ gA+=guest.actual; hasGA=true; }
    if(inTotal&&guest.forecast!=null){ gF+=guest.forecast; hasGF=true; }
    if(inTotal&&guestAll.target!=null){ gT+=guestAll.target; hasGT=true; }
    if(inTotal&&guestPy.actual!=null){ gP+=guestPy.actual; hasGP=true; }
    if(inTotal&&gPyAllFees!=null){ gPAll+=gPyAllFees; hasGPAll=true; }
    if(inTotal&&gAllFees!=null){ gAAll+=gAllFees; hasGAAll=true; }
    months.push({bs:bs, bsPy:bsPy, guest:guest, guestPy:guestPy, guestAll:guestAll, guestPyAll:guestPyAll, gPyAllFees:gPyAllFees, mm:mm, cut:cut, inTotal:inTotal});
  }
  if(openNote){
    h=h.replace('GUEST DJ PERFORMANCE</b>','GUEST DJ PERFORMANCE</b><span>'+openNote+'</span>');
  }

  /* Budget = the BS Target of each night. The year row = Toast actual. */
  h+=bgtLabelCell('Bottle Service Sales', 'Budget = BS target · open month through today', bgtCompare4Lines());
  months.forEach(function(row){
    h+=bgtCompare4Cell(row.bs.target, row.bs.actual, row.bsPy.target, row.bsPy.actual, 'over');
  });
  h+=bgtCompare4Cell(hasBsT?bsT:null, hasBsA?bsA:null, hasBsTP?bsTP:null, hasBsP?bsP:null, 'over');

  /* Budget = the Guest DJ budget. The year row = the Guest DJ calendar (played and scheduled). */
  h+=bgtLabelCell('Guest DJ', 'Budget vs Guest DJ calendar, played and scheduled', bgtCompare4Lines());
  months.forEach(function(row){
    h+=bgtCompare4Cell(row.guestAll.target, bgtGuestAllFees(row.guestAll), row.guestPyAll.target, row.gPyAllFees, 'under');
  });
  h+=bgtCompare4Cell(hasGT?gT:null, hasGAAll?gAAll:null, hasGTP?gTP:null, hasGPAll?gPAll:null, 'under');

  h+=bgtLabelCell('Margin', 'Played Guest DJ / Bottle Service', [{t:String(bgtYear)},{t:String(pyYear),cls:'bgt-row-py'},{t:'vs '+pyYear}]);
  months.forEach(function(row){
    h+=bgtMarginPyCell(bgtGuestMargin(row.guest.actual, row.bs.actual), bgtGuestMargin(row.guestPy.actual, row.bsPy.actual));
  });
  h+=bgtMarginPyCell(bgtGuestMargin(hasGA?gA:null, hasBsA?bsA:null), bgtGuestMargin(hasGP?gP:null, hasBsP?bsP:null));

  h+=bgtLabelCell('ROI Beat &amp; Miss', 'Open month through today', [{t:String(bgtYear)},{t:String(pyYear),cls:'bgt-row-py'},{t:'Beat'}]);
  var totRoi={beats:0,misses:0,measured:0,pct:null};
  var totPy={beats:0,misses:0,measured:0,pct:null};
  months.forEach(function(row){
    var through=row.cut.mode==='mtd'?row.cut.through:null;
    var pyThrough=row.cut.mode==='mtd'?row.cut.pyThrough:null;
    var rc=bgtRoiCompletion(bgtVenue,bgtYear,row.mm,through);
    var py=bgtRoiCompletion(bgtVenue,pyYear,row.mm,pyThrough);
    if(row.inTotal){
      totRoi.beats+=rc.beats; totRoi.misses+=rc.misses; totRoi.measured+=rc.measured;
      totPy.beats+=py.beats; totPy.misses+=py.misses; totPy.measured+=py.measured;
    }
    h+=bgtRoiCell(rc, py);
  });
  totRoi.pct=totRoi.measured?Math.round(totRoi.beats/totRoi.measured*100):null;
  totPy.pct=totPy.measured?Math.round(totPy.beats/totPy.measured*100):null;
  h+=bgtRoiCell(totRoi, totPy);

  h+='</div></div>';
  h+=renderBudgetPnlTable();
  host.innerHTML=h;
}

function bgtNumOrNull(v){
  if(v==null||v==='') return null;
  var n=+v;
  return isNaN(n)?null:n;
}
function bgtMarginOf(live, sales){
  if(live==null||sales==null||!(+sales>0)) return null;
  return Math.round(+live/+sales*1000)/10;
}
function renderBudgetPnlTable(){
  var pyYear=+bgtYear-1;
  var h='<div class="bgt-monthly" style="margin-top:14px"><div class="bgt-monthly-hd bgt-hd-center"><b>LIVE ENTERTAINMENT</b><span class="bgt-pnl-note"></span></div>';
  h+='<div class="bgt-monthly-grid">'+bgtMonthCellHeader();
  var rows=[
    {key:'sales', label:'Total Sales', sub:'Higher than target is better', fav:'over'},
    {key:'live', label:'Total Live Entertainment', sub:'GL 6750 · lower than target is better', fav:'under'},
    {key:'margin', label:'Margin', sub:'Live entertainment / total sales', fav:'under', pct:true}
  ];
  var months=[];
  for(var mi=1;mi<=12;mi++){
    var mm=padMm(mi);
    var nowS=bgtNumOrNull(getBgtActual(bgtVenue,bgtYear,mm,'sales'));
    var nowL=bgtNumOrNull(getBgtActual(bgtVenue,bgtYear,mm,'live'));
    var pyS=bgtNumOrNull(getBgtActual(bgtVenue,pyYear,mm,'sales'));
    var pyL=bgtNumOrNull(getBgtActual(bgtVenue,pyYear,mm,'live'));
    var tgS=bgtNumOrNull(getBgtPlan(bgtVenue,bgtYear,mm,'sales'));
    var tgL=bgtNumOrNull(getBgtPlan(bgtVenue,bgtYear,mm,'live'));
    var hasNow=nowS!=null||nowL!=null;
    months.push({
      hasNow:hasNow,
      sales:nowS, live:nowL, margin:bgtMarginOf(nowL, nowS),
      salesT:tgS, liveT:tgL, marginT:bgtMarginOf(tgL, tgS),
      salesP:pyS, liveP:pyL, marginP:bgtMarginOf(pyL, pyS)
    });
  }
  var lastActual=0;
  months.forEach(function(row, i){ if(row.hasNow) lastActual=i; });
  if(lastActual||months[0].hasNow) h=h.replace('class="bgt-pnl-note"></span>','class="bgt-pnl-note">Actuals through '+MNS[lastActual]+'</span>');
  rows.forEach(function(spec){
    var aSum=0, tSum=0, pSum=0, hasA=false, hasT=false, hasP=false;
    var aN=0, tN=0, sN=0, lN=0, tsN=0, tlN=0, psN=0, plN=0;
    var aS=0, aL=0, tS=0, tL=0, pS=0, pL=0;
    h+=bgtLabelCell(spec.label, spec.sub, bgtCompareLines('perf'));
    months.forEach(function(row){
      var actual=row[spec.key], target=row[spec.key+'T'], prior=row[spec.key+'P'];
      h+=bgtCompareCell(actual, target, prior, spec.fav, null, spec.pct?'pct':'year', true);
      /* Total is the sum of every period: this year's target and last year's full year. */
      if(spec.key==='margin'){
        if(row.sales!=null){ aS+=row.sales; sN++; }
        if(row.live!=null){ aL+=row.live; lN++; }
        if(row.salesT!=null){ tS+=row.salesT; tsN++; }
        if(row.liveT!=null){ tL+=row.liveT; tlN++; }
        if(row.salesP!=null){ pS+=row.salesP; psN++; }
        if(row.liveP!=null){ pL+=row.liveP; plN++; }
      }else{
        if(row.hasNow&&actual!=null){ aSum+=actual; hasA=true; aN++; }
        if(target!=null){ tSum+=target; hasT=true; tN++; }
        if(prior!=null){ pSum+=prior; hasP=true; }
      }
    });
    if(spec.key==='margin'){
      h+=bgtCompareCell(bgtMarginOf(lN?aL:null, sN?aS:null), bgtMarginOf(tlN?tL:null, tsN?tS:null), bgtMarginOf(plN?pL:null, psN?pS:null), 'under', null, 'pct', true);
    }else{
      h+=bgtCompareCell(hasA?Math.round(aSum):null, hasT?Math.round(tSum):null, hasP?Math.round(pSum):null, spec.fav, null, 'year', true);
    }
  });
  h+='</div></div>';
  return h;
}

function bgtOtherCategoryMonthTotal(venue, year, mm, catIds){
  var prefix=venue+'|'+year+'|'+mm+'|';
  var total=0, found=false;
  Object.keys(acctOthersData||{}).forEach(function(k){
    if(k.indexOf(prefix)!==0) return;
    var cat=k.slice(k.lastIndexOf('|')+1);
    if(catIds.indexOf(cat)<0) return;
    var row=acctOthersData[k]||{};
    if(row.cost!=null&&!isNaN(+row.cost)){ total+=+row.cost; found=true; }
  });
  return found?Math.round(total):0;
}

/* Table 2: entertainment spend. Each category is a Resident DJ Calendar column for this location.
   Guest DJ comes from the Guest DJ Calendar. */
function bgtOpenResident(){
  if(typeof residentSetVenue==='function') residentSetVenue(bgtVenue);
  setView('resident');
}
function bgtOtherExpenseRows(venue, year){
  if(String(year)!=='2027') return null;
  var book=OTHER_EXPENSE_BUDGET_2027[venue];
  if(!book) return null;
  return Object.keys(book).map(function(label){
    return {label:label, sub:'2027 budget', months:book[label]};
  });
}
/* Actual spend for one Budget category: the Resident DJ Calendar columns that feed it. */
function bgtResidentCatActual(venue, year, mm, cols, matchFn){
  var sum=0;
  if(typeof residentMonthTotal!=='function'||!matchFn) return 0;
  cols.forEach(function(col){ if(matchFn(col)) sum+=+residentMonthTotal(venue, year, mm, col.id)||0; });
  return Math.round(sum);
}
/* Target (yellow) over Actual. Over target is the bad direction for spend. */
function bgtSpendCell(target, actual){
  var t=target?Math.round(target):null, a=actual?Math.round(actual):null;
  var tone=(t!=null&&a!=null)?(a<=t?' pos':' neg'):'';
  return '<div class="bgt-monthly-cell bgt-trio-cell"><div class="bgt-trio">'
    +bgtValueRow(t!=null?$k(t):'-', '', 'bgt-row-tgt', '')
    +bgtValueRow(a!=null?$k(a):'-', 'bgt-trio-act'+tone, '', '')
    +'</div></div>';
}
function renderBudgetGuestDjTable(){
  var host=document.getElementById('budgetGuestDjTable');
  if(!host) return;
  var venue=bgtVenue, year=bgtYear;
  var expenseRows=bgtOtherExpenseRows(venue, year);
  var cols=(typeof residentCols==='function')?residentCols(venue):[];
  var mms=[]; for(var i=1;i<=12;i++) mms.push(padMm(i));
  var cats=[];
  if(expenseRows){
    expenseRows.forEach(function(row){
      var fn=(typeof RESIDENT_BUDGET_MATCH!=='undefined')?RESIDENT_BUDGET_MATCH[row.label]:null;
      cats.push({
        label:row.label,
        t:mms.map(function(mm){ return +(row.months[mm]||0); }),
        a:mms.map(function(mm){ return bgtResidentCatActual(venue, year, mm, cols, fn); })
      });
    });
    /* Resident columns without a Budget line still count toward actual spend. */
    cols.forEach(function(col){
      if(typeof residentBudgetCat==='function' && residentBudgetCat(expenseRows, col)) return;
      var a=mms.map(function(mm){ return Math.round(+residentMonthTotal(venue, year, mm, col.id)||0); });
      if(a.some(function(v){ return v>0; })) cats.push({label:col.label, t:null, a:a});
    });
  }else{
    cols.forEach(function(col){
      cats.push({label:col.label, t:null, a:mms.map(function(mm){ return Math.round(+residentMonthTotal(venue, year, mm, col.id)||0); })});
    });
  }
  /* Guest DJ: target from the calendar budget, actual from the Guest DJ Calendar (same as the table above). */
  var gT=[], gA=[];
  mms.forEach(function(mm){
    var b=(typeof calGuestDjBudget==='function')?calGuestDjBudget(venue, year, mm):null;
    gT.push(b&&b.amount!=null?Math.round(+b.amount):0);
    var cut=bgtPeriodCutoff(year, mm);
    var g=bgtMonthGuest(venue, year, mm, cut.mode==='mtd'?cut.through:null);
    gA.push(g&&g.actual!=null?Math.round(+g.actual):0);
  });
  var tT=[], tA=[];
  mms.forEach(function(mm, mi){
    var t=gT[mi], a=gA[mi];
    cats.forEach(function(c){ if(c.t) t+=c.t[mi]||0; a+=c.a[mi]||0; });
    if(!expenseRows){
      var plan=bgtNumOrNull(getBgtPlan(venue, year, mm, 'live'));
      t=plan!=null?Math.round(plan):0;
    }
    tT.push(t); tA.push(a);
  });
  function sum(v){ return v.reduce(function(s,x){ return s+(x||0); }, 0); }
  var h='<div class="bgt-monthly"><div class="bgt-monthly-hd">Entertainment Spend by Category <span>Target and actual · Guest DJ from the Guest DJ Calendar, other categories from the Resident DJ Calendar</span>'
    +'<button type="button" class="bgt-cat-add" onclick="bgtOpenResident()">Open Resident DJ Calendar</button></div>';
  h+='<div class="bgt-monthly-grid">'+bgtMonthCellHeader();
  var lines=[{t:'Target',cls:'bgt-row-tgt'},{t:'Actual'}];
  function addRow(title, sub, t, a, totalCls){
    var tv=t||mms.map(function(){ return 0; });
    h+='<div class="bgt-monthly-cell bgt-monthly-label'+(totalCls?' '+totalCls:'')+'"><b>'+_escHtml(title)+'</b><span>'+sub+'</span><div class="bgt-legend">'
      +lines.map(function(l){ return '<div class="bgt-legend-row'+(l.cls?' '+l.cls:'')+'">'+l.t+'</div>'; }).join('')+'</div></div>';
    mms.forEach(function(mm, mi){ h+=bgtSpendCell(tv[mi], a[mi]); });
    h+=bgtSpendCell(sum(tv), sum(a));
  }
  cats.forEach(function(c){ addRow(c.label, c.t?'Budget vs Resident DJ Calendar':'Resident DJ Calendar', c.t, c.a); });
  addRow('Guest DJ', 'Guest DJ Calendar', gT, gA);
  addRow('Total', 'Guest DJ + all categories', tT, tA, 'bgt-total-label');
  h+='</div></div>';
  host.innerHTML=h;
}

/* Table 3: Fixed 2025 vs 2026 performance comparison */
function renderBudgetYoYCompare(){
  var host=document.getElementById('budgetYoYCompare');
  if(!host) return;
  var calendarCut=miamiMonthNum();
  var financialCut=getBgtLastActualMonth(bgtVenue,2026)||calendarCut;

  function oneMonth(year,mi){
    var mm=padMm(mi);
    var p=monthPerf(bgtVenue,year,mm);
    var sales=getBgtActual(bgtVenue,year,mm,'sales');
    var live=getBgtActual(bgtVenue,year,mm,'live');
    return {sales:sales,bs:p.tBS,fee:p.tFee,margin:pctLive(sales,live)};
  }
  function aggregate(year){
    var bs=0,fee=0,hasBS=false,hasFee=false,sales=0,live=0,hasFin=false;
    for(var mi=1;mi<=calendarCut;mi++){
      var p=monthPerf(bgtVenue,year,padMm(mi));
      if(p.tBS!=null){bs+=p.tBS;hasBS=true;}
      if(p.tFee!=null){fee+=p.tFee;hasFee=true;}
    }
    for(var fi=1;fi<=financialCut;fi++){
      var mm=padMm(fi);
      var s=getBgtActual(bgtVenue,year,mm,'sales'),l=getBgtActual(bgtVenue,year,mm,'live');
      if(s!=null){sales+=s;hasFin=true;}
      if(l!=null) live+=l;
    }
    return {
      sales:hasFin?sales:null,
      bs:hasBS?bs:null,
      fee:hasFee?fee:null,
      margin:hasFin?pctLive(sales,live):null
    };
  }
  function money(v){return v!=null?$k(v):'-';}
  function pct(v){return v!=null?v+'%':'-';}
  function deltaMoney(v){return v!=null?$mv(v):'-';}
  function delta(v,suffix){return v!=null?(v>0?'+':'')+v+suffix:'-';}
  function tone(v,positiveGood){
    if(v==null||v===0) return '';
    return ((positiveGood&&v>0)||(!positiveGood&&v<0))?' bgt-good':' bgt-bad';
  }
  function td(value,formatter,cls){return '<td class="'+(cls||'')+'">'+formatter(value)+'</td>';}
  function row(label,p25,p26,isYtd){
    var dSales=p25.sales!=null&&p26.sales!=null?p26.sales-p25.sales:null;
    var dBS=p25.bs!=null&&p26.bs!=null?p26.bs-p25.bs:null;
    var dFee=p25.fee!=null&&p26.fee!=null?p26.fee-p25.fee:null;
    var dMargin=p25.margin!=null&&p26.margin!=null?Math.round((p26.margin-p25.margin)*10)/10:null;
    var h='<tr'+(isYtd?' class="bgt-perf-ytd"':'')+'><td>'+label+'</td>';
    h+=td(p25.sales,money)+td(p25.bs,money)+td(p25.fee,money)+td(p25.margin,pct);
    h+=td(p26.sales,money,tone(dSales,true))+td(p26.bs,money,tone(dBS,true))+td(p26.fee,money,tone(dFee,false))+td(p26.margin,pct,tone(dMargin,false));
    h+=td(dSales,deltaMoney,tone(dSales,true))+td(dBS,deltaMoney,tone(dBS,true));
    h+=td(dFee,deltaMoney,tone(dFee,false))+td(dMargin,function(v){return delta(v,' pp');},tone(dMargin,false));
    return h+'</tr>';
  }

  var y25=aggregate(2025), y26=aggregate(2026);
  var cards=[
    {lbl:'Total Sales',a:y25.sales,b:y26.sales,goodUp:true},
    {lbl:'Bottle Service',a:y25.bs,b:y26.bs,goodUp:true},
    {lbl:'DJ Fees',a:y25.fee,b:y26.fee,goodUp:false},
    {lbl:'Live Ent Margin',a:y25.margin,b:y26.margin,pct:true,goodUp:false}
  ];
  var strip='<div class="bgt-yoy-strip">';
  cards.forEach(function(c){
    var d=(c.a!=null&&c.b!=null)?(c.pct?Math.round((c.b-c.a)*10)/10:(c.b-c.a)):null;
    var cls=d==null?'':(((c.goodUp&&d>0)||(!c.goodUp&&d<0))?'bgt-good':(d===0?'':'bgt-bad'));
    strip+='<div class="bgt-yoy-card"><div class="bgt-yoy-l">'+c.lbl+'</div>';
    strip+='<div class="bgt-yoy-row"><span>2025</span><b>'+(c.pct?pct(c.a):money(c.a))+'</b></div>';
    strip+='<div class="bgt-yoy-row"><span>2026</span><b>'+(c.pct?pct(c.b):money(c.b))+'</b></div>';
    strip+='<div class="bgt-yoy-delta '+cls+'">'+(d==null?'-':(c.pct?delta(d,' pp'):deltaMoney(d)))+'</div></div>';
  });
  strip+='</div>';

  var h='<div class="bgt-monthly"><div class="bgt-monthly-hd">2025 vs 2026 Performance'
    +'<span>Total Sales ? Bottle Service ? DJ Fees ? Live Ent Margin  -  YTD BS/fees through '+MNS[calendarCut-1]+' ? P&L through '+MNS[financialCut-1]+'</span></div>';
  h+=strip;
  h+='<div class="bgt-perf-scroll"><table class="bgt-perf"><thead>'
    +'<tr><th rowspan="2">Period</th><th colspan="4" class="bgt-perf-group bgt-perf-2025">2025 Actual</th>'
    +'<th colspan="4" class="bgt-perf-group bgt-perf-2026">2026 Actual</th>'
    +'<th colspan="4" class="bgt-perf-group bgt-perf-var">2026 vs 2025</th></tr>'
    +'<tr><th>Total Sales</th><th>BS</th><th>DJ Fees</th><th>Live E %</th>'
    +'<th>Total Sales</th><th>BS</th><th>DJ Fees</th><th>Live E %</th>'
    +'<th>&#916; Sales</th><th>&#916; BS</th><th>&#916; Fees</th><th>&#916; Margin</th></tr></thead><tbody>';
  for(var mi=1;mi<=12;mi++) h+=row(MNS[mi-1],oneMonth(2025,mi),oneMonth(2026,mi),false);
  h+=row('YTD',y25,y26,true);
  h+='</tbody></table></div></div>';
  host.innerHTML=h;
}
/* Table 4: 2027 Budget Planner — control BS + DJ Fees; margin vs assumed Total Sales */
function suggest2027Budget(venue, mi){
  var mm=padMm(mi);
  var fee25=(monthPerf(venue,2025,mm).tFee)||0;
  var fee26=(monthPerf(venue,2026,mm).tFee)||0;
  var bgt26=getMonthlyBudget(venue,2026,mm);
  var bgt27Existing=getMonthlyBudget(venue,2027,mm);
  return {fee25:fee25||null, fee26:fee26||null, bgt26:bgt26, suggested:null, existing:bgt27Existing};
}
function _bgtTotalSales(venue, year, mm){
  return getBgtActual(venue, year, mm, 'sales');
}
function _bgtLiveEnt(venue, year, mm){
  return getBgtActual(venue, year, mm, 'live');
}
/* Assumed 2027 Total Sales = 2026 P&L actual (not a planner control). */
function _bgtAssumedSales2027(venue, mm){
  var sales26=_bgtTotalSales(venue,2026,mm);
  return sales26!=null?Math.round(sales26):null;
}
function _bgtPlanBs2027(venue, mm){
  var planned=getBgtPlan(venue,2027,mm,'bs');
  if(planned!=null) return planned;
  var bs26=(monthPerf(venue,2026,mm).tBS)||null;
  return bs26!=null?Math.round(bs26):null;
}
/* Reference intensity for target % = Live Entertainment GL ÷ Total Sales. */
function _bgtLiveSalesPct(venue, year, mm){
  return pctLive(_bgtTotalSales(venue,year,mm), _bgtLiveEnt(venue,year,mm));
}

var _bgtPlayMonth = null;
var _bgtPlayTargetMargin = null;
var _bgtPlayTyping = false;
var _bgtPlaySaveTimer = null;
function _bgtPlayMarkTyping(){
  _bgtPlayTyping=true;
  clearTimeout(window._bgtPlayTypingClear);
  window._bgtPlayTypingClear=setTimeout(function(){ _bgtPlayTyping=false; }, 1200);
}
function _bgtPlayYearTotals(venue){
  var yFee=0,yBs=0,ySales=0,yFee26=0,nFee=0,nBs=0,nSales=0;
  for(var yi=1;yi<=12;yi++){
    var ymm=padMm(yi);
    var yf=getMonthlyBudget(venue,2027,ymm);
    var yb=_bgtPlanBs2027(venue,ymm);
    var ys=_bgtAssumedSales2027(venue,ymm);
    var f26=(monthPerf(venue,2026,ymm).tFee)||0;
    if(yf!=null){ yFee+=yf; nFee++; }
    if(yb!=null){ yBs+=yb; nBs++; }
    if(ys!=null){ ySales+=ys; nSales++; }
    yFee26+=f26||0;
  }
  return {yFee:yFee,yBs:yBs,ySales:ySales,yFee26:yFee26,nFee:nFee,nBs:nBs,nSales:nSales};
}
function _bgtPlayYtdHtml(venue){
  var t=_bgtPlayYearTotals(venue);
  var h='<div class="bgt-play-ytd" id="bgtPlayYtd">';
  h+='<div class="bgt-play-metric"><div class="l">2027 Fees Plan</div><div class="v">'+(t.nFee?$k(t.yFee):'-')+'</div><div class="s">'+t.nFee+'/12 months set</div></div>';
  h+='<div class="bgt-play-metric"><div class="l">2027 BS Plan</div><div class="v">'+(t.nBs?$k(t.yBs):'-')+'</div><div class="s">'+t.nBs+'/12 months set</div></div>';
  h+='<div class="bgt-play-metric"><div class="l">Assumed Total Sales</div><div class="v">'+(t.nSales?$k(t.ySales):'-')+'</div><div class="s">Held at 2026 P&amp;L level</div></div>';
  h+='<div class="bgt-play-metric"><div class="l">Fees / Sales margin</div><div class="v">'+(t.ySales>0?((t.yFee/t.ySales*100).toFixed(1)+'%'):'-')+'</div><div class="s">DJ fees \u00f7 assumed Total Sales</div></div>';
  h+='</div>';
  return h;
}
function _bgtPlayOverviewHtml(venue, mi){
  var t=_bgtPlayYearTotals(venue);
  var h='<div class="bgt-play-overview" id="bgtPlayOverview">';
  h+='<div class="bgt-play-overview-hd">2027 plan overview<span>Click a month · margin = Fees \u00f7 assumed Total Sales</span></div>';
  h+='<table class="bgt-play-ov-tbl"><thead><tr>';
  h+='<th>Month</th><th>BS plan</th><th>Fees plan</th><th>Assumed Sales</th><th>Fees/Sales</th><th>Fees vs 2026</th><th>Shows</th>';
  h+='</tr></thead><tbody>';
  for(var om=1;om<=12;om++){
    var omm=padMm(om);
    var oFee=getMonthlyBudget(venue,2027,omm);
    var oBs=_bgtPlanBs2027(venue,omm);
    var oSales=_bgtAssumedSales2027(venue,omm);
    var oFee26=(monthPerf(venue,2026,omm).tFee)||0;
    var oPct=(oSales>0&&oFee!=null)?(oFee/oSales*100).toFixed(1)+'%':'-';
    var oSched=getShows(2027,venue,omm);
    h+='<tr class="'+(om===mi?'bgt-ov-on':'')+'" onclick="_bgtPlayMonth='+om+';renderBudget2027Builder()">';
    h+='<td>'+MNS[om-1]+'</td>';
    h+='<td>'+(oBs!=null?$k(oBs):'-')+'</td>';
    h+='<td>'+(oFee!=null?$k(oFee):'-')+'</td>';
    h+='<td>'+(oSales!=null?$k(oSales):'-')+'</td>';
    h+='<td>'+oPct+'</td>';
    h+='<td>'+(oFee!=null?$kv(oFee-oFee26):'-')+'</td>';
    h+='<td>'+(oSched.length||'-')+'</td>';
    h+='</tr>';
  }
  h+='</tbody><tfoot><tr><td>Year</td><td>'+(t.nBs?$k(t.yBs):'-')+'</td><td>'+(t.nFee?$k(t.yFee):'-')+'</td><td>'+(t.nSales?$k(t.ySales):'-')+'</td><td>'+(t.ySales>0?((t.yFee/t.ySales*100).toFixed(1)+'%'):'-')+'</td><td>'+(t.nFee?$kv(t.yFee-t.yFee26):'-')+'</td><td></td></tr></tfoot></table>';
  h+='</div>';
  return h;
}
function renderBudget2027Builder(){
  var host=document.getElementById('budget2027Builder');
  if(!host) return;
  var venue=bgtVenue;
  if(_bgtPlayMonth==null) _bgtPlayMonth=Math.max(1, Math.min(12, miamiMonthNum()||1));
  var mi=_bgtPlayMonth;
  var mm=padMm(mi);
  var fee25=(monthPerf(venue,2025,mm).tFee)||null;
  var fee26=(monthPerf(venue,2026,mm).tFee)||null;
  var bs25=(monthPerf(venue,2025,mm).tBS)||null;
  var bs26=(monthPerf(venue,2026,mm).tBS)||null;
  var sales25=_bgtTotalSales(venue,2025,mm);
  var sales26=_bgtTotalSales(venue,2026,mm);
  var live25=_bgtLiveEnt(venue,2025,mm);
  var live26=_bgtLiveEnt(venue,2026,mm);
  var bgt26=getMonthlyBudget(venue,2026,mm);
  /* Target % reference = Live Ent GL ÷ Total Sales. */
  var livePct25=_bgtLiveSalesPct(venue,2025,mm);
  var livePct26=_bgtLiveSalesPct(venue,2026,mm);
  var planFee=getMonthlyBudget(venue,2027,mm);
  var planBs=_bgtPlanBs2027(venue,mm);
  var assumedSales=_bgtAssumedSales2027(venue,mm);
  var feeN=planFee==null?null:+planFee;
  var bsN=planBs==null?null:+planBs;
  var feePct=(assumedSales>0&&feeN!=null)?Math.round(feeN/assumedSales*1000)/10:null;
  var vsFee26=(feeN!=null&&fee26!=null)?(feeN-fee26):null;
  var vsBs26=(bsN!=null&&bs26!=null)?(bsN-bs26):null;
  var vsMargin=(feePct!=null&&livePct26!=null)?Math.round((feePct-livePct26)*10)/10:null;

  var h='<div class="bgt-play">';
  h+='<div class="bgt-play-hd">2027 Budget Planner<span>'+venue+' — control BS Sales &amp; DJ Fees · margin assumes Total Sales stays at 2026</span></div>';
  h+='<div class="bgt-play-guide"><b>How to use:</b> Set <b>BS Sales</b> and <b>DJ Fees</b>. <b>Total Sales</b> is held at the 2026 P&amp;L level so you can see the resulting margin (Fees \u00f7 Total Sales). Target % defaults to <b>Live Entertainment \u00f7 Total Sales</b>.</div>';

  h+=_bgtPlayYtdHtml(venue);
  h+=_bgtPlayOverviewHtml(venue, mi);

  h+='<div class="bgt-play-months">';
  for(var m=1;m<=12;m++){
    h+='<button type="button" class="bgt-play-mbtn'+(m===mi?' on':'')+'" onclick="_bgtPlayMonth='+m+';renderBudget2027Builder()">'+MNS[m-1]+'</button>';
  }
  h+='</div>';

  h+='<div class="bgt-play-card">';
  h+='<div class="bgt-play-title">'+MN_FULL[mi-1]+' 2027</div>';
  h+='<div class="bgt-play-hist-years">';
  h+='<div class="bgt-play-year-col">';
  h+='<div class="bgt-play-year-hd">2025</div>';
  h+='<div class="bgt-play-hist-item"><div class="bgt-play-hist-l">Total Sales</div><div class="bgt-play-hist-v">'+(sales25!=null?$k(sales25):'-')+'</div><div class="bgt-play-hist-s">P&amp;L actual</div></div>';
  h+='<div class="bgt-play-hist-item"><div class="bgt-play-hist-l">Live Entertainment</div><div class="bgt-play-hist-v">'+(live25!=null?$k(live25):'-')+'</div><div class="bgt-play-hist-s">GL 6750 · '+(livePct25!=null?livePct25+'% of sales':'-')+'</div></div>';
  h+='<div class="bgt-play-hist-item"><div class="bgt-play-hist-l">BS Sales</div><div class="bgt-play-hist-v">'+(bs25!=null?$k(bs25):'-')+'</div><div class="bgt-play-hist-s">Bottle service actual</div></div>';
  h+='<div class="bgt-play-hist-item"><div class="bgt-play-hist-l">DJ Fees</div><div class="bgt-play-hist-v">'+(fee25!=null?$k(fee25):'-')+'</div><div class="bgt-play-hist-s">Calendar fees</div></div>';
  h+='</div>';
  h+='<div class="bgt-play-year-col">';
  h+='<div class="bgt-play-year-hd">2026</div>';
  h+='<div class="bgt-play-hist-item"><div class="bgt-play-hist-l">Total Sales</div><div class="bgt-play-hist-v">'+(sales26!=null?$k(sales26):'-')+'</div><div class="bgt-play-hist-s">Assumed for 2027 margin</div></div>';
  h+='<div class="bgt-play-hist-item"><div class="bgt-play-hist-l">Live Entertainment</div><div class="bgt-play-hist-v">'+(live26!=null?$k(live26):'-')+'</div><div class="bgt-play-hist-s">GL 6750 · '+(livePct26!=null?livePct26+'% of sales':'-')+'</div></div>';
  h+='<div class="bgt-play-hist-item"><div class="bgt-play-hist-l">BS Sales</div><div class="bgt-play-hist-v">'+(bs26!=null?$k(bs26):'-')+'</div><div class="bgt-play-hist-s">Bottle service actual</div></div>';
  h+='<div class="bgt-play-hist-item"><div class="bgt-play-hist-l">DJ Fees</div><div class="bgt-play-hist-v">'+(fee26!=null?$k(fee26):'-')+'</div><div class="bgt-play-hist-s">Fee budget '+(bgt26!=null?$k(bgt26):'-')+'</div></div>';
  h+='</div>';
  h+='</div>';

  h+='<div class="bgt-play-build-hd">Target BS · Fees · % <span style="font-weight:600;color:var(--ink3);text-transform:none;letter-spacing:0">· Total Sales locked to 2026 ($'+(assumedSales!=null?Math.round(assumedSales).toLocaleString():'—')+')</span></div>';

  var targetMarginShow=_bgtPlayTargetMargin!=null?_bgtPlayTargetMargin:(livePct26!=null?livePct26:'');
  h+='<div class="bgt-play-inputs">';
  h+='<div class="bgt-play-fld"><label>2027 BS Sales ($)</label><input id="bgtPlayBs" type="number" inputmode="decimal" value="'+(bsN!=null?bsN:'')+'" placeholder="e.g. 900000" oninput="on2027PlayInput()"></div>';
  h+='<div class="bgt-play-fld"><label>2027 DJ Fees ($)</label><input id="bgtPlayFees" type="number" inputmode="decimal" value="'+(feeN!=null?feeN:'')+'" placeholder="e.g. 200000" oninput="on2027PlayInput()"></div>';
  h+='<div class="bgt-play-fld"><label>Target Live/Sales (%)</label><input id="bgtPlayTargetMargin" type="number" inputmode="decimal" step="0.1" value="'+targetMarginShow+'" placeholder="from Live Ent \u00f7 Sales" oninput="on2027PlayInput()" title="Defaults to 2026 Live Entertainment \u00f7 Total Sales"></div>';
  h+='</div>';

  h+='<div class="bgt-play-metrics" id="bgtPlayMetrics">';
  h+=_bgtPlayMetricsHtml(feePct, vsFee26, vsBs26, vsMargin, livePct26, assumedSales);
  h+='</div>';

  h+='<div class="bgt-play-actions">';
  h+='<button type="button" onclick="bgtPlayPreset(\'bs26\')">BS = 2026</button>';
  h+='<button type="button" onclick="bgtPlayPreset(\'bs10\')">BS = 2026 +10%</button>';
  h+='<button type="button" onclick="bgtPlayPreset(\'fee26\')">Fees = 2026 actual</button>';
  h+='<button type="button" onclick="bgtPlayPreset(\'matchLive\')">Fees to match 2026 Live/Sales %</button>';
  h+='<button type="button" class="primary" onclick="bgtApplyTargetMargin()">Fees from target %</button>';
  h+='</div>';

  var pyShows=getShows(2026,venue,mm).slice().sort(function(a,b){return (a.d||'').localeCompare(b.d||'');});
  var pyFee=pyShows.reduce(function(s,r){return s+(+r.fee||+r.cost||0);},0);
  var pyBs=pyShows.reduce(function(s,r){return s+(+r.bs_a||0);},0);
  h+='<div class="bgt-play-month-ov bgt-play-py">';
  h+='<div class="bgt-play-month-ov-hd">'+MN_FULL[mi-1]+' 2026 prior-year schedule <span>'+fiscalPeriodShortRange(2026,mi-1)+' · '+pyShows.length+' shows · fees '+$k(pyFee)+' · Total Sales '+(sales26!=null?$k(sales26):'-')+' · BS actual '+$k(pyBs)+'</span></div>';
  if(!pyShows.length){
    h+='<div style="font-size:11px;color:var(--ink3);padding:6px 2px">No performances scheduled in this fiscal month last year.</div>';
  } else {
    h+='<div class="bgt-play-show-row hd"><span>Date</span><span>DJ</span><span>Fee</span><span>BS actual</span><span>Status</span></div>';
    pyShows.forEach(function(r){
      var st=getShowDjStatus(r,r.d)||'\u2014';
      h+='<div class="bgt-play-show-row">';
      h+='<span>'+(r.d||'')+'</span>';
      h+='<span>'+djLabel(r.dj)+'</span>';
      h+='<span>'+$k(r.fee||r.cost)+'</span>';
      h+='<span>'+$k(r.bs_a)+'</span>';
      h+='<span>'+st+'</span>';
      h+='</div>';
    });
    var pyAvgFee=pyShows.length?Math.round(pyFee/pyShows.length):0;
    h+='<div class="bgt-play-py-recap">';
    h+='<div class="bgt-play-py-metric"><div class="l">Total Fees</div><div class="v">'+$k(pyFee)+'</div></div>';
    h+='<div class="bgt-play-py-metric"><div class="l">Total Sales</div><div class="v">'+(sales26!=null?$k(sales26):'-')+'</div></div>';
    h+='<div class="bgt-play-py-metric"><div class="l">Live / Sales</div><div class="v">'+(livePct26!=null?livePct26+'%':'-')+'</div></div>';
    h+='<div class="bgt-play-py-metric"><div class="l">Avg Fee / Show</div><div class="v">'+$k(pyAvgFee)+'</div></div>';
    h+='</div>';
  }
  h+='</div>';

  var monthShows=getShows(2027,venue,mm).slice().sort(function(a,b){return (a.d||'').localeCompare(b.d||'');});
  var monthSchedFee=monthShows.reduce(function(s,r){return s+(+r.fee||+r.cost||0);},0);
  var monthBsT=monthShows.reduce(function(s,r){var t=showTargets(r);return s+(t.bs_m||0);},0);
  h+='<div class="bgt-play-month-ov">';
  h+='<div class="bgt-play-month-ov-hd">'+MN_FULL[mi-1]+' 2027 schedule overview <span>'+fiscalPeriodShortRange(2027,mi-1)+' · '+monthShows.length+' shows · fees '+$k(monthSchedFee)+' · BS tgt '+$k(monthBsT)+(feeN!=null?(' · budget '+$k(feeN)+' · var '+$kv(monthSchedFee-feeN)):'')+'</span></div>';
  if(!monthShows.length){
    h+='<div style="font-size:11px;color:var(--ink3);padding:6px 2px">No performances scheduled in this fiscal month yet.</div>';
  } else {
    h+='<div class="bgt-play-show-row hd"><span>Date</span><span>DJ</span><span>Fee</span><span>BS tgt</span><span>Status</span></div>';
    monthShows.forEach(function(r){
      var tgt=showTargets(r);
      var st=getShowDjStatus(r,r.d)||'Not set';
      h+='<div class="bgt-play-show-row">';
      h+='<span>'+(r.d||'')+'</span>';
      h+='<span>'+djLabel(r.dj)+'</span>';
      h+='<span>'+$k(r.fee||r.cost)+'</span>';
      h+='<span>'+$k(tgt.bs_m)+'</span>';
      h+='<span>'+st+'</span>';
      h+='</div>';
    });
  }
  h+='</div>';

  h+='</div></div>';
  host.innerHTML=h;
}
function _bgtPlayMetricsHtml(feePct, vsFee26, vsBs26, vsMargin, livePct26, assumedSales){
  var h='';
  h+='<div class="bgt-play-metric"><div class="l">Fees / Sales margin</div><div class="v">'+(feePct!=null?feePct+'%':'-')+'</div><div class="s">DJ fees \u00f7 Total Sales (held at '+(assumedSales!=null?$k(assumedSales):'2026')+')</div></div>';
  h+='<div class="bgt-play-metric'+(vsMargin==null?'':(vsMargin<=0?' good':' bad'))+'"><div class="l">vs 2026 Live / Sales %</div><div class="v">'+(vsMargin!=null?((vsMargin>0?'+':'')+vsMargin+' pp'):'-')+'</div><div class="s">2026 Live Ent was '+(livePct26!=null?livePct26+'% of sales':'-')+'</div></div>';
  h+='<div class="bgt-play-metric'+(vsFee26==null?'':(vsFee26<=0?' good':' bad'))+'"><div class="l">Fees vs 2026</div><div class="v">'+(vsFee26!=null?$kv(vsFee26):'-')+'</div><div class="s">Plan \u2212 2026 actual fees</div></div>';
  h+='<div class="bgt-play-metric'+(vsBs26==null?'':(vsBs26>=0?' good':' bad'))+'"><div class="l">BS vs 2026</div><div class="v">'+(vsBs26!=null?$kv(vsBs26):'-')+'</div><div class="s">Plan \u2212 2026 BS actual</div></div>';
  return h;
}
function bgtApplyTargetMargin(){
  var feeEl=document.getElementById('bgtPlayFees');
  var targetEl=document.getElementById('bgtPlayTargetMargin');
  if(!feeEl||!targetEl) return;
  var mi=_bgtPlayMonth||1, mm=padMm(mi), venue=bgtVenue;
  var assumed=_bgtAssumedSales2027(venue,mm);
  var targetMargin=targetEl.value===''?null:parseFloat(targetEl.value);
  if(!(assumed>0) || targetMargin==null || isNaN(targetMargin)) return;
  feeEl.value=Math.round(assumed*(targetMargin/100)/500)*500;
  on2027PlayInput();
}
function on2027PlayInput(){
  _bgtPlayMarkTyping();
  var mi=_bgtPlayMonth||1, mm=padMm(mi), venue=bgtVenue;
  var bsEl=document.getElementById('bgtPlayBs');
  var feeEl=document.getElementById('bgtPlayFees');
  if(!bsEl||!feeEl) return;
  var bsN=bsEl.value===''?null:parseFloat(bsEl.value);
  var feeN=feeEl.value===''?null:parseFloat(feeEl.value);
  var targetEl=document.getElementById('bgtPlayTargetMargin');
  if(targetEl){
    _bgtPlayTargetMargin=targetEl.value===''?null:parseFloat(targetEl.value);
    if(_bgtPlayTargetMargin!=null && isNaN(_bgtPlayTargetMargin)) _bgtPlayTargetMargin=null;
  }
  /* Local memory first; Firebase save is debounced so typing is not interrupted. */
  if(!BGT_PLAN[venue]) BGT_PLAN[venue]={};
  if(!BGT_PLAN[venue][2027]) BGT_PLAN[venue][2027]={};
  if(!BGT_PLAN[venue][2027][mm]) BGT_PLAN[venue][2027][mm]={};
  BGT_PLAN[venue][2027][mm].bs=(bsN==null||isNaN(bsN))?null:+bsN;
  if(!MONTHLY_DJ_BUDGET[venue]) MONTHLY_DJ_BUDGET[venue]={};
  if(!MONTHLY_DJ_BUDGET[venue][2027]) MONTHLY_DJ_BUDGET[venue][2027]={};
  if(feeN==null||isNaN(feeN)) delete MONTHLY_DJ_BUDGET[venue][2027][mm];
  else MONTHLY_DJ_BUDGET[venue][2027][mm]=+feeN;
  clearTimeout(_bgtPlaySaveTimer);
  _bgtPlaySaveTimer=setTimeout(function(){
    saveBgtPlan();
    saveMonthlyBudget();
  }, 450);

  var assumed=_bgtAssumedSales2027(venue,mm);
  var fee26=(monthPerf(venue,2026,mm).tFee)||null;
  var bs26=(monthPerf(venue,2026,mm).tBS)||null;
  var livePct26=_bgtLiveSalesPct(venue,2026,mm);
  var feePct=(assumed>0&&feeN!=null)?Math.round(feeN/assumed*1000)/10:null;
  var vsFee26=(feeN!=null&&fee26!=null)?(feeN-fee26):null;
  var vsBs26=(bsN!=null&&bs26!=null)?(bsN-bs26):null;
  var vsMargin=(feePct!=null&&livePct26!=null)?Math.round((feePct-livePct26)*10)/10:null;
  var box=document.getElementById('bgtPlayMetrics');
  if(box) box.innerHTML=_bgtPlayMetricsHtml(feePct, vsFee26, vsBs26, vsMargin, livePct26, assumed);
  var ytd=document.getElementById('bgtPlayYtd');
  if(ytd){
    var tmpY=document.createElement('div');
    tmpY.innerHTML=_bgtPlayYtdHtml(venue);
    if(tmpY.firstChild) ytd.replaceWith(tmpY.firstChild);
  }
  var ov=document.getElementById('bgtPlayOverview');
  if(ov){
    var tmpO=document.createElement('div');
    tmpO.innerHTML=_bgtPlayOverviewHtml(venue, mi);
    if(tmpO.firstChild) ov.replaceWith(tmpO.firstChild);
  }
}
function setBgtPlanQuiet(venue, year, mm, field, val){
  if(!BGT_PLAN[venue]) BGT_PLAN[venue]={};
  if(!BGT_PLAN[venue][year]) BGT_PLAN[venue][year]={};
  if(!BGT_PLAN[venue][year][mm]) BGT_PLAN[venue][year][mm]={};
  BGT_PLAN[venue][year][mm][field]=(val==null||val===''||isNaN(+val))?null:+val;
  saveBgtPlan();
}
function setMonthlyBudgetQuiet(venue, year, mm, val){
  if(!MONTHLY_DJ_BUDGET[venue]) MONTHLY_DJ_BUDGET[venue]={};
  if(!MONTHLY_DJ_BUDGET[venue][year]) MONTHLY_DJ_BUDGET[venue][year]={};
  if(val==null||val==='') delete MONTHLY_DJ_BUDGET[venue][year][mm];
  else MONTHLY_DJ_BUDGET[venue][year][mm]=+val;
  saveMonthlyBudget();
}
function bgtPlayPreset(kind){
  var mi=_bgtPlayMonth||1, mm=padMm(mi), venue=bgtVenue;
  var bs26=(monthPerf(venue,2026,mm).tBS)||null;
  var fee26=(monthPerf(venue,2026,mm).tFee)||0;
  var livePct26=_bgtLiveSalesPct(venue,2026,mm);
  var assumed=_bgtAssumedSales2027(venue,mm);
  var bsEl=document.getElementById('bgtPlayBs');
  var feeEl=document.getElementById('bgtPlayFees');
  if(!bsEl||!feeEl) return;
  if((kind==='bs26'||kind==='sales26') && bs26!=null) bsEl.value=Math.round(bs26);
  if((kind==='bs10'||kind==='sales10') && bs26!=null) bsEl.value=Math.round(bs26*1.1/1000)*1000;
  if(kind==='fee26') feeEl.value=Math.round(fee26);
  if(kind==='matchLive'){
    if(assumed>0 && livePct26!=null) feeEl.value=Math.round(assumed*(livePct26/100)/500)*500;
  }
  on2027PlayInput();
}
function on2027BudgetEdit(el){
  if(!el) return;
  var mm=el.getAttribute('data-mm');
  var raw=el.value;
  var val=(raw===''||raw==null)?null:parseFloat(raw);
  setMonthlyBudget(bgtVenue,2027,mm,val);
  renderBudget2027Builder();
}
function applySuggested2027Month(mm){
  _bgtPlayMonth=parseInt(mm,10)||_bgtPlayMonth;
  renderBudget2027Builder();
}
function applyAllSuggested2027(){
  renderBudget2027Builder();
}

/*    Render the 12-month Budget vs Actual Spend strip    */
function renderBudgetSpendTracker(){
  var MNS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var h='<div class="bgt-spend-tracker">';
  h+='<div class="bgt-spend-hd">Guest DJ $ Budget vs Actual Spend <span class="bgt-spend-hint">  set your monthly budget once, it stays saved</span></div>';
  h+='<div class="bgt-spend-row bgt-spend-labelrow">';
  h+='<div class="bgt-spend-cell bgt-spend-lbl-col">Month</div>';
  for(var mi=1;mi<=12;mi++) h+='<div class="bgt-spend-cell">'+MNS[mi-1]+'</div>';
  h+='</div>';

  var ytBudget=0, ytSpend=0;
  var budgetRow='<div class="bgt-spend-row"><div class="bgt-spend-cell bgt-spend-lbl-col">Budget</div>';
  var spendRow ='<div class="bgt-spend-row"><div class="bgt-spend-cell bgt-spend-lbl-col">Actual Spend</div>';
  var varRow   ='<div class="bgt-spend-row"><div class="bgt-spend-cell bgt-spend-lbl-col">Variance</div>';

  for(var mi2=1;mi2<=12;mi2++){
    var mm=mi2<10?'0'+mi2:''+mi2;
    var budget=getMonthlyBudget(bgtVenue,bgtYear,mm);
    var agg=monthAgg(mm);
    var spend=agg.tFee||0;
    var variance = budget!=null ? budget-spend : null;
    ytBudget += budget||0; ytSpend += spend;

    var isLocked = budget!=null;
    budgetRow+='<div class="bgt-spend-cell">'
      +(isLocked
        ? '<div class="bgt-spend-locked"><span>'+$k(budget)+'</span><button class="bgt-unlock-btn" data-mm="'+mm+'" title="Unlock to edit">&#128274;</button></div>'
        : '<input type="number" class="bgt-spend-inp" data-mm="'+mm+'" value="" placeholder="$">')
      +'</div>';
    spendRow+='<div class="bgt-spend-cell'+(spend?' bgt-spend-hasval':'')+'">'+(spend?$m(spend):'-')+'</div>';
    varRow+='<div class="bgt-spend-cell '+(variance!=null?(variance>=0?'pos':'neg'):'')+'">'+(variance!=null?$mv(variance):'-')+'</div>';
  }
  budgetRow+='</div>'; spendRow+='</div>'; varRow+='</div>';
  h+=budgetRow+spendRow+varRow;

  h+='</div>';

  var block=document.getElementById('bgtSpendBlock')||document.getElementById('budgetSpendTracker');
  if(!block) return;
  block.innerHTML=h;
  block.querySelectorAll('.bgt-spend-inp').forEach(function(inp){
    inp.addEventListener('change',function(){
      setMonthlyBudget(bgtVenue,bgtYear,inp.dataset.mm,inp.value);
      renderBudget();
    });
  });
  block.querySelectorAll('.bgt-unlock-btn').forEach(function(btn){
    btn.addEventListener('click',function(){
      if(!confirm('This budget is locked for the year. Unlock to edit anyway?')) return;
      setMonthlyBudget(bgtVenue,bgtYear,btn.dataset.mm,'');
      renderBudget();
    });
  });
  renderBudgetPlanRecap();
}

/* P&L actuals: Total Sales + GL 6750 Live Entertainment (read-only). Budget inputs stay in BGT_PLAN.
   2026 periods 1–10 are Restaurant365 through Oct 25, 2026. */
var BGT_ACTUALS = {"Casa Neos Beach Club": {"2024": {"01": {"sales": 0.0, "live": 0.0}, "02": {"sales": 0.0, "live": 0.0}, "03": {"sales": 0.0, "live": 0.0}, "04": {"sales": 0.0, "live": 0.0}, "05": {"sales": 0.0, "live": 0.0}, "06": {"sales": 267272.95, "live": 5918.5}, "07": {"sales": 1323214.72, "live": 8322.05}, "08": {"sales": 1373253.97, "live": 3133.82}, "09": {"sales": 1518137.98, "live": 3900.0}, "10": {"sales": 997720.82, "live": 10026.6}, "11": {"sales": 1363086.75, "live": 22220.28}, "12": {"sales": 2348494.68, "live": 201907.82}}, "2025": {"01": {"sales": 2297283.81, "live": 96069.31}, "02": {"sales": 2557057.73, "live": 116322.75}, "03": {"sales": 3806628.3, "live": 151668.89}, "04": {"sales": 2996929.08, "live": 155896.19}, "05": {"sales": 3388786.61, "live": 324256.07}, "06": {"sales": 2909123.58, "live": 77694.02}, "07": {"sales": 1802384.45, "live": 60741.21}, "08": {"sales": 1930719.61, "live": 48635.54}, "09": {"sales": 2518777.6, "live": 72558.74}, "10": {"sales": 2078547.57, "live": 71536.13}, "11": {"sales": 2529366.22, "live": 138534.6}, "12": {"sales": 4417099.08, "live": 580481.12}}, "2026": {"01": {"sales": 3871217.7, "live": 633717.78}, "02": {"sales": 2949678.36, "live": 234848.9}, "03": {"sales": 4612961.61, "live": 644959.52}, "04": {"sales": 3169573.56, "live": 212641.69}, "05": {"sales": 3958106.03, "live": 398321.53}, "06": {"sales": 3411474.28, "live": 167020.28}, "07": {"sales": 2293149.34, "live": 106889.36}, "08": {"sales": 1649106.02, "live": 101477.78}, "09": {"sales": 2066576, "live": 111933.5}, "10": {"sales": 2169859, "live": 193079.4}}}, "MILA Lounge": {"2024": {"01": {"sales": 1591149.05, "live": 121524.52}, "02": {"sales": 1820138.11, "live": 70757.61}, "03": {"sales": 1964112.82, "live": 221728.17}, "04": {"sales": 1542275.0, "live": 48752.45}, "05": {"sales": 1870989.13, "live": 132855.58}, "06": {"sales": 1504863.57, "live": 85748.01}, "07": {"sales": 1206631.4, "live": 60309.44}, "08": {"sales": 1106383.27, "live": 86495.44}, "09": {"sales": 1347146.89, "live": 85510.81}, "10": {"sales": 1297072.69, "live": 75250.14}, "11": {"sales": 1476368.31, "live": 143279.92}, "12": {"sales": 2378054.56, "live": 341196.98}}, "2025": {"01": {"sales": 1878325.12, "live": 130869.8}, "02": {"sales": 1785196.94, "live": 224185.8}, "03": {"sales": 2178833.88, "live": 236842.83}, "04": {"sales": 1482763.05, "live": 88902.46}, "05": {"sales": 1848554.41, "live": 271261.84}, "06": {"sales": 1370837.67, "live": 94253.62}, "07": {"sales": 913603.97, "live": 59224.33}, "08": {"sales": 1079194.08, "live": 82313.21}, "09": {"sales": 1360440.23, "live": 95878.4}, "10": {"sales": 1421583.2, "live": 87130.92}, "11": {"sales": 1518266.14, "live": 107781.35}, "12": {"sales": 2425031.34, "live": 364009.31}}, "2026": {"01": {"sales": 2216434.48, "live": 214408.65}, "02": {"sales": 1759429.07, "live": 133400.73}, "03": {"sales": 2447280.08, "live": 153918.74}, "04": {"sales": 1514845.24, "live": 101061.67}, "05": {"sales": 2114019.21, "live": 197496.84}, "06": {"sales": 1387232.27, "live": 135121.58}, "07": {"sales": 1148443.02, "live": 75816.05}, "08": {"sales": 822836.29, "live": 90567.44}, "09": {"sales": 1333196.89, "live": 102260.17}, "10": {"sales": 1541727.34, "live": 148288.38}}}, "Casa Neos Lounge": {"2026": {"01": {"sales": 0.0, "live": 0.0}, "02": {"sales": 0.0, "live": 0.0}, "03": {"sales": 1272552.61, "live": 195804.54}, "04": {"sales": 912125.58, "live": 92563.92}, "05": {"sales": 1441139.88, "live": 171294.27}, "06": {"sales": 1104175.23, "live": 140249.29}, "07": {"sales": 659301.03, "live": 97964.91}, "08": {"sales": 485492.41, "live": 34016.17}, "09": {"sales": 598090.82, "live": 26108.37}, "10": {"sales": 635580.09, "live": 137448.89}}}};
function getBgtActual(venue, year, mm, field){
  var row=(((BGT_ACTUALS[venue]||{})[String(year)]||{})[mm]||{});
  var v=row[field];
  return v==null?null:+v;
}

/* Editable budget inputs: Total Sales & Live Entertainment.
   2026 Casa Neos Beach Club + Lounge seeded from "3 - 2026 CASA NEOS Budget.xlsx"
   OPEX CASA NEOS / OPEX LOUNGE (Row 7 Sales + Live Entertainment). */
var BGT_PLAN_SEED = {
  "Casa Neos Beach Club":{"2026":{
    "01":{"sales":3421326.12,"live":65462},"02":{"sales":2625788.27,"live":229474},
    "03":{"sales":3776754.65,"live":573580},"04":{"sales":3015373.12,"live":223547},
    "05":{"sales":3455018.79,"live":488805},"06":{"sales":3291723.63,"live":142652},
    "07":{"sales":2159435.42,"live":130527},"08":{"sales":1876430.07,"live":73898},
    "09":{"sales":2517077.27,"live":78378},"10":{"sales":2084827.79,"live":88874},
    "11":{"sales":2517113.08,"live":122847},"12":{"sales":5497470.76,"live":890290}
  },"2027":{
    "01":{"live":450000},"02":{"live":214800},"03":{"live":909750},"04":{"live":201800},
    "05":{"live":1089800},"06":{"live":169750},"07":{"live":68300},"08":{"live":85800},
    "09":{"live":86590},"10":{"live":76300},"11":{"live":136800},"12":{"live":1096750}
  }},
  "Casa Neos Lounge":{"2026":{
    "01":{"sales":0,"live":0},"02":{"sales":0,"live":195805},
    "03":{"sales":1234427,"live":92564},"04":{"sales":913157.24,"live":171294},
    "05":{"sales":1369793.33,"live":140249},"06":{"sales":1617945.9,"live":97965},
    "07":{"sales":625749.28,"live":89400},"08":{"sales":1150892.62,"live":56150},
    "09":{"sales":1232386.02,"live":56150},"10":{"sales":583857.53,"live":72200},
    "11":{"sales":883206.8,"live":77450},"12":{"sales":1509705.66,"live":229200}
  },"2027":{
    "01":{"live":257000},"02":{"live":146000},"03":{"live":264250},"04":{"live":100500},
    "05":{"live":179000},"06":{"live":164000},"07":{"live":114750},"08":{"live":54000},
    "09":{"live":64250},"10":{"live":154000},"11":{"live":154000},"12":{"live":238250}
  }},
  "MILA Lounge":{"2026":{
    /* Live Ent $ + margin targets (Mila 2F). Sales = live ÷ margin so Live E Margin vs matches. */
    "01":{"sales":1756097.56,"live":144000},"02":{"sales":1584285.71,"live":110900},
    "03":{"sales":2043975.9,"live":169650},"04":{"sales":1327205.88,"live":87374},
    "05":{"sales":1731788.08,"live":147750},"06":{"sales":1870000,"live":112200},
    "07":{"sales":1650000,"live":112200},"08":{"sales":1094444.44,"live":68950},
    "09":{"sales":1209649.12,"live":68950},"10":{"sales":1287878.79,"live":85000},
    "11":{"sales":1388461.54,"live":90250},"12":{"sales":1835664.34,"live":262500}
  },"2027":{
    "01":{"live":172200},"02":{"live":142700},"03":{"live":232000},"04":{"live":120200},
    "05":{"live":223200},"06":{"live":141500},"07":{"live":82200},"08":{"live":103200},
    "09":{"live":110789},"10":{"live":96815},"11":{"live":134640},"12":{"live":382500}
  }}
};
var BGT_PLAN = JSON.parse(JSON.stringify(BGT_PLAN_SEED));
function deepMergeBgtPlan(src){
  Object.keys(src||{}).forEach(function(venue){
    if(!BGT_PLAN[venue]) BGT_PLAN[venue]={};
    Object.keys(src[venue]||{}).forEach(function(year){
      if(!BGT_PLAN[venue][year]) BGT_PLAN[venue][year]={};
      Object.keys(src[venue][year]||{}).forEach(function(mm){
        if(!BGT_PLAN[venue][year][mm]) BGT_PLAN[venue][year][mm]={};
        Object.keys(src[venue][year][mm]||{}).forEach(function(field){
          var val=src[venue][year][mm][field];
          if(val!=null) BGT_PLAN[venue][year][mm][field]=val;
        });
      });
    });
  });
}
(function loadBgtPlan(){
  /* Deep-merge saved edits on top of seeded OPEX budgets. */
  try{
    var saved=JSON.parse(localStorage.getItem('rdg_bgt_plan_v2')||'{}')||{};
    deepMergeBgtPlan(saved);
  }catch(e){}
})();
function applyOfficialH2Budgets(){
  ['Casa Neos Beach Club','Casa Neos Lounge','MILA Lounge'].forEach(function(venue){
    var seed=BGT_PLAN_SEED[venue]||{};
    if(!BGT_PLAN[venue]) BGT_PLAN[venue]={};
    /* Official Live Entertainment budgets, including 2027. Sales stay as already loaded. */
    Object.keys(seed).forEach(function(year){
      if(!BGT_PLAN[venue][year]) BGT_PLAN[venue][year]={};
      for(var mi=1;mi<=12;mi++){
        var mm=padMm(mi);
        var official=(seed[year]||{})[mm];
        if(!official||official.live==null) continue;
        if(!BGT_PLAN[venue][year][mm]) BGT_PLAN[venue][year][mm]={};
        BGT_PLAN[venue][year][mm].live=official.live;
        if(official.sales!=null && BGT_PLAN[venue][year][mm].sales==null) BGT_PLAN[venue][year][mm].sales=official.sales;
      }
    });
  });
}
/* Approved operating budgets; old browser / Firebase cache must not replace them. */
applyOfficialH2Budgets();
function saveBgtPlan(){
  try{ localStorage.setItem('rdg_bgt_plan_v2', JSON.stringify(BGT_PLAN)); }catch(e){}
  if(window._fbSave) window._fbSave('bgtPlan', BGT_PLAN);
}
function getBgtPlan(venue, year, mm, field){
  return (((BGT_PLAN[venue]||{})[year]||{})[mm]||{})[field];
}
function setBgtPlan(venue, year, mm, field, val){
  var before=_clone(BGT_PLAN);
  pushUndo('Change '+(field==='sales'?'sales plan':'live entertainment plan'),function(){
    BGT_PLAN=_clone(before)||{};
    saveBgtPlan();
  });
  if(!BGT_PLAN[venue]) BGT_PLAN[venue]={};
  if(!BGT_PLAN[venue][year]) BGT_PLAN[venue][year]={};
  if(!BGT_PLAN[venue][year][mm]) BGT_PLAN[venue][year][mm]={};
  var n=parseFloat(val);
  BGT_PLAN[venue][year][mm][field]=isNaN(n)?null:n;
  saveBgtPlan();
}
function renderBudgetPlanRecap(){
  var host=document.getElementById('bgtPlanBlock')||document.getElementById('budgetSpendTracker');
  if(!host) return;
  var MNS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var h='<div class="bgt-plan-recap">';
  h+='<div class="bgt-plan-hd">Sales vs Live Entertainment</div>';
  h+='<div class="bgt-plan-hint">P&L actuals (GL 6750 Live Entertainment / Total Sales) vs budget (editable). Not BS Actual or Guest DJ fees. % = Live Entertainment / Total Sales.</div>';
  h+='<div class="bgt-plan-row"><div class="bgt-plan-lbl">Month</div>';
  for(var i=0;i<12;i++) h+='<div class="bgt-plan-cell">'+MNS[i]+'</div>';
  h+='</div>';

  /* ---- Actuals (read-only from P&L) ---- */
  h+='<div class="bgt-plan-subhd">Actual (P&L)</div>';
  var aSalesRow='<div class="bgt-plan-row bgt-plan-actual"><div class="bgt-plan-lbl">Actual Total Sales</div>';
  var aLiveRow='<div class="bgt-plan-row bgt-plan-actual"><div class="bgt-plan-lbl">Actual Live Ent. (6750)</div>';
  var aPctRow='<div class="bgt-plan-row bgt-plan-actual"><div class="bgt-plan-lbl">Actual Live Ent. %</div>';
  for(var mi=1;mi<=12;mi++){
    var mm=mi<10?'0'+mi:''+mi;
    var aSales=getBgtActual(bgtVenue,bgtYear,mm,'sales');
    var aLive=getBgtActual(bgtVenue,bgtYear,mm,'live');
    var aPct=(aSales>0 && aLive!=null) ? Math.round(aLive/aSales*1000)/10 : null;
    aSalesRow+='<div class="bgt-plan-cell">'+(aSales!=null?$k(aSales):'-')+'</div>';
    aLiveRow+='<div class="bgt-plan-cell">'+(aLive!=null?$k(aLive):'-')+'</div>';
    aPctRow+='<div class="bgt-plan-cell">'+(aPct!=null?aPct+'%':'-')+'</div>';
  }
  aSalesRow+='</div>'; aLiveRow+='</div>'; aPctRow+='</div>';
  h+=aSalesRow+aLiveRow+aPctRow;

  /* ---- Budget (editable) ---- */
  h+='<div class="bgt-plan-subhd">Budget</div>';
  var salesRow='<div class="bgt-plan-row"><div class="bgt-plan-lbl">Budget Total Sales</div>';
  var liveRow='<div class="bgt-plan-row"><div class="bgt-plan-lbl">Budget Live Ent.</div>';
  var pctRow='<div class="bgt-plan-row"><div class="bgt-plan-lbl">Budget Live Ent. %</div>';
  for(var mi2=1;mi2<=12;mi2++){
    var mm2=mi2<10?'0'+mi2:''+mi2;
    var sales=getBgtPlan(bgtVenue,bgtYear,mm2,'sales');
    var live=getBgtPlan(bgtVenue,bgtYear,mm2,'live');
    var pct=(sales>0 && live!=null) ? Math.round(live/sales*1000)/10 : null;
    salesRow+='<div class="bgt-plan-cell"><input type="number" class="bgt-plan-inp" data-field="sales" data-mm="'+mm2+'" value="'+(sales!=null?sales:'')+'" placeholder="$"></div>';
    liveRow+='<div class="bgt-plan-cell"><input type="number" class="bgt-plan-inp" data-field="live" data-mm="'+mm2+'" value="'+(live!=null?live:'')+'" placeholder="$"></div>';
    pctRow+='<div class="bgt-plan-cell">'+(pct!=null?pct+'%':'-')+'</div>';
  }
  salesRow+='</div>'; liveRow+='</div>'; pctRow+='</div>';
  h+=salesRow+liveRow+pctRow+'</div>';

  host.innerHTML=h;
  host.querySelectorAll('.bgt-plan-inp').forEach(function(inp){
    inp.addEventListener('change',function(){
      setBgtPlan(bgtVenue,bgtYear,inp.dataset.mm,inp.dataset.field,inp.value);
      renderBudget();
    });
  });
}

/* Executive narrative: MTD Guest DJ + YTD Live Ent + ROI example */
function generateBudgetNarrative(venue, year, mm){
  var MNF=['January','February','March','April','May','June','July','August','September','October','November','December'];
  if(mm){
    var agg=monthAgg(mm);
    var budget=getMonthlyBudget(venue,year,mm);
    var spend=agg.tFee||0;
    var variance=budget!=null?budget-spend:null;
    var avgROI=agg.tFee&&agg.projBS?+(agg.projBS/agg.tFee).toFixed(1):null;
    var topShow=agg.shows&&agg.shows.length?agg.shows.reduce(function(a,b){return (b.cost||b.fee||0)>(a.cost||a.fee||0)?b:a;}):null;
    if(!agg.n) return venue+' has no DJ shows scheduled for '+MNF[parseInt(mm,10)-1]+' '+year+' yet.';
    var parts=[];
    parts.push(agg.n+' show'+(agg.n>1?'s':'')+' booked in '+MNF[parseInt(mm,10)-1]+' '+year+', projecting '+$m(agg.projBS)+' in bottle service against '+$m(agg.tFee)+' in DJ fees'+(avgROI?' ('+avgROI+'x average ROI)':'')+'.');
    if(budget!=null){
      if(variance>=0) parts.push('Spend is tracking '+$m(Math.abs(variance))+' under the '+$m(budget)+' budget ('+Math.round(spend/budget*100)+'% used).');
      else parts.push('Spend is '+$m(Math.abs(variance))+' OVER the '+$m(budget)+' budget ('+Math.round(spend/budget*100)+'% used).');
    } else {
      parts.push('No budget set for this month yet.');
    }
    if(topShow) parts.push('Biggest booking: '+djLabel(topShow.dj)+' at '+$m(topShow.cost||topShow.fee)+'.');
    return parts.join(' ');
  }

  var curMm=getDjYtdCutoff(year);
  var curLabel=MNF[curMm-1];
  var mAgg=monthAgg(padMm(curMm));
  var mSpend=mAgg.tFee||0;
  var mBudget=getMonthlyBudget(venue,year,padMm(curMm));
  var mPerf=monthPerf(venue,year,padMm(curMm));
  var mRoi=mPerf.roi;

  var t=computeBudgetYearTotals(venue,year);
  var finLabel=t.lastActualMm?MNF[t.lastActualMm-1]:null;

  /* YTD ROI through DJ cutoff */
  var ytdBS=0, ytdFee=0, hasBS=false, hasFee=false;
  for(var mi=1;mi<=curMm;mi++){
    var p=monthPerf(venue,year,padMm(mi));
    if(p.tBS!=null){ ytdBS+=p.tBS; hasBS=true; }
    if(p.tFee!=null){ ytdFee+=p.tFee; hasFee=true; }
  }
  var ytdRoi=(hasBS&&hasFee&&ytdFee>0)?+(ytdBS/ytdFee).toFixed(1):null;

  /* Top performing measured show YTD by ROI */
  var topEx=null;
  SCHED.filter(function(r){
    if(r.v!==venue||r.yr!==year||r._s==='empty') return false;
    var m=parseInt(r.d.slice(5,7),10);
    if(m>curMm) return false;
    var fee=r.cost||r.fee||0;
    return fee>0 && r.bs_a!=null && r.bs_a>0;
  }).forEach(function(r){
    var fee=r.cost||r.fee||0;
    var roi=fee?r.bs_a/fee:0;
    if(!topEx||roi>topEx.roi) topEx={dj:r.dj, fee:fee, bs:r.bs_a, roi:+roi.toFixed(1), d:r.d};
  });

  var s1='In '+curLabel+', Guest DJ spend is '+$m(mSpend)
    +(mBudget!=null?' vs '+$m(mBudget)+' budget':'')
    +(mPerf.tBS!=null?' with '+$m(mPerf.tBS)+' BS Actual':'')
    +(mRoi!=null?' ('+mRoi+'x ROI)':'')+'.';

  var s2='YTD Live Entertainment is '
    +(t.liveActual!=null?$m(t.liveActual):'n/a')
    +(t.liveBudget!=null?' vs '+$m(t.liveBudget)+' budget':'')
    +(t.marginActual!=null?' at '+t.marginActual+'% margin':'')
    +(t.marginBudget!=null?' (budget '+t.marginBudget+'%)':'')
    +(finLabel?' through '+finLabel:'')
    +(ytdRoi!=null?', with '+ytdRoi+'x YTD ROI':'')+'.';

  if(topEx){
    s2+=' Top example: '+djLabel(topEx.dj)+' delivered '+$m(topEx.bs)+' BS on '+$m(topEx.fee)+' ('+topEx.roi+'x).';
  }
  return s1+' '+s2;
}

function renderYearGrid(){
  setBudgetExecVisible(true);
  var titleEl=document.getElementById('budgetPageTitle');
  if(titleEl) titleEl.textContent=budgetSubTab==='planner'?'Budget Planner':'Overview';
  document.getElementById('budgetMeta').textContent=budgetSubTab==='planner'
    ? (bgtVenue+' ? 2025 vs 2026 + 2027 builder')
    : (bgtVenue+' ? '+bgtYear+' ? Executive tables');
  renderBudgetKpiStrip(computeBudgetYearTotals(bgtVenue,bgtYear));

  var narr=generateBudgetNarrative(bgtVenue,bgtYear,null);
  var narrEl=document.getElementById('budgetNarrative');
  if(narrEl){
    if(budgetSubTab==='planner') narrEl.innerHTML='';
    else narrEl.innerHTML='<div class="bgt-narrative">'+narr+'</div>';
  }

  if(budgetSubTab==='planner'){
    var top=document.getElementById('budgetTopLine'); if(top) top.innerHTML='';
    var guest=document.getElementById('budgetGuestDjTable'); if(guest) guest.innerHTML='';
    renderBudgetYoYCompare();
    renderBudget2027Builder();
  } else {
    renderBudgetFinancialTable();
    renderBudgetGuestDjTable();
    var yoy=document.getElementById('budgetYoYCompare'); if(yoy) yoy.innerHTML='';
    var b27=document.getElementById('budget2027Builder'); if(b27) b27.innerHTML='';
  }
  var spendHost=document.getElementById('budgetSpendTracker');
  if(spendHost) spendHost.innerHTML='';
  var monthsHost=document.getElementById('budgetMonths');
  if(monthsHost) monthsHost.innerHTML='';
}

function setBudgetExecVisible(on){
  var overviewIds=['budgetTopLine','budgetGuestDjTable','budgetSpendTracker'];
  var plannerIds=['budgetYoYCompare','budget2027Builder'];
  overviewIds.forEach(function(id){
    var el=document.getElementById(id);
    if(el) el.style.display=(on && budgetSubTab!=='planner')?'':'none';
  });
  plannerIds.forEach(function(id){
    var el=document.getElementById(id);
    if(el) el.style.display=(on && budgetSubTab==='planner')?'':'none';
  });
  var narr=document.getElementById('budgetNarrative');
  if(narr) narr.style.display=(on && budgetSubTab!=='planner')?'':'none';
  var kpi=document.getElementById('budgetKPIs');
  if(kpi) kpi.style.display='none';
}

function renderMonthDrill(mm){
  var mi=parseInt(mm,10);
  var py1=bgtYear-1;
  var s26=hs(bgtVenue,py1,mm);
  var roi_t=getRoiT(mm);
  var shows=get27Shows(mm);
  var tFee=shows.reduce(function(s,r){return s+(r.cost||r.fee||0);},0);
  var projBS=tFee&&roi_t?Math.round(tFee*roi_t):null;
  var tPY=shows.reduce(function(s,r){return s+(r.py_bs_a||0);},0)||null;
  var vsPY=projBS&&tPY?projBS-tPY:null;

  setBudgetExecVisible(false);
  document.getElementById('budgetMeta').textContent=bgtVenue+' ? '+MNF[mi-1]+' '+bgtYear;
  var narrEl=document.getElementById('budgetNarrative');
  if(narrEl) narrEl.innerHTML='<div class="bgt-narrative">'+generateBudgetNarrative(bgtVenue,bgtYear,mm)+'</div>';

  var html='';

  /* Back + title */
  html+='<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap">';
  html+='<button id="bgtBack" style="font-size:11px;font-weight:600;padding:7px 14px;border-radius:var(--r);border:0.5px solid var(--rule);background:var(--card);color:var(--ink2);cursor:pointer;font-family:inherit">&#8592; Year view</button>';
  html+='<button id="bgtPrevM" class="cal-nav-btn" style="width:26px;height:26px">&#8592;</button>';
  html+='<div style="font-size:20px;font-weight:900;letter-spacing:-.5px;min-width:140px">'+MNF[mi-1]+' '+bgtYear+'</div>';
  html+='<button id="bgtNextM" class="cal-nav-btn" style="width:26px;height:26px">&#8594;</button>';
  html+='</div>';
  html+='<div class="month-slider" id="bgtDrillSlider" style="margin:0 0 12px;border-radius:6px;border:0.5px solid var(--rule)">';
  for(var smi=0;smi<12;smi++){
    html+='<button type="button" class="ms-btn'+((smi+1)===mi?' ms-on':'')+'" id="bgtmsbtn'+smi+'" onclick="jumpDrillMonth('+smi+')">'+MNF[smi]+'</button>';
  }
  html+='</div>';

  /*    TOP: previous year recap (single clean banner)    */
  var monthBudget=getMonthlyBudget(bgtVenue,bgtYear,mm);
  var monthVariance=monthBudget!=null?monthBudget-tFee:null;
  html+='<div class="bgt-month-spend-line">';
  html+='<span>DJ $ Budget: <b>'+(monthBudget!=null?$m(monthBudget):'not set')+'</b></span>';
  html+='<span>Actual Spend: <b>'+$m(tFee)+'</b></span>';
  if(monthVariance!=null) html+='<span>Variance: <b class="'+(monthVariance>=0?'pos':'neg')+'">'+$mv(monthVariance)+'</b></span>';
  html+='<input type="number" class="bgt-spend-inp" id="bgtMonthBudgetInp" placeholder="Set budget $" value="'+(monthBudget||'')+'" style="margin-left:auto">';
  html+='</div>';
  html+='<div class="bgtm-recap">';
  html+='<div class="bgtm-recap-hd">'+py1+' Actual   '+MNF[mi-1]+' recap</div>';
  if(s26){
    var bCls=s26.br!=null?(s26.br>=60?'pos':'neg'):'';
    html+='<div class="bgtm-recap-body">';
    html+='<div class="bgtm-rc"><b>'+$m(s26.tBS)+'</b><span>Total BS</span></div>';
    html+='<div class="bgtm-rc"><b>'+s26.n+'</b><span>Shows</span></div>';
    html+='<div class="bgtm-rc"><b>'+$m(s26.avgBS)+'</b><span>Avg BS / show</span></div>';
    html+='<div class="bgtm-rc"><b>'+$m(s26.tFee)+'</b><span>Total DJ fees</span></div>';
    html+='<div class="bgtm-rc"><b class="kc-b">'+rx(s26.avgROI)+'</b><span>Avg ROI</span></div>';
    html+='<div class="bgtm-rc"><b class="'+bCls+'">'+(s26.br!=null?s26.br+'%':'-')+'</b><span>Beat rate</span></div>';
    html+='</div>';
  } else {
    html+='<div class="bgtm-recap-empty">No '+py1+' data for this month</div>';
  }
  html+='</div>';

  /*    ROI target control    */
  html+='<div class="bgtm-roictrl">';
  html+='<span>ROI Target for '+MNF[mi-1]+'</span>';
  html+='<input id="bgtmROI" class="bgtm-inp" type="number" min="1" max="50" step="0.5" value="'+roi_t+'"><span style="font-size:12px;color:var(--ink3)">x</span>';
  html+='<span class="bgtm-roictrl-sep"></span>';
  html+='<span class="bgtm-roictrl-stat">Proj BS <b class="kc-g">'+$m(projBS)+'</b></span>';
  if(vsPY!=null) html+='<span class="bgtm-roictrl-stat">vs '+py1+' <b class="'+(vsPY>=0?'pos':'neg')+'">'+$mv(vsPY)+'</b></span>';
  html+='</div>';

  /*    BOTTOM: 2027 DJ schedule    */
  if(shows.length){
    html+='<div style="background:var(--card);border-radius:10px;overflow:hidden;border:0.5px solid var(--rule);margin-top:12px">';
    html+='<div style="padding:10px 14px;background:var(--card2);display:flex;align-items:center;justify-content:space-between;border-bottom:0.5px solid var(--rule)">';
    html+='<span style="font-size:12px;font-weight:700">'+bgtYear+' DJ Schedule   edit fees here, or on the calendar</span>';
    html+='<button id="bgtAddRow" style="font-size:11px;font-weight:600;padding:5px 12px;border-radius:var(--r);border:none;background:var(--ink);color:#fff;cursor:pointer;font-family:inherit">+ Add show</button>';
    html+='</div>';
    html+='<div class="bgtm-trow bgtm-thdr"><div>Date</div><div>DJ</div><div>Fee ($)</div><div>PY DJ</div><div>PY BS Act</div><div>PY ROI</div><div>Proj BS</div><div>Proj ROI</div><div>Event</div><div></div></div>';

    shows.forEach(function(r){
      var si=SCHED.indexOf(r);
      var dt=new Date(r.d+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
      var fee=r.cost||r.fee||0;
      var projBSrow=fee&&roi_t?Math.round(fee*roi_t):null;
      var pCls=projBSrow&&r.py_bs_a?(projBSrow>=r.py_bs_a?'pos':'neg'):'';
      var bpy=resolvePyFields(bgtVenue, r.d, r);
      var pyBCls=bpy.py_beat===1?'pos':bpy.py_beat===0?'neg':'';
      var pyB=bpy.py_beat===1?'<span class="bgt-beat beat">BEAT</span>':bpy.py_beat===0?'<span class="bgt-beat miss">MISS</span>':'';
      html+='<div class="bgtm-trow'+(fee?' bgtm-tr-hasfee':'')+'">';
      html+='<div style="color:var(--ink3);font-size:10px">'+dt+'</div>';
      html+='<div><span class="bgt-djbtn" data-si="'+si+'">'+(r.dj&&String(r.dj).trim()?djLabel(r.dj):'+ Pick DJ')+'</span></div>';
      html+='<div><input class="bgtm-fi" type="number" min="0" placeholder="Enter fee" value="'+(fee||'')+'" data-si="'+si+'"></div>';
      html+='<div style="font-size:10px;color:var(--ink3)">'+(bpy.py_dj||'-')+''+pyB+'</div>';
      html+='<div class="'+pyBCls+'" style="font-weight:600">'+(bpy.py_bs_a?$m(bpy.py_bs_a):'-')+'</div>';
      html+='<div class="'+roiTone(bpy.py_roi_a, bpy.py_roi_t)+'">'+(bpy.py_roi_a!=null?Number(bpy.py_roi_a).toFixed(1)+'x':'-')+'</div>';
      html+='<div class="'+pCls+'" style="font-weight:800">'+(projBSrow?$m(projBSrow):'-')+'</div>';
      html+='<div style="color:var(--blue);font-weight:600">'+(projBSrow&&fee?+(projBSrow/fee).toFixed(1)+'x':'-')+'</div>';
      html+='<div style="font-size:9px;color:var(--ink3)">'+(r.ev||'')+'</div>';
      html+='<div class="bgt-del" data-si="'+si+'">&#215;</div>';
      html+='</div>';
    });

    /* month total */
    html+='<div class="bgtm-trow bgtm-ttotal">';
    html+='<div style="grid-column:1/3;font-weight:800">'+MNS[mi-1].toUpperCase()+' TOTAL</div>';
    html+='<div style="font-weight:700">'+$m(tFee)+'</div>';
    html+='<div style="grid-column:4/7">'+$m(tPY)+' PY</div>';
    html+='<div style="font-weight:900;font-size:14px;color:#2d6a2d">'+$m(projBS)+'</div>';
    html+='<div style="font-weight:700;color:var(--blue)">'+(tFee&&roi_t?roi_t+'x tgt':'-')+'</div>';
    html+='<div class="'+(vsPY!=null?(vsPY>=0?'pos':'neg'):'')+'">'+$mv(vsPY)+' vs PY</div>';
    html+='<div style="grid-column:10/11"></div>';
    html+='</div>';

    html+='</div>';
  } else {
    html+='<div style="padding:30px;text-align:center;background:var(--card);border-radius:10px;border:0.5px dashed var(--rule);color:var(--ink3);margin-top:12px">';
    html+='No shows scheduled for '+MNF[mi-1]+' '+bgtYear+'.<br><button id="bgtAddRow" style="margin-top:10px;font-size:11px;font-weight:600;padding:7px 16px;border-radius:var(--r);border:none;background:var(--blue);color:#fff;cursor:pointer;font-family:inherit">+ Add show to calendar</button>';
    html+='</div>';
  }

  document.getElementById('budgetMonths').innerHTML=html;

  /* Listeners */
  document.getElementById('bgtBack').addEventListener('click',function(){bgtMonth=null;renderBudget();});
  var mBudgetInp=document.getElementById('bgtMonthBudgetInp');
  if(mBudgetInp) mBudgetInp.addEventListener('change',function(){ setMonthlyBudget(bgtVenue,bgtYear,mm,mBudgetInp.value); renderBudget(); });
  document.getElementById('bgtPrevM').addEventListener('click',function(){
    var pm=mi-1; if(pm<1){pm=12;} bgtMonth=(pm<10?'0':'')+pm; renderBudget();
  });
  document.getElementById('bgtNextM').addEventListener('click',function(){
    var nm=mi+1; if(nm>12){nm=1;} bgtMonth=(nm<10?'0':'')+nm; renderBudget();
  });
  setTimeout(function(){
    var b=document.getElementById('bgtmsbtn'+(mi-1));
    if(b&&b.scrollIntoView) b.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'});
  },50);

  var roiInp=document.getElementById('bgtmROI');
  if(roiInp) roiInp.addEventListener('input',function(){
    bgtROITargets[roiKey(mm)]=+this.value||5; renderBudget();
  });

  document.querySelectorAll('#budgetMonths .bgtm-fi').forEach(function(inp){
    inp.addEventListener('change',function(){
      var si=+inp.dataset.si;
      if(SCHED[si]){
        var before=Object.assign({}, SCHED[si]);
        SCHED[si].cost=+inp.value||null;
        SCHED[si].fee=+inp.value||null;
        applyShowTargets(SCHED[si]);
        if(typeof faOnFeeChange==='function' && faOnFeeChange(before, SCHED[si]) && typeof faClearDjStatus==='function'){
          faClearDjStatus(SCHED[si]);
        }
        persistSchedShow(SCHED[si]);
      }
      IDX=buildIdx(SCHED);
      renderBudget();
    });
  });

  document.querySelectorAll('#budgetMonths .bgt-djbtn').forEach(function(btn){
    btn.addEventListener('click',function(){
      _djTarget={si:+btn.dataset.si};
      openDjPickerBgt();
    });
  });

  document.querySelectorAll('#budgetMonths .bgt-del').forEach(function(btn){
    btn.addEventListener('click',function(){
      var si=+btn.dataset.si;
      var show=SCHED[si];
      if(!show) return;
      if(!confirm('Remove '+(show.dj||'this performance')+' on '+(show.d||'')+'?\n\nThis syncs for everyone.')) return;
      var before=_clone(show), beforeIndex=si;
      pushUndo('Delete show: '+(show.dj||'TBD')+' '+show.d,function(){
        _undoShowChange(before,null,beforeIndex);
      });
      if(typeof _fbRemoveSchedRecord==='function') _fbRemoveSchedRecord(show);
      SCHED.splice(si,1);
      IDX=buildIdx(SCHED);
      if(typeof clearPyMapCache==='function') clearPyMapCache();
      renderBudget();
      if(curView==='calendar') go();
      if(curView==='accounting') renderAccounting();
    });
  });

  var addBtn=document.getElementById('bgtAddRow');
  if(addBtn) addBtn.addEventListener('click',function(){
    var mi=parseInt(mm,10)||1;
    var d;
    try{ d=fiscalPeriodRange(bgtYear, mi-1).from; }
    catch(eBgt){ d=bgtYear+'-'+mm+'-01'; }
    var rec={v:bgtVenue,yr:bgtYear,d:d,dj:'',cost:null,fee:null,
      py_dj:null,py_bs_a:null,py_roi_a:null,py_beat:null,ev:'',_s:'fut',
      _added:1,djStatus:null};
    ensureShowUid(rec);
    SCHED.push(rec);
    var after=_clone(rec);
    pushUndo('Add show: '+d,function(){ _undoShowChange(null,after,SCHED.length-1); });
    IDX=buildIdx(SCHED);
    if(typeof persistSchedShow==='function') persistSchedShow(rec);
    renderBudget();
    if(curView==='calendar') go();
  });
}

function jumpDrillMonth(smi){ bgtMonth=(smi<9?'0':'')+(smi+1); renderBudget(); }

function openDjPickerBgt(){
  document.getElementById('djPickerModal').classList.remove('hidden');
  var inp=document.getElementById('djSearch');
  inp.value=''; inp.focus(); renderDjList('');
  inp.oninput=function(){renderDjList(inp.value);};
}
function closeDjPicker(){document.getElementById('djPickerModal').classList.add('hidden');_djTarget=null;}
function renderDjList(q){
  var qs=q.trim().toUpperCase(),max=DJ_PROFILES[0]?DJ_PROFILES[0].score:1;
  var list=DJ_PROFILES.filter(function(p){return !qs||p.name.indexOf(qs)>=0||(p.display||'').toUpperCase().indexOf(qs)>=0;}).slice(0,60);
  document.getElementById('djPickerList').innerHTML=list.map(function(p,i){
    var bar=Math.round(Math.min(100,p.score/max*100));
    var bCls=p.beat_rate>=60?'pos':'neg';
    return '<div class="dp-row" data-name="'+encodeURIComponent(p.display||'')+'">'
      +'<div class="dp-rank">'+(i+1)+'</div>'
      +'<div class="dp-info"><div class="dp-name">'+(p.display||'')+'</div>'
      +'<div class="dp-sub">'+p.n+' shows &middot; '+p.beat_rate+'% beat &middot; avg BS '+$m(p.avg_bs)+' &middot; avg fee '+$m(p.avg_fee)+'</div>'
      +'<div class="dp-bar"><div class="dp-fill" style="width:'+bar+'%"></div></div></div>'
      +'<div class="dp-stat"><b>'+p.avg_roi_a+'x</b><span>ROI</span></div>'
      +'<div class="dp-stat"><b class="'+bCls+'">'+p.beat_rate+'%</b><span>beat</span></div>'
      +'</div>';
  }).join('');
  document.querySelectorAll('.dp-row').forEach(function(row){
    row.addEventListener('click',function(){
      if(!_djTarget) return;
      var name=decodeURIComponent(row.dataset.name||'');
      var si=_djTarget.si;
      if(SCHED[si]){
        SCHED[si].dj=name;
        var p=djProj(name,SCHED[si].cost||SCHED[si].fee||null);
        if(!SCHED[si].cost&&p.p){ SCHED[si].cost=p.p.avg_fee; SCHED[si].fee=p.p.avg_fee; }
        SCHED[si]._s=SCHED[si].d>TODAY?'fut':'nd';
        SCHED[si]._writeKind='modal';
        applyShowTargets(SCHED[si]);
        persistSchedShow(SCHED[si]);
      }
      IDX=buildIdx(SCHED);
      closeDjPicker(); renderBudget();
      if(curView==='calendar') go();
      if(curView==='accounting') renderAccounting();
    });
  });
}
document.getElementById('djPickerModal').addEventListener('click',function(e){if(e.target===this)closeDjPicker();});

function addBudgetRow(){ /* called from HTML button */ var mm=bgtMonth||'01'; bgtMonth=mm; renderBudget(); }

function exportBudgetCSV(){
  var lines=['Month,Shows,Total Fee,ROI Target,Proj BS,PY BS,vs PY'];
  for(var mi=1;mi<=12;mi++){
    var mm=mi<10?'0'+mi:''+mi;
    var agg=monthAgg(mm); if(!agg.n&&!agg.tFee) continue;
    lines.push([MNS[mi-1],(agg.n||0),(agg.tFee||''),(getRoiT(mm)||''),(agg.projBS||''),(agg.tPY||''),(agg.projBS&&agg.tPY?agg.projBS-agg.tPY:'')].join(','));
    var shows=get27Shows(mm);
    shows.forEach(function(r){lines.push(['',r.d,'"'+(r.dj||'')+'"',(r.cost||''),(r.py_bs_a||''),(r.py_roi_a||''),'',''].join(','));});
  }
  dlFile(lines.join('\n'),'budget_'+bgtVenue.replace(/ /g,'_')+'_'+bgtYear+'.csv','text/csv');
}
/*                                                                 */


/*                                                                
   V5 COMPLETE REPLACEMENT CODE
   All view functions + accounting tracker
                                                                   */


var DOW_FULL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
var MN_FULL  = ['January','February','March','April','May','June','July',
                'August','September','October','November','December'];
var MN_SH    = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var acctData = {};
var acctOthersData = {};
var specialWeeks = {};
var acctM = 0;
var acctSubTab = 'guest';
var curAcctV = 'Casa Neos Beach Club';
var ACCOUNTING_ONLY_VENUES = ['Claudie','AVA WP','AVA CG','Mila Restaurant'];
var ACCT_OTHER_CATS = [
  {id:'hotel', label:'Hotel'},
  {id:'ground', label:'Ground'},
  {id:'air', label:'Air'},
  {id:'resident_dj', label:'Resident DJ'},
  {id:'light_jockey', label:'Light Jockey'},
  {id:'fire_performance', label:'Pyro'},
  {id:'tech_line', label:'Tech Line'},
  {id:'kryo', label:'Kryo'}
];
/* Month-level spend overrides for Budget → Spend by Category (editable). */
var BGT_CAT_SPEND = {};
var BGT_CUSTOM_CATS = [];
function bgtCatSpendKey(venue, year, mm, catId){ return venue+'|'+year+'|'+mm+'|'+catId; }
function loadBgtCatSpend(){
  try{
    var saved=JSON.parse(localStorage.getItem('rdg_bgt_cat_spend_v1')||'{}')||{};
    Object.keys(saved).forEach(function(k){ if(saved[k]!=null) BGT_CAT_SPEND[k]=saved[k]; });
    var cats=JSON.parse(localStorage.getItem('rdg_bgt_custom_cats_v1')||'[]')||[];
    if(Array.isArray(cats)) BGT_CUSTOM_CATS=cats;
  }catch(e){}
}
function saveBgtCatSpend(){
  try{ localStorage.setItem('rdg_bgt_cat_spend_v1', JSON.stringify(BGT_CAT_SPEND)); }catch(e){}
  try{ localStorage.setItem('rdg_bgt_custom_cats_v1', JSON.stringify(BGT_CUSTOM_CATS)); }catch(e){}
  if(window._fbSave){
    window._fbSave('bgtCatSpend', BGT_CAT_SPEND);
    window._fbSave('bgtCustomCats', BGT_CUSTOM_CATS);
  }
}
loadBgtCatSpend();
function getBgtCatSpendOverride(venue, year, mm, catId){
  var v=BGT_CAT_SPEND[bgtCatSpendKey(venue,year,mm,catId)];
  return v==null?null:+v;
}
function setBgtCatSpendOverride(venue, year, mm, catId, val){
  var k=bgtCatSpendKey(venue,year,mm,catId);
  var before=BGT_CAT_SPEND[k];
  pushUndo('Edit spend category', function(){
    if(before==null) delete BGT_CAT_SPEND[k]; else BGT_CAT_SPEND[k]=before;
    saveBgtCatSpend();
    if(typeof renderBudgetGuestDjTable==='function') renderBudgetGuestDjTable();
  });
  if(val===''||val==null||isNaN(+val)) delete BGT_CAT_SPEND[k];
  else BGT_CAT_SPEND[k]=Math.round(+val);
  saveBgtCatSpend();
}
/* Guest DJ from the calendar, then one row per Resident DJ Calendar column for the location. */
function bgtSpendCategoryRows(venue){
  var rows=[{label:'Guest DJ', sub:'Guest DJ Calendar', ids:null, editable:false}];
  var cols=(typeof residentCols==='function')?residentCols(venue||bgtVenue):[];
  cols.forEach(function(col){
    rows.push({label:col.label, sub:'Resident DJ Calendar', ids:['res:'+col.id], editable:false, resident:true});
  });
  return rows;
}
function bgtLegacySpendRows(){
  var rows=[
    {label:'Guest DJ', sub:'Calendar fees (read-only)', ids:null, editable:false},
    {label:'Resident DJ', sub:'Editable month total', ids:['resident_dj'], editable:true},
    {label:'Hotel', sub:'Editable month total', ids:['hotel'], editable:true},
    {label:'Ground', sub:'Editable month total', ids:['ground'], editable:true},
    {label:'Air', sub:'Editable month total', ids:['air'], editable:true},
    {label:'Pyro', sub:'Editable month total', ids:['fire_performance'], editable:true},
    {label:'Kryo', sub:'Editable month total', ids:['kryo'], editable:true},
    {label:'Others', sub:'Light Jockey + Tech Line', ids:['light_jockey','tech_line'], editable:true}
  ];
  (BGT_CUSTOM_CATS||[]).forEach(function(c){
    if(!c||!c.id) return;
    rows.push({label:c.label||c.id, sub:'Custom · editable', ids:[c.id], editable:true, custom:true});
  });
  return rows;
}
function bgtCatOverrideId(ids){
  if(!ids||!ids.length) return null;
  return ids.length===1?ids[0]:ids.join('+');
}
function bgtCategoryMonthSpend(venue, year, mm, ids){
  if(!ids||!ids.length) return (monthPerf(venue,year,mm).tFee)||0;
  if(String(ids[0]).indexOf('res:')===0){
    return (typeof residentMonthTotal==='function')?residentMonthTotal(venue, year, mm, String(ids[0]).slice(4)):0;
  }
  return bgtLegacyCategoryMonthSpend(venue, year, mm, ids);
}
function bgtLegacyCategoryMonthSpend(venue, year, mm, ids){
  if(!ids||!ids.length) return (monthPerf(venue,year,mm).tFee)||0;
  var oid=bgtCatOverrideId(ids);
  var o=getBgtCatSpendOverride(venue,year,mm,oid);
  if(o!=null) return Math.round(o);
  return bgtOtherCategoryMonthTotal(venue,year,mm,ids);
}
function bgtMonthTotalSpend(venue, year, mm){
  var total=0;
  bgtSpendCategoryRows(venue).forEach(function(row){
    total+=bgtCategoryMonthSpend(venue, year, mm, row.ids)||0;
  });
  return Math.round(total);
}
/* Guest DJ plus every other entertainment category.
   An open month uses that budget total (played fees, still-booked fees, and the other categories).
   A closed month uses the larger of that total and the P&L live-entertainment actual, so prior year is the full spend. */
function bgtFullLiveSpend(venue, year, mm){
  var cat=0;
  try{ cat=+bgtMonthTotalSpend(venue, String(year), mm)||0; }catch(e){ cat=0; }
  if(!isFinite(cat)) cat=0;
  var pnlRaw=(typeof getBgtActual==='function')?getBgtActual(venue, String(year), mm, 'live'):null;
  var pnl=pnlRaw!=null&&isFinite(+pnlRaw)?+pnlRaw:0;
  var today=(typeof TODAY!=='undefined'&&TODAY)?String(TODAY).slice(0,10):'';
  var open=false;
  if(today&&typeof fiscalPeriodRange==='function'){
    var range=fiscalPeriodRange(+year, (parseInt(mm,10)||1)-1);
    open=!!(range&&range.to&&range.to>=today);
  }
  if(open) return cat>0?Math.round(cat):(pnl>0?Math.round(pnl):null);
  var n=Math.max(cat, pnl);
  return n>0?Math.round(n):null;
}
function onBgtCatSpendEdit(el){
  if(!el) return;
  var cat=el.getAttribute('data-cat');
  var mm=el.getAttribute('data-mm');
  if(!cat||!mm) return;
  setBgtCatSpendOverride(bgtVenue,bgtYear,mm,cat,el.value);
  renderBudgetGuestDjTable();
}
function bgtAddSpendCategory(){
  var label=prompt('New spend category name');
  if(!label) return;
  label=String(label).trim();
  if(!label) return;
  var id='custom_'+label.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
  if(!id||id==='custom_') id='custom_'+Date.now();
  if((BGT_CUSTOM_CATS||[]).some(function(c){ return c&&c.id===id; })){
    alert('That category already exists.');
    return;
  }
  BGT_CUSTOM_CATS.push({id:id,label:label});
  saveBgtCatSpend();
  renderBudgetGuestDjTable();
}
function bgtRemoveCustomCategory(id){
  if(!id||!confirm('Remove this custom category? Month overrides for it will stay in storage but the row will hide.')) return;
  BGT_CUSTOM_CATS=(BGT_CUSTOM_CATS||[]).filter(function(c){ return !c||c.id!==id; });
  saveBgtCatSpend();
  renderBudgetGuestDjTable();
}
function djVenuesList(){
  var venues=(typeof CORE_VENUES!=='undefined')?CORE_VENUES.slice():[];
  SCHED.forEach(function(r){ if(r&&r.v&&venues.indexOf(r.v)<0 && HIDE_V.indexOf(r.v)<0) venues.push(r.v); });
  venues.sort();
  return venues;
}
function accountingVenuesList(){
  var base=djVenuesList();
  ACCOUNTING_ONLY_VENUES.forEach(function(v){ if(base.indexOf(v)<0) base.push(v); });
  return base;
}
function isAccountingOnlyVenue(v){ return ACCOUNTING_ONLY_VENUES.indexOf(v)>=0; }
function acctVenue(){ return curView==='accounting' ? curAcctV : curV; }
function fillAcctVenueSelect(){
  var sel=document.getElementById('acctVenueSel');
  if(!sel) return;
  var list=accountingVenuesList();
  if(list.indexOf(curAcctV)<0) curAcctV=list[0]||curV;
  sel.innerHTML=list.map(function(v){
    return '<option value="'+v+'"'+(v===curAcctV?' selected':'')+'>'+v+'</option>';
  }).join('');
}
function selAcctVenue(v){
  curAcctV=v;
  if(isAccountingOnlyVenue(v)){
    acctSubTab='others';
  } else {
    curV=v;
    buildVenTabs(); buildSidebar();
  }
  updateTopbarLogo(curAcctV||curV);
  renderAccounting();
}
function setAcctSubTab(tab){
  acctSubTab=tab==='others'?'others':'guest';
  renderAccounting();
}

/* ???????????????????????????????????????????????????????????????????
   FIREBASE REAL-TIME SYNC
   All UI mutations (add/edit/delete show, special weeks, ROI rules,
   fee tiers, budget) are written to Firebase so every browser sees
   the same state instantly.
   ??????????????????????????????????????????????????????????????????? */
