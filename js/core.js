/* Opens the page named in the link (?view=, ?venue=, and for Finance Approval ?year= and ?month=).
   Runs at start and again right after sign-in, because a signed-out visitor cannot open some pages yet.
   It only counts as done once the page really opened. */
function rdgApplyDeepLink(){
  if(window._rdgDeepDone) return;
  var q;
  try{ q=new URLSearchParams(location.search||''); }catch(eU){ window._rdgDeepDone=true; return; }
  var view=q.get('view');
  if(!view){ window._rdgDeepDone=true; return; }
  var venue=q.get('venue'), year=q.get('year'), month=q.get('month');
  /* Finance Approval loads after the first paint. Wait for it (it calls this again when ready). */
  if(view==='finance' && typeof unlockFinance!=='function') return;
  if(venue){
    curV=venue;
    if(typeof buildVenTabs==='function') buildVenTabs();
    if(typeof updateTopbarLogo==='function') updateTopbarLogo(curV);
    if(typeof buildSidebar==='function') buildSidebar();
  }
  if(view==='finance'){
    if(venue && typeof FA_VENUES!=='undefined' && FA_VENUES.indexOf(venue)>=0){ faVenue=venue; faSummaryOn=false; }
    else if(typeof faOpenSummary==='function') faOpenSummary();
    if(year && (+year===2026 || +year===2027)) faYear=+year;
    if(month!=null && month!==''){
      faMonth=(month==='total')?null:(+month>=0 && +month<=11?+month:null);
    }
    faPendingOn=false;
  }
  window._faKeepView=!!(view==='finance' && venue);
  if(typeof setView==='function') setView(view);
  window._faKeepView=false;
  if(curView===view){
    window._rdgDeepDone=true;
    /* Same view, but a signed-out first paint may have been blocked from the data. Paint again once. */
    if(view==='finance' && typeof renderFinanceApproval==='function') setTimeout(function(){ try{ if(curView==='finance') renderFinanceApproval(); }catch(eR){} }, 1200);
  }
}

function boot() {
  normalizeKnownAccents();
  loadSavedRules();
  loadSavedVenueRules();
  loadSavedRoiSpecialEvents();
  loadSavedRoiFloorPlans();
  ensureDefaultRoiFloorPlans();
recalcAllSchedTargets(); /* boot */
  loadSavedMonthlyBudget();
  IDX = buildIdx(SCHED);
  /* Start on today's fiscal period so every venue/year lands on a real week strip */
  try{
    var _bootNow=fiscalInfoForDate(TODAY);
    curYr=_bootNow.year; curM=_bootNow.monthIndex;
  }catch(eBoot){ curYr=2026; curM=0; }
  buildSidebar();
  buildVenTabs();
  buildYrPills();
  /* Show calendar chrome before layout pass — initLayoutMode calls go()/renderCal. */
  setView('calendar');
  initLayoutMode();
  initPresence();
  try{ if(typeof window._schedSelfHeal==='function') window._schedSelfHeal(); }catch(eHeal){}
  /* Deep links from emails: ?view=forecast&venue=... or ?view=finance&venue=...&year=2027&month=3 */
  try{ rdgApplyDeepLink(); }catch(eQ){}
  /* If a script error left the calendar hidden or empty, recover once. */
  setTimeout(function(){
    if(curView!=='calendar') return;
    var root=document.getElementById('view-calendar');
    var body=document.getElementById('calBody');
    if(root && !root.classList.contains('view-on') && typeof setView==='function') setView('calendar');
    if(body && !String(body.innerHTML||'').trim() && typeof renderCal==='function') renderCal();
  }, 400);
  refreshUndoUI();
}

/*    Sidebar                                                      */
function signInIsApUser(){
  return typeof signInRole==='function' && signInRole(typeof signInCurrentEmail==='function'?signInCurrentEmail():'')==='ao';
}
function buildSidebar() {
  var html = '';
  function section(label, items){
    html += '<div class="sb-section-lbl">'+label+'</div>';
    items.forEach(function(b){
      html += '<button class="sb-btn" data-view="'+b.id+'" onclick="setView(\''+b.id+'\')">'
            + '<span class="sb-ic">'+b.ic+'</span>'+b.lb+(b.bd||'')+'</button>';
    });
  }
  var inboxItem={id:'inbox', ic:'&#9993;', lb:'Inbox', bd:(typeof inboxBadgeHtml==='function'?inboxBadgeHtml():'')};
  if(signInIsApUser()){
    section('Calendar', [
      {id:'resident', ic:'&#9783;', lb:'Resident DJ Calendar'}
    ]);
    section('Finance', [
      {id:'accounting', ic:'&#9998;', lb:'Accounting'}
    ]);
    if(typeof signInSettingsAlways==='function' && signInSettingsAlways()){
      section('Admin', [
        {id:'system', ic:'&#9881;', lb:'Settings'}
      ]);
    }
    section('Inbox', [inboxItem]);
    document.getElementById('sidebar').innerHTML = html;
    return;
  }
  section('Calendar', [
    {id:'calendar',   ic:'&#9783;',  lb:'Guest DJ Calendar'},
    {id:'resident',   ic:'&#9783;',  lb:'Resident DJ Calendar'}
  ]);
  section('Reporting', [
    {id:'leaderboard', ic:'&#9650;',  lb:'ROI Ranking'},
    {id:'vip',         ic:'&#9889;',  lb:'Weekly Flash'},
    {id:'forecast',    ic:'&#9650;',  lb:'Forecast'},
    {id:'data',        ic:'&#9776;',  lb:'DATA'}
  ]);
  var financeItems=[
    {id:'budget',     ic:'&#36;',    lb:'Budget'},
    {id:'accounting', ic:'&#9998;',  lb:'Accounting'}
  ];
  var canFin=(typeof faCanSeeFinance==='function')?faCanSeeFinance():(typeof financeCanApprove==='function'&&financeCanApprove());
  if(canFin){
    financeItems.push({id:'finance', ic:'&#10003;', lb:'Finance Approval'});
  }
  section('Finance', financeItems);
  var adminItems=[
    {id:'roi-rules', ic:'&#127919;', lb:'Venue ROI Rules'}
  ];
  if(typeof signInCanOpenSettings==='function' && signInCanOpenSettings()){
    adminItems.push({id:'system', ic:'&#9881;', lb:'Settings'});
  }
  section('Admin', adminItems);
  section('Inbox', [inboxItem]);
  document.getElementById('sidebar').innerHTML = html;
}

function selVenue(v) {
  closeMobileNav();
  curV = v;
  if(curView==='accounting' && !isAccountingOnlyVenue(v)) curAcctV = v;
  /* month/year untouched on purpose   only venue-scoped data changes */
  updateTopbarLogo(curV);
  buildVenTabs();
  buildSidebar();
  go();
  /* Re-render venue-driven tabs if active */
  if(curView==='vip')      renderVIP();
  if(curView==='forecast') renderForecast();
  if(curView==='finance' && typeof faFollowVenueTab==='function') faFollowVenueTab(v);
  if(curView==='basel' && typeof renderBaselTracker==='function') renderBaselTracker();
  if(curView==='nye' && typeof renderNyeTracker==='function') renderNyeTracker();
  if(curView==='system')   renderSystem();
  if(curView==='ebitda')   renderEbitdaAccess();
}

/*    Venue tabs                                                  */
function toggleCtxPick(id){
  var el=document.getElementById(id);
  if(!el) return;
  var willOpen=!el.classList.contains('open');
  document.querySelectorAll('.ctx-pick.open').forEach(function(n){ if(n!==el) n.classList.remove('open'); });
  el.classList.toggle('open', willOpen);
}
function closeCtxPicks(){
  document.querySelectorAll('.ctx-pick.open').forEach(function(n){ n.classList.remove('open'); });
}
function buildVenTabs() {
  var venues = listActiveVenues();
  var html=venues.map(function(v){
    var c=venueColor(v);
    var on=v===curV;
    var style=on?('background:'+c.a+';border-color:'+c.a+';color:#fff'):('border-left:3px solid '+c.a);
    return '<button type="button" class="ven-tab'+(on?' on':'')+'" data-v="'+v+'" style="'+style+'" onclick="selVenue(\''+v+'\')">'+v+'</button>';
  }).join('');
  var el=document.getElementById('venTabs');
  el.innerHTML = html;
  el.classList.remove('ctx-pick','open');
}

/*    Year pills                                                 */
function buildYrPills() {
  var yrs=[2025,2026,2027];
  var html=yrs.map(function(y){
    return '<button type="button" class="yr-pill'+(y===curYr?' on':'')+'" onclick="selYr('+y+')">'+y+'</button>';
  }).join('');
  var host=document.getElementById('yrPills');
  host.innerHTML = html;
  host.classList.remove('ctx-pick','open');
}

function placeYearControl(){
  var pills=document.getElementById('yrPills');
  var when=document.getElementById('calWhen');
  var month=document.getElementById('monthSlider');
  var top=document.querySelector('.topbar-controls');
  var onCal=typeof curView!=='undefined' && curView==='calendar' && when;
  if(onCal){
    if(pills && pills.parentNode!==when){
      if(month && month.parentNode===when && month.nextSibling) when.insertBefore(pills, month.nextSibling);
      else when.appendChild(pills);
    }
  } else if(top && pills && pills.parentNode!==top){
    top.appendChild(pills);
  }
}
function selYr(yr) {
  curYr = yr;
  /* venue untouched on purpose   only year-scoped data changes */
  buildYrPills();
  go();
}

/*    View router                                                 */
var _budgetInited = false;
function setView(v) {
  if(v==='summary') v='data'; /* the Bottle Service Monthly Summary became DATA */
  if(v==='system' && !unlockSanity()) return;
  if(v==='finance' && !unlockFinance()){
    if(curView==='finance'){ curView=''; setView('calendar'); }
    return;
  }
  if(v==='ebitda' && !unlockEbitdaAccess()) return;
  if(v==='access' && (typeof signInIsOwner!=='function' || !signInIsOwner())) return;
  closeMobileNav();
  /* Finance Approval opens on its Summary, unless an email link named a location. */
  if(v==='finance' && curView!=='finance' && !window._faKeepView && typeof faOpenSummary==='function') faOpenSummary();
  if(signInIsApUser() && v!=='resident' && v!=='accounting' && v!=='inbox' && !(v==='system' && typeof signInSettingsAlways==='function' && signInSettingsAlways())) v='resident';
  curView = v;
  placeYearControl();
  document.body.classList.toggle('res-view', v==='resident');
  document.body.classList.toggle('on-cal', v==='calendar');
  try{
    if(_presenceRef) _presenceRef.update({view:v,lastSeen:firebase.database.ServerValue.TIMESTAMP});
  }catch(ePresence){}
  ['calendar','resident','data','allshows','mrecap','leaderboard','budget','rolling','accounting','vip','forecast','basel','nye','roi-rules','finance','system','ebitda','3d','access','inbox'].forEach(function(id){
    var el = document.getElementById('view-'+id);
    if (!el) return;
    var on = id===v;
    el.style.display = on ? '' : 'none';
    el.classList.toggle('view-on', on);
  });
  var mainEl = document.querySelector('.main');
  if (mainEl) mainEl.classList.toggle('cal-mode', v==='calendar' || v==='accounting');
  document.querySelectorAll('.sb-btn[data-view]').forEach(function(b){b.classList.toggle('on', b.dataset.view===v);});
  if (v === 'resident') {
    clearGlobalCalChrome();
    var resSub=document.getElementById('pgSub');
    if(resSub) resSub.innerHTML='<span>Resident DJ</span>';
    if(typeof renderResidentCalendar==='function') renderResidentCalendar();
    return;
  }
  if (v === 'budget') {
    clearGlobalCalChrome();
    bgtVenue = curV; bgtYear = curYr; bgtMonth = null;
    if (!_budgetInited) { initBudget(); _budgetInited = true; }
    else {
      renderBudget();
    }
    return;
  }
  if (v === 'mrecap') {
    clearGlobalCalChrome();
    if(typeof mrRenderPage==='function') mrRenderPage();
    return;
  }
  if (v === 'rolling') {
    clearGlobalCalChrome();
    var rollSub=document.getElementById('pgSub');
    if(rollSub) rollSub.innerHTML='<span>Weekly Meeting</span>';
    if(typeof renderBookingPlan==='function') renderBookingPlan();
    return;
  }
  if (v === 'accounting') {
    acctM = curM;
    if(!isAccountingOnlyVenue(curV)) curAcctV = curV;
    renderAccounting();
    return;
  }
  if (v === 'vip') {
    renderVIP();
    return;
  }
  if (v === 'forecast') {
    renderForecast();
    return;
  }
  if (v === 'inbox') {
    clearGlobalCalChrome();
    if(typeof renderInbox==='function') renderInbox();
    return;
  }
  if (v === 'access') {
    clearGlobalCalChrome();
    var accSub=document.getElementById('pgSub');
    if(accSub) accSub.innerHTML='<span>Who can sign in</span>';
    if(typeof renderAccess==='function') renderAccess();
    return;
  }
  if (v === 'basel') {
    clearGlobalCalChrome();
    if(typeof renderBaselTracker==='function') renderBaselTracker();
    return;
  }
  if (v === 'nye') {
    clearGlobalCalChrome();
    if(typeof renderNyeTracker==='function') renderNyeTracker();
    return;
  }
  if (v === 'roi-rules') {
    clearGlobalCalChrome();
    document.getElementById('pgSub').innerHTML = '<span>Venue ROI Rules · BS targets, table mins, special days</span>';
    if(typeof renderRoiRulesPage==='function') renderRoiRulesPage();
    return;
  }
  if (v === 'finance') {
    clearGlobalCalChrome();
    document.getElementById('pgSub').innerHTML = '<span>Finance Approval</span>';
    if(typeof renderFinanceApproval==='function') renderFinanceApproval();
    return;
  }
  if (v === 'system') {
    renderSystem();
    return;
  }
  if (v === 'ebitda') {
    clearGlobalCalChrome();
    renderEbitdaAccess();
    return;
  }
  if (v === '3d') {
    clearGlobalCalChrome();
    var vipPopup=document.getElementById('vipPopup');
    if(vipPopup) vipPopup.remove();
    render3dView();
    return;
  }
  go();
}

/* Standalone 3D floor plan — raw venue GLB via Google <model-viewer>
   (no FourVenues booking website / event carousel).
   Casa Neos Beach Club: Aug 1–Oct 4 uses rooftop.glb (summer rooftop experience);
   otherwise model2.glb (regular beach club).
   Casa Neos Lounge: Sep 25–30 uses the After Dark remodel; from Oct 1, 2026 the
   new lounge floor (model-new.glb v4) replaces it.
   Dated drops in ROI_FLOOR_PLANS (Venue ROI Rules → 3D Floor plans) override built-ins. */
var FV_CNBC_SUMMER_GLB = 'https://fvwebs-storage.fourvenues.com/casa-neos/rooftop.glb?v=1';
var FV_CNL_NEW_GLB = 'https://fvwebs-storage.fourvenues.com/casa-neos/lounge/model-new.glb?v=1';
var FV_CNL_OCT_GLB = 'https://fvwebs-storage.fourvenues.com/casa-neos/lounge/model-new.glb?v=4';
var FV_CNBC_NEW_GLB = 'https://fvwebs-storage.fourvenues.com/casa-neos/new.glb?v=7';
var FV_CNBC_OCT17_GLB = 'https://fvwebs-storage.fourvenues.com/casa-neos/new.glb?v=8';
var FV_CNBC_DEC2026_GLB = 'https://fvwebs-storage.fourvenues.com/casa-neos/new.glb?v=10';
var FV_CNBC_BASEL_GLB = 'https://fvwebs-storage.fourvenues.com/casa-neos/neos-big.glb?v=7';
/* Live casa-neos.com Beach Club rates for Art Basel only. Other dates stay on the current waterfront plan. */
var FV_CNBC_BASEL_NIGHT_MINS = {
  '2026-12-04':{RESERVE:10000,ESSENTIAL:12000,SIGNATURE:13000,PREMIER:16500,SLIP:10000,GRAND:45000,SELECT:11000},
  '2026-12-05':{RESERVE:10000,ESSENTIAL:14000,SIGNATURE:18000,PREMIER:20000,SLIP:10000,GRAND:50000,SELECT:13000},
  '2026-12-06':{RESERVE:10000,ESSENTIAL:16000,SIGNATURE:17000,PREMIER:20000,SLIP:10000,GRAND:45000,SELECT:15000}
};
var FV_3D_MODELS = [
  {key:'mila-lounge', venue:'MILA Lounge', label:'MILA Lounge', orbit:'45deg 60deg 72%', url:'https://fvwebs-storage.fourvenues.com/mila-lounge/model.glb?v=1'},
  {key:'casa-neos-lounge', venue:'Casa Neos Lounge', label:'Casa Neos Lounge', orbit:'45deg 60deg 86%', url:'https://fvwebs-storage.fourvenues.com/casa-neos/lounge/model.glb?v=3', newOrbit:'40deg 65deg 95%'},
  {key:'casa-neos-beach-club', venue:'Casa Neos Beach Club', label:'Casa Neos Beach Club', orbit:'45deg 60deg 110%', url:'https://fvwebs-storage.fourvenues.com/casa-neos/model2.glb?v=1', summerOrbit:'55deg 65deg 125%', fallOrbit:'50deg 62deg 115%', baselOrbit:'48deg 62deg 130%'}
];
/* Named plan presets selectable from Venue ROI Rules → 3D Floor plans.
   Starts = the first operational date for that plan (waterfront starts after rooftop methodology ends). */
var FV_3D_PLAN_PRESETS = {
  'mila-lounge':{label:'MILA Lounge (default)', modelKey:'mila-lounge', tableKey:'mila-lounge'},
  'casa-neos-lounge':{label:'CN Lounge — classic', modelKey:'casa-neos-lounge', tableKey:'casa-neos-lounge'},
  'casa-neos-lounge-new':{label:'CN Lounge — remodel (Sep 25–30)', modelKey:'casa-neos-lounge', tableKey:'casa-neos-lounge-new', modelUrl:FV_CNL_NEW_GLB, badge:'After Dark remodel', badgeColor:'#7c3aed'},
  'casa-neos-lounge-oct':{label:'CN Lounge — Oct 1 floor', modelKey:'casa-neos-lounge', tableKey:'casa-neos-lounge-oct', modelUrl:FV_CNL_OCT_GLB, badge:'Oct 1 floor', badgeColor:'#b45309', sourceUrl:'https://music.casa-neos.com/?id=eecm873j20dmwd5vudloxpzobo62oh17'},
  'casa-neos-beach-club':{label:'CNBC — regular beach club', modelKey:'casa-neos-beach-club', tableKey:'casa-neos-beach-club'},
  'casa-neos-beach-club-summer':{label:'CNBC — Sunset Rituals rooftop', modelKey:'casa-neos-beach-club', tableKey:'casa-neos-beach-club-summer', modelUrl:FV_CNBC_SUMMER_GLB, badge:'Sunset Rituals · Summer rooftop', badgeColor:'#0f766e'},
  'casa-neos-beach-club-new':{label:'CNBC — Sunset Rituals waterfront (Oct 5, 2026+)', modelKey:'casa-neos-beach-club', tableKey:'casa-neos-beach-club-new', modelUrl:FV_CNBC_NEW_GLB, badge:'Sunset Rituals · Waterfront + slips', badgeColor:'#c2410c', sourceUrl:'https://beachclub.casa-neos.com/'},
  'casa-neos-beach-club-oct17':{label:'Casa Neos Beach Club', modelKey:'casa-neos-beach-club', tableKey:'casa-neos-beach-club-oct17', modelUrl:FV_CNBC_OCT17_GLB, badge:'Casa Neos Beach Club', badgeColor:'#c2410c', sourceUrl:'https://beachclub.casa-neos.com/'},
  'casa-neos-beach-club-dec2026':{label:'CASA NEOS BC DECEMBER', modelKey:'casa-neos-beach-club', tableKey:'casa-neos-beach-club-dec2026', modelUrl:FV_CNBC_DEC2026_GLB, badge:'CASA NEOS BC DECEMBER', badgeColor:'#c2410c', sourceUrl:'https://www.casa-neos.com/casaneos-beach-club'},
  'casa-neos-beach-club-basel':{label:'Casa Neos Parcel', modelKey:'casa-neos-beach-club', tableKey:'casa-neos-beach-club-basel', modelUrl:FV_CNBC_BASEL_GLB, badge:'Casa Neos Parcel', badgeColor:'#b45309', sourceUrl:'https://www.casa-neos.com/casaneos-beach-club'}
};
/* Fixed booking-site URLs. Refresh scrapes these (same link every time → BOOK YOUR TABLE → 3D plan). */
var FV_3D_BOOKING_SOURCES = {
  'Casa Neos Beach Club':{url:'https://beachclub.casa-neos.com/', modelKey:'casa-neos-beach-club'},
  'Casa Neos Lounge':{url:'https://lounge.casa-neos.com/', modelKey:'casa-neos-lounge'},
  'MILA Lounge':{url:'https://mila-lounge.websfv.com/', modelKey:'mila-lounge'}
};
function fv3dBookingSourceFor(venueOrModelKey){
  if(!venueOrModelKey) return null;
  if(FV_3D_BOOKING_SOURCES[venueOrModelKey]) return Object.assign({venue:venueOrModelKey}, FV_3D_BOOKING_SOURCES[venueOrModelKey]);
  var m=FV_3D_MODELS.find(function(x){ return x.key===venueOrModelKey || x.venue===venueOrModelKey; });
  if(m && FV_3D_BOOKING_SOURCES[m.venue]) return Object.assign({venue:m.venue}, FV_3D_BOOKING_SOURCES[m.venue]);
  return null;
}
/* Static reference copied from the source floor-plan configuration. It is
   intentionally local and contains no events, availability or performance. */
