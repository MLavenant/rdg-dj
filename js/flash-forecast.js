function flashPyBits(venue, date){
  if(typeof resolvePyFields!=='function' || !venue || !date) return null;
  var f=resolvePyFields(venue, date);
  if(!f || !f.py_dj) return null;
  var fee=f.py_fee!=null && isFinite(+f.py_fee) ? +f.py_fee : null;
  var bs=f.py_bs_a!=null && isFinite(+f.py_bs_a) ? +f.py_bs_a : null;
  var roi=f.py_roi_a!=null && isFinite(+f.py_roi_a) ? +f.py_roi_a : null;
  if(roi==null && fee>0 && bs!=null) roi=bs/fee;
  var roiT=f.py_roi_t!=null && isFinite(+f.py_roi_t) ? +f.py_roi_t : null;
  var bsT=f.py_bs_m!=null && isFinite(+f.py_bs_m) ? +f.py_bs_m : null;
  return {dj:f.py_dj, fee:fee, roi:roi, bs:bs, roiT:roiT, bsT:bsT};
}
/* Grey 2025 line, full width under each MTD show. Same idea as the week's Performance Summary rows. */
function flashPyLine(py, pyY, row){
  var tag='<span class="flash-py-yr">'+pyY+'</span>';
  if(!py){
    return '<tr class="flash-py-line"><td class="l">'+tag+'</td><td class="l" colspan="6">no show on this date</td></tr>';
  }
  var gap=(row&&row.bs!=null&&py.bs!=null&&typeof mrVar==='function')?mrVar(row.bs, py.bs, false):null;
  var rn=function(v){ return (typeof rx==='function'&&v!=null)?rx(v):'\u2014'; };
  return '<tr class="flash-py-line"><td class="l">'+tag+'</td>'
    +'<td class="l"><b>'+_escHtml(py.dj)+'</b></td>'
    +'<td>'+(py.fee!=null?mrMoney(py.fee):'\u2014')+'</td>'
    +'<td>'+rn(py.roi)+'</td>'
    +'<td>'+rn(py.roiT)+'</td>'
    +'<td>'+(py.bs!=null?mrMoney(py.bs)+flashGapMark(gap):'\u2014')+'</td>'
    +'<td>'+(py.bsT!=null?mrMoney(py.bsT):'\u2014')+'</td></tr>';
}
/* Grey prior-year line. yr adds a "2025"-style tag so last year is never mistaken for this year. */
function flashPyEm(text, yr){
  var tag=yr?'<span class="flash-py-yr">'+yr+'</span>':'';
  return '<em class="flash-py">'+tag+text+'</em>';
}
function flashArrow(actual, prior, favorableWhen){
  if(typeof bgtMove==='function') return bgtMove(actual, prior, favorableWhen);
  return '';
}
/* Prior-year guest DJ fees over the same MTD window, even when the P&L prior year is blank. */
function flashPyGuestFees(venue, meta){
  if(!venue||!meta||typeof mrPeriodMeta!=='function'||typeof wmGuestDjSpend!=='function') return null;
  var pyMeta=mrPeriodMeta(meta.year-1, meta.period);
  if(meta.mtd&&meta.from&&meta.to&&typeof wmAddDays==='function'&&typeof wmSpan==='function'){
    var pyTo=wmAddDays(pyMeta.from, wmSpan(meta.from, meta.to));
    if(pyMeta.to&&pyTo>pyMeta.to) pyTo=pyMeta.to;
    pyMeta=Object.assign({}, pyMeta, {to:pyTo});
  }
  return wmGuestDjSpend(venue, pyMeta);
}
/* Every guest DJ fee on the calendar for the fiscal month, including nights still ahead. */
function flashFullGuestFees(venue, meta){
  if(!venue||!meta||typeof mrPeriodMeta!=='function'||typeof mrShows!=='function') return null;
  var sum=0, any=false;
  mrShows(venue, mrPeriodMeta(meta.year, meta.period)).forEach(function(r){
    var n=(typeof mrFee==='function')?mrFee(r):null;
    if(n!=null){ sum+=n; any=true; }
  });
  return any?Math.round(sum):null;
}
/* Guest DJ budget for the full fiscal month, the same figure the calendar uses. */
function flashFullBudget(venue, meta){
  if(!venue||!meta) return null;
  var mm=meta.period<10?'0'+meta.period:String(meta.period);
  if(typeof calGuestDjBudget==='function'){
    var g=calGuestDjBudget(venue, meta.year, mm);
    if(g&&g.amount!=null&&isFinite(+g.amount)) return +g.amount;
  }
  return typeof mrLiveBudget==='function'?mrLiveBudget(venue, meta):null;
}
function flashDetailPage(p, meta){
  var n=p.now||{}, y=p.py||{};
  var year=(meta&&meta.year)?meta.year:2026;
  var pyY=year-1;
  var bsNow=p.beat&&p.beat.bs;
  var bsPy=p.pyBeat&&p.pyBeat.bs;
  var feeNow=n.guest!=null?n.guest:null;
  var feePy=y.guest!=null?y.guest:flashPyGuestFees(p.venue, meta);
  var bsVar=(typeof mrVar==='function')?mrVar(bsNow, bsPy):{cls:'',text:''};
  var feeVar=(typeof mrVar==='function')?mrVar(feeNow, feePy, true):{cls:'',text:''};
  var marginNow=flashBsMargin(feeNow, bsNow);
  var marginPy=flashBsMargin(feePy, bsPy);
  var marginVar=(typeof mrPp==='function')?mrPp(marginNow, marginPy, true):{cls:'',text:''};
  var feesFull=flashFullGuestFees(p.venue, meta);
  var budgetFull=flashFullBudget(p.venue, meta);
  var h='<div class="bp-page bp-deck mr-venue"><div class="bp-deck-hd"><div><div class="bp-deck-kicker">'+_escHtml(p.label)+'</div><b>'+_escHtml(meta.label||'')+'</b><em>'+_escHtml(meta.range||'')+'</em></div><img src="assets/rdg-logo.png" alt="RDG"></div><div class="bp-deck-body">';
  h+='<div class="mr-pdf-metrics">';
  h+='<div><span>BS '+year+' vs '+pyY+' MTD</span><b>'+mrMoney(bsNow)+'</b>'+mrLy(pyY+' '+mrMoney(bsPy))+'<i class="'+bsVar.cls+'">'+bsVar.text+'</i></div>';
  h+='<div><span>DJ fees '+year+' vs '+pyY+' MTD</span><b>'+mrMoney(feeNow)+'</b>'+mrLy(pyY+' '+mrMoney(feePy))+'<i class="'+feeVar.cls+'">'+feeVar.text+'</i></div>';
  h+='<div><span>Margins</span><b>'+mrPct(marginNow)+'</b>'+mrLy('DJ fees \u00f7 BS')+mrLy(pyY+' '+mrPct(marginPy))+'<i class="'+marginVar.cls+'">'+marginVar.text+'</i></div>';
  h+='<div><span>Total Guest DJ Fees</span><b>'+mrMoney(feesFull)+'</b><em>Full month</em></div>';
  h+='<div><span>Guest DJ budget</span><b>'+mrMoney(budgetFull)+'</b><em>Full month</em></div>';
  h+='</div>';
  h+='<table class="mr-pdf-tbl flash-show"><thead><tr><th class="l">Date</th><th class="l">DJ</th><th>DJ fee</th><th>ROI</th><th>ROI target</th><th>BS actual</th><th>BS target</th></tr></thead><tbody>';
  if(!p.rows||!p.rows.length) h+='<tr><td class="l" colspan="7">No performances this month.</td></tr>';
  (p.rows||[]).forEach(function(row){
    var tone=(typeof mrRoiClass==='function')?mrRoiClass(row):'';
    var py=flashPyBits(p.venue, row.d);
    h+='<tr'+(tone?' class="'+tone+'"':'')+'>'
      +'<td class="l"><b>'+_escHtml(typeof mrDayLabel==='function'?mrDayLabel(row.d):row.d)+'</b></td>'
      +'<td class="l flash-now"><b>'+_escHtml(row.dj)+'</b></td>'
      +'<td class="flash-now"><b>'+mrMoney(row.fee)+'</b></td>'
      +'<td class="flash-now"><b>'+(typeof rx==='function'?rx(row.roiA):'\u2014')+'</b></td>'
      +'<td class="flash-tgt">'+(typeof rx==='function'?rx(row.roiT):'\u2014')+'</td>'
      +'<td class="flash-now"><b>'+mrMoney(row.bs)+'</b></td>'
      +'<td class="flash-tgt">'+mrMoney(row.bsT)+'</td></tr>'
      +flashPyLine(py, pyY, row);
  });
  h+='</tbody></table></div></div>';
  return h;
}
function flashGapMark(gap){
  if(!gap || !gap.text || gap.text==='\u2014' || gap.text==='-') return '';
  return ' <i class="'+(gap.cls||'')+'">'+gap.text+'</i>';
}
function flashUnder(main, priorText, now, prior, favorable, yr){
  var gap=(arguments.length>2 && prior!=null && priorText && typeof mrVar==='function')?mrVar(now, prior, favorable==='under'):null;
  var sub=priorText?flashPyEm(priorText+(gap?flashGapMark(gap):''), yr):'';
  return '<td class="flash-now"><b>'+main+'</b>'+sub+'</td>';
}
function flashCompareCards(title, sub, kicker, cards){
  var h='<div class="bp-page bp-deck mr-fill flash-cards"><div class="bp-deck-hd"><div><div class="bp-deck-kicker">'+_escHtml(kicker||'Weekly Live Entertainment Meeting')+'</div><b>'+_escHtml(title)+'</b><em>'+_escHtml(sub||'')+'</em></div><img src="assets/rdg-logo.png" alt="RDG"></div><div class="bp-deck-body"><div class="mr-pdf-locs">';
  (cards||[]).forEach(function(c){
    var solo=!c.hasPy;
    h+='<section class="mr-pdf-loc"><h3>'+_escHtml(c.label)+'</h3><div class="mr-cmp'+(solo?' mr-cmp-one':'')+'">';
    h+='<span class="mr-c-hd"></span><span class="mr-c-hd">'+c.year+'</span>'+(solo?'':'<span class="mr-c-hd">'+c.pyYear+'</span>');
    (c.rows||[]).forEach(function(r){
      h+='<span class="mr-c-lab">'+r.label+'</span><b class="mr-c-now">'+r.now+'</b>';
      if(!solo) h+='<b class="mr-c-py">'+r.py+flashGapMark(r.gap)+'</b>';
    });
    h+='</div></section>';
  });
  h+='</div></div></div>';
  return h;
}
function flashStatCard(label, year, pyYear, now, py, hasPy){
  now=now||{}; py=py||{};
  function money(n){ return (typeof mrMoney==='function')?mrMoney(n):'\u2014'; }
  function pct(n){ return (typeof mrPct==='function')?mrPct(n):'\u2014'; }
  function gap(a,b,lower){ return (typeof mrVar==='function')?mrVar(a,b,!!lower):null; }
  function pp(a,b,lower){ return (typeof mrPp==='function')?mrPp(a,b,!!lower):null; }
  return {
    label:label, year:year, pyYear:pyYear, hasPy:hasPy!==false,
    rows:[
      {label:'<i class="bp-arr"></i>Bottle Service Sales', now:money(now.bs), py:money(py.bs), gap:gap(now.bs, py.bs)},
      {label:'Guest DJ', now:money(now.guest), py:money(py.guest), gap:gap(now.guest, py.guest, true)},
      {label:'DJ Cost Ratio', now:pct(now.margin), py:pct(py.margin), gap:pp(now.margin, py.margin, true)},
      {label:'ROI % Beat', now:pct(now.beat), py:pct(py.beat), gap:pp(now.beat, py.beat)}
    ]
  };
}
function flashShowBsMin(venue, sh){
  var bsMin=sh&&sh.bsMin!=null?+sh.bsMin:null;
  if(!(bsMin>0) && typeof showTargets==='function'){
    var tgt=showTargets({v:venue, venue:venue, d:sh&&sh.date, fee:+(sh&&sh.fee)||0, cost:+(sh&&sh.fee)||0});
    if(tgt && tgt.bs_m!=null) bsMin=+tgt.bs_m;
  }
  return bsMin;
}
function flashWeekVenueStats(v){
  var bs=0, fee=0, sales=0, beats=0, measured=0, hasBs=false, hasFee=false, hasSales=false;
  (v.shows||[]).forEach(function(sh){
    if(sh.bsActual!=null && isFinite(+sh.bsActual)){ bs+=+sh.bsActual; hasBs=true; }
    if(sh.fee!=null && isFinite(+sh.fee)){ fee+=+sh.fee; hasFee=true; }
    var min=flashShowBsMin(v.venue, sh);
    if(sh.bsActual!=null && min>0){ measured++; if(+sh.bsActual>=min) beats++; }
    if(typeof mrDaySales==='function' && sh.date){
      var s=mrDaySales(v.venue, sh.date);
      if(s!=null && isFinite(+s)){ sales+=+s; hasSales=true; }
    }
  });
  return {sales:hasSales?sales:null, bs:hasBs?bs:null, guest:hasFee?fee:null, margin:flashBsMargin(hasFee?fee:null, hasBs?bs:null), beat:measured?beats/measured:null};
}
function flashWeekPyStats(v){
  var bs=0, fee=0, sales=0, beats=0, measured=0, hasBs=false, hasFee=false, hasSales=false, any=false;
  (v.shows||[]).forEach(function(sh){
    if(typeof resolvePyFields!=='function') return;
    var f=resolvePyFields(v.venue, sh.date);
    if(!f || !f.py_dj) return;
    any=true;
    if(f.py_bs_a!=null && isFinite(+f.py_bs_a)){ bs+=+f.py_bs_a; hasBs=true; }
    if(f.py_fee!=null && isFinite(+f.py_fee)){ fee+=+f.py_fee; hasFee=true; }
    if(f.py_beat!=null){ measured++; if(+f.py_beat) beats++; }
    else if(f.py_bs_a!=null && f.py_bs_m>0){ measured++; if(+f.py_bs_a>=+f.py_bs_m) beats++; }
    if(f.py_date && typeof mrDaySales==='function'){
      var s=mrDaySales(v.venue, f.py_date);
      if(s!=null && isFinite(+s)){ sales+=+s; hasSales=true; }
    }
  });
  return {any:any, sales:hasSales?sales:null, bs:hasBs?bs:null, guest:hasFee?fee:null, margin:flashBsMargin(hasFee?fee:null, hasBs?bs:null), beat:measured?beats/measured:null};
}
function flashWeekCardPage(venues, range){
  var year=range&&range.mon?+String(range.mon).slice(0,4):2026;
  var order=['MILA Lounge','Casa Neos Lounge','Casa Neos Beach Club'];
  var by={};
  (venues||[]).forEach(function(v){ by[v.venue]=v; });
  var cards=order.map(function(vn){
    var v=by[vn]||{venue:vn, shows:[]};
    var py=flashWeekPyStats(v);
    var label=(typeof mrLabel==='function')?mrLabel(vn):vn;
    return flashStatCard(label, year, year-1, flashWeekVenueStats(v), py, py.any);
  });
  var sub=(typeof _fmtVipWeekLabel==='function')?_fmtVipWeekLabel(typeof _vipWeekOffset!=='undefined'?_vipWeekOffset:0):'';
  return flashCompareCards('Last Week', sub, 'Weekly Live Entertainment Meeting', cards);
}
function flashMtdCardPage(pack){
  var meta=pack.meta||{};
  var year=meta.year||2026;
  var cards=(pack.venues||[]).map(function(p){
    var n=p.now||{}, y=p.py||{};
    var now={sales:n.sales, bs:p.beat&&p.beat.bs, guest:n.guest, margin:flashBsMargin(n.guest, p.beat&&p.beat.bs), beat:p.beat&&p.beat.rate};
    var py={sales:y.sales, bs:p.pyBeat&&p.pyBeat.bs, guest:y.guest, margin:flashBsMargin(y.guest, p.pyBeat&&p.pyBeat.bs), beat:p.pyBeat&&p.pyBeat.rate};
    return flashStatCard(p.label, year, year-1, now, py, !!p.py);
  });
  return flashCompareCards(meta.label||'Month to date', meta.range||'', 'Weekly Live Entertainment Meeting', cards);
}
function flashYtdCardPage(meta){
  if(!meta || !meta.year || !meta.period || typeof mrPeriodMeta!=='function' || typeof mrVenuePack!=='function') return '';
  var year=meta.year;
  var order=(typeof MR_ORDER!=='undefined'&&MR_ORDER.length)?MR_ORDER:['MILA Lounge','Casa Neos Lounge','Casa Neos Beach Club'];
  var firstMeta=mrPeriodMeta(year, 1);
  var ytdRange=(firstMeta&&firstMeta.from&&meta.to)?(firstMeta.from+' \u2013 '+meta.to):('Jan \u2013 '+(meta.label||year));
  var cards=order.map(function(vn){
    var nSales=0, hasNSales=false, nBs=0, hasNBs=false, nGuest=0, hasNGuest=false, nHit=0, nN=0;
    var pSales=0, hasPSales=false, pBs=0, hasPBs=false, pGuest=0, hasPGuest=false, pHit=0, pN=0, hasPy=false;
    for(var per=1; per<=meta.period; per++){
      var pm=mrPeriodMeta(year, per);
      var vp=mrVenuePack(vn, pm);
      if(!vp) continue;
      var n=vp.now||{}, y=vp.py||null, b=vp.beat||{}, pb=vp.pyBeat||{};
      if(n.sales!=null&&isFinite(+n.sales)){ nSales+=+n.sales; hasNSales=true; }
      if(b.bs!=null&&isFinite(+b.bs)){ nBs+=+b.bs; hasNBs=true; }
      if(n.guest!=null&&isFinite(+n.guest)){ nGuest+=+n.guest; hasNGuest=true; }
      if(b.n){ nHit+=(+b.hit||0); nN+=(+b.n||0); }
      if(y){
        hasPy=true;
        if(y.sales!=null&&isFinite(+y.sales)){ pSales+=+y.sales; hasPSales=true; }
        if(pb.bs!=null&&isFinite(+pb.bs)){ pBs+=+pb.bs; hasPBs=true; }
        if(y.guest!=null&&isFinite(+y.guest)){ pGuest+=+y.guest; hasPGuest=true; }
        if(pb.n){ pHit+=(+pb.hit||0); pN+=(+pb.n||0); }
      }
    }
    var now={sales:hasNSales?nSales:null, bs:hasNBs?nBs:null, guest:hasNGuest?nGuest:null, margin:flashBsMargin(hasNGuest?nGuest:null, hasNBs?nBs:null), beat:nN?nHit/nN:null};
    var py={sales:hasPSales?pSales:null, bs:hasPBs?pBs:null, guest:hasPGuest?pGuest:null, margin:flashBsMargin(hasPGuest?pGuest:null, hasPBs?pBs:null), beat:pN?pHit/pN:null};
    var lbl=(typeof mrLabel==='function')?mrLabel(vn):vn;
    return flashStatCard(lbl, year, year-1, now, py, hasPy);
  });
  return flashCompareCards('YTD '+year, ytdRange, 'Weekly Live Entertainment Meeting', cards);
}
function flashBsMargin(guest, bs){
  if(!(+bs>0) || guest==null || !isFinite(+guest)) return null;
  return +guest/+bs;
}
function flashPlanMoney(n){
  if(n==null||!isFinite(+n)) return '\u2014';
  return (typeof $k==='function')?$k(n):String(n);
}
function flashPlanRoi(bs, fee){
  if(!(fee>0)||bs==null||!isFinite(+bs)) return '\u2014';
  return (typeof rx==='function')?rx(bs/fee):(bs/fee).toFixed(1)+'x';
}
function flashPlanDelta(n, lowerIsBetter){
  if(n==null||!isFinite(+n)) return '<span class="fp-na">\u2014</span>';
  var v=+n;
  var good=lowerIsBetter?v<0:v>0;
  var cls=v===0?'':(good?'fp-good':'fp-bad');
  var sign=v>0?'+':(v<0?'\u2212':'');
  return '<b class="'+cls+'">'+sign+flashPlanMoney(Math.abs(v))+'</b>';
}
/* Dollar variance with a small arrow. lowerIsBetter marks a drop in DJ fee as green. */
function flashPlanStatus(st){
  st=String(st||'').trim();
  if(!st||st==='Not set') return '<span class="fp-na">\u2014</span>';
  if(typeof FA_FIN!=='undefined'&&FA_FIN.indexOf(st)>=0) return '<span class="fp-na">\u2014</span>';
  var cls=st==='Confirmed'?'fp-st-ok':(st==='Hold 1'?'fp-st-hold':(st==='Offer sent'?'fp-st-offer':''));
  return '<span class="'+cls+'" title="'+_escHtml(st)+'">'+_escHtml(st)+'</span>';
}
function flashPlanVar(now, prior, lowerIsBetter){
  if(now==null||prior==null||!isFinite(+now)||!isFinite(+prior)) return '<span class="fp-na">\u2014</span>';
  var diff=+now-+prior;
  var cls=diff===0?'':((lowerIsBetter?diff<0:diff>0)?'fp-good':'fp-bad');
  var arrow=diff>0?'\u25B2':(diff<0?'\u25BC':'\u2013');
  return '<b class="fp-var '+cls+'"><i>'+arrow+'</i>'+flashPlanMoney(Math.abs(diff))+'</b>';
}
function flashPlanBook(name, fee, status, varianceHtml, where){
  var st=status||'';
  if(typeof FA_FIN!=='undefined' && FA_FIN.indexOf(st)>=0) st='';
  var variance=varianceHtml||'';
  var inline=where==='inline'&&variance?variance:'';
  var below=where!=='inline'&&variance?('<div class="fp-under">'+variance+'</div>'):'';
  return '<div class="fp-book"><b><span class="fp-nm">'+_escHtml(name||'\u2014')+'</span>'+inline+'</b><span>'+(fee!=null?flashPlanMoney(fee):'\u2014')+'</span>'
    +below
    +(st?'<i>'+_escHtml(st)+'</i>':'')+'</div>';
}
function flashPlanPct(now, base, lowerIsBetter){
  if(now==null||base==null||!isFinite(+now)||!isFinite(+base)||!(+base)) return '<span class="fp-na">\u2014</span>';
  var pct=((+now)-(+base))/Math.abs(+base)*100;
  if(Math.abs(pct)<0.05) return '<b class="fp-pct">0%</b>';
  var good=lowerIsBetter?pct<0:pct>0;
  var sign=pct>0?'+':'\u2212';
  var abs=Math.abs(pct);
  var num=abs>=10?String(Math.round(abs)):(Math.round(abs*10)/10).toFixed(1);
  return '<b class="fp-pct '+(good?'fp-good':'fp-bad')+'">'+sign+num+'%</b>';
}
function flashPlanYtdPct(g, series){
  var keys=(series||[]).map(function(s){ return s.key; });
  if(keys.indexOf('spend')>=0){
    return '<span>vs target '+flashPlanPct(g.spend, g.target, true)+'</span><span>vs PY '+flashPlanPct(g.spend, g.py, true)+'</span>';
  }
  return '<span>vs target '+flashPlanPct(g.bsT, g.bsBudget, false)+'</span><span>vs PY '+flashPlanPct(g.bsT, g.pyBs, false)+'</span>';
}
function flashPlanYtdGroup(venue, cells, groups){
  var ytd={label:'YTD', ytd:true, spend:null, target:null, py:null, bsT:null, pyBs:null, bsBudget:null};
  function add(key, val){
    if(val==null||!isFinite(+val)) return;
    ytd[key]=(ytd[key]==null?0:+ytd[key])+(+val);
  }
  var built=false;
  try{
    var last=cells.length?cells[cells.length-1].month:null;
    if(last&&last.mi!=null&&typeof _bpShiftMonth==='function'&&typeof _bpVenueMonth==='function'){
      for(var step=last.mi; step>=0; step--){
        var m=_bpShiftMonth(last, step-last.mi);
        var vm=_bpVenueMonth(venue, m);
        var guest=(typeof calGuestDjBudget==='function')?calGuestDjBudget(venue, m.year, m.mm):null;
        var target=guest&&guest.amount!=null&&isFinite(+guest.amount)?+guest.amount:(vm&&vm.budget!=null?+vm.budget:null);
        add('spend', vm?vm.planned:null);
        add('target', target);
        add('py', vm&&vm.py?vm.py.fee:null);
        add('bsT', vm?vm.bsT:null);
        add('pyBs', vm&&vm.py?vm.py.bs:null);
        if(typeof getBgtPlan==='function') add('bsBudget', getBgtPlan(venue, String(m.year), m.mm, 'bs'));
      }
      built=true;
    }
  }catch(eYtd){}
  if(!built) groups.forEach(function(g){
    add('spend', g.spend); add('target', g.target); add('py', g.py); add('bsT', g.bsT); add('pyBs', g.pyBs); add('bsBudget', g.bsBudget);
  });
  return ytd;
}
function flashPlanMeter(actual, target){
  if(actual==null||!isFinite(+actual)) return '<span class="fp-na">No 2026 data</span>';
  if(target==null||!(+target>0)) return '<span class="fp-na">\u2014</span>';
  return flashPlanVar(actual, target, false);
}
function flashPlanChart(title, groups, series){
  var max=0, ytdMax=0;
  (groups||[]).forEach(function(g){
    (series||[]).forEach(function(s){
      var n=g[s.key];
      if(n==null || !isFinite(+n) || !(+n>0)) return;
      if(g.ytd){ if(+n>ytdMax) ytdMax=+n; }
      else if(+n>max) max=+n;
    });
  });
  if(!(max>0)) max=1;
  if(!(ytdMax>0)) ytdMax=1;
  var h='<div class="flash-chart">'+(title?'<div class="flash-chart-hd">'+_escHtml(title)+'</div>':'')+'<div class="flash-chart-row">';
  function bar(g, s){
    var n=g[s.key];
    var scale=g.ytd?ytdMax:max;
    var pct=(n!=null && isFinite(+n) && +n>0)?Math.max(8, Math.round(+n/scale*100)):0;
    var cls=s.cls;
    if(s.key==='spend' || s.key==='bsNow'){
      var mark=s.key==='bsNow'?'bsT':'target';
      var higherBetter=s.key==='bsNow';
      if(g[mark]!=null && isFinite(+g[mark]) && n!=null){
        var over=higherBetter?(+n<+g[mark]):(+n>+g[mark]);
        cls=over?'is-over':'is-under';
      }
    }
    return '<div class="flash-chart-bar '+cls+'"><span class="track"><b>'+(n!=null&&isFinite(+n)?flashPlanMoney(n):'\u2014')+'</b><i style="height:'+pct+'%"></i></span></div>';
  }
  (groups||[]).forEach(function(g){
    var lead=(series||[]).filter(function(s){ return s.key==='spend'; });
    var rest=(series||[]).filter(function(s){ return s.key!=='spend'; });
    h+='<div class="flash-chart-m'+(g.ytd?' fp-ytd':'')+'"><em>'+_escHtml(g.label||'')+'</em><div class="flash-chart-bars">';
    lead.forEach(function(s){ h+=bar(g, s); });
    if(rest.length){
      h+='<div class="flash-chart-pair">';
      rest.forEach(function(s){ h+=bar(g, s); });
      h+='</div>';
    }
    h+='</div></div>';
  });
  h+='</div><div class="flash-chart-key">';
  (series||[]).forEach(function(s){
    h+='<span class="'+s.cls+'">'+_escHtml(s.name)+'</span>';
  });
  h+='</div></div>';
  return h;
}
function flashPlanSlide(data, n, of){
  var ms=data.months||[];
  var venue=_bpVenue;
  var cells=(data.grid&&data.grid[venue])||[];
  var h='<div class="bp-page bp-deck flash-plan">';
  h+='<div class="bp-deck-hd"><div><span class="bp-deck-kicker">Three Month Booking Plan \u00b7 '+n+' of '+of+'</span>'
    +'<b>'+_escHtml(venue)+'</b>'
    +'<em>'+_escHtml(ms.length?(ms[0].label+' \u2013 '+ms[ms.length-1].label):'')+'</em></div>'
    +'<img src="assets/rdg-logo.png" alt="RDG"></div>';
  h+='<div class="bp-deck-body">';
  var planYear=(ms[0]&&ms[0].year)||2027;
  var pyYear=planYear-1;
  h+='<div class="bp-deck-sec bp-sec-1"><span>01</span>Guest DJ spend<em>'+planYear+' against target and prior year. Bottle service is the target against '+pyYear+'.</em></div>';
  var groups=[];
  cells.forEach(function(c){
    var guest=(typeof calGuestDjBudget==='function')?calGuestDjBudget(venue, c.month.year, c.month.mm):null;
    var target=guest&&guest.amount!=null&&isFinite(+guest.amount)?+guest.amount:c.budget;
    var bsBudget=(typeof getBgtPlan==='function')?getBgtPlan(venue, String(c.month.year), c.month.mm, 'bs'):null;
    groups.push({
      label:c.month.label||c.month.short,
      spend:c.planned||0,
      target:target,
      py:c.py&&c.py.fee!=null?c.py.fee:null,
      bsT:c.bsT!=null?c.bsT:null,
      pyBs:c.py&&c.py.bs!=null?c.py.bs:null,
      bsBudget:bsBudget!=null&&isFinite(+bsBudget)?+bsBudget:null
    });
  });
  groups.push(flashPlanYtdGroup(venue, cells, groups));
  h+='<div class="fp-chart-box">'+flashPlanChart('Guest DJ spend', groups, [
    {key:'spend', name:String(planYear), cls:'is-year'},
    {key:'target', name:'Target', cls:'is-target'},
    {key:'py', name:'PY', cls:'is-py'}
  ])+'</div>';
  h+='<div class="fp-chart-box">'+flashPlanChart('Bottle service', groups, [
    {key:'bsT', name:'Target', cls:'is-target'},
    {key:'pyBs', name:String(pyYear), cls:'is-py'}
  ])+'</div>';
  h+='<div class="bp-deck-sec bp-sec-2"><span>02</span>Performances<em>DJ fees beside '+pyYear+', then bottle service target against '+pyYear+'.</em></div>';
  h+='<table class="flash-plan-shows"><colgroup><col class="c-date"><col class="c-artist"><col class="c-st"><col class="c-py"><col class="c-yr"><col class="c-yr"><col class="c-var"><col class="c-yr"><col class="c-yr"><col class="c-var"></colgroup>'
    +'<thead><tr class="flash-plan-group"><th class="l" rowspan="2">Date</th><th class="l" rowspan="2">'+planYear+' artist</th><th class="l fp-st" rowspan="2">Status</th><th class="l fp-py" rowspan="2">PY</th><th class="fp-fees" colspan="3">DJ fees</th><th class="fp-bs" colspan="3">Bottle service</th></tr>'
    +'<tr><th>'+planYear+'</th><th class="fp-pyh">PY</th><th class="fp-varc">Var.</th>'
    +'<th class="fp-bs">'+planYear+'</th><th class="fp-pyh">PY</th><th class="fp-varc">Var.</th></tr></thead><tbody>';
  cells.forEach(function(c){
    var rows=(c.rows||[]).slice().sort(function(a,b){ return a.d<b.d?-1:(a.d>b.d?1:0); });
    var feeNow=c.planned!=null?+c.planned:null;
    var feePy=c.py&&c.py.fee!=null?+c.py.fee:null;
    var bsNow=c.bsT!=null?+c.bsT:null;
    var bsPy=c.py&&c.py.bs!=null?+c.py.bs:null;
    h+='<tr class="flash-plan-month"><td class="l" colspan="4"><b>'+_escHtml(c.month.label)+'</b></td>'
      +'<td>'+(feeNow!=null?flashPlanMoney(feeNow):'\u2014')+'</td>'
      +'<td>'+(feePy!=null?flashPlanMoney(feePy):'\u2014')+'</td>'
      +'<td class="fp-varc">'+flashPlanVar(feeNow, feePy, true)+'</td>'
      +'<td class="fp-bs">'+(bsNow!=null?flashPlanMoney(bsNow):'\u2014')+'</td>'
      +'<td>'+(bsPy!=null?flashPlanMoney(bsPy):'\u2014')+'</td>'
      +'<td class="fp-varc">'+flashPlanVar(bsNow, bsPy, false)+'</td></tr>';
    if(!rows.length){
      h+='<tr><td class="l fp-na" colspan="10">No performances</td></tr>';
      return;
    }
    rows.forEach(function(r){
      var ly=(typeof _bpLyShow==='function')?_bpLyShow(venue, r.d):null;
      var bsTarget=r.bs_m!=null&&isFinite(+r.bs_m)?+r.bs_m:null;
      var pyFee=ly&&ly.fee!=null&&isFinite(+ly.fee)?+ly.fee:null;
      var pyBs=ly&&ly.bs!=null&&isFinite(+ly.bs)?+ly.bs:null;
      var fee=r.fee!=null&&isFinite(+r.fee)?+r.fee:null;
      h+='<tr><td class="l"><b>'+(typeof _bpDay==='function'?_bpDay(r.d):_escHtml(r.d))+'</b></td>'
        +'<td class="l fp-who"><b class="fp-artist">'+_escHtml(r.dj||'TBD')+'</b></td>'
        +'<td class="fp-st">'+flashPlanStatus(r.status)+'</td>'
        +'<td class="l fp-py">'+(ly&&ly.dj?_escHtml(ly.dj):'<span class="fp-na">\u2014</span>')+'</td>'
        +'<td>'+(fee!=null?flashPlanMoney(fee):'\u2014')+'</td>'
        +'<td>'+(pyFee!=null?flashPlanMoney(pyFee):'\u2014')+'</td>'
        +'<td class="fp-varc">'+flashPlanVar(fee, pyFee, true)+'</td>'
        +'<td class="fp-bs">'+flashPlanMoney(bsTarget)+'</td>'
        +'<td>'+(pyBs!=null?flashPlanMoney(pyBs):'\u2014')+'</td>'
        +'<td class="fp-varc">'+flashPlanVar(bsTarget, pyBs, false)+'</td></tr>';
    });
  });
  if(!cells.length) h+='<tr><td class="l" colspan="10">No performances in this window.</td></tr>';
  h+='</tbody></table>';
  h+='</div>';
  h+='<div class="bp-deck-ft"><span>Prepared '+(typeof _bpFmtDate==='function'?_escHtml(_bpFmtDate(_bpNow())):'')+'</span><span>Riviera Dining Group \u00b7 Entertainment</span></div>';
  h+='</div>';
  return h;
}
function flashBookingSlides(){
  if(typeof _bpCompute!=='function' || typeof BP_VENUES==='undefined' || typeof _bpCoverHtml!=='function') return '';
  var savedVenue=(typeof _bpVenue!=='undefined')?_bpVenue:null;
  var savedOffset=(typeof _bpOffset!=='undefined')?_bpOffset:0;
  var savedAnchor=(typeof _bpAnchorOverride!=='undefined')?_bpAnchorOverride:null;
  var h='', period='';
  try{
    /* Three months starting three months after the meeting month.
       November's meeting shows February, March, and April. Not the calendar month that happens to be open. */
    _bpAnchorOverride=(typeof wmReportingAnchor==='function')?wmReportingAnchor():null;
    _bpOffset=3;
    BP_VENUES.forEach(function(v, i){
      _bpVenue=v;
      var data=_bpCompute();
      if(!period && data.months && data.months.length) period=data.months[0].label+' \u2013 '+data.months[data.months.length-1].label;
      if(i===0) h+='<div class="flash-slide">'+_bpCoverHtml('Three Month Booking Plan', period+' \u00b7 Beach Club \u00b7 CN Lounge \u00b7 MILA', '')+'</div>';
      h+='<div class="flash-slide">'+flashPlanSlide(data, i+1, BP_VENUES.length)+'</div>';
    });
  }catch(ePlan){}
  if(typeof _bpOffset!=='undefined') _bpOffset=savedOffset;
  if(typeof _bpVenue!=='undefined') _bpVenue=savedVenue;
  if(typeof _bpAnchorOverride!=='undefined') _bpAnchorOverride=savedAnchor;
  return h;
}
function flashFitDeck(page){
  var body=page.querySelector('.bp-deck-body');
  if(!body) return;
  var old=body.querySelector('[data-flash-fit]');
  if(old){
    while(old.firstChild) body.insertBefore(old.firstChild, old);
    old.remove();
  }
  var room=body.clientHeight, need=body.scrollHeight;
  if(need>room && room>0){
    var s=room/need*0.97;
    var inner=document.createElement('div');
    inner.setAttribute('data-flash-fit','1');
    inner.style.transformOrigin='top left';
    inner.style.transform='scale('+s.toFixed(4)+')';
    inner.style.width=(100/s).toFixed(2)+'%';
    while(body.firstChild) inner.appendChild(body.firstChild);
    body.appendChild(inner);
  }
}
function flashFitSlides(){
  var host=document.getElementById('vipBody');
  if(!host) return;
  var avail=host.clientWidth;
  if(avail<80){
    flashFitSlides._tries=(flashFitSlides._tries||0)+1;
    if(flashFitSlides._tries<8){ requestAnimationFrame(flashFitSlides); return; }
  }
  flashFitSlides._tries=0;
  host.querySelectorAll('.flash-slide').forEach(function(slide){
    var page=slide.querySelector('.bp-page');
    if(!page) return;
    page.style.transform='none';
    slide.style.height='auto';
    flashFitDeck(page);
    var nat=page.offsetWidth||1600;
    var scale=Math.min(1, (slide.clientWidth||avail)/nat);
    page.style.transformOrigin='top left';
    page.style.transform='scale('+scale+')';
    slide.style.height=Math.ceil((page.offsetHeight||1236)*scale)+'px';
  });
}
function flashPdfTargets(){
  var body=document.getElementById('vipBody');
  var out=[];
  if(!body) return out;
  Array.prototype.forEach.call(body.children, function(child){
    if(child.classList.contains('flash-slide')){
      var page=child.querySelector('.bp-page');
      if(page) out.push({kind:'deck', el:page});
    }else if(child.classList.contains('vip-print-page')){
      out.push({kind:'flow', el:child});
    }
  });
  return out;
}
function flashCaptureDeck(page){
  var stage=document.createElement('div');
  stage.style.cssText='position:fixed;left:0;top:0;width:1600px;height:1236px;overflow:hidden;background:#fff;z-index:2147483646;pointer-events:none';
  var clone=page.cloneNode(true);
  clone.style.transform='none';
  clone.style.transformOrigin='top left';
  clone.style.width='1600px';
  clone.style.height='1236px';
  clone.style.position='relative';
  clone.style.margin='0';
  /* html2canvas drops the card pages when they are shifted with a transform. */
  clone.querySelectorAll('.mr-pdf-locs').forEach(function(el){
    el.style.position='relative';
    el.style.top='auto';
    el.style.left='auto';
    el.style.right='auto';
    el.style.width='100%';
    el.style.transform='none';
  });
  var deckBody=clone.querySelector('.bp-deck-body');
  if(deckBody && clone.querySelector('.mr-pdf-locs')){
    deckBody.style.display='flex';
    deckBody.style.alignItems='center';
    deckBody.style.justifyContent='center';
    deckBody.style.overflow='hidden';
    deckBody.style.height='auto';
    deckBody.style.minHeight='860px';
  }
  stage.appendChild(clone);
  document.body.appendChild(stage);
  var fonts=document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve();
  return fonts.then(function(){
    return window.html2canvas(clone,{scale:1.35,useCORS:true,logging:false,backgroundColor:'#ffffff',windowWidth:1600});
  }).then(function(canvas){
    if(stage.parentNode) stage.parentNode.removeChild(stage);
    canvas._flashOnePage=true;
    return canvas;
  },function(err){
    if(stage.parentNode) stage.parentNode.removeChild(stage);
    throw err;
  });
}
function flashCaptureCanvases(){
  var targets=flashPdfTargets();
  var canvases=[];
  var host=document.getElementById('vipBody');
  var width=Math.max(1200, Math.ceil(host&&host.getBoundingClientRect?host.getBoundingClientRect().width:1200));
  var chain=Promise.resolve();
  targets.forEach(function(t){
    chain=chain.then(function(){
      var job=t.kind==='deck'?flashCaptureDeck(t.el):(typeof _captureDomToCanvas==='function'?_captureDomToCanvas(t.el, width, {scale:1.35}):Promise.reject(new Error('PDF capture missing')));
      return job.then(function(c){ canvases.push(c); });
    });
  });
  return chain.then(function(){ return canvases; });
}
function flashCanvasMostlyBlank(canvas){
  try{
    var w=48,h=28,c=document.createElement('canvas');
    c.width=w; c.height=h;
    var ctx=c.getContext('2d');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(canvas,0,0,w,h);
    var data=ctx.getImageData(0,0,w,h).data;
    var ink=0, n=data.length/4;
    for(var i=0;i<data.length;i+=4){
      if(data[i]<245 || data[i+1]<245 || data[i+2]<245) ink++;
    }
    return ink/n<0.012;
  }catch(e){ return false; }
}
function flashPdfFromCanvases(canvases, filename, asBlob, jpegQuality){
  var quality=jpegQuality||0.98;
  var pdf=new window.jspdf.jsPDF({unit:'in',format:'letter',orientation:'landscape',compress:true});
  var first=true;
  function place(canvas, fitOne){
    if(!canvas || flashCanvasMostlyBlank(canvas)) return;
    var pw=pdf.internal.pageSize.getWidth(), ph=pdf.internal.pageSize.getHeight(), margin=0.28;
    var usableW=pw-margin*2, usableH=ph-margin*2;
    var scaleW=usableW/canvas.width;
    var scale=fitOne?Math.min(scaleW, usableH/canvas.height):scaleW;
    if(fitOne || canvas.height*scale<=usableH+0.5){
      if(!first) pdf.addPage('letter','landscape');
      first=false;
      var w=canvas.width*scale, h=canvas.height*scale;
      pdf.addImage(canvas.toDataURL('image/jpeg',quality),'JPEG',margin+(usableW-w)/2, margin+(fitOne?(usableH-h)/2:0), w, h, undefined, 'FAST');
      return;
    }
    var y0=0, pagePxH=usableH/scale;
    while(y0<canvas.height-2){
      var sliceH=Math.min(pagePxH, canvas.height-y0);
      var slice=document.createElement('canvas');
      slice.width=canvas.width;
      slice.height=Math.max(1, Math.ceil(sliceH));
      var ctx=slice.getContext('2d');
      ctx.fillStyle='#ffffff';
      ctx.fillRect(0,0,slice.width,slice.height);
      ctx.drawImage(canvas, 0, y0, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      y0+=sliceH;
      if(flashCanvasMostlyBlank(slice)) continue;
      if(!first) pdf.addPage('letter','landscape');
      first=false;
      pdf.addImage(slice.toDataURL('image/jpeg',quality),'JPEG',margin,margin,slice.width*scale,slice.height*scale,undefined,'FAST');
    }
  }
  (canvases||[]).forEach(function(c){ place(c, !!c._flashOnePage); });
  if(asBlob){
    var bytes=new Uint8Array(pdf.output('arraybuffer'));
    return Promise.resolve(new Blob([bytes],{type:'application/pdf'}));
  }
  pdf.save(filename);
  return Promise.resolve(null);
}
function exportWeeklyFlashPdf(filename){
  filename=filename||('RDG-Weekly-Flash-'+new Date().toISOString().slice(0,10)+'.pdf');
  if(!flashPdfTargets().length) return Promise.reject(new Error('Weekly Flash pages are not ready'));
  return flashCaptureCanvases().then(function(canvases){
    return flashPdfFromCanvases(canvases, filename, false);
  });
}
if(!window._flashFitBound){
  window._flashFitBound=true;
  window.addEventListener('resize', function(){
    if(typeof curView!=='undefined' && curView==='vip') flashFitSlides();
  });
}
/* ========== Weekly Flash — 3-Location Tier Pricing Graph (4 bars: ROI Target, FV Setup, FV Sold, Toast Actual) ========== */
var _flashWeekNdCache = {};
var _flashWeekNdLoading = false;

function _flashBcFmtK(v){
  if(v==null||!isFinite(+v)||+v<=0) return '';
  var n=+v;
  if(n>=10000) return Math.round(n/1000)+'k';
  if(n>=1000) return (Math.round(n/100)/10)+'k';
  return String(Math.round(n));
}

function _flashLoadWeekNightData(venues){
  if(_flashWeekNdLoading) return;
  var missing = [];
  (venues||[]).forEach(function(v){
    (v.shows||[]).forEach(function(sh){
      if(!v.venue || !sh || !sh.date) return;
      var k = String(v.venue+'_'+sh.date).replace(/[^a-zA-Z0-9_-]/g,'_');
      if(_flashWeekNdCache[k]===undefined && missing.indexOf(k)<0) missing.push(k);
    });
  });
  if(!missing.length) return;
  _flashWeekNdLoading = true;
  var base = (typeof ND_DB_URL==='string' && ND_DB_URL) ? ND_DB_URL : 'https://rdg-dj-dashboard-default-rtdb.firebaseio.com';
  Promise.all(missing.map(function(k){
    var job = window._fbDb
      ? window._fbDb.ref('nightData/'+k).once('value').then(function(s){ return s.val(); })
      : fetch(base+'/nightData/'+k+'.json').then(function(r){ return r.ok?r.json():null; });
    return job.then(function(val){ _flashWeekNdCache[k] = val || null; }).catch(function(){ _flashWeekNdCache[k] = null; });
  })).then(function(){
    _flashWeekNdLoading = false;
    var host = document.getElementById('flashBcTierGraphHost');
    if(host && typeof curView!=='undefined' && curView==='vip'){
      var pack = _vipCollectFlashVenues(_vipWeekOffset);
      var inner = flashWeekTierGraphSlide(pack.venues, pack.range);
      if(inner){ host.innerHTML = inner; flashFitSlides(); }
    }
  });
}

function _flashVenueTierStats(venueObj){
  var vn = venueObj.venue;
  var excl = (typeof _vipExcludedTiers==='function') ? _vipExcludedTiers(vn).map(function(s){ return s.toUpperCase(); }) : ['CABANA','DECK','OTHER'];
  var acc = {};
  var order = [];
  var sumRuleP=0, sumRuleN=0, sumSetupP=0, sumSetupN=0, sumFvP=0, sumFvT=0, sumTsS=0, sumTsT=0;

  (venueObj.shows||[]).forEach(function(sh){
    if(!sh || !sh.date) return;
    var k = String(vn+'_'+sh.date).replace(/[^a-zA-Z0-9_-]/g,'_');
    var nd = _flashWeekNdCache[k] || {};
    var fvBy = (nd.fv && nd.fv.byTier) || {};
    var tsBy = (nd.toast && nd.toast.tiers) || {};
    var setup = (typeof getFvRateSetup==='function') ? getFvRateSetup(vn, sh.date) : null;
    var setupTiers = (setup && setup.tiers) || {};

    var ruleBy = {};
    if(typeof calcTierPricesForShow==='function'){
      try{
        var priced = calcTierPricesForShow(vn, sh.date, sh.fee);
        ((priced && priced.tiers) || []).forEach(function(tp){
          var nm = String(tp.name||'').trim().toUpperCase();
          var pr = tp.suggested!=null ? +tp.suggested : (tp.minimum!=null ? +tp.minimum : 0);
          if(nm && pr>0) ruleBy[nm] = pr;
        });
      }catch(e){}
    }

    var seen = {};
    function touch(raw){
      var nm = String(raw||'').trim().toUpperCase();
      if(!nm || excl.indexOf(nm)>=0) return null;
      seen[nm] = 1;
      if(!acc[nm]){ acc[nm] = {ruleSum:0, ruleN:0, setupSum:0, setupN:0, fvP:0, fvT:0, tsS:0, tsT:0}; order.push(nm); }
      return nm;
    }
    Object.keys(ruleBy).forEach(touch);
    Object.keys(setupTiers).forEach(touch);
    Object.keys(fvBy).forEach(touch);
    Object.keys(tsBy).forEach(touch);

    Object.keys(seen).forEach(function(nm){
      var a = acc[nm];
      /* 1. ROI Target */
      var rPr = ruleBy[nm] || 0;
      if(!rPr){
        Object.keys(fvBy).forEach(function(fk){ if(fk.toUpperCase()===nm && fvBy[fk].min>0) rPr=+fvBy[fk].min; });
      }
      if(rPr>0){ a.ruleSum+=rPr; a.ruleN++; sumRuleP+=rPr; sumRuleN++; }
      /* 2. FV Setup */
      var sPr = 0;
      Object.keys(setupTiers).forEach(function(sk){ if(sk.toUpperCase()===nm && setupTiers[sk].price>0) sPr=+setupTiers[sk].price; });
      if(sPr>0){ a.setupSum+=sPr; a.setupN++; sumSetupP+=sPr; sumSetupN++; }
      /* 3. FV Sold */
      Object.keys(fvBy).forEach(function(fk){
        if(fk.toUpperCase()===nm){
          var f=fvBy[fk]||{};
          var t=+f.tables||0, p=+f.price||0;
          if(t>0){ a.fvP+=p; a.fvT+=t; sumFvP+=p; sumFvT+=t; }
        }
      });
      /* 4. Toast Actual */
      Object.keys(tsBy).forEach(function(tk){
        if(tk.toUpperCase()===nm){
          var s=tsBy[tk]||{};
          var t=+s.soldTables||+s.sold||0, sales=+s.totalSales||+s.sales||0;
          if(t>0){ a.tsS+=sales; a.tsT+=t; sumTsS+=sales; sumTsT+=t; }
        }
      });
    });
  });

  var tiers = order.map(function(nm){
    var a = acc[nm];
    return {
      name: nm,
      rule: a.ruleN ? a.ruleSum/a.ruleN : 0,
      setup: a.setupN ? a.setupSum/a.setupN : 0,
      fvSold: a.fvT ? a.fvP/a.fvT : 0,
      toast: a.tsT ? a.tsS/a.tsT : 0
    };
  });
  return {
    venue: vn,
    tiers: tiers,
    overall: {
      rule: sumRuleN ? sumRuleP/sumRuleN : 0,
      setup: sumSetupN ? sumSetupP/sumSetupN : 0,
      fvSold: sumFvT ? sumFvP/sumFvT : 0,
      toast: sumTsT ? sumTsS/sumTsT : 0
    }
  };
}

function _flash4BarSvg(items, maxY){
  var W = 520, H = 195, padL = 36, padR = 8, padT = 18, padB = 26;
  var plotW = W - padL - padR, plotH = H - padT - padB;
  var svg = '<svg class="fl-bc-svg" viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg">';
  var steps = 4;
  for(var g=0; g<=steps; g++){
    var val = (maxY / steps) * g;
    var y = padT + plotH - (plotH * g / steps);
    svg += '<line x1="'+padL+'" y1="'+y.toFixed(1)+'" x2="'+(W-padR)+'" y2="'+y.toFixed(1)+'" stroke="#e2e8f0" stroke-width="1"/>';
    svg += '<text x="'+(padL-5)+'" y="'+(y+3).toFixed(1)+'" text-anchor="end" font-size="9" fill="#64748b">$'+Math.round(val/1000)+'k</text>';
  }
  var n = Math.max(1, items.length);
  var grpW = plotW / n;
  var barW = Math.min(13, Math.max(6, (grpW - 14) / 4));
  var gap = 2;
  var colors = ['#eab308','#3b82f6','#d97706','#16a34a'];
  items.forEach(function(it, idx){
    var vals = [it.rule||0, it.setup||0, it.fvSold||0, it.toast||0];
    var cx = padL + grpW * idx + grpW / 2;
    var startX = cx - (barW * 4 + gap * 3) / 2;
    vals.forEach(function(v, bi){
      var bh = maxY > 0 ? Math.max(0, Math.min(plotH, (v / maxY) * plotH)) : 0;
      var bx = startX + bi * (barW + gap);
      var by = padT + plotH - bh;
      svg += '<rect x="'+bx.toFixed(1)+'" y="'+by.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+bh.toFixed(1)+'" rx="2" fill="'+colors[bi]+'"/>';
      if(v > 0){
        svg += '<text x="'+(bx+barW/2).toFixed(1)+'" y="'+(by-3).toFixed(1)+'" text-anchor="middle" font-size="7" font-weight="700" fill="#334155">'+_flashBcFmtK(v)+'</text>';
      }
    });
    var shortLbl = it.name.length > 9 ? it.name.slice(0,8)+'.' : it.name;
    svg += '<text x="'+cx.toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" font-size="8.5" font-weight="700" fill="#0b2e40">'+_escHtml(shortLbl)+'</text>';
  });
  svg += '</svg>';
  return svg;
}

function flashWeekTierGraphSlide(venues, range){
  if(!venues || !venues.length) return '';
  _flashLoadWeekNightData(venues);
  var order = ['MILA Lounge','Casa Neos Lounge','Casa Neos Beach Club'];
  var byV = {};
  venues.forEach(function(v){ if(v && v.venue) byV[v.venue]=v; });

  var panels = order.map(function(vn){
    return _flashVenueTierStats(byV[vn] || {venue:vn, shows:[]});
  });

  var cardsHtml = '';
  panels.forEach(function(p){
    var rawMax = 0;
    p.tiers.forEach(function(t){ rawMax = Math.max(rawMax, t.rule||0, t.setup||0, t.fvSold||0, t.toast||0); });
    var maxY = Math.max(5000, Math.ceil((rawMax * 1.15) / 5000) * 5000);
    var sub = 'FV sold $'+_flashBcFmtK(p.overall.fvSold)+' \u00b7 Toast $'+_flashBcFmtK(p.overall.toast);
    cardsHtml += '<div class="fl-bc-card">'
      + '<div class="fl-bc-chd"><span class="fl-bc-ctitle">'+_escHtml(p.venue)+'</span>'
      + '<span class="fl-bc-csub">'+(p.tiers.length?sub:'No tier data')+'</span></div>'
      + (p.tiers.length ? _flash4BarSvg(p.tiers, maxY) : '<div style="padding:32px;text-align:center;color:#94a3b8;font-size:11px">No shows with tier data this week.</div>')
      + '</div>';
  });

  /* 4th panel: All 3 Locations comparison (overall avg per table) */
  var locItems = panels.map(function(p){
    var shortV = p.venue==='Casa Neos Beach Club' ? 'CN Beach' : (p.venue==='Casa Neos Lounge' ? 'CN Lounge' : 'MILA');
    return { name: shortV, rule: p.overall.rule, setup: p.overall.setup, fvSold: p.overall.fvSold, toast: p.overall.toast };
  });
  var locMax = 0;
  locItems.forEach(function(t){ locMax = Math.max(locMax, t.rule||0, t.setup||0, t.fvSold||0, t.toast||0); });
  var locMaxY = Math.max(5000, Math.ceil((locMax * 1.15) / 5000) * 5000);
  cardsHtml += '<div class="fl-bc-card avg">'
    + '<div class="fl-bc-chd"><span class="fl-bc-ctitle">All 3 Locations \u00b7 Weekly Avg / Table</span>'
    + '<span class="fl-bc-csub">4-column comparison</span></div>'
    + _flash4BarSvg(locItems, locMaxY)
    + '</div>';

  var sub = (typeof _fmtVipWeekLabel==='function')?_fmtVipWeekLabel(typeof _vipWeekOffset!=='undefined'?_vipWeekOffset:0):'';
  return '<div class="bp-page bp-deck mr-fill">'
    + '<div class="bp-deck-hd"><div>'
    + '<div class="bp-deck-kicker">All 3 Locations \u00b7 Weekly Tier Pricing Comparison</div>'
    + '<b>Avg per Tier: ROI Target vs FourVenues Setup vs FV Sold vs Toast Actual</b>'
    + '<em>'+_escHtml(sub)+'</em>'
    + '</div><img src="assets/rdg-logo.png" alt="RDG"></div>'
    + '<div class="bp-deck-body"><div class="fl-bc-wrap">'
    + '<div class="fl-bc-legend"><div class="fl-bc-keys">'
    + '<span class="fl-bc-key"><i class="fl-bc-dot" style="background:#eab308"></i>ROI Target</span>'
    + '<span class="fl-bc-key"><i class="fl-bc-dot" style="background:#3b82f6"></i>FourVenues Setup</span>'
    + '<span class="fl-bc-key"><i class="fl-bc-dot" style="background:#d97706"></i>FourVenues Sold</span>'
    + '<span class="fl-bc-key"><i class="fl-bc-dot" style="background:#16a34a"></i>Toast Actual</span>'
    + '</div><span class="fl-bc-note">Average per table by tier across the week \u00b7 Same-owner tables joined</span></div>'
    + '<div class="fl-bc-grid">'+cardsHtml+'</div>'
    + '</div></div></div>';
}

/* ========== Weekly Flash — FourVenues Setup vs ROI Target vs Sold vs Toast Recap ========== */
var _flashFvSoldCache = {};
var _flashFvSoldLoading = false;

function _flashLoadFvSoldForVenues(venues){
  if(_flashFvSoldLoading) return;
  var keys = [];
  (venues||[]).forEach(function(v){
    (v.shows||[]).forEach(function(sh){
      if(!v.venue || !sh || !sh.date) return;
      var k = String(v.venue+'_'+sh.date).replace(/[^a-zA-Z0-9_-]/g,'_');
      if(_flashFvSoldCache[k]===undefined && keys.indexOf(k)<0) keys.push(k);
    });
  });
  if(!keys.length) return;
  _flashFvSoldLoading = true;
  var base = (typeof ND_DB_URL==='string' && ND_DB_URL) ? ND_DB_URL : 'https://rdg-dj-dashboard-default-rtdb.firebaseio.com';
  Promise.all(keys.map(function(k){
    var job = window._fbDb
      ? window._fbDb.ref('nightData/'+k+'/fv/price').once('value').then(function(s){ return s.val(); })
      : fetch(base+'/nightData/'+k+'/fv/price.json').then(function(r){ return r.ok?r.json():null; });
    return job.then(function(val){ _flashFvSoldCache[k] = (val!=null && isFinite(+val)) ? +val : 0; }).catch(function(){ _flashFvSoldCache[k]=0; });
  })).then(function(){
    _flashFvSoldLoading = false;
    var host = document.getElementById('flashFvRecapHost');
    if(host && typeof curView!=='undefined' && curView==='vip'){
      var pack = _vipCollectFlashVenues(_vipWeekOffset);
      var inner = flashFvRecapSlide(pack.venues, pack.range);
      if(inner){ host.innerHTML = inner; flashFitSlides(); }
    }
  });
}

function flashFvRecapSlide(venues, range){
  if(!venues || !venues.length) return '';
  _flashLoadFvSoldForVenues(venues);
  var order = ['MILA Lounge','Casa Neos Lounge','Casa Neos Beach Club'];
  var byV = {};
  venues.forEach(function(v){ if(v && v.venue) byV[v.venue]=v; });

  function fmt$(v){ return (v==null||!isFinite(+v)||+v===0)?'\u2014':'$'+Math.round(+v).toLocaleString(); }
  function fmtGap(v){
    if(v==null||!isFinite(+v)) return '\u2014';
    var cls = v<0 ? 'fv-gap-bad' : 'fv-gap-ok';
    return '<span class="'+cls+'">'+(v>0?'+':(v<0?'\u2212':''))+'$'+Math.round(Math.abs(v)).toLocaleString()+'</span>';
  }

  var rows='', totShows=0, totSetup=0, totTarget=0, totSold=0, totToast=0, anySetup=false;
  order.forEach(function(vn){
    var v = byV[vn];
    var shows = (v && v.shows) ? v.shows : [];
    var nShow=shows.length, vSetup=0, vTarget=0, vSold=0, vToast=0;
    shows.forEach(function(sh){
      if(!sh) return;
      var setup = (typeof getFvRateSetup==='function') ? getFvRateSetup(vn, sh.date) : null;
      if(setup && setup.totalSetup>0){ vSetup += +setup.totalSetup; anySetup=true; }
      var tgt = flashShowBsMin(vn, sh);
      if(tgt>0) vTarget += +tgt;
      var k = String(vn+'_'+sh.date).replace(/[^a-zA-Z0-9_-]/g,'_');
      if(_flashFvSoldCache[k]>0) vSold += _flashFvSoldCache[k];
      if(sh.bsActual!=null && isFinite(+sh.bsActual)) vToast += +sh.bsActual;
    });
    totShows+=nShow; totSetup+=vSetup; totTarget+=vTarget; totSold+=vSold; totToast+=vToast;
    rows += '<tr>'
      +'<td><b>'+_escHtml(vn)+'</b></td>'
      +'<td>'+nShow+'</td>'
      +'<td><b>'+fmt$(vSetup)+'</b></td>'
      +'<td style="background:#fefce8">'+fmt$(vTarget)+'</td>'
      +'<td>'+(vSetup>0&&vTarget>0?fmtGap(vSetup-vTarget):'\u2014')+'</td>'
      +'<td>'+fmt$(vSold)+'</td>'
      +'<td><b>'+fmt$(vToast)+'</b></td>'
      +'<td>'+(vToast>0&&vSold>0?fmtGap(vToast-vSold):'\u2014')+'</td>'
      +'<td>'+(vToast>0&&vTarget>0?fmtGap(vToast-vTarget):'\u2014')+'</td>'
      +'</tr>';
  });
  if(!anySetup && totSold===0) return '';
  rows += '<tr class="tot">'
    +'<td>Total (All 3 Locations)</td>'
    +'<td>'+totShows+'</td>'
    +'<td>'+fmt$(totSetup)+'</td>'
    +'<td style="background:#fef9c3">'+fmt$(totTarget)+'</td>'
    +'<td>'+(totSetup>0&&totTarget>0?fmtGap(totSetup-totTarget):'\u2014')+'</td>'
    +'<td>'+fmt$(totSold)+'</td>'
    +'<td>'+fmt$(totToast)+'</td>'
    +'<td>'+(totToast>0&&totSold>0?fmtGap(totToast-totSold):'\u2014')+'</td>'
    +'<td>'+(totToast>0&&totTarget>0?fmtGap(totToast-totTarget):'\u2014')+'</td>'
    +'</tr>';

  var sub = (typeof _fmtVipWeekLabel==='function')?_fmtVipWeekLabel(typeof _vipWeekOffset!=='undefined'?_vipWeekOffset:0):'';
  return '<div class="bp-page bp-deck mr-fill">'
    +'<div class="bp-deck-hd"><div>'
    +'<div class="bp-deck-kicker">Weekly Pricing &amp; Realization Recap \u00b7 All 3 Locations</div>'
    +'<b>FourVenues Setup vs ROI Target vs FourVenues Sold vs Toast Actual</b>'
    +'<em>'+_escHtml(sub)+'</em>'
    +'</div><img src="assets/rdg-logo.png" alt="RDG"></div>'
    +'<div class="bp-deck-body" style="display:flex;flex-direction:column;justify-content:center">'
    +'<table class="fl-fv-tbl"><thead><tr>'
      +'<th>Location</th><th>Shows</th><th>FourVenues Setup</th><th style="background:#854d0e;color:#fef9c3">ROI Target (BS Min)</th><th>Setup vs Target</th><th>FourVenues Sold</th><th>Toast Actual</th><th>Toast vs FV Sold</th><th>Toast vs Target</th>'
    +'</tr></thead><tbody>'+rows+'</tbody></table>'
    +'<div style="margin-top:12px;font-size:11px;color:#64748b">FourVenues Setup = live sum of table tier prices set on FourVenues (Channel Manager API). ROI Target = Venue ROI Rules BS minimum. FourVenues Sold = actual reservations booked. Toast Actual = final Bottle Service check total.</div>'
    +'</div></div>';
}

function renderVIP(venueIdx){
  if(venueIdx!==undefined) _vipActiveVenue = venueIdx;

  var pack = _vipCollectFlashVenues(_vipWeekOffset);
  var venues = pack.venues;
  var range = pack.range;
  var rangeWkKey = pack.rangeWkKey;

  var wkLbl = document.getElementById('vipWeekLabel');
  if(wkLbl) wkLbl.textContent = _fmtVipWeekLabel(_vipWeekOffset);
  var nextBtn = document.getElementById('vipNextBtn');
  if(nextBtn){ nextBtn.disabled = _vipWeekOffset===0; nextBtn.style.opacity = _vipWeekOffset===0?'0.3':'1'; }

  var weekOf = (venues[0]&&venues[0].weekOf) || _fmtVipWeekLabel(_vipWeekOffset);
  document.getElementById('vipMeta').textContent = weekOf + ' \u2014 All locations';
  window._flashPlEmptyShown=false;

  var h = '';
  var meetingDate=(typeof _bpMeetingDateLabel==='function')?_bpMeetingDateLabel():weekOf;

  h += '<div class="flash-slide">'+_bpCoverHtml('Weekly Live Entertainment Meeting', meetingDate, '')+'</div>';
  h += '<div class="flash-slide">'+_bpCoverHtml('Last Week', weekOf+' \u00b7 All locations', '')+'</div>';
  h += '<div class="flash-slide">'+flashWeekCardPage(venues, range)+'</div>';

  venues.forEach(function(d, idx){
    h += '<div class="vip-print-page vip-print-page2 flash-break">';
    if(idx===0) h += _vipSectionTitle('PERFORMANCE SUMMARY', weekOf+' \u00b7 All locations');
    h += _vipRenderPerfSummary(d);
    h += '</div>';
  });

  var bcTierSlide = flashWeekTierGraphSlide(venues, range);
  if(bcTierSlide) h += '<div class="flash-slide" id="flashBcTierGraphHost">'+bcTierSlide+'</div>';

  var fvRecapSlide = flashFvRecapSlide(venues, range);
  if(fvRecapSlide) h += '<div class="flash-slide" id="flashFvRecapHost">'+fvRecapSlide+'</div>';

  var mtd=(typeof wmActualMonth==='function')?wmActualMonth():null;
  var mtdPack=mtd&&typeof mrPack==='function'?mrPack(mtd):null;
  if(mtdPack && typeof mrComparePage==='function'){
    var mtdSub=(mtdPack.meta&&(mtdPack.meta.label||mtdPack.meta.range))||'Month to date';
    h += '<div class="flash-slide">'+_bpCoverHtml('MTD', mtdSub, '')+'</div>';
    h += '<div class="flash-slide">'+flashMtdCardPage(mtdPack)+'</div>';
    h += '<div class="flash-slide">'+_bpCoverHtml('MTD', 'By location \u00b7 '+(mtdPack.meta&&mtdPack.meta.range?mtdPack.meta.range:mtdSub), '')+'</div>';
    (mtdPack.venues||[]).forEach(function(p){
      h += '<div class="flash-slide">'+flashDetailPage(p, mtdPack.meta||mtd)+'</div>';
    });
    var ytdSlide = flashYtdCardPage(mtdPack.meta||mtd);
    if(ytdSlide){
      var ytdYear=(mtdPack.meta&&mtdPack.meta.year)||(mtd&&mtd.year)||2026;
      h += '<div class="flash-slide">'+_bpCoverHtml('YTD '+ytdYear, 'Year to date \u00b7 All locations', '')+'</div>';
      h += '<div class="flash-slide">'+ytdSlide+'</div>';
    }
  }

  h += flashBookingSlides();

  h += '<div class="flash-slide">'+_bpCoverHtml('Appendix', 'Tier breakdown \u00b7 This week \u00b7 All locations', '')+'</div>';

  venues.forEach(function(d, idx){
    h += '<div class="vip-print-page vip-print-app flash-break">';
    if(idx===0) h += _vipSectionTitle('TIER BREAKDOWN', 'This week \u00b7 All locations');
    h += _vipRenderTierBreakdown(d, rangeWkKey);
    h += '</div>';
  });

  document.getElementById('vipBody').innerHTML = h;
  flashFitSlides();
  try{
    var stHost=document.getElementById('flashPlStatusHost');
    if(stHost && typeof _flashPlStatusChipHtml==='function') stHost.innerHTML=_flashPlStatusChipHtml();
  }catch(eSt){}
}

function _vipExcludedTiers(venue){
  /* VIP columns only: MILA = Diamond/Prestige/Gold; CN Lounge = Diamond/Platinum/Gold.
     Excel BAR (MILA Booths/Seating, CN Lounge) stays in BS total, not VIP columns.
     Cabana/Deck are beach-club ancillary. */
  return (venue==='MILA Lounge') ? ['Booths','Seating','MM Club']
       : (venue==='Casa Neos Lounge') ? ['Lounge']
       : ['Cabana','Deck','Other'];
}

function _vipSectionTitle(main, sub){
  return '<div class="vip-stack-title">'
    +'<div class="vip-stack-title-main">'+main+'</div>'
    +(sub?'<div class="vip-stack-title-sub">'+sub+'</div>':'')
    +'</div>';
}

function _vipRoiWeekStats(venues){
  var beats=0, total=0;
  (venues||[]).forEach(function(v){
    (v.shows||[]).forEach(function(sh){
      if(!sh) return;
      var fee=+sh.fee||0;
      var bsA=sh.bsActual!=null?+sh.bsActual:null;
      var bsMin=sh.bsMin!=null?+sh.bsMin:null;
      if((!(bsMin>0)) && typeof showTargets==='function'){
        var tgt=showTargets({v:v.venue, venue:v.venue, d:sh.date, fee:fee, cost:fee});
        if(tgt && tgt.bs_m!=null) bsMin=+tgt.bs_m;
      }
      if(!(bsMin>0) || bsA==null) return;
      total++;
      if(bsA>=bsMin) beats++;
    });
  });
  return {beats:beats, total:total};
}

function _vipCollectFlashVenues(weekOffset){
  var range = getVipWeekRange(weekOffset==null?_vipWeekOffset:weekOffset);
  var rangeWkKey = getISOWeek(new Date(range.mon + 'T12:00:00Z'));
  var rich = (VIP_VENUES||[]).filter(function(v){ return (v.weekKey||'')===rangeWkKey; });
  var venues;
  if (rich.length) {
    venues = rich.map(function(v){
      return {
        venue:v.venue, weekOf:v.weekOf, weekKey:v.weekKey,
        shows:(v.shows||[]).map(function(sh){
          var out={};
          for(var k in sh){ if(Object.prototype.hasOwnProperty.call(sh,k)) out[k]=sh[k]; }
          out.tiers={};
          Object.keys(sh.tiers||{}).forEach(function(t){
            out.tiers[t]={}; for(var tk in sh.tiers[t]){ if(Object.prototype.hasOwnProperty.call(sh.tiers[t],tk)) out.tiers[t][tk]=sh.tiers[t][tk]; }
          });
          var liveTbl=_vipResolveTables(v.venue, sh.date, sh.tablesActual);
          if(liveTbl!=null) out.tablesActual=liveTbl;
          out._tierDataAvailable=true;
          return out;
        })
      };
    });
  } else {
    venues = buildVipFromSched(range.mon, range.sun);
    /* An empty Toast row must not hide live FourVenues booked tables. */
    (venues||[]).forEach(function(v){
      (v.shows||[]).forEach(function(sh){
        if(sh && !(+sh.tablesActual>0)){
          var lt=_vipResolveTables(v.venue, sh.date, null);
          if(lt!=null && +lt>0) sh.tablesActual=+lt;
        }
      });
    });
  }
  /* Basel nights: tables sold = the Basel Tracker count, so Flash, tracker and details agree. */
  if(typeof _baselTrackerTables==='function'){
    (venues||[]).forEach(function(v){
      (v.shows||[]).forEach(function(sh){
        if(typeof roiFloorPlanDropFor!=='function' || !roiFloorPlanDropFor(v.venue, sh.date)) return;
        var bt=_baselTrackerTables(v.venue, sh.date);
        var sold=bt;
        /* A finished night: Toast tables with sales count as sold, even with no FourVenues booking
           (Hugel, Sun Dec 6: D1 $324 and D2 $1,394). */
        var biz=(typeof _liveBizDate==='function')?_liveBizDate():'';
        if(biz && sh.date<biz && typeof _vipToastVipRow==='function'){
          var tr=_vipToastVipRow(v.venue, sh.date);
          if(tr && +tr.bookedTables>0) sold=Math.max(+sold||0, +tr.bookedTables);
        }
        if(sold!=null && sold>0) sh.tablesActual=sold;
      });
    });
  }
  var order = ['Casa Neos Beach Club','MILA Lounge','Casa Neos Lounge'];
  var byName={};
  (venues||[]).forEach(function(v){ byName[v.venue]=v; });
  venues = order.map(function(vn){
    return byName[vn] || {venue:vn, weekOf:_fmtVipWeekLabel(weekOffset==null?_vipWeekOffset:weekOffset), weekKey:rangeWkKey, shows:[]};
  });
  /* Chronological show order (Wed→Thu→Fri→Sat→Sun), not by BS size */
  venues.forEach(function(v){
    if(v.shows&&v.shows.length>1){
      v.shows.sort(function(a,b){ return String(a.date||'').localeCompare(String(b.date||'')); });
    }
  });
  return {venues:venues, range:range, rangeWkKey:rangeWkKey};
}

function _vipAppendixMonthBlocks(venue, asOfDate){
  var info=fiscalInfoForDate(asOfDate);
  var yr=info.year;
  var period=fiscalPeriodRange(yr, info.monthIndex);
  var cutDate=(dateInFiscalPeriod(String(TODAY||''), yr, info.monthIndex)) ? String(TODAY) : (asOfDate>period.to?period.to:asOfDate);
  var byMonth={};
  (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
    if(!r||r._s==='empty') return;
    if((r.v||r.venue)!==venue) return;
    if(!r.d) return;
    var fi=fiscalInfoForDate(r.d);
    if(!fi || fi.year!==yr) return;
    if(fi.monthIndex>info.monthIndex) return;
    if(!byMonth[fi.monthIndex]) byMonth[fi.monthIndex]=[];
    byMonth[fi.monthIndex].push(r);
  });
  var months=Object.keys(byMonth).map(Number).sort(function(a,b){return a-b;});
  return months.map(function(mi){
    var rows=byMonth[mi].slice().sort(function(a,b){ return String(a.d).localeCompare(String(b.d)); });
    var monthLbl=(typeof MN_SH!=='undefined'?MN_SH[mi]:('M'+(mi+1)))+' '+yr;
    var h='<div class="vip-perf-block vip-venue-block vip-app-month">';
    h+=_vipVenueBlockHd(monthLbl, venue, rows.length+' performance'+(rows.length===1?'':'s'));
    h+='<div class="tbl-wrap vip-app-tbl" style="margin:0"><table class="vip-past-tbl"><thead><tr>'
      +'<th class="l" style="min-width:120px">Artist / Date</th>'
      +'<th>DJ Fees</th>'
      +'<th>BS Actual</th><th style="'+_TARGET_BG+'">BS Target</th><th>BS Var</th>'
      +'<th>ROI Actual</th><th style="'+_TARGET_BG+'">ROI Target</th>'
      +'</tr></thead><tbody>';
    var totFee=0, totBsA=0, totBsT=0, nBsA=0, nBsT=0;
    rows.forEach(function(r){
      var fee=+(r.fee||r.cost||0)||0;
      var tgt=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m,roi_t:r.roi_t};
      var bsT=tgt&&tgt.bs_m!=null?+tgt.bs_m:null;
      var bsA=r.bs_a!=null?+r.bs_a:null;
      var isPast=r.d<=cutDate;
      var roiT=tgt&&tgt.roi_t!=null?+tgt.roi_t:(fee&&bsT!=null?bsT/fee:null);
      var roiA=r.roi_a!=null?+r.roi_a:(fee&&bsA!=null?bsA/fee:null);
      var vbs=(bsA!=null&&bsT!=null)?(bsA-bsT):null;
      var tone=(typeof perfTone==='function')?perfTone(bsA, bsT, fee, roiA, roiT):'';
      var fill=_vipRoiToneCls(tone);
      if(!fill && vbs!=null) fill=_vipFillTone(vbs);
      totFee+=fee;
      if(bsA!=null){ totBsA+=bsA; nBsA++; }
      if(bsT!=null){ totBsT+=bsT; nBsT++; }
      var dateLbl='';
      try{
        var dObj=new Date(r.d+'T12:00:00');
        dateLbl=dObj.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
      }catch(eD){ dateLbl=r.d; }
      var dj=r.dj||r.artist||'TBD';
      var statusNote=!isPast?' <span style="font-size:8px;color:var(--ink3);font-weight:600">upcoming</span>':'';
      h+='<tr>'
        +'<td class="l"><b>'+dj+'</b><br><span style="font-size:9px;color:var(--ink3)">'+dateLbl+statusNote+'</span></td>'
        +'<td class="vip-cost">'+(fee?$kv(fee):'\u2014')+'</td>'
        +_vipTdFill(bsA!=null?$kv(bsA):'\u2014', bsA!=null?fill:'')
        +'<td style="'+_TARGET_BG+'">'+(bsT!=null?$kv(bsT):'\u2014')+'</td>'
        +_vipTdFill(vbs!=null?_vipVarPlain(vbs):'\u2014', vbs!=null?_vipFillTone(vbs):'')
        +_vipTdFill(roiA!=null?(roiA.toFixed(1)+'x'):'\u2014', roiA!=null?fill:'')
        +'<td style="'+_TARGET_BG+'">'+(roiT!=null?(Number(roiT).toFixed(1)+'x'):'\u2014')+'</td>'
        +'</tr>';
    });
    var totRoiA=(totFee&&nBsA)?(totBsA/totFee):null;
    var totRoiT=(totFee&&nBsT)?(totBsT/totFee):null;
    var totVbs=(nBsA&&nBsT)?(totBsA-totBsT):null;
    var totTone=(typeof roiTone==='function' && totRoiA!=null && totRoiT!=null)?roiTone(totRoiA, totRoiT):'';
    var totFill=_vipRoiToneCls(totTone);
    h+='<tr>'
      +'<td class="l">Month total</td>'
      +'<td class="vip-cost">'+$kv(totFee)+'</td>'
      +_vipTdFill(nBsA?$kv(totBsA):'\u2014', totFill||(totVbs!=null?_vipFillTone(totVbs):''))
      +'<td style="'+_TARGET_BG+'">'+(nBsT?$kv(totBsT):'\u2014')+'</td>'
      +_vipTdFill(totVbs!=null?_vipVarPlain(totVbs):'\u2014', totVbs!=null?_vipFillTone(totVbs):'')
      +_vipTdFill(totRoiA!=null?(totRoiA.toFixed(1)+'x'):'\u2014', totFill)
      +'<td style="'+_TARGET_BG+'">'+(totRoiT!=null?(totRoiT.toFixed(1)+'x'):'\u2014')+'</td>'
      +'</tr>';
    h+='</tbody></table></div></div>';
    return h;
  });
}
function _vipRenderAppendixVenue(venue, asOfDate){
  var blocks=_vipAppendixMonthBlocks(venue, asOfDate);
  if(!blocks.length){
    return '<div class="vip-perf-block vip-venue-block">'
      +_vipVenueBlockHd('YTD performances', venue, '')
      +'<div style="padding:14px;font-size:11px;color:var(--ink3)">No performances booked this fiscal year.</div></div>';
  }
  return blocks.join('');
}

