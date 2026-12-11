/* Finance Approval and the 2027 Finance Status rule.
   Finance Status lives on its own path (rdg/financeStatus/{uid}). DJ name, fee, and DJ status keep their
   existing schedule sync. Only fiscal 2027 at the three locations below follows the finance rule.

   RULES ACTION is on. Set RULES_ACTION to false to hold these rules again:
   1. Offer sent, Hold 1, and Confirmed stay locked until Finance Approved.
   2. A fee above $0 and under $5,000 is Finance Approved on its own. DJ status is
      open, and that night does not appear in Finance Approval.
   3. Under the month Guest DJ budget, Super Owner only sees a night above $30K.
      Over budget, Super Owner also sees a night above $5K that is more than 5%
      of that month's budget. Owners approve every other night that is in the queue.
   4. The Guest DJ calendar shows finance status and cannot change it. Empty reads
      as To approve. Approved and Declined are set in Finance Approval. */
var RULES_ACTION=true;
var FINANCE_APPROVERS={
  'matthias@rivieradininggroup.com':1,
  'greg@rivieradininggroup.com':1,
  'takuma@rivieradininggroup.com':1,
  'michael@rivieradininggroup.com':1,
  'fabien@rivieradininggroup.com':1
};
var FA_VENUES=['Casa Neos Beach Club','Casa Neos Lounge','MILA Lounge','HONO Lounge'];
var FA_FIN=['Finance to Approve','Finance Approved','Finance declined'];
var FA_LIVE=['Offer sent','Hold 1','Confirmed'];
var FA_YEAR=2027;
var FINANCE_STATUS={};
function financeSignedInEmail(){
  var email='';
  if(typeof signInCurrentEmail==='function') email=signInCurrentEmail();
  if(!email && typeof signInSavedEmail==='function' && typeof signInNormalizeEmail==='function') email=signInNormalizeEmail(signInSavedEmail());
  return email;
}
function financeCanApprove(){
  var email=financeSignedInEmail();
  var role=(typeof signInRole==='function')?signInRole(email):'';
  if(role==='operator'||role==='ao') return false;
  if(role==='admin'||role==='owner'||role==='super') return true;
  if(typeof signInIsOwner==='function' && signInIsOwner()) return true;
  return !!FINANCE_APPROVERS[email];
}
function unlockFinance(){
  return financeCanApprove();
}
function faFiscalYear(ds){
  if(typeof fiscalYearForDate==='function') return fiscalYearForDate(ds);
  return parseInt(String(ds||'').slice(0,4),10);
}
function faInScope(show){
  if(!show||!show.d) return false;
  if(FA_VENUES.indexOf(show.v||show.venue)<0) return false;
  return faFiscalYear(show.d)===FA_YEAR;
}
/* Calendar column from 2027 on. 2026 keeps DJ Status only. The approval queue and the DJ-status lock stay on 2027. */
function faFinanceTrack(show){
  if(!show||FA_VENUES.indexOf(show.v||show.venue)<0) return false;
  return faFiscalYear(show.d)>=2027;
}
function faYearOn(venue, year){
  return FA_VENUES.indexOf(venue)>=0 && +year===FA_YEAR;
}
function faFee(show){
  var raw=show&&show.fee!=null&&show.fee!==''?show.fee:(show&&show.cost!=null?show.cost:null);
  var n=raw!=null&&raw!==''?+raw:null;
  return n!=null&&isFinite(n)?n:0;
}
function faKey(show){
  var uid=(typeof ensureShowUid==='function')?ensureShowUid(show):(show&&show._uid)||'';
  return String(uid||'').replace(/[.#$\[\]\/]/g,'_');
}
function faRawDjStatus(show){
  var st=(typeof getShowDjStatus==='function')?getShowDjStatus(show, show&&show.d):(show&&show.djStatus)||null;
  return st?String(st):'';
}
/* The April 2027 test wrote finance values into DJ status. Those read as Not set for DJ status. */
function faDjStatus(show){
  var raw=faRawDjStatus(show);
  return FA_FIN.indexOf(raw)>=0?'':raw;
}
/* A booked fee under $5,000 does not wait in Finance Approval, as long as the month is within budget. */
function faAutoApproved(show){
  if(!RULES_ACTION||!faInScope(show)) return false;
  var fee=faFee(show);
  return fee>0 && fee<5000 && faMonthOnBudget(show);
}
function faFinanceStatus(show){
  if(!faFinanceTrack(show)) return '';
  var rec=FINANCE_STATUS[faKey(show)];
  /* Explicit Super Owner reset to Not set overrides auto-approval and legacy status. */
  if(rec&&typeof rec==='object'&&rec.s===''&&rec.why==='superowner reset') return '';
  var raw=faRawDjStatus(show);
  /* A DJ status never counts as finance approval. Approval is only the finance record. */
  if(FA_FIN.indexOf(raw)>=0) return raw;
  var stored=rec&&typeof rec==='object'&&rec.s!=null&&FA_FIN.indexOf(rec.s)>=0?rec.s:'';
  /* An Owner decision stays. A stored To approve does not override a fee under $5,000. */
  if(stored==='Finance Approved'||stored==='Finance declined') return stored;
  if(faAutoApproved(show)) return 'Finance Approved';
  return stored;
}
function faFinanceTone(st){
  if(st==='Finance to Approve') return 'fa-fs-wait';
  if(st==='Finance Approved') return 'fa-fs-ok';
  if(st==='Finance declined') return 'fa-fs-no';
  return 'fa-fs-none';
}
function faDjLocked(show){
  if(!RULES_ACTION) return false;
  if(!faInScope(show)) return false;
  return faFinanceStatus(show)!=='Finance Approved';
}
function faIsOwnerRole(){
  var role=(typeof signInRole==='function')?signInRole(financeSignedInEmail()):'';
  return role==='owner';
}
/* The calendar never writes finance status. Approved and Declined come from Finance Approval. */
function faCalendarFinanceAllowed(){ return false; }
function faStatusOptions(show, current){
  return (typeof ACCT_DJ_STATUS!=='undefined')?ACCT_DJ_STATUS.slice():FA_LIVE.slice();
}
/* Offer sent, Hold 1, and Confirmed wait for Finance Approved only while RULES ACTION is on. */
function faBlockLiveStatus(show, next){
  if(!RULES_ACTION) return false;
  if(!faInScope(show)) return false;
  if(FA_LIVE.indexOf(next)<0) return false;
  if(!faDjLocked(show)) return false;
  var msg='DJ status unlocks once '+(faForGreg(show)?'a Super Owner':'an Owner')+' marks this night Approved.';
  try{ alert(msg); }catch(e){}
  return true;
}
function faDjLockTitle(show){
  return 'Locked until '+(faForGreg(show)?'a Super Owner':'an Owner')+' marks this night Finance Approved';
}
function faStatusSelectOptionsHtml(show, djSt){
  var cur=FA_FIN.indexOf(djSt)>=0?'':String(djSt||'');
  var locked=faDjLocked(show);
  var h='<option value=""'+(!cur?' selected':'')+'>Not set</option>';
  FA_LIVE.forEach(function(opt){
    var on=cur===opt;
    h+='<option value="'+opt+'"'+(on?' selected':'')+(locked&&!on?' disabled':'')+'>'+opt+'</option>';
  });
  return h;
}
function faFinanceSelectHtml(show, ds, idx){
  var rawSt=faFinanceStatus(show);
  var uid=String((typeof ensureShowUid==='function')?ensureShowUid(show):'').replace(/"/g,'&quot;');
  if(faIsSuperApprover()){
    var cur=rawSt||'';
    var opts=[
      {v:'', l:'Not set'},
      {v:'Finance to Approve', l:'To approve'},
      {v:'Finance Approved', l:'Approved'},
      {v:'Finance declined', l:'Declined'}
    ];
    return '<select class="fa-fs-sel '+faFinanceTone(cur)+'" data-action="finStatus" data-ds="'+ds+'" data-idx="'+idx+'" data-uid="'+uid+'" title="Super Owner: change Finance Status">'
      +opts.map(function(o){ return '<option value="'+o.v+'"'+(cur===o.v?' selected':'')+'>'+o.l+'</option>'; }).join('')
      +'</select>';
  }
  var st=rawSt||'Finance to Approve';
  return '<span class="fa-fs-sel fa-fs-lock '+faFinanceTone(st)+'" data-ds="'+ds+'" data-idx="'+idx+'" data-uid="'+uid+'"'
    +' title="Finance Status is set in Finance Approval. A fee under $5,000 is approved on its own.">'
    +faFinanceShort(st)+'</span>';
}
function faFindShow(uid){
  var found=null;
  (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
    if(found||!r) return;
    var id=(typeof ensureShowUid==='function')?ensureShowUid(r):'';
    if(String(id)===String(uid)) found=r;
  });
  return found;
}
function faRefreshViews(){
  if(typeof curView==='undefined') return;
  if(curView==='finance') renderFinanceApproval();
  else if((curView==='calendar'||curView==='accounting') && typeof _calRequestRefresh==='function') _calRequestRefresh(false);
}
function faClearDjStatus(show){
  if(!show) return;
  var prev=(typeof faDjStatus==='function')?faDjStatus(show):'';
  show.djStatus=null;
  if(typeof ensureShowUid==='function') ensureShowUid(show);
  if(typeof persistShowDjStatusOnly==='function') persistShowDjStatusOnly(show);
  try{
    var same=0;
    (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(x){
      if(x && x._s!=='empty' && (x.v||x.venue)===(show.v||show.venue) && x.d===show.d) same++;
    });
    if(same<=1 && typeof getAcct==='function' && typeof _acctPersistDay==='function'){
      var acct=getAcct(show.d);
      if(acct && acct.djStatus){
        acct.djStatus=null;
        _acctPersistDay(show.d);
      }
    }
  }catch(e){}
  if(show._uid && prev && typeof showHistPush==='function') showHistPush(show._uid, 'DJ Status', prev, 'Not set');
}
function faFinanceShort(st){
  if(!st) return 'Not set';
  if(st==='Finance to Approve') return 'To approve';
  if(st==='Finance Approved') return 'Approved';
  if(st==='Finance declined') return 'Declined';
  return st;
}
function faSetFinance(show, status, why, extra){
  if(!faFinanceTrack(show)) return false;
  var key=faKey(show);
  if(!key) return false;
  var prev=faFinanceStatus(show);
  var rec={
    s:status||'',
    fee:status==='Finance Approved'?faFee(show):null,
    by:financeSignedInEmail()||'unknown',
    at:new Date().toISOString(),
    why:why||'manual'
  };
  if(extra){ for(var ek in extra){ if(Object.prototype.hasOwnProperty.call(extra, ek)) rec[ek]=extra[ek]; } }
  FINANCE_STATUS[key]=rec;
  if(!status && FA_FIN.indexOf(faRawDjStatus(show))>=0){
    faClearDjStatus(show);
  }
  if(window._fbDb){
    try{ window._fbDb.ref('rdg/financeStatus/'+key).set(rec); }catch(e){}
  }
  var uid=(typeof ensureShowUid==='function')?ensureShowUid(show):(show&&show._uid)||'';
  var fromLbl=faFinanceShort(prev);
  var toLbl=faFinanceShort(status);
  if(uid && fromLbl!==toLbl && typeof showHistPush==='function') showHistPush(uid, 'Finance Status', fromLbl, toLbl);
  return true;
}
/* The earlier pass stored To approve on every 2027 night. Under $5,000 is approved on its own, at every location. */
function faReleaseAutoApproved(){
  if(window._faAutoReleaseDone) return;
  if(!window._fbSchedLiveReady||!window._financeSnapReady) return;
  if(typeof SCHED==='undefined'||!SCHED||!window._fbDb) return;
  window._faAutoReleaseDone=true;
  var patch={};
  SCHED.forEach(function(r){
    if(!faAutoApproved(r)) return;
    var key=faKey(r);
    var rec=key&&FINANCE_STATUS[key];
    if(!rec||rec.s!=='Finance to Approve') return;
    patch[key]=null;
    delete FINANCE_STATUS[key];
  });
  var keys=Object.keys(patch);
  window._faAutoReleased=keys.length;
  if(!keys.length) return;
  window._fbDb.ref('rdg/financeStatus').update(patch, function(err){
    if(err) window._faAutoReleaseDone=false;
  });
  faRefreshViews();
}
/* A DJ status that was already set stays as it is. That night is Finance Approved
   so the lock does not undo work that was synced before this rule. */
function faApproveExistingDj(){
  if(window._faExistingDjDone) return;
  if(!window._fbSchedLiveReady||!window._financeSnapReady) return;
  if(typeof SCHED==='undefined'||!SCHED||!SCHED.length) return;
  window._faExistingDjDone=true;
  SCHED.forEach(function(r){
    if(!faInScope(r)) return;
    var dj=faDjStatus(r);
    if(FA_LIVE.indexOf(dj)<0) return;
    var st=faFinanceStatus(r);
    if(st==='Finance Approved'||st==='Finance declined') return;
    faSetFinance(r,'Finance Approved','dj status already set');
  });
}
function faSetFinanceFromSelect(sel){
  if(faIsSuperApprover() && sel){
    var uid=sel.dataset&&sel.dataset.uid;
    var show=uid?faFindShow(uid):null;
    if(!show && sel.dataset && sel.dataset.idx!=null && typeof SCHED!=='undefined') show=SCHED[+sel.dataset.idx]||null;
    if(show){
      var next=String(sel.value||'');
      faSetFinance(show, next, next?'superowner override':'superowner reset');
      faRefreshViews();
      return;
    }
  }
  try{ alert('Finance Status is changed in Finance Approval. The calendar only shows it.'); }catch(e){}
  faRefreshViews();
}
/* Called from Edit Show before the save. A fee above the approved fee sends the night back to Finance to Approve
   and clears its DJ status. Returns true when the DJ status needs clearing. */
function faOnFeeChange(before, rec){
  if(!before||!rec||!faInScope(rec)) return false;
  var oldFee=faFee(before), newFee=faFee(rec);
  if(newFee===oldFee) return false;
  if(faAutoApproved(rec)){
    var autoKey=faKey(rec);
    var autoRec=autoKey&&FINANCE_STATUS[autoKey];
    if(autoRec&&autoRec.s&&autoRec.s!=='Finance Approved'){
      delete FINANCE_STATUS[autoKey];
      if(window._fbDb){ try{ window._fbDb.ref('rdg/financeStatus/'+autoKey).remove(); }catch(eAuto){} }
    }
    return false;
  }
  var st=faFinanceStatus(before);
  /* A night sent back to Super Owner by a fee move (above $30K, or over budget) returns to Finance Approved
     automatically once its fee is $30K or under and the month is back within budget. */
  if(st==='Finance to Approve'){
    var pendRec=FINANCE_STATUS[faKey(rec)];
    if(pendRec&&pendRec.fromApproved&&newFee<=30000&&faMonthOnBudget(rec)){
      faSetFinance(rec, 'Finance Approved', 'fee back to '+newFee+' within budget, auto-approved');
      return false;
    }
  }
  if(st==='Finance Approved'){
    var stored=FINANCE_STATUS[faKey(before)];
    var approved=stored&&stored.fee!=null&&isFinite(+stored.fee)?+stored.fee:oldFee;
    if(newFee>approved){
      /* Above $30K always goes back to Super Owner, even inside budget. */
      var toGreg=newFee>30000;
      /* Already approved (Owner, or auto-approved under $5K) and the month is still within the Guest DJ budget:
         the night stays Finance Approved at the new fee. No re-approval. */
      if(!toGreg && approved>0 && faMonthOnBudget(rec)){
        var kUp=faKey(rec);
        if(kUp){
          var recUp={
            s:'Finance Approved',
            fee:newFee,
            by:financeSignedInEmail()||'unknown',
            at:new Date().toISOString(),
            why:'fee change within budget from '+approved+' to '+newFee
          };
          FINANCE_STATUS[kUp]=recUp;
          if(window._fbDb){ try{ window._fbDb.ref('rdg/financeStatus/'+kUp).set(recUp); }catch(eUp){} }
        }
        return false;
      }
      faSetFinance(rec, 'Finance to Approve', toGreg?'fee raised above $30K from '+approved+' to '+newFee:'fee raised over budget from '+approved+' to '+newFee, {fromApproved:true});
      return !!faDjStatus(before);
    }
    return false;
  }
  if(st==='Finance declined'){
    faSetFinance(rec, 'Finance to Approve', 'fee changed after decline');
  }
  return false;
}
function faDecide(uid, status){
  if(!uid) return;
  var r=faFindShow(uid);
  if(!r||!faInScope(r)) return;
  if(!faCanDecide(r)){
    try{ alert(faForGreg(r)?'A Super Owner approves this night.':'An Owner approves this night.'); }catch(e){}
    return;
  }
  faSetFinance(r, status, 'finance approval');
  renderFinanceApproval();
}
/* Super Owner approves the large nights. Every Owner approves the rest. The role decides, not a person's name. */
function faViewer(){
  return faIsSuperApprover()?'greg':'desk';
}
function faSetViewer(){}
function faGregView(){ return faViewer()==='greg'; }
function faMonthBudget(show){
  if(!show||!show.d||typeof fiscalInfoForDate!=='function'||typeof calGuestDjBudget!=='function') return null;
  var info=fiscalInfoForDate(show.d);
  var g=calGuestDjBudget(show.v||show.venue, info.year, info.mm);
  var n=g&&g.amount!=null?+g.amount:null;
  return n!=null&&isFinite(n)?n:null;
}
/* Above $30K is always Super Owner. Over budget, above 5% of that month's budget is also Super Owner (<=5% is Owner). */
function faForGreg(show){
  var fee=faFee(show);
  if(fee>30000) return true;
  if(faMonthOnBudget(show)) return false;
  var budget=faMonthBudget(show);
  return budget>0 && fee/budget>0.05;
}
function faIsSuperApprover(){
  var email=String(financeSignedInEmail()||'').toLowerCase();
  var role=(typeof signInRole==='function')?signInRole(email):'';
  return role==='super'||email==='greg@rivieradininggroup.com';
}
/* RULES ACTION. Under $5K, and the month's Guest DJ fees are still within budget. */
function faMonthOnBudget(show){
  if(!show||!show.d||typeof fiscalInfoForDate!=='function') return false;
  var info=fiscalInfoForDate(show.d);
  if(!info) return false;
  var v=show.v||show.venue;
  var ck=_faPass?(v+'|'+info.year+'|'+info.mm):'';
  if(_faPass && Object.prototype.hasOwnProperty.call(_faPass.onBud, ck)) return _faPass.onBud[ck];
  var pos=faGuestPosition(v, info.year, info.mm);
  var ok=!!(pos&&pos.budget!=null&&pos.budget>0&&pos.spend<=pos.budget);
  if(_faPass) _faPass.onBud[ck]=ok;
  return ok;
}
function faOpenLane(){ return false; }
function faCanSeeFinance(){
  return financeCanApprove();
}
function faCanDecide(show){
  if(!show||!faFinanceTrack(show)||faAutoApproved(show)) return false;
  if(!financeCanApprove()) return false;
  return faIsSuperApprover()?faForGreg(show):!faForGreg(show);
}
function faWhyGreg(show){
  if(!faForGreg(show)) return 'Owner';
  if(faFee(show)>30000) return 'Above $30K';
  return 'Above 5% of budget';
}

var faVenue=null, faYear=null, faMonth=null, faPendingOn=false, faPendingScope=null;
/* Finance Approval opens on the Summary. A location, a month, or an email link leaves it. */
var faSummaryOn=true;
function faOpenSummary(){ faSummaryOn=true; faMonth=null; faPendingOn=false; }
window.faOpenSummary=faOpenSummary;
function faSetLocation(v){
  if(v==='__summary'){ faOpenSummary(); renderFinanceApproval(); return; }
  faSetVenue(v);
}
function faVenues(){ return FA_VENUES.slice(); }
function faHere(){
  /* The top location tab and Finance Approval always agree. */
  if(typeof curV!=='undefined' && FA_VENUES.indexOf(curV)>=0) faVenue=curV;
  else if(!faVenue||FA_VENUES.indexOf(faVenue)<0) faVenue=FA_VENUES[0];
  return faVenue;
}
function faSetVenue(v){
  /* Location only: keep the top location tabs in step. Month and year stay Finance Approval's own (never curM or curYr). */
  if(FA_VENUES.indexOf(v)<0) return;
  faVenue=v;
  faSummaryOn=false;
  faPendingOn=false;
  if(typeof curV!=='undefined' && curV!==v){
    curV=v;
    try{
      if(typeof buildVenTabs==='function') buildVenTabs();
      if(typeof updateTopbarLogo==='function') updateTopbarLogo(curV);
      if(typeof buildSidebar==='function') buildSidebar();
    }catch(eT){}
  }
  renderFinanceApproval();
}
/* Touching a location tab at the top while on Finance Approval switches the Finance Approval location too. */
function faFollowVenueTab(v){
  if(FA_VENUES.indexOf(v)<0) return;
  faVenue=v;
  faSummaryOn=false;
  faPendingOn=false;
  renderFinanceApproval();
}
window.faFollowVenueTab=faFollowVenueTab;
function faWhen(){
  if(faYear!==2026&&faYear!==2027) faYear=FA_YEAR;
  /* null >= 0 is true in JavaScript, so a missing month must be checked by type. */
  var total=!(typeof faMonth==='number'&&faMonth>=0&&faMonth<=11);
  if(total) return {year:faYear, total:true, month:null, mm:null};
  return {year:faYear, total:false, month:faMonth, mm:(typeof fiscalMm==='function')?fiscalMm(faMonth):((faMonth<9?'0':'')+(faMonth+1))};
}
function faSetYear(v){ faYear=+v; faPendingOn=false; renderFinanceApproval(); }
function faSetMonth(v){
  faMonth=(v==null||v==='total'||v==='-1')?null:+v;
  faPendingOn=false;
  renderFinanceApproval();
}
function faHorizon(year, names){
  var today=(typeof miamiToday==='function')?miamiToday():(typeof TODAY!=='undefined'?TODAY:'');
  var info=(today&&typeof fiscalInfoForDate==='function')?fiscalInfoForDate(today):null;
  if(info&&+info.year===+year) return {through:info.monthIndex, label:'Budget YTD · through '+names[info.monthIndex]};
  return {through:11, label:'Budget · full year'};
}
function faBooking(r){
  if(!r||r._s==='empty'||!r.d) return false;
  if(faInScope(r)) return true;
  return !!String(r.dj||'').trim()||faFee(r)>0;
}
function faNeedsApproval(r){
  if(!faInScope(r)||!faBooking(r)) return false;
  var st=faFinanceStatus(r);
  return !st||st==='Finance to Approve';
}
function faInMonth(r, year, mm){
  return typeof inFiscalMonthFilter==='function' && inFiscalMonthFilter(r, year, mm);
}
/* Render-scoped index: one single pass over SCHED per render instead of thousands. */
var _faPass=null;
function faWithPass(fn){
  if(_faPass) return fn();
  var byM={}, byY={}, spendM={};
  (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
    if(!faBooking(r)) return;
    var v=r.v||r.venue;
    if(!v||!r.d) return;
    var fi=(typeof fiscalInfoForDate==='function')?fiscalInfoForDate(r.d):null;
    var yr=fi?fi.year:+String(r.d).slice(0,4);
    var mm=fi?fi.mm:String(r.d).slice(5,7);
    if(!yr||!mm) return;
    var mk=v+'|'+yr+'|'+mm;
    var yk=v+'|'+yr;
    (byM[mk]||(byM[mk]=[])).push(r);
    (byY[yk]||(byY[yk]=[])).push(r);
    spendM[mk]=(spendM[mk]||0)+faFee(r);
  });
  _faPass={byM:byM, byY:byY, spendM:spendM, guest:{}, onBud:{}, roster:{}, bottle:{}, range:{}};
  try{ return fn(); }
  finally{ _faPass=null; }
}
function faRoster(venue, year, mm){
  var ck=venue+'|'+year+'|'+(mm||'ALL');
  if(_faPass && _faPass.roster[ck]) return _faPass.roster[ck];
  var src;
  if(_faPass){
    src=mm?(_faPass.byM[venue+'|'+year+'|'+mm]||[]):(_faPass.byY[venue+'|'+year]||[]);
  }else{
    src=(typeof SCHED!=='undefined'?SCHED:[]).filter(function(r){
      if(!faBooking(r)||(r.v||r.venue)!==venue) return false;
      if(mm) return faInMonth(r, year, mm);
      if(typeof dateInFiscalYear==='function') return dateInFiscalYear(r.d, year);
      return String(r.d).slice(0,4)===String(year);
    });
  }
  var rows=src.map(function(r){
    var uid=(typeof ensureShowUid==='function')?ensureShowUid(r):((r.v||r.venue||'')+'|'+r.d+'|'+r.dj);
    return {r:r, fee:faFee(r), uid:String(uid), status:faFinanceStatus(r)};
  });
  rows.sort(function(a,b){ return a.r.d<b.r.d?-1:(a.r.d>b.r.d?1:0); });
  if(_faPass) _faPass.roster[ck]=rows;
  return rows;
}
function faCounts(rows){
  var c={approved:0, pending:0, declined:0, total:rows.length};
  rows.forEach(function(item){
    if(item.status==='Finance Approved') c.approved++;
    else if(item.status==='Finance declined') c.declined++;
    else if(faNeedsApproval(item.r)) c.pending++;
  });
  return c;
}
function faGuestPosition(venue, year, mm){
  var mk=venue+'|'+year+'|'+mm;
  if(_faPass && _faPass.guest[mk]) return _faPass.guest[mk];
  var spend=0;
  if(_faPass){
    spend=_faPass.spendM[mk]||0;
  }else{
    (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
      if(!faBooking(r)||(r.v||r.venue)!==venue||!faInMonth(r, year, mm)) return;
      spend+=faFee(r);
    });
  }
  var g=(typeof calGuestDjBudget==='function')?calGuestDjBudget(venue, year, mm):null;
  var budget=g&&g.amount!=null&&isFinite(+g.amount)?Math.round(+g.amount):null;
  var res={spend:Math.round(spend), budget:budget};
  if(_faPass) _faPass.guest[mk]=res;
  return res;
}
function faPrior(venue, r){
  var py=(typeof resolvePyFields==='function')?resolvePyFields(venue, r.d):null;
  var fee=py&&py.py_fee!=null&&isFinite(+py.py_fee)?+py.py_fee:null;
  var sales=null;
  if(r&&r.bs_a!=null&&r.bs_a!==''&&isFinite(+r.bs_a)) sales=+r.bs_a;
  else if(py&&py.py_bs_a!=null&&isFinite(+py.py_bs_a)) sales=+py.py_bs_a;
  return {dj:py&&py.py_dj?py.py_dj:'', fee:fee, sales:sales};
}
function faBottlePosition(venue, year, mm){
  var sales=0, target=0, prior=0, hasS=false, hasT=false, hasP=false;
  faRoster(venue, year, mm).forEach(function(item){
    var r=item.r;
    var tgt=(typeof showTargets==='function')?showTargets(r):null;
    if(tgt&&tgt.bs_m!=null&&isFinite(+tgt.bs_m)){ target+=+tgt.bs_m; hasT=true; }
    if(r.bs_a!=null&&r.bs_a!==''&&isFinite(+r.bs_a)){ sales+=+r.bs_a; hasS=true; }
    var py=(typeof resolvePyFields==='function')?resolvePyFields(venue, r.d):null;
    if(py&&py.py_bs_a!=null&&isFinite(+py.py_bs_a)){ prior+=+py.py_bs_a; hasP=true; }
  });
  return {sales:hasS?Math.round(sales):null, target:hasT?Math.round(target):null, prior:hasP?Math.round(prior):null};
}
function faPriorGuest(venue, year, mm){
  if(!(+year>2000)) return null;
  return faGuestPosition(venue, +year-1, mm).spend;
}
function faMoney(n){ return (n==null||!isFinite(+n))?'—':$k(n); }
function faCall(actual, target, goodWhen){
  if(actual==null||target==null||!isFinite(+actual)||!isFinite(+target)) return {word:'—', text:'—', tone:''};
  var gap=Math.round(+actual-+target);
  if(!gap) return {word:'Even', text:$k(0), tone:''};
  var good=goodWhen==='over'?gap>0:gap<0;
  return {word:gap>0?'Over':'Under', text:(gap>0?'+':'−')+$k(Math.abs(gap)), tone:good?' fa-good':' fa-bad'};
}
function faMm(mi){
  return (typeof fiscalMm==='function')?fiscalMm(mi):((mi<9?'0':'')+(mi+1));
}
function faDelta(base, other){
  if(base==null||other==null||!isFinite(+base)||!isFinite(+other)) return null;
  return Math.round(+base-+other);
}
function faSigned(n){
  if(n==null||!isFinite(+n)) return '—';
  if(!n) return $k(0);
  return (n>0?'+':'−')+$k(Math.abs(n));
}
function faRange(venue, year, from, to){
  var spend=0, budget=0, hasB=false, sales=0, bsT=0, hasS=false, hasT=false;
  var priorG=0, priorB=0, hasPG=false, hasPB=false;
  for(var mi=from; mi<=to; mi++){
    var mm=faMm(mi);
    var g=faGuestPosition(venue, year, mm);
    var bottle=faBottlePosition(venue, year, mm);
    var pg=faPriorGuest(venue, year, mm);
    spend+=g.spend;
    if(g.budget!=null){ budget+=g.budget; hasB=true; }
    if(bottle.sales!=null){ sales+=bottle.sales; hasS=true; }
    if(bottle.target!=null){ bsT+=bottle.target; hasT=true; }
    if(bottle.prior!=null){ priorB+=bottle.prior; hasPB=true; }
    if(pg!=null){ priorG+=pg; hasPG=true; }
  }
  return {
    spend:Math.round(spend), budget:hasB?Math.round(budget):null,
    sales:hasS?Math.round(sales):null, target:hasT?Math.round(bsT):null,
    priorGuest:hasPG?Math.round(priorG):null, priorBottle:hasPB?Math.round(priorB):null
  };
}
function faScopeRows(venue, year, scope){
  var rows=[];
  if(scope==null||scope==='year'||scope==='total') return faRoster(venue, year, null);
  if(/^q[1-4]$/.test(String(scope))){
    var q=+String(scope).slice(1)-1;
    for(var mi=q*3; mi<q*3+3; mi++) rows=rows.concat(faRoster(venue, year, faMm(mi)));
    return rows;
  }
  if(/^y\d+$/.test(String(scope))){
    var to=+String(scope).slice(1);
    for(var yi=0; yi<=to; yi++) rows=rows.concat(faRoster(venue, year, faMm(yi)));
    return rows;
  }
  var one=+scope;
  if(!(one>=0&&one<=11)) return rows;
  return faRoster(venue, year, faMm(one));
}
function faQueue(rows, mineOnly){
  var list=(rows||[]).filter(function(item){ return faNeedsApproval(item.r); });
  if(mineOnly&&faGregView()) list=list.filter(function(item){ return faForGreg(item.r); });
  if(mineOnly&&!faGregView()) list=list.filter(function(item){ return !faForGreg(item.r); });
  return list;
}
function faLineHtml(opts){
  var call=opts.call;
  return '<div class="fa-line"><div class="fa-k">'+opts.label+'</div>'
    +'<div class="fa-bud"><span>'+opts.leftName+'</span><b>'+faMoney(opts.leftVal)+'</b></div>'
    +'<div><span>'+opts.midName+'</span><b>'+faMoney(opts.midVal)+'</b></div>'
    +'<div class="fa-call'+call.tone+'"><button type="button" class="fa-gap" data-fa="pending" data-scope="'+opts.scope+'" title="Open pending approval"><span>'+_escHtml(call.word)+'</span><b>'+_escHtml(call.text)+'</b></button></div>'
    +'<div><span>PY</span><b>'+faMoney(opts.prior)+'</b></div></div>';
}
function faCardHtml(title, row, scope, card){
  return '<section class="fa-vs" data-card="'+card+'"><h4>'+_escHtml(title)+'</h4>'
    +faLineHtml({label:'Guest DJ', leftName:'Budget', leftVal:row.budget, midName:'Scheduled', midVal:row.spend, call:faCall(row.spend, row.budget, 'under'), prior:row.priorGuest, priorDelta:faDelta(row.budget, row.priorGuest), scope:scope})
    +faLineHtml({label:'Bottle service', leftName:'Target', leftVal:row.target, midName:'Sales', midVal:row.sales, call:faCall(row.sales, row.target, 'over'), prior:row.priorBottle, priorDelta:faDelta(row.target, row.priorBottle), scope:scope})
    +'</section>';
}
function faMinePending(rows){
  return (rows||[]).filter(function(item){ return faNeedsApproval(item.r) && faCanDecide(item.r); });
}