var FV_3D_TABLES = {
  'mila-lounge':[
    {name:'GOLD',color:'rgb(251,192,45)',minimum:1000,capacity:10,tables:['301','302','303','304','308','402','410']},
    {name:'PRESTIGE',color:'rgb(139,195,74)',minimum:1500,capacity:10,tables:['403','404']},
    {name:'DIAMOND',color:'rgb(50,150,200)',minimum:2000,capacity:10,tables:['305','306','307','405','407','408','409']}
  ],
  'casa-neos-lounge':[
    {name:'GOLD',color:'rgb(251,191,36)',minimum:500,capacity:8,tables:['803','804','805','806']},
    {name:'PLATINUM',color:'rgb(161,161,170)',minimum:1000,capacity:10,tables:['807','810','811','901','905','906','909','910']},
    {name:'DIAMOND',color:'rgb(14,165,233)',minimum:1500,capacity:10,tables:['808','809','902','903','904','907','908']}
  ],
  /* Lounge remodel from lounge.casa-neos.com (model-new.glb) — active from 2026-09-25.
     Diamond $3k×4 · Prestige $2.5k×3 · Platinum $2k×5 · Gold $1k×4 (caps 8/8/8/6). */
  'casa-neos-lounge-new':[
    {name:'DIAMOND',color:'rgb(14,165,233)',minimum:3000,capacity:8,tables:['803','804','805','806']},
    {name:'PRESTIGE',color:'rgb(139,195,74)',minimum:2500,capacity:8,tables:['807','808','902']},
    {name:'PLATINUM',color:'rgb(161,161,170)',minimum:2000,capacity:8,tables:['809','810','811','903','904','905']},
    {name:'GOLD',color:'rgb(251,191,36)',minimum:1000,capacity:6,tables:['901','906','907','908']}
  ],
  /* Oct 1, 2026 onward — ANDREATENS / music.casa-neos.com group floor.
     Diamond $3,500×7 · Prestige $3,000×3 · Platinum $2,500×3 · Gold $1,500×2.
     811 and 908 are not on this plan. */
  'casa-neos-lounge-oct':[
    {name:'DIAMOND',color:'rgb(14,165,233)',minimum:3500,capacity:8,tables:['803','804','805','806','901','902','907']},
    {name:'PRESTIGE',color:'rgb(139,195,74)',minimum:3000,capacity:12,tables:['807','903','906']},
    {name:'PLATINUM',color:'rgb(161,161,170)',minimum:2500,capacity:8,tables:['808','809','810']},
    {name:'GOLD',color:'rgb(251,191,36)',minimum:1500,capacity:8,tables:['904','905']}
  ],
  'casa-neos-beach-club':[
    {name:'RIVERWALK',color:'rgb(245,127,23)',minimum:1000,capacity:10,tables:['19','20','21','22','23']},
    {name:'GOLD',color:'rgb(251,192,45)',minimum:1500,capacity:10,tables:['25','26','27','28']},
    {name:'PLATINUM',color:'rgb(158,158,158)',minimum:2000,capacity:10,tables:['32','33','35','36','42','43','46','48','49','53','54','55','56']},
    {name:'PRESTIGE',color:'rgb(139,195,74)',minimum:2500,capacity:10,tables:['31','41']},
    {name:'DIAMOND',color:'rgb(3,169,244)',minimum:3000,capacity:10,tables:['34','51','52']}
  ],
  /* Sunset Rituals rooftop (Aug 1–Oct 4) — New Rooftop Beach Club Floor Plan:
     Diamond 5 · Platinum 6 · Prestige 5 · Gold 4 (no Riverwalk). */
  'casa-neos-beach-club-summer':[
    {name:'DIAMOND',color:'rgb(3,169,244)',minimum:3000,capacity:10,tables:['61','63','81','83','73']},
    {name:'PLATINUM',color:'rgb(158,158,158)',minimum:1500,capacity:10,tables:['66','68','76','75','88','86']},
    {name:'PRESTIGE',color:'rgb(139,195,74)',minimum:2000,capacity:10,tables:['64','65','84','85','74']},
    {name:'GOLD',color:'rgb(251,192,45)',minimum:1000,capacity:10,tables:['91','92','93','94']}
  ],
  /* Sunset Rituals waterfront from beachclub.casa-neos.com (new.glb) — operational from Oct 5, 2026.
     Diamond×3 · Prestige×4 · Platinum×10 · Gold×6 · Riverwalk×5 · Slip×3. */
  'casa-neos-beach-club-new':[
    {name:'DIAMOND',color:'rgb(3,169,244)',minimum:6000,capacity:10,tables:['34','51','52']},
    {name:'PRESTIGE',color:'rgb(139,195,74)',minimum:5500,capacity:10,tables:['31','35','36','41']},
    {name:'PLATINUM',color:'rgb(158,158,158)',minimum:4000,capacity:8,tables:['32','33','42','43','46','47','53','54','55','56']},
    {name:'GOLD',color:'rgb(251,192,45)',minimum:3500,capacity:8,tables:['22','23','24','25','26','27']},
    {name:'RIVERWALK',color:'rgb(245,127,23)',minimum:1500,capacity:8,tables:['17','18','19','20','21']},
    {name:'SLIP',color:'rgb(96,165,250)',minimum:5000,capacity:8,tables:['D1','D2','D3']}
  ],
  /* Current waterfront plan from beachclub.casa-neos.com on Oct 17, 2026 (new.glb?v=8).
     Live rate map: Diamond 51/52/53 · Prestige 41/47 · Platinum ×12 · Gold 19–27 · Slips D4–D5 (28 tables; 28, 29 and D3 removed Nov 23).
     Legend capacities are Diamond 10, Prestige 10, Platinum 8, Gold 8. */
  'casa-neos-beach-club-oct17':[
    {name:'DIAMOND',color:'rgb(3,169,244)',minimum:5000,capacity:10,tables:['51','52','53']},
    {name:'PRESTIGE',color:'rgb(139,195,74)',minimum:4000,capacity:10,tables:['41','47']},
    {name:'PLATINUM',color:'rgb(158,158,158)',minimum:3500,capacity:8,tables:['31','32','33','34','35','36','42','43','46','54','55','56']},
    {name:'GOLD',color:'rgb(251,192,45)',minimum:3000,capacity:8,tables:['19','20','21','22','23','24','25','26','27']},
    {name:'SLIP',color:'rgb(96,165,250)',minimum:5000,capacity:8,tables:['D4','D5']}
  ],
  /* CASA NEOS BC DECEMBER — active from Dec 12, 2026 (new.glb?v=10).
     31 tables: Diamond×8 ($3k, 10p) · Gold×9 ($2k, 8p) · Essential×4 ($1.5k, 8p) · Reserve×5 ($1k, 8p) · Slip×5 ($2.5k, 25p). */
  'casa-neos-beach-club-dec2026':[
    {name:'DIAMOND',color:'rgb(96,165,250)',minimum:3000,capacity:10,tables:['46','47','51','52','53','54','55','56']},
    {name:'GOLD',color:'rgb(234,179,8)',minimum:2000,capacity:8,tables:['31','32','33','34','35','36','41','42','43']},
    {name:'ESSENTIAL',color:'rgb(22,163,74)',minimum:1500,capacity:8,tables:['24','25','26','27']},
    {name:'RESERVE',color:'rgb(248,72,52)',minimum:1000,capacity:8,tables:['19','20','21','22','23']},
    {name:'SLIP',color:'rgb(96,165,250)',minimum:2500,capacity:25,tables:['D1','D2','D3','D4','D5']}
  ],
  /* Art Basel — live casa-neos.com/casaneos-beach-club map, Fri Dec 4 – Sun Dec 6 2026 only.
     Essential×4 · Premier×10 · Grand×2 · Select×4 · Signature×15 · Reserve×5 · Slip×5 = 45 tables (floor plan as of Dec 4).
     Night prices override these Saturday anchors in calcTierPricesForShow. */
  'casa-neos-beach-club-basel':[
    {name:'ESSENTIAL',color:'rgb(22,163,74)',minimum:14000,capacity:8,tables:['24','25','26','27']},
    {name:'PREMIER',color:'rgb(96,165,250)',minimum:20000,capacity:10,tables:['33','34','46','51','52','53','54','55','P66','P67']},
    {name:'GRAND',color:'rgb(161,161,170)',minimum:50000,capacity:15,tables:['P61','P62']},
    {name:'SELECT',color:'rgb(168,85,247)',minimum:13000,capacity:8,tables:['P74','P75','P76','P77']},
    {name:'SIGNATURE',color:'rgb(234,179,8)',minimum:18000,capacity:8,tables:['31','32','35','36','41','42','43','44','45','P63','P64','P65','P71','P72','P73']},
    {name:'RESERVE',color:'rgb(248,72,52)',minimum:10000,capacity:8,tables:['19','20','21','22','23']},
    {name:'SLIP',color:'rgb(248,72,52)',minimum:10000,capacity:8,tables:['D1','D2','D3','D4','D5']}
  ]
};
/* Model-space table centers read from each raw GLB. model-viewer hotspots use
   these anchors so tier/price badges remain attached while rotating/zooming. */
var FV_3D_HOTSPOTS = {
  'mila-lounge':{
    '301':[-3.070,1.05,-0.987],'302':[-0.626,1.05,-0.987],'303':[0.626,1.05,-0.987],
    '304':[3.070,1.05,-0.987],'305':[3.070,1.05,1.664],'306':[0.626,1.05,1.664],
    '307':[-0.626,1.05,1.664],'308':[-3.070,1.05,1.664],'402':[5.788,1.15,-4.227],
    '403':[5.735,1.15,-1.144],'404':[5.735,1.15,0.999],'405':[5.788,1.15,4.058],
    '407':[2.373,1.05,4.398],'408':[-3.017,1.05,4.482],'409':[-4.782,1.05,4.426],
    '410':[-4.800,1.05,2.469]
  },
  'casa-neos-lounge':{
    '803':[9.014,0.92,2.139],'804':[9.014,0.92,0.905],'805':[9.014,0.92,-0.349],
    '806':[9.014,0.92,-1.595],'807':[7.090,0.92,-2.864],'808':[3.946,0.92,-2.864],
    '809':[-2.151,0.92,-2.864],'810':[-5.270,0.92,-2.864],'811':[-6.800,0.92,-2.864],
    '901':[5.785,0.92,0.062],
    '902':[4.686,0.92,0.062],'903':[2.176,0.92,0.886],'904':[-0.336,0.92,0.886],
    '905':[-3.237,0.92,0.886],'906':[-3.237,0.92,2.014],'907':[-0.336,0.92,1.976],
    '908':[2.176,0.92,1.976],'909':[4.686,0.92,2.795],'910':[5.785,0.92,2.795]
  },
  /* Node translations from model-new.glb (S_803…S_908). */
  'casa-neos-lounge-new':{
    '803':[9.014,0.92,2.139],'804':[9.014,0.92,0.319],'805':[9.014,0.92,-1.595],
    '806':[7.090,0.92,-2.864],'807':[3.946,0.92,-2.864],'808':[0.940,0.92,-2.864],
    '809':[-2.151,0.92,-2.864],'810':[-5.270,0.92,-2.864],'811':[-6.800,0.92,-2.864],
    '901':[1.804,0.92,1.983],
    '902':[1.804,0.92,0.854],'903':[-0.715,0.92,0.062],'904':[-1.814,0.92,0.062],
    '905':[-4.324,0.92,0.886],'906':[-4.324,0.92,1.976],'907':[-1.814,0.92,2.795],
    '908':[-0.715,0.92,2.795]
  },
  /* Node translations from lounge/model-new.glb?v=4 (S_803…S_907). */
  'casa-neos-lounge-oct':{
    '803':[8.831,0.724,2.049],'804':[8.851,0.724,0.334],'805':[8.851,0.648,-1.276],
    '806':[7.090,0.646,-2.864],'807':[3.946,0.646,-2.864],'808':[0.940,0.646,-2.864],
    '809':[-2.151,0.646,-2.864],'810':[-5.270,0.646,-2.864],
    '901':[1.804,0.648,1.983],'902':[1.804,0.648,0.854],'903':[-1.266,0.486,0.082],
    '904':[-4.324,0.483,0.886],'905':[-4.324,0.483,1.976],'906':[-1.266,0.486,2.792],
    '907':[6.771,0.648,2.457]
  },
  'casa-neos-beach-club':{
    '19':[20.747,1.02,5.469],'20':[18.422,1.02,5.513],'21':[16.302,1.02,5.522],
    '22':[14.090,1.02,5.533],'23':[11.923,1.02,5.530],'24':[8.560,1.02,3.700],
    '25':[6.390,1.02,3.809],'26':[-2.006,1.02,3.547],'27':[-4.357,1.02,3.542],'28':[-6.783,1.02,3.542],
    '31':[3.014,1.02,3.385],'32':[1.649,1.02,1.543],'33':[1.649,1.02,-0.211],
    '34':[3.027,1.02,-2.058],'35':[4.403,1.02,-0.220],'36':[4.403,1.02,1.533],
    '41':[6.741,1.02,1.161],'42':[5.954,1.02,-1.738],'43':[5.954,1.02,-3.529],
    '45':[2.900,1.02,-2.900],'46':[0.157,1.02,-2.391],'47':[-1.200,1.02,-1.500],
    '48':[-2.569,1.02,-0.706],'49':[-1.008,1.02,1.400],
    '51':[5.744,1.02,-5.890],'52':[0.461,1.02,-5.890],'53':[-3.755,1.02,-2.964],
    '54':[-4.631,1.02,-1.438],'55':[-5.511,1.02,0.084],'56':[-3.730,1.02,1.698]
  },
  /* Rooftop summer experience — node translations from rooftop.glb */
  'casa-neos-beach-club-summer':{
    '61':[29.856,1.15,-5.870],'63':[24.118,1.15,-5.870],'64':[17.849,1.15,-5.870],
    '65':[14.292,1.15,-5.870],'66':[8.170,1.15,-5.870],'68':[2.331,1.15,-5.870],
    '73':[20.515,0.90,0.034],'74':[11.756,0.90,0.030],'75':[6.808,0.90,0.004],'76':[1.772,0.90,0.034],
    '81':[29.856,1.15,5.969],'83':[24.118,1.15,5.969],'84':[17.849,1.15,5.969],
    '85':[14.292,1.15,5.969],'86':[8.170,1.15,5.969],'88':[2.331,1.15,5.969],
    '91':[-5.742,1.00,7.597],'92':[-10.136,1.00,7.597],'93':[-14.509,1.00,7.597],'94':[-18.837,1.00,7.597]
  },
  /* Waterfront + slips — node translations from new.glb?v=2 (S_17…S_56, S_D1…S_D3). */
  'casa-neos-beach-club-new':{
    '17':[20.747,1.02,5.469],'18':[18.422,1.02,5.513],'19':[16.302,1.02,5.522],
    '20':[14.090,1.02,5.533],'21':[11.923,1.02,5.530],'22':[7.756,1.02,5.117],
    '23':[5.578,1.02,4.997],'24':[3.335,1.02,4.855],'25':[0.183,1.02,4.776],
    '26':[-2.135,1.02,4.477],'27':[-4.332,1.02,4.322],'31':[2.984,1.02,2.655],
    '32':[0.590,1.02,2.655],'33':[0.442,1.02,0.545],'34':[0.442,1.02,-0.910],
    '35':[3.156,1.02,-0.875],'36':[3.156,1.02,0.580],'41':[6.111,1.02,1.746],
    '42':[5.707,1.02,-0.722],'43':[5.799,1.02,-3.039],'46':[-1.747,1.02,-0.722],
    '47':[-2.343,1.02,1.746],'51':[5.935,1.02,-5.933],'52':[0.251,1.02,-5.933],
    '53':[-2.551,1.02,-4.171],'54':[-3.817,1.02,-1.831],'55':[-4.948,1.02,0.159],
    '56':[-6.780,1.02,3.175],'D1':[-2.134,1.05,7.269],'D2':[7.631,1.05,7.827],
    'D3':[17.365,1.05,8.067]
  },
  /* Node translations from the current new.glb?v=8 plan. */
  'casa-neos-beach-club-oct17':{
    '17':[18.692,1.02,5.288],'18':[16.367,1.02,5.333],'19':[14.326,1.02,5.363],
    '20':[12.114,1.02,5.374],'21':[9.947,1.02,5.371],'22':[7.756,1.02,5.117],
    '23':[5.578,1.02,4.997],'24':[3.335,1.02,4.855],'25':[0.183,1.02,4.776],
    '26':[-2.135,1.02,4.477],'27':[-4.332,1.02,4.322],'31':[2.984,1.02,2.655],'32':[0.590,1.02,2.655],
    '33':[0.442,1.02,0.545],'34':[0.442,1.02,-0.910],'35':[3.156,1.02,-0.875],
    '36':[3.156,1.02,0.580],'41':[6.111,1.02,1.746],'42':[5.707,1.02,-0.722],
    '43':[5.799,1.02,-3.039],'46':[-1.747,1.02,-0.722],'47':[-2.343,1.02,1.746],
    '51':[5.935,1.02,-5.933],'52':[0.251,1.02,-5.933],'53':[-2.551,1.02,-4.171],
    '54':[-3.817,1.02,-1.831],'55':[-4.948,1.02,0.159],'56':[-6.780,1.02,3.175],
    'D4':[7.631,1.05,7.827],'D5':[-2.134,1.05,7.269]
  },
  /* Art Basel — node translations from neos-big.glb?v=7. D1, D2 and P70 are on the booking map without a mesh. */
  'casa-neos-beach-club-basel':{
    '19':[11.452,0.287,1.216],'20':[11.452,0.287,3.175],'21':[11.452,0.287,5.117],
    '22':[7.756,0.287,5.117],'23':[5.578,0.287,4.997],'24':[3.335,0.287,4.855],
    '25':[0.286,0.287,4.590],'26':[-2.114,0.287,4.395],'27':[-4.322,0.287,4.126],
    '31':[2.709,0.287,2.655],'32':[0.790,0.287,2.655],'33':[0.442,0.287,0.545],
    '34':[0.442,0.287,-0.910],'35':[3.156,0.287,-0.875],'36':[3.156,0.287,0.580],
    '41':[6.169,0.287,1.679],'42':[5.859,0.287,-0.655],'43':[5.859,0.287,-3.340],
    '44':[3.093,0.287,-3.350],'45':[0.226,0.287,-3.350],'46':[-3.117,0.287,1.679],
    '51':[5.045,0.287,-5.933],'52':[2.756,0.287,-5.721],'53':[0.462,0.287,-5.933],
    '54':[-2.952,0.287,-3.793],'55':[-6.410,0.287,3.591],
    'P61':[-8.984,0.607,0.446],'P62':[-8.526,0.607,-1.474],'P63':[-4.979,0.578,-4.940],
    'P64':[-5.217,0.574,-6.130],'P65':[-7.324,0.584,-6.130],'P66':[-11.765,0.607,-4.034],
    'P67':[-12.146,0.607,-2.090],'P71':[-14.262,0.782,-2.446],'P72':[-13.879,1.026,-4.160],
    'P73':[-15.822,0.786,-3.627],'P74':[-14.712,0.794,-6.035],'P75':[-16.444,0.794,-6.035],
    'P76':[-17.460,0.794,-5.196],'P77':[-18.382,0.778,-2.395],
    'D3':[17.365,0.351,8.067],'D4':[7.631,0.351,7.827],'D5':[-2.134,0.351,7.269]
  }
};
var _fv3dModelKey = 'mila-lounge';
var _fv3dTierFilter = null;
var _fv3dLoaded = false;
var _fv3dPriceOverride = null;
var _fv3dDate = null;