function _vipResolveWeeklyTier(venue, weekKey){
  var key=weekKey+'|'+venue;
  return (window._vipTierActuals && window._vipTierActuals[key])
      || VIP_WEEK_TIER_ACTUALS[key]
      || null;
}

function _vipCollectTiers(d, weeklyTierActual){
  var tierSet = {};
  (d.shows||[]).forEach(function(sh){ Object.keys(sh.tiers||{}).forEach(function(t){ tierSet[t]=sh.tiers[t]; }); });
  var hasPlan=Object.keys(tierSet).some(function(t){ return (+tierSet[t].totalTables||0)>0; });
  if(weeklyTierActual && weeklyTierActual.tiers){
    Object.keys(weeklyTierActual.tiers).forEach(function(t){
      if(hasPlan && !tierSet[t]) return;
      var base=tierSet[t]||{};
      var src=weeklyTierActual.tiers[t]||{};
      tierSet[t]={
        soldTables:src.soldTables, totalSales:src.totalSales, avgPerTable:src.avgPerTable,
        totalTables:(hasPlan && base.totalTables!=null)?base.totalTables:src.totalTables,
        minPerTable:base.minPerTable!=null?base.minPerTable:src.minPerTable,
        color:base.color||src.color||TIER_COLORS[t]||'#eee',
        textColor:base.textColor||src.textColor||TIER_TEXT[t]||'#333'
      };
    });
  }
  var excl=_vipExcludedTiers(d.venue);
  return TIER_ORDER.filter(function(t){ return tierSet[t] && excl.indexOf(t)<0; });
}