/* Approve all in one click. Only this sign-in sees the button, and it approves only the nights this
   sign-in can decide (nights above $30K stay with the Super Owner). */
var FA_APPROVE_ALL={'takuma@rivieradininggroup.com':1};
function faCanApproveAll(){
  return !!FA_APPROVE_ALL[String(financeSignedInEmail()||'').toLowerCase()] && financeCanApprove();
}
function faApproveAllCandidates(venue, scope){
  var out=[];
  FA_VENUES.forEach(function(v){
    if(venue && v!==venue) return;
    faScopeRows(v, FA_YEAR, scope==null?'year':scope).forEach(function(item){
      if(faNeedsApproval(item.r) && faCanDecide(item.r)) out.push(item);
    });
  });
  return out;
}
function faApproveAll(venue, scope, label){
  if(!faCanApproveAll()) return;
  var list=faApproveAllCandidates(venue, scope);
  if(!list.length){ try{ alert('Nothing pending for you.'); }catch(e0){} return; }
  var where=label||(venue?venue:'all locations');
  var msg='Approve all '+list.length+' pending performance'+(list.length===1?'':'s')+' ('+where+')?\n\n'
    +'Nights above $30K stay with the Super Owner and are not included.';
  var ok=true;
  try{ ok=confirm(msg); }catch(e1){}
  if(!ok) return;
  var done=0;
  list.forEach(function(item){
    if(faSetFinance(item.r, 'Finance Approved', 'approve all')) done++;
  });
  renderFinanceApproval();
  try{ if(typeof _calRequestRefresh==='function') _calRequestRefresh(false); }catch(e2){}
  try{ alert('Approved '+done+' performance'+(done===1?'':'s')+'.'); }catch(e3){}
}