/* Dated 3D floor-plan drops (Venue ROI Rules). Newest overlapping start wins. */
var ROI_FLOOR_PLANS = {};
function loadSavedRoiFloorPlans(){
  try{
    var saved=localStorage.getItem('rdg_roi_floor_plans');
    if(saved){
      var parsed=JSON.parse(saved);
      if(parsed && typeof parsed==='object') ROI_FLOOR_PLANS=parsed;
    }
  }catch(e){}
}
function ensureDefaultRoiFloorPlans(){
  var added=false;
  function hasPreset(venue, preset){
    return Object.keys(ROI_FLOOR_PLANS||{}).some(function(uid){
      var p=ROI_FLOOR_PLANS[uid];
      return p && p.venue===venue && p.preset===preset;
    });
  }
  if(!hasPreset('Casa Neos Lounge','casa-neos-lounge-new')){
    ROI_FLOOR_PLANS.fp_cnl_new_20260925={
      _uid:'fp_cnl_new_20260925',
      label:'Casa Neos Lounge remodel',
      venue:'Casa Neos Lounge',
      start:'2026-09-25',
      end:'',
      preset:'casa-neos-lounge-new',
      sourceUrl:'https://lounge.casa-neos.com/',
      status:'ready',
      plan:_fv3dPlanPayloadFromPreset('casa-neos-lounge-new'),
      createdAt:'2026-09-15T00:00:00.000Z',
      updatedAt:'2026-09-15T00:00:00.000Z',
      seeded:true
    };
    added=true;
  }else{
    /* Refresh remodel drops when Platinum inventory gains tables (e.g. #811). */
    Object.keys(ROI_FLOOR_PLANS).forEach(function(uid){
      var p=ROI_FLOOR_PLANS[uid];
      if(!p||p.preset!=='casa-neos-lounge-new'||!p.plan||!p.plan.tables) return;
      var plat=(p.plan.tables||[]).find(function(t){ return String(t.name||'').toUpperCase()==='PLATINUM'; });
      var ids=plat&&plat.tables?plat.tables.map(String):[];
      if(ids.indexOf('811')>=0) return;
      p.plan=_fv3dPlanPayloadFromPreset('casa-neos-lounge-new');
      p.updatedAt=new Date().toISOString();
      added=true;
    });
  }
  /* Remodel ends Sep 30. Oct 1 floor overrides it going forward. */
  Object.keys(ROI_FLOOR_PLANS).forEach(function(uid){
    var p=ROI_FLOOR_PLANS[uid];
    if(!p||p.venue!=='Casa Neos Lounge'||p.preset!=='casa-neos-lounge-new') return;
    if(p.start&&p.start>='2026-10-01') return;
    if(p.end&&p.end<'2026-10-01') return;
    p.end='2026-09-30';
    p.updatedAt=new Date().toISOString();
    added=true;
  });
  if(!hasPreset('Casa Neos Lounge','casa-neos-lounge-oct')){
    ROI_FLOOR_PLANS.fp_cnl_oct_20261001={
      _uid:'fp_cnl_oct_20261001',
      label:'CN Lounge Oct 1 floor',
      venue:'Casa Neos Lounge',
      start:'2026-10-01',
      end:'',
      preset:'casa-neos-lounge-oct',
      sourceUrl:'https://music.casa-neos.com/?id=eecm873j20dmwd5vudloxpzobo62oh17',
      status:'ready',
      plan:_fv3dPlanPayloadFromPreset('casa-neos-lounge-oct'),
      createdAt:'2026-10-01T18:00:00.000Z',
      updatedAt:'2026-10-01T18:00:00.000Z',
      seeded:true
    };
    added=true;
  }
  /* Rooftop methodology runs through Oct 4; waterfront plan starts Oct 5. */
  if(!hasPreset('Casa Neos Beach Club','casa-neos-beach-club-new')){
    ROI_FLOOR_PLANS.fp_cnbc_new_20261005={
      _uid:'fp_cnbc_new_20261005',
      label:'CNBC Sunset Rituals waterfront',
      venue:'Casa Neos Beach Club',
      start:'2026-10-05',
      end:'',
      preset:'casa-neos-beach-club-new',
      sourceUrl:'https://beachclub.casa-neos.com/',
      status:'ready',
      plan:_fv3dPlanPayloadFromPreset('casa-neos-beach-club-new'),
      createdAt:'2026-09-15T00:00:00.000Z',
      updatedAt:'2026-09-15T00:00:00.000Z',
      seeded:true
    };
    added=true;
  }else{
    /* Correct older Oct 3 seeds/drops so rooftop remains active through Sunday Oct 4. */
    Object.keys(ROI_FLOOR_PLANS).forEach(function(uid){
      var p=ROI_FLOOR_PLANS[uid];
      if(!p||p.venue!=='Casa Neos Beach Club'||p.preset!=='casa-neos-beach-club-new') return;
      if(!p.start||p.start>='2026-10-05') return;
      p.start='2026-10-05';
      p.updatedAt=new Date().toISOString();
      added=true;
    });
  }
  /* The live Beach Club changed again for the Oct 17 weekend. Keep the prior
     Oct 5 plan historical, then resume this plan after the Dec 4–6 Basel drop. */
  function oct17PlanIsCurrent(plan){
    if(!plan||!plan.tables||!/new\.glb\?v=8/.test(plan.modelUrl||'')) return false;
    function ids(name){
      var tier=(plan.tables||[]).find(function(t){ return String(t.name||'').toUpperCase()===name; });
      return (tier&&tier.tables?tier.tables:[]).map(String).sort().join(',');
    }
    return ids('DIAMOND')==='51,52,53' && ids('PRESTIGE')==='41,47'
      && ids('GOLD')==='19,20,21,22,23,24,25,26,27' && ids('SLIP')==='D4,D5';
  }
  if(!hasPreset('Casa Neos Beach Club','casa-neos-beach-club-oct17')){
    ROI_FLOOR_PLANS.fp_cnbc_current_20261017={
      _uid:'fp_cnbc_current_20261017',
      label:'Casa Neos Beach Club',
      venue:'Casa Neos Beach Club',
      start:'2026-10-17',
      end:'',
      preset:'casa-neos-beach-club-oct17',
      sourceUrl:'https://beachclub.casa-neos.com/',
      status:'ready',
      plan:_fv3dPlanPayloadFromPreset('casa-neos-beach-club-oct17'),
      createdAt:'2026-10-16T20:00:00.000Z',
      updatedAt:'2026-10-16T20:00:00.000Z',
      seeded:true
    };
    added=true;
  }else{
    Object.keys(ROI_FLOOR_PLANS).forEach(function(uid){
      var p=ROI_FLOOR_PLANS[uid];
      if(!p||p.preset!=='casa-neos-beach-club-oct17'||oct17PlanIsCurrent(p.plan)) return;
      p.plan=_fv3dPlanPayloadFromPreset('casa-neos-beach-club-oct17');
      p.status='ready';
      p.updatedAt=new Date().toISOString();
      added=true;
    });
  }
  /* Art Basel — Casa Neos Beach Club, Fri Dec 4 – Sun Dec 6 2026 only. */
  /* 45-table floor plan: P66 present; P68, P70, P78 and P79 gone. A saved drop still holding the old 48-table list is refreshed. */
  function basel45Tables(plan){
    var ids=[]; (plan.tables||[]).forEach(function(t){ (t.tables||[]).forEach(function(x){ ids.push(String(x)); }); });
    return ids.length===45 && ids.indexOf('P66')>=0 && ids.indexOf('P68')<0 && ids.indexOf('P78')<0;
  }
  function baselPlanIsCurrent(plan){
    if(!plan||!/neos-big\.glb\?v=7/.test(plan.modelUrl||'')) return false;
    var names=(plan.tables||[]).map(function(t){ return String(t.name||'').toUpperCase(); });
    return names.indexOf('ESSENTIAL')>=0 && names.indexOf('SLIP')>=0 && basel45Tables(plan);
  }
  if(!hasPreset('Casa Neos Beach Club','casa-neos-beach-club-basel')){
    ROI_FLOOR_PLANS.fp_cnbc_basel_20261204={
      _uid:'fp_cnbc_basel_20261204',
      label:'Casa Neos Parcel',
      venue:'Casa Neos Beach Club',
      start:'2026-12-04',
      end:'2026-12-06',
      preset:'casa-neos-beach-club-basel',
      sourceUrl:'https://www.casa-neos.com/casaneos-beach-club',
      status:'ready',
      plan:_fv3dPlanPayloadFromPreset('casa-neos-beach-club-basel'),
      createdAt:'2026-09-24T00:00:00.000Z',
      updatedAt:'2026-10-27T13:30:00.000Z',
      seeded:true
    };
    added=true;
  }else{
    Object.keys(ROI_FLOOR_PLANS).forEach(function(uid){
      var p=ROI_FLOOR_PLANS[uid];
      if(!p||p.oneDay||p.preset!=='casa-neos-beach-club-basel'||baselPlanIsCurrent(p.plan)) return;
      p.label='Casa Neos Parcel';
      p.start='2026-12-04';
      p.end='2026-12-06';
      p.sourceUrl='https://www.casa-neos.com/casaneos-beach-club';
      p.plan=_fv3dPlanPayloadFromPreset('casa-neos-beach-club-basel');
      p.status='ready';
      p.updatedAt=new Date().toISOString();
      added=true;
    });
  }
  /* CASA NEOS BC DECEMBER runs Dec 12–29. Parcel is Dec 30 and Dec 31 only.
     Jan 1 onward returns to the regular Casa Neos Beach Club plan. */
  Object.keys(ROI_FLOOR_PLANS).forEach(function(uid){
    var p=ROI_FLOOR_PLANS[uid];
    if(!p||p.oneDay||p.venue!=='Casa Neos Beach Club'||p.preset!=='casa-neos-beach-club-dec2026') return;
    if(p.start && p.start<='2026-12-19' && (!p.end || p.end>'2026-12-29')){
      p.end='2026-12-29';
      p.updatedAt=new Date().toISOString();
      added=true;
    }
  });
  if(!ROI_FLOOR_PLANS.fp_cnbc_jan_20270101){
    ROI_FLOOR_PLANS.fp_cnbc_jan_20270101={
      _uid:'fp_cnbc_jan_20270101',
      label:'Casa Neos Beach Club',
      venue:'Casa Neos Beach Club',
      start:'2027-01-01',
      end:'',
      preset:'casa-neos-beach-club-oct17',
      sourceUrl:'https://beachclub.casa-neos.com/',
      status:'ready',
      plan:_fv3dPlanPayloadFromPreset('casa-neos-beach-club-oct17'),
      createdAt:'2026-12-16T00:00:00.000Z',
      updatedAt:'2026-12-16T00:00:00.000Z',
      seeded:true
    };
    added=true;
  }
  /* NYE 2026-12-31 (Carlita) at Casa Neos Beach Club also uses the Casa Neos Parcel (45 tables). */
  if(!ROI_FLOOR_PLANS.fp_cnbc_nye_20261231){
    ROI_FLOOR_PLANS.fp_cnbc_nye_20261231={
      _uid:'fp_cnbc_nye_20261231',
      label:'Casa Neos Parcel (NYE Carlita)',
      venue:'Casa Neos Beach Club',
      start:'2026-12-31',
      end:'2026-12-31',
      preset:'casa-neos-beach-club-basel',
      sourceUrl:'https://www.casa-neos.com/casaneos-beach-club',
      status:'ready',
      plan:_fv3dPlanPayloadFromPreset('casa-neos-beach-club-basel'),
      createdAt:'2026-12-10T00:00:00.000Z',
      updatedAt:'2026-12-10T00:00:00.000Z',
      seeded:true
    };
    added=true;
  }
  /* Backfill scraped GLB+tables+tiers onto older drops that only stored a preset key. */
  Object.keys(ROI_FLOOR_PLANS).forEach(function(uid){
    var p=ROI_FLOOR_PLANS[uid];
    if(!p||!p.preset) return;
    if(p.plan&&p.plan.tables&&p.plan.tables.length) return;
    var payload=_fv3dPlanPayloadFromPreset(p.preset);
    if(!payload) return;
    p.plan=payload;
    p.status=p.status||'ready';
    added=true;
  });
  return added;
}
function _fv3dPlanPayloadFromPreset(presetKey){
  var pre=FV_3D_PLAN_PRESETS[presetKey];
  if(!pre) return null;
  var tables=FV_3D_TABLES[pre.tableKey];
  if(!tables) return null;
  return {
    modelKey:pre.modelKey,
    modelUrl:pre.modelUrl||null,
    badge:pre.badge||pre.label||presetKey,
    badgeColor:pre.badgeColor||'#c2410c',
    label:pre.label||presetKey,
    tables:JSON.parse(JSON.stringify(tables)),
    hotspots:JSON.parse(JSON.stringify(FV_3D_HOTSPOTS[pre.tableKey]||{}))
  };
}
/* Last known saved copy of each floor plan (uid -> JSON); null until the database copy has loaded. */
var _roiFpSynced=null;
function roiFloorMarkSynced(plans){
  _roiFpSynced={};
  Object.keys(plans||{}).forEach(function(uid){ _roiFpSynced[uid]=JSON.stringify(plans[uid]); });
}
/* Writes only added, changed, or deleted plans, so one browser never overwrites another user's plan. */
function _roiFpWriteChanged(){
  var patch={}, n=0;
  if(_roiFpSynced){
    Object.keys(ROI_FLOOR_PLANS||{}).forEach(function(uid){
      var s=JSON.stringify(ROI_FLOOR_PLANS[uid]);
      if(s!==_roiFpSynced[uid]){ patch[uid]=JSON.parse(s); n++; }
    });
    Object.keys(_roiFpSynced).forEach(function(uid){ if(!ROI_FLOOR_PLANS[uid]){ patch[uid]=null; n++; } });
    if(!n) return;
  }
  _roiSaveStarted();
  if(!_roiFpSynced||!window._fbRef){ _roiSaveEnded(new Error('Floor plans have not loaded yet')); return; }
  try{ window._fbRef.child('roiFloorPlans').update(patch, _roiSaveEnded); }
  catch(e){ _roiSaveEnded(e); }
}
function saveRoiFloorPlans(){
  try{ localStorage.setItem('rdg_roi_floor_plans', JSON.stringify(ROI_FLOOR_PLANS)); }catch(e){}
  _roiFpWriteChanged();
  if(typeof refreshAllRoiDerivedData==='function') refreshAllRoiDerivedData();
  try{
    if(typeof curView!=='undefined' && curView==='3d'){
      if(typeof setFv3dDate==='function') setFv3dDate(getFv3dDate());
      else { renderFv3dFloorVisual(); renderFv3dReference(); }
    }
  }catch(e2){}
}
function roiFloorPlanDropFor(venue, dateStr){
  if(!venue||!dateStr||!ROI_FLOOR_PLANS) return null;
  var best=null;
  Object.keys(ROI_FLOOR_PLANS).forEach(function(uid){
    if(uid==='__draft_preview__') return;
    var p=ROI_FLOOR_PLANS[uid];
    if(!p||p.venue!==venue) return;
    if(p.status==='queued'||p.status==='error') return; /* not ready yet — refreshing keeps showing prior plan */
    if(!p.start||dateStr<p.start) return;
    var end=p.end||'9999-12-31';
    if(dateStr>end) return;
    if(!best){ best=p; return; }
    if(p.start>best.start) best=p;
    else if(p.start===best.start && (p.updatedAt||'')>(best.updatedAt||'')) best=p;
  });
  return best;
}
/* Floor plan actually assigned to a venue on a date: the dated drop (one-day or a range
   such as Art Basel) wins. Built-in date rules are only the fallback. */
function roiAssignedFloorPlan(venue, dateStr){
  if(typeof ensureDefaultRoiFloorPlans==='function') ensureDefaultRoiFloorPlans();
  var drop=(typeof roiFloorPlanDropFor==='function')?roiFloorPlanDropFor(venue, dateStr):null;
  if(drop){
    var preset=drop.preset||'';
    var tableKey='';
    var label=drop.label||'';
    if(drop.plan&&drop.plan.tables&&drop.plan.tables.length&&typeof fv3dRegisterDropPlan==='function'){
      var grabbed=fv3dRegisterDropPlan(drop._uid?drop:Object.assign({_uid:drop._uid||('drop-'+dateStr)}, drop));
      if(grabbed&&grabbed.tableKey){
        tableKey=grabbed.tableKey;
        label=label||grabbed.label||grabbed.badge||'';
      }
    }
    if(!tableKey&&preset&&typeof fv3dPresetFor==='function'){
      var pre=fv3dPresetFor(preset);
      if(pre){
        tableKey=pre.tableKey||preset;
        label=label||pre.label||pre.badge||preset;
      }
    }
    if(!tableKey) tableKey=preset;
    return {key:preset||tableKey, tableKey:tableKey, label:label||tableKey||'Floor plan', drop:drop};
  }
  var modelKey=typeof fv3dKeyForVenue==='function'?fv3dKeyForVenue(venue):null;
  if(modelKey==='casa-neos-beach-club'&&typeof isCnbcSummerFloor==='function'&&isCnbcSummerFloor(dateStr)){
    return {key:'casa-neos-beach-club-summer', tableKey:'casa-neos-beach-club-summer', label:'Sunset Rituals rooftop', drop:null};
  }
  if(modelKey==='casa-neos-lounge'&&typeof isCnlOctFloor==='function'&&isCnlOctFloor(dateStr)){
    return {key:'casa-neos-lounge-oct', tableKey:'casa-neos-lounge-oct', label:'Oct 1 floor', drop:null};
  }
  if(modelKey==='casa-neos-lounge'&&typeof isCnlNewFloor==='function'&&isCnlNewFloor(dateStr)){
    return {key:'casa-neos-lounge-new', tableKey:'casa-neos-lounge-new', label:'After Dark remodel', drop:null};
  }
  return {key:'auto', tableKey:modelKey||'', label:'', drop:null};
}
/* Table minimums on the assigned floor plan. Art Basel nights use that night's rate card. */
function roiFloorPlanTierMins(tableKey, dateStr){
  var tiers=(typeof FV_3D_TABLES!=='undefined'&&tableKey)?(FV_3D_TABLES[tableKey]||[]):[];
  var night=(tableKey==='casa-neos-beach-club-basel'&&typeof FV_CNBC_BASEL_NIGHT_MINS!=='undefined')
    ? FV_CNBC_BASEL_NIGHT_MINS[dateStr] : null;
  var mins={};
  tiers.forEach(function(t){
    var k=roiNormTierName(t.name);
    mins[k]=night&&night[k]!=null?+night[k]:+(t.minimum||0);
  });
  return mins;
}
/* Register a scraped plan payload onto the in-memory FV_3D_* maps (no redeploy needed). */
function fv3dRegisterDropPlan(drop){
  if(!drop||!drop._uid||!drop.plan||!drop.plan.tables||!drop.plan.tables.length) return null;
  var tableKey='drop:'+drop._uid;
  FV_3D_TABLES[tableKey]=drop.plan.tables;
  FV_3D_HOTSPOTS[tableKey]=drop.plan.hotspots||{};
  var modelKey=drop.plan.modelKey||fv3dKeyForVenue(drop.venue)||null;
  return {
    modelKey:modelKey,
    tableKey:tableKey,
    modelUrl:drop.plan.modelUrl||drop.modelUrl||null,
    label:drop.label||drop.plan.label||null,
    badge:drop.plan.badge||drop.label||'Custom floor plan',
    badgeColor:drop.plan.badgeColor||'#c2410c',
    source:'drop-grab',
    drop:drop
  };
}
function fv3dPresetFor(presetKey){
  if(!presetKey) return null;
  if(FV_3D_PLAN_PRESETS[presetKey]) return FV_3D_PLAN_PRESETS[presetKey];
  /* Legacy special-performance floorPlan values */
  if(presetKey==='summer') return FV_3D_PLAN_PRESETS['casa-neos-beach-club-summer'];
  if(presetKey==='regular') return null;
  if(FV_3D_TABLES[presetKey]){
    var model=FV_3D_MODELS.find(function(m){ return m.key===presetKey || presetKey.indexOf(m.key)===0; });
    return {label:presetKey, modelKey:model?model.key:presetKey, tableKey:presetKey};
  }
  return null;
}
function fv3dResolvePlan(modelKey, dateStr){
  var m=FV_3D_MODELS.find(function(x){return x.key===modelKey;});
  var venue=m?m.venue:null;
  var d=dateStr||_fv3dDate||((typeof miamiToday==='function')?miamiToday():'');
  /* 1) Special performance floorPlan override */
  if(venue && typeof roiSpecialEventFor==='function'){
    var sp=roiSpecialEventFor(venue, d);
    if(sp && sp.floorPlan && sp.floorPlan!=='auto'){
      if(sp.floorPlan==='regular'){
        return {modelKey:modelKey, tableKey:modelKey, modelUrl:m?m.url:null, label:null, badge:null, source:'special-regular'};
      }
      var spPreset=fv3dPresetFor(sp.floorPlan);
      if(spPreset){
        return {
          modelKey:spPreset.modelKey||modelKey,
          tableKey:spPreset.tableKey||modelKey,
          modelUrl:spPreset.modelUrl||(m?m.url:null),
          label:spPreset.label||null,
          badge:spPreset.badge||null,
          badgeColor:spPreset.badgeColor||null,
          source:'special'
        };
      }
    }
  }
  /* 2) Explicit ROI floor-plan drop (newest start wins). The open-ended
        waterfront / Oct lounge seed follows the Venue ROI Rules floor plan,
        so a rules change shows on the calendar, 3D view, and weekly flash
        until a dated override (Basel, a special, or a new drop). */
  if(venue){
    var drop=roiFloorPlanDropFor(venue, d);
    if(drop && typeof roiApplyStandingPreset==='function') drop=roiApplyStandingPreset(drop, venue, d);
    if(drop){
      if(drop.plan&&drop.plan.tables&&drop.plan.tables.length){
        var grabbed=fv3dRegisterDropPlan(drop);
        if(grabbed){
          var grabbedName=roiFloorPlanPublicName(drop.preset);
          if(grabbedName) return Object.assign({}, grabbed, {label:grabbedName, badge:grabbedName});
          return grabbed;
        }
      }
      var dropPreset=fv3dPresetFor(drop.preset);
      if(dropPreset){
        var dropName=roiFloorPlanPublicName(drop.preset);
        return {
          modelKey:dropPreset.modelKey||modelKey,
          tableKey:dropPreset.tableKey||modelKey,
          modelUrl:drop.modelUrl||dropPreset.modelUrl||(m?m.url:null),
          label:dropName||drop.label||dropPreset.label||null,
          badge:dropName||dropPreset.badge||drop.label||null,
          badgeColor:dropPreset.badgeColor||'#334155',
          source:'drop',
          drop:drop
        };
      }
    }
  }
  /* Standing Venue ROI Rules floor plan when no dated drop won. */
  var standing=(typeof roiStandingRulesPreset==='function')?roiStandingRulesPreset(venue, d):null;
  if(standing){
    var stPreset=fv3dPresetFor(standing);
    if(stPreset){
      return {
        modelKey:stPreset.modelKey||modelKey,
        tableKey:stPreset.tableKey||modelKey,
        modelUrl:stPreset.modelUrl||(m?m.url:null),
        label:stPreset.label||null,
        badge:stPreset.badge||null,
        badgeColor:stPreset.badgeColor||null,
        source:'venue-rules'
      };
    }
  }
  /* 3) Built-in date rules */
  if(modelKey==='casa-neos-beach-club' && isCnbcSummerFloor(d)){
    var sum=FV_3D_PLAN_PRESETS['casa-neos-beach-club-summer'];
    return {modelKey:modelKey, tableKey:sum.tableKey, modelUrl:sum.modelUrl, label:sum.label, badge:sum.badge, badgeColor:sum.badgeColor, source:'builtin-summer'};
  }
  if(modelKey==='casa-neos-lounge' && isCnlOctFloor(d)){
    var oct=FV_3D_PLAN_PRESETS['casa-neos-lounge-oct'];
    return {modelKey:modelKey, tableKey:oct.tableKey, modelUrl:oct.modelUrl, label:oct.label, badge:oct.badge, badgeColor:oct.badgeColor, source:'builtin-cnl-oct'};
  }
  if(modelKey==='casa-neos-lounge' && isCnlNewFloor(d)){
    var neu=FV_3D_PLAN_PRESETS['casa-neos-lounge-new'];
    return {modelKey:modelKey, tableKey:neu.tableKey, modelUrl:neu.modelUrl, label:neu.label, badge:neu.badge, badgeColor:neu.badgeColor, source:'builtin-cnl-new'};
  }
  if(modelKey==='casa-neos-beach-club'){
    var classic=FV_3D_PLAN_PRESETS['casa-neos-beach-club'];
    return {modelKey:modelKey, tableKey:modelKey, modelUrl:m?m.url:null, label:classic&&classic.label, badge:(classic&&(classic.badge||classic.label))||null, source:'default'};
  }
  return {modelKey:modelKey, tableKey:modelKey, modelUrl:m?m.url:null, label:null, badge:null, source:'default'};
}
/* Floor plan named on the standing Venue ROI Rules card. Does not write or delete rules. */
function roiStandingRulesPreset(venue, dateStr){
  if(!venue||!dateStr||typeof VENUE_ROI_RULES==='undefined') return null;
  if(venue==='MILA Lounge'){
    var mila=VENUE_ROI_RULES['MILA Lounge'];
    return (mila&&mila.floorPlan&&mila.floorPlan!=='auto')?mila.floorPlan:'mila-lounge';
  }
  if(venue==='Casa Neos Beach Club' && dateStr>='2026-12-30' && dateStr<='2026-12-31'){
    return 'casa-neos-beach-club-basel';
  }
  if(venue==='Casa Neos Beach Club' && dateStr>='2026-12-12' && dateStr<='2026-12-29'){
    return 'casa-neos-beach-club-dec2026';
  }
  if(venue==='Casa Neos Beach Club' && dateStr>='2026-10-17'){
    return 'casa-neos-beach-club-oct17';
  }
  if(venue==='Casa Neos Lounge' && dateStr>='2026-10-01'){
    if(typeof ensureCnlOctRules==='function') ensureCnlOctRules();
    var oct=VENUE_ROI_RULES[CNL_OCT_KEY];
    return (oct&&oct.floorPlan&&oct.floorPlan!=='auto')?oct.floorPlan:'casa-neos-lounge-oct';
  }
  return null;
}
function roiApplyStandingPreset(drop, venue, dateStr){
  /* Dated and one-day plans stay. An open-ended plan follows the Venue ROI Rules floor plan. */
  if(!drop||drop.end||drop.oneDay) return drop;
  var preset=roiStandingRulesPreset(venue, dateStr);
  if(!preset||preset===drop.preset) return drop;
  var plan=(typeof _fv3dPlanPayloadFromPreset==='function')?_fv3dPlanPayloadFromPreset(preset):null;
  var next={};
  Object.keys(drop).forEach(function(k){ next[k]=drop[k]; });
  next.preset=preset;
  if(plan) next.plan=plan;
  return next;
}

/* CNBC rooftop floor plan: Aug 1 – Oct 4 (inclusive). Outside = regular beach club GLB. */
function isCnbcSummerFloor(dateStr){
  var d=dateStr||_fv3dDate||((typeof miamiToday==='function')?miamiToday():'');
  return !!(d && d>='2026-08-01' && d<='2026-10-04');
}
/* CN Lounge remodel: Sep 25–Sep 30, 2026 only. Oct 1 floor replaces it. */
function isCnlNewFloor(dateStr){
  var d=dateStr||_fv3dDate||((typeof miamiToday==='function')?miamiToday():'');
  return !!(d && d>='2026-09-25' && d<='2026-09-30');
}
function isCnlOctFloor(dateStr){
  var d=dateStr||_fv3dDate||((typeof miamiToday==='function')?miamiToday():'');
  return !!(d && d>='2026-10-01');
}
function fv3dEffectiveTableKey(modelKey, dateStr){
  var plan=fv3dResolvePlan(modelKey, dateStr);
  return plan.tableKey||modelKey;
}
function fv3dEffectiveModelUrl(modelKey, dateStr){
  var plan=fv3dResolvePlan(modelKey, dateStr);
  if(plan.modelUrl) return plan.modelUrl;
  var m=FV_3D_MODELS.find(function(x){return x.key===modelKey;});
  return m ? m.url : null;
}
function fv3dPlanBadgeInfo(modelKey, dateStr){
  var plan=fv3dResolvePlan(modelKey, dateStr);
  if(plan.badge) return {text:plan.badge, color:plan.badgeColor||'#334155', show:true};
  if(modelKey==='casa-neos-beach-club'){
    var summer=isCnbcSummerFloor(dateStr);
    return {text:summer?'Sunset Rituals · Rooftop (Aug 1–Oct 4)':'Regular beach club plan', color:summer?'#0f766e':'#334155', show:true};
  }
  if(modelKey==='casa-neos-lounge'){
    if(isCnlOctFloor(dateStr)) return {text:'Oct 1 floor', color:'#b45309', show:true};
    var neu=isCnlNewFloor(dateStr);
    return {text:neu?'After Dark remodel (Sep 25–30)':'Classic lounge plan', color:neu?'#7c3aed':'#334155', show:true};
  }
  return {text:'', color:'#334155', show:false};
}
function getFv3dDate(){
  if(_fv3dDate) return _fv3dDate;
  return (typeof miamiToday==='function')?miamiToday():new Date().toISOString().slice(0,10);
}
function setFv3dDate(dateStr){
  _fv3dDate=dateStr||null;
  var inp=document.getElementById('fv3dDate');
  if(inp && dateStr) inp.value=dateStr;
  _fv3dPriceOverride=null;
  renderFv3dFloorVisual();
  var feeEl=document.getElementById('fv3dDjFee');
  if(feeEl && feeEl.value) updateFv3dPricing();
  else renderFv3dReference();
  var badge=document.getElementById('fv3dPlanBadge');
  if(badge){
    var info=fv3dPlanBadgeInfo(_fv3dModelKey, getFv3dDate());
    badge.style.display=info.show?'inline-flex':'none';
    badge.textContent=info.text||'';
    badge.style.background=info.color||'#334155';
  }
}
/* VIP / fee-guidance floor plan for a venue on a given date (CNBC swaps to rooftop Aug 1–Oct 4;
   CN Lounge swaps to remodel from 2026-09-25; ROI floor-plan drops override both). */