function _vipAllBudgetStandingTable(venueList, asOfDate){
  var info=fiscalInfoForDate(asOfDate);
  var yr=info.year;
  var mi=info.monthIndex+1;
  var period=fiscalPeriodRange(yr, info.monthIndex);
  var cutDate=(dateInFiscalPeriod(String(TODAY||''), yr, info.monthIndex)) ? String(TODAY) : (asOfDate>period.to?period.to:asOfDate);
  var venueStats=[];
  var h='<div class="vip-perf-block vip-bgt-table-wrap">';
  h+='<div class="vip-perf-hd"><span style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3)">Budget Standing — All Locations</span>'
    +'<span style="font-size:10px;color:var(--ink3)">'+MN_SH[mi-1]+' '+yr+' + YTD · through '+cutDate+'</span></div>';
  h+='<div class="tbl-wrap" style="margin:0"><table class="vip-past-tbl"><thead><tr>'
    +'<th class="l">Location</th>'
    +'<th>Fees MTD</th><th style="'+_TARGET_BG+'">Fee Bgt</th><th>Fee Var</th>'
    +'<th>BS MTD</th><th style="'+_TARGET_BG+'">BS Tgt</th><th>BS Var</th>'
    +'<th>Fees YTD</th><th style="'+_TARGET_BG+'">Fee Bgt YTD</th><th>Fee Var YTD</th>'
    +'<th>BS YTD</th><th style="'+_TARGET_BG+'">BS Tgt YTD</th><th>BS Var YTD</th>'
    +'</tr></thead><tbody>';
  venueList.forEach(function(venue){
    var monthSt=_vipMonthStandingStats(venue, yr, info.monthIndex, cutDate);
    var yFeeDone=0,yFeeRemain=0,yFeeProj=0,yFeeBgt=0,yHasBgt=false;
    var yBsDone=0,yBsRemain=0,yBsProj=0,yBsTgt=0;
    var yRoiBeats=0,yRoiMeasured=0,yRoiPast=0;
    for(var m=0;m<=info.monthIndex;m++){
      var pEnd=fiscalPeriodRange(yr, m).to;
      var mCut=(m<info.monthIndex)?pEnd:(cutDate<pEnd?cutDate:pEnd);
      var st=_vipMonthStandingStats(venue, yr, m, mCut);
      yFeeDone+=st.feeDone; yFeeRemain+=st.feeRemain; yFeeProj+=st.feeProj;
      yBsDone+=st.bsDone; yBsRemain+=st.bsRemain; yBsProj+=st.bsProj; yBsTgt+=st.bsTargetMonth;
      if(st.monthBgt!=null){ yFeeBgt+=st.monthBgt; yHasBgt=true; }
      var roiM=_vipRoiCompletionStats(venue, yr, m, mCut);
      yRoiBeats+=roiM.beats; yRoiMeasured+=roiM.measured; yRoiPast+=roiM.pastShows;
    }
    var yFeeVar=yHasBgt?(yFeeBgt-yFeeProj):null;
    var yBsVar=yBsTgt>0?(yBsProj-yBsTgt):null;
    var monthRoi=_vipRoiCompletionStats(venue, yr, info.monthIndex, cutDate);
    venueStats.push({
      venue:venue,
      monthSt:monthSt,
      yFeeProj:yFeeProj, yFeeBgt:yHasBgt?yFeeBgt:null, yFeeVar:yFeeVar,
      yBsProj:yBsProj, yBsTgt:yBsTgt, yBsVar:yBsVar,
      monthRoi:monthRoi,
      yRoi:{beats:yRoiBeats, measured:yRoiMeasured, pastShows:yRoiPast, pct:yRoiMeasured?Math.round(yRoiBeats/yRoiMeasured*100):null}
    });
    h+='<tr>'
      +'<td class="l"><b>'+venue+'</b></td>'
      +'<td class="vip-cost">'+$k(monthSt.feeProj)+'</td>'
      +'<td style="'+_TARGET_BG+'">'+(monthSt.monthBgt!=null?$k(monthSt.monthBgt):'\u2014')+'</td>'
      +_vipTdFill(_vipVarPlain(monthSt.feeVar), _vipFillTone(monthSt.feeVar))
      +'<td>'+$k(monthSt.bsProj)+'</td>'
      +'<td style="'+_TARGET_BG+'">'+$k(monthSt.bsTargetMonth)+'</td>'
      +_vipTdFill(_vipVarPlain(monthSt.bsVar), _vipFillTone(monthSt.bsVar))
      +'<td class="vip-cost">'+$k(yFeeProj)+'</td>'
      +'<td style="'+_TARGET_BG+'">'+(yHasBgt?$k(yFeeBgt):'\u2014')+'</td>'
      +_vipTdFill(_vipVarPlain(yFeeVar), _vipFillTone(yFeeVar))
      +'<td>'+$k(yBsProj)+'</td>'
      +'<td style="'+_TARGET_BG+'">'+$k(yBsTgt)+'</td>'
      +_vipTdFill(_vipVarPlain(yBsVar), _vipFillTone(yBsVar))
      +'</tr>';
  });
  h+='</tbody></table></div></div>';
  h+=_vipStandingRecap(venueStats, MN_SH[mi-1]+' '+yr, yr);
  return h;
}