/* Pending approvals by month and location. The weekly Approval email reads this from the live dashboard,
   so it uses the same rules as this page (a fee under $5,000 never waits; Owner and Super Owner lanes). */
/* A night whose DJ is not named yet (TBD) still shows as pending in the app, but never triggers the Super Owner email. */
function faIsTbdDj(r){ var k=String((r&&r.dj)||'').trim().toUpperCase(); return !k||k==='TBD'||k==='TBC'||k==='?'; }
function faPendingSummary(year, forEmail){
  return faWithPass(function(){
  year=year||FA_YEAR;
  var names=(typeof MN_FULL!=='undefined')?MN_FULL:['January','February','March','April','May','June','July','August','September','October','November','December'];
  var out={year:year, venues:FA_VENUES.slice(), total:0, owner:0, superOwner:0, tbdHeld:0, months:[]};
  for(var mi=0; mi<12; mi++){
    var mm=faMm(mi);
    var row={index:mi, name:names[mi], total:0, owner:0, superOwner:0, venues:{}};
    FA_VENUES.forEach(function(v){
      var cell={pending:0, owner:0, superOwner:0};
      faRoster(v, year, mm).forEach(function(item){
        if(!faNeedsApproval(item.r)) return;
        if(forEmail && faForGreg(item.r) && faIsTbdDj(item.r)){ out.tbdHeld++; return; }
        cell.pending++;
        if(faForGreg(item.r)) cell.superOwner++; else cell.owner++;
      });
      row.venues[v]=cell;
      row.total+=cell.pending; row.owner+=cell.owner; row.superOwner+=cell.superOwner;
    });
    out.total+=row.total; out.owner+=row.owner; out.superOwner+=row.superOwner;
    out.months.push(row);
  }
  return out;
  });
}
window.faPendingSummary=faPendingSummary;
/* Every night waiting for approval, with fee, expected return and the lane (owner or super). Used by the Approval email. */
function faPendingList(year, forEmail){
  return faWithPass(function(){
  year=year||FA_YEAR;
  var out=[];
  FA_VENUES.forEach(function(v){
    faRoster(v, year, null).forEach(function(item){
      if(!faNeedsApproval(item.r)) return;
      var r=item.r;
      if(forEmail && faForGreg(r) && faIsTbdDj(r)) return;
      var t=(typeof showTargets==='function')?showTargets(r):{};
      var fi=(typeof fiscalInfoForDate==='function')?fiscalInfoForDate(r.d):null;
      out.push({mi:fi&&fi.monthIndex!=null?fi.monthIndex:+String(r.d).slice(5,7)-1, venue:v, d:r.d, dj:String(r.dj||'').trim()||'TBD', fee:item.fee, bsT:t&&t.bs_m!=null?+t.bs_m:null, roiT:t&&t.roi_t!=null?+t.roi_t:null, lane:faForGreg(r)?'super':'owner', why:faWhyGreg(r)});
    });
  });
  out.sort(function(a,b){ return a.d<b.d?-1:(a.d>b.d?1:0); });
  return out;
  });
}
window.faPendingList=faPendingList;
function faStatusLine(venue, year, scope){
  if(!faYearOn(venue, year)) return '';
  var roster=faScopeRows(venue, year, scope);
  if(!roster.length) return '<i class="fa-m-none">No performances</i>';
  var mine=faMinePending(roster);
  if(mine.length) return '<i class="fa-m-wait"><i class="fa-warn-dot"></i>'+mine.length+' pending approval</i>';
  var any=roster.some(function(item){ return faNeedsApproval(item.r); });
  return any?'<i class="fa-m-ok">Nothing for you</i>':'<i class="fa-m-ok">All approved</i>';
}
function faStackBox(name, forecast, budget, prior, scope, monthIndex){
  var call=faCall(forecast, budget, 'under');
  var tone=budget==null?'':(forecast>budget?' is-bad':' is-good');
  var monthAttr=(typeof monthIndex==='number')?' data-month="'+monthIndex+'"':'';
  return '<div class="fa-m'+tone+'"'+monthAttr+'><b class="fa-m-name">'+_escHtml(name)+'</b>'
    +'<div class="fa-m-trio">'
    +'<div class="fa-m-bit"><em>'+$k(forecast)+'</em></div>'
    +'<div class="fa-m-bit"><b class="fa-m-bud">'+faMoney(budget)+'</b></div>'
    +'<div class="fa-m-bit"><b class="fa-m-var'+call.tone+'">'+_escHtml(call.text)+'</b></div>'
    +'</div>'
    +'<div class="fa-m-py">PY '+faMoney(prior)+'</div>'
    +'<button type="button" class="fa-m-pend" data-fa="pending" data-scope="'+scope+'">'+faStatusLine(faHere(), faWhen().year, scope)+'</button></div>';
}
/* withLabels is only for the single full-year bar. Quarter bars sit under the one header per column. */
function faTotalBar(label, spend, budget, withLabels){
  var call=faCall(spend, budget, 'under');
  var lab=function(t){ return withLabels?'<i>'+t+'</i>':''; };
  return '<div class="fa-qbar'+(withLabels?'':' fa-qbar-tight')+'"><span>'+_escHtml(label)+'</span>'
    +'<b>'+lab('Scheduled')+faMoney(spend)+'</b>'
    +'<b class="fa-m-bud">'+lab('Budget')+faMoney(budget)+'</b>'
    +'<b class="fa-m-var'+call.tone+'">'+lab('Variance')+_escHtml(call.text)+'</b></div>';
}
function faTrioHeadHtml(){
  return '<div class="fa-trio-hd"><span>Scheduled</span><span>Budget</span><span>Variance</span></div>';
}
function faMonthTileHtml(venue, year, mi, names){
  var mm=faMm(mi);
  var cell=faGuestPosition(venue, year, mm);
  return faStackBox(names[mi], cell.spend, cell.budget, faPriorGuest(venue, year, mm), String(mi), mi);
}
function faGuestRange(venue, year, from, to){
  var spend=0, budget=0, hasB=false;
  for(var mi=from; mi<=to; mi++){
    var g=faGuestPosition(venue, year, faMm(mi));
    spend+=g.spend;
    if(g.budget!=null){ budget+=g.budget; hasB=true; }
  }
  return {spend:Math.round(spend), budget:hasB?Math.round(budget):null};
}
function faQuarterHtml(venue, year, q, names){
  var from=q*3, to=from+2;
  var row=faGuestRange(venue, year, from, to);
  var h='<div class="fa-q"><header class="fa-q-hd"><b>Q'+(q+1)+'</b></header>'+faTrioHeadHtml()+'<div class="fa-q-months">';
  for(var mi=from; mi<=to; mi++) h+=faMonthTileHtml(venue, year, mi, names);
  h+='</div>'+faTotalBar('Q'+(q+1)+' total', row.spend, row.budget, false);
  return h+'</div>';
}
/* The last time this DJ played with us (any location), with what it cost, what it sold and the ROI. */
var _faDjIdx=null;
function faDjKey(name){
  var k=String(name||'').replace(/\s+/g,' ').trim().toUpperCase();
  return (!k||k==='TBD'||k==='?'||k==='TBC')?'':k;
}
function faDjIndex(){
  if(_faDjIdx) return _faDjIdx;
  var idx={};
  (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
    if(!r||!r.d||r._s==='empty') return;
    var k=faDjKey(r.dj);
    if(!k) return;
    if(r.bs_a==null||r.bs_a===''||!isFinite(+r.bs_a)) return;
    (idx[k]||(idx[k]=[])).push(r);
  });
  Object.keys(idx).forEach(function(k){ idx[k].sort(function(a,b){ return a.d<b.d?-1:(a.d>b.d?1:0); }); });
  _faDjIdx=idx;
  setTimeout(function(){ _faDjIdx=null; }, 4000);
  return idx;
}
function faLastShow(r){
  var list=faDjIndex()[faDjKey(r.dj)];
  if(!list||!list.length) return null;
  var best=null;
  for(var i=0;i<list.length;i++){ if(list[i].d<r.d) best=list[i]; else break; }
  if(!best) return null;
  var tgt=(typeof showTargets==='function')?showTargets(best):{};
  var fee=faFee(best);
  var sales=+best.bs_a;
  var roi=fee>0?sales/fee:(best.roi_a!=null?+best.roi_a:null);
  var hit=(tgt&&tgt.bs_m!=null&&isFinite(+tgt.bs_m)&&+tgt.bs_m>0)?sales>=+tgt.bs_m:(best.beat!=null&&best.beat!==''?!!+best.beat:null);
  return {r:best, d:best.d, venue:best.v||best.venue, fee:fee, sales:sales, roi:roi, roiT:tgt&&tgt.roi_t!=null?+tgt.roi_t:null, bsT:tgt&&tgt.bs_m!=null?+tgt.bs_m:null, hit:hit};
}
function faRx(n){
  if(n==null||!isFinite(+n)) return '—';
  return (typeof rx1==='function')?rx1(+n):((Math.round(+n*10)/10)+'x');
}
function faShortVenue(v){
  return String(v||'').replace('Casa Neos ','CN ').replace(' Lounge','').replace(' Beach Club',' BC');
}
function faDayLong(ds){
  try{
    return new Date(ds+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'2-digit'});
  }catch(e){ return ds; }
}
/* The night in front of you: fee, and the return it is expected to bring (BS Target and ROI target). */
function faExpectedHtml(r, fee){
  var t=(typeof showTargets==='function')?showTargets(r):{};
  var bs=t&&t.bs_m!=null&&isFinite(+t.bs_m)&&+t.bs_m>0?+t.bs_m:null;
  var roi=t&&t.roi_t!=null&&isFinite(+t.roi_t)&&+t.roi_t>0?+t.roi_t:(bs&&fee>0?bs/fee:null);
  return '<b>'+(bs!=null?$k(bs):'—')+'</b><i class="fa-sub">BS Target'+(roi!=null?' · ROI '+faRx(roi):'')+'</i>';
}
function faPrevHtml(r){
  var p=faLastShow(r);
  if(!p) return '<span class="fa-none">'+(faDjKey(r.dj)?'First time with us':'—')+'</span>';
  var tone=p.hit===true?' fa-good':(p.hit===false?' fa-bad':'');
  return '<b class="fa-prev'+tone+'">'+$k(p.sales)+' · '+faRx(p.roi)+'</b>'
    +'<i class="fa-sub">'+_escHtml(faDayLong(p.d))+' · '+_escHtml(faShortVenue(p.venue))+' · fee '+(p.fee>0?$k(p.fee):'—')
    +(p.bsT!=null?' · target '+$k(p.bsT):'')+'</i>';
}
function faLastYearHtml(venue, r){
  var py=(typeof resolvePyFields==='function')?resolvePyFields(venue, r.d):null;
  if(!py||(!py.py_dj&&py.py_bs_a==null&&py.py_fee==null)) return '<span class="fa-none">—</span>';
  var fee=py.py_fee!=null&&isFinite(+py.py_fee)?+py.py_fee:null;
  var sales=py.py_bs_a!=null&&isFinite(+py.py_bs_a)?+py.py_bs_a:null;
  var roi=(fee>0&&sales!=null)?sales/fee:(py.py_roi_a!=null?+py.py_roi_a:null);
  return '<b>'+(sales!=null?$k(sales):'—')+(roi!=null?' · '+faRx(roi):'')+'</b>'
    +'<i class="fa-sub">'+_escHtml(String(py.py_dj||'—'))+' · fee '+(fee!=null&&fee>0?$k(fee):'—')+'</i>';
}
function faPendingHtml(venue, year, scope, title){
  var roster=faScopeRows(venue, year, scope);
  var rows=faMinePending(roster);
  var who=faGregView()?'Super Owner':'Owner';
  var head='<div class="fa-pending" id="faPending"><div class="fa-break-hd"><i class="fa-warn-dot"></i>Pending approval'
    +(title?' · '+_escHtml(title):'')+'</div>';
  if(!rows.length){
    var any=roster.some(function(item){ return faNeedsApproval(item.r); });
    return head+'<div class="fa-empty fa-all-ok">'+(any?'Nothing waiting for you.':'All approved.')+'</div></div>';
  }
  head+='<div class="fa-pending-note">'+rows.length+' for '+who
    +(faCanApproveAll()?' <button type="button" class="fa-approve-all" data-fa="approveall" data-scope="'+_escHtml(String(scope))+'" data-venue="'+_escHtml(venue)+'" data-title="'+_escHtml(venue+(title?' · '+title:''))+'">&#10003; Approve all '+rows.length+'</button>':'')
    +'</div>';
  var h=head+'<table class="fa-tbl fa-tbl2"><thead><tr><th class="fa-warn-side"></th><th>Date</th><th>Performance</th><th>Fee</th><th>Expected return</th><th>Previous performance<em>this DJ, last time</em></th><th>Same night last year</th><th>Route</th><th></th></tr></thead><tbody>';
  rows.forEach(function(item){
    var r=item.r;
    var uid=String(item.uid).replace(/"/g,'&quot;');
    var greg=faForGreg(r);
    var can=faCanDecide(r);
    var note=String(r.note||'').trim();
    h+='<tr class="fa-row-warn"><td class="fa-warn-side" title="Pending approval">!</td>'
      +'<td>'+_escHtml(typeof _bpDay==='function'?_bpDay(r.d):r.d)+'</td>'
      +'<td><button type="button" class="fa-perf-btn" data-fa="detail" data-uid="'+uid+'" title="View audit trail, last year, target, and table minimums"><b>'+_escHtml(String(r.dj||'').trim()||'TBD')+'</b></button>'+(note?'<i class="fa-sub">'+_escHtml(note)+'</i>':'')+'</td>'
      +'<td class="fa-fee"><b>'+(item.fee>0?$k(item.fee):'—')+'</b></td>'
      +'<td class="fa-exp">'+faExpectedHtml(r, item.fee)+'</td>'
      +'<td class="fa-prevc">'+faPrevHtml(r)+'</td>'
      +'<td class="fa-lyc">'+faLastYearHtml(venue, r)+'</td>'
      +'<td><span class="fa-chip '+(greg?'fa-fs-wait':'fa-fs-none')+'">'+_escHtml(faWhyGreg(r))+'</span></td>';
    if(can){
      h+='<td class="fa-acts"><button type="button" class="fa-yes" data-uid="'+uid+'" data-status="Finance Approved" title="Finance Approved">&#10003;</button>'
        +'<button type="button" class="fa-no" data-uid="'+uid+'" data-status="Finance declined" title="Finance declined">&#10007;</button>'
        +'<button type="button" class="fa-ask" data-fa="ask" data-uid="'+uid+'" title="Question this booking">?</button></td>';
    }else{
      h+='<td class="fa-hold">'+(greg?'Super Owner':'Owner')+'</td>';
    }
    h+='</tr>';
  });
  return h+'</tbody></table></div>';
}
/* Summary: one card per location with what is scheduled, the budget and what waits for approval. */
function faGuestYearTotals(venue, year){
  var spend=0, budget=0, hasB=false;
  for(var mi=0; mi<12; mi++){
    var g=faGuestPosition(venue, year, faMm(mi));
    spend+=g.spend;
    if(g.budget!=null){ budget+=g.budget; hasB=true; }
  }
  return {spend:Math.round(spend), budget:hasB?Math.round(budget):null};
}
function faSummaryCardHtml(venue, year, names, pre){
  var row=(pre&&pre.row)||faGuestYearTotals(venue, year);
  var roster=(pre&&pre.roster)||faRoster(venue, year, null);
  var pendingAll=(pre&&pre.pendingAll)||roster.filter(function(item){ return faNeedsApproval(item.r); });
  var mine=(pre&&pre.mine)||faMinePending(roster);
  var other=pendingAll.length-mine.length;
  var call=faCall(row.spend, row.budget, 'under');
  var col=(typeof venueColor==='function')?venueColor(venue):{a:'#0b2e40'};
  var byMi={};
  mine.forEach(function(item){
    var fi=(typeof fiscalInfoForDate==='function')?fiscalInfoForDate(item.r.d):null;
    var mi=fi&&fi.monthIndex!=null?fi.monthIndex:(+String(item.r.d||'').slice(5,7)-1);
    if(mi>=0&&mi<=11) byMi[mi]=(byMi[mi]||0)+1;
  });
  var chips='';
  for(var mi=0; mi<12; mi++){
    var n=byMi[mi]||0;
    if(n) chips+='<button type="button" class="fa-sum-chip" data-fa="open" data-venue="'+_escHtml(venue)+'" data-month="'+mi+'">'+_escHtml(names[mi].slice(0,3))+' <b>'+n+'</b></button>';
  }
  var pendTxt=mine.length?('<b>'+mine.length+'</b><span>pending approval</span>'):(pendingAll.length?'<b>0</b><span>for you</span>':'<b class="fa-ok">&#10003;</b><span>all approved</span>');
  var sub=other>0?other+' with '+(faGregView()?'Owner':'Super Owner'):'';
  return '<section class="fa-sum-card" style="border-top:4px solid '+col.a+'">'
    +'<button type="button" class="fa-sum-open" data-fa="open" data-venue="'+_escHtml(venue)+'" title="Open '+_escHtml(venue)+' pending approval">'
    +'<h3>'+_escHtml(venue)+'<span>Open &rarr;</span></h3>'
    +'<div class="fa-sum-stats">'
    +'<div><span>Scheduled</span><b>'+faMoney(row.spend)+'</b></div>'
    +'<div class="fa-bud"><span>Budget</span><b>'+faMoney(row.budget)+'</b></div>'
    +'<div class="fa-sum-var'+call.tone+'"><span>'+_escHtml(call.word==='—'?'Variance':call.word)+'</span><b>'+_escHtml(call.text)+'</b></div>'
    +'</div>'
    +'<div class="fa-sum-pend'+(mine.length?' has':'')+'">'+pendTxt+(sub?'<i>'+_escHtml(sub)+'</i>':'')+'</div>'
    +'</button>'
    +(chips?'<div class="fa-sum-chips"><span>By month</span>'+chips+'</div>':'')
    +'</section>';
}
function faSummaryHtml(year, names){
  var totSpend=0, totBud=0, hasBud=false, totMine=0, totAll=0;
  var cards=[];
  FA_VENUES.forEach(function(v){
    var row=faGuestYearTotals(v, year);
    var roster=faRoster(v, year, null);
    var pendingAll=roster.filter(function(item){ return faNeedsApproval(item.r); });
    var mine=faMinePending(roster);
    totSpend+=row.spend;
    if(row.budget!=null){ totBud+=row.budget; hasBud=true; }
    totAll+=pendingAll.length;
    totMine+=mine.length;
    cards.push({v:v, row:row, roster:roster, pendingAll:pendingAll, mine:mine});
  });
  var call=faCall(totSpend, hasBud?totBud:null, 'under');
  var h='<div class="fa-sum-tot"><div><span>All locations · '+year+'</span><b>Summary</b></div>'
    +'<div><span>Scheduled</span><b>'+faMoney(totSpend)+'</b></div>'
    +'<div><span>Budget</span><b>'+faMoney(hasBud?totBud:null)+'</b></div>'
    +'<div class="fa-sum-var'+call.tone+'"><span>'+_escHtml(call.word==='—'?'Variance':call.word)+'</span><b>'+_escHtml(call.text)+'</b></div>'
    +'<div class="fa-sum-pend'+(totMine?' has':'')+'">'+(totMine?'<b>'+totMine+'</b><span>pending approval</span>':'<b class="fa-ok">&#10003;</b><span>'+(totAll?'nothing for you':'all approved')+'</span>')+'</div></div>';
  h+='<div class="fa-sum-grid">';
  cards.forEach(function(c){ h+=faSummaryCardHtml(c.v, year, names, c); });
  return h+'</div>';
}
function faScopeTitle(scope, names){
  if(scope==null||scope==='year'||scope==='total') return 'Full year';
  if(/^q[1-4]$/.test(String(scope))) return 'Q'+String(scope).slice(1);
  if(/^y\d+$/.test(String(scope))) return 'YTD through '+names[+String(scope).slice(1)];
  var mi=+scope;
  return (mi>=0&&mi<=11)?names[mi]:'';
}
function faMonthRow(venue, year, mi){
  var g=faGuestPosition(venue, year, faMm(mi));
  var bottle=faBottlePosition(venue, year, faMm(mi));
  return {spend:g.spend, budget:g.budget, sales:bottle.sales, target:bottle.target, priorGuest:faPriorGuest(venue, year, faMm(mi)), priorBottle:bottle.prior};
}
function renderFinanceApproval(){
  return faWithPass(function(){
  var host=document.getElementById('financeBody');
  if(!host) return;
  initFinanceStatus();
  if(!faCanSeeFinance()){
    host.innerHTML='<div class="fa-empty">Finance Approval is not available for this sign-in.</div>';
    return;
  }
  var venue=faHere();
  var when=faWhen();
  var live=faYearOn(venue, when.year);
  var greg=faGregView();
  var names=(typeof MN_FULL!=='undefined')?MN_FULL:['January','February','March','April','May','June','July','August','September','October','November','December'];
  var sum=faSummaryOn;
  var sub=document.getElementById('pgSub');
  if(sub&&typeof curView!=='undefined'&&curView==='finance'){
    sub.innerHTML=sum?('<span>Summary · '+when.year+'</span>'):('<span>'+_escHtml(venue)+' · '+(when.total?when.year:(names[when.month]+' '+when.year))+'</span>');
  }
  var html='<div class="fa-bar">';
  if(!sum) html+='<button type="button" class="fa-back fa-back-sum" data-fa="summary" title="Back to the Summary">&#8592; Summary</button>';
  if(!sum&&!when.total) html+='<button type="button" class="fa-back" data-fa="total" title="Back to the year">&#8592; Total</button>';
  html+='<label>Location<select onchange="faSetLocation(this.value)">';
  html+='<option value="__summary"'+(sum?' selected':'')+'>Summary</option><optgroup label="Entities">';
  FA_VENUES.forEach(function(v){ html+='<option value="'+_escHtml(v)+'"'+(!sum&&v===venue?' selected':'')+'>'+_escHtml(v)+'</option>'; });
  html+='</optgroup></select></label><label>Year<select onchange="faSetYear(this.value)">';
  [2026,2027].forEach(function(y){ html+='<option'+(y===when.year?' selected':'')+'>'+y+'</option>'; });
  html+='</select></label>';
  if(!sum){
    html+='<label>Month<select onchange="faSetMonth(this.value)">';
    html+='<option value="total"'+(when.total?' selected':'')+'>Total</option>';
    names.forEach(function(name, i){ html+='<option value="'+i+'"'+(!when.total&&i===when.month?' selected':'')+'>'+name+'</option>'; });
    html+='</select></label>';
  }
  if(faCanApproveAll()){
    var allN=faApproveAllCandidates(null,'year').length;
    html+='<button type="button" class="fa-approve-all fa-approve-all-top" data-fa="approveall" data-scope="all"'+(allN?'':' disabled')+' title="Approve every pending night you can decide, at all four locations">&#10003; Approve all pending ('+allN+')</button>';
  }
  html+='</div>';
  var laneNote=RULES_ACTION?' A fee under $5,000 is approved on its own only while the month is within budget. Changing an already-approved night while still within budget does not re-trigger approval; lowering a fee never flags.':'';
  html+='<div class="fa-rule">'+(greg
    ?'Super Owner. You approve a night above $30K, and, when the month is over its Guest DJ budget, any night above 5% of that budget.'
    :'Owner. You approve nights when the month is over budget and the fee is 5% or less of budget (or new bookings within budget above $5K). Super Owner takes nights above $30K, or above 5% of an over-budget month.')+laneNote+'</div>';
  if(!live) html+='<div class="fa-note">Finance approval applies to 2027 performances. 2026 is shown against budget only.</div>';
  if(sum){
    html+=faSummaryHtml(when.year, names);
  }else if(when.total){
    var yearG=faGuestYearTotals(venue, when.year);
    if(live) html+=faPendingHtml(venue, when.year, 'year', 'Full year');
    html+='<div class="fa-fit"><div class="fa-break-hd">Guest DJ · scheduled vs budget · '+when.year+'</div><div class="fa-quarters">';
    for(var q=0;q<4;q++) html+=faQuarterHtml(venue, when.year, q, names);
    html+='</div>'+faTotalBar(when.year+' total', yearG.spend, yearG.budget, true)+'</div>';
  }else{
    var yearRow=faRange(venue, when.year, 0, 11);
    html+=faCardHtml('Budget · full year', yearRow, 'year', 'year');
    html+=faCardHtml(names[when.month], faMonthRow(venue, when.year, when.month), String(when.month), 'month');
    if(live) html+=faPendingHtml(venue, when.year, String(when.month), names[when.month]);
  }
  host.innerHTML=html;
  host.onclick=function(ev){
    var t=ev.target.closest?ev.target.closest('[data-fa],[data-month],[data-status]'):null;
    if(!t||!host.contains(t)) return;
    if(t.getAttribute('data-fa')==='approveall'){
      var allScope=t.getAttribute('data-scope')||'all';
      if(allScope==='all') faApproveAll(null, 'year', 'all locations and months');
      else faApproveAll(t.getAttribute('data-venue'), allScope, t.getAttribute('data-title'));
      return;
    }
    if(t.getAttribute('data-fa')==='summary'){ faOpenSummary(); renderFinanceApproval(); return; }
    if(t.getAttribute('data-fa')==='open'){
      var ov=t.getAttribute('data-venue'), om=t.getAttribute('data-month');
      if(FA_VENUES.indexOf(ov)>=0){
        faSummaryOn=false;
        faVenue=ov;
        faMonth=(om!=null&&om!=='')?+om:null;
        faPendingOn=false;
        if(typeof curV!=='undefined' && curV!==ov){
          curV=ov;
          try{ if(typeof buildVenTabs==='function') buildVenTabs(); if(typeof updateTopbarLogo==='function') updateTopbarLogo(curV); if(typeof buildSidebar==='function') buildSidebar(); }catch(eT){}
        }
        renderFinanceApproval();
      }
      return;
    }
    if(t.getAttribute('data-fa')==='total'){ faSetMonth('total'); return; }
    if(t.getAttribute('data-fa')==='pending'){
      var scope=t.getAttribute('data-scope')||'';
      if(/^\d+$/.test(scope)){ faSetMonth(scope); return; }
      var monthEl=t.closest('[data-month]');
      if(monthEl){ faSetMonth(monthEl.getAttribute('data-month')); return; }
      return;
    }
    if(t.hasAttribute('data-month')){ faSetMonth(t.getAttribute('data-month')); return; }
    if(t.getAttribute('data-fa')==='detail'){ faOpenDetail(t.getAttribute('data-uid')); return; }
    if(t.getAttribute('data-fa')==='ask'){ faOpenQuestion(t.getAttribute('data-uid')); return; }
    if(t.getAttribute('data-status')) faDecide(t.getAttribute('data-uid'), t.getAttribute('data-status'));
  };
  });
}
function faTierMinsHtml(venue, dateStr, fee, bsTarget){
  var priced=(typeof calcTierPricesForShow==='function')?calcTierPricesForShow(venue, dateStr, fee):null;
  var tiers=(priced&&priced.tiers&&priced.tiers.length)?priced.tiers:null;
  var totalRev=0, totalTables=0, cardsHtml='';
  if(tiers){
    cardsHtml='<div class="fa-det-tiers">'+tiers.map(function(t){
      var price=t.suggested!=null?t.suggested:t.minimum;
      var cnt=t.tables?t.tables.length:(t.count||0);
      if(price!=null && isFinite(+price) && cnt>0){ totalRev+=(+price)*cnt; totalTables+=cnt; }
      return '<div class="fa-det-tier" style="border-left:3px solid '+(t.color||'#0b2e40')+'">'
        +'<div class="fa-det-tname">'+_escHtml(t.name||'')+'</div>'
        +'<div class="fa-det-tprice">'+(price!=null?$k(price):'—')+'<span>/ table</span></div>'
        +'<div class="fa-det-tmeta">'+(cnt?cnt+' tables':'')+'</div>'
        +'</div>';
    }).join('')+'</div>';
  }else{
    var fp=(typeof getVipFloorPlan==='function')?getVipFloorPlan(venue, dateStr):null;
    if(fp && fp.tiers && fp.tiers.length){
      var scale=(bsTarget>0 && fp.baseBs>0)?(bsTarget/fp.baseBs):1;
      cardsHtml='<div class="fa-det-tiers">'+fp.tiers.map(function(t){
        var price=t.min?Math.round(t.min*scale/100)*100:null;
        var cnt=+(t.tables||0);
        if(price!=null && isFinite(+price) && cnt>0){ totalRev+=(+price)*cnt; totalTables+=cnt; }
        return '<div class="fa-det-tier">'
          +'<div class="fa-det-tname">'+_escHtml(t.name||t.tier||'')+'</div>'
          +'<div class="fa-det-tprice">'+(price!=null?$k(price):'—')+'<span>/ table</span></div>'
          +'<div class="fa-det-tmeta">'+(cnt?cnt+' tables':'')+'</div>'
          +'</div>';
      }).join('')+'</div>';
    }
  }
  if(!cardsHtml) return '<div class="fa-none">No floor plan table minimums available for this location/date.</div>';
  var totBar='';
  if(totalRev>0){
    totBar='<div class="fa-det-tbl-tot">'
      +'<span>BS Target from tables'+(totalTables?' ('+totalTables+' tables)':'')+'</span>'
      +'<b>'+$k(totalRev)+'</b>'
      +'</div>';
  }
  return cardsHtml+totBar;
}
function faAuditSummaryHtml(uid, ds, show){
  var list=(typeof showHistMergedList==='function')?showHistMergedList(uid, ds):[];
  var fmtAt=function(at){
    if(typeof _acctFmtAt==='function') return _acctFmtAt(at);
    if(!at) return '';
    try{
      var d=new Date(at);
      if(!isNaN(d.getTime())) return d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+' at '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
    }catch(e){}
    return String(at||'');
  };
  var valOr=function(v){ return (v!=null&&String(v).trim())?String(v).trim():'Not set'; };
  var curDjName=String((show&&show.dj)||'').trim();
  var clauseHtml=function(e, hasDjInBatch){
    var f=String(e.field||'Change');
    var from=valOr(e.from), to=valOr(e.to);
    if(f==='DJ'){
      return '<span class="fa-det-em">changed the DJ from '+_escHtml(from)+' to '+_escHtml(to)+'</span>';
    }
    if(f==='Fee'){
      var forDj=(!hasDjInBatch && curDjName)?(' for '+_escHtml(curDjName)):'';
      return '<span class="fa-det-em">changed the DJ fee'+forDj+' from '+_escHtml(from)+' to '+_escHtml(to)+'</span>';
    }
    return 'updated '+_escHtml(f)+' from '+_escHtml(from)+' to '+_escHtml(to);
  };
  var notes=[], seenNote={};
  var pushNote=function(txt, meta){
    var s=String(txt||'').trim();
    if(!s) return;
    var k=s.toLowerCase();
    if(seenNote[k]) return;
    seenNote[k]=1;
    notes.push({text:s, meta:meta||''});
  };
  list.forEach(function(e){
    if(e && e.note) pushNote(e.note, (e.by?e.by:'')+(e.at?(e.by?' · ':'')+fmtAt(e.at):''));
  });
  if(show && show.note) pushNote(show.note, 'Show note');

  var keyList=list.filter(function(e){ return e && (e.field==='DJ'||e.field==='Fee'); });
  var src=keyList.length?keyList:list;

  var summary='';
  if(!src.length){
    summary='<div class="fa-det-sum-txt">No edits recorded yet for this performance.</div>';
  }else{
    var takeBatch=function(arr){
      var first=arr[0];
      var firstT=first.at?new Date(first.at).getTime():0;
      var batch=[first], rest=[];
      for(var i=1;i<arr.length;i++){
        var e=arr[i];
        var t=e.at?new Date(e.at).getTime():0;
        if(e.by===first.by && Math.abs(firstT-t)<=120000) batch.push(e);
        else rest.push(e);
      }
      /* Always show DJ Name change before DJ Fee change when both happened together. */
      batch.sort(function(a,b){
        var r=function(x){ return x.field==='DJ'?0:(x.field==='Fee'?1:2); };
        return r(a)-r(b);
      });
      return {batch:batch, rest:rest};
    };
    var joinClauses=function(arr){
      var hasDj=arr.some(function(x){ return x.field==='DJ'; });
      var parts=arr.map(function(x){ return clauseHtml(x, hasDj); });
      if(parts.length===1) return parts[0];
      return parts.slice(0,-1).join(', ')+' and '+parts[parts.length-1];
    };
    var b1=takeBatch(src);
    var first=b1.batch[0];
    var reason=b1.batch.map(function(e){ return e.reason||''; }).filter(Boolean)[0]||'';
    var who1=first.by?_escHtml(first.by):'Someone';
    var when1=fmtAt(first.at);
    var s1=(when1?'On <b>'+_escHtml(when1)+'</b>, ':'')+'<b>'+who1+'</b> '+joinClauses(b1.batch)
      +(reason?' (Reason: <b>'+_escHtml(reason)+'</b>)':'')+'.';
    var s2='';
    if(b1.rest.length){
      var b2=takeBatch(b1.rest);
      var prev=b2.batch[0];
      var who2=prev.by?_escHtml(prev.by):'Someone';
      var when2=fmtAt(prev.at);
      var reason2=b2.batch.map(function(e){ return e.reason||''; }).filter(Boolean)[0]||'';
      s2=' Previously'+(when2?' on <b>'+_escHtml(when2)+'</b>':'')+', <b>'+who2+'</b> '+joinClauses(b2.batch)
        +(reason2?' (Reason: <b>'+_escHtml(reason2)+'</b>)':'')+'.';
    }
    summary='<div class="fa-det-sum-txt">'+s1+s2+'</div>';
  }
  var notesHtml='';
  if(notes.length){
    notesHtml='<div class="fa-det-notes">'
      +'<div class="fa-det-notes-hd">Notes</div>'
      +notes.map(function(n){
        return '<div class="fa-det-note-item">'+_escHtml(n.text)+(n.meta?' <span>— '+_escHtml(n.meta)+'</span>':'')+'</div>';
      }).join('')
      +'</div>';
  }
  var fullLog='';
  if(list.length && typeof showHistRowsHtml==='function'){
    fullLog='<details class="fa-det-more"><summary>View full history ('+list.length+')</summary>'
      +'<div class="fa-chg-audit-list" style="margin-top:6px">'+showHistRowsHtml(uid, ds)+'</div></details>';
  }
  return summary+notesHtml+fullLog;
}
function faOpenDetail(uid){
  var show=faFindShow(uid);
  if(!show) return;
  var old=document.getElementById('faDetModal');
  if(old) old.remove();
  var venue=show.v||show.venue||'';
  var when=faDayLong(show.d);
  var dj=String(show.dj||'').trim()||'TBD';
  var fee=faFee(show);
  var tgt=(typeof showTargets==='function')?showTargets(show):{};
  var bsT=tgt&&tgt.bs_m!=null&&isFinite(+tgt.bs_m)?+tgt.bs_m:null;
  var roiT=tgt&&tgt.roi_t!=null&&isFinite(+tgt.roi_t)?+tgt.roi_t:(bsT&&fee>0?bsT/fee:null);
  var py=(typeof resolvePyFields==='function')?resolvePyFields(venue, show.d):null;
  var pyFee=py&&py.py_fee!=null&&isFinite(+py.py_fee)?+py.py_fee:null;
  var pyBs=py&&py.py_bs_a!=null&&isFinite(+py.py_bs_a)?+py.py_bs_a:null;
  var pyRoi=(pyFee>0&&pyBs!=null)?pyBs/pyFee:(py&&py.py_roi_a!=null?+py.py_roi_a:null);
  var canDec=faCanDecide(show);
  var canAsk=financeCanApprove();
  var actBtns='';
  if(canDec){
    actBtns+='<button type="button" class="fa-det-btn fa-det-approve">&#10003; Approve</button>'
      +'<button type="button" class="fa-det-btn fa-det-decline">&#10007; Decline</button>';
  }
  if(canAsk){
    actBtns+='<button type="button" class="fa-det-btn fa-det-ask">? Ask question</button>';
  }
  var back=document.createElement('div');
  back.id='faDetModal';
  back.className='fa-ask-back';
  back.innerHTML='<div class="fa-ask-card fa-det-card" role="dialog">'
    +'<div class="fa-det-hd"><div><div class="fa-ask-kicker">Performance Details</div><h3>'+_escHtml(dj)+'</h3>'
    +'<div class="fa-ask-show">'+_escHtml(when)+(venue?' · '+_escHtml(venue):'')+'</div></div>'
    +'<button type="button" class="fa-ask-cancel fa-det-x">&#10005;</button></div>'
    +'<div class="fa-det-grid">'
      +'<div class="fa-det-box"><div class="fa-det-sec">This year target</div>'
        +'<div class="fa-det-row"><span>DJ Fee</span><b>'+(fee>0?$k(fee):'—')+'</b></div>'
        +'<div class="fa-det-row"><span>BS Target</span><b>'+(bsT!=null?$k(bsT):'—')+'</b></div>'
        +'<div class="fa-det-row"><span>ROI Target</span><b>'+(roiT!=null?faRx(roiT):'—')+'</b></div>'
      +'</div>'
      +'<div class="fa-det-box"><div class="fa-det-sec">Last year performance</div>'
        +(py&&(py.py_dj||pyBs!=null||pyFee!=null)
          ?'<div class="fa-det-row"><span>Artist</span><b>'+_escHtml(String(py.py_dj||'—'))+'</b></div>'
           +'<div class="fa-det-row"><span>Fee</span><b>'+(pyFee!=null?$k(pyFee):'—')+'</b></div>'
           +'<div class="fa-det-row"><span>BS Actual</span><b>'+(pyBs!=null?$k(pyBs):'—')+'</b></div>'
           +'<div class="fa-det-row"><span>ROI Actual</span><b>'+(pyRoi!=null?faRx(pyRoi):'—')+'</b></div>'
          :'<div class="fa-none">No performance on this weekday last year.</div>')
      +'</div>'
    +'</div>'
    +'<div class="fa-det-sec" style="margin-top:14px">Price per table to reach minimum</div>'
    +faTierMinsHtml(venue, show.d, fee, bsT)
    +'<div class="fa-det-sec" style="margin-top:16px">Audit trail</div>'
    +faAuditSummaryHtml(uid, show.d, show)
    +'<div class="fa-det-foot">'
      +'<div class="fa-det-acts">'+actBtns+'</div>'
      +'<button type="button" class="fa-ask-send fa-det-close">Close</button>'
    +'</div>'
    +'</div>';
  document.body.appendChild(back);
  function close(){ if(back.parentNode) back.remove(); }
  back.addEventListener('click', function(ev){ if(ev.target===back) close(); });
  back.querySelector('.fa-det-x').onclick=close;
  back.querySelector('.fa-det-close').onclick=close;
  var bApp=back.querySelector('.fa-det-approve');
  if(bApp) bApp.onclick=function(){ close(); faDecide(uid, 'Finance Approved'); };
  var bDec=back.querySelector('.fa-det-decline');
  if(bDec) bDec.onclick=function(){ close(); faDecide(uid, 'Finance declined'); };
  var bAsk=back.querySelector('.fa-det-ask');
  if(bAsk) bAsk.onclick=function(){ close(); faOpenQuestion(uid); };
}
function faArtisticEmails(){
  var people=(typeof signInPeople==='function')?signInPeople():[];
  var out=[], seen={};
  people.forEach(function(p){
    if(!p||!p.email) return;
    var role=(typeof signInRole==='function')?signInRole(p.email):'';
    if(role!=='operator') return;
    var email=String(p.email).toLowerCase();
    if(seen[email]) return;
    seen[email]=1;
    out.push(email);
  });
  return out;
}
function faAskNames(emails){
  return (emails||[]).map(function(email){
    return (typeof signInName==='function' && signInName(email))||email.split('@')[0];
  });
}
function faOpenQuestion(uid){
  var show=faFindShow(uid);
  if(!show||!financeCanApprove()) return;
  var old=document.getElementById('faAsk');
  if(old) old.remove();
  var emails=faArtisticEmails();
  var names=faAskNames(emails);
  var venue=show.v||show.venue||'';
  var when=(typeof faDayLong==='function')?faDayLong(show.d):(show.d||'');
  var dj=String(show.dj||'').trim()||'TBD';
  var fee=faFee(show);
  var back=document.createElement('div');
  back.id='faAsk';
  back.className='fa-ask-back';
  back.innerHTML='<div class="fa-ask-card" role="dialog" aria-labelledby="faAskTitle">'
    +'<div class="fa-ask-kicker">Finance Approval</div>'
    +'<h3 id="faAskTitle">Question this booking</h3>'
    +'<div class="fa-ask-show"><b>'+_escHtml(dj)+'</b> · '+_escHtml(when)+(venue?' · '+_escHtml(venue):'')+(fee>0?' · fee '+$k(fee):'')+'</div>'
    +'<textarea id="faAskText" placeholder="What should Artistic look at?" maxlength="700"></textarea>'
    +'<div class="fa-ask-to">This goes to the Artistic Department inbox'+(names.length?': '+_escHtml(names.join(', '))+'.':'.')+'</div>'
    +'<div class="fa-ask-err" id="faAskErr"></div>'
    +'<div class="fa-ask-row"><button type="button" class="fa-ask-cancel">Cancel</button>'
    +'<button type="button" class="fa-ask-send" disabled>Send question</button></div>'
    +'</div>';
  document.body.appendChild(back);
  var text=back.querySelector('#faAskText');
  var send=back.querySelector('.fa-ask-send');
  var err=back.querySelector('#faAskErr');
  function close(){ if(back.parentNode) back.remove(); }
  back.addEventListener('click', function(ev){ if(ev.target===back) close(); });
  back.querySelector('.fa-ask-cancel').onclick=close;
  text.addEventListener('input', function(){ send.disabled=!String(text.value||'').trim(); err.textContent=''; });
  text.addEventListener('keydown', function(ev){ if(ev.key==='Escape') close(); });
  send.onclick=function(){
    var msg=String(text.value||'').trim();
    if(!msg){ err.textContent='Write the question first.'; return; }
    if(!emails.length){ err.textContent='No one in Artistic is set up to receive this.'; return; }
    if(!window._fbDb){ err.textContent='Inbox is not connected yet. Try again in a moment.'; return; }
    var me=(typeof inboxMyEmail==='function')?inboxMyEmail():financeSignedInEmail();
    var who=(typeof inboxAuthorName==='function')?inboxAuthorName():(me||'Someone');
    var sent=0;
    emails.forEach(function(email){
      if(email===String(me||'').toLowerCase()) return;
      var rec={
        fromName:who, fromEmail:me||'', at:new Date().toISOString(),
        kind:'Finance question', view:'calendar',
        venue:venue, date:show.d||'', dj:dj, text:msg.slice(0,700), read:false
      };
      window._fbDb.ref('rdg/inbox/'+((typeof inboxKeyFor==='function')?inboxKeyFor(email):email.replace(/[^a-z0-9]/g,'_'))).push(rec);
      sent++;
    });
    if(!sent){ err.textContent='No one in Artistic is set up to receive this.'; return; }
    back.querySelector('.fa-ask-card').innerHTML='<div class="fa-ask-kicker">Sent</div><h3>Question sent</h3>'
      +'<div class="fa-ask-show">'+_escHtml(who)+' asked Artistic about <b>'+_escHtml(dj)+'</b>. It is in the inbox for '
      +_escHtml(names.join(', '))+'. </div>'
      +'<div class="fa-ask-row"><button type="button" class="fa-ask-send">Done</button></div>';
    back.querySelector('.fa-ask-send').onclick=close;
  };
  setTimeout(function(){ try{ text.focus(); }catch(e){} }, 30);
}
function initFinanceStatus(){
  if(window._financeStatusOn || !window._fbDb) return;
  window._financeStatusOn=true;
  window._fbDb.ref('rdg/financeStatus').on('value', function(snap){
    FINANCE_STATUS=snap.val()||{};
    window._financeSnapReady=true;
    if(typeof faReleaseAutoApproved==='function') faReleaseAutoApproved();
    if(typeof faApproveExistingDj==='function') faApproveExistingDj();
    faRefreshViews();
  });
}
(function faWaitForDb(tries){
  try{ initFinanceStatus(); }catch(e){}
  if(!window._financeStatusOn && tries<120) setTimeout(function(){ faWaitForDb(tries+1); }, 500);
})(0);
/* Sidebar is built during boot, before this file loads. Rebuild so the approvers keep the item. */
try{ if(typeof buildSidebar==='function') buildSidebar(); }catch(eSb){}
/* An email link to Finance Approval could not open until this file was ready. */
try{ if(typeof rdgApplyDeepLink==='function') rdgApplyDeepLink(); }catch(eDl){}