function getVipFloorPlan(venue, dateStr){
  var key=fv3dKeyForVenue(venue);
  var plan=key?fv3dResolvePlan(key, dateStr):null;
  if(plan && plan.tableKey && FV_3D_TABLES[plan.tableKey]){
    var alt=FV_3D_TABLES[plan.tableKey]||[];
    var tierRef2={}; var budget2=0;
    alt.forEach(function(t){
      var name=t.name.charAt(0).toUpperCase()+t.name.slice(1).toLowerCase();
      var n=(t.tables&&t.tables.length)||0;
      budget2+=n;
      tierRef2[name]={total:n,min:t.minimum||0,color:t.color||'#eee',textColor:'#333'};
    });
    return {
      budget:budget2, tiers:tierRef2, tableKey:plan.tableKey,
      summer:plan.tableKey==='casa-neos-beach-club-summer',
      remodel:plan.tableKey==='casa-neos-lounge-new',
      oct:plan.tableKey==='casa-neos-lounge-oct',
      label:plan.label||plan.badge||null
    };
  }
  if(typeof _vipFloorPlan!=='undefined' && _vipFloorPlan && _vipFloorPlan[venue]) return _vipFloorPlan[venue];
  return {budget:0, tiers:{}, summer:false};
}

function fv3dKeyForVenue(venue){
  if(venue==='MILA Lounge') return 'mila-lounge';
  if(venue==='Casa Neos Lounge') return 'casa-neos-lounge';
  if(venue==='Casa Neos Beach Club') return 'casa-neos-beach-club';
  return null;
}
/* Normalize ROI / 3D tier names (Lounge rules use “Platinium”). */
function roiNormTierName(s){
  var u=String(s||'').trim().toUpperCase();
  if(u==='PLATINIUM') u='PLATINUM';
  return u;
}
function roiTableCountsFrom3dTiers(fvTiers){
  var out={};
  (fvTiers||[]).forEach(function(t){
    var k=roiNormTierName(t.name);
    out[k]=((t.tables&&t.tables.length)||0);
  });
  return out;
}
/* Table counts per VIP tier for a Venue ROI Rules key (or real venue + date / floor plan). */
function roiTableCountsForRulesVenue(rulesVenue, opts){
  opts=opts||{};
  var dateStr=opts.dateStr||(typeof miamiToday==='function'?miamiToday():'');
  var rulesObj=(typeof VENUE_ROI_RULES!=='undefined'&&VENUE_ROI_RULES[rulesVenue])?VENUE_ROI_RULES[rulesVenue]:null;
  var venue=(rulesObj&&rulesObj.appliesTo)?rulesObj.appliesTo:rulesVenue;
  var floorPlan=opts.floorPlan||(rulesObj&&rulesObj.floorPlan)||'auto';
  var tableKey=null;
  var badge='';
  if(typeof CNBC_SUMMER_ROOF_KEY!=='undefined' && rulesVenue===CNBC_SUMMER_ROOF_KEY){
    venue='Casa Neos Beach Club';
    if(!floorPlan||floorPlan==='auto') floorPlan='casa-neos-beach-club-summer';
  }else if(typeof CNBC_CURRENT_KEY!=='undefined' && rulesVenue===CNBC_CURRENT_KEY){
    venue='Casa Neos Beach Club';
    if(!floorPlan||floorPlan==='auto') floorPlan='casa-neos-beach-club-oct17';
  }else if(typeof CNL_REMODEL_KEY!=='undefined' && rulesVenue===CNL_REMODEL_KEY){
    venue='Casa Neos Lounge';
    if(!floorPlan||floorPlan==='auto') floorPlan='casa-neos-lounge-new';
  }else if(typeof CNL_OCT_KEY!=='undefined' && rulesVenue===CNL_OCT_KEY){
    venue='Casa Neos Lounge';
    if(!floorPlan||floorPlan==='auto') floorPlan='casa-neos-lounge-oct';
  }
  var modelKey=typeof fv3dKeyForVenue==='function'?fv3dKeyForVenue(venue):null;
  if(floorPlan && floorPlan!=='auto' && floorPlan!=='regular'){
    if(typeof fv3dPresetFor==='function'){
      var pre=fv3dPresetFor(floorPlan);
      if(pre&&pre.tableKey){ tableKey=pre.tableKey; badge=pre.badge||pre.label||floorPlan; }
    }
    if(!tableKey && FV_3D_TABLES&&FV_3D_TABLES[floorPlan]){ tableKey=floorPlan; badge=floorPlan; }
    if(!badge && typeof FV_3D_PLAN_PRESETS!=='undefined'&&FV_3D_PLAN_PRESETS[floorPlan]){
      badge=FV_3D_PLAN_PRESETS[floorPlan].label||floorPlan;
    }
  }
  if(!tableKey && modelKey && typeof fv3dEffectiveTableKey==='function' && (!floorPlan||floorPlan==='auto')){
    tableKey=fv3dEffectiveTableKey(modelKey, dateStr);
    var plan=typeof fv3dResolvePlan==='function'?fv3dResolvePlan(modelKey, dateStr):null;
    badge=(plan&&(plan.badge||plan.label))||tableKey||'';
  }else if(!tableKey && modelKey){
    tableKey=modelKey;
  }
  var counts=roiTableCountsFrom3dTiers((typeof FV_3D_TABLES!=='undefined'&&tableKey)?(FV_3D_TABLES[tableKey]||[]):[]);
  var source='3D floor plan inventory (FV_3D_TABLES)';
  if(!Object.keys(counts).length && tableKey==='casa-neos-beach-club-summer'){
    counts={DIAMOND:5, PLATINUM:6, PRESTIGE:5, GOLD:4};
    source='Built-in Sunset Rituals rooftop counts (Diamond 5 · Platinum 6 · Prestige 5 · Gold 4)';
  }
  var total=0;
  Object.keys(counts).forEach(function(k){ total+=(+counts[k]||0); });
  var modelUrl='';
  if(typeof FV_3D_PLAN_PRESETS!=='undefined'){
    Object.keys(FV_3D_PLAN_PRESETS).forEach(function(pk){
      var p=FV_3D_PLAN_PRESETS[pk];
      if(p&&p.tableKey===tableKey&&p.modelUrl) modelUrl=p.modelUrl;
    });
  }
  if(!modelUrl && typeof FV_3D_MODELS!=='undefined'){
    var mk=FV_3D_MODELS.find(function(m){ return m.key===(tableKey||'').replace(/-summer$|-new$/,'')||m.key===tableKey; });
    if(mk) modelUrl=mk.url||'';
  }
  var byCat=[];
  if(typeof FV_3D_TABLES!=='undefined'&&tableKey&&FV_3D_TABLES[tableKey]){
    FV_3D_TABLES[tableKey].forEach(function(t){
      byCat.push({
        name:t.name,
        n:((t.tables&&t.tables.length)||0),
        ids:(t.tables||[]).slice()
      });
    });
  }
  return {
    counts:counts,
    tableKey:tableKey||'',
    badge:badge||'',
    venue:venue,
    total:total,
    source:source,
    modelUrl:modelUrl||'',
    byCat:byCat,
    dateStr:dateStr||''
  };
}
function roiCountForCat(counts, cat){
  if(!counts) return 0;
  var n=counts[roiNormTierName(cat)];
  return n!=null?+n:0;
}
/* BS Target − Σ(tables × min). Green when the total is at or above the target, or short by $1,000 or less. */
function roiVerifyCapacity(bsTarget, tables, tableCats, counts){
  var lines=[];
  var sum=0;
  (tableCats||[]).forEach(function(c){
    var n=roiCountForCat(counts, c);
    var price=+((tables&&tables[c])||0);
    var line=n*price;
    sum+=line;
    lines.push({cat:c, n:n, price:price, line:line});
  });
  var bs=+bsTarget||0;
  var gap=bs-sum;
  var hit=bs>0?(gap<=1000):null;
  return {lines:lines, sum:sum, bs:bs, gap:gap, hit:hit};
}
function applyCnbcBaselNightPrices(tiers, dateStr, plan){
  var night=FV_CNBC_BASEL_NIGHT_MINS[dateStr||''];
  if(!night||!tiers) return tiers;
  var basel=plan&&(plan.tableKey==='casa-neos-beach-club-basel'||(plan.drop&&plan.drop.preset==='casa-neos-beach-club-basel'));
  if(!basel) return tiers;
  return tiers.map(function(t){
    var p=night[String(t.name||'').toUpperCase()];
    if(p==null) return t;
    return Object.assign({}, t, {minimum:p, suggested:p});
  });
}
function scaleTiersToBsTarget(modelKey, bsTarget, dateStr){
  var tableKey=fv3dEffectiveTableKey(modelKey, dateStr);
  var tiers = FV_3D_TABLES[tableKey] || FV_3D_TABLES[modelKey] || [];
  var base = 0;
  tiers.forEach(function(t){ base += (+t.minimum||0) * ((t.tables&&t.tables.length)||0); });
  var scale = (base>0 && bsTarget!=null && !isNaN(+bsTarget)) ? (+bsTarget)/base : 0;
  return tiers.map(function(t){
    var suggested = (t.minimum && scale) ? Math.ceil((t.minimum*scale)/250)*250 : null;
    return {
      name:t.name, color:t.color, capacity:t.capacity, tables:t.tables||[],
      minimum:t.minimum, suggested:suggested
    };
  });
}
function calcTierPricesForShow(venue, dateStr, fee){
  var key = fv3dKeyForVenue(venue);
  if(!key) return null;
  var tgt = (typeof showTargets==='function')
    ? showTargets({v:venue, venue:venue, d:dateStr||'', fee:fee||0, cost:fee||0})
    : {bs_m:null, roi_t:null};
  var look = (typeof venueRoiLookup==='function')
    ? venueRoiLookup(venue, dateStr||'', +fee||0)
    : null;
  var tiers = scaleTiersToBsTarget(key, tgt && tgt.bs_m, dateStr);
  /* Sunset Rituals: use the exact spreadsheet table mins when available. */
  if(look && look.tables){
    tiers = tiers.map(function(t){
      var cat=t.name.charAt(0).toUpperCase()+t.name.slice(1).toLowerCase();
      var exact=look.tables[cat];
      if(exact!=null) return Object.assign({}, t, {suggested:+exact, minimum:t.minimum, fromRules:true});
      return t;
    });
  }
  var plan=fv3dResolvePlan(key, dateStr);
  tiers=applyCnbcBaselNightPrices(tiers, dateStr, plan);
  return {
    modelKey:key,
    tableKey:plan.tableKey||key,
    venue:venue,
    date:dateStr||null,
    summer:plan.tableKey==='casa-neos-beach-club-summer',
    remodel:plan.tableKey==='casa-neos-lounge-new',
    oct:plan.tableKey==='casa-neos-lounge-oct' || (key==='casa-neos-lounge' && isCnlOctFloor(dateStr) && plan.tableKey!=='casa-neos-lounge' && plan.tableKey!=='casa-neos-lounge-new'),
    label: plan.label||plan.badge||null,
    fee:+fee||0,
    bsTarget: tgt && tgt.bs_m!=null ? tgt.bs_m : null,
    roiTarget: tgt && tgt.roi_t!=null ? tgt.roi_t : null,
    tiers: tiers
  };
}
function renderFv3dHotspots(viewer, modelKey, tiers){
  if(!viewer) return;
  Array.prototype.slice.call(viewer.querySelectorAll('.fv3d-hotspot')).forEach(function(el){el.remove();});
  var anchors=FV_3D_HOTSPOTS[modelKey]||{};
  var frag=document.createDocumentFragment();
  (tiers||[]).forEach(function(t){
    var price=t.suggested!=null?t.suggested:t.minimum;
    (t.tables||[]).forEach(function(id){
      var p=anchors[id];
      if(!p) return;
      var btn=document.createElement('button');
      btn.type='button';
      btn.className='fv3d-hotspot'+(_fv3dTierFilter&&_fv3dTierFilter!==t.name?' is-muted':'')+(_fv3dTierFilter===t.name?' is-selected':'');
      btn.slot='hotspot-'+modelKey+'-'+id;
      btn.dataset.position=p[0]+' '+p[1]+' '+p[2];
      btn.dataset.normal='0 1 0';
      btn.dataset.tier=t.name;
      btn.style.setProperty('--tier-color',t.color);
      btn.setAttribute('aria-label','Table '+id+', '+t.name+', '+formatFv3dMoney(price));
      btn.title='Table #'+id+' ? '+t.name+' ? '+formatFv3dMoney(price);
      btn.innerHTML='<span class="fv3d-hotspot-tier">'+t.name+'</span><span class="fv3d-hotspot-price">'+formatFv3dMoney(price)+'</span>';
      btn.onclick=function(ev){ev.stopPropagation();selectFv3dHotspot(btn);};
      frag.appendChild(btn);
    });
  });
  viewer.appendChild(frag);
}
function selectFv3dHotspot(btn){
  var viewer=btn&&btn.closest('model-viewer');
  if(!viewer) return;
  var tier=btn.dataset.tier;
  if(viewer.id==='fv3dViewer'){
    setFv3dTierFilter(tier);
    return;
  }
  var selected=btn.classList.contains('is-selected');
  viewer.querySelectorAll('.fv3d-hotspot').forEach(function(el){
    el.classList.toggle('is-selected',!selected&&el.dataset.tier===tier);
    el.classList.toggle('is-muted',!selected&&el.dataset.tier!==tier);
  });
  var layout=viewer.closest('.show3d-layout');
  if(!layout) return;
  layout.querySelectorAll('.fv3d-tier[data-tier]').forEach(function(el){
    el.classList.toggle('is-active',!selected&&el.dataset.tier===tier);
    el.classList.toggle('is-muted',!selected&&el.dataset.tier!==tier);
  });
  var card=!selected&&layout.querySelector('.fv3d-tier[data-tier="'+tier+'"]');
  if(card) card.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function _ensureModelViewerScript(cb){
  if(window.customElements && customElements.get('model-viewer')) { cb(); return; }
  if(document.getElementById('modelViewerScript')){
    var wait=setInterval(function(){ if(customElements.get('model-viewer')){ clearInterval(wait); cb(); } },120);
    return;
  }
  var s=document.createElement('script');
  s.id='modelViewerScript';
  s.type='module';
  s.src='https://unpkg.com/@google/model-viewer@3.5.0/dist/model-viewer.min.js';
  s.onload=function(){
    var wait=setInterval(function(){ if(customElements.get('model-viewer')){ clearInterval(wait); cb(); } },120);
  };
  s.onerror=function(){
    var host=document.getElementById('fv3dHost');
    if(host) host.innerHTML='<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#e6a0a0;font-size:12px;text-align:center;padding:20px">Could not load the 3D viewer library. Check your connection and refresh.</div>';
  };
  document.head.appendChild(s);
}
function setFv3dModel(key){
  var m = FV_3D_MODELS.find(function(x){ return x.key===key; }) || FV_3D_MODELS[0];
  _fv3dModelKey = m.key;
  _fv3dTierFilter = null;
  _fv3dPriceOverride = null;
  var feeEl=document.getElementById('fv3dDjFee');
  var nameEl=document.getElementById('fv3dDjName');
  if(feeEl) feeEl.value='';
  if(nameEl) nameEl.value='';
  var meta=document.getElementById('fv3dPricingMeta');
  if(meta) meta.innerHTML='Enter a DJ cost to calculate table minimums needed to hit the ROI target.';
  var dateWrap=document.getElementById('fv3dDateWrap');
  if(dateWrap) dateWrap.style.display=(typeof fv3dBookingSourceFor==='function'&&fv3dBookingSourceFor(m.key))?'flex':'none';
  var refreshBtn=document.getElementById('fv3dRefreshBtn');
  if(refreshBtn) refreshBtn.style.display=(typeof fv3dBookingSourceFor==='function'&&fv3dBookingSourceFor(m.key))?'inline-flex':'none';
  if(typeof updateFv3dRefreshStatus==='function') updateFv3dRefreshStatus();
  if(!_fv3dDate) _fv3dDate=getFv3dDate();
  var dateInp=document.getElementById('fv3dDate');
  if(dateInp && !dateInp.value) dateInp.value=_fv3dDate;
  setFv3dDate(getFv3dDate());
}
function formatFv3dMoney(n){
  return '$'+Number(n||0).toLocaleString('en-US');
}
function setFv3dTierFilter(name){
  _fv3dTierFilter = _fv3dTierFilter===name ? null : name;
  renderFv3dReference();
}

function renderFv3dFloorVisual(){
  var host=document.getElementById('fv3dHost');
  if(!host) return;
  var m=FV_3D_MODELS.find(function(x){return x.key===_fv3dModelKey;})||FV_3D_MODELS[0];
  var dateStr=getFv3dDate();
  var modelUrl=fv3dEffectiveModelUrl(m.key, dateStr) || m.url;

  /* Drop leftover booking iframe if present from older builds. */
  var existing=document.getElementById('fv3dViewer');
  if(existing && existing.tagName==='IFRAME'){
    host.innerHTML='<div id="fv3dLoading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbb8e8;font-size:12px;pointer-events:none">Loading 3D floor plan\u2026</div>';
    existing=null;
    _fv3dLoaded=false;
  }

  _ensureModelViewerScript(function(){
    var h=document.getElementById('fv3dHost');
    if(!h) return;
    var mv=document.getElementById('fv3dViewer');
    if(!mv || mv.tagName==='IFRAME'){
      h.innerHTML='<div id="fv3dLoading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbb8e8;font-size:12px;pointer-events:none">Loading 3D floor plan\u2026</div>';
      mv=document.createElement('model-viewer');
      mv.id='fv3dViewer';
      mv.setAttribute('camera-controls','');
      mv.setAttribute('touch-action','pan-y');
      mv.setAttribute('interaction-prompt','none');
      mv.setAttribute('shadow-intensity','1');
      mv.setAttribute('exposure','1.1');
      mv.setAttribute('min-camera-orbit','auto auto 5%');
      mv.setAttribute('max-camera-orbit','auto auto 300%');
      mv.style.cssText='width:100%;height:100%;background:transparent;--poster-color:transparent';
      mv.addEventListener('load', function(){
        var l=document.getElementById('fv3dLoading'); if(l) l.style.display='none';
      });
      mv.addEventListener('error', function(){
        var l=document.getElementById('fv3dLoading');
        if(l){ l.style.display='flex'; l.style.color='#e6a0a0'; l.textContent='Could not load the 3D model.'; }
      });
      h.appendChild(mv);
      _fv3dLoaded=true;
    }
    var l=document.getElementById('fv3dLoading');
    var plan=fv3dResolvePlan(m.key, dateStr);
    var planTag=plan.badge||plan.label||'';
    if(l){
      l.style.display='flex';
      l.style.color='#cbb8e8';
      l.textContent='Loading '+m.venue+(planTag?' · '+planTag:'')+' floor plan\u2026';
    }
    mv.setAttribute('alt', m.venue+(planTag?' '+planTag:'')+' 3D floor plan');
    var orbit=m.orbit||'45deg 60deg 110%';
    if(plan.tableKey==='casa-neos-beach-club-summer' && m.summerOrbit) orbit=m.summerOrbit;
    if(plan.tableKey==='casa-neos-beach-club-new' && m.fallOrbit) orbit=m.fallOrbit;
    if(plan.tableKey==='casa-neos-beach-club-basel' && m.baselOrbit) orbit=m.baselOrbit;
    if((plan.tableKey==='casa-neos-lounge-new'||plan.tableKey==='casa-neos-lounge-oct'||/lounge\/model-new/.test(plan.modelUrl||'')) && m.newOrbit) orbit=m.newOrbit;
    mv.setAttribute('camera-orbit', orbit);
    if(mv.getAttribute('src')!==modelUrl) mv.setAttribute('src', modelUrl);
    else if(l) l.style.display='none';
    var tableKey=fv3dEffectiveTableKey(m.key, dateStr);
    var tiers=_fv3dPriceOverride&&_fv3dPriceOverride.modelKey===m.key
      ? _fv3dPriceOverride.tiers
      : scaleTiersToBsTarget(m.key,null,dateStr);
    renderFv3dHotspots(mv, tableKey, tiers);
  });
}

function renderFv3dReference(){
  var m=FV_3D_MODELS.find(function(x){return x.key===_fv3dModelKey;})||FV_3D_MODELS[0];
  var dateStr=getFv3dDate();
  var tableKey=fv3dEffectiveTableKey(m.key, dateStr);
  var summer=m.key==='casa-neos-beach-club' && isCnbcSummerFloor(dateStr);
  var plan=fv3dResolvePlan(m.key, dateStr);
  var planTag=plan.badge||plan.label||(summer?'Summer rooftop':'');
  var baseTiers=FV_3D_TABLES[tableKey]||FV_3D_TABLES[m.key]||[];
  var tiers=_fv3dPriceOverride && _fv3dPriceOverride.modelKey===m.key ? _fv3dPriceOverride.tiers : baseTiers.map(function(t){
    return {name:t.name,color:t.color,capacity:t.capacity,tables:t.tables||[],minimum:t.minimum,suggested:null};
  });
  var total=tiers.reduce(function(n,t){return n+(t.tables?t.tables.length:0);},0);
  var venue=document.getElementById('fv3dVenueName');
  var count=document.getElementById('fv3dTableCount');
  var list=document.getElementById('fv3dTierList');
  if(venue) venue.textContent=m.venue+(planTag?' · '+planTag:'');
  if(count) count.textContent=total+' TABLES';
  if(!list) return;
  list.innerHTML=tiers.map(function(t){
    var active=_fv3dTierFilter===t.name;
    var muted=_fv3dTierFilter&&!active;
    var price = t.suggested!=null ? t.suggested : t.minimum;
    var priceLbl = t.suggested!=null
      ? (formatFv3dMoney(t.suggested)+' needed')
      : (formatFv3dMoney(t.minimum)+' min.');
    return '<button type="button" class="fv3d-tier'+(active?' is-active':'')+(muted?' is-muted':'')+'" style="--tier-color:'+t.color+'" onclick="setFv3dTierFilter(\''+t.name+'\')" aria-pressed="'+active+'">'
      +'<span class="fv3d-tier-top"><span class="fv3d-tier-name">'+t.name+'</span><span class="fv3d-tier-min">'+priceLbl+'</span></span>'
      +'<span class="fv3d-tier-meta">'+t.tables.length+' table'+(t.tables.length===1?'':'s')+' \u00b7 up to '+t.capacity+' guests each'
      +(t.suggested!=null?' \u00b7 base '+formatFv3dMoney(t.minimum):'')+'</span>'
      +'<span class="fv3d-tables">'+t.tables.map(function(id){return '<span class="fv3d-table">#'+id+' \u00b7 '+formatFv3dMoney(price)+'</span>';}).join('')+'</span>'
      +'</button>';
  }).join('');
  var mv=document.getElementById('fv3dViewer');
  if(mv && mv.tagName!=='IFRAME'){
    renderFv3dHotspots(mv, tableKey, tiers);
  }
}
function updateFv3dPricing(){
  var feeEl=document.getElementById('fv3dDjFee');
  var nameEl=document.getElementById('fv3dDjName');
  var meta=document.getElementById('fv3dPricingMeta');
  var m=FV_3D_MODELS.find(function(x){return x.key===_fv3dModelKey;})||FV_3D_MODELS[0];
  var fee=feeEl ? parseFloat(feeEl.value)||0 : 0;
  var djName=nameEl ? (nameEl.value||'').trim() : '';
  var dateStr=getFv3dDate();
  if(!fee){
    _fv3dPriceOverride=null;
    if(meta) meta.innerHTML='Enter a DJ cost to calculate table minimums needed to hit the ROI target.';
    renderFv3dReference();
    return;
  }
  var priced=calcTierPricesForShow(m.venue, dateStr, fee);
  _fv3dPriceOverride=priced;
  if(meta){
    meta.innerHTML=(djName?('<b>'+djName.replace(/</g,'&lt;')+'</b> \u00b7 '):'')
      +'Fee <b>'+$k(fee)+'</b> \u00b7 BS Target <b>'+$k(priced&&priced.bsTarget)+'</b> \u00b7 ROI Target <b>'+(priced&&priced.roiTarget!=null?(+priced.roiTarget).toFixed(1)+'x':'-')+'</b>'
      +(priced&&priced.summer?' \u00b7 <span style="color:#0f766e">Summer rooftop tiers</span>':'')
      +(priced&&priced.oct?' \u00b7 <span style="color:#b45309">Oct 1 floor</span>':'')
      +(priced&&priced.remodel?' \u00b7 <span style="color:#7c3aed">Remodel tiers</span>':'');
  }
  renderFv3dReference();
}
function render3dView(){
  var sel = document.getElementById('fv3dModel');
  if(sel){
    sel.innerHTML = FV_3D_MODELS.map(function(m){
      return '<option value="'+m.key+'"'+(_fv3dModelKey===m.key?' selected':'')+'>'+m.label+'</option>';
    }).join('');
  }
  if(!_fv3dDate) _fv3dDate=(typeof miamiToday==='function')?miamiToday():new Date().toISOString().slice(0,10);
  var dateInp=document.getElementById('fv3dDate');
  if(dateInp) dateInp.value=_fv3dDate;
  var dateWrap=document.getElementById('fv3dDateWrap');
  if(dateWrap) dateWrap.style.display=(typeof fv3dBookingSourceFor==='function'&&fv3dBookingSourceFor(_fv3dModelKey))?'flex':'none';
  var refreshBtn=document.getElementById('fv3dRefreshBtn');
  if(refreshBtn){
    var canRefresh=!!(typeof fv3dBookingSourceFor==='function'&&fv3dBookingSourceFor(_fv3dModelKey));
    refreshBtn.style.display=canRefresh?'inline-flex':'none';
  }
  if(typeof updateFv3dRefreshStatus==='function') updateFv3dRefreshStatus();
  setFv3dDate(_fv3dDate);
  if(typeof updateFv3dPricing==='function') updateFv3dPricing();
  else { renderFv3dFloorVisual(); renderFv3dReference(); }
}

/* Recompute schedule status from Miami today + BS Actual vs target.
   Future nights stay fut/tbd; past nights with Actual become beat/miss; past without Actual = nd. */
function recalcSchedStatuses(){
  TODAY = (typeof miamiToday==='function')
    ? miamiToday()
    : new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(new Date());
  SCHED.forEach(function(r){
    if(!r || r._s==='empty' || !r.d) return;
    if(r.tbd){ r.tbd=0; /* legacy TBD cleared */ }
    if(r.d > TODAY){ r._s='fut'; return; }
    var tgt = (typeof showTargets==='function') ? showTargets(r) : {bs_m:r.bs_m};
    var bsM = tgt && tgt.bs_m != null ? tgt.bs_m : r.bs_m;
    if(r.bs_a != null && bsM != null){
      var beat = r.bs_a >= bsM ? 1 : 0;
      r.beat = beat;
      r._s = beat ? 'beat' : 'miss';
      var fee = r.fee || r.cost;
      if(fee) r.roi_a = +(r.bs_a / fee).toFixed(4);
      if(fee && bsM) r.roi_t = +(bsM / fee).toFixed(4);
    } else {
      r._s = 'nd';
    }
  });
}

function syncLinkedTabsFromSched(rec){
  if(!rec || typeof FORECAST_DATA==='undefined') return;
  var venue=rec.venue||rec.v;
  FORECAST_DATA.forEach(function(e){
    if(!e || e.venue!==venue || e.date!==rec.d) return;
    if(rec.dj!=null) e.dj=rec.dj;
    if(rec.fee!=null){ e.djCost=rec.fee; e.fee=rec.fee; e.cost=rec.fee; }
    if(typeof _fcastEnrich==='function') _fcastEnrich(e);
  });
}
function go() {
  if(curView==='resident'){
    clearGlobalCalChrome();
    var resSub=document.getElementById('pgSub');
    if(resSub && typeof residentHere==='function') resSub.innerHTML='<span>'+residentHere().venue+' · Resident DJ</span>';
    if(typeof renderResidentCalendar==='function') renderResidentCalendar();
    return;
  }
  clearPyMapCache();
  recalcSchedStatuses();
  renderKPIs();
  if (curView==='calendar')    renderCal();
  else if (curView==='data' && typeof renderData==='function') renderData();
  else if (curView==='allshows')    renderAllShows();
  else if (curView==='mrecap' && typeof mrRenderPage==='function') mrRenderPage();
  else if (curView==='leaderboard') renderLeaderboard();
  else if (curView==='accounting'){ renderAccounting(); }
  else if (curView==='vip')         renderVIP();
  else if (curView==='forecast')    renderForecast();
  else if (curView==='basel' && typeof renderBaselTracker==='function') renderBaselTracker();
  else if (curView==='nye' && typeof renderNyeTracker==='function') renderNyeTracker();
  else if (curView==='access' && typeof renderAccess==='function') renderAccess();
  else if (curView==='roi-rules'&&typeof renderRoiRulesPage==='function') renderRoiRulesPage();
  else if (curView==='budget'){
    /* Venue AND year pills changed while already ON the budget tab   keep them in sync live */
    bgtVenue=curV; bgtYear=curYr; bgtMonth=null;
    if(_budgetInited) renderBudget();
  }
  else if (curView==='rolling' && typeof renderBookingPlan==='function') renderBookingPlan();
}

/* Hide calendar-only chrome (KPI strip + monthly budget banner) on other pages */
function clearGlobalCalChrome(){
  var kpiEl=document.getElementById('kpis');
  if(kpiEl){ kpiEl.style.display='none'; kpiEl.innerHTML=''; }
  var banner=document.getElementById('calBudgetBanner');
  if(banner){ banner.innerHTML=''; banner.style.display='none'; }
  var narr=document.getElementById('calNarrative');
  if(narr) narr.innerHTML='';
}
/*     KPIs                                                      */
function renderKPIs() {
  var kpiEl=document.getElementById('kpis');
  var banner=document.getElementById('calBudgetBanner');
  if(curView==='leaderboard'||curView==='budget'||curView==='rolling'||curView==='data'||curView==='finance'){
    clearGlobalCalChrome();
    if(curView==='leaderboard'){
      document.getElementById('pgSub').innerHTML = '<span>ROI Ranking · '+(typeof _lbFilterLabel==='function'?_lbFilterLabel():'all venues')+'</span>';
    } else if(curView==='finance'){
      /* Finance Approval writes its own subtitle. */
    } else if(curView==='data'){
      document.getElementById('pgSub').innerHTML = '<span>DATA</span>';
    } else if(curView==='rolling'){
      document.getElementById('pgSub').innerHTML = '<span>Weekly Meeting</span>';
    } else {
      document.getElementById('pgSub').innerHTML = '<span>'+(budgetSubTab==='planner'?'Budget Planner':'Overview')+'</span>';
    }
    return;
  }
  if(kpiEl) kpiEl.style.display='';
  if(banner) banner.style.display='';
  var mm = curView==='calendar' ? (curM<9?'0'+(curM+1):''+(curM+1)) : null;
  var mName = mm ? ['January','February','March','April','May','June','July','August','September','October','November','December'][curM]+' '+curYr : 'Full year '+curYr;
  var bsRecs = getBSRecs(curYr, curV, mm);
  var shows   = mm ? getShows(curYr, curV, mm) : getShows(curYr, curV);
  var measured = shows.filter(function(r){return r._s==='beat'||r._s==='miss';});
  var beats    = measured.filter(function(r){return r._s==='beat';});
  var br       = measured.length ? Math.round(beats.length/measured.length*100) : 0;
  var totalBS  = bsRecs.reduce(function(s,r){return s+(r.bs_a||0);},0);
  var totalBSM = bsRecs.reduce(function(s,r){return s+(r.bs_m||0);},0);
  var rois     = bsRecs.filter(function(r){return r.roi_a;}).map(function(r){return r.roi_a;});
  var avgROI   = rois.length ? (rois.reduce(function(a,b){return a+b;},0)/rois.length).toFixed(1)+'x' : '-';
  var upcoming = shows.filter(function(r){return r._s==='fut'||r._s==='tbd';}).length;
  /* "Total DJ cost"   every scheduled show's fee, matching the Budget-tab / banner definition
     exactly (SCHED-based, not limited to shows that already have BS actual data). */
  var scheduledShows = shows;
  var totalFee = scheduledShows.reduce(function(s,r){return s+(r.fee||r.cost||0);},0);
  var kpis = [
    {l:'Shows',          v:measured.length,         s:beats.length+' beat / '+(measured.length-beats.length)+' miss', c:''},
    {l:'Beat rate',      v:br+'%',                  s:mName, c:br>=60?'g':'r'},
    {l:'Avg ROI',        v:avgROI,                  s:'BS / DJ fee', c:'b'},
    {l:'BS Actual',      v:$k(totalBS),             s:'vs '+$k(totalBSM)+' target', c:totalBS>=totalBSM&&totalBSM?'g':''},
    {l:'BS Variance',    v:$kv(totalBS-totalBSM),   s:totalBS>=totalBSM?'above target':'below target', c:totalBS>=totalBSM&&totalBSM?'g':'r'},
    {l:'Total DJ cost',  v:$k(totalFee),            s:scheduledShows.length+' shows scheduled', c:''},
    {l:'Upcoming',       v:upcoming,                s:'scheduled', c:'b'},
  ];
  if(kpiEl) kpiEl.innerHTML = kpis.map(function(k){
    return '<div class="kpi '+(k.c?'kpi-'+k.c:'')+'"><div class="kpi-l">'+k.l+'</div><div class="kpi-v">'+k.v+'</div><div class="kpi-s">'+k.s+'</div></div>';
  }).join('');
  if(mm){
    mName = (typeof MN_FULL!=='undefined'?MN_FULL[curM]:mName)+' '+curYr+' <span style="font-weight:600;color:var(--ink3)">('+fiscalPeriodShortRange(curYr,curM)+')</span>';
  }
  var pgSub=document.getElementById('pgSub');
  if(pgSub) pgSub.innerHTML = curView==='calendar' ? '' : ('<span>'+curV+' &middot; '+mName+'</span>');
  updateTopbarLogo(curV);
  renderCalBudgetBanner(mm);
}

/*    Budget vs Scheduled Spend banner   shown on the Calendar itself   
   "Scheduled Spend" = sum of every DJ fee booked this month, whether
   already performed or still upcoming (matches the Budget tab's logic). */
function renderCalBudgetBanner(mm){
  var box=document.getElementById('calBudgetBanner');
  var narrBox=document.getElementById('calNarrative');
  if(!box) return;
  if(!mm){ box.innerHTML=''; if(narrBox) narrBox.innerHTML=''; return; } /* only show in single-month view, not full-year */
  var scheduledSpend = SCHED.filter(function(r){
    return (r.v||r.venue)===curV && r.d && r._s!=='empty' && inFiscalMonthFilter(r, curYr, mm);
  }).reduce(function(s,r){ return s+(r.fee||r.cost||0); },0);
  var budget = getMonthlyBudget(curV, curYr, mm);
  var variance = budget!=null ? budget-scheduledSpend : null;
  var pctUsed = budget ? Math.round(scheduledSpend/budget*100) : null;

  if(narrBox){
    narrBox.innerHTML = '<div class="bgt-narrative"><span class="bgt-narrative-ic">&#128202;</span>'+generateBudgetNarrative(curV,curYr,mm)+'</div>';
  }

  var h='<div class="cal-budget-banner">';
  h+='<div class="cal-budget-item"><span class="cal-budget-lbl">DJ Cost <b>(Scheduled Spend)</b></span><span class="cal-budget-val">'+$k(scheduledSpend)+'</span></div>';
  h+='<div class="cal-budget-item"><span class="cal-budget-lbl">Monthly Budget <b>(Target)</b></span><span class="cal-budget-val">'+(budget!=null?$k(budget):'not set')+'</span></div>';
  if(variance!=null){
    h+='<div class="cal-budget-item"><span class="cal-budget-lbl">Variance</span><span class="cal-budget-val '+(variance>=0?'pos':'neg')+'">'+$kv(variance)+'</span></div>';
    h+='<div class="cal-budget-item"><span class="cal-budget-lbl">Budget Used</span><span class="cal-budget-val '+(pctUsed>100?'neg':'pos')+'">'+pctUsed+'%</span></div>';
  }
  h+='</div>';
  box.innerHTML=h;
}

/*     CALENDAR                                                  */
var MN_FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
var DOW     = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];