function _vipStandingRecap(venueStats, monthLbl, yr){
  function metricRow(lbl, actual, budget, varVal, isFee){
    var tone=_vipFillTone(varVal);
    var pct=(budget!=null && budget>0 && actual!=null)?Math.round(actual/budget*100):null;
    return '<div class="vip-recap-metric'+(tone?(' vip-fill-'+tone):'')+'">'
      +'<div class="vip-recap-ml">'+lbl+'</div>'
      +'<div class="vip-recap-mv">'+(actual!=null?$k(actual):'\u2014')
      +' <span class="vip-recap-vs">vs</span> '
      +(budget!=null?$k(budget):'\u2014')+'</div>'
      +'<div class="vip-recap-ms">'+(varVal!=null?_vipVarPlain(varVal):'\u2014')
      +(pct!=null?' · '+pct+'% of '+(isFee?'budget':'target'):'')
      +(isFee?(varVal!=null?(varVal>=0?' · under':' · over'):''):'')
      +'</div></div>';
  }
  function roiRow(roi){
    var tone=roi.measured?(roi.pct>=50?'beat':(roi.pct>=35?'near':'miss')):'';
    return '<div class="vip-recap-metric'+(tone?(' vip-fill-'+tone):'')+'">'
      +'<div class="vip-recap-ml">ROI completed (past)</div>'
      +'<div class="vip-recap-mv">'+(roi.measured? (roi.beats+' / '+roi.measured) : '\u2014')+'</div>'
      +'<div class="vip-recap-ms">'+(roi.pct!=null?(roi.pct+'% beat / near target'):'No past shows with BS')
      +(roi.pastShows && roi.pastShows!==roi.measured?' · '+roi.pastShows+' past booked':'')
      +'</div></div>';
  }
  var h='<div class="vip-stand-recap">';
  h+='<div class="vip-stand-recap-hd">Location Recap — MTD &amp; YTD</div>';
  h+='<div class="vip-stand-recap-grid">';
  venueStats.forEach(function(vs){
    var ms=vs.monthSt;
    h+='<div class="vip-stand-recap-card">';
    h+='<div class="vip-stand-recap-venue">'+vs.venue+'</div>';
    h+='<div class="vip-stand-recap-period">'+monthLbl+' · MTD</div>';
    h+=metricRow('DJ Fees A+F vs Budget', ms.feeProj, ms.monthBgt, ms.feeVar, true);
    h+=metricRow('BS A+F vs Target', ms.bsProj, ms.bsTargetMonth, ms.bsVar, false);
    h+=roiRow(vs.monthRoi);
    h+='<div class="vip-stand-recap-period">YTD '+yr+'</div>';
    h+=metricRow('DJ Fees A+F vs Budget', vs.yFeeProj, vs.yFeeBgt, vs.yFeeVar, true);
    h+=metricRow('BS A+F vs Target', vs.yBsProj, vs.yBsTgt, vs.yBsVar, false);
    h+=roiRow(vs.yRoi);
    h+='</div>';
  });
  h+='</div></div>';
  return h;
}