function dlFile(content, filename, mime) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], {type:mime}));
  a.download = filename; a.click();
}


/*                                                                
   BUDGET v7   Calendar is source of truth
   Shows on calendar   aggregate to budget year grid
   ROI target set per month   drives projections
                                                                   */

var budgetSubTab  = 'overview';
var bgtVenue      = 'Casa Neos Beach Club';
var bgtYear       = 2027;
var bgtMonth      = null;
var bgtROITargets = {};   /* venue|yr|mm -> roi_t number */
var _budgetInited = false;
var _djTarget     = null;
var HIDE_V        = ['AVA Winter Park'];
var MNF = ['January','February','March','April','May','June',
           'July','August','September','October','November','December'];
var MNS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/*    formatters                                                   */
function $m(n){
  if(!n&&n!==0) return '-';
  var a=Math.abs(n),s=n<0?'-':'';
  if(a>=1e6) return s+'$'+(a/1e6).toFixed(2)+'M';
  if(a>=1000) return s+'$'+(a/1000).toFixed(1).replace(/\.0$/,'')+'K';
  return s+'$'+Math.round(a);
}
function $mv(n){
  if(n==null) return '-';
  var a=Math.abs(n),s=n>=0?'+':'-';
  if(a>=1e6) return s+'$'+(a/1e6).toFixed(2)+'M';
  if(a>=1000) return s+'$'+(a/1000).toFixed(1).replace(/\.0$/,'')+'K';
  return s+'$'+Math.round(a);
}


/*    historical stats from BS                                     */
function hs(venue, yr, mm) {
  var recs = BS.filter(function(r){
    return r.venue===venue && r.bs_a && r.d && inFiscalMonthFilter({d:r.d,_s:'ok'}, yr, mm);
  });
  if(!recs.length) return null;
  var paid  = recs.filter(function(r){return r.cost>0;});
  var meas  = recs.filter(function(r){return r.beat!=null;});
  var beats = meas.filter(function(r){return r.beat===1;});
  var rois  = recs.filter(function(r){return r.roi_a!=null;}).map(function(r){return r.roi_a;});
  var tBS   = recs.reduce(function(s,r){return s+r.bs_a;},0);
  var tFee  = paid.reduce(function(s,r){return s+r.cost;},0);
  return {
    n:recs.length, yr:yr, mm:mm||null,
    tBS:Math.round(tBS), tFee:Math.round(tFee),
    avgBS:Math.round(tBS/recs.length),
    avgFee:paid.length?Math.round(tFee/paid.length):0,
    beats:beats.length, meas:meas.length,
    br:meas.length?Math.round(beats.length/meas.length*100):null,
    avgROI:rois.length?+(rois.reduce(function(a,b){return a+b;},0)/rois.length).toFixed(2):null,
    shows:recs,
  };
}

/*    get/set ROI target per month                                 */
function roiKey(mm){ return bgtVenue+'|'+bgtYear+'|'+mm; }
function getRoiT(mm){
  var k=roiKey(mm);
  if(bgtROITargets[k]==null) bgtROITargets[k]=5; /* default 5x */
  return bgtROITargets[k];
}

/*    get 2027 shows from SCHED (live   uses IDX)                 */
function get27Shows(mm){
  return SCHED.filter(function(r){
    if((r.v||r.venue)!==bgtVenue || r._s==='empty' || !r.d) return false;
    return inFiscalMonthFilter(r, bgtYear, mm);
  }).sort(function(a,b){return a.d<b.d?-1:1;});
}

/*    month aggregates from live SCHED                            */
function monthAgg(mm){
  var shows=get27Shows(mm);
  var n=shows.length;
  var tFee=shows.reduce(function(s,r){return s+(r.cost||r.fee||0);},0);
  var roi_t=getRoiT(mm);
  /* Per-show projection: fee*tier OR bs_m (from minimum file) */
  var tProjBS=0, tBSTgt=0;
  shows.forEach(function(r){
    var f=r.cost||r.fee||0;
    if(f>0){
      var tgt=showTargets(r);
      var bs=tgt.bs_m!=null?tgt.bs_m:Math.round(f*(roi_t||5));
      tProjBS+=Math.round(bs);
      tBSTgt+=Math.round(bs);
    } else if(r.bs_m){
      tProjBS+=Math.round(r.bs_m);
      tBSTgt+=Math.round(r.bs_m);
    }
  });
  var tPY=shows.reduce(function(s,r){return s+(r.py_bs_a||0);},0)||null;
  return {n:n,tFee:tFee,roi_t:roi_t,projBS:tProjBS||null,bsTgt:tBSTgt||null,tPY:tPY,shows:shows};
}

/* Display DJ name as stored ? ? / ??? / ???? are valid and shown as entered. */
function djLabel(dj, empty){
  var s=fixKnownAccents(String(dj==null?'':dj)).trim();
  if(!s) return empty!=null?empty:'TBD';
  return s;
}
/* Live beat/ROI from SCHED ? same rules as ROI Ranking (not baked DJ_PROFILES). */
function liveDjPerfStats(name){
  var q=String(name||'').replace(/\?+/g,'').trim().toUpperCase();
  if(!q) return null;
  var n=0, beats=0, meas=0, tFee=0, tBS=0, rois=[], display='';
  SCHED.forEach(function(r){
    if(!r||r._s==='empty'||r.roi_a==null||!r.bs_a) return;
    var nkey=String(r.dj||'').replace(/\?+/g,'').trim().toUpperCase();
    if(nkey!==q) return;
    n++;
    rois.push(r.roi_a);
    if(r.roi_t) meas++;
    if(r.beat===1) beats++;
    tFee+=(r.fee||r.cost||0);
    tBS+=(r.bs_a||0);
    if(!display) display=r.dj;
  });
  if(!n) return null;
  return {
    n:n, beats:beats, meas:meas,
    beat_rate: meas?Math.round(beats/meas*100):0,
    avg_roi_a: +(rois.reduce(function(a,b){return a+b;},0)/rois.length).toFixed(1),
    avg_bs: Math.round(tBS/n),
    avg_fee: Math.round(tFee/n),
    display: display||name.trim()
  };
}
/*    DJ projection for picker                                    */
function djProj(name, fee){
  var raw=String(name||'').trim();
  if(!raw) return {bs:null,roi:null,p:null};
  var q=raw.replace(/\?+/g,'').trim().toUpperCase(), p=null;
  /* Pure placeholders like ???? ? no profile lookup, but name is valid */
  if(!q) return {bs:null,roi:null,p:null};
  for(var i=0;i<DJ_PROFILES.length;i++){
    if(DJ_PROFILES[i].name===q){p=DJ_PROFILES[i];break;}
    if(!p){var ws=q.split(/\s+/);for(var w=0;w<ws.length;w++){if(ws[w].length>=4&&DJ_PROFILES[i].name.indexOf(ws[w])>=0){p=DJ_PROFILES[i];break;}}}
  }
  var live=liveDjPerfStats(raw);
  if(live){
    if(p){
      p=Object.assign({}, p, {
        n:live.n, beats:live.beats, n_measured:live.meas,
        beat_rate:live.beat_rate, avg_roi_a:live.avg_roi_a,
        avg_bs:live.avg_bs, avg_fee:live.avg_fee
      });
    } else {
      p={name:q, display:live.display, n:live.n, beats:live.beats, n_measured:live.meas,
        beat_rate:live.beat_rate, avg_roi_a:live.avg_roi_a, avg_bs:live.avg_bs, avg_fee:live.avg_fee};
    }
  }
  if(!p) return {bs:null,roi:null,p:null};
  var f=fee||p.avg_fee||0;
  return {bs:p.avg_bs, roi:f>0?+(p.avg_bs/f).toFixed(2):null, p:p};
}

/*     INIT                                                      */

/*    Fee   BS Minimum tiers (from 2026 DJ file)    */
var FEE_TIERS=[
  {max:2000,   mult:18.5, label:'Under $2K'},
  {max:5000,   mult:8.0,  label:'$2K-$5K'},
  {max:8000,   mult:7.0,  label:'$5K-$8K'},
  {max:12000,  mult:6.5,  label:'$8K-$12K'},
  {max:20000,  mult:6.0,  label:'$12K-$20K'},
  {max:30000,  mult:5.0,  label:'$20K-$30K'},
  {max:50000,  mult:4.0,  label:'$30K-$50K'},
  {max:80000,  mult:3.0,  label:'$50K-$80K'},
  {max:120000, mult:2.5,  label:'$80K-$120K'},
  {max:999999, mult:2.0,  label:'$120K+'},
];
var REV_CTX={bs:9604301, label:'2026 CN BC'};
/*                                                                
   VENUE ROI RULES   per venue, per season, per day-of-week, per DJ fee tier
   Built from RDG_BS_ROI_.xlsx. Nearest-fee-tier lookup, editable in-app.
                                                                   */
var VENUE_ROI_RULES = {"Casa Neos Beach Club":{"days":["Saturday","Sunday"],"tableCats":["Diamond","Platinum","Prestige","Gold","Riverwalk"],"tiers":[{"fee":5000,"High":{"Saturday":{"roi":7.5,"sales":37500,"tables":{"Diamond":3000,"Platinum":1500,"Prestige":2000,"Gold":1000,"Riverwalk":500}},"Sunday":{"roi":10.0,"sales":50000,"tables":{"Diamond":3000,"Platinum":2000,"Prestige":2500,"Gold":1500,"Riverwalk":1000}}},"Low":{"Saturday":{"roi":7.5,"sales":37500,"tables":{"Diamond":3000,"Platinum":1500,"Prestige":2000,"Gold":1000,"Riverwalk":500}},"Sunday":{"roi":10.0,"sales":50000,"tables":{"Diamond":3000,"Platinum":2000,"Prestige":2500,"Gold":1500,"Riverwalk":1000}}}},{"fee":10000,"High":{"Saturday":{"roi":6.5,"sales":65000,"tables":{"Diamond":4000,"Platinum":3000,"Prestige":3500,"Gold":1500,"Riverwalk":500}},"Sunday":{"roi":8.5,"sales":85000,"tables":{"Diamond":5000,"Platinum":3500,"Prestige":4000,"Gold":2000,"Riverwalk":1500}}},"Low":{"Saturday":{"roi":5.0,"sales":50000,"tables":{"Diamond":3500,"Platinum":2000,"Prestige":2500,"Gold":1500,"Riverwalk":500}},"Sunday":{"roi":6.0,"sales":60000,"tables":{"Diamond":4000,"Platinum":2500,"Prestige":3000,"Gold":1500,"Riverwalk":500}}}},{"fee":15000,"High":{"Saturday":{"roi":5.5,"sales":82500,"tables":{"Diamond":5500,"Platinum":3000,"Prestige":4000,"Gold":2500,"Riverwalk":1500}},"Sunday":{"roi":7.0,"sales":105000,"tables":{"Diamond":6000,"Platinum":4500,"Prestige":5000,"Gold":3000,"Riverwalk":1500}}},"Low":{"Saturday":{"roi":3.5,"sales":52500,"tables":{"Diamond":3500,"Platinum":2000,"Prestige":2500,"Gold":1500,"Riverwalk":500}},"Sunday":{"roi":4.5,"sales":67500,"tables":{"Diamond":4000,"Platinum":3000,"Prestige":3500,"Gold":2000,"Riverwalk":500}}}},{"fee":25000,"High":{"Saturday":{"roi":3.7,"sales":92500,"tables":{"Diamond":5500,"Platinum":3500,"Prestige":4500,"Gold":3000,"Riverwalk":2000}},"Sunday":{"roi":5.0,"sales":125000,"tables":{"Diamond":7000,"Platinum":5000,"Prestige":5500,"Gold":4000,"Riverwalk":2500}}},"Low":{"Saturday":{"roi":3.0,"sales":75000,"tables":{"Diamond":4500,"Platinum":3000,"Prestige":3500,"Gold":2500,"Riverwalk":1000}},"Sunday":{"roi":4.0,"sales":100000,"tables":{"Diamond":6000,"Platinum":4000,"Prestige":5500,"Gold":3500,"Riverwalk":1000}}}},{"fee":35000,"High":{"Saturday":{"roi":3.0,"sales":105000,"tables":{"Diamond":6500,"Platinum":4000,"Prestige":5500,"Gold":3000,"Riverwalk":2000}},"Sunday":{"roi":4.0,"sales":140000,"tables":{"Diamond":8000,"Platinum":5500,"Prestige":6000,"Gold":4500,"Riverwalk":3000}}},"Low":{"Saturday":{"roi":2.5,"sales":87500,"tables":{"Diamond":5000,"Platinum":3500,"Prestige":4000,"Gold":3000,"Riverwalk":2000}},"Sunday":{"roi":3.2,"sales":112000,"tables":{"Diamond":6500,"Platinum":4500,"Prestige":5500,"Gold":3000,"Riverwalk":2000}}}},{"fee":45000,"High":{"Saturday":{"roi":2.5,"sales":112500,"tables":{"Diamond":6500,"Platinum":4500,"Prestige":5500,"Gold":3000,"Riverwalk":2000}},"Sunday":{"roi":3.5,"sales":157500,"tables":{"Diamond":8500,"Platinum":6500,"Prestige":7000,"Gold":4500,"Riverwalk":3000}}},"Low":{"Saturday":{"roi":2.2,"sales":99000,"tables":{"Diamond":5500,"Platinum":4000,"Prestige":4500,"Gold":3000,"Riverwalk":2000}},"Sunday":{"roi":3.0,"sales":135000,"tables":{"Diamond":8000,"Platinum":5500,"Prestige":6500,"Gold":4000,"Riverwalk":2000}}}},{"fee":55000,"High":{"Saturday":{"roi":2.2,"sales":121000,"tables":{"Diamond":7000,"Platinum":5000,"Prestige":6000,"Gold":3000,"Riverwalk":2000}},"Sunday":{"roi":3.0,"sales":165000,"tables":{"Diamond":8500,"Platinum":7000,"Prestige":7500,"Gold":5000,"Riverwalk":3000}}},"Low":{"Saturday":{"roi":2.0,"sales":110000,"tables":{"Diamond":7000,"Platinum":4500,"Prestige":5000,"Gold":3000,"Riverwalk":2000}},"Sunday":{"roi":2.6,"sales":143000,"tables":{"Diamond":8500,"Platinum":6000,"Prestige":6500,"Gold":4000,"Riverwalk":2500}}}},{"fee":65000,"High":{"Saturday":{"roi":2.0,"sales":130000,"tables":{"Diamond":7500,"Platinum":5500,"Prestige":6000,"Gold":3500,"Riverwalk":2000}},"Sunday":{"roi":2.8,"sales":182000,"tables":{"Diamond":9000,"Platinum":7000,"Prestige":7500,"Gold":6500,"Riverwalk":4500}}},"Low":{"Saturday":{"roi":2.0,"sales":130000,"tables":{"Diamond":7500,"Platinum":5500,"Prestige":6000,"Gold":3500,"Riverwalk":2000}},"Sunday":{"roi":2.4,"sales":156000,"tables":{"Diamond":8500,"Platinum":6500,"Prestige":7000,"Gold":5000,"Riverwalk":2500}}}},{"fee":75000,"High":{"Saturday":{"roi":2.0,"sales":150000,"tables":{"Diamond":8500,"Platinum":6000,"Prestige":6500,"Gold":4500,"Riverwalk":3000}},"Sunday":{"roi":2.5,"sales":187500,"tables":{"Diamond":9500,"Platinum":7500,"Prestige":8500,"Gold":6000,"Riverwalk":4000}}},"Low":{"Saturday":{"roi":2.0,"sales":150000,"tables":{"Diamond":8500,"Platinum":6000,"Prestige":6500,"Gold":4500,"Riverwalk":3000}},"Sunday":{"roi":2.2,"sales":165000,"tables":{"Diamond":9000,"Platinum":6500,"Prestige":7500,"Gold":5000,"Riverwalk":3500}}}},{"fee":85000,"High":{"Saturday":{"roi":2.0,"sales":170000,"tables":{"Diamond":10000,"Platinum":7000,"Prestige":8000,"Gold":4500,"Riverwalk":3000}}},"Low":{"Saturday":{"roi":2.0,"sales":170000,"tables":{"Diamond":10000,"Platinum":7000,"Prestige":8000,"Gold":5000,"Riverwalk":3000}},"Sunday":{"roi":2.0,"sales":170000,"tables":{"Diamond":10000,"Platinum":7000,"Prestige":8000,"Gold":5000,"Riverwalk":3000}}}}],"highSeasonMonths":[11,12,1,2,3,4]},"Casa Neos Lounge":{"days":["Thursday","Friday","Saturday","Sunday"],"tableCats":["Diamond","Platinium","Gold"],"tiers":[{"fee":5000,"High":{"Thursday":{"roi":5.5,"sales":27500,"tables":{"Diamond":2000,"Platinium":1000,"Gold":500}},"Friday":{"roi":9.0,"sales":45000,"tables":{"Diamond":3000,"Platinium":2000,"Gold":1500}},"Saturday":{"roi":9.0,"sales":45000,"tables":{"Diamond":3000,"Platinium":2000,"Gold":1500}},"Sunday":{"roi":4.0,"sales":20000,"tables":{"Diamond":1500,"Platinium":1000,"Gold":500}}},"Low":{"Thursday":{"roi":5.0,"sales":25000,"tables":{"Diamond":1500,"Platinium":1000,"Gold":750}},"Friday":{"roi":9.0,"sales":45000,"tables":{"Diamond":3000,"Platinium":2000,"Gold":1000}},"Saturday":{"roi":9.0,"sales":45000,"tables":{"Diamond":3000,"Platinium":2000,"Gold":1000}},"Sunday":{"roi":4.0,"sales":20000,"tables":{"Diamond":1500,"Platinium":1000,"Gold":500}}}},{"fee":15000,"High":{"Thursday":{"roi":2.5,"sales":37500,"tables":{"Diamond":2500,"Platinium":1500,"Gold":1000}},"Friday":{"roi":4.0,"sales":60000,"tables":{"Diamond":4000,"Platinium":2500,"Gold":2000}},"Saturday":{"roi":4.0,"sales":60000,"tables":{"Diamond":4000,"Platinium":2500,"Gold":2000}},"Sunday":{"roi":2.5,"sales":37500,"tables":{"Diamond":2500,"Platinium":1500,"Gold":1000}}},"Low":{"Thursday":{"roi":2.2,"sales":33000,"tables":{"Diamond":2000,"Platinium":1500,"Gold":1000}},"Friday":{"roi":3.5,"sales":52500,"tables":{"Diamond":4000,"Platinium":2000,"Gold":1000}},"Saturday":{"roi":3.5,"sales":52500,"tables":{"Diamond":4000,"Platinium":2000,"Gold":1000}},"Sunday":{"roi":2.2,"sales":33000,"tables":{"Diamond":2000,"Platinium":1500,"Gold":1000}}}},{"fee":25000,"High":{"Thursday":{"roi":2.5,"sales":62500,"tables":{"Diamond":4000,"Platinium":2500,"Gold":2000}},"Friday":{"roi":3.5,"sales":87500,"tables":{"Diamond":5000,"Platinium":4000,"Gold":3500}},"Saturday":{"roi":3.5,"sales":87500,"tables":{"Diamond":5000,"Platinium":4000,"Gold":3500}},"Sunday":{"roi":2.0,"sales":50000,"tables":{"Diamond":3000,"Platinium":2500,"Gold":1500}}},"Low":{"Thursday":{"roi":2.3,"sales":57500,"tables":{"Diamond":3500,"Platinium":2500,"Gold":2000}},"Friday":{"roi":3.3,"sales":82500,"tables":{"Diamond":5000,"Platinium":4000,"Gold":2500}},"Saturday":{"roi":3.3,"sales":82500,"tables":{"Diamond":5000,"Platinium":4000,"Gold":2500}},"Sunday":{"roi":2.0,"sales":50000,"tables":{"Diamond":3500,"Platinium":2000,"Gold":1500}}}},{"fee":35000,"High":{"Thursday":{"roi":2.3,"sales":80500,"tables":{"Diamond":5000,"Platinium":3500,"Gold":3000}},"Friday":{"roi":3.0,"sales":105000,"tables":{"Diamond":6000,"Platinium":5000,"Gold":4000}},"Saturday":{"roi":3.0,"sales":105000,"tables":{"Diamond":6000,"Platinium":5000,"Gold":4000}},"Sunday":{"roi":2.0,"sales":70000,"tables":{"Diamond":4500,"Platinium":3000,"Gold":2500}}},"Low":{"Thursday":{"roi":2.1,"sales":73500,"tables":{"Diamond":4500,"Platinium":3500,"Gold":2000}},"Friday":{"roi":2.4,"sales":84000,"tables":{"Diamond":5000,"Platinium":4000,"Gold":3000}},"Saturday":{"roi":2.4,"sales":84000,"tables":{"Diamond":5000,"Platinium":4000,"Gold":3000}},"Sunday":{"roi":2.0,"sales":70000,"tables":{"Diamond":4000,"Platinium":3500,"Gold":2500}}}},{"fee":45000,"High":{"Thursday":{"roi":2.0,"sales":90000,"tables":{"Diamond":5000,"Platinium":4500,"Gold":3500}},"Friday":{"roi":2.4,"sales":108000,"tables":{"Diamond":6000,"Platinium":5500,"Gold":4000}},"Saturday":{"roi":2.4,"sales":108000,"tables":{"Diamond":6000,"Platinium":5500,"Gold":4000}},"Sunday":{"roi":2.0,"sales":90000,"tables":{"Diamond":5000,"Platinium":4500,"Gold":3500}}},"Low":{"Thursday":{"roi":2.0,"sales":90000,"tables":{"Diamond":5000,"Platinium":4500,"Gold":3500}},"Friday":{"roi":2.0,"sales":90000,"tables":{"Diamond":5000,"Platinium":4500,"Gold":3500}},"Saturday":{"roi":2.0,"sales":90000,"tables":{"Diamond":5000,"Platinium":4500,"Gold":3500}},"Sunday":{"roi":2.0,"sales":90000,"tables":{"Diamond":5000,"Platinium":4500,"Gold":3500}}}},{"fee":55000,"High":{"Thursday":{"roi":2.0,"sales":110000,"tables":{"Diamond":7000,"Platinium":5000,"Gold":3500}},"Friday":{"roi":2.0,"sales":110000,"tables":{"Diamond":7000,"Platinium":5000,"Gold":3500}},"Saturday":{"roi":2.0,"sales":110000,"tables":{"Diamond":7000,"Platinium":5000,"Gold":3500}},"Sunday":{"roi":2.0,"sales":110000,"tables":{"Diamond":7000,"Platinium":5000,"Gold":3500}}},"Low":{"Thursday":{"roi":2.0,"sales":110000,"tables":{"Diamond":6500,"Platinium":5000,"Gold":4500}},"Friday":{"roi":2.0,"sales":110000,"tables":{"Diamond":6500,"Platinium":5000,"Gold":4500}},"Saturday":{"roi":2.0,"sales":110000,"tables":{"Diamond":6500,"Platinium":5000,"Gold":4500}},"Sunday":{"roi":2.0,"sales":110000,"tables":{"Diamond":6500,"Platinium":5000,"Gold":4500}}}}],"highSeasonMonths":[11,12,1,2,3,4]},"MILA Lounge":{"days":["Wednesday","Thursday","Friday","Saturday"],"tableCats":["Diamond","Prestige","Gold"],"tiers":[{"fee":5000,"High":{"Wednesday":{"roi":3.0,"sales":15000,"tables":{"Diamond":1500,"Prestige":500,"Gold":500}},"Thursday":{"roi":5.0,"sales":25000,"tables":{"Diamond":2000,"Prestige":1500,"Gold":1000}},"Friday":{"roi":9.0,"sales":45000,"tables":{"Diamond":3500,"Prestige":3000,"Gold":2000}},"Saturday":{"roi":9.0,"sales":45000,"tables":{"Diamond":3500,"Prestige":3000,"Gold":2000}}},"Low":{"Wednesday":{"roi":3.0,"sales":15000,"tables":{"Diamond":1500,"Prestige":500,"Gold":500}},"Thursday":{"roi":5.0,"sales":25000,"tables":{"Diamond":2000,"Prestige":1500,"Gold":1000}},"Friday":{"roi":8.0,"sales":40000,"tables":{"Diamond":3000,"Prestige":2500,"Gold":2000}},"Saturday":{"roi":8.0,"sales":40000,"tables":{"Diamond":3000,"Prestige":2500,"Gold":2000}}}},{"fee":15000,"High":{"Wednesday":{"roi":2.0,"sales":30000,"tables":{"Diamond":3000,"Prestige":2000,"Gold":750}},"Thursday":{"roi":2.5,"sales":37500,"tables":{"Diamond":3000,"Prestige":2500,"Gold":1500}},"Friday":{"roi":3.5,"sales":52500,"tables":{"Diamond":4000,"Prestige":3000,"Gold":2500}},"Saturday":{"roi":3.5,"sales":52500,"tables":{"Diamond":4000,"Prestige":3000,"Gold":2500}}},"Low":{"Wednesday":{"roi":2.0,"sales":30000,"tables":{"Diamond":3000,"Prestige":2000,"Gold":750}},"Thursday":{"roi":2.0,"sales":30000,"tables":{"Diamond":3000,"Prestige":2000,"Gold":750}},"Friday":{"roi":3.0,"sales":45000,"tables":{"Diamond":3500,"Prestige":3000,"Gold":2000}},"Saturday":{"roi":3.0,"sales":45000,"tables":{"Diamond":3500,"Prestige":3000,"Gold":2000}}}},{"fee":25000,"High":{"Wednesday":{"roi":2.0,"sales":50000,"tables":{"Diamond":4000,"Prestige":3000,"Gold":2500}},"Thursday":{"roi":2.0,"sales":50000,"tables":{"Diamond":4000,"Prestige":3000,"Gold":2500}},"Friday":{"roi":2.7,"sales":67500,"tables":{"Diamond":5000,"Prestige":4000,"Gold":3500}},"Saturday":{"roi":2.7,"sales":67500,"tables":{"Diamond":5000,"Prestige":4000,"Gold":3500}}},"Low":{"Wednesday":{"roi":2.0,"sales":50000,"tables":{"Diamond":4000,"Prestige":3000,"Gold":2500}},"Thursday":{"roi":2.0,"sales":50000,"tables":{"Diamond":4000,"Prestige":3000,"Gold":2500}},"Friday":{"roi":2.2,"sales":55000,"tables":{"Diamond":4500,"Prestige":3000,"Gold":2500}},"Saturday":{"roi":2.2,"sales":55000,"tables":{"Diamond":4500,"Prestige":3000,"Gold":2500}}}},{"fee":35000,"High":{"Wednesday":{"roi":2.0,"sales":70000,"tables":{"Diamond":5000,"Prestige":4500,"Gold":3500}},"Thursday":{"roi":2.0,"sales":80000,"tables":{"Diamond":6000,"Prestige":4500,"Gold":4000}},"Friday":{"roi":2.5,"sales":87500,"tables":{"Diamond":6500,"Prestige":5000,"Gold":4500}},"Saturday":{"roi":2.5,"sales":87500,"tables":{"Diamond":6500,"Prestige":5000,"Gold":4500}}},"Low":{"Wednesday":{"roi":2.0,"sales":70000,"tables":{"Diamond":5500,"Prestige":4000,"Gold":3500}},"Thursday":{"roi":2.0,"sales":70000,"tables":{"Diamond":5500,"Prestige":4000,"Gold":3500}},"Friday":{"roi":2.2,"sales":77000,"tables":{"Diamond":6000,"Prestige":5000,"Gold":3500}},"Saturday":{"roi":2.2,"sales":77000,"tables":{"Diamond":6000,"Prestige":5000,"Gold":3500}}}}],"highSeasonMonths":[11,12,1,2,3,4]}};

/* Sunset Rituals Rooftop Edition — Casa Neos Beach Club Aug 1–Oct 4 only.
   Visible under Venue ROI Rules; applied automatically for Beach Club dates in that window. */
var CNBC_SUMMER_ROOF_KEY = 'Casa Neos Beach Club Summer Roof';
var CNBC_SUMMER_ROOF_DEFAULT = (function(){
  function day(roi, sales, d, p, pr, g){
    return {roi:roi, sales:sales, tables:{Diamond:d, Platinum:p, Prestige:pr, Gold:g}};
  }
  function tier(fee, sat, sun){
    var block={Saturday:sat, Sunday:sun};
    return {fee:fee, High:JSON.parse(JSON.stringify(block)), Low:JSON.parse(JSON.stringify(block))};
  }
  return {
    label:'Sunset Rituals Rooftop Edition',
    appliesTo:'Casa Neos Beach Club',
    floorPlan:'casa-neos-beach-club-summer',
    months:[8,9],
    days:['Saturday','Sunday'],
    tableCats:['Diamond','Platinum','Prestige','Gold'],
    highSeasonMonths:[8,9],
    tiers:[
      tier(5000,  day(7.5,37500,3000,1500,2000,1000), day(10,50000,4000,2000,3000,1000)),
      tier(10000, day(5,50000,4000,2000,3000,1000),   day(6,60000,5000,2000,4000,1000)),
      tier(15000, day(3.5,52500,4000,2000,3000,1000), day(4.5,67500,5000,2500,4000,1500)),
      tier(20000, day(3,60000,4000,2500,3000,2000),   day(4,80000,5000,3500,4500,2500))
    ]
  };
})();
VENUE_ROI_RULES[CNBC_SUMMER_ROOF_KEY]=CNBC_SUMMER_ROOF_DEFAULT;
function ensureCnbcSummerRoofRules(){
  if(!VENUE_ROI_RULES[CNBC_SUMMER_ROOF_KEY]){
    VENUE_ROI_RULES[CNBC_SUMMER_ROOF_KEY]=JSON.parse(JSON.stringify(CNBC_SUMMER_ROOF_DEFAULT));
  }
  var summer=VENUE_ROI_RULES[CNBC_SUMMER_ROOF_KEY];
  if(summer&&!summer.floorPlan) summer.floorPlan='casa-neos-beach-club-summer';
  if(summer&&!summer.appliesTo) summer.appliesTo='Casa Neos Beach Club';
}

/* Current Beach Club rules from Oct 17 onward. ROI and BS anchors remain the
   approved Beach Club rules; inventory follows the current four sellable tiers. */