/* Grey 2025 line under each show: last year's show on the same date, same columns as the row above. */
function _vipPyPerfRow(venue, dateStr){
  var py=(typeof resolvePyFields==='function' && dateStr)?resolvePyFields(venue, dateStr):null;
  if(!py || !py.py_dj){
    return '<tr class="vip-py-row"><td class="l"><span class="vip-py-tag">2025</span> <span class="vip-py-sub">no show on this date</span></td><td colspan="9"></td></tr>';
  }
  var pyBs=py.py_bs_a!=null?+py.py_bs_a:null;
  var pyMin=py.py_bs_m!=null?+py.py_bs_m:null;
  var pyFee=py.py_fee!=null?+py.py_fee:null;
  var pyVar=(pyBs!=null && pyMin!=null)?pyBs-pyMin:null;
  var pyRoi=py.py_roi_a!=null?py.py_roi_a:((pyFee>0&&pyBs!=null)?pyBs/pyFee:null);
  return '<tr class="vip-py-row">'
    + '<td class="l"><span class="vip-py-tag">2025</span> <b>'+_escHtml(py.py_dj)+'</b></td>'
    + '<td>'+$kv(pyFee)+'</td>'
    + '<td>'+$kv(pyBs)+'</td>'
    + '<td>'+$kv(pyMin)+'</td>'
    + '<td>'+_vipVarPlain(pyVar)+'</td>'
    + '<td>'+(pyRoi!=null?rx(pyRoi):'\u2014')+'</td>'
    + '<td>'+(py.py_roi_t!=null?rx(py.py_roi_t):'\u2014')+'</td>'
    + '<td>\u2014</td><td>\u2014</td><td>\u2014</td>'
    + '</tr>';
}
function _vipRenderPerfSummary(d){
  var h='<div class="vip-perf-block vip-venue-block" data-venue="'+String(d.venue||'').replace(/"/g,'')+'">';
  h += _vipVenueBlockHd('Performance Summary', d.venue, (d.shows&&d.shows.length)?(d.shows.length+' show'+(d.shows.length===1?'':'s')):'No shows');
  if(!(d.shows&&d.shows.length)){
    h += '<div style="padding:14px;font-size:11px;color:var(--ink3)">No shows this week.</div></div>';
    return h;
  }
  h += '<div class="tbl-wrap" style="margin:0"><table class="vip-past-tbl"><thead><tr>'
     + '<th class="l" style="min-width:110px">Artist / Date</th>'
     + '<th>DJ Cost</th>'
     + '<th>BS Actual</th><th style="'+_TARGET_BG+'">BS Min</th><th>BS Var</th>'
     + '<th>ROI</th><th style="'+_TARGET_BG+'">ROI Tgt</th>'
     + '<th>Tables</th><th style="'+_TARGET_BG+'">Bgt</th>'
     + '<th>Avg/Tbl</th>'
     + '</tr></thead><tbody>';

  var totBS=0,totMin=0,totTbl=0,totBudget=0,totFee=0;
  d.shows.forEach(function(sh){
    var b=sh.bsActual>=sh.bsMin;
    var vbs=sh.bsActual-sh.bsMin;
    var avg=(sh.tablesActual||0)?Math.round(sh.bsActual/sh.tablesActual):0;
    var roiA=_fmtROI(sh.bsActual,sh.fee), roiT=_fmtROI(sh.bsMin,sh.fee);
    var roiANum=sh.fee>0?sh.bsActual/sh.fee:null;
    var roiTNum=sh.fee>0?sh.bsMin/sh.fee:null;
    var roiCls=roiTone(roiANum, roiTNum);
    var vipRoiCls=_vipRoiToneCls(roiCls);
    totBS+=sh.bsActual; totMin+=sh.bsMin; totTbl+=(sh.tablesActual||0); totBudget+=(sh.tablesBudget||0); totFee+=sh.fee;
    h += '<tr>'
       + '<td class="l"><b>'+sh.dj+'</b><br><span style="font-size:9px;color:var(--ink3)">'+sh.label.replace(/,.*$/,'')+'</span></td>'
       + '<td class="vip-cost">'+$kv(sh.fee)+'</td>'
       + _vipTdFill($kv(sh.bsActual), b?'beat':'miss')
       + '<td style="'+_TARGET_BG+'">'+$kv(sh.bsMin)+'</td>'
       + _vipTdFill(_vipVarPlain(vbs), _vipFillTone(vbs))
       + _vipTdFill(roiA, vipRoiCls)
       + '<td style="'+_TARGET_BG+'">'+roiT+'</td>'
       + '<td>'+(sh.tablesActual!=null?sh.tablesActual:'\u2014')+'</td>'
       + '<td style="'+_TARGET_BG+'">'+(sh.tablesBudget!=null?sh.tablesBudget:'\u2014')+'</td>'
       + '<td>'+(avg?$kv(avg):'\u2014')+'</td>'
       + '</tr>'
       + _vipPyPerfRow(d.venue, sh.date);
  });
  var totAvg=totTbl?Math.round(totBS/totTbl):0;
  var totVbs=totBS-totMin;
  var totROIA=_fmtROI(totBS,totFee), totROIT=_fmtROI(totMin,totFee);
  var totRoiCls=roiTone(totFee>0?totBS/totFee:null, totFee>0?totMin/totFee:null);
  var totVipRoi=_vipRoiToneCls(totRoiCls);
  h += '<tr>'
     + '<td class="l">Total</td>'
     + '<td class="vip-cost">'+$kv(totFee)+'</td>'
     + _vipTdFill($kv(totBS), totVbs>=0?'beat':'miss')
     + '<td style="'+_TARGET_BG+'">'+$kv(totMin)+'</td>'
     + _vipTdFill(_vipVarPlain(totVbs), _vipFillTone(totVbs))
     + _vipTdFill(totROIA, totVipRoi)
     + '<td style="'+_TARGET_BG+'">'+totROIT+'</td>'
     + '<td>'+(totTbl||'\u2014')+'</td>'
     + '<td style="'+_TARGET_BG+'">'+(totBudget||'\u2014')+'</td>'
     + '<td>'+$kv(totAvg)+'</td>'
     + '</tr>';
  /* Total 2025: last year's shows on the same dates, summed the same way as the 2026 total. */
  var pyT={n:0, fee:0, bs:0, min:0};
  d.shows.forEach(function(sh){
    var py=(typeof resolvePyFields==='function' && sh.date)?resolvePyFields(d.venue, sh.date):null;
    if(!py || !py.py_dj) return;
    pyT.n++;
    if(py.py_fee!=null && isFinite(+py.py_fee)) pyT.fee+=+py.py_fee;
    if(py.py_bs_a!=null && isFinite(+py.py_bs_a)) pyT.bs+=+py.py_bs_a;
    if(py.py_bs_m!=null && isFinite(+py.py_bs_m)) pyT.min+=+py.py_bs_m;
  });
  if(pyT.n){
    h += '<tr class="vip-py-row vip-py-total">'
       + '<td class="l"><span class="vip-py-tag">2025</span> <b>Total</b></td>'
       + '<td class="vip-cost">'+$kv(pyT.fee)+'</td>'
       + '<td>'+$kv(pyT.bs)+'</td>'
       + '<td>'+$kv(pyT.min)+'</td>'
       + '<td>'+_vipVarPlain(pyT.bs-pyT.min)+'</td>'
       + '<td>'+_fmtROI(pyT.bs, pyT.fee)+'</td>'
       + '<td>'+_fmtROI(pyT.min, pyT.fee)+'</td>'
       + '<td>\u2014</td><td>\u2014</td><td>\u2014</td>'
       + '</tr>';
  }
  h += '</tbody></table></div></div>';
  return h;
}

function _vipTierCellHasActual(t, sh){
  if(!t) return false;
  if((+t.soldTables||0)>0 || (+t.totalSales||0)>0) return true;
  if(sh && (sh._tierAllocated || sh._tierDataAvailable===true || sh._tierEstimated)) return true;
  /* Completed show with floor-plan inventory but no Toast tier split — still render 0s + miss fills */
  if(sh && t.totalTables!=null && (sh.bsActual!=null || sh.tablesActual!=null)) return true;
  return false;
}

/* When Toast week totals are missing, roll up per-show tiers or estimate from BS/tables. */
function _vipEnsureShowTierForFill(d){
  var excl=_vipExcludedTiers(d.venue);
  (d.shows||[]).forEach(function(sh){
    if(!sh || !sh.tiers) return;
    var names=Object.keys(sh.tiers).filter(function(t){ return excl.indexOf(t)<0; });
    if(!names.length) return;
    var hasSplit=names.some(function(t){
      var x=sh.tiers[t]; return x && ((+x.soldTables||0)>0 || (+x.totalSales||0)>0);
    });
    /* Real Toast/FV splits: keep them, but never leave dollars on a 0-sold tier.
       Prior estimated splits are rebuilt below so sold/sales stay aligned. */
    if(hasSplit && !sh._tierEstimated){
      var orphan=0;
      names.forEach(function(t){
        var x=sh.tiers[t];
        if(!x) return;
        if((+x.totalSales||0)>0 && !(+x.soldTables||0)){
          orphan+=(+x.totalSales||0);
          x.totalSales=0;
          x.avgPerTable=0;
        }
      });
      if(orphan){
        for(var oi=names.length-1;oi>=0;oi--){
          var ox=sh.tiers[names[oi]];
          if(ox && (+ox.soldTables||0)>0){
            ox.totalSales=(+ox.totalSales||0)+orphan;
            ox.avgPerTable=Math.round(ox.totalSales/ox.soldTables);
            break;
          }
        }
      }
      names.forEach(function(t){
        var x=sh.tiers[t];
        if(x && (+x.soldTables||0)>0){
          x.avgPerTable=Math.round((+x.totalSales||0)/(+x.soldTables));
        }
      });
      sh._tierDataAvailable=true;
      return;
    }
    if(sh.bsActual==null && sh.tablesActual==null) return;
    var tblN=+sh.tablesActual||0;
    var bs=+sh.bsActual||0;
    if(!tblN){
      names.forEach(function(t){
        sh.tiers[t].soldTables=0;
        sh.tiers[t].totalSales=0;
        sh.tiers[t].avgPerTable=0;
      });
      sh._tierDataAvailable=true;
      sh._tierEstimated=true;
      return;
    }
    var invTot=names.reduce(function(s,t){ return s+(+sh.tiers[t].totalTables||0); },0) || names.length;
    /* 1) Place sold tables by inventory weight. 2) Place BS only onto tiers that got sold. */
    var soldLeft=tblN;
    names.forEach(function(t,i){
      var inv=+sh.tiers[t].totalTables||0;
      var sold=i===names.length-1 ? soldLeft : Math.min(inv, Math.round(tblN*(inv/invTot)));
      if(sold<0) sold=0;
      soldLeft-=sold;
      sh.tiers[t].soldTables=sold;
    });
    var soldTot=names.reduce(function(s,t){ return s+(+sh.tiers[t].soldTables||0); },0) || 1;
    var salesLeft=Math.round(bs);
    names.forEach(function(t,i){
      var sold=+sh.tiers[t].soldTables||0;
      var sales=0;
      if(sold>0){
        sales=i===names.length-1 ? salesLeft : Math.round(bs*(sold/soldTot));
        if(sales<0) sales=0;
        salesLeft-=sales;
      }
      sh.tiers[t].totalSales=sales;
      sh.tiers[t].avgPerTable=sold?Math.round(sales/sold):0;
    });
    /* Any leftover dollars (rounding) go to the last tier that has sold tables. */
    if(salesLeft!==0){
      for(var j=names.length-1;j>=0;j--){
        if((+sh.tiers[names[j]].soldTables||0)>0){
          sh.tiers[names[j]].totalSales=(+sh.tiers[names[j]].totalSales||0)+salesLeft;
          sh.tiers[names[j]].avgPerTable=Math.round(sh.tiers[names[j]].totalSales/sh.tiers[names[j]].soldTables);
          break;
        }
      }
    }
    sh._tierDataAvailable=true;
    sh._tierEstimated=true;
  });
}

function _vipAggregateWeekTierFromShows(d){
  var excl=_vipExcludedTiers(d.venue);
  var agg={}, any=false;
  (d.shows||[]).forEach(function(sh){
    Object.keys(sh.tiers||{}).forEach(function(t){
      if(excl.indexOf(t)>=0) return;
      var src=sh.tiers[t]||{};
      if(!agg[t]){
        agg[t]={
          soldTables:0, totalTables:+src.totalTables||0, totalSales:0,
          minPerTable:+src.minPerTable||0,
          color:src.color||TIER_COLORS[t]||'#eee',
          textColor:src.textColor||TIER_TEXT[t]||'#333'
        };
      }
      agg[t].soldTables+=(+src.soldTables||0);
      agg[t].totalSales+=(+src.totalSales||0);
      if((+src.totalTables||0)>agg[t].totalTables) agg[t].totalTables=+src.totalTables;
      if(src.minPerTable!=null) agg[t].minPerTable=+src.minPerTable;
      if((+src.soldTables||0)>0 || (+src.totalSales||0)>0) any=true;
    });
  });
  if(!any) return null;
  Object.keys(agg).forEach(function(t){
    var x=agg[t];
    x.avgPerTable=x.soldTables?Math.round(x.totalSales/x.soldTables):0;
  });
  return {source:'Show tier roll-up', tiers:agg};
}

function _vipRenderTierBreakdown(d, rangeWkKey){
  _vipEnsureShowTierForFill(d);
  var weeklyTierActual=_vipResolveWeeklyTier(d.venue, rangeWkKey);
  if(!weeklyTierActual) weeklyTierActual=_vipAggregateWeekTierFromShows(d);
  var tiers=_vipCollectTiers(d, weeklyTierActual);
  var h='<div class="vip-perf-block vip-venue-block">';
  var tierNote=weeklyTierActual
    ? (weeklyTierActual.source||'Toast week totals')
    : ((d.shows||[]).some(function(sh){return sh._tierEstimated;}) ? 'Estimated from BS / tables' : '');
  h += _vipVenueBlockHd('Tier Breakdown', d.venue, tierNote);
  if(!(d.shows&&d.shows.length)){
    h += '<div style="padding:14px;font-size:11px;color:var(--ink3)">No shows this week.</div></div>';
    return h;
  }
  if(!tiers.length){
    h += '<div style="padding:14px;font-size:11px;color:var(--ink3)">No tier floor plan on file for this venue.</div></div>';
    return h;
  }

  var tierSet={};
  (d.shows||[]).forEach(function(sh){ Object.keys(sh.tiers||{}).forEach(function(t){ tierSet[t]=sh.tiers[t]; }); });
    if(weeklyTierActual&&weeklyTierActual.tiers){
      Object.keys(weeklyTierActual.tiers).forEach(function(t){
        var src=weeklyTierActual.tiers[t]||{};
        var cur=tierSet[t]||{};
        tierSet[t]={
          soldTables:src.soldTables!=null?src.soldTables:cur.soldTables,
          totalTables:src.totalTables!=null?src.totalTables:cur.totalTables,
          totalSales:src.totalSales!=null?src.totalSales:cur.totalSales,
          avgPerTable:src.avgPerTable!=null?src.avgPerTable:cur.avgPerTable,
          minPerTable:src.minPerTable!=null?src.minPerTable:cur.minPerTable,
          color:src.color||cur.color||TIER_COLORS[t]||'#eee',
          textColor:src.textColor||cur.textColor||TIER_TEXT[t]||'#333'
        };
      });
    }

  h += '<div class="tbl-wrap" style="margin:0"><table class="vip-past-tbl"><thead>';
  h += '<tr><th class="l" rowspan="2" style="min-width:100px;vertical-align:bottom">Artist</th>'
     + '<th rowspan="2" style="vertical-align:bottom">Cost</th>'
     + '<th rowspan="2" style="vertical-align:bottom">Tbl</th>'
     + '<th rowspan="2" style="vertical-align:bottom">Avg</th>';
  tiers.forEach(function(tname){
    var t=tierSet[tname]||{};
    h += '<th colspan="4" class="th-tier" style="background:'+(t.color||TIER_COLORS[tname]||'#eee')+';color:'+(t.textColor||TIER_TEXT[tname]||'#333')+'">'+tname+'</th>';
  });
  h += '</tr><tr>';
  tiers.forEach(function(){
    h += '<th>Sold</th><th>Sales</th><th>Avg</th><th style="'+_TARGET_BG+'">Min</th>';
  });
  h += '</tr></thead><tbody>';

  var totTiers={};
  tiers.forEach(function(t){ totTiers[t]={sold:0,sales:0,inv:0,hasActual:false}; });
  var totTblSum=0, totBSSum=0, totFeeSum=0;

  /* Prefer Toast week allocation only when shows lack real per-night tier splits.
     Excel/Toast day tiers (FORECAST) stay as-is so sold/sales/avg match the night. */
  var toastWeek=_vipResolveWeeklyTier(d.venue, rangeWkKey);
  var hasExactShowTiers=(d.shows||[]).some(function(sh){
    return sh && (sh._tierExact || (sh._tierDataAvailable && !sh._tierEstimated));
  });
  var tierRows=(toastWeek && !hasExactShowTiers)?_vipAllocateWeeklyTiers(d.shows,toastWeek):d.shows;
  tierRows.forEach(function(sh){
    var tblN=(sh.tablesActual!=null)?+sh.tablesActual:0;
    var rowSales=tiers.reduce(function(s,t){return s+((sh.tiers[t]&&sh.tiers[t].totalSales)||0);},0);
    var avg=tblN?Math.round((rowSales||sh.bsActual)/tblN):0;
    var hasShowActual=sh.bsActual!=null || sh.tablesActual!=null;
    totTblSum+=tblN; totBSSum+=(rowSales||sh.bsActual||0); totFeeSum+=(+sh.fee||0);
    h += '<tr><td class="l"><b>'+sh.dj+'</b><br><span style="font-size:9px;color:var(--ink3)">'+String(sh.label||'').replace(/,.*$/,'')+'</span></td>'
       + '<td class="vip-cost">'+$kv(sh.fee)+'</td>'
       + '<td>'+(sh.tablesActual!=null?sh.tablesActual:'\u2014')+' <span style="color:var(--ink3);font-size:9px">/ '+(sh.tablesBudget!=null?sh.tablesBudget:'\u2014')+'</span></td>'
       + '<td>'+(avg?$kv(avg):'\u2014')+'</td>';
    tiers.forEach(function(tname){
      var t=sh.tiers&&sh.tiers[tname];
      if(!t){ h+='<td>\u2014</td><td>\u2014</td><td>\u2014</td><td>\u2014</td>'; return; }
      var inv=+t.totalTables||0;
      if(inv>totTiers[tname].inv) totTiers[tname].inv=inv;
      var has=_vipTierCellHasActual(t, sh);
      if(!has){
        h+='<td>\u2014<span style="color:var(--ink3);font-size:9px"> / '+inv+'</span></td>'
          +'<td>\u2014</td><td>\u2014</td>'
          +'<td style="'+_TARGET_BG+'">'+$kv(t.minPerTable)+'</td>';
        return;
      }
      var sold=+t.soldTables||0;
      var sales=+t.totalSales||0;
      var avgT=+t.avgPerTable||(sold?Math.round(sales/sold):0);
      var bT=sold>0&&avgT>=(+t.minPerTable||0);
      var toneT=sold>0?(bT?'beat':'miss'):(hasShowActual?'miss':'');
      totTiers[tname].sold+=sold;
      totTiers[tname].sales+=sales;
      totTiers[tname].hasActual=true;
      h += '<td>'+sold+'/'+inv+'</td>'
         + _vipTdFill($kv(sales), toneT)
         + _vipTdFill(sold||hasShowActual?$kv(avgT):'\u2014', sold>0?(bT?'beat':'miss'):(hasShowActual?'miss':''))
         + '<td style="'+_TARGET_BG+'">'+$kv(t.minPerTable)+'</td>';
    });
    h += '</tr>';
  });

  h += '<tr><td class="l">Total</td><td class="vip-cost">'+$kv(totFeeSum)+'</td>'
     + '<td>'+totTblSum+'</td>'
     + '<td>'+$kv(totTblSum?Math.round(totBSSum/totTblSum):0)+'</td>';
  tiers.forEach(function(tname){
    var t=totTiers[tname];
    if(!t.hasActual){
      h += '<td>\u2014<span style="color:var(--ink3);font-size:9px"> / '+t.inv+'</span></td><td>\u2014</td><td>\u2014</td><td></td>';
    } else {
      var avgT=t.sold?Math.round(t.sales/t.sold):0;
      var minT=(tierSet[tname]&&tierSet[tname].minPerTable)||0;
      var bTot=t.sold>0&&avgT>=(+minT||0);
      var toneTot=t.sold>0?(bTot?'beat':'miss'):'miss';
      h += '<td>'+t.sold+'/'+t.inv+'</td>'
         + _vipTdFill($kv(t.sales), toneTot)
         + _vipTdFill($kv(avgT), t.sold>0?(bTot?'beat':'miss'):'miss')
         + '<td></td>';
    }
  });
  h += '</tr></tbody></table></div>';
  if(!toastWeek && (d.shows||[]).every(function(sh){ return sh._tierDataAvailable===false && !sh._tierEstimated; })){
    h += '<div style="padding:8px 14px 12px;font-size:10px;color:var(--ink3)">Sold / Sales update when Toast tier actuals are available for this week (Beach Club auto-loads; other venues when synced).</div>';
  } else if((d.shows||[]).some(function(sh){ return sh._tierEstimated; }) && !toastWeek){
    h += '<div style="padding:8px 14px 12px;font-size:10px;color:var(--ink3)">Tier Sold / Sales estimated from show bottle service + tables until Toast week totals sync.</div>';
  }
  h += '</div>';
  return h;
}

/* ---------------------------------------------------------------
   NEW-WEEK POPUP ? fires once per week on first visit
   --------------------------------------------------------------- */
function getISOWeek(d){
  var dt=new Date(d); dt.setHours(0,0,0,0);
  dt.setDate(dt.getDate()+4-(dt.getDay()||7));
  var y=dt.getFullYear();
  var s=new Date(y,0,1);
  return y+'-W'+Math.ceil(((dt-s)/86400000+1)/7);
}

function checkNewWeekPopup(){ /* removed: weekly VIP recap popup */ }
function showVIPPopup(){ /* removed */ }
function launchFireworks(){ /* removed */ }

/* ========== Weekly Flash — Sales & Live Entertainment MTD (Flash-only) ========== */
window.FLASH_PL_OVERLAY = window.FLASH_PL_OVERLAY || { sales:null, live:null };
var _FLASH_PL_VENUE_MAP = {
  salesSheets: {
    'CASA NEOS Sales': 'Casa Neos Beach Club',
    'CN Lounge Sales': 'Casa Neos Lounge',
    'MILA Sales - 2F': 'MILA Lounge'
  },
  /* Weekly Actual / Budget sheet column matchers (header rows 2–4). */
  actualVenueMatchers: [
    { venue:'Casa Neos Lounge', re:/CASA\s*NEOS\s*LOUNGE/i },
    { venue:'Casa Neos Beach Club', re:/CASA\s*NEOS(?!\s*LOUNGE)/i },
    { venue:'MILA Lounge', re:/MILA\s*2F/i }
  ],
  liveSheets: {
    '4 - Casa Neos': 'Casa Neos Beach Club',
    '11 - CN Lounge Rooftop': 'Casa Neos Lounge',
    '10 - Mila II MM Club': 'MILA Lounge'
  }
};
var _FLASH_PL_ORDER = ['Casa Neos Beach Club','Casa Neos Lounge','MILA Lounge'];
/* P&L from ebidta calculation*.xlsx (EBIDTA 2 / OPEX DATA 2).
   Hybrid: Occupancy + Service Charge + CC Fees = % of day sales;
   Payroll, Direct OpEx, G&A (ex CC), Utilities, Corporate = fixed daily $; Live Ent = DJ fee. */
var _FLASH_EBITDA_OPEX_BY_VENUE = {
  'Casa Neos Beach Club': {
    model: 'hybrid',
    occupancy: 0.06,
    other: -0.033,
    ccPct: 0.03,
    fixedDaily: {
      payroll: 32944.60301282052,
      directExLive: 9482.604395604401,
      gaExCc: 5536.9810989011,
      utilities: 1284.1948901098901,
      corporate: 7495.630384615384
    },
    cogs: { lbwShare: 0.62, foodShare: 0.34, bevShare: 0.04, lbwPct: 0.15, foodPct: 0.265, bevPct: 0.28 },
    opexLabels: {
      payroll: 'Payroll',
      directExLive: 'Direct OpEx (excl. Live Ent)',
      ccFees: '7010 — Credit Card Fees (3%)',
      gaExCc: 'G&A (excl. CC Fees)',
      utilities: 'Utilities',
      occupancy: 'Occupancy (6%)',
      other: '8090 — Service Charge Retained (3.3%)',
      corporate: 'Corporate Overhead'
    }
  },
  'MILA Lounge': {
    model: 'hybrid',
    occupancy: 0.06,
    other: -0.033,
    ccPct: 0.033,
    fixedDaily: {
      payroll: 19039.90057692308,
      directExLive: 3809.9299450549443,
      gaExCc: 2801.1549450549455,
      utilities: 361.11994505494505,
      corporate: 3940.2224175824176
    },
    cogs: { lbwShare: 0.62, foodShare: 0.34, bevShare: 0.04, lbwPct: 0.15, foodPct: 0.265, bevPct: 0.28 },
    opexLabels: {
      payroll: 'Payroll',
      directExLive: 'Direct OpEx (excl. Live Ent)',
      ccFees: '7010 — Credit Card Fees (3.3%)',
      gaExCc: 'G&A (excl. CC Fees)',
      utilities: 'Utilities',
      occupancy: 'Occupancy (6%)',
      other: '8090 — Service Charge Retained (3.3%)',
      corporate: 'Corporate Overhead'
    }
  },
  'Casa Neos Lounge': {
    model: 'hybrid',
    occupancy: 0.06,
    other: -0.033,
    ccPct: 0.03,
    fixedDaily: {
      payroll: 9503.836923076924,
      directExLive: 2928.297912087917,
      gaExCc: 2571.3260439560436,
      utilities: 361.3115384615385,
      corporate: 2302.3803296703295
    },
    cogs: { lbwShare: 0.62, foodShare: 0.34, bevShare: 0.04, lbwPct: 0.15, foodPct: 0.265, bevPct: 0.28 },
    opexLabels: {
      payroll: 'Payroll',
      directExLive: 'Direct OpEx (excl. Live Ent)',
      ccFees: '7010 — Credit Card Fees (3%)',
      gaExCc: 'G&A (excl. CC Fees)',
      utilities: 'Utilities',
      occupancy: 'Occupancy (6%)',
      other: '8090 — Service Charge Retained (3.3%)',
      corporate: 'Corporate Overhead'
    }
  }
};
var _FLASH_DAILY_SALES_SOURCES = {
  'Casa Neos Beach Club': { sheet: 'CASA NEOS', blocks: [{ off: 0, key: 'dinner' }, { off: 8, key: 'lunch' }] },
  'Casa Neos Lounge': { sheet: 'CN LOUNGE', blocks: [{ off: 0, key: 'dinner' }, { off: 8, key: 'lunch' }] },
  'MILA Lounge': { sheet: 'MILA II', blocks: [{ off: 0, key: 'part1' }, { off: 8, key: 'part2' }, { off: 16, key: 'part3' }] }
};
function _flashEbitdaOpex(venue){
  return _FLASH_EBITDA_OPEX_BY_VENUE[venue] || _FLASH_EBITDA_OPEX_BY_VENUE['Casa Neos Beach Club'];
}

function _flashPlLoadLocal(){
  try{
    var raw=localStorage.getItem('rdg_flash_pl_overlay_v1');
    if(!raw) return;
    var parsed=JSON.parse(raw);
    if(parsed && typeof parsed==='object'){
      window.FLASH_PL_OVERLAY = {
        sales: parsed.sales||null,
        live: parsed.live||null
      };
    }
  }catch(e){}
}
function _flashPlSaveLocal(){
  try{ localStorage.setItem('rdg_flash_pl_overlay_v1', JSON.stringify(window.FLASH_PL_OVERLAY||{})); }catch(e){}
}
function _flashPlPersist(){
  _flashPlSaveLocal();
  if(typeof window._fbSave==='function'){
    try{ window._fbSave('flashPlOverlay', window.FLASH_PL_OVERLAY); }catch(eFb){}
  }
}
function _flashPlApplyRemote(val){
  if(!val || typeof val!=='object') return;
  window.FLASH_PL_OVERLAY = {
    sales: val.sales||null,
    live: val.live||null
  };
  _flashPlSaveLocal();
}
_flashPlLoadLocal();

function _flashWeekToPeriodNum(weekNum){
  var w=+weekNum;
  if(!(w>0)) return null;
  var start=1;
  var weeks=(typeof FISCAL_WEEKS_445!=='undefined')?FISCAL_WEEKS_445:[4,4,5,4,4,5,4,4,5,4,4,5];
  for(var p=0;p<12;p++){
    var end=start+weeks[p]-1;
    if(w>=start && w<=end) return p+1;
    start=end+1;
  }
  return null;
}
function _flashPeriodLabel(n){ return n?('P'+n):''; }
/** Fiscal/ISO week number (1–53) for a YYYY-MM-DD — drives Weekly Flash P/W labels. */
function _flashFiscalWeekNum(dateStr){
  if(!dateStr) return null;
  var key=(typeof getISOWeek==='function')
    ? getISOWeek(new Date(String(dateStr).slice(0,10)+'T12:00:00'))
    : '';
  var m=String(key).match(/W(\d+)/);
  return m?+m[1]:null;
}
/** Sum uploaded daily sales for a venue between inclusive dates. */
function _flashSumDailySalesInRange(venue, fromDate, toDate){
  var ov=window.FLASH_PL_OVERLAY||{};
  var map=ov.sales&&ov.sales.dailyByVenue&&ov.sales.dailyByVenue[venue];
  if(!map||!fromDate||!toDate) return null;
  var sum=0, n=0, d, tot;
  for(d in map){
    if(!Object.prototype.hasOwnProperty.call(map,d)) continue;
    if(d<fromDate||d>toDate) continue;
    tot=map[d]&&map[d].total;
    if(tot!=null&&isFinite(+tot)){ sum+=+tot; n++; }
  }
  return n?sum:null;
}
function _flashNum(v){
  if(v==null || v==='') return null;
  if(typeof v==='number' && isFinite(v)) return v;
  var s=String(v).replace(/[$,\s]/g,'').replace(/\((.*)\)/,'-$1');
  var n=parseFloat(s);
  return isFinite(n)?n:null;
}
function _flashSheetRows(wb, name){
  if(!wb || !wb.Sheets || !wb.Sheets[name]) return null;
  return XLSX.utils.sheet_to_json(wb.Sheets[name], {header:1, defval:null, raw:true});
}

function _flashFindSheetName(wb, re){
  if(!wb || !wb.SheetNames) return null;
  for(var i=0;i<wb.SheetNames.length;i++){
    if(re.test(wb.SheetNames[i])) return wb.SheetNames[i];
  }
  return null;
}
function _flashParsePeriodCell(v){
  if(v==null || v==='') return null;
  var s=String(v).trim().toUpperCase();
  var m=s.match(/^P\s*(\d+)$/);
  return m?+m[1]:null;
}
function _flashParseWeekCell(v){
  if(v==null || v==='') return null;
  if(typeof v==='number' && v>=1 && v<=53) return v;
  var m=String(v).match(/Week\s*(\d+)/i);
  return m?+m[1]:null;
}
/** Locate Total Sales columns on Actual / Budget weekly sheets. */
function _flashFindWeeklySalesCols(rows, opts){
  opts=opts||{};
  var allowSumParts=!!opts.allowSumParts;
  var year=opts.year||null;
  var yearRe=year?new RegExp(String(year)):/20\d{2}/;
  var headerRow=-1, i, c, label, hits;
  for(i=0;i<Math.min(rows.length,8);i++){
    hits=0;
    for(c=0;c<(rows[i]||[]).length;c++){
      label=rows[i][c]==null?'':String(rows[i][c]);
      if(/MILA\s*2F|CASA\s*NEOS/i.test(label)) hits++;
    }
    if(hits>=2){ headerRow=i; break; }
  }
  if(headerRow<0) return { cols:{}, headerRow:-1, dataStart:-1 };
  var r2=rows[headerRow]||[];
  var r3=rows[headerRow+1]||[];
  var r4=rows[headerRow+2]||[];
  var maxC=Math.max(r2.length, r3.length, r4.length);
  var out={};
  (_FLASH_PL_VENUE_MAP.actualVenueMatchers||[]).forEach(function(m){
    var totalCols=[], partCols=[], seg, metric;
    for(c=0;c<maxC;c++){
      label=r2[c]==null?'':String(r2[c]);
      if(!m.re.test(label)) continue;
      if(year && !yearRe.test(label)) continue;
      seg=r3[c]==null?'':String(r3[c]).trim();
      metric=r4[c]==null?'':String(r4[c]).trim();
      if(!/sales/i.test(metric)) continue;
      if(/^total$/i.test(seg) || /total\s*sales/i.test(metric)) totalCols.push(c);
      else if(allowSumParts) partCols.push(c);
    }
    if(totalCols.length) out[m.venue]=totalCols;
    else if(allowSumParts && partCols.length) out[m.venue]=partCols;
  });
  return { cols:out, headerRow:headerRow, dataStart:headerRow+3 };
}
function _flashSumColsForPeriod(rows, colIdxs, periodCol, weekCol, targetPeriod, ytdThrough, dataStart){
  var mtd=0, ytd=0, maxWeek=0, sawMtd=false, sawYtd=false;
  var i, r, pn, wk, c, v;
  var start=(dataStart!=null && dataStart>=0)?dataStart:4;
  for(i=start;i<rows.length;i++){
    r=rows[i]||[];
    pn=_flashParsePeriodCell(r[periodCol]);
    if(!pn) continue;
    wk=_flashParseWeekCell(r[weekCol]);
    var rowSum=0, has=false;
    for(c=0;c<colIdxs.length;c++){
      v=_flashNum(r[colIdxs[c]]);
      if(v!=null){ rowSum+=v; has=true; }
    }
    if(!has) continue;
    if(pn===targetPeriod){
      mtd+=rowSum; sawMtd=true;
      if(wk) maxWeek=Math.max(maxWeek, wk);
    }
    if(pn<=ytdThrough){
      ytd+=rowSum; sawYtd=true;
    }
  }
  return {
    mtd:sawMtd?mtd:null,
    ytd:sawYtd?ytd:null,
    week:maxWeek||null
  };
}
function _flashDetectCurrentPeriod(rows, periodCol, weekCol, salesColLists, dataStart){
  var maxPWithSales=0, maxWInPeriod=0, i, r, pn, wk, c, j, v, rowHasSales;
  var start=(dataStart!=null && dataStart>=0)?dataStart:4;
  var allCols=[];
  (salesColLists||[]).forEach(function(cols){
    for(j=0;j<cols.length;j++) allCols.push(cols[j]);
  });
  function hasSales(row){
    for(c=0;c<allCols.length;c++){
      v=_flashNum(row[allCols[c]]);
      if(v!=null && v!==0) return true;
    }
    return false;
  }
  for(i=start;i<rows.length;i++){
    r=rows[i]||[];
    pn=_flashParsePeriodCell(r[periodCol]);
    if(!pn) continue;
    if(hasSales(r)) maxPWithSales=Math.max(maxPWithSales, pn);
  }
  if(!maxPWithSales){
    for(i=start;i<rows.length;i++){
      r=rows[i]||[];
      pn=_flashParsePeriodCell(r[periodCol]);
      wk=_flashParseWeekCell(r[weekCol]);
      if(pn) maxPWithSales=Math.max(maxPWithSales, pn);
      if(wk) maxWInPeriod=Math.max(maxWInPeriod, wk);
    }
    return { periodNum:maxPWithSales||null, week:maxWInPeriod||null };
  }
  for(i=start;i<rows.length;i++){
    r=rows[i]||[];
    pn=_flashParsePeriodCell(r[periodCol]);
    if(pn!==maxPWithSales) continue;
    if(!hasSales(r)) continue;
    wk=_flashParseWeekCell(r[weekCol]);
    if(wk) maxWInPeriod=Math.max(maxWInPeriod, wk);
  }
  return { periodNum:maxPWithSales, week:maxWInPeriod||null };
}
function _flashParseSalesFromWeeklySheets(wb, fileName){
  var actualName=_flashFindSheetName(wb, /^Actual\s*-\s*(\d{4})$/i);
  if(!actualName) return null;
  var yearM=actualName.match(/(\d{4})/);
  var year=yearM?+yearM[1]:2026;
  var actualRows=_flashSheetRows(wb, actualName);
  if(!actualRows || actualRows.length<5) return null;
  var actualMeta=_flashFindWeeklySalesCols(actualRows, {allowSumParts:false, year:year});
  var actualCols=actualMeta.cols||{};
  if(!Object.keys(actualCols).length) return null;

  var colLists=Object.keys(actualCols).map(function(v){ return actualCols[v]; });
  var cur=_flashDetectCurrentPeriod(actualRows, 1, 0, colLists, actualMeta.dataStart);
  var periodNum=cur.periodNum;
  var week=cur.week;
  if(!periodNum) return null;

  var venues={};
  Object.keys(actualCols).forEach(function(venue){
    var s=_flashSumColsForPeriod(actualRows, actualCols[venue], 1, 0, periodNum, periodNum, actualMeta.dataStart);
    venues[venue]={
      salesMtdA:s.mtd, salesYtdA:s.ytd,
      salesMtdB:null, salesYtdB:null
    };
  });

  var budgetName=_flashFindSheetName(wb, new RegExp('^Budget\\s*-\\s*'+year+'$','i'))
    || _flashFindSheetName(wb, /^Budget\s*-\s*\d{4}$/i);
  if(budgetName){
    var budgetRows=_flashSheetRows(wb, budgetName);
    if(budgetRows && budgetRows.length>=4){
      var budgetMeta=_flashFindWeeklySalesCols(budgetRows, {allowSumParts:true, year:year});
      var budgetCols=budgetMeta.cols||{};
      /* Actual + Budget: Week in col A, period (P8) in col B. */
      Object.keys(budgetCols).forEach(function(venue){
        if(!venues[venue]) venues[venue]={ salesMtdA:null, salesYtdA:null, salesMtdB:null, salesYtdB:null };
        var b=_flashSumColsForPeriod(budgetRows, budgetCols[venue], 1, 0, periodNum, periodNum, budgetMeta.dataStart);
        venues[venue].salesMtdB=b.mtd;
        venues[venue].salesYtdB=b.ytd;
      });
    }
  }

  return {
    uploadedAt:new Date().toISOString(),
    fileName:fileName||'',
    year:year,
    period:_flashPeriodLabel(periodNum),
    periodNum:periodNum,
    week:week,
    source:'weekly',
    venues:venues
  };
}
function _flashParseSalesFromLocationSheets(wb, fileName){
  var venues={};
  var period=null, week=null, year=2026;
  Object.keys(_FLASH_PL_VENUE_MAP.salesSheets).forEach(function(sheetName){
    var venue=_FLASH_PL_VENUE_MAP.salesSheets[sheetName];
    var rows=_flashSheetRows(wb, sheetName);
    if(!rows || !rows.length) return;
    var mtdCol=-1, ytdCol=-1;
    var i, r, c;
    for(i=0;i<Math.min(rows.length,12);i++){
      r=rows[i]||[];
      for(c=0;c<r.length;c++){
        var cell=r[c]==null?'':String(r[c]);
        if(/^P\d+$/i.test(cell.trim()) && !period) period=cell.trim().toUpperCase();
        if(/^Week\s+(\d+)$/i.test(cell.trim()) && week==null){
          week=+RegExp.$1;
        }
        if(/MTD/i.test(cell) && mtdCol<0) mtdCol=c;
        if(/^YTD$/i.test(cell.trim()) && ytdCol<0) ytdCol=c;
      }
      if(week==null){
        for(c=0;c<r.length;c++){
          if(typeof r[c]==='number' && r[c]>=1 && r[c]<=53){ week=r[c]; break; }
        }
      }
    }
    if(mtdCol<0) mtdCol=9;
    if(ytdCol<0) ytdCol=13;
    var totalIdx=-1;
    for(i=0;i<rows.length;i++){
      r=rows[i]||[];
      for(c=0;c<Math.min(r.length,6);c++){
        if(r[c]!=null && String(r[c]).trim().toUpperCase()==='TOTAL'){ totalIdx=i; break; }
      }
      if(totalIdx>=0) break;
    }
    if(totalIdx<0) return;
    var budgetIdx=-1;
    for(i=totalIdx+1;i<Math.min(rows.length, totalIdx+4);i++){
      r=rows[i]||[];
      for(c=0;c<Math.min(r.length,6);c++){
        if(r[c]!=null && String(r[c]).trim().toUpperCase()==='BUDGET'){ budgetIdx=i; break; }
      }
      if(budgetIdx>=0) break;
    }
    venues[venue]={
      salesMtdA:_flashNum(rows[totalIdx][mtdCol]),
      salesMtdB:budgetIdx>=0?_flashNum(rows[budgetIdx][mtdCol]):null,
      salesYtdA:_flashNum(rows[totalIdx][ytdCol]),
      salesYtdB:budgetIdx>=0?_flashNum(rows[budgetIdx][ytdCol]):null
    };
  });
  var periodNum=period?parseInt(String(period).replace(/\D/g,''),10):null;
  if(!periodNum && week) periodNum=_flashWeekToPeriodNum(week);
  if(!Object.keys(venues).length) return null;
  return {
    uploadedAt:new Date().toISOString(),
    fileName:fileName||'',
    year:year,
    period:_flashPeriodLabel(periodNum)||period||'',
    periodNum:periodNum,
    week:week,
    source:'location',
    venues:venues
  };
}
function _flashParseSalesWorkbook(wb, fileName){
  /* Prefer weekly Actual / Budget sheets (period labels in col B). */
  var sales=_flashParseSalesFromWeeklySheets(wb, fileName)
    || _flashParseSalesFromLocationSheets(wb, fileName)
    || { uploadedAt:new Date().toISOString(), fileName:fileName||'', year:2026, period:'', periodNum:null, week:null, venues:{} };
  sales.dailyByVenue=_flashParseAllDailySales(wb, sales.dailyByVenue);
  return sales;
}
function _flashParseAllDailySales(wb, existing){
  var out=existing||{};
  Object.keys(_FLASH_DAILY_SALES_SOURCES).forEach(function(venue){
    var src=_FLASH_DAILY_SALES_SOURCES[venue];
    var daily=_flashParseDailySalesBlocks(wb, src.sheet, src.blocks);
    if(daily && Object.keys(daily).length) out[venue]=daily;
  });
  return out;
}

/** Excel serial → YYYY-MM-DD (UTC). */
function _flashExcelDateIso(serial){
  if(serial==null || typeof serial!=='number' || !isFinite(serial)) return null;
  var d=new Date(Date.UTC(1899,11,30+serial));
  return d.toISOString().slice(0,10);
}
/** Daily net sales from side-by-side source tables (CASA NEOS, CN LOUNGE, MILA II). */
function _flashParseDailySalesBlocks(wb, sheetName, blocks){
  var rows=_flashSheetRows(wb, sheetName);
  if(!rows || !rows.length || !blocks || !blocks.length) return null;
  var byDate={}, i, b, off, key, dateCol, salesCol, r, iso, sales;
  blocks.forEach(function(blk){
    off=blk.off; key=blk.key;
    dateCol=off+4; salesCol=off+1;
    for(i=1;i<rows.length;i++){
      r=rows[i]||[];
      iso=_flashExcelDateIso(r[dateCol]);
      sales=_flashNum(r[salesCol]);
      if(!iso || sales==null || sales<=0) continue;
      if(!byDate[iso]) byDate[iso]={ total:0 };
      byDate[iso][key]=sales;
    }
  });
  Object.keys(byDate).forEach(function(iso){
    var d=byDate[iso], sum=0;
    blocks.forEach(function(blk){ sum+=(+d[blk.key]||0); });
    d.total=sum;
  });
  return byDate;
}
function _flashDailySalesDay(venue, dateStr){
  var ov=window.FLASH_PL_OVERLAY||{};
  var map=ov.sales&&ov.sales.dailyByVenue&&ov.sales.dailyByVenue[venue];
  if(!map || !dateStr) return null;
  return map[dateStr]||null;
}
/** Per operating day: lunch + dinner net sales from CASA NEOS source. */
function _flashDailySalesForShow(venue, dateStr){
  var day=_flashDailySalesDay(venue, dateStr);
  if(!day || !(day.total>0)) return null;
  return day.total;
}
function _flashCalcEbitda(sales, djCost, venue){
  var wf=_flashEbitdaWaterfall(sales, djCost, venue);
  return wf?wf.ebitda:null;
}
function _flashEbitdaPct(amt, sales){
  if(!(sales>0) || amt==null) return '';
  return (100*amt/sales).toFixed(1)+'%';
}
/** Full EBIDTA 2-style waterfall for one operating day. */
function _flashEbitdaWaterfall(sales, djCost, venue){
  sales=Math.round(+(sales||0)||0);
  if(!(sales>0)) return null;
  var o=_flashEbitdaOpex(venue), c=o.cogs;
  var lbw=sales*c.lbwShare, food=sales*c.foodShare, bev=sales*c.bevShare;
  var lbwCost=lbw*c.lbwPct, foodCost=food*c.foodPct, bevCost=bev*c.bevPct;
  var cogs=lbwCost+foodCost+bevCost;
  var gp=sales-cogs;
  var payroll, directExLive, gaExCc, ccFees, ga, utilities, occupancy, other, corporate;
  if(o.model==='hybrid' && o.fixedDaily){
    var f=o.fixedDaily;
    payroll=f.payroll!=null?f.payroll:(sales*(o.payroll||0));
    directExLive=f.directExLive;
    gaExCc=f.gaExCc!=null?f.gaExCc:(f.ga||0);
    ccFees=sales*(o.ccPct||0);
    ga=gaExCc+ccFees;
    utilities=f.utilities;
    occupancy=sales*o.occupancy;
    other=sales*o.other;
    corporate=f.corporate;
  } else {
    payroll=sales*o.payroll;
    directExLive=sales*o.directExLive;
    gaExCc=sales*(o.ga||0);
    ccFees=sales*(o.ccPct||0);
    ga=gaExCc+ccFees;
    utilities=sales*o.utilities;
    occupancy=sales*o.occupancy;
    other=sales*o.other;
    corporate=sales*o.corporate;
  }
  var liveEnt=+(djCost||0)||0;
  var ebitda=gp-payroll-directExLive-liveEnt-ga-utilities-occupancy-other-corporate;
  return {
    sales:sales, lbw:lbw, food:food, bev:bev,
    lbwCost:lbwCost, foodCost:foodCost, bevCost:bevCost, cogs:cogs, gp:gp,
    payroll:payroll, directExLive:directExLive, liveEnt:liveEnt,
    ccFees:ccFees, gaExCc:gaExCc, ga:ga,
    utilities:utilities, occupancy:occupancy, other:other, corporate:corporate,
    ebitda:Math.round(ebitda)
  };
}
function _flashEbitdaWfRow(label, amt, sales, opts){
  opts=opts||{};
  var bold=opts.bold, sub=opts.sub, highlight=opts.highlight, indent=opts.indent;
  var cls='ebitda-wf-row'+(bold?' ebitda-wf-bold':'')+(sub?' ebitda-wf-sub':'')+(highlight?' ebitda-wf-hl':'');
  var pad=indent?('padding-left:'+(indent*14)+'px'):'';
  var amtTxt=(amt==null||amt==='')?'\u2014':_flashMoneyTxt(amt);
  var pct='';
  if(!opts.noPct){
    if(opts.pctLabel) pct=opts.pctLabel;
    else if(amt!=null&&sales>0) pct=_flashEbitdaPct(amt, sales);
  }
  return '<tr class="'+cls+'">'
    +'<td class="l" style="'+pad+'">'+label+'</td>'
    +'<td>'+amtTxt+'</td>'
    +'<td class="ebitda-wf-pct">'+pct+'</td>'
    +'</tr>';
}
function _flashEbitdaWaterfallTableHtml(wf, venue){
  if(!wf) return '';
  var s=wf.sales, o=_flashEbitdaOpex(venue), c=o.cogs;
  var ol=o.opexLabels||{}, fx=!!(o.model==='hybrid'), fix={pctLabel:'fixed $'};
  var h='<table class="ebitda-wf-tbl"><thead><tr><th class="l">Line</th><th>Amount</th><th>% Sales</th></tr></thead><tbody>';
  h+=_flashEbitdaWfRow('Total Sales', s, s, {bold:true, highlight:true});
  h+='<tr class="ebitda-wf-sep"><td colspan="3">COGS</td></tr>';
  h+=_flashEbitdaWfRow('LBW Sales', wf.lbw, s, {sub:true, indent:1});
  h+=_flashEbitdaWfRow('Food Sales', wf.food, s, {sub:true, indent:1});
  h+=_flashEbitdaWfRow('Beverage Sales', wf.bev, s, {sub:true, indent:1});
  h+=_flashEbitdaWfRow('LBW Cost ('+(c.lbwPct*100).toFixed(1)+'%)', wf.lbwCost, s, {sub:true, indent:2});
  h+=_flashEbitdaWfRow('Food Cost ('+(c.foodPct*100).toFixed(1)+'%)', wf.foodCost, s, {sub:true, indent:2});
  h+=_flashEbitdaWfRow('Beverage Cost ('+(c.bevPct*100).toFixed(1)+'%)', wf.bevCost, s, {sub:true, indent:2});
  h+=_flashEbitdaWfRow('Total COGS', wf.cogs, s, {bold:true});
  h+=_flashEbitdaWfRow('Gross Profit', wf.gp, s, {bold:true, highlight:true});
  h+='<tr class="ebitda-wf-sep"><td colspan="3">Operating Expenses</td></tr>';
  h+=_flashEbitdaWfRow(ol.payroll||'Payroll', wf.payroll, s, fx?Object.assign({indent:1},fix):{indent:1});
  h+=_flashEbitdaWfRow(ol.directExLive||'Direct OpEx (excl. Live Ent)', wf.directExLive, s, fx?Object.assign({indent:1},fix):{indent:1});
  h+=_flashEbitdaWfRow('6750 — Live Entertainment', wf.liveEnt, s, {indent:1, highlight:true});
  h+=_flashEbitdaWfRow(ol.ccFees||'7010 — Credit Card Fees', wf.ccFees, s, {indent:1});
  h+=_flashEbitdaWfRow(ol.gaExCc||'G&A (excl. CC Fees)', wf.gaExCc, s, fx?Object.assign({indent:1},fix):{indent:1});
  h+=_flashEbitdaWfRow(ol.utilities||'Utilities', wf.utilities, s, fx?Object.assign({indent:1},fix):{indent:1});
  h+=_flashEbitdaWfRow(ol.occupancy||'Occupancy', wf.occupancy, s, {indent:1});
  h+=_flashEbitdaWfRow(ol.other||'Other (Income) Expenses', wf.other, s, {indent:1});
  h+=_flashEbitdaWfRow(ol.corporate||'Corporate Overhead', wf.corporate, s, fx?Object.assign({indent:1},fix):{indent:1});
  h+=_flashEbitdaWfRow('EBITDA', wf.ebitda, s, {bold:true, highlight:true});
  h+='</tbody></table>';
  return h;
}
function _flashEbitdaMergeWaterfalls(list){
  if(!list||!list.length) return null;
  var sum=function(k){ return list.reduce(function(a,w){ return a+(+w[k]||0); },0); };
  var sales=sum('sales');
  if(!(sales>0)) return null;
  return {
    sales:sales, lbw:sum('lbw'), food:sum('food'), bev:sum('bev'),
    lbwCost:sum('lbwCost'), foodCost:sum('foodCost'), bevCost:sum('bevCost'),
    cogs:sum('cogs'), gp:sum('gp'), payroll:sum('payroll'),
    directExLive:sum('directExLive'), liveEnt:sum('liveEnt'),
    ccFees:sum('ccFees'), gaExCc:sum('gaExCc'), ga:sum('ga'),
    utilities:sum('utilities'), occupancy:sum('occupancy'),
    other:sum('other'), corporate:sum('corporate'), ebitda:sum('ebitda')
  };
}
function _flashEbitdaModelFile(venue){
  if(venue==='MILA Lounge') return 'ebidta calculation mila lounge.xlsx';
  if(venue==='Casa Neos Lounge') return 'ebidta calculation cn lounge.xlsx';
  return 'ebidta calculation.xlsx';
}
function _flashEbitdaSourceSheet(venue){
  var src=_FLASH_DAILY_SALES_SOURCES[venue];
  return src?src.sheet:'';
}
function _flashEbitdaSalesTip(venue, day, sales){
  var parts=[];
  if(venue==='MILA Lounge'){
    if(day.part1) parts.push('P1 '+Math.round(day.part1).toLocaleString());
    if(day.part2) parts.push('P2 '+Math.round(day.part2).toLocaleString());
    if(day.part3) parts.push('P3 '+Math.round(day.part3).toLocaleString());
  } else {
    if(day.lunch) parts.push('Lunch '+Math.round(day.lunch).toLocaleString());
    if(day.dinner) parts.push('Dinner '+Math.round(day.dinner).toLocaleString());
  }
  return 'Sales '+Math.round(sales).toLocaleString()+(parts.length?' ('+parts.join(' + ')+')':'');
}
function _flashEbitdaForShow(venue, sh){
  if(!_FLASH_EBITDA_OPEX_BY_VENUE[venue]) return null;
  var dateStr=sh&&sh.date;
  var day=_flashDailySalesDay(venue, dateStr);
  var sales=day&&day.total>0?day.total:null;
  if(sales==null) return null;
  var dj=+(sh.fee||0)||0;
  var ebitda=_flashCalcEbitda(sales, dj, venue);
  if(ebitda==null) return null;
  var tip=_flashEbitdaSalesTip(venue, day, sales)+' · Live Ent '+Math.round(dj).toLocaleString();
  return { ebitda:Math.round(ebitda), sales:sales, dj:dj, tip:tip };
}
var _EBITDA_ACCESS_SEL_KEY = 'rdg_ebitda_access_venues_v1';
function _ebitdaAccessGetSel(){
  try{
    var raw=sessionStorage.getItem(_EBITDA_ACCESS_SEL_KEY);
    if(raw){
      var parsed=JSON.parse(raw);
      if(parsed && typeof parsed==='object'){
        return _FLASH_PL_ORDER.filter(function(v){ return !!parsed[v]; });
      }
    }
  }catch(e){}
  /* Default: all flash locations so week compare is visible. */
  return _FLASH_PL_ORDER.slice();
}
function _ebitdaAccessSetSel(list){
  var map={};
  _FLASH_PL_ORDER.forEach(function(v){ map[v]=list.indexOf(v)>=0; });
  try{ sessionStorage.setItem(_EBITDA_ACCESS_SEL_KEY, JSON.stringify(map)); }catch(e){}
}
function _ebitdaAccessToggleVenue(venue){
  var sel=_ebitdaAccessGetSel().slice();
  var i=sel.indexOf(venue);
  if(i>=0){
    if(sel.length<=1) return;
    sel.splice(i,1);
  } else {
    sel.push(venue);
    sel.sort(function(a,b){ return _FLASH_PL_ORDER.indexOf(a)-_FLASH_PL_ORDER.indexOf(b); });
  }
  _ebitdaAccessSetSel(sel);
  renderEbitdaAccess();
}
function _ebitdaAccessVenuePillsHtml(active){
  var selMap={};
  (active||[]).forEach(function(v){ selMap[v]=1; });
  var h='<div class="ebitda-loc-bar"><div class="ebitda-loc-lbl">Locations</div><div class="ebitda-loc-pills">';
  _FLASH_PL_ORDER.forEach(function(vn){
    var on=!!selMap[vn];
    h+='<button type="button" class="ebitda-loc-pill'+(on?' on':'')+'" onclick="_ebitdaAccessToggleVenue(\''+vn.replace(/'/g,"\\'")+'\')">'+_escHtml(vn)+'</button>';
  });
  h+='</div><div class="ebitda-loc-hint">Pick locations · week grid aligns days across venues for easy compare</div></div>';
  return h;
}
function _ebitdaAccessVenuePack(pack, venue){
  if(!pack||!pack.venues) return null;
  for(var i=0;i<pack.venues.length;i++){
    if(pack.venues[i].venue===venue) return pack.venues[i];
  }
  return null;
}
function _ebitdaAccessBuildVenueData(d){
  var shows=d.shows||[], wfList=[], showRows=[], byDate={};
  shows.forEach(function(sh){
    var day=_flashDailySalesDay(d.venue, sh.date);
    var sales=day&&day.total>0?day.total:null;
    var fee=+(sh.fee||0)||0;
    var wf=sales!=null?_flashEbitdaWaterfall(sales, fee, d.venue):null;
    if(wf) wfList.push(wf);
    var row={ sh:sh, day:day, sales:sales, fee:fee, wf:wf };
    showRows.push(row);
    if(sh.date) byDate[sh.date]=row;
  });
  return { venue:d.venue, shows:showRows, byDate:byDate, weekWf:_flashEbitdaMergeWaterfalls(wfList), wfList:wfList };
}
function _ebitdaAccessShortVenue(vn){
  if(vn==='Casa Neos Beach Club') return 'CN Beach Club';
  if(vn==='Casa Neos Lounge') return 'CN Lounge';
  if(vn==='MILA Lounge') return 'MILA';
  return vn;
}
function _ebitdaAccessWeekGridHtml(items, weekLbl){
  if(!items||!items.length) return '';
  var dateMap={}, dateOrder=[];
  items.forEach(function(it){
    (it.shows||[]).forEach(function(row){
      var d=row.sh&&row.sh.date;
      if(!d) return;
      if(!dateMap[d]){ dateMap[d]=1; dateOrder.push(d); }
    });
  });
  dateOrder.sort();
  if(!dateOrder.length) return '';

  var h='<div class="ebitda-week-grid-wrap">';
  h+='<div class="sanity-ebitda-sec-title">Week compare · '+_escHtml(weekLbl||'Flash week')+'</div>';
  h+='<div class="tbl-wrap"><table class="ebitda-week-grid"><thead><tr>';
  h+='<th class="l sticky">Day</th>';
  items.forEach(function(it){
    h+='<th>'+_escHtml(_ebitdaAccessShortVenue(it.venue))+'</th>';
  });
  h+='</tr></thead><tbody>';

  dateOrder.forEach(function(iso){
    var label='';
    items.forEach(function(it){
      var row=it.byDate[iso];
      if(row&&row.sh&&!label) label=(row.sh.label||iso).replace(/,.*$/,'');
    });
    h+='<tr><td class="l sticky"><b>'+_escHtml(label||iso)+'</b><br><span class="ebitda-week-iso">'+_escHtml(iso)+'</span></td>';
    items.forEach(function(it){
      var row=it.byDate[iso];
      if(!row){
        h+='<td class="ebitda-week-empty">—</td>';
        return;
      }
      if(!row.wf){
        h+='<td class="ebitda-week-cell miss"><div class="ebitda-week-dj">'+_escHtml(row.sh.dj||'TBD')+'</div><div class="ebitda-week-meta">No sales</div></td>';
        return;
      }
      var cls=row.wf.ebitda>=0?'beat':'miss';
      h+='<td class="ebitda-week-cell '+cls+'">'
        +'<div class="ebitda-week-dj">'+_escHtml(row.sh.dj||'TBD')+'</div>'
        +'<div class="ebitda-week-meta">Sales '+_flashMoneyTxt(row.sales)+' · DJ '+_flashMoneyTxt(row.fee)+'</div>'
        +'<div class="ebitda-week-ebitda">'+_flashMoneyTxt(row.wf.ebitda)+' <span>'+_flashEbitdaPct(row.wf.ebitda,row.sales)+'</span></div>'
        +'</td>';
    });
    h+='</tr>';
  });

  h+='<tr class="ebitda-week-total-row"><td class="l sticky"><b>Week total</b></td>';
  items.forEach(function(it){
    var wf=it.weekWf;
    if(!wf){ h+='<td class="ebitda-week-empty">—</td>'; return; }
    var cls=wf.ebitda>=0?'beat':'miss';
    h+='<td class="ebitda-week-cell '+cls+'">'
      +'<div class="ebitda-week-meta">Sales '+_flashMoneyTxt(wf.sales)+' · DJ '+_flashMoneyTxt(wf.liveEnt)+'</div>'
      +'<div class="ebitda-week-ebitda">'+_flashMoneyTxt(wf.ebitda)+' <span>'+_flashEbitdaPct(wf.ebitda,wf.sales)+'</span></div>'
      +'</td>';
  });
  h+='</tr></tbody></table></div></div>';
  return h;
}
function _ebitdaAccessCompareSummaryHtml(items){
  if(!items||items.length<2) return '';
  var h='<div class="ebitda-compare-sec"><div class="sanity-ebitda-sec-title">Side-by-side · week waterfall</div>';
  h+='<div class="ebitda-compare-grid cols-'+Math.min(items.length,3)+'">';
  items.forEach(function(it){
    var wf=it.weekWf;
    h+='<div class="ebitda-compare-col">';
    h+='<div class="ebitda-compare-col-hd">'+_escHtml(it.venue)+'</div>';
    if(!wf){
      h+='<div class="sanity-ebitda-empty">No daily sales this week.</div>';
    } else {
      h+='<div class="ebitda-compare-kpis">'
        +'<div><span>Sales</span><b>'+_flashMoneyTxt(wf.sales)+'</b></div>'
        +'<div><span>Live Ent</span><b class="vip-cost">'+_flashMoneyTxt(wf.liveEnt)+'</b></div>'
        +'<div><span>EBITDA</span><b class="'+(wf.ebitda>=0?'beat':'miss')+'">'+_flashMoneyTxt(wf.ebitda)+'</b></div>'
        +'<div><span>EBITDA %</span><b>'+_flashEbitdaPct(wf.ebitda, wf.sales)+'</b></div>'
    +'</div>';
      h+='<div class="tbl-wrap">'+_flashEbitdaWaterfallTableHtml(wf, it.venue)+'</div>';
    }
    h+='</div>';
  });
  h+='</div></div>';
  return h;
}
function _flashSanityDayParts(venue, day){
  if(!day || !(day.total>0)) return '\u2014';
  if(venue==='MILA Lounge'){
    return 'P1 '+_flashMoneyTxt(day.part1||0)+' \u00b7 P2 '+_flashMoneyTxt(day.part2||0)+' \u00b7 P3 '+_flashMoneyTxt(day.part3||0);
  }
  return 'L '+_flashMoneyTxt(day.lunch||0)+' \u00b7 D '+_flashMoneyTxt(day.dinner||0);
}

/** EBITDA Access — dedicated page with full EBIDTA 2 waterfall per show. */
function renderEbitdaAccess(){
  var el=document.getElementById('ebitdaBody');
  if(!el) return;
  var unlocked=(typeof _sanityEbitdaUnlocked==='function')&&_sanityEbitdaUnlocked();
  var h='';

  if(!unlocked){
    h+='<div class="sanity-ebitda-block">'
      +'<div class="sanity-ebitda-hd"><div><div class="sanity-ebitda-title">EBITDA Access</div>'
      +'<div class="sanity-ebitda-sub">Password required · full Sales → EBITDA waterfall per DJ day</div></div>'
      +'<button type="button" class="sanity-ebitda-btn" onclick="openEbitdaAccess()">Unlock</button></div>'
      +'<div class="sanity-ebitda-locked">Enter the EBITDA Access password to view the complete P&amp;L build (same as Sanity).</div>'
      +'</div>';
    el.innerHTML=h;
    return;
  }

  var ov=window.FLASH_PL_OVERLAY||{};
  var salesOv=ov.sales||{};
  var pack=(typeof _vipCollectFlashVenues==='function')?_vipCollectFlashVenues(0):null;
  var weekLbl=(pack&&pack.venues&&pack.venues[0])?pack.venues[0].weekOf:'Last week';
  var sel=_ebitdaAccessGetSel();

  h+='<div class="sanity-ebitda-block">'
    +'<div class="sanity-ebitda-hd">'
    +'<div><div class="sanity-ebitda-title">How we get to EBITDA</div>'
    +'<div class="sanity-ebitda-sub">EBIDTA 2 workbook structure · '+_escHtml(weekLbl)+'</div></div>'
    +'<button type="button" class="sanity-ebitda-btn sanity-ebitda-btn-muted" onclick="lockEbitdaAccess()">Lock</button>'
    +'</div>';
  h+='<div class="sanity-ebitda-kpi-row">'
    +'<div class="sanity-ebitda-kpi"><span>RDG Sales</span><b>'+(salesOv.week?'Week '+salesOv.week+' · '+(_escHtml(salesOv.period||'')):'Upload Sales')+'</b></div>'
    +'<div class="sanity-ebitda-kpi"><span>Variables</span><b>Daily Sales + DJ Cost</b></div>'
    +'<div class="sanity-ebitda-kpi"><span>Fixed OPEX</span><b>OPEX DATA 2</b></div>'
    +'</div></div>';

  h+=_ebitdaAccessVenuePillsHtml(sel);

  if(!sel.length){
    h+='<div class="sanity-ebitda-empty">Pick at least one location above.</div>';
    el.innerHTML=h;
    return;
  }

  if(!pack||!pack.venues||!pack.venues.length){
    h+='<div class="sanity-ebitda-empty">No flash week performances to model.</div>';
    el.innerHTML=h;
    return;
  }

  var venueData=[];
  sel.forEach(function(vn){
    var d=_ebitdaAccessVenuePack(pack, vn);
    if(d && d.shows && d.shows.length) venueData.push(_ebitdaAccessBuildVenueData(d));
  });

  if(!venueData.length){
    h+='<div class="sanity-ebitda-empty">No shows for selected location(s) this week.</div>';
    el.innerHTML=h;
    return;
  }

  if(venueData.length>=1) h+=_ebitdaAccessWeekGridHtml(venueData, weekLbl);
  if(venueData.length>=2) h+=_ebitdaAccessCompareSummaryHtml(venueData);

  venueData.forEach(function(vd){
    h+='<div class="ebitda-venue-block">';
    h+='<div class="ebitda-venue-hd">'+_escHtml(vd.venue)+'</div>';
    h+='<div class="ebitda-venue-meta">Source: <b>'+_flashEbitdaSourceSheet(vd.venue)+'</b> · Model: <b>'+_flashEbitdaModelFile(vd.venue)+'</b></div>';

    vd.shows.forEach(function(row){
      h+='<div class="ebitda-show-card">';
      h+='<div class="ebitda-show-hd"><b>'+_escHtml(row.sh.dj||'TBD')+'</b> · '+_escHtml((row.sh.label||row.sh.date||'').replace(/,.*$/,''))+'</div>';
      if(!row.wf){
        h+='<div class="sanity-ebitda-empty">No daily sales for '+_escHtml(row.sh.date||'')+' — upload RDG Sales.</div>';
      } else {
        h+='<div class="ebitda-show-meta">Day sales: <b>'+_flashMoneyTxt(row.sales)+'</b> ('+_flashSanityDayParts(vd.venue, row.day)+') · DJ Cost: <b class="vip-cost">'+_flashMoneyTxt(row.fee)+'</b></div>';
        h+='<div class="tbl-wrap">'+_flashEbitdaWaterfallTableHtml(row.wf, vd.venue)+'</div>';
      }
      h+='</div>';
    });

    if(vd.weekWf){
      h+='<div class="ebitda-show-card ebitda-week-total">';
      h+='<div class="ebitda-show-hd">Week total · '+_escHtml(vd.venue)+'</div>';
      h+='<div class="tbl-wrap">'+_flashEbitdaWaterfallTableHtml(vd.weekWf, vd.venue)+'</div>';
      h+='</div>';
    }
    h+='</div>';
  });

  h+='<div class="sanity-ebitda-foot sanity-ebitda-sec">Re-upload <b>RDG Sales</b> to refresh daily sales used in the waterfalls above.</div>';
  el.innerHTML=h;
}

function _renderSanityEbitdaAccess(){ return renderEbitdaAccess(); }

function _flashParseLiveWorkbook(wb, fileName){
  var venues={};
  var weeksFound=[];
  var dateRange='';
  Object.keys(_FLASH_PL_VENUE_MAP.liveSheets).forEach(function(sheetName){
    var venue=_FLASH_PL_VENUE_MAP.liveSheets[sheetName];
    var rows=_flashSheetRows(wb, sheetName);
    if(!rows || !rows.length) return;
    if(!dateRange && rows[1] && rows[1][0] && !/6750/.test(String(rows[1][0]))) dateRange=String(rows[1][0]);
    var headerRow=-1, weekCols={};
    var i, c, r;
    for(i=0;i<Math.min(rows.length,10);i++){
      r=rows[i]||[];
      var hits=0;
      for(c=0;c<r.length;c++){
        var m=r[c]!=null && String(r[c]).match(/Week\s+(\d+)/i);
        if(m){
          weekCols[+m[1]]=c;
          hits++;
          if(weeksFound.indexOf(+m[1])<0) weeksFound.push(+m[1]);
        }
      }
      if(hits>=2){ headerRow=i; break; }
    }
    var liveRow=-1;
    for(i=0;i<rows.length;i++){
      var a=rows[i]&&rows[i][0];
      if(a!=null && /6750/.test(String(a)) && /Live\s*Entertain/i.test(String(a))){
        liveRow=i; break;
      }
    }
    if(liveRow<0) return;

    /* R365 unlabeled weekly columns: amount · share · spacer → infer weeks ending last complete week. */
    if(headerRow<0){
      var liveVals=[];
      r=rows[liveRow]||[];
      for(c=1;c<r.length;c++){
        var v=_flashNum(r[c]);
        var next=_flashNum(r[c+1]);
        if(v!=null && (next==null || Math.abs(next)<=1.5)){
          liveVals.push({col:c, val:v});
          c+=2;
        }
      }
      if(!liveVals.length) return;
      var stamp=String((rows[rows.length-1]&&rows[rows.length-1][0])||'');
      var stampM=stamp.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      var endWeek=null;
      if(stampM){
        var d=new Date(+stampM[3], +stampM[1]-1, +stampM[2], 12, 0, 0);
        var dow=d.getDay()||7;
        d.setDate(d.getDate()-(dow+6));
        var key=(typeof getISOWeek==='function')?getISOWeek(d):'';
        var wm=String(key).match(/W(\d+)/);
        endWeek=wm?+wm[1]:null;
      }
      if(!endWeek) endWeek=36;
      var startWeek=endWeek-liveVals.length+1;
      if(!dateRange) dateRange='unlabeled weeks W'+startWeek+'\u2013W'+endWeek;
      liveVals.forEach(function(item, idx){
        var wk=startWeek+idx;
        weekCols[wk]=item.col;
        if(weeksFound.indexOf(wk)<0) weeksFound.push(wk);
      });
    }

    var byWeek={};
    Object.keys(weekCols).forEach(function(wk){
      var col=weekCols[wk];
      var val=_flashNum(rows[liveRow][col]);
      if(val!=null) byWeek[String(wk)]=val;
    });
    venues[venue]={ byWeek:byWeek };
  });
  weeksFound.sort(function(a,b){ return a-b; });
  return {
    uploadedAt:new Date().toISOString(),
    fileName:fileName||'',
    dateRange:dateRange,
    weeks:weeksFound,
    venues:venues
  };
}

function _flashSumLiveForPeriods(byWeek, periodNums){
  if(!byWeek) return null;
  var set={};
  (periodNums||[]).forEach(function(p){ set[p]=1; });
  var sum=0, n=0;
  Object.keys(byWeek).forEach(function(wk){
    var p=_flashWeekToPeriodNum(+wk);
    if(p && set[p]){ sum+=(+byWeek[wk]||0); n++; }
  });
  return n?sum:null;
}
/** Calendar DJ fees in fiscal period through MTD cut, strictly before today (proxy when Live Excel is negative). */
function _flashCalendarDjFeesMtd(venue, year, monthIndex0, throughDate, beforeDate){
  var through=String(throughDate||'').slice(0,10);
  var before=String(beforeDate||(typeof TODAY!=='undefined'?TODAY:'')||'').slice(0,10);
  if(!venue||!before) return null;
  var sum=0, n=0;
  (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
    if(!r||r._s==='empty') return;
    if((r.v||r.venue)!==venue) return;
    if(!r.d) return;
    if(typeof dateInFiscalPeriod==='function' && !dateInFiscalPeriod(r.d, year, monthIndex0)) return;
    if(through && r.d>through) return;
    if(r.d>=before) return;
    var fee=+(r.fee||r.cost||0)||0;
    if(!(fee>0)) return;
    sum+=fee; n++;
  });
  return n?sum:0;
}
function _flashLiveBudgetSum(venue, year, fromMi, toMi){
  if(typeof getBgtPlan!=='function') return null;
  var sum=0, n=0;
  for(var mi=fromMi; mi<=toMi; mi++){
    var mm=(typeof fiscalMm==='function')?fiscalMm(mi):((mi+1)<10?'0'+(mi+1):String(mi+1));
    var v=getBgtPlan(venue, String(year), mm, 'live');
    if(v!=null){ sum+=+v; n++; }
  }
  return n?sum:null;
}
/** Sales / live $ budgets from the Budget page (BGT_PLAN) — not from Excel. */
function _flashSalesBudgetSum(venue, year, fromMi, toMi){
  if(typeof getBgtPlan!=='function') return null;
  var sum=0, n=0;
  for(var mi=fromMi; mi<=toMi; mi++){
    var mm=(typeof fiscalMm==='function')?fiscalMm(mi):((mi+1)<10?'0'+(mi+1):String(mi+1));
    var v=getBgtPlan(venue, String(year), mm, 'sales');
    if(v!=null){ sum+=+v; n++; }
  }
  return n?sum:null;
}

function handleFlashPlUpload(kind, inputEl){
  var file=inputEl && inputEl.files && inputEl.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){
    alert('Excel reader not loaded. Refresh and try again.');
    inputEl.value='';
    return;
  }
  var reader=new FileReader();
  reader.onload=function(ev){
    try{
      var data=new Uint8Array(ev.target.result);
      var wb=XLSX.read(data, {type:'array'});
      if(kind==='sales'){
        var sales=_flashParseSalesWorkbook(wb, file.name);
        if(!sales || !Object.keys(sales.venues||{}).length){
          alert('Could not find Sales totals for Casa Neos / Lounge / MILA 2F in that file.');
          return;
        }
        window.FLASH_PL_OVERLAY.sales=sales;
      } else {
        var live=_flashParseLiveWorkbook(wb, file.name);
        if(!live || !Object.keys(live.venues||{}).length){
          alert('Could not find Live Entertainment (GL 6750) for those venues in that file.');
          return;
        }
        window.FLASH_PL_OVERLAY.live=live;
      }
      _flashPlPersist();
      if(typeof renderVIP==='function') renderVIP();
      if(typeof renderEbitdaAccess==='function' && typeof curView!=='undefined' && curView==='ebitda') renderEbitdaAccess();
    }catch(err){
      console.error('Flash PL upload failed', err);
      alert('Could not read that Excel file.');
    } finally {
      try{ inputEl.value=''; }catch(e2){}
    }
  };
  reader.readAsArrayBuffer(file);
}