var CNBC_CURRENT_KEY = 'Casa Neos Beach Club Current';
function _buildCnbcCurrentRules(){
  var out=_cloneVenueRules('Casa Neos Beach Club');
  if(!out) return null;
  out.label='Casa Neos Beach Club Current';
  out.appliesTo='Casa Neos Beach Club';
  out.floorPlan='casa-neos-beach-club-oct17';
  out.tableCats=['Diamond','Prestige','Platinum','Gold'];
  (out.tiers||[]).forEach(function(tier){
    ['High','Low'].forEach(function(season){
      Object.keys(tier[season]||{}).forEach(function(day){
        var old=(tier[season][day]&&tier[season][day].tables)||{};
        tier[season][day].tables={
          Diamond:+old.Diamond||0,
          Prestige:+old.Prestige||0,
          Platinum:+old.Platinum||0,
          Gold:+old.Gold||0
        };
      });
    });
  });
  return out;
}
function ensureCnbcCurrentRules(){
  var repaired=false;
  if(!VENUE_ROI_RULES[CNBC_CURRENT_KEY]){
    var seeded=_buildCnbcCurrentRules();
    if(seeded) VENUE_ROI_RULES[CNBC_CURRENT_KEY]=seeded;
  }
  var current=VENUE_ROI_RULES[CNBC_CURRENT_KEY];
  if(!current) return;
  current.label='Casa Neos Beach Club Current';
  current.appliesTo='Casa Neos Beach Club';
  /* CASA NEOS BC DECEMBER, Casa Neos Beach Club, and Casa Neos Parcel are the active plans.
     Retired plans fall back to CASA NEOS BC DECEMBER. */
  if(current.floorPlan!=='casa-neos-beach-club-dec2026' && current.floorPlan!=='casa-neos-beach-club-oct17' && current.floorPlan!=='casa-neos-beach-club-basel'){
    current.floorPlan='casa-neos-beach-club-dec2026';
  }
  var wantCats=(typeof roiTableCatsFromFloorPlan==='function' && roiTableCatsFromFloorPlan(current.floorPlan))
    || ((current.floorPlan==='casa-neos-beach-club-dec2026')
      ? ['Diamond','Gold','Essential','Reserve','Slip']
      : ['Diamond','Prestige','Platinum','Gold']);
  if(!current.tableCats || current.tableCats.join('|')!==wantCats.join('|')){
    current.tableCats=wantCats.slice();
    repaired=true;
    (current.tiers||[]).forEach(function(tier){
      ['High','Low'].forEach(function(season){
        Object.keys(tier[season]||{}).forEach(function(day){
          var old=(tier[season][day]&&tier[season][day].tables)||{};
          var next={};
          Object.keys(old).forEach(function(k){ next[k]=+old[k]||0; });
          wantCats.forEach(function(c){ if(next[c]==null) next[c]=0; });
          tier[season][day].tables=next;
        });
      });
    });
  }
  /*
    Oct 17 Beach Club was once saved with every sellable-tier minimum set to
    zero. Those are malformed rules, not a valid "no minimum" configuration.
    Recover only that all-zero record from the approved regular Beach Club
    minimums; never touch its ROI/BS targets or any other venue's rules.
  */
  var src=VENUE_ROI_RULES['Casa Neos Beach Club'];
  var cats=['Diamond','Prestige','Platinum','Gold'];
  var hasMin=false;
  (current.tiers||[]).forEach(function(tier){
    ['High','Low'].forEach(function(season){
      Object.keys(tier[season]||{}).forEach(function(day){
        var tables=(tier[season][day]&&tier[season][day].tables)||{};
        cats.forEach(function(cat){ if((+tables[cat]||0)>0) hasMin=true; });
      });
    });
  });
  if(!hasMin && src && src.tiers && src.tiers.length){
    (current.tiers||[]).forEach(function(tier, ti){
      var source=(src.tiers||[]).filter(function(t){ return +t.fee===+tier.fee; })[0] || (src.tiers||[])[ti];
      if(!source) return;
      ['High','Low'].forEach(function(season){
        Object.keys(tier[season]||{}).forEach(function(day){
          var slot=tier[season][day];
          var from=source[season]&&source[season][day];
          if(!slot||!from||!from.tables) return;
          if(!slot.tables) slot.tables={};
          cats.forEach(function(cat){
            var n=+from.tables[cat]||0;
            if(n>0) slot.tables[cat]=n;
          });
          repaired=true;
        });
      });
    });
  }
  return repaired;
}

/* Casa Neos Lounge remodel (After Dark) — Sep 25–Sep 30, 2026. Different tiers than classic
   (adds Prestige; Platinum replaces “Platinium”). Oct 1 floor replaces it. */
var CNL_REMODEL_KEY = 'Casa Neos Lounge Remodel';
var CNL_OCT_KEY = 'Casa Neos Lounge Oct';
var CNL_OCT_FLOOR_MINS = {Diamond:3500, Prestige:3000, Platinum:2500, Gold:1500};
function _buildCnlRemodelDefaultFromClassic(){
  var classic=VENUE_ROI_RULES['Casa Neos Lounge'];
  if(!classic) return null;
  var out=JSON.parse(JSON.stringify(classic));
  out.label='After Dark remodel';
  out.appliesTo='Casa Neos Lounge';
  out.floorPlan='casa-neos-lounge-new';
  out.fromDate='2026-09-25';
  out.tableCats=['Diamond','Prestige','Platinum','Gold'];
  (out.tiers||[]).forEach(function(tier){
    ['High','Low'].forEach(function(season){
      Object.keys(tier[season]||{}).forEach(function(day){
        var t=(tier[season][day]&&tier[season][day].tables)||{};
        var plat=t.Platinum!=null?+t.Platinum:(t.Platinium!=null?+t.Platinium:0);
        var dia=+t.Diamond||0;
        var prest=Math.round(((dia+plat)/2)/100)*100;
        if(!prest) prest=2500;
        tier[season][day].tables={
          Diamond:dia,
          Prestige:prest,
          Platinum:plat,
          Gold:+t.Gold||0
        };
      });
    });
  });
  return out;
}
function ensureCnlRemodelRules(){
  if(!VENUE_ROI_RULES[CNL_REMODEL_KEY]){
    var seeded=_buildCnlRemodelDefaultFromClassic();
    if(seeded) VENUE_ROI_RULES[CNL_REMODEL_KEY]=seeded;
  }
  var rem=VENUE_ROI_RULES[CNL_REMODEL_KEY];
  if(rem){
    if(!rem.floorPlan) rem.floorPlan='casa-neos-lounge-new';
    if(!rem.appliesTo) rem.appliesTo='Casa Neos Lounge';
    if(!rem.fromDate) rem.fromDate='2026-09-25';
    if(!rem.tableCats||rem.tableCats.indexOf('Prestige')<0){
      rem.tableCats=['Diamond','Prestige','Platinum','Gold'];
    }
    if(!rem.toDate) rem.toDate='2026-09-30';
  }
}
function _buildCnlOctDefaultFromRemodel(){
  ensureCnlRemodelRules();
  var rem=VENUE_ROI_RULES[CNL_REMODEL_KEY];
  if(!rem) return null;
  var out=JSON.parse(JSON.stringify(rem));
  out.label='Oct 1 floor';
  out.appliesTo='Casa Neos Lounge';
  out.floorPlan='casa-neos-lounge-oct';
  out.fromDate='2026-10-01';
  delete out.toDate;
  out.tableCats=['Diamond','Prestige','Platinum','Gold'];
  (out.tiers||[]).forEach(function(tier){
    ['High','Low'].forEach(function(season){
      Object.keys(tier[season]||{}).forEach(function(day){
        var tables=(tier[season][day]&&tier[season][day].tables)||{};
        var next={};
        out.tableCats.forEach(function(cat){
          var v=+tables[cat]||0;
          var floor=+CNL_OCT_FLOOR_MINS[cat]||0;
          next[cat]=v<floor?floor:v;
        });
        tier[season][day].tables=next;
      });
    });
  });
  return out;
}
function ensureCnlOctRules(){
  if(!VENUE_ROI_RULES[CNL_OCT_KEY]){
    var seeded=_buildCnlOctDefaultFromRemodel();
    if(seeded) VENUE_ROI_RULES[CNL_OCT_KEY]=seeded;
  }
  var oct=VENUE_ROI_RULES[CNL_OCT_KEY];
  if(oct){
    if(!oct.floorPlan) oct.floorPlan='casa-neos-lounge-oct';
    if(!oct.appliesTo) oct.appliesTo='Casa Neos Lounge';
    if(!oct.fromDate) oct.fromDate='2026-10-01';
    if(!oct.tableCats||oct.tableCats.indexOf('Prestige')<0){
      oct.tableCats=['Diamond','Prestige','Platinum','Gold'];
    }
  }
}
function ensureVenueRulesFloorPlanBindings(){
  ensureCnbcSummerRoofRules();
  var repairedCnbc=ensureCnbcCurrentRules();
  ensureCnlRemodelRules();
  ensureCnlOctRules();
  var bc=VENUE_ROI_RULES['Casa Neos Beach Club'];
  if(bc&&!bc.floorPlan){ bc.floorPlan='casa-neos-beach-club'; bc.appliesTo='Casa Neos Beach Club'; }
  var cnl=VENUE_ROI_RULES['Casa Neos Lounge'];
  if(cnl&&!cnl.floorPlan){ cnl.floorPlan='casa-neos-lounge'; cnl.appliesTo='Casa Neos Lounge'; }
  var mila=VENUE_ROI_RULES['MILA Lounge'];
  if(mila&&!mila.floorPlan){ mila.floorPlan='mila-lounge'; mila.appliesTo='MILA Lounge'; }
  return repairedCnbc;
}
function roiRulesTabVisible(key){
  return key===CNBC_CURRENT_KEY || key==='MILA Lounge' || key===CNL_OCT_KEY;
}
/* Active Beach Club plans only. Classic, rooftop, and the Oct 5 waterfront stay on the nights that already use them. */
function roiActiveBeachFloorPlans(){
  return [
    {v:'casa-neos-beach-club-dec2026', l:'CASA NEOS BC DECEMBER'},
    {v:'casa-neos-beach-club-oct17', l:'Casa Neos Beach Club'},
    {v:'casa-neos-beach-club-basel', l:'Casa Neos Parcel'}
  ];
}
function roiFloorPlanPublicName(preset){
  if(preset==='casa-neos-beach-club-dec2026') return 'CASA NEOS BC DECEMBER';
  if(preset==='casa-neos-beach-club-oct17') return 'Casa Neos Beach Club';
  if(preset==='casa-neos-beach-club-basel') return 'Casa Neos Parcel';
  return '';
}
function roiFloorPlanOptionsForVenue(venue){
  var v=venue||'';
  var opts=[];
  if(v===CNBC_CURRENT_KEY||v==='Casa Neos Beach Club'||v===CNBC_SUMMER_ROOF_KEY){
    opts=roiActiveBeachFloorPlans();
  }else if(v===CNL_OCT_KEY){
    opts=[
      {v:'casa-neos-lounge-oct', l:'Oct 1 floor — Diamond 7 · Prestige 3 · Platinum 3 · Gold 2'}
    ];
  }else if(v==='MILA Lounge'){
    opts=[{v:'mila-lounge', l:'MILA Lounge'}];
  }else if(v==='Casa Neos Lounge'||v===CNL_REMODEL_KEY){
    opts=[
      {v:'casa-neos-lounge', l:'Classic lounge (pre–Sep 25)'},
      {v:'casa-neos-lounge-new', l:'After Dark remodel (Sep 25–30) — Prestige tier'},
      {v:'casa-neos-lounge-oct', l:'Oct 1 floor — Diamond 7 · Prestige 3 · Platinum 3 · Gold 2'}
    ];
  }
  return opts;
}
function roiTableCatsFromFloorPlan(floorPlanKey){
  var pre=typeof fv3dPresetFor==='function'?fv3dPresetFor(floorPlanKey):null;
  var tableKey=(pre&&pre.tableKey)||floorPlanKey;
  var tiers=(typeof FV_3D_TABLES!=='undefined'&&FV_3D_TABLES[tableKey])?FV_3D_TABLES[tableKey]:[];
  if(!tiers.length) return null;
  var order=['ESSENTIAL','PREMIER','GRAND','SELECT','SIGNATURE','RESERVE','SLIP','DIAMOND','PRESTIGE','PLATINUM','GOLD','RIVERWALK','LOUNGE'];
  var names=tiers.map(function(t){ return String(t.name||'').toUpperCase(); });
  names.sort(function(a,b){
    var ia=order.indexOf(a), ib=order.indexOf(b);
    if(ia<0) ia=99; if(ib<0) ib=99;
    return ia-ib||a.localeCompare(b);
  });
  var cats=names.map(function(u){
    return u.charAt(0)+u.slice(1).toLowerCase();
  });
  /* Classic Lounge ROI spelling */
  if(floorPlanKey==='casa-neos-lounge'){
    cats=cats.map(function(c){ return c==='Platinum'?'Platinium':c; });
  }
  return cats;
}
/* Remap tier table mins when switching floor plans (e.g. classic Lounge → remodel adds Prestige). */
function roiApplyFloorPlanToRules(rules, planKey){
  if(!rules||!planKey) return false;
  var oldCats=(rules.tableCats||[]).slice();
  rules.floorPlan=planKey;
  var newCats=roiTableCatsFromFloorPlan(planKey);
  if(!newCats||!newCats.length) return true;
  function lookupOld(nc, oldT){
    var nn=roiNormTierName(nc);
    var keys=Object.keys(oldT||{});
    for(var i=0;i<keys.length;i++){
      if(roiNormTierName(keys[i])===nn) return +oldT[keys[i]]||0;
    }
    if(nn==='PRESTIGE'){
      var d=0, p=0;
      keys.forEach(function(k){
        var kn=roiNormTierName(k);
        if(kn==='DIAMOND') d=+oldT[k]||0;
        if(kn==='PLATINUM') p=+oldT[k]||0;
      });
      var mid=Math.round(((d+p)/2)/100)*100;
      return mid||0;
    }
    return 0;
  }
  (rules.tiers||[]).forEach(function(tier){
    ['High','Low'].forEach(function(season){
      Object.keys(tier[season]||{}).forEach(function(day){
        var dayData=tier[season][day];
        if(!dayData) return;
        var oldT=dayData.tables||{};
        var next={};
        /* Preserve previously saved minimums for every floor plan so switching plans never wipes numbers. */
        Object.keys(oldT).forEach(function(k){ next[k]=+oldT[k]||0; });
        newCats.forEach(function(nc){
          if(!(next[nc]>0)) next[nc]=lookupOld(nc, oldT);
        });
        dayData.tables=next;
      });
    });
  });
  rules.tableCats=newCats;
  return true;
}
function effectiveRoiVenue(venue, dateStr, fee){
  if(venue==='Casa Neos Beach Club'){
    if(typeof isCnbcSummerFloor==='function' && isCnbcSummerFloor(dateStr)){
      ensureCnbcSummerRoofRules();
      var summer=VENUE_ROI_RULES[CNBC_SUMMER_ROOF_KEY];
      if(summer&&summer.tiers&&summer.tiers.length){
        var maxFee=summer.tiers[summer.tiers.length-1].fee;
        if(!(fee&&fee>maxFee)) return CNBC_SUMMER_ROOF_KEY;
      }
    }
    if(dateStr>='2026-10-17'){
      ensureCnbcCurrentRules();
      if(VENUE_ROI_RULES[CNBC_CURRENT_KEY]&&VENUE_ROI_RULES[CNBC_CURRENT_KEY].tiers) return CNBC_CURRENT_KEY;
    }
    return venue;
  }
  if(venue==='Casa Neos Lounge'){
    if(typeof isCnlOctFloor==='function' && isCnlOctFloor(dateStr)){
      ensureCnlOctRules();
      if(VENUE_ROI_RULES[CNL_OCT_KEY]&&VENUE_ROI_RULES[CNL_OCT_KEY].tiers) return CNL_OCT_KEY;
    }
    if(typeof isCnlNewFloor==='function' && isCnlNewFloor(dateStr)){
      ensureCnlRemodelRules();
      if(VENUE_ROI_RULES[CNL_REMODEL_KEY]&&VENUE_ROI_RULES[CNL_REMODEL_KEY].tiers) return CNL_REMODEL_KEY;
    }
    return venue;
  }
  return venue;
}
function loadSavedVenueRules(){
  try{
    var saved=localStorage.getItem('rdg_venue_roi_rules');
    if(saved){
      var parsed=JSON.parse(saved);
      if(parsed && typeof parsed==='object'){ VENUE_ROI_RULES=parsed; }
    }
  }catch(e){}
  ensureVenueRulesFloorPlanBindings();
}
function saveVenueRules(){
  ensureVenueRulesFloorPlanBindings();
  window._roiLocalRev=(window._roiLocalRev||0)+1;
  try{ localStorage.setItem('rdg_venue_roi_rules', JSON.stringify(VENUE_ROI_RULES)); }catch(e){}
  if(typeof _roiCommitRulesTree==='function') _roiCommitRulesTree(window._roiLocalRev);
  else if(window._fbSave) window._fbSave('venueRoiRules', VENUE_ROI_RULES);
  refreshAllRoiDerivedData();
}

/* Special-day / holiday performances — override standard venue rules for date ranges
   (e.g. Labor Day Monday at Casa Neos BC). Synced via Firebase roiSpecialEvents. */
var ROI_SPECIAL_EVENTS = {};
function loadSavedRoiSpecialEvents(){
  try{
    var saved=localStorage.getItem('rdg_roi_special_events');
    if(saved){
      var parsed=JSON.parse(saved);
      if(parsed && typeof parsed==='object') ROI_SPECIAL_EVENTS=parsed;
    }
  }catch(e){}
  roiSpecialKeepNewest(true);
  roiSpecialMarkSynced();
}
/* Newest copy of each special this browser has seen. If an older copy comes back from the database
   (a tab on an old version rewriting everything), the newest one is restored. Deleted specials stay deleted. */
var _roiSpNewest=_roiSpNewest||{};
function roiSpecialKeepNewest(localOnly){
  var patch={}, n=0;
  Object.keys(ROI_SPECIAL_EVENTS||{}).forEach(function(uid){
    var ev=ROI_SPECIAL_EVENTS[uid];
    if(!ev) return;
    var at=String(ev.updatedAt||''), seen=_roiSpNewest[uid];
    if(!seen||at>=seen.at){ _roiSpNewest[uid]={at:at, json:JSON.stringify(ev)}; return; }
    ROI_SPECIAL_EVENTS[uid]=JSON.parse(seen.json);
    if(!localOnly&&!seen.healed){ seen.healed=true; patch[uid]=JSON.parse(seen.json); n++; }
  });
  if(!n) return;
  console.warn('Restoring newer special performances', Object.keys(patch));
  setTimeout(function(){
    try{ window._fbRef.child('roiSpecialEvents').update(patch); }catch(e){ console.error('Special restore failed', e); }
  },0);
}
/* Last known saved copy of each special (uid -> JSON). A save writes only the records that differ from it. */
var _roiSpSynced=_roiSpSynced||{};
function roiSpecialMarkSynced(){
  _roiSpSynced={};
  Object.keys(ROI_SPECIAL_EVENTS||{}).forEach(function(uid){ _roiSpSynced[uid]=JSON.stringify(ROI_SPECIAL_EVENTS[uid]); });
}
/* Writes only added, changed, or deleted specials, so one browser never overwrites another user's record.
   done(err) runs once the database has answered. */
function saveRoiSpecialEvents(done){
  try{ localStorage.setItem('rdg_roi_special_events', JSON.stringify(ROI_SPECIAL_EVENTS)); }catch(e){}
  var patch={}, n=0;
  Object.keys(ROI_SPECIAL_EVENTS||{}).forEach(function(uid){
    var s=JSON.stringify(ROI_SPECIAL_EVENTS[uid]);
    if(s!==_roiSpSynced[uid]){ patch[uid]=JSON.parse(s); n++; }
  });
  Object.keys(_roiSpSynced).forEach(function(uid){
    if(!ROI_SPECIAL_EVENTS[uid]){ patch[uid]=null; n++; }
  });
  function finish(err){
    if(err) console.error('Special performance save failed', err);
    if(typeof done==='function') done(err||null);
  }
  if(!n) finish(null);
  else if(!window._fbRef) finish(new Error('No database connection'));
  else{
    try{ window._fbRef.child('roiSpecialEvents').update(patch, finish); }
    catch(eSave){ finish(eSave); }
  }
  refreshAllRoiDerivedData();
}
function roiSpecialEventFor(venue, dateStr){
  if(!venue||!dateStr||!ROI_SPECIAL_EVENTS) return null;
  var day=dayNameFor(dateStr);
  var best=null;
  Object.keys(ROI_SPECIAL_EVENTS).forEach(function(uid){
    var ev=ROI_SPECIAL_EVENTS[uid];
    if(!ev||ev.venue!==venue) return;
    if(dateStr<ev.start||dateStr>ev.end) return;
    if(ev.days&&ev.days.length&&ev.days.indexOf(day)===-1) return;
    /* Latest start wins; on the same start the most recent save wins (never an older duplicate). */
    if(!best||ev.start>best.start||(ev.start===best.start&&String(ev.updatedAt||'')>String(best.updatedAt||''))) best=ev;
  });
  return best;
}
function _cloneVenueRules(srcKey){
  var src=VENUE_ROI_RULES[srcKey];
  if(!src) return null;
  return JSON.parse(JSON.stringify(src));
}

/* Determine High/Low season for a venue given a date string (YYYY-MM-DD) */
function seasonFor(venueOrRules, dateStr){
  var rules=(typeof venueOrRules==='string')?VENUE_ROI_RULES[venueOrRules]:venueOrRules;
  if(!rules) return 'High';
  var month=parseInt(dateStr.slice(5,7),10);
  return (rules.highSeasonMonths||[]).indexOf(month)>-1 ? 'High' : 'Low';
}

/* Day name from date string */
var DOW_NAMES=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function dayNameFor(dateStr){
  return DOW_NAMES[new Date(dateStr+'T12:00:00').getDay()];
}

/* Find the nearest fee tier for a venue (ties broken toward the lower tier is NOT
   the rule   nearest by absolute distance, matching: 9000->5000 (closer), 11000->15000 (closer) */
function nearestTier(venueOrRules, fee){
  var rules=(typeof venueOrRules==='string')?VENUE_ROI_RULES[venueOrRules]:venueOrRules;
  if(!rules||!rules.tiers||!rules.tiers.length) return null;
  var best=null, bestDist=Infinity;
  rules.tiers.forEach(function(t){
    var dist=Math.abs(t.fee-fee);
    if(dist<bestDist){ bestDist=dist; best=t; }
  });
  return best;
}

function _roiRound3(n){
  return Math.round((+n || 0) * 1000) / 1000;
}
/* Table total for one special-performance night: each category's table count × its minimum. */
function roiSpecialBsSetSum(venue, dateStr, floorPlan, rules, dayData){
  if(!dayData) return 0;
  /* The floor plan picked on the special wins. The date's plan is only the default. */
  var chosen=(floorPlan&&floorPlan!=='auto')?floorPlan:'';
  var assigned=(!chosen&&typeof roiAssignedFloorPlan==='function')?roiAssignedFloorPlan(venue, dateStr):null;
  var plan=chosen||(assigned&&assigned.tableKey)||'auto';
  if((!plan||plan==='auto')&&rules&&rules.floorPlan) plan=rules.floorPlan;
  var countsMeta=(typeof roiTableCountsForRulesVenue==='function')
    ? roiTableCountsForRulesVenue(venue, {dateStr:dateStr||'', floorPlan:plan})
    : {counts:{}};
  var counts=(countsMeta&&countsMeta.counts)||{};
  var v=roiVerifyCapacity(0, dayData.tables||{}, (rules&&rules.tableCats)||[], counts);
  return Math.round(+v.sum||0);
}
/* Existing custom specials: BS Target becomes the table total, ROI becomes that total ÷ DJ fee.
   Records without their own table rules are left as they are. Nothing is deleted. */