function _flashPlStatusChipHtml(){
  var ov=window.FLASH_PL_OVERLAY||{};
  var sales=ov.sales, live=ov.live;
  var parts=[];
  if(sales) parts.push('Sales · Wk '+(sales.week||'?')+' '+(sales.period||''));
  else parts.push('Sales · missing');
  if(live){
    var lastWk=(live.weeks&&live.weeks.length)?live.weeks[live.weeks.length-1]:'?';
    parts.push('Live Ent · through Wk '+lastWk);
  } else parts.push('Live Ent · missing');
  return '<span id="flashPlStatus" class="flash-pl-status" title="'+(sales&&sales.fileName?sales.fileName:'')+' / '+(live&&live.fileName?live.fileName:'')+'">'+parts.join(' · ')+'</span>';
}

function _flashMoneyTxt(v){
  if(v==null) return '\u2014';
  return (typeof $k==='function')?$k(v):String(Math.round(v));
}
function _flashPctTxt(v){
  return v!=null?(v+'%'):'\u2014';
}
function _flashWeeksElapsedInPeriod(periodNum, throughWeek){
  var weeks=(typeof FISCAL_WEEKS_445!=='undefined')?FISCAL_WEEKS_445:[4,4,5,4,4,5,4,4,5,4,4,5];
  var start=1, p;
  for(p=1;p<=12;p++){
    var end=start+weeks[p-1]-1;
    if(p===periodNum){
      if(throughWeek==null) return weeks[p-1];
      if(throughWeek<start) return 0;
      return Math.max(0, Math.min(throughWeek, end)-start+1);
    }
    start=end+1;
  }
  return 0;
}
function _flashSumByWeekMap(byWeek, periodNum, throughWeek){
  if(!byWeek) return null;
  var sum=0, n=0;
  Object.keys(byWeek).forEach(function(wk){
    var w=+wk;
    var p=_flashWeekToPeriodNum(w);
    if(p!==periodNum) return;
    if(throughWeek!=null && w>throughWeek) return;
    var v=+byWeek[wk];
    if(isFinite(v)){ sum+=v; n++; }
  });
  return n?sum:null;
}
function _flashPyMonthVals(venue, year, monthIndex0, throughWeek){
  var mm=(typeof fiscalMm==='function')?fiscalMm(monthIndex0):((monthIndex0+1)<10?'0'+(monthIndex0+1):String(monthIndex0+1));
  var pyYear=String((+year||2026)-1);
  var periodNum=monthIndex0+1;
  var sales=null, live=null, source='month';

  /* 1) Baked / uploaded weekly PY (preferred — same week numbers, 4-4-5). */
  var baked=(typeof window.FLASH_PY_2025!=='undefined' && window.FLASH_PY_2025)||null;
  var bakedV=baked&&baked.venues&&baked.venues[venue];
  /* Casa Neos Lounge was closed prior year — no PY Sales / Live. */
  if(venue==='Casa Neos Lounge' || (bakedV&&bakedV.closedPriorYear)){
    var feeClosed=null;
    if(typeof monthPerf==='function'){
      var mpC=monthPerf(venue, pyYear, mm);
      feeClosed=mpC&&mpC.tFee!=null?mpC.tFee:null;
    }
    return {
      year:pyYear, sales:null, live:null, margin:null, fee:feeClosed,
      source:'closed', bgtPeriod:null, closedPriorYear:true
    };
  }
  var ov=window.FLASH_PL_OVERLAY||{};
  var pyV=ov.py&&ov.py.venues&&ov.py.venues[venue];
  var weekMapSales=(pyV&&pyV.salesByWeek)||(bakedV&&bakedV.salesByWeek);
  var weekMapLive=(pyV&&pyV.liveByWeek)||(bakedV&&bakedV.liveByWeek);
  if(weekMapSales||weekMapLive){
    sales=_flashSumByWeekMap(weekMapSales, periodNum, throughWeek);
    live=_flashSumByWeekMap(weekMapLive, periodNum, throughWeek);
    source='weekly';
  }

  /* 2) Fall back to Budget-page full-month P&L actuals. */
  if(sales==null && typeof getBgtActual==='function') sales=getBgtActual(venue, pyYear, mm, 'sales');
  if(live==null && typeof getBgtActual==='function') live=getBgtActual(venue, pyYear, mm, 'live');

  var fee=null;
  if(typeof monthPerf==='function'){
    var mp=monthPerf(venue, pyYear, mm);
    fee=mp&&mp.tFee!=null?mp.tFee:null;
  }

  /* 2025 period budgets kept for Sanity / reference — Target uses 2026 Budget page / Sales Excel. */
  var bgtPeriod=null;
  var bgtRoot=(ov.budget2025&&ov.budget2025[venue])||(baked&&baked.budget2025&&baked.budget2025[venue]);
  if(bgtRoot&&bgtRoot.byPeriod&&bgtRoot.byPeriod[String(periodNum)]){
    bgtPeriod=bgtRoot.byPeriod[String(periodNum)];
  }

  return {
    year:pyYear,
    sales:sales,
    live:live,
    margin:(typeof pctLive==='function')?pctLive(sales, live):null,
    fee:fee,
    source:source,
    bgtPeriod:bgtPeriod
  };
}
/**
 * Actual vs Target (yellow chip) vs Prior Year (grey chip).
 * Only vs Target / vs PY variance rows get green/red fill — not the whole cell.
 * Money modes show $ and % vs base; margin shows pp.
 * mode: sales (higher good) | live|fee (under good) | margin (lower % good)
 * opts.closedPriorYear → PY row shows "closed LY" (no Sales/Live last year).
 */