function migrateRoiSpecialsToBsSet(){
  if(typeof _roiEditSpecialUid!=='undefined' && _roiEditSpecialUid!=null) return false;
  if(!ROI_SPECIAL_EVENTS) return false;
  var changed=false;
  var report={updated:[], skipped:[]};
  Object.keys(ROI_SPECIAL_EVENTS).forEach(function(uid){
    var ev=ROI_SPECIAL_EVENTS[uid];
    if(!ev||!ev.rules||!ev.rules.tiers||!ev.rules.tiers.length){
      report.skipped.push({uid:uid, label:ev&&ev.label||'', reason:'no custom table rules'});
      return;
    }
    var fee=+ev.djFee||0;
    if(!(fee>0)&&typeof _roiSpResolveFee==='function') fee=+_roiSpResolveFee(ev)||0;
    var touched=false;
    var hadSum=false;
    ev.rules.tiers.forEach(function(tier){
      if(!tier) return;
      ['High','Low'].forEach(function(season){
        Object.keys(tier[season]||{}).forEach(function(day){
          var d=tier[season][day];
          if(!d) return;
          var sum=roiSpecialBsSetSum(ev.venue, ev.start, ev.floorPlan, ev.rules, d);
          if(!(sum>0)) return;
          hadSum=true;
          var roi=fee>0?_roiRound3(sum/fee):(+d.roi||0);
          if(+d.sales!==sum||_roiRound3(d.roi)!==roi){
            d.sales=sum;
            d.roi=roi;
            touched=true;
          }
        });
      });
    });
    if(fee>0&&ev.rules.tiers.length===1&&+ev.rules.tiers[0].fee!==fee){
      ev.rules.tiers[0].fee=fee;
      touched=true;
    }
    if(fee>0&&+ev.djFee!==fee){
      ev.djFee=fee;
      touched=true;
    }
    if(touched){
      changed=true;
      report.updated.push({uid:uid, label:ev.label||'', venue:ev.venue||'', start:ev.start||'', fee:fee});
    }else if(!hadSum){
      report.skipped.push({uid:uid, label:ev.label||'', reason:'table total is 0'});
    }else if(!(fee>0)){
      report.skipped.push({uid:uid, label:ev.label||'', reason:'DJ fee is 0'});
    }
  });
  window._roiSpecialMigrateReport=report;
  return changed;
}
/* Core lookup: given venue + date + DJ fee, return {bsTarget, roiTarget, tierFee, season, day}
   BS Target = the nearest tier's Sales figure for that day/season (does NOT scale with actual fee).
   ROI Target = if fee matches the tier's own anchor fee exactly, use the table's stored ROI;
                otherwise recompute as bsTarget / actualFee (so a cheaper DJ shows a higher req'd ROI,
                a pricier one a lower ROI, while still owing the same $ target).
   A custom special performance is different: BS Target is the table total (BS SET),
   and ROI is that total divided by the DJ fee.
   Casa Neos Beach Club Aug 1–Oct 4 uses Sunset Rituals Summer Roof rules (not before/after). */
function venueRoiLookup(venue, dateStr, fee){
  var sp=roiSpecialEventFor(venue, dateStr);
  var rulesVenue, rules;
  if(sp){
    if(sp.rules&&sp.rules.tiers){
      rules=sp.rules;
      rulesVenue=sp.label||'special';
    }else if(sp.rulesVenue&&VENUE_ROI_RULES[sp.rulesVenue]){
      rulesVenue=sp.rulesVenue;
      rules=VENUE_ROI_RULES[rulesVenue];
    }else{
      rulesVenue=effectiveRoiVenue(venue, dateStr, fee);
      rules=VENUE_ROI_RULES[rulesVenue];
    }
  }else{
    rulesVenue=effectiveRoiVenue(venue, dateStr, fee);
    rules=VENUE_ROI_RULES[rulesVenue];
  }
  if(!rules || !fee || fee<=0) return null;
  var day=dayNameFor(dateStr);
  var lookupDay=day;
  if(rules.days.indexOf(day)===-1){
    if(sp&&sp.extraDays&&sp.extraDays.indexOf(day)>-1){
      lookupDay=sp.dayTemplate||'Sunday';
    }else{
      return null;
    }
  }
  var season=(sp&&(sp.forceSeason==='High'||sp.forceSeason==='Low'))
    ? sp.forceSeason
    : seasonFor(rules, dateStr);

  /* Custom special: the table total is the BS Target. ROI is that total ÷ the DJ fee. */
  if(sp&&sp.rules&&sp.rules.tiers){
    var spTier=nearestTier(rules, fee)||rules.tiers[0];
    if(!spTier) return null;
    var spDay=(spTier[season]||{})[lookupDay];
    if(!spDay) return null;
    var setSum=roiSpecialBsSetSum(venue, dateStr, sp.floorPlan, rules, spDay);
    var bsTarget=setSum>0?setSum:(+spDay.sales||0);
    var roiTarget=bsTarget>0?_roiRound3(bsTarget/fee):(+spDay.roi||0);
    return {
      bsTarget: bsTarget, roiTarget: roiTarget,
      tierFee: spTier.fee, season: season, day: lookupDay,
      tables: spDay.tables||{},
      rulesVenue: rulesVenue, summerRoof: rulesVenue===CNBC_SUMMER_ROOF_KEY,
      specialEvent: sp.label||null
    };
  }

  /* Above the highest defined tier: flat 2x ROI, any day, any season */
  var highestTier=rules.tiers[rules.tiers.length-1];
  if(highestTier && fee>highestTier.fee){
    return {
      bsTarget: Math.round(fee*2), roiTarget: 2,
      season: season, day: day, tierFee: 'above-max', tables: {},
      rulesVenue: rulesVenue, summerRoof: rulesVenue===CNBC_SUMMER_ROOF_KEY
    };
  }

  var tier=nearestTier(rules, fee);
  if(!tier) return null;
  var dayData=(tier[season]||{})[lookupDay];
  if(!dayData) return null;
  var bsTarget=dayData.sales;
  var roiTarget = (fee===tier.fee) ? dayData.roi : (bsTarget && fee ? +(bsTarget/fee).toFixed(2) : dayData.roi);
  return {
    bsTarget: bsTarget, roiTarget: roiTarget,
    tierFee: tier.fee, season: season, day: lookupDay,
    tables: dayData.tables||{},
    rulesVenue: rulesVenue, summerRoof: rulesVenue===CNBC_SUMMER_ROOF_KEY,
    specialEvent: sp ? sp.label : null
  };
}


/* A performance date is frozen once that Miami day is over. Today still follows the rules. */
function isPastPerformanceDate(dateStr){
  if(!dateStr) return false;
  var today=(typeof miamiToday==='function')?miamiToday():(typeof TODAY!=='undefined'?TODAY:'');
  return !!(today && String(dateStr)<String(today));
}
function _showTargetLockFor(r){
  if(!r||!isPastPerformanceDate(r.d)) return null;
  var uid=(typeof ensureShowUid==='function')?ensureShowUid(r):(r._uid||'');
  var map=window._showTargetLocks;
  if(!uid||!map||!map[uid]) return null;
  return map[uid];
}
/* Live BS Target / ROI Tgt from Venue ROI rules. Used for today and future, and as the
   one-time snapshot when a day first becomes past. */
function _liveShowTargets(r){
  var v=r.v||r.venue;
  var feeRaw=r.fee!=null?r.fee:r.cost;
  if(!v||!r.d) return {bs_m:r.bs_m!=null?r.bs_m:null, roi_t:r.roi_t!=null?r.roi_t:null};
  if(feeRaw==null||feeRaw==='') return {bs_m:r.bs_m!=null?r.bs_m:null, roi_t:r.roi_t!=null?r.roi_t:null};
  var fee=+feeRaw;
  if(!(fee>0)) return {bs_m:null, roi_t:0};
  var look=venueRoiLookup(v, r.d, fee);
  if(look) return {bs_m:look.bsTarget, roi_t:look.roiTarget};
  return {bs_m:bsMinFor(fee), roi_t:roiTFor(fee)};
}
/* Past nights return the locked snapshot. Today and future follow Venue ROI Rules. */
/* A past night whose special-day target was saved (sp:1) is frozen like every other past night. */
function _lockHasSp(r){
  var l=_showTargetLockFor(r);
  return !!(l && l.sp);
}
function showTargets(r){
  /* A special-day ROI is an explicit override while the night is still open. Once the day is over it is saved (sp:1) and frozen. */
  var sp=(r&&typeof roiSpecialEventFor==='function')?roiSpecialEventFor(r.v||r.venue, r.d):null;
  if(sp && !_lockHasSp(r)) return _liveShowTargets(r);
  var lock=_showTargetLockFor(r);
  if(lock){
    return {
      bs_m:lock.bs_m!=null?lock.bs_m:null,
      roi_t:lock.roi_t!=null?lock.roi_t:null
    };
  }
  return _liveShowTargets(r);
}
function applyShowTargets(r){
  var covered=r && typeof roiSpecialEventFor==='function' && roiSpecialEventFor(r.v||r.venue, r.d) && !_lockHasSp(r);
  if(r && isPastPerformanceDate(r.d) && !covered) return r;
  var feeRaw=r.fee!=null?r.fee:r.cost;
  if(feeRaw!=null&&feeRaw!==''&&!(+feeRaw>0)){
    r.bs_m=null;
    r.roi_t=0;
    return r;
  }
  var t=_liveShowTargets(r);
  if(t.bs_m!=null) r.bs_m=t.bs_m;
  if(t.roi_t!=null) r.roi_t=t.roi_t;
  return r;
}
function recalcAllSchedTargets(){
  SCHED.forEach(function(r){
    if(!r||r._s==='empty') return;
    var covered=typeof roiSpecialEventFor==='function' && roiSpecialEventFor(r.v||r.venue, r.d) && !_lockHasSp(r);
    if(isPastPerformanceDate(r.d) && !covered) return;
    var feeRaw=r.fee!=null?r.fee:r.cost;
    if(feeRaw==null||feeRaw==='') return;
    applyShowTargets(r);
  });
}
/* Snapshot BS Target / ROI for every elapsed show that is not locked yet.
   Later Venue ROI Rules edits do not rewrite these. */
function freezeElapsedShowTargets(){
  if(!window._showTargetLocksReady||!window._fbSchedLiveReady) return 0;
  if(typeof SCHED==='undefined'||!SCHED||!SCHED.length) return 0;
  var today=(typeof miamiToday==='function')?miamiToday():TODAY;
  var map=window._showTargetLocks||{};
  var add={};
  var n=0;
  SCHED.forEach(function(r){
    if(!r||!r.d||r._s==='empty'||String(r.d)>=String(today)) return;
    var uid=ensureShowUid(r);
    if(!uid) return;
    var lock=map[uid];
    if(lock){
      /* Save what the night showed when it ended, so later Venue ROI Rules edits never move it:
         a special-day target that was still live, or a lock saved before the fee was known. */
      if(!lock.roiManual){
        var spNow=(typeof roiSpecialEventFor==='function')?roiSpecialEventFor(r.v||r.venue, r.d):null;
        var feeNow=+(r.fee!=null?r.fee:r.cost)||0;
        if((spNow && !lock.sp) || (lock.bs_m==null && lock.roi_t==null && feeNow>0)){
          var lv=_liveShowTargets(r);
          if(lv.bs_m!=null || lv.roi_t!=null){
            lock={bs_m:lv.bs_m!=null?lv.bs_m:null, roi_t:lv.roi_t!=null?lv.roi_t:null, d:r.d};
            if(spNow) lock.sp=1;
            map[uid]=lock; add[uid]=lock; n++;
          }
        }
      }
      if(lock.bs_m!=null) r.bs_m=lock.bs_m;
      if(lock.roi_t!=null) r.roi_t=lock.roi_t;
      return;
    }
    var live=_liveShowTargets(r);
    lock={bs_m:live.bs_m!=null?live.bs_m:null, roi_t:live.roi_t!=null?live.roi_t:null, d:r.d};
    if(typeof roiSpecialEventFor==='function' && roiSpecialEventFor(r.v||r.venue, r.d)) lock.sp=1;
    map[uid]=lock;
    add[uid]=lock;
    r.bs_m=lock.bs_m;
    r.roi_t=lock.roi_t;
    n++;
  });
  window._showTargetLocks=map;
  if(n && window._fbRef){
    try{ window._fbRef.child('showTargetLocks').update(add); }catch(eLock){}
  }
  return n;
}
function saveShowTargetLock(r, roiTarget){
  if(!r||!isPastPerformanceDate(r.d)) return;
  var uid=ensureShowUid(r);
  if(!uid) return;
  var prev=_showTargetLockFor(r);
  var live=prev||_liveShowTargets(r);
  var lock={
    bs_m:live.bs_m!=null?live.bs_m:(r.bs_m!=null?r.bs_m:null),
    roi_t:roiTarget,
    roiManual:1,
    d:r.d
  };
  if(!window._showTargetLocks) window._showTargetLocks={};
  window._showTargetLocks[uid]=lock;
  r.bs_m=lock.bs_m;
  r.roi_t=lock.roi_t;
  r.roiManual=1;
  if(window._fbRef){
    try{ window._fbRef.child('showTargetLocks/'+uid).set(lock); }catch(eSet){}
  }
}
/* Recompute ROI-derived targets everywhere (calendar SCHED, forecast cache, open views). */
function refreshAllRoiDerivedData(){
  /* On the rules page, recalculate every show once, shortly after the last edit. */
  if(typeof curView!=='undefined'&&curView==='roi-rules'){
    clearTimeout(window._roiDerivedWait);
    window._roiDerivedWait=setTimeout(_roiRefreshDerivedNow, 500);
    return;
  }
  _roiRefreshDerivedNow();
}
function _roiRefreshDerivedNow(){
  clearTimeout(window._roiDerivedWait);
  recalcAllSchedTargets();
  if(typeof refreshForecastRoiCache==='function') refreshForecastRoiCache();
  var view=typeof curView!=='undefined'?curView:'';
  /* Rebuild the open report. Leave the rules form alone while a cell is being typed. */
  if(view!=='roi-rules' && typeof go==='function') go();
  if(view==='3d'){
    try{
      if(typeof setFv3dDate==='function') setFv3dDate(typeof getFv3dDate==='function'?getFv3dDate():null);
      else { if(typeof renderFv3dFloorVisual==='function') renderFv3dFloorVisual(); if(typeof renderFv3dReference==='function') renderFv3dReference(); }
    }catch(e3d){}
  }
}

function tierFor(fee){
  if(!fee||fee<=0) return null;
  for(var i=0;i<FEE_TIERS.length;i++) if(fee<=FEE_TIERS[i].max) return FEE_TIERS[i];
  return FEE_TIERS[FEE_TIERS.length-1];
}

/*    ROI Rules   persisted per-browser via localStorage, editable in-app    */
function loadSavedRules(){
  try{
    var saved=localStorage.getItem('rdg_fee_tiers');
    if(saved){
      var parsed=JSON.parse(saved);
      if(Array.isArray(parsed)&&parsed.length){ FEE_TIERS=parsed; }
    }
  }catch(e){ /* localStorage unavailable   fall back to defaults, no crash */ }
}
function saveRules(){
  try{ localStorage.setItem('rdg_fee_tiers', JSON.stringify(FEE_TIERS)); }catch(e){}
  if(window._fbSave) window._fbSave('feeTiers', FEE_TIERS);
}
function openRulesEditor(){
  document.getElementById('rulesModal').classList.remove('hidden');
  renderRulesTable();
}
function closeRulesEditor(){ document.getElementById('rulesModal').classList.add('hidden'); }
function renderRulesTable(){
  var h='<table class="rules-tbl"><thead><tr><th>Fee up to</th><th>ROI Multiplier</th><th>Label</th><th></th></tr></thead><tbody>';
  FEE_TIERS.forEach(function(t,i){
    h+='<tr>';
    h+='<td><input type="number" class="rules-inp" value="'+t.max+'" onchange="updateRuleField('+i+',\'max\',this.value)"></td>';
    h+='<td><input type="number" step="0.1" class="rules-inp" value="'+t.mult+'" onchange="updateRuleField('+i+',\'mult\',this.value)"> x</td>';
    h+='<td><input type="text" class="rules-inp rules-inp-label" value="'+(t.label||'')+'" onchange="updateRuleField('+i+',\'label\',this.value)"></td>';
    h+='<td><button class="rules-del" onclick="removeRuleTier('+i+')" title="Remove tier">&#10005;</button></td>';
    h+='</tr>';
  });
  h+='</tbody></table>';
  document.getElementById('rulesTableBody').innerHTML=h;
}
function updateRuleField(i,field,val){
  var before=_clone(FEE_TIERS);
  pushUndo('Edit ROI fee tier',function(){ FEE_TIERS=_clone(before); saveRules(); });
  if(field==='label') FEE_TIERS[i][field]=val;
  else FEE_TIERS[i][field]=parseFloat(val)||0;
  FEE_TIERS.sort(function(a,b){return a.max-b.max;});
  saveRules();
  renderRulesTable();
  go(); /* refresh whatever view is open so new rules apply immediately */
}
function removeRuleTier(i){
  if(FEE_TIERS.length<=1){ alert('At least one tier is required.'); return; }
  var before=_clone(FEE_TIERS);
  pushUndo('Remove ROI fee tier',function(){ FEE_TIERS=_clone(before); saveRules(); });
  FEE_TIERS.splice(i,1);
  saveRules();
  renderRulesTable();
  go();
}
function addRuleTier(){
  var before=_clone(FEE_TIERS);
  pushUndo('Add ROI fee tier',function(){ FEE_TIERS=_clone(before); saveRules(); });
  var lastMax=FEE_TIERS.length?FEE_TIERS[FEE_TIERS.length-1].max:0;
  FEE_TIERS.push({max:lastMax+10000, mult:3.0, label:'New tier'});
  saveRules();
  renderRulesTable();
}
function resetRulesToDefault(){
  if(!confirm('Reset all ROI rules to the original defaults? This cannot be undone.')) return;
  var before=_clone(FEE_TIERS);
  pushUndo('Reset ROI fee tiers',function(){ FEE_TIERS=_clone(before); saveRules(); });
  FEE_TIERS=[
    {max:2000,   mult:18.5, label:'Under $2K'},
    {max:5000,   mult:8.0,  label:'$2K-$5K'},
    {max:8000,   mult:7.0,  label:'$5K-$8K'},
    {max:12000,  mult:6.5,  label:'$8K-$12K'},
    {max:20000,  mult:6.0,  label:'$12K-$20K'},
    {max:30000,  mult:5.0,  label:'$20K-$30K'},
    {max:50000,  mult:4.0,  label:'$30K-$50K'},
    {max:80000,  mult:3.0,  label:'$50K-$80K'},
    {max:120000, mult:2.5,  label:'$80K-$120K'},
    {max:999999, mult:2.0,  label:'$120K+'},
  ];
  saveRules();
  renderRulesTable();
  go();
}
function bsMinFor(fee){ var t=tierFor(fee); return t?Math.round(fee*t.mult):null; }
function roiTFor(fee){ var t=tierFor(fee); return t?t.mult:null; }
/* Suggested "fair value" fee: find the fee tier whose bs-target most closely
   matches this DJ's proven average BS output. Iterates tiers band by band. */
function suggestedFeeForBS(avgBS){
  if(!avgBS||avgBS<=0) return null;
  var prevMax=0;
  for(var i=0;i<FEE_TIERS.length;i++){
    var t=FEE_TIERS[i];
    var impliedFee=avgBS/t.mult;
    if(impliedFee>prevMax && impliedFee<=t.max) return Math.round(impliedFee);
    prevMax=t.max;
  }
  return Math.round(avgBS/FEE_TIERS[FEE_TIERS.length-1].mult);
}
/* Suggested fee is a ceiling, never a raise: cap at what's actually been paid */
function cappedSuggestedFee(avgBS, actualCost){
  var fair=suggestedFeeForBS(avgBS);
  if(fair==null) return null;
  if(actualCost&&actualCost>0) return Math.min(fair, Math.round(actualCost));
  return fair;
}
/* Past BS Actuals for a DJ (SCHED + BS), used to calibrate a realistic fee. */
function historicalBsForDj(name){
  var q=String(name||'').replace(/\?+/g,'').trim().toUpperCase();
  if(!q) return [];
  var out=[], seen={};
  function push(d, bs, venue){
    if(bs==null||!(bs>0)||!d) return;
    var k=d+'|'+(venue||'');
    if(seen[k]) return;
    seen[k]=1;
    out.push({d:d, bs_a:bs, venue:venue||null});
  }
  SCHED.forEach(function(r){
    if(!r||r._s==='empty') return;
    var n=String(r.dj||'').replace(/\?+/g,'').trim().toUpperCase();
    if(n!==q && n.indexOf(q)<0 && q.indexOf(n)<0) return;
    push(r.d, r.bs_a, r.v||r.venue);
  });
  BS.forEach(function(r){
    if(!r) return;
    var n=String(r.dj||'').replace(/\?+/g,'').trim().toUpperCase();
    if(n!==q && n.indexOf(q)<0 && q.indexOf(n)<0) return;
    push(r.d, r.bs_a, r.venue);
  });
  return out;
}
/* Target BS for a candidate fee on a given venue/date (venue rules, else FEE_TIERS). */
function targetForFee(venue, dateStr, fee){
  if(!fee||fee<=0) return null;
  if(venue&&dateStr){
    var look=venueRoiLookup(venue, dateStr, fee);
    if(look&&look.bsTarget) return look.bsTarget;
  }
  return bsMinFor(fee);
}
/* Realistic suggested fee: raise/lower until historical beat-vs-target rate is about <=50%.
   If they beat too often at a low fee, suggest paying more (harder target). */
function realisticSuggestedFee(profile, venue, dateStr){
  if(!profile) return null;
  var past=historicalBsForDj(profile.name);
  if(past.length<2){
    return cappedSuggestedFee(profile.avg_bs, profile.avg_fee);
  }
  function beatRate(fee){
    var n=0, hits=0;
    past.forEach(function(p){
      var tgt=targetForFee(p.venue||venue, p.d||dateStr, fee);
      if(tgt==null) return;
      n++;
      if(p.bs_a>=tgt) hits++;
    });
    return n ? hits/n : 1;
  }
  var lo=500, hi=200000, best=cappedSuggestedFee(profile.avg_bs, profile.avg_fee)||profile.avg_fee||5000;
  /* Minimal fee such that beat rate <= 50% (paying enough that target is realistic). */
  for(var i=0;i<24;i++){
    var mid=Math.round((lo+hi)/2);
    if(beatRate(mid)<=0.5){ best=mid; hi=mid-1; }
    else { lo=mid+1; }
  }
  best=Math.max(500, Math.round(best/100)*100);
  return best;
}
/* Suggested fee for rankings:
   - Beat % >= 50%: match avg fee paid (working ? don't inflate)
   - Beat % < 50%: judgment ? fee supported by proven BS, never above avg paid */
function leaderboardSuggestedFee(avgBS, avgFeePaid, beatRatePct){
  var paid = avgFeePaid > 0 ? Math.round(avgFeePaid / 100) * 100 : null;
  if(paid != null && beatRatePct >= 50) return paid;
  var fair = cappedSuggestedFee(avgBS, avgFeePaid);
  if(fair == null) return paid;
  fair = Math.round(fair / 100) * 100;
  if(paid == null) return fair;
  /* Soft judgment: don't slash more than ~25% below avg paid in one step */
  var floor = Math.round(paid * 0.75 / 100) * 100;
  return Math.max(floor, Math.min(paid, fair));
}
function setBudgetSubTab(tab){
  /* The Budget Planner tab is removed. Overview is the only Budget page. */
  budgetSubTab = 'overview';
  var tO=document.getElementById('bgtTabOverview');
  var tP=document.getElementById('bgtTabPlanner');
  if(tO) tO.classList.toggle('on', budgetSubTab==='overview');
  if(tP) tP.classList.toggle('on', budgetSubTab==='planner');
  var label=budgetSubTab==='planner'?'Budget Planner':'Overview';
  var titleEl=document.getElementById('budgetPageTitle');
  if(titleEl) titleEl.textContent=label;
  var sub=document.getElementById('pgSub');
  if(sub && curView==='budget') sub.innerHTML='<span>'+label.replace('&','&amp;')+'</span>';
  bgtMonth=null;
  if(_budgetInited) renderBudget();
}

function initBudget(){
  /* Venue and year come from the top venue tabs and the year pills; no local dropdowns. */
  renderBudget();
}