function _flashPctOfBase(delta, base){
  if(delta==null || base==null || !base) return null;
  return Math.round((delta/Math.abs(base))*1000)/10;
}
function _flashPctSuffix(pct){
  if(pct==null) return '';
  return ' ('+(pct>0?'+':'')+pct+'%)';
}
function _vipFlashPlCompareCell(actual, target, py, mode, pyYear, opts){
  opts=opts||{};
  var isPct=mode==='margin';
  var underGood=(mode==='live'||mode==='fee'||mode==='margin');
  var closed=!!opts.closedPriorYear;
  var vsT=null, vsP=null;
  if(actual!=null && target!=null) vsT=actual-target;
  if(!closed && actual!=null && py!=null) vsP=actual-py;
  var favT=vsT==null?null:(underGood?vsT<=0:vsT>=0);
  var favP=vsP==null?null:(underGood?vsP<=0:vsP>=0);
  function varLine(delta, fav, label, baseForPct){
    if(delta==null) return '<div class="flash-pl-cmp-var muted">'+label+' \u2014</div>';
    var txt;
    if(isPct) txt=(delta>0?'+':'')+Math.round(delta*10)/10+' pp';
    else if(underGood){
      txt=(delta<=0?'Under ':'Over ')+_flashMoneyTxt(Math.abs(delta));
      if(baseForPct!=null) txt+=_flashPctSuffix(_flashPctOfBase(delta, baseForPct));
    } else {
      txt=(typeof $mv==='function'?$mv(delta):((delta>0?'+':'')+delta));
      if(baseForPct!=null) txt+=_flashPctSuffix(_flashPctOfBase(delta, baseForPct));
    }
    var fill=fav?' flash-pl-var-good':' flash-pl-var-bad';
    return '<div class="flash-pl-cmp-var'+fill+'">'+label+' '+txt+'</div>';
  }
  var actTxt=isPct?_flashPctTxt(actual):_flashMoneyTxt(actual);
  var tgtTxt=isPct?_flashPctTxt(target):_flashMoneyTxt(target);
  var pyTxt=closed?'closed LY':(isPct?_flashPctTxt(py):_flashMoneyTxt(py));
  var pyLbl='PY '+(pyYear||'');
  return '<div class="bgt-monthly-cell flash-pl-cell flash-pl-cmp bgt-status-neutral">'
    +'<div class="bgt-monthly-value">'+actTxt+'</div>'
    +'<div class="flash-pl-cmp-row flash-pl-cmp-target"><span>Target</span><b>'+tgtTxt+'</b></div>'
    +varLine(vsT, favT, 'vs Target', target)
    +'<div class="flash-pl-cmp-row flash-pl-cmp-py"><span>'+pyLbl+'</span><b>'+pyTxt+'</b></div>'
    +varLine(vsP, favP, 'vs PY', py)
    +'</div>';
}
function _vipFlashPlRoiCell(roi){
  var measured=roi&&roi.measured;
  var good=measured && roi.misses===0;
  var misses=measured?(roi.measured-roi.beats):0;
  if(roi && roi.misses!=null) misses=roi.misses;
  else if(measured) misses=roi.measured-roi.beats;
  return '<div class="bgt-monthly-cell flash-pl-cell bgt-status-neutral">'
    +'<div class="bgt-monthly-value">'+(measured?(roi.beats+' / '+misses):'\u2014')+'</div>'
    +'<div class="bgt-monthly-vs">beat / miss</div>'
    +'<div class="bgt-monthly-var '+(!measured?'':(good?'pos':'neg'))+'">'+(measured&&roi.pct!=null?(roi.pct+'% beat rate'):'\u2014')+'</div></div>';
}
/** EBITDA amount for Performance Summary cells. Green if >= 0, red if negative. */
function _vipEbitdaTxt(amount){
  var v=(amount==null)?0:+amount;
  return (typeof $k==='function')?$k(v):('$'+Math.round(v).toLocaleString());
}
function _flashUpcomingInPeriod(venue, year, monthIndex0, afterDate){
  var list=[];
  if(typeof SCHED==='undefined' || typeof dateInFiscalPeriod!=='function') return list;
  SCHED.forEach(function(r){
    if(!r||r._s==='empty') return;
    if((r.v||r.venue)!==venue) return;
    if(!r.d || !dateInFiscalPeriod(r.d, year, monthIndex0)) return;
    if(afterDate && r.d<=afterDate) return;
    list.push({
      date:r.d,
      dj:r.dj||r.artist||'TBD',
      fee:+(r.fee||r.cost||0)||0
    });
  });
  list.sort(function(a,b){ return a.date<b.date?-1:(a.date>b.date?1:0); });
  return list;
}
function _vipFlashPlUpcomingListHtml(upcoming){
  if(!upcoming||!upcoming.length){
    return '<div class="flash-pl-up-empty">No upcoming performances this period</div>';
  }
  var h='<div class="flash-pl-up-list"><table class="flash-pl-up-tbl"><thead><tr>'
    +'<th class="l">Date</th><th class="l">Name</th><th>DJ Fee</th>'
    +'</tr></thead><tbody>';
  upcoming.forEach(function(u){
    h+='<tr>'
      +'<td class="l">'+String(u.date||'')+'</td>'
      +'<td class="l"><b>'+(u.dj||'TBD')+'</b></td>'
      +'<td class="vip-cost">'+(u.fee?_flashMoneyTxt(u.fee):'\u2014')+'</td>'
      +'</tr>';
  });
  h+='</tbody></table></div>';
  return h;
}

function _vipRenderFlashPlForVenue(venue, asOfDate){
  if(_FLASH_PL_ORDER.indexOf(venue)<0) return '';
  var ov=window.FLASH_PL_OVERLAY||{};
  var sales=ov.sales, live=ov.live;
  /* Always use 4-4-5 fiscal calendar for the VIP week (not stale Excel P/W labels). */
  var cutDate=String(asOfDate||(typeof TODAY!=='undefined'?TODAY:'')||'').slice(0,10);
  /* Performance week may spill one day into the next Monday (Labor Day CN BC).
     Sales/Live MTD Target + PY must close on that flash week's Sunday — never
     pull W37 into a W36 flash while calendar today is already W37. */
  var mtdCut=cutDate;
  try{
    var cutDow=new Date(cutDate+'T12:00:00Z').getUTCDay();
    if(cutDow===1 && typeof _vipShiftDate==='function') mtdCut=_vipShiftDate(cutDate,-1);
  }catch(eMtd){}
  var info=(typeof fiscalInfoForDate==='function')
    ? fiscalInfoForDate(mtdCut)
    : {year:2026, monthIndex:7};
  var periodNum=(info.monthIndex!=null?info.monthIndex:7)+1;
  var year=info.year||2026;
  var monthIndex0=periodNum-1;
  var periodListMtd=[periodNum];
  var throughWeek=_flashFiscalWeekNum(mtdCut);
  var periodRange=(typeof fiscalPeriodRange==='function')
    ? fiscalPeriodRange(year, monthIndex0)
    : null;
  var mtdThrough=(periodRange&&mtdCut>periodRange.to)?periodRange.to:mtdCut;

  var sv=(sales&&sales.venues&&sales.venues[venue])||{};
  var lv=(live&&live.venues&&live.venues[venue])||{};
  /* Live MTD = weeks in this fiscal period through the flash week (not current calendar week). */
  var liveMtd=_flashSumByWeekMap(lv.byWeek, periodNum, throughWeek);
  if(liveMtd==null) liveMtd=_flashSumLiveForPeriods(lv.byWeek, periodListMtd);
  /* Negative Live Excel (credits/reversals) → Calendar DJ fees MTD before today. */
  var liveFromCalendarFees=false;
  if(liveMtd!=null && liveMtd<0){
    var feeProxy=_flashCalendarDjFeesMtd(
      venue, year, monthIndex0, mtdThrough,
      (typeof TODAY!=='undefined'?TODAY:null)
    );
    if(feeProxy!=null){
      liveMtd=feeProxy;
      liveFromCalendarFees=true;
    }
  }

  /* Sales MTD: prefer daily upload summed to flash week; else overlay only if same period. */
  var salesMtdA=null;
  if(periodRange){
    salesMtdA=_flashSumDailySalesInRange(venue, periodRange.from, mtdThrough);
  }
  if(salesMtdA==null && sales&&sales.periodNum===periodNum && sv.salesMtdA!=null){
    salesMtdA=sv.salesMtdA;
  }

  /* 2026 Target MTD: full-period budget × (weeks elapsed ÷ weeks in period).
     W36 flash in P9 (5 weeks) → Target = period budget × 2/5. Never include W37. */
  var salesFullB=_flashSalesBudgetSum(venue, year, monthIndex0, monthIndex0);
  var liveFullB=_flashLiveBudgetSum(venue, year, monthIndex0, monthIndex0);
  var py=_flashPyMonthVals(venue, year, monthIndex0, throughWeek);
  var elapsed=_flashWeeksElapsedInPeriod(periodNum, throughWeek);
  var weeksInP=((typeof FISCAL_WEEKS_445!=='undefined')?FISCAL_WEEKS_445:[4,4,5,4,4,5,4,4,5,4,4,5])[monthIndex0]||4;
  var salesPeriodB=(sv.salesMtdB!=null && sales&&sales.periodNum===periodNum)
    ? sv.salesMtdB
    : salesFullB;
  var salesMtdB=salesPeriodB;
  var liveMtdB=liveFullB;
  if(elapsed>0 && weeksInP>0){
    if(salesPeriodB!=null) salesMtdB=salesPeriodB*(elapsed/weeksInP);
    if(liveFullB!=null) liveMtdB=liveFullB*(elapsed/weeksInP);
  }
  var marginMtdA=(typeof pctLive==='function')?pctLive(salesMtdA, liveMtd):null;
  var marginSalesB=salesMtdB;
  var marginLiveB=liveMtdB;
  var marginMtdB=(typeof pctLive==='function')?pctLive(marginSalesB, marginLiveB):null;

  var monthRoi=(typeof _vipRoiCompletionStats==='function')
    ? _vipRoiCompletionStats(venue, year, monthIndex0, cutDate)
    : {beats:0,measured:0,pct:null};
  if(monthRoi && monthRoi.measured!=null){
    monthRoi.misses=Math.max(0,(monthRoi.measured||0)-(monthRoi.beats||0));
  }

  var feeSt=(typeof _vipMonthStandingStats==='function')
    ? _vipMonthStandingStats(venue, year, monthIndex0, cutDate)
    : {feeDone:null,feeRemain:null,feeProj:null,monthBgt:null,nRemain:0};
  var upcoming=_flashUpcomingInPeriod(venue, year, monthIndex0, cutDate);

  var needSales=!sales;
  var needLive=!live;
  var periodLbl=_flashPeriodLabel(periodNum);
  var pyClosed=!!py.closedPriorYear;
  var pyNote=pyClosed
    ?('PY '+py.year+' · closed (no Sales/Live)')
    :(py.source==='weekly'
      ?('PY '+py.year+' weekly')
      :('PY '+py.year+' full month'));
  var cmpOpts={closedPriorYear:pyClosed};
  var h='<div class="flash-pl-venue flash-pl-under-perf">';
  if(needSales || needLive){
    h+='<div class="flash-pl-need-upload">'+year+' Actuals need Excel upload. Targets are '+year+' Budget. Upload '
      +(needSales?'<b>Sales Excel</b>':'')
      +(needSales&&needLive?' and ':'')
      +(needLive?'<b>Live Ent Excel</b>':'')
      +' (green buttons above).</div>';
  }
  h+='<div class="flash-pl-split">';

  /* ---- Left: 2026 Actual vs 2026 Target vs PY ---- */
  h+='<div class="bgt-monthly flash-pl-monthly flash-pl-mtd-panel">';
  h+='<div class="bgt-monthly-hd">Sales &amp; Live Entertainment<span>'+periodLbl+' MTD'
    +(throughWeek!=null?(' · Week '+throughWeek):'')
    +' · '+year+' Actual · '+pyNote+'</span></div>';
  h+='<div class="bgt-monthly-grid flash-pl-grid flash-pl-grid-mtd">';
  h+='<div class="bgt-monthly-cell bgt-monthly-month"></div>';
  h+='<div class="bgt-monthly-cell bgt-monthly-month">'+year+' Actual vs Target vs PY</div>';
  h+='<div class="bgt-monthly-cell bgt-monthly-label"><b>Total Sales</b><span>'+year+' actual · '+year+' target · PY</span></div>';
  h+=_vipFlashPlCompareCell(salesMtdA, salesMtdB, py.sales, 'sales', py.year, cmpOpts);
  h+='<div class="bgt-monthly-cell bgt-monthly-label"><b>Live Entertainment</b><span>'
    +(liveFromCalendarFees
      ?('Calendar DJ fees (Excel Live &lt; 0) · '+year+' target · PY')
      :('GL 6750 · '+year+' target · PY'))
    +'</span></div>';
  h+=_vipFlashPlCompareCell(liveMtd, liveMtdB, py.live, 'live', py.year, cmpOpts);
  h+='<div class="bgt-monthly-cell bgt-monthly-label"><b>Live E Margin</b><span>Live \u00f7 Sales % · '+year+' target · PY</span></div>';
  h+=_vipFlashPlCompareCell(marginMtdA, marginMtdB, py.margin, 'margin', py.year, cmpOpts);
  h+='<div class="bgt-monthly-cell bgt-monthly-label"><b>ROI Beat &amp; Miss</b><span>Same rule as Calendar</span></div>';
  h+=_vipFlashPlRoiCell(monthRoi);
  h+='</div></div>';

  /* ---- Right: DJ fees vs budget/PY + upcoming only ---- */
  h+='<div class="bgt-monthly flash-pl-monthly flash-pl-side-panel">';
  h+='<div class="bgt-monthly-hd">Fees &amp; Outlook<span>'+periodLbl+' month · '+pyNote+'</span></div>';
  h+='<div class="bgt-monthly-grid flash-pl-grid flash-pl-grid-side">';
  h+='<div class="bgt-monthly-cell bgt-monthly-month"></div>';
  h+='<div class="bgt-monthly-cell bgt-monthly-month">'+year+' A+F vs Target vs PY</div>';
  h+='<div class="bgt-monthly-cell bgt-monthly-label"><b>DJ Fees</b><span>Full month A+F · '+year+' budget · PY</span></div>';
  h+=_vipFlashPlCompareCell(feeSt.feeProj, feeSt.monthBgt, py.fee, 'fee', py.year, null);
  h+='</div>';
  h+='<div class="flash-pl-up-wrap"><div class="flash-pl-up-hd">Upcoming performances</div>';
  h+=_vipFlashPlUpcomingListHtml(upcoming);
  h+='</div></div>';

  h+='</div></div>';
  return h;
}

