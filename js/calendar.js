function renderCal(){
  /* Never rebuild the table while DJ Status menu is open — Firebase echoes
     and soft refreshes used to wipe the <select> mid-pick. */
  if(typeof _calUiBusy==='function' && _calUiBusy()){
    if(window._calPendingRefresh!=='go') window._calPendingRefresh='cal';
    return;
  }
  if(typeof window._applySchedGuardsToLiveSched==='function') window._applySchedGuardsToLiveSched();
  applyVenueTint();
  try{
    if(typeof window._paintSchedSyncBanner==='function'){
      window._paintSchedSyncBanner();
    } else {
      var ban=document.getElementById('calLiveBanner');
      if(ban){
        if(window._fbSchedError){
          ban.style.display='block';
          ban.className='cal-live-banner cal-live-banner-err';
          ban.textContent='Live schedule sync failed — do not trust bake placeholders. Hard refresh. '+(window._fbSchedError||'');
        } else if(!window._fbSchedLiveReady){
          ban.style.display='block';
          ban.className='cal-live-banner cal-live-banner-wait';
          ban.textContent='Loading live schedule — edits locked until sync finishes. Bake placeholders are NOT live.';
        } else {
          ban.style.display='none';
          ban.textContent='';
        }
      }
    }
    var calRoot=document.getElementById('view-calendar');
    if(calRoot){
      if(!window._fbSchedLiveReady || window._fbSchedError){
        calRoot.classList.add('cal-sync-locked');
      } else {
        calRoot.classList.remove('cal-sync-locked');
      }
    }
  }catch(eBan){}
  try{
  var yr=curYr, mo=curM;
  var mm=(mo+1<10?'0':'')+(mo+1);
  var fiscalDates=datesInFiscalPeriod(yr, mo);
  var days=fiscalDates.length;
  var mName=MN_FULL[mo]+' '+yr;
  document.getElementById('calHd').textContent=mName+' ('+fiscalPeriodShortRange(yr, mo)+')';
  /* toggle button states */
  var isMobileLayout=document.body.classList.contains('mobile-mode');
  if(isMobileLayout) calViewMode='list';
  var lb=document.getElementById('calViewListBtn'), gb=document.getElementById('calViewGridBtn'), yb=document.getElementById('calViewYearBtn');
  if(lb&&gb&&yb){ lb.classList.toggle('on',calViewMode==='list'); gb.classList.toggle('on',calViewMode==='grid'); yb.classList.toggle('on',calViewMode==='year'); }

  var sliderHtml;
  if(isMobileLayout){
    sliderHtml='<label class="cal-month-pick">Month <select onchange="jumpToMonth(+this.value)">';
    for(var mi=0;mi<12;mi++){
      sliderHtml+='<option value="'+mi+'"'+(mi===mo?' selected':'')+'>'+MN_FULL[mi]+'</option>';
    }
    sliderHtml+='</select></label>';
  }else{
    sliderHtml='<div class="month-slider" id="calSliderInner">';
    for(var mi2=0;mi2<12;mi2++){
      sliderHtml+='<button type="button" class="ms-btn'+(mi2===mo?' ms-on':'')+'" id="msbtn'+mi2+'" onclick="jumpToMonth('+mi2+')">'+MN_FULL[mi2]+'</button>';
    }
    sliderHtml+='</div>';
  }
  document.getElementById('monthSlider').innerHTML=sliderHtml;
  /* scroll active into view */
  setTimeout(function(){
    var btn=document.getElementById('msbtn'+mo);
    if(!btn||typeof btn.scrollIntoView!=='function') return;
    try{ btn.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'}); }
    catch(eScroll){ try{ btn.scrollIntoView(true); }catch(e2){} }
  },50);

  /* index shows by fiscal period dates (shared for both views) */
  var showMap={};
  SCHED.forEach(function(r){
    if((r.v||r.venue)!==curV||r._s==='empty') return;
    if(!r.d||!dateInFiscalPeriod(r.d, yr, mo)) return;
    if(!showMap[r.d]) showMap[r.d]=[];
    showMap[r.d].push(r);
  });

  if(calViewMode==='year'){ var calYearEl=document.getElementById('view-calendar'); calYearEl.classList.remove('cal-list-fit'); calYearEl.classList.remove('cal-phone'); renderCalYear(); return; }
  if(calViewMode==='grid'){ var calGridEl=document.getElementById('view-calendar'); calGridEl.classList.remove('cal-list-fit'); calGridEl.classList.remove('cal-phone'); renderCalGrid(yr,mo,mm,days,showMap); return; }

  var calEl=document.getElementById('view-calendar');
  if(isMobileLayout){ calEl.classList.remove('cal-list-fit'); calEl.classList.add('cal-phone'); }
  else { calEl.classList.add('cal-list-fit'); calEl.classList.remove('cal-phone'); }
  renderCalMonthRecap(yr, mo, mm, showMap);
  renderCalPriorYearRecap(yr, mm);

  var pyMap=buildPyMapForMonth(curV, yr, mm);
  var pyBlank={py_dj:null,py_fee:null,py_bs_m:null,py_bs_a:null,py_roi_t:null,py_roi_a:null,py_beat:null};

  var finCol=typeof FA_VENUES!=='undefined' && FA_VENUES.indexOf(curV)>=0 && +curYr>=2027;
  var phone=isMobileLayout;
  var h='<table class="sched-tbl"><thead><tr>';
  h+='<th class="sc-ev">'+(phone?'Events':'Event')+'</th>';
  h+='<th class="sc-date">Date</th>';
  h+='<th class="sc-dj">DJ Guest</th>';
  if(!phone) h+='<th class="sc-vip" title="Click a cell to leave a VIP comment. A comment from the same night last year stays visible here.">VIP Comment</th>';
  if(phone){
    h+='<th class="acct-status-hd sc-dj-st">Finance & DJ Status</th>';
  }else{
    if(finCol) h+='<th class="acct-status-hd sc-fin-st" title="Set from Finance Approval">Finance Status</th>';
    h+='<th class="acct-status-hd sc-dj-st">DJ Status</th>';
    h+='<th class="sc-3d" title="Open 3D floor plan with tier pricing">3D</th>';
  }
  h+='<th class="sc-fee">'+(phone?'Fees':'Fee')+'</th>';
  h+='<th class="sc-num">BS Target</th>';
  h+='<th class="sc-num">'+(phone?'Actual':'BS Actual')+'</th>';
  h+='<th class="sc-num sc-roi-tgt">'+(phone?'ROI Target':'ROI Tgt')+'</th>';
  h+='<th class="sc-num sc-fv-roi-hd" title="FourVenues ROI = live FourVenues tier setup / DJ Fee. Click to compare tiers.">FV ROI</th>';
  h+='<th class="sc-num">'+(phone?'ROI Actual':'ROI Act')+'</th>';
  h+='<th class="sc-sep" title="Prior-year comparison"></th>';
  h+='<th class="sc-py sc-py-hd" title="Same weekday last year — not a second booking">'+(phone?'PY':'Last year DJ')+'</th>';
  h+='<th class="sc-num" title="Prior-year fee">LY Fee</th>';
  h+='<th class="sc-num" title="Prior-year BS target">LY BS Tgt</th>';
  h+='<th class="sc-num" title="Prior-year BS actual">LY BS Act</th>';
  h+='<th class="sc-num" title="Prior-year ROI target">LY ROI Tgt</th>';
  h+='<th class="sc-num" title="Prior-year ROI actual">LY ROI Act</th>';
  h+='<th class="sc-act"></th>';
  h+='</tr></thead><tbody>';

  for(var di=0;di<fiscalDates.length;di++){
    var ds=fiscalDates[di];
    var dObj=_parseYmd(ds);
    var dow=dObj.getDay();
    var isToday=ds===TODAY;
    var shows=showMap[ds]||[];
    var evLabel=daySpecialLabel(ds)||'';

    var dc='sc-row';
    if(isToday)          dc+=' sc-today';
    else if(dow===6)     dc+=' sc-sat';
    else if(dow===0)     dc+=' sc-sun';
    else if(dow===5)     dc+=' sc-fri';
    else if(dow===3||dow===4) dc+=' sc-wedthu';
    if(shows.length)     dc+=' sc-has-show';
    if(!shows.length)    dc+=' sc-noshow';

    var dateStr=phone
      ? ((dObj.getMonth()+1)+'/'+dObj.getDate()+'/'+String(dObj.getFullYear()).slice(-2))
      : (DOW_FULL[dow]+', '+MN_FULL[dObj.getMonth()]+' '+dObj.getDate()+', '+dObj.getFullYear());
    var nrows=Math.max(1,shows.length);

    if(!shows.length){
      h+='<tr class="'+dc+'" data-cal-ds="'+ds+'" ondragover="swDragOver(event)" ondragleave="swDragLeave(event)" ondrop="swDropOnDate(event,\''+ds+'\')">';
      h+='<td class="sc-ev-cell">'+(phone?_calEvCellPhone(evLabel):_evCellHtml(evLabel, ds))+'</td>';
      h+='<td class="sc-date-cell">'+dateStr+(isToday&&!phone?'<span class="sc-today-badge"> Today</span>':'')+'</td>';
      h+='<td class="sc-empty-day"><button type="button" class="sc-add-inline" data-action="addShow" data-ds="'+ds+'">+ Add show</button></td>';
      if(!phone) h+=_vipCellHtml(null, -1, '', pyMap[ds]||pyBlank);
      h+='<td colspan="'+(phone?7:(finCol?9:8))+'" class="sc-empty-day"></td>';
      h+='<td class="sc-sep"></td>';
      /* Show prior-year match on empty days so planners still see last year's lineup */
      h+=_pyCellsHtml(pyMap[ds]||pyBlank);
      h+='<td class="sc-act"><button type="button" class="sc-add-btn" data-action="addShow" data-ds="'+ds+'" title="Add show">+</button></td>';
      h+='</tr>';
    } else {
      shows.forEach(function(r,ri){
        var st   = r._s||'nd';
        var gLive=(typeof window._guardForShow==='function')?window._guardForShow(r):null;
        var guardBlank=gLive && typeof schedIsBlankIdentity==='function' && schedIsBlankIdentity(gLive);
        var liveReady=!!window._fbSchedLiveReady && !window._fbSchedError;
        var djShow=(gLive && !guardBlank && gLive.dj!=null && String(gLive.dj).trim()!=='')?gLive.dj:r.dj;
        /* Until live Firebase lands, do not present bake DJ/fee as truth (Guy Gerber class of bug). */
        var nm   = liveReady ? djLabel(djShow) : 'Syncing…';
        var idx  = SCHED.indexOf(r);
        var py = (ri===0 ? (pyMap[ds]||pyBlank) : null);
        var tgt=showTargets(r);
        var bsM=tgt.bs_m, roiT=tgt.roi_t;
        var fee=liveReady ? (guardBlank ? null : ((gLive && gLive.fee!=null)?gLive.fee:(r.fee||r.cost))) : null;
        var bCls = perfTone(r.bs_a, bsM, fee, r.roi_a, roiT);
        var rCls = bCls;
        var tSty = toneStyle(bCls);
        var feeCls = feeTierClass(fee);
        var feeRowCls = feeRowClass(fee);

        h+='<tr class="'+dc+' sc-'+st+(bCls?' sc-tone-'+bCls:'')+(feeRowCls?' '+feeRowCls:'')+'" data-cal-ds="'+ds+'" ondragover="swDragOver(event)" ondragleave="swDragLeave(event)" ondrop="swDropOnDate(event,\''+ds+'\')">';
        if(ri===0){
          h+='<td class="sc-ev-cell" rowspan="'+nrows+'">'+(phone?_calEvCellPhone(evLabel):_evCellHtml(evLabel, ds))+'</td>';
          h+='<td class="sc-date-cell" rowspan="'+nrows+'">'
            +dateStr+(isToday&&!phone?'<span class="sc-today-badge"> Today</span>':'')+'</td>';
        }
        var showUid=ensureShowUid(r);
        /* Click opens edit. Drag-to-move uses a small grip so HTML5 drag cannot swallow the click. */
        h+='<td class="sc-dj-cell" data-show-idx="'+idx+'" data-uid="'+showUid+'" data-action="editShow" style="cursor:pointer" title="Click to edit show">'
          +'<b class="dj-clickname '+bCls+'">'+nm+'</b>'
          +(phone?'':'<span class="dj-fee-inline">'+$k(fee)+'</span>')
          +(r.note?'<div class="dj-note-badge">&#128221; '+(typeof inboxTextHtml==='function'?inboxTextHtml(r.note):r.note.replace(/</g,'&lt;'))+'</div>':'')
          +'</td>';
        if(!phone) h+=_vipCellHtml(r, idx, showUid, ri===0 ? (py||pyBlank) : null);
        var djSt=getShowDjStatus(r, ds)||'';
        if(phone){
          h+='<td class="acct-status-cell sc-phone-status" onclick="event.stopPropagation()">';
          if(finCol) h+='<div class="acct-status-wrap">'+faFinanceSelectHtml(r, ds, idx)+'</div>';
          h+='<div class="acct-status-wrap">'
            +_djStatusSelectHtml(djSt, 'data-ds="'+ds+'" data-idx="'+idx+'" data-uid="'+showUid+'" data-action="djStatus" onclick="event.stopPropagation()" title="DJ Status for this performance"', r)
            +'</div></td>';
        }else{
          if(finCol){
            h+='<td class="acct-status-cell sc-fin-cell"><div class="acct-status-wrap">'+faFinanceSelectHtml(r, ds, idx)+'</div></td>';
          }
          h+='<td class="acct-status-cell"><div class="acct-status-wrap">'
            +_djStatusSelectHtml(djSt, 'data-ds="'+ds+'" data-idx="'+idx+'" data-uid="'+showUid+'" data-action="djStatus" onclick="event.stopPropagation()" title="DJ Status for this performance"', r)
            +'</div></td>';
          h+='<td class="sc-3d" onclick="event.stopPropagation()"><button type="button" class="sc-3d-btn" onclick="openShow3dModal('+idx+')" title="Open 3D floor plan and tier prices">3D</button></td>';
        }
        h+='<td class="sc-num fee-cell '+(feeCls||'')+'" data-show-idx="'+idx+'" data-uid="'+showUid+'" data-action="editShow" style="cursor:pointer" title="Click to edit fee">'+$k(fee)+'</td>';
        h+='<td class="sc-num">'+$k(bsM)+'</td>';
        h+='<td class="sc-num '+bCls+'"'+(tSty?' style="'+tSty+'"':'')+'><b>'+$k(r.bs_a)+'</b>'
          +(bCls?'<div class="sc-beat-icon">'+bsToneIcon(bCls)+'</div>':'')+'</td>';
        var pastRoi=typeof isPastPerformanceDate==='function' && isPastPerformanceDate(r.d);
        h+='<td class="sc-num sc-roi-tgt"'+(pastRoi?' data-action="editPastRoi" data-show-idx="'+idx+'" data-uid="'+showUid+'"':'')+'>'+rx1(roiT)+'</td>';
        var fvSetup=(typeof getFvRateSetup==='function')?getFvRateSetup(curV, ds):null;
        var fvRoi=(fvSetup && fvSetup.totalSetup>0 && fee>0)?(fvSetup.totalSetup/fee):null;
        var fvRoi1=(fvRoi!=null)?Math.round(fvRoi*10):null;
        var roiT1=(roiT>0)?Math.round(roiT*10):null;
        var fvLow=(fvRoi1!=null && roiT1!=null && fvRoi1<roiT1);
        var fvOk=(fvRoi1!=null && roiT1!=null && fvRoi1>=roiT1);
        var appTblCount=0;
        if(fvSetup && typeof fv3dResolvePlan==='function' && typeof fv3dKeyForVenue==='function'){
          var _mKey=fv3dKeyForVenue(curV);
          var _fp=_mKey?fv3dResolvePlan(_mKey, ds):null;
          var _fpTiers=(_fp && _fp.tableKey && typeof FV_3D_TABLES!=='undefined')?(FV_3D_TABLES[_fp.tableKey]||[]):[];
          _fpTiers.forEach(function(t){ appTblCount += Array.isArray(t.tables)?t.tables.length:(+t.count||0); });
        }
        var fvTblCount=fvSetup?(+fvSetup.totalTables||0):0;
        var tblMatch=(fvSetup && appTblCount>0)?(fvTblCount===appTblCount):null;
        var tblBadge=(fvSetup && appTblCount>0)
          ? ('<div class="sc-fv-tbl '+(tblMatch?'sc-fv-tbl-ok':'sc-fv-tbl-bad')+'" title="FourVenues '+fvTblCount+' tables vs App floor plan '+appTblCount+' tables'+(tblMatch?' (match)':' (mismatch)')+'">'+fvTblCount+'/'+appTblCount+'</div>')
          : '';
        h+='<td class="sc-num sc-fv-roi'+(fvLow?' sc-fv-low':(fvOk?' sc-fv-ok':''))+'"'
          +(fvSetup?' onclick="event.stopPropagation();openFvRoiModal(\''+curV.replace(/'/g,"\\'")+'\',\''+ds+'\','+idx+')" style="cursor:pointer" title="FourVenues setup $'+Number(fvSetup.totalSetup||0).toLocaleString()+' ('+fvTblCount+'/'+(appTblCount||fvTblCount)+' tbl) · Click to compare tiers vs ROI Target"':'')
          +'>'+(fvRoi!=null?('<b>'+rx1(fvRoi)+'</b>'):(fvSetup?('<span style="font-size:10px;color:#64748b">'+$k(fvSetup.totalSetup)+'</span>'):'\u2014'))+tblBadge+'</td>';
        h+='<td class="sc-num '+rCls+'"'+(tSty?' style="'+tSty+'"':'')+'><b>'+rx(r.roi_a)+'</b>'
          +(rCls?'<div class="sc-beat-icon">'+roiToneIcon(rCls)+'</div>':'')+'</td>';
        if(ri===0){
          h+='<td class="sc-sep" rowspan="'+nrows+'"></td>';
          h+=_pyCellsHtml(py||pyBlank, nrows);
        }
        h+='<td class="sc-act"><button type="button" class="sc-edit-btn" data-idx="'+idx+'" data-uid="'+showUid+'" data-action="editShow" title="Edit show">&#9998;</button></td>';
        h+='</tr>';
      });
    }
  }
  h+='</tbody></table>';
  document.getElementById('calBody').innerHTML=h;
  document.querySelectorAll('#calBody [data-action="djStatus"]').forEach(function(sel){
    _wireDjStatusSelect(sel, function(){
      if(sel.dataset.idx!=null && sel.dataset.idx!=='') updateShowDjStatus(+sel.dataset.idx, sel.value, sel, sel.dataset.uid);
      else updateAcctDjStatus(sel.dataset.ds, sel.value, sel);
    });
  });
  document.querySelectorAll('#calBody [data-action="finStatus"]').forEach(function(sel){
    _wireDjStatusSelect(sel, function(){ faSetFinanceFromSelect(sel); });
  });
  wireCalEditClicks();
  initCalColResize();
  fitCalListRows(days);
  window._calRenderRetries=0;
  }catch(eRender){
    try{ console.error('renderCal failed', eRender); }catch(eLog){}
    var calRootErr=document.getElementById('view-calendar');
    if(calRootErr) calRootErr.classList.add('view-on');
    var bodyErr=document.getElementById('calBody');
    var tries=window._calRenderRetries||0;
    if(bodyErr && tries<8){
      window._calRenderRetries=tries+1;
      bodyErr.innerHTML='<div style="padding:28px 24px;color:#475569;font-size:13px;font-weight:600">Loading schedule…</div>';
      setTimeout(function(){ if(typeof curView==='undefined'||curView==='calendar') renderCal(); }, 700);
    }else if(bodyErr){
      bodyErr.innerHTML='<div style="padding:20px 24px;color:#991b1b;font-size:13px;line-height:1.5">'
        +'<b>Calendar failed to render.</b> Hard refresh (Ctrl+Shift+R). '
        +'If it persists, open DevTools (F12) and run:<br>'
        +'<code style="display:block;margin-top:8px;padding:8px;background:#fef2f2;border-radius:8px">'
        +'sessionStorage.removeItem(\"rdg_sched_deleted_v1\");'
        +'sessionStorage.removeItem(\"rdg_sched_cleared_nights_v1\");'
        +'sessionStorage.removeItem(\"rdg_sched_edits_v2\"); location.reload();'
        +'</code></div>';
    }
  }
}

function _calEvCellPhone(evLabel){
  if(!evLabel) return '';
  return '<span class="sc-ev-label">'+String(evLabel).replace(/</g,'&lt;')+'</span>';
}
function _vipEsc(s){
  return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
}
/* Own note if this year has one; otherwise the same night last year. Click edits this year's note only. */
function _vipCellHtml(r, idx, uid, py){
  var own=r&&r.vipNote?String(r.vipNote).trim():'';
  var ly=py&&py.py_vip?String(py.py_vip).trim():'';
  var shown=own||ly;
  if(!r && !shown) return '<td class="sc-vip"></td>';
  var cls='vip-link';
  if(own) cls+=' has-note';
  else if(ly) cls+=' vip-ly';
  var title=own||'Click to leave a VIP comment';
  if(ly && ly!==own) title=(own?(own+' · '):'')+'Last year: '+ly;
  var label=shown?(typeof inboxTagify==='function'?inboxTagify(_vipEsc(shown)):_vipEsc(shown)):(r?'+ VIP':'');
  var lyMark=(!own && ly)?'<span class="vip-ly-tag">LY</span> ':'';
  var click=r?(' data-action="vipNote" data-show-idx="'+(idx|0)+'" data-uid="'+_vipEsc(uid)+'"'):'';
  return '<td class="sc-vip"><span class="'+cls+'"'+click+' title="'+_vipEsc(title)+'">'+lyMark+label+'</span></td>';
}

/* Reliable click-to-edit (delegation). Avoids broken inline handlers and drag-vs-click fights. */
var _PAST_ROI_EDIT_PASSWORD='lex';
function editPastRoiTarget(idx, uid){
  var r=null;
  if(typeof _findSchedByUidOrIdx==='function') r=_findSchedByUidOrIdx(uid, idx);
  if(!r && idx!=null && idx>=0 && idx<SCHED.length) r=SCHED[idx];
  if(!r||typeof isPastPerformanceDate!=='function'||!isPastPerformanceDate(r.d)) return;
  var pw=prompt('Password');
  if(pw==null) return;
  if(String(pw)!==_PAST_ROI_EDIT_PASSWORD){
    alert('Incorrect password.');
    return;
  }
  var cur=(typeof showTargets==='function')?showTargets(r):{roi_t:r.roi_t};
  var shown=cur.roi_t!=null?String(cur.roi_t):'';
  var entered=prompt('ROI target', shown);
  if(entered==null) return;
  var n=parseFloat(String(entered).replace(/x/ig,'').replace(/,/g,'').trim());
  if(!isFinite(n)||n<0){
    alert('Enter a ROI number.');
    return;
  }
  n=Math.round(n*100)/100;
  if(typeof saveShowTargetLock==='function') saveShowTargetLock(r, n);
  else { r.roi_t=n; r.roiManual=1; }
  if(typeof IDX!=='undefined' && typeof buildIdx==='function') IDX=buildIdx(SCHED);
  if(typeof go==='function') go();
}
function wireCalEditClicks(){
  var body=document.getElementById('calBody');
  if(!body || body._calEditWired===4) return;
  body._calEditWired=4;
  body.addEventListener('click', function(e){
    var roiEl=e.target.closest('[data-action="editPastRoi"]');
    if(roiEl && body.contains(roiEl)){
      e.preventDefault();
      e.stopPropagation();
      var roiIdx=parseInt(roiEl.getAttribute('data-show-idx'),10);
      editPastRoiTarget(isFinite(roiIdx)?roiIdx:-1, roiEl.getAttribute('data-uid')||'');
      return;
    }
    var addEl=e.target.closest('[data-action="addShow"]');
    if(addEl && body.contains(addEl)){
      e.preventDefault();
      e.stopPropagation();
      var ds=addEl.getAttribute('data-ds')||'';
      if(ds && typeof openAddModal==='function') openAddModal(ds);
      return;
    }
    var vipEl=e.target.closest('[data-action="vipNote"]');
    if(vipEl && body.contains(vipEl)){
      e.preventDefault();
      e.stopPropagation();
      var vipIdx=parseInt(vipEl.getAttribute('data-show-idx'),10);
      if(typeof editVipNote==='function') editVipNote(isFinite(vipIdx)?vipIdx:-1, vipEl.getAttribute('data-uid')||'');
      return;
    }
    var addEv=e.target.closest('[data-action="addEvent"]');
    if(addEv && body.contains(addEv)){
      e.preventDefault();
      e.stopPropagation();
      var evDs=addEv.getAttribute('data-ds')||'';
      if(evDs && typeof openAddSpecialWeek==='function') openAddSpecialWeek(evDs);
      return;
    }
    var el=e.target.closest('[data-action="editShow"]');
    if(!el || !body.contains(el)) return;
    e.preventDefault();
    e.stopPropagation();
    var idx=parseInt(el.getAttribute('data-show-idx')||el.getAttribute('data-idx'),10);
    var uid=el.getAttribute('data-uid')||'';
    if(typeof openEditModal==='function') openEditModal(idx, uid);
  });
}

/* Every Calendar List column can be dragged and retains its width. */
function initCalColResize(){
  var table=document.querySelector('#calBody .sched-tbl');
  if(!table) return;
  /* Phone: natural column widths, no fixed layout, so long DJ names never sit on top of the date. */
  if(document.body.classList.contains('mobile-mode')){
    table.style.removeProperty('table-layout');
    table.style.removeProperty('zoom');
    table.style.removeProperty('width');
    return;
  }
  var heads=Array.prototype.slice.call(table.querySelectorAll('thead th'));
  if(!heads.length) return;
  var saved={};
  try{ saved=JSON.parse(localStorage.getItem('rdg_cal_col_widths_v2')||'{}')||{}; }catch(e){}
  var inPy=false;
  var keys=heads.map(function(th,i){
    if(th.classList.contains('sc-sep')){inPy=true;return 'py-separator';}
    var text=(th.textContent||'').trim().toLowerCase().replace(/\(\d{4}\)/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    return (inPy?'py-':'current-')+(text||('column-'+i));
  });
  var legacy=parseInt(localStorage.getItem('rdg_dj_col_w')||'0',10);
  if(legacy && !saved['current-dj-guest']) saved['current-dj-guest']=legacy;

  /* Stable name-based keys prevent new columns from shifting old saved widths
     onto the PY separator or neighboring columns. */
  var widths=heads.map(function(th,i){
    if(keys[i]==='py-separator') return 3;
    var natural=th.getBoundingClientRect().width||70;
    if(keys[i]==='py-py-dj' && !saved[keys[i]]) natural=Math.max(145,natural);
    if(keys[i]==='current-3d' && !saved[keys[i]]) natural=34;
    if(keys[i]==='current-vip-comment' && !saved[keys[i]]) natural=Math.max(148, natural);
    return Math.round(saved[keys[i]] || natural);
  });
  table.style.tableLayout='fixed';
  function applyWidths(){
    var total=0;
    heads.forEach(function(th,i){
      var w=keys[i]==='py-separator'
        ? 3
        : Math.max((i===heads.length-1)?28:28, Math.min(600, widths[i]|0));
      widths[i]=w; total+=w;
      th.style.setProperty('width',w+'px','important');
      th.style.setProperty('min-width',w+'px','important');
      th.style.setProperty('max-width',w+'px','important');
    });
    /* One screen, no sideways slide: shrink the whole table to the width on show. */
    var calBody=document.getElementById('calBody');
    var avail=calBody.clientWidth||total;
    var z=total>avail?Math.max(.6,(avail-10)/total):1;
    if(z<1) table.style.setProperty('zoom',String(z));
    else table.style.removeProperty('zoom');
    calBody.dataset.calZoom=String(z);
    table.style.setProperty('width',(z<1?total:Math.max(total,avail))+'px','important');
    table.style.setProperty('min-width','0','important');
  }
  applyWidths();
  table._calApplyWidths=applyWidths;

  heads.forEach(function(th,i){
    if(th.classList.contains('sc-sep')) return;
    var handle=document.createElement('span');
    handle.className='sc-col-resizer';
    handle.title='Drag to resize '+(th.textContent.trim()||'column');
    th.appendChild(handle);
    handle.addEventListener('mousedown',function(ev){
      ev.preventDefault(); ev.stopPropagation();
      handle.classList.add('dragging');
      var startX=ev.clientX, startW=widths[i];
      function onMove(e){ widths[i]=startW+(e.clientX-startX)/(parseFloat(document.getElementById('calBody').dataset.calZoom)||1); applyWidths(); }
      function onUp(){
        handle.classList.remove('dragging');
        document.removeEventListener('mousemove',onMove);
        document.removeEventListener('mouseup',onUp);
        var out={}; widths.forEach(function(w,j){out[keys[j]]=Math.round(w);});
        try{localStorage.setItem('rdg_cal_col_widths_v2',JSON.stringify(out));}catch(e){}
      }
      document.addEventListener('mousemove',onMove);
      document.addEventListener('mouseup',onUp);
    });
  });
}


function fitCalListRows(days){
  var body=document.getElementById('calBody');
  if(!body) return;
  var rows=body.querySelectorAll('.sched-tbl tbody tr').length||Math.max(28,days|0);
  var zoom=parseFloat(body.dataset.calZoom)||1;
  var available=Math.max(180,body.clientHeight)/zoom;
  var headH=16;
  var rowH=Math.max(10,Math.floor(((available-headH-(zoom<1?14:4))/rows)*10)/10);
  var font=Math.max(8,Math.min(13,rowH*.74));
  var mini=Math.max(7,Math.min(10.5,font-1));
  var control=Math.max(9,Math.min(18,rowH-1));
  body.style.setProperty('--cal-row-h',rowH+'px');
  body.style.setProperty('--cal-font',font+'px');
  body.style.setProperty('--cal-mini-font',mini+'px');
  body.style.setProperty('--cal-control-h',control+'px');
  body.style.setProperty('--cal-head-h',headH+'px');
  body.style.setProperty('--cal-name-font',Math.max(9,Math.min(11,font))+'px');
  body.style.setProperty('--cal-head-font',Math.max(7,Math.min(10,font-.5))+'px');
  if(!window._calFitResizeBound){
    window._calFitResizeBound=true;
    window.addEventListener('resize',function(){
      if(curView!=='calendar'||calViewMode!=='list') return;
      var tbl=document.querySelector('#calBody .sched-tbl');
      if(tbl&&tbl._calApplyWidths) tbl._calApplyWidths();
      fitCalListRows(days);
    });
  }
}

/* P&L helper: blank out zeroed pre-open months so they don't look like real $0 sales. */
function _calPlMonth(venue, year, mm){
  var salesRaw=(typeof getBgtActual==='function')?getBgtActual(venue,year,mm,'sales'):null;
  var liveRaw=(typeof getBgtActual==='function')?getBgtActual(venue,year,mm,'live'):null;
  var hasPl=salesRaw!=null&&salesRaw>0;
  var sales=hasPl?salesRaw:null;
  var live=hasPl?liveRaw:null;
  return { sales:sales, live:live, pct:pctLive(sales, live), hasPl:hasPl };
}

function _overlaySumBs(shows, maxDate){
  var tBSM=0, tBSA=0, n=0;
  (shows||[]).forEach(function(r){
    if(!r||r._s==='empty') return;
    if(maxDate && r.d && r.d>maxDate) return;
    n++;
    var tgt=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m};
    tBSM+=(tgt&&tgt.bs_m!=null)?(+tgt.bs_m||0):(r.bs_m||0);
    tBSA+=(r.bs_a||0);
  });
  return {tBSM:tBSM, tBSA:tBSA, n:n};
}

/* 2026 Jan–Oct and all of 2027: the Guest DJ line. 2026 Nov–Dec stay the live target minus other categories. */
function calGuestDjBudget(venue, year, mm){
  var month=+mm;
  var y=+year;
  if(y===2027 || (y===2026 && month!==11 && month!==12)){
    var guest=(typeof getMonthlyBudget==='function')?getMonthlyBudget(venue, year, mm):null;
    return {amount:guest, guest:true, official:true};
  }
  var live=(typeof getBgtPlan==='function')?getBgtPlan(venue, year, mm, 'live'):null;
  if(live==null && typeof getMonthlyBudget==='function') live=getMonthlyBudget(venue, year, mm);
  if(month!==11 && month!==12) return {amount:live, guest:false};
  var other=0;
  /* Fixed month totals, not the Resident DJ Calendar, so this budget does not move with resident entries. */
  if(live!=null && typeof bgtLegacySpendRows==='function' && typeof bgtLegacyCategoryMonthSpend==='function'){
    bgtLegacySpendRows().forEach(function(row){
      if(!row||!row.ids) return;
      other+=bgtLegacyCategoryMonthSpend(venue, String(year), mm, row.ids)||0;
    });
    return {amount:Math.round(+live-other), guest:true};
  }
  return {amount:live, guest:true};
}
function calGuestDjSub(guestB){
  if(guestB&&guestB.official) return 'Guest DJ monthly budget';
  if(guestB&&guestB.guest) return 'Target minus other categories';
  return 'Live Entertainment budget';
}
/* Last-year strip: Fees / Budget / Variance + full-month BS Target / BS Actual. */
function renderCalPriorYearRecap(yr, mm){
  var box=document.getElementById('calPriorYearRecap');
  if(!box) return;
  if(!mm || !yr){ box.innerHTML=''; box.style.display='none'; return; }
  var py=yr-1;
  var mi=parseInt(mm,10);
  var s=hs(curV,py,mm);
  var hd='<div class="cal-py-hd">'+MN_SH[mi-1]+' '+py+' actual<span>Last year</span></div>';
  var shows=SCHED.filter(function(r){
    return (r.v||r.venue)===curV && r.d && r._s!=='empty' && inFiscalMonthFilter(r, py, mm);
  }).slice().sort(function(a,b){ return (a.d||'').localeCompare(b.d||''); });
  var fees=0;
  shows.forEach(function(r){ fees+=(r.fee||r.cost||0); });
  if(!shows.length&&s) fees=s.tFee||0;
  if(!shows.length && !s){
    box.innerHTML=hd+'<div class="cal-py-empty">No '+py+' records for '+curV+'.</div>';
    box.style.display='flex';
    return;
  }
  var guestB=calGuestDjBudget(curV, py, mm);
  var budget=guestB.amount;
  var feeVar=budget!=null?budget-fees:null;
  var feePct=budget?Math.round(fees/budget*100):null;
  var varCls=feeVar!=null?(feeVar>=0?'hit':'low'):'';
  var bs=_overlaySumBs(shows, null);
  var items=[
    {l:'Total Guest DJ Fees',v:fees?$k(fees):'-'},
    {l:guestB.guest?'Guest DJ Budget':'Total Budget',v:budget!=null?$k(budget):'-',s:calGuestDjSub(guestB)},
    {l:'Budget Variance',v:feeVar!=null?$kv(feeVar):'-',s:feePct!=null?feePct+'% of budget used':'-',cls:varCls},
    {l:'BS Target',v:bs.n?$k(bs.tBSM):'-',s:'Full month'},
    {l:'BS Actual',v:bs.n?$k(bs.tBSA):'-',s:'Full month'}
  ];
  box.innerHTML=hd+items.map(function(it){
    return '<div class="cal-py-item"><div class="cal-py-l">'+it.l+'</div><div class="cal-py-v'+(it.cls?' '+it.cls:'')+'">'+it.v+'</div>'
      +(it.s?'<div class="cal-recap-s">'+it.s+'</div>':'')+'</div>';
  }).join('');
  box.style.display='flex';
}

function renderCalMonthRecap(yr, mo, mm, showMap){
  var box=document.getElementById('calMonthRecap');
  if(!box) return;
  var fees=0;
  var monthShows=[];
  Object.keys(showMap||{}).forEach(function(ds){
    (showMap[ds]||[]).forEach(function(r){
      fees+=(r.fee||r.cost||0);
      monthShows.push(r);
    });
  });
  var guestB=calGuestDjBudget(curV, yr, mm);
  var budget=guestB.amount;
  var feeVar=budget!=null?budget-fees:null;
  var feePct=budget?Math.round(fees/budget*100):null;
  var bs=_overlaySumBs(monthShows, null);
  box.style.display='flex';
  box.innerHTML=
    '<div class="cal-recap-hd">'+MN_SH[mo]+' '+yr+' actual<span>This year</span></div>'
    +'<div class="cal-recap-item"><div class="cal-recap-l">Total Guest DJ Fees</div><div class="cal-recap-v">'+$k(fees||null)+'</div></div>'
    +'<div class="cal-recap-item"><div class="cal-recap-l">'+(guestB.guest?'Guest DJ Budget':'Total Budget')+'</div><div class="cal-recap-v">'+(budget!=null?$k(budget):'-')+'</div><div class="cal-recap-s">'+calGuestDjSub(guestB)+'</div></div>'
    +'<div class="cal-recap-item"><div class="cal-recap-l">Budget Variance</div><div class="cal-recap-v '+(feeVar!=null?(feeVar>=0?'hit':'low'):'')+'">'+(feeVar!=null?$kv(feeVar):'-')+'</div><div class="cal-recap-s">'+(feePct!=null?feePct+'% of budget used':'set budget in Budget tab')+'</div></div>'
    +'<div class="cal-recap-item"><div class="cal-recap-l">BS Target</div><div class="cal-recap-v">'+(bs.n?$k(bs.tBSM):'-')+'</div><div class="cal-recap-s">Full month</div></div>'
    +'<div class="cal-recap-item"><div class="cal-recap-l">BS Actual</div><div class="cal-recap-v">'+(bs.n?$k(bs.tBSA):'-')+'</div><div class="cal-recap-s">Full month</div></div>';
}

function _show3dFloorCheckHtml(tiers, bsTarget){
  var sum=0, nTables=0;
  (tiers||[]).forEach(function(t){
    var price=t.suggested!=null?+t.suggested:(+t.minimum||0);
    var n=(t.tables&&t.tables.length)||0;
    sum+=n*price;
    nTables+=n;
  });
  var tgt=bsTarget!=null&&isFinite(+bsTarget)?+bsTarget:null;
  var gap=tgt!=null?sum-tgt:null;
  var hit=gap!=null&&gap>=-0.5;
  var cls=gap==null?'':(hit?' hit':' short');
  var badge=gap==null?'—':(hit?'HIT':'SHORT');
  function money(n){ return formatFv3dMoney(Math.round(n)); }
  var varTxt=gap==null?'—':((gap>=0?'+':'−')+money(Math.abs(gap)));
  return '<div class="show3d-check'+cls+'">'
    +'<div class="show3d-check-hd"><span>Floor check</span><b>'+badge+'</b></div>'
    +'<div class="show3d-check-row"><span>'+nTables+' tables × price</span><b>'+money(sum)+'</b></div>'
    +'<div class="show3d-check-row"><span>BS target</span><b>'+(tgt!=null?money(tgt):'—')+'</b></div>'
    +'<div class="show3d-check-row"><span>vs target</span><b>'+varTxt+'</b></div>'
    +'</div>';
}
function closeShow3dModal(){
  var el=document.getElementById('show3dModal');
  if(el) el.remove();
}
function openShow3dModal(idx){
  closeShow3dModal();
  var r=SCHED[idx]; if(!r) return;
  var venue=r.v||r.venue;
  var key=fv3dKeyForVenue(venue);
  if(!key){
    alert('No 3D floor plan is available for '+venue+' yet.');
    return;
  }
  var model=FV_3D_MODELS.find(function(m){return m.key===key;});
  var fee=r.fee||r.cost||0;
  var priced=calcTierPricesForShow(venue, r.d, fee);
  var tgt=showTargets(r);
  var summer=!!(priced&&priced.summer);
  var remodel=!!(priced&&priced.remodel);
  var oct=!!(priced&&priced.oct);
  var planLbl=priced&&priced.label?priced.label:(summer?'Sunset Rituals rooftop':(remodel?'After Dark remodel':''));
  var tiersHtml=(priced?priced.tiers:[]).map(function(t){
    var price=t.suggested!=null?t.suggested:t.minimum;
    return '<div class="fv3d-tier" data-tier="'+t.name+'" style="--tier-color:'+t.color+';cursor:default">'
      +'<div class="fv3d-tier-top"><span class="fv3d-tier-name">'+t.name+'</span><span class="fv3d-tier-min">'+formatFv3dMoney(price)+'</span></div>'
      +'<div class="fv3d-tier-meta">'+t.tables.length+' tables \u00b7 up to '+t.capacity+' guests \u00b7 base '+formatFv3dMoney(t.minimum)+'</div>'
      +'<div class="fv3d-tables">'+t.tables.map(function(id){return '<span class="fv3d-table">#'+id+' \u00b7 '+formatFv3dMoney(price)+'</span>';}).join('')+'</div>'
      +'</div>';
  }).join('');

  var modal=document.createElement('div');
  modal.id='show3dModal';
  modal.className='modal-bg show3d-modal';
  modal.onclick=function(ev){ if(ev.target===modal) closeShow3dModal(); };
  modal.innerHTML='<div class="modal" onclick="event.stopPropagation()">'
    +'<div class="modal-hd"><h3>'+venue+(planLbl?' \u00b7 '+planLbl:'')+' \u00b7 3D tier pricing</h3><button class="modal-close" onclick="closeShow3dModal()">&#10005;</button></div>'
    +'<div class="modal-body">'
    +'<div style="font-size:11px;color:var(--ink2);margin-bottom:8px"><b>'+(djLabel(r.dj)||'TBD')+'</b> \u00b7 '+r.d
      +' \u00b7 Fee <b>'+$k(fee)+'</b> \u00b7 BS Target <b>'+$k(tgt.bs_m)+'</b> \u00b7 ROI Target <b>'+rx1(tgt.roi_t)+'</b>'
      +(summer?' \u00b7 <span style="color:#0f766e">Sunset Rituals · Aug\u2013Sep only</span>':'')
      +(oct?' \u00b7 <span style="color:#b45309">Lounge Oct 1 floor</span>':'')
      +(remodel?' \u00b7 <span style="color:#7c3aed">Lounge remodel · Sep 25–30</span>':'')+'</div>'
    +'<div class="show3d-layout">'
    +'<div class="show3d-host" id="show3dHost"><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbb8e8;font-size:12px">Loading floor plan&hellip;</div></div>'
    +'<div class="show3d-side">'
    +_show3dFloorCheckHtml(priced?priced.tiers:[], tgt&&tgt.bs_m)
    +'<div class="fv3d-pricing-hd">Table minimums to hit ROI</div>'
    +'<div class="fv3d-tier-list">'+tiersHtml+'</div>'
    +'<div class="fv3d-panel-note" style="margin-top:10px">'+(summer?'Exact Sunset Rituals rooftop table mins for this fee / day.':(oct?'Oct 1 floor tiers for this fee / day.':(remodel?'Remodel floor-plan tiers scaled to this show\'s BS target.':'Scaled from the static floor-plan configuration to this show\'s BS target.')))+' No booking or event data.</div></div>'
    +'</div></div>'
    +'<div class="modal-foot"><button type="button" class="btn-pdf" onclick="closeShow3dModal()">Close</button>'
    +'<button type="button" class="btn-pdf" style="background:var(--ink);color:#fff;border-color:var(--ink)" onclick="closeShow3dModal();_fv3dModelKey=\''+key+'\';_fv3dDate=\''+r.d+'\';setView(\'3d\')">Open full 3D view</button></div>'
    +'</div>';
  document.body.appendChild(modal);
  var host=document.getElementById('show3dHost');
  if(!host||!model) return;
  var modelUrl=(typeof fv3dEffectiveModelUrl==='function')
    ? (fv3dEffectiveModelUrl(key, r.d) || model.url)
    : model.url;
  _ensureModelViewerScript(function(){
    var h=document.getElementById('show3dHost');
    if(!h||!model) return;
    h.innerHTML='';
    var mv=document.createElement('model-viewer');
    mv.setAttribute('src', modelUrl);
    mv.setAttribute('alt', venue+(planLbl?' '+planLbl:'')+' 3D floor plan');
    mv.setAttribute('camera-controls','');
    mv.setAttribute('touch-action','pan-y');
    mv.setAttribute('interaction-prompt','none');
    mv.setAttribute('shadow-intensity','1');
    mv.setAttribute('exposure','1.1');
    var orbit=model.orbit||'45deg 60deg 110%';
    var tableKey=(typeof fv3dEffectiveTableKey==='function')?fv3dEffectiveTableKey(key, r.d):key;
    if(tableKey==='casa-neos-beach-club-summer' && model.summerOrbit) orbit=model.summerOrbit;
    if(tableKey==='casa-neos-beach-club-new' && model.fallOrbit) orbit=model.fallOrbit;
    if(tableKey==='casa-neos-beach-club-basel' && model.baselOrbit) orbit=model.baselOrbit;
    if((tableKey==='casa-neos-lounge-new'||tableKey==='casa-neos-lounge-oct'||/lounge\/model-new/.test(modelUrl||'')) && model.newOrbit) orbit=model.newOrbit;
    mv.setAttribute('camera-orbit', orbit);
    mv.style.cssText='width:100%;height:100%;background:transparent;--poster-color:transparent';
    h.appendChild(mv);
    renderFv3dHotspots(mv,tableKey,priced?priced.tiers:[]);
  });
}

/*     CALENDAR   grid (box) view                                   */
function dayGridClick(ds){ openAddModal(ds); }

function renderCalGrid(yr,mo,mm,days,showMap){
  var fiscalDates=datesInFiscalPeriod(yr, mo);
  var h='<div class="cal-grid" style="grid-template-columns:repeat(7,1fr)">';
  ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(function(d){h+='<div class="cg-dow">'+d+'</div>';});
  var firstDow=_parseYmd(fiscalDates[0]).getDay();
  for(var i=0;i<firstDow;i++) h+='<div class="cg-empty"></div>';

  fiscalDates.forEach(function(ds){
    var dObj=_parseYmd(ds);
    var day=dObj.getDate();
    var dow=dObj.getDay();
    var isToday=ds===TODAY;
    var shows=(showMap[ds]||[]).filter(function(r){return r._s!=='empty';});
    var evLabel=daySpecialLabel(ds)||'';

    var dc='cg-day';
    if(isToday) dc+=' cg-today';
    if(dow===0||dow===6) dc+=' cg-wknd';
    if(!shows.length) dc+=' cg-day-empty';

    h+='<div class="'+dc+'" data-ds="'+ds+'" onclick="dayGridClick(this.dataset.ds)">';
    h+='<div class="cg-dn"><span>'+MN_SH[dObj.getMonth()]+' '+day+'</span>'+(isToday?'<span class="cg-today-dot"></span>':'')+'</div>';
    if(evLabel) h+='<div class="cg-ev-banner">'+evLabel.replace(/</g,'&lt;')+'</div>';
    else h+='<button type="button" class="cg-add-event" title="Add event" onclick="event.stopPropagation();openAddSpecialWeek(\''+ds+'\')">+ Event</button>';

    shows.forEach(function(r){
      var st=r._s||'nd';
      var nm=djLabel(r.dj).slice(0,16);
      var idx=SCHED.indexOf(r);
      var tgt=showTargets(r);
      var bsM=tgt.bs_m;
      var feeCls=feeTierClass(r.fee||r.cost);
      h+='<div class="cg-chip cg-chip-'+st+'" data-idx="'+idx+'" data-uid="'+ensureShowUid(r)+'" data-action="editShow">';
      h+='<div class="cg-chip-dj">'+nm+'</div>';
      if(bsM||r.bs_a){
        h+='<div class="cg-chip-nums">';
        h+='<span>'+$k(bsM)+'</span>';
        var gTone=perfTone(r.bs_a, bsM, (r.fee||r.cost), r.roi_a, (typeof showTargets==='function'?showTargets(r).roi_t:r.roi_t)); var gSty=toneStyle(gTone);
        h+='<span class="'+gTone+'"'+(gSty?' style="'+gSty+'"':'')+'>'+$k(r.bs_a)+'</span>';
        h+='</div>';
      } else if(r.fee||r.cost) {
        h+='<div class="cg-chip-nums fee-cell '+(feeCls||'')+'"><span>'+$k(r.fee||r.cost)+'</span></div>';
      }
      h+='</div>';
    });
    h+='<button type="button" class="cg-add" title="Add show" onclick="event.stopPropagation();openAddModal(\''+ds+'\')">+</button>';

    h+='</div>';
  });
  h+='</div>';
  document.getElementById('calBody').innerHTML=h;
  wireCalEditClicks();
}

/*     CALENDAR   Full Year grid (12 mini-months)                    */
function renderCalYear(){
  applyVenueTint();
  var yr=curYr;
  var h='<div class="cy-legend"><b>Legend:</b> <span class="cy-legend-fee">Fee</span> &middot; <span class="cy-legend-target">BS Target</span> &middot; <span class="cy-legend-actual">BS Actual</span> &middot; DJ colors by fee (&lt;$10K blue / $10\u201350K salmon / &gt;$50K red)</div>';
  h+='<div class="cal-year-grid">';
  for(var mo=0; mo<12; mo++){
    var fiscalDates=datesInFiscalPeriod(yr, mo);
    var mm=(mo+1<10?'0':'')+(mo+1);

    var showMap={};
    SCHED.forEach(function(r){
      if((r.v||r.venue)!==curV||r._s==='empty') return;
      if(!r.d||!dateInFiscalPeriod(r.d, yr, mo)) return;
      if(!showMap[r.d]) showMap[r.d]=[];
      showMap[r.d].push(r);
    });

    h+='<div class="cy-month">';
    h+='<div class="cy-month-hd" onclick="jumpFromYear('+mo+')">'+MN_FULL[mo]+' <span style="font-weight:600;color:var(--ink3);font-size:9px">'+fiscalPeriodShortRange(yr,mo)+'</span></div>';
    h+='<div class="cy-col-labels"><span></span><span></span><span class="cy-col-lbl">Fee</span><span class="cy-col-lbl">Target</span><span class="cy-col-lbl">Actual</span></div>';
    h+='<div class="cy-days-list">';
    fiscalDates.forEach(function(ds){
      var shows=showMap[ds]||[];
      var isToday=ds===TODAY;
      var dObj=_parseYmd(ds);
      var day=dObj.getDate();
      if(!shows.length){
        if(isToday) h+='<div class="cy-row cy-row-today"><span class="cy-daynum">'+day+'</span><span class="cy-empty-lbl">Today</span></div>';
        return;
      }
      shows.forEach(function(r,ri){
        var st=r._s||'nd';
        var idxTgt=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m,roi_t:r.roi_t};
        var idxTone=(typeof perfTone==='function')?perfTone(r.bs_a, idxTgt.bs_m, (r.fee||r.cost), r.roi_a, idxTgt.roi_t):'';
        if(st==='miss' && idxTone==='near') st='beat';
        var nm=djLabel(r.dj).slice(0,14);
        var idx=SCHED.indexOf(r);
        h+='<div class="cy-row cy-row-'+st+(isToday?' cy-row-today':'')+'" data-idx="'+idx+'" data-uid="'+ensureShowUid(r)+'" data-action="editShow">';
        h+='<span class="cy-daynum">'+(ri===0?day:'')+'</span>';
        var cyTgtObj=showTargets(r); var cyFee=r.fee||r.cost; var cyTone=perfTone(r.bs_a, cyTgtObj.bs_m, cyFee, r.roi_a, cyTgtObj.roi_t); var cySty=toneStyle(cyTone);
        var cyFeeCls=feeTierClass(cyFee);
        h+='<span class="cy-djname '+cyTone+'">'+nm+'</span>';
        h+='<span class="cy-fee '+(cyFeeCls||'')+'">'+$k(cyFee)+'</span>';
        h+='<span class="cy-target">'+$k(cyTgtObj.bs_m)+'</span>';
        h+='<span class="cy-actual '+cyTone+'"'+(cySty?' style="'+cySty+'"':'')+'>'+$k(r.bs_a)+'</span>';
        h+='</div>';
      });
    });
    h+='</div></div>';
  }
  h+='</div>';
  document.getElementById('calBody').innerHTML=h;
  wireCalEditClicks();
}
function jumpFromYear(mo){ curM=mo; calViewMode='list'; go(); }

function jumpToMonth(m){ curM=m; curView='calendar'; go(); }
function jumpAcctMonth(m){ acctM=m; renderAccounting(); }

/*    Venue-branded day tinting: lighten venue color for pastel backgrounds    */
function hexLighten(hex, pct){
  hex=hex.replace('#','');
  var r=parseInt(hex.substr(0,2),16), g=parseInt(hex.substr(2,2),16), b=parseInt(hex.substr(4,2),16);
  r=Math.round(r+(255-r)*pct); g=Math.round(g+(255-g)*pct); b=Math.round(b+(255-b)*pct);
  return 'rgb('+r+','+g+','+b+')';
}
function applyVenueTint(){
  var c=venueColor(curV);
  var styleEl=document.getElementById('venueTintStyle');
  if(!styleEl){
    styleEl=document.createElement('style'); styleEl.id='venueTintStyle';
    document.head.appendChild(styleEl);
  }
  /* Weekend + any day with a performance share the venue tint */
  var weekendTint=hexLighten(c.a,0.92);
  styleEl.textContent =
    '.sc-sat td:not(.sc-sep){background:'+weekendTint+' !important}'
    +'.sc-sun td:not(.sc-sep){background:'+weekendTint+' !important}'
    +'.sc-has-show td:not(.sc-sep){background:'+weekendTint+' !important}'
    +'.sc-fri:not(.sc-has-show) td:not(.sc-sep){background:var(--card) !important}'
    +'.sc-wedthu:not(.sc-has-show) td:not(.sc-sep){background:var(--card) !important}';
}

/*                                                               
   MONTHLY SUMMARY   all 12 months
                                                                  */
/* renderSummary removed: the Bottle Service Monthly Summary was replaced by the DATA page (js/nightdata.js). */

/*                                                               
   ALL SHOWS
                                                                  */
function renderAllShows(){
  var recs=SCHED.filter(function(r){return (r.v||r.venue)===curV&&r.d&&r._s!=='empty'&&dateInFiscalYear(r.d,curYr)&&(r.bs_a||r.bs_m||r._s==='beat'||r._s==='miss'||r._s==='fut'||r._s==='nd');});
  recs.sort(function(a,b){return a.d<b.d?-1:1;});
  if(!recs.length){
    document.getElementById('allshowsBody').innerHTML='<div class="empty">No data for '+curV+' '+curYr+'</div>';
    return;
  }
  var h='<table class="shows-tbl"><thead><tr>'
    +'<th>Date</th><th>DJ</th><th>Fee</th><th>BS Target</th><th>BS Actual</th><th>Ticket Sales</th>'
    +'<th>ROI Tgt</th><th>ROI Act</th><th>Status</th>'
    +'</tr></thead><tbody>';
  recs.forEach(function(r){
    var tgt=showTargets(r);
    var bsM=tgt.bs_m, roiT=tgt.roi_t;
    var fee=r.fee||r.cost;
    var bCls=perfTone(r.bs_a, bsM, fee, r.roi_a, roiT);
    var rCls=bCls;
    var dt=new Date(r.d+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
    var stLabel=r._s==='beat'?'Beat':r._s==='miss'?'Miss':r._s==='fut'?'Upcoming':r._s==='nd'?'N/A':(r._s||'N/A');
    var stPill=r._s==='beat'?'p-beat':r._s==='miss'?'p-miss':'p-nd';
    h+='<tr>';
    h+='<td class="td-dt">'+dt+'</td>';
    h+='<td class="td-dj '+bCls+'">'+(r.dj||'-')+'</td>';
    h+='<td>'+$k(fee)+'</td>';
    h+='<td>'+$k(bsM)+'</td>';
    h+='<td class="'+bCls+'"><b>'+$k(r.bs_a)+'</b></td>';
    var asTix=_showTickets(r);
    h+='<td>'+(asTix>0?$k(asTix):'-')+'</td>';
    h+='<td>'+rx1(roiT)+'</td>';
    h+='<td class="'+rCls+'"><b>'+rx(r.roi_a)+'</b></td>';
    h+='<td><span class="pill '+stPill+'">'+stLabel+'</span></td>';
    h+='</tr>';
  });
  h+='</tbody></table>';
  document.getElementById('allshowsBody').innerHTML=h;
}

/*                                                               
   ROI RANKING   venue all-time, click DJ for full history
                                                                  */
var _lbDJ = null; /* selected DJ for detail view */
var _lbSort = { key: 'score', dir: 'desc' };
var _lbVenue = ''; /* '' = all locations */
var _lbFeeBracket = 'all';
/* Fee brackets: 0–5K, 5–15K, 15–25K, then +10K steps to 85K, then 85K+.
   Upper bound inclusive; next bracket starts just above. */
var LB_FEE_BRACKETS = [
  {id:'all',   label:'All fees', min:null, max:null},
  {id:'0-5',   label:'$0–5K',   min:0,     max:5000},
  {id:'5-15',  label:'$5–15K',  min:5000,  max:15000},
  {id:'15-25', label:'$15–25K', min:15000, max:25000},
  {id:'25-35', label:'$25–35K', min:25000, max:35000},
  {id:'35-45', label:'$35–45K', min:35000, max:45000},
  {id:'45-55', label:'$45–55K', min:45000, max:55000},
  {id:'55-65', label:'$55–65K', min:55000, max:65000},
  {id:'65-75', label:'$65–75K', min:65000, max:75000},
  {id:'75-85', label:'$75–85K', min:75000, max:85000},
  {id:'85+',   label:'$85K+',   min:85000, max:null}
];

function setLbVenue(v){
  _lbVenue=v||'';
  _lbDJ=null;
  renderLeaderboard();
}
function setLbFeeBracket(id){
  _lbFeeBracket=id||'all';
  _lbDJ=null;
  renderLeaderboard();
}
function _lbFeeBracketDef(){
  for(var i=0;i<LB_FEE_BRACKETS.length;i++){
    if(LB_FEE_BRACKETS[i].id===_lbFeeBracket) return LB_FEE_BRACKETS[i];
  }
  return LB_FEE_BRACKETS[0];
}
function _lbFeeInBracket(fee, br){
  if(!br || br.id==='all' || (br.min==null && br.max==null)) return true;
  var f=+(fee||0);
  if(br.id==='0-5') return f>=0 && f<=5000;
  if(br.max==null) return f>br.min; /* 85K+ */
  return f>br.min && f<=br.max;
}
function _lbPopulateFilters(){
  var vs=document.getElementById('lbVenue');
  if(vs){
    var venues=[];
    try{
      SCHED.forEach(function(r){
        var v=r.v||r.venue;
        if(!v) return;
        if(typeof HIDE_V!=='undefined' && HIDE_V.indexOf(v)>=0) return;
        if(venues.indexOf(v)<0) venues.push(v);
      });
    }catch(e){}
    venues.sort();
    var html='<option value="">All locations</option>'
      +venues.map(function(v){ return '<option value="'+String(v).replace(/"/g,'&quot;')+'">'+v+'</option>'; }).join('');
    if(vs._lbHtml!==html){
      vs._lbHtml=html;
      vs.innerHTML=html;
    }
    vs.value=_lbVenue||'';
  }
  var fs=document.getElementById('lbFeeBracket');
  if(fs && !fs._lbWired){
    fs._lbWired=1;
    fs.innerHTML=LB_FEE_BRACKETS.map(function(b){
      return '<option value="'+b.id+'">'+b.label+'</option>';
    }).join('');
  }
  if(fs) fs.value=_lbFeeBracket||'all';
}
function _lbFilterShows(shows){
  var br=_lbFeeBracketDef();
  return (shows||[]).filter(function(r){
    var venue=r.venue||r.v||'';
    if(_lbVenue && venue!==_lbVenue) return false;
    var fee=r.fee!=null?r.fee:(r.cost!=null?r.cost:0);
    if(!_lbFeeInBracket(fee, br)) return false;
    return true;
  });
}
function _lbFilterLabel(){
  var bits=[];
  bits.push(_lbVenue||'All locations');
  bits.push(_lbFeeBracketDef().label);
  return bits.join(' · ');
}

function lbSortBy(key){
  if(_lbSort.key === key) _lbSort.dir = _lbSort.dir === 'desc' ? 'asc' : 'desc';
  else { _lbSort.key = key; _lbSort.dir = 'desc'; }
  renderLeaderboard();
}
function _lbSortMark(key){
  if(_lbSort.key !== key) return '';
  return _lbSort.dir === 'desc' ? ' ?' : ' ?';
}
function _lbTh(label, key){
  return '<th style="cursor:pointer;user-select:none" onclick="event.stopPropagation();lbSortBy(\''+key+'\')" title="Sort by '+label+'">'+label+_lbSortMark(key)+'</th>';
}

function renderLeaderboard(){
  if(_lbDJ) { renderDJDetail(_lbDJ); return; }
  _lbPopulateFilters();
  var q=(document.getElementById('lbSearch')||{value:''}).value||'';
  var qs=q.trim().toUpperCase();
  /* Filter shows first, then rank DJs only inside that slice. */
  var raw=_lbFilterShows(SCHED.filter(function(r){
    return r._s!=='empty'&&r.roi_a!=null&&r.bs_a;
  })).map(function(r){
    return {venue:r.venue||r.v,dj:r.dj,cost:r.fee||r.cost,bs_a:r.bs_a,bs_m:r.bs_m,roi_a:r.roi_a,roi_t:r.roi_t,beat:r.beat,d:r.d};
  });
  var djMap={};
  raw.forEach(function(r){
    var key=(r.dj||'').trim().toUpperCase(); if(!key) return;
    if(!djMap[key]) djMap[key]={dj:r.dj,n:0,beats:0,meas:0,tFee:0,tBS:0,rois:[],shows:[],venues:{}};
    djMap[key].n++;
    djMap[key].rois.push(r.roi_a);
    if(r.roi_t) djMap[key].meas++;
    if(r.beat===1) djMap[key].beats++;
    djMap[key].tFee+=(r.cost||0);
    djMap[key].tBS+=(r.bs_a||0);
    djMap[key].shows.push(r);
    djMap[key].venues[r.venue]=(djMap[key].venues[r.venue]||0)+1;
  });
  var list=Object.keys(djMap).map(function(k){
    var d=djMap[k];
    var avgROI=d.rois.reduce(function(a,b){return a+b;},0)/d.rois.length;
    var avgBS=Math.round(d.tBS/d.n);
    var avgFeePaid=Math.round(d.tFee/d.n);
    var misses=Math.max(0, d.meas - d.beats);
    var br=d.meas?Math.round(d.beats/d.meas*100):0;
    var score=avgROI*(d.meas?d.beats/d.meas:0.5)*Math.log(d.n+1);
    var fairFee=leaderboardSuggestedFee(avgBS, avgFeePaid, br);
    var venueList=Object.keys(d.venues).sort(function(a,b){return d.venues[b]-d.venues[a];});
    return {dj:d.dj,n:d.n,beats:d.beats,misses:misses,meas:d.meas,avgROI:avgROI,br:br,score:score,
      tFee:d.tFee,tBS:d.tBS,shows:d.shows,avgBS:avgBS,avgFeePaid:avgFeePaid,fairFee:fairFee,venues:venueList};
  });

  var sortKey = _lbSort.key || 'score';
  var dir = _lbSort.dir === 'asc' ? 1 : -1;
  list.sort(function(a,b){
    var av=a[sortKey], bv=b[sortKey];
    if(av==null && bv==null) return 0;
    if(av==null) return 1;
    if(bv==null) return -1;
    if(typeof av === 'string'){
      var cmp=String(av).localeCompare(String(bv));
      return dir * (cmp || String(a.dj).localeCompare(String(b.dj)));
    }
    if(av === bv){
      if(a.br !== b.br) return dir * (a.br - b.br);
      return dir * (a.n - b.n);
    }
    return dir * (av - bv);
  });
  if(qs) list=list.filter(function(r){return r.dj.toUpperCase().indexOf(qs)>=0;});

  var note=document.getElementById('lbFilterNote');
  if(note){
    note.textContent=list.length
      ? ('Ranking '+list.length+' DJ'+(list.length===1?'':'s')+' · '+raw.length+' show'+(raw.length===1?'':'s')+' · '+_lbFilterLabel())
      : ('No shows match '+_lbFilterLabel());
  }
  var sub=document.getElementById('pgSub');
  if(sub && curView==='leaderboard') sub.innerHTML='<span>ROI Ranking · '+_lbFilterLabel()+'</span>';

  var h='<table class="shows-tbl"><thead><tr>'
    +'<th>#</th>'
    +_lbTh('DJ','dj')
    +'<th>Venue(s)</th>'
    +_lbTh('Shows','n')
    +_lbTh('Beat/Miss','beats')
    +_lbTh('Beat %','br')
    +_lbTh('Avg ROI','avgROI')
    +_lbTh('Avg BS/show','avgBS')
    +_lbTh('Avg Fee Paid','avgFeePaid')
    +_lbTh('Suggested Fee','fairFee')
    +_lbTh('Total BS Act','tBS')
    +'</tr></thead><tbody>';
  if(!list.length){
    h+='<tr><td colspan="11" style="text-align:center;padding:28px;color:var(--ink3)">No ranked shows for this location / fee range.</td></tr>';
  }
  list.forEach(function(r,i){
    var fairCls = r.fairFee && r.avgFeePaid && r.fairFee<r.avgFeePaid ? 'low' : '';
    var VENUE_SHORT={'Casa Neos Beach Club':'CNBC','Casa Neos Lounge':'CNL','MILA Lounge':'MILA'};
    var venueBadges = '<div class="lb-venue-badges">' + r.venues.map(function(v){
      var c=venueColor(v);
      var short=VENUE_SHORT[v]||v.slice(0,4).toUpperCase();
      return '<span class="lb-venue-badge" style="background:'+c.a+'1a;color:'+c.a+'" title="'+v+'">'+short+'</span>';
    }).join('') + '</div>';
    var suggTitle = r.br >= 50
      ? 'Beat % ? 50% ? match avg fee paid'
      : 'Beat % under 50% ? judgment fee from proven BS (capped at avg paid)';
    h+='<tr class="lb-row" onclick="showDJDetail(\''+encodeURIComponent(r.dj)+'\')">';
    h+='<td style="color:var(--ink3);font-weight:700">'+(i+1)+'</td>';
    h+='<td class="td-dj lb-dj-link" style="font-weight:700">'+r.dj+'</td>';
    h+='<td>'+venueBadges+'</td>';
    h+='<td style="text-align:center">'+r.n+'</td>';
    h+='<td style="text-align:center" title="'+r.beats+' beat / '+r.misses+' miss">'+r.beats+'/'+r.misses+'</td>';
    h+='<td class="'+(r.br>=60?'hit':'low')+'" style="text-align:center;font-weight:700">'+r.br+'%</td>';
    h+='<td class="'+(r.br>=60?'hit':'low')+'" style="font-weight:700">'+r.avgROI.toFixed(1)+'x</td>';
    h+='<td>'+$k(r.avgBS)+'</td>';
    h+='<td style="color:var(--ink3)">'+$k(r.avgFeePaid)+'</td>';
    h+='<td class="'+fairCls+'" style="font-weight:800" title="'+suggTitle+'">'+$k(r.fairFee)+'</td>';
    h+='<td style="font-weight:700">'+$k(r.tBS)+'</td>';
    h+='</tr>';
  });
  h+='</tbody></table>';
  document.getElementById('lbBody').innerHTML=h;
}


function showDJDetail(djEnc){
  _lbDJ=djEnc;
  renderDJDetail(djEnc);
}

function _lbRoiPassed(show){
  return !!(show && show.roi_a!=null && show.roi_t!=null && +show.roi_t>0 && +show.roi_a>=+show.roi_t);
}
/* Fee is up when this night costs more than the same DJ's fees in the prior fiscal year. */
function _lbYoyFeeMarks(shows){
  var byYear={};
  shows.forEach(function(r){
    var y=(typeof fiscalYearForDate==='function' && r.d)?fiscalYearForDate(r.d):parseInt(String(r.d||'').slice(0,4),10);
    r._fy=y;
    if(!byYear[y]) byYear[y]={};
    var venue=r.venue||'';
    if(!byYear[y][venue]) byYear[y][venue]=[];
    if(r.cost>0) byYear[y][venue].push(+r.cost);
  });
  function avg(arr){
    if(!arr||!arr.length) return null;
    var sum=0;
    arr.forEach(function(n){ sum+=n; });
    return sum/arr.length;
  }
  var marks=[];
  shows.forEach(function(r){
    var prev=byYear[(r._fy||0)-1];
    var pool=prev&&prev[r.venue]&&prev[r.venue].length?prev[r.venue]:null;
    if(!pool&&prev){
      pool=[];
      Object.keys(prev).forEach(function(v){ pool=pool.concat(prev[v]||[]); });
    }
    var base=avg(pool);
    if(base==null||!(+r.cost>base)){ marks.push(null); return; }
    marks.push({prior:Math.round(base), year:(r._fy||0)-1});
  });
  return marks;
}
function renderDJDetail(djEnc){
  var djName=decodeURIComponent(djEnc);
  var djKey=djName.trim().toUpperCase();
  _lbPopulateFilters();
  /* Detail respects the same location / fee filters as the ranking. */
  var shows=_lbFilterShows(SCHED.filter(function(r){
    return r._s!=='empty'&&r.dj&&r.dj.trim().toUpperCase()===djKey&&r.bs_a;
  })).map(function(r){return {venue:r.venue||r.v,dj:r.dj,cost:r.fee||r.cost,bs_a:r.bs_a,bs_m:r.bs_m,roi_a:r.roi_a,roi_t:r.roi_t,beat:r.beat,d:r.d};})
   .sort(function(a,b){return a.d<b.d?-1:1;});

  var note=document.getElementById('lbFilterNote');
  if(note) note.textContent=djName+' · '+shows.length+' show'+(shows.length===1?'':'s')+' · '+_lbFilterLabel();
  document.getElementById('lbMeta') && (document.getElementById('lbMeta').textContent=djName+'   '+shows.length+' shows · '+_lbFilterLabel());

  var roiVals=shows.filter(function(r){return r.roi_a;});
  var avgROI=roiVals.length?roiVals.reduce(function(s,r){return s+r.roi_a;},0)/roiVals.length:0;
  var beats=shows.filter(function(r){return r.beat===1;}).length;
  var meas=shows.filter(function(r){return r.beat!==null&&r.beat!==undefined;}).length;
  var tBS=shows.reduce(function(s,r){return s+(r.bs_a||0);},0);
  var tFee=shows.reduce(function(s,r){return s+(r.cost||0);},0);
  var avgBS=shows.length?Math.round(tBS/shows.length):0;
  var avgFeePaid=shows.length?Math.round(tFee/shows.length):0;
  var suggFee=leaderboardSuggestedFee(avgBS, avgFeePaid, meas?Math.round(beats/meas*100):0);
  var roiPassed=shows.filter(_lbRoiPassed).length;
  var roiMeasured=shows.filter(function(r){ return r.roi_a!=null && r.roi_t!=null && +r.roi_t>0; }).length;
  var roiScore=roiMeasured?Math.round(roiPassed/roiMeasured*100)/10:null;
  function roiScoreText(n){
    if(n==null||!isFinite(n)) return '—';
    var t=Math.round(n*10)/10;
    return (t%1)?t.toFixed(1):String(t);
  }
  var feeMarks=_lbYoyFeeMarks(shows);
  var feeUp=feeMarks.filter(function(m){ return !!m; }).length;

  var h='<div style="padding:12px 16px;background:var(--card);border-bottom:0.5px solid var(--hair);display:flex;align-items:center;gap:16px;flex-wrap:wrap">';
  h+='<button onclick="_lbDJ=null;renderLeaderboard()" style="font-size:11px;font-weight:600;padding:5px 12px;border-radius:var(--r);border:0.5px solid var(--rule);background:var(--card);cursor:pointer;font-family:inherit">&#8592; Rankings</button>';
  h+='<div style="font-size:20px;font-weight:900;letter-spacing:-.5px">'+djName+'</div>';
  var bCls=meas&&beats/meas>=0.6?'hit':'low';
  [
    {l:'Shows',v:shows.length,c:''},
    {l:'ROI score',v:roiScore==null?'-':roiScoreText(roiScore)+'/10',c:roiScore!=null&&roiScore>=6?'hit':(roiScore!=null?'low':'')},
    {l:'Avg ROI',v:avgROI?avgROI.toFixed(1)+'x':'-',c:bCls},
    {l:'Beat rate',v:meas?Math.round(beats/meas*100)+'%':'-',c:bCls},
    {l:'Avg BS/show',v:$k(avgBS),c:''},
    {l:'Avg fee paid',v:$k(avgFeePaid),c:''},
  ].forEach(function(k){
    h+='<div style="text-align:center"><div style="font-size:18px;font-weight:800" class="'+k.c+'">'+k.v+'</div><div style="font-size:9px;color:var(--ink3);text-transform:uppercase;letter-spacing:.05em">'+k.l+'</div></div>';
  });
  /* Suggested fee   highlighted separately */
  h+='<div class="lb-score" title="ROI completion out of 10. 10 means every measured night met the ROI target.">';
  h+='<b>'+(roiScore==null?'—':roiScoreText(roiScore))+'<small>/10</small></b>';
  h+='<span>ROI score</span>';
  h+='<em>'+(roiMeasured?('passed '+roiPassed+' of '+roiMeasured):'no ROI target')+'</em>';
  h+='</div>';
  if(feeUp){
    h+='<div class="lb-fee-flag" title="Fee on these nights is higher than this DJ\'s fees last year">';
    h+='<b>Fee up</b><span>'+feeUp+' night'+(feeUp===1?'':'s')+' vs last year</span>';
    h+='</div>';
  }
  h+='<div style="text-align:center;margin-left:auto;background:var(--blue-bg);padding:6px 14px;border-radius:10px">';
  h+='<div style="font-size:18px;font-weight:900;color:var(--blue)">'+$k(suggFee)+'</div>';
  h+='<div style="font-size:9px;color:var(--blue);text-transform:uppercase;letter-spacing:.05em;font-weight:700">Suggested fee</div>';
  h+='</div>';
  h+='</div>';

  h+='<table class="shows-tbl"><thead><tr>'
    +'<th>Date</th><th>Venue</th><th>Fee</th><th>BS Target</th><th>BS Actual</th>'
    +'<th>ROI Tgt</th><th>ROI Act</th><th>Status</th>'
    +'</tr></thead><tbody>';
  if(!shows.length){
    h+='<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--ink3)">No shows for this DJ in '+_lbFilterLabel()+'.</td></tr>';
  }
  shows.forEach(function(r, i){
    var bsCls=perfTone(r.bs_a, r.bs_m, (r.fee||r.cost), r.roi_a, r.roi_t);
    var rCls=bsCls;
    var dt=new Date(r.d+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
    var feeMark=feeMarks[i];
    var feeFlag=feeMark?' <span class="lb-fee-up" title="Up from '+$k(feeMark.prior)+' in '+feeMark.year+'">Fee up</span>':'';
    h+='<tr>';
    h+='<td class="td-dt">'+dt+'</td>';
    h+='<td style="font-size:10px;color:var(--ink3)">'+r.venue+'</td>';
    h+='<td>'+$k(r.cost)+feeFlag+'</td>';
    h+='<td>'+$k(r.bs_m)+'</td>';
    h+='<td class="'+bsCls+'"><b>'+$k(r.bs_a)+'</b></td>';
    h+='<td>'+rx1(r.roi_t)+'</td>';
    h+='<td class="'+rCls+'"><b>'+rx(r.roi_a)+'</b></td>';
    h+='<td><span class="pill '+(r.beat===1?'p-beat':r.beat===0?'p-miss':'p-nd')+'">'+(r.beat===1?'Beat':r.beat===0?'Miss':'N/A')+'</span></td>';
    h+='</tr>';
  });
  h+='</tbody></table>';
  document.getElementById('lbBody').innerHTML=h;
}

var ACCT_DOC_MAX=5;
function _acctDocsKey(kind){ return kind==='invoice'?'invoices':'contracts'; }
function _acctDocRoom(docs){
  return Math.max(0, ACCT_DOC_MAX-((docs&&docs.length)||0));
}
function _acctDocList(acct, kind){
  _acctNormalize(acct);
  return acct[_acctDocsKey(kind)]||[];
}
/* Missing invoice, missing contract, or both, from the PDFs actually in the boxes. */
function acctGapStatus(acct){
  var inv=(acct&&acct.invoices&&acct.invoices.length)||0;
  var con=(acct&&acct.contracts&&acct.contracts.length)||0;
  if(!inv&&!con) return 'Missing Contract & Invoice';
  if(!inv) return 'Missing Invoice';
  if(!con) return 'Missing Contract';
  return '';
}
function _acctIsAutoMissing(st){
  return st==='Missing Invoice'||st==='Missing Contract'||st==='Missing Contract & Invoice';
}
/* A status someone already set always shows. With none set, the default follows the PDFs:
   missing invoice, missing contract, or both. Manual choices (including Missing*) always stick. */
function _acctApPicked(acct){
  var log=(acct&&acct.log)||[];
  for(var i=log.length-1;i>=0;i--) if(log[i]&&log[i].field==='AP Status') return _acctCanonicalApStatus(log[i].to)===acct.apStatus;
  return false;
}
function acctShownAp(acct){
  var st=(acct&&acct.apStatus)||'';
  if(st && (acct.apManual || !_acctIsAutoMissing(st) || _acctApPicked(acct))) return st;
  return acctGapStatus(acct);
}
function acctNightRecord(show){
  if(!show||!show.d||typeof acctData==='undefined') return null;
  var date=show.d;
  var venue=show.v||show.venue||'';
  var year=(typeof fiscalYearForDate==='function')?fiscalYearForDate(date):'';
  var keys=[String(venue)+'|'+year+'|'+String(date).slice(5,7)+'|'+date];
  try{
    var live=(typeof acctKey==='function')?acctKey(date):'';
    if(live&&keys.indexOf(live)<0) keys.push(live);
  }catch(e){}
  for(var i=0;i<keys.length;i++){
    if(acctData[keys[i]]) return (typeof _acctNormalize==='function')?_acctNormalize(acctData[keys[i]]):acctData[keys[i]];
  }
  return null;
}
function acctNightDocsReady(show){
  var acct=acctNightRecord(show);
  if(!acct) return false;
  return (acct.invoices&&acct.invoices.length>0)&&(acct.contracts&&acct.contracts.length>0);
}
function acctSyncApFromDocs(ds){
  if(!ds||typeof getAcct!=='function') return;
  var acct=_acctNormalize(String(ds).indexOf('|')>=0?acctData[ds]:getAcct(ds));
  if(!acct) return;
  var prev=acct.apStatus||'';
  /* Never touch a status a person set. Only the automatic Missing* default follows the PDFs. */
  if(acct.apManual || !_acctIsAutoMissing(prev) || _acctApPicked(acct)) return;
  var next=acctGapStatus(acct)||'';
  if(prev===next) return;
  acct.apStatus=next||null;
  if(typeof _acctEffectiveStatus==='function') acct.status=_acctEffectiveStatus(acct);
  _acctPersistDay(ds, ['apStatus']);
}
function _acctGuessPdfPages(file){
  return new Promise(function(resolve){
    if(!file){ resolve(null); return; }
    var reader=new FileReader();
    reader.onload=function(){
      try{
        var text=String(reader.result||'');
        var matches=text.match(/\/Type\s*\/Page\b/g);
        resolve(matches&&matches.length?matches.length:null);
      }catch(e){ resolve(null); }
    };
    reader.onerror=function(){ resolve(null); };
    reader.readAsText(file.slice(0, Math.min(file.size, 2*1024*1024)));
  });
}
function _acctDocDropHtml(ds, kind, docs, tone){
  var label=kind==='invoice'?'Invoice':'Contract';
  var fresh=window._acctFreshDocs||{};
  var posted=window._acctFreshZones&&window._acctFreshZones[ds+'|'+kind];
  var kept=(docs&&docs.length)?' acct-doc-kept':'';
  var room=_acctDocRoom(docs);
  var n=(docs&&docs.length)||0;
  var hint=room
    ?'<div class="acct-doc-hint"><span class="acct-doc-ico">PDF</span><b>'+(n?'Drop another '+label:'Drop '+label)+'</b><span>'+(n?(n+' of '+ACCT_DOC_MAX):'up to '+ACCT_DOC_MAX)+'</span></div>'
    :'<div class="acct-doc-hint acct-doc-full"><b>'+ACCT_DOC_MAX+' of '+ACCT_DOC_MAX+'</b><span>Remove one to add another</span></div>';
  var h='<div class="acct-doc-drop'+(posted?' acct-doc-posted':'')+kept+(tone==='ok'?' acct-doc-ready':(tone==='wait'?' acct-doc-wait':''))+(room?'':' acct-doc-max')+'" data-ds="'+ds+'" data-kind="'+kind+'" data-action="docDrop" title="Drop up to '+ACCT_DOC_MAX+' '+label+' PDFs. A file can have any number of pages. Files stay until you remove them.">'
    +(posted?'<div class="acct-doc-saved">Saved</div>':'')
    +'<div class="acct-doc-list">';
  (docs||[]).forEach(function(doc,idx){
    var pages=doc.pages!=null?('<span class="acct-doc-pages">'+doc.pages+'p</span>'):'';
    var landed=doc.id&&fresh[doc.id]?' acct-doc-landed':'';
    h+='<div class="acct-doc-chip'+landed+'">'
      +'<span class="acct-doc-badge">PDF</span>'
      +'<a href="'+_escHtml(doc.url||'#')+'"'+(doc.stored?' data-file="'+_escHtml(doc.id)+'"':'')+' target="_blank" rel="noopener" title="'+_escHtml(doc.name||'PDF')+'" onclick="event.stopPropagation()">'+_escHtml(doc.name||'PDF')+'</a>'
      +pages
      +'<button type="button" class="acct-doc-del" data-ds="'+ds+'" data-kind="'+kind+'" data-idx="'+idx+'" data-action="docDel" title="Remove">&#10005;</button>'
      +'</div>';
  });
  h+='</div>'+hint+'</div>';
  return h;
}
function _acctAcceptRemote(remote){
  /* Firebase already keeps this browser's unsent edits on top of what it receives. Never write from here:
     a write triggered by a sync used to resend the whole tracker after every edit. */
  acctData=(remote&&typeof remote==='object')?remote:{};
}
function _acctIsPdfFile(file){
  if(!file) return false;
  var name=String(file.name||'');
  var type=String(file.type||'').toLowerCase();
  return type==='application/pdf' || type==='application/x-pdf' || /\.pdf$/i.test(name);
}
function _acctReadDataUrl(file){
  return new Promise(function(resolve, reject){
    var reader=new FileReader();
    reader.onload=function(){ resolve(String(reader.result||'')); };
    reader.onerror=function(){ reject(reader.error||new Error('read')); };
    reader.readAsDataURL(file);
  });
}
function addAcctPdfFiles(ds, kind, files){
  var list=Array.prototype.slice.call(files||[]).filter(_acctIsPdfFile);
  if(!list.length){ alert('Please drop PDF files only.'); return; }
  var key=_acctDocsKey(kind);
  var have=(_acctDocList(getAcct(ds), kind)||[]).length;
  var room=ACCT_DOC_MAX-have;
  if(room<=0){
    alert('This box already has '+ACCT_DOC_MAX+' PDFs. Remove one to add another.');
    return;
  }
  if(list.length>room){
    alert('This box holds '+ACCT_DOC_MAX+' PDFs. Adding '+room+' of the '+list.length+' you dropped.');
    list=list.slice(0, room);
  }
  var big=list.filter(function(f){ return f.size>ACCT_FILE_MAX; });
  if(big.length){ alert('Too large (7 MB maximum per PDF): '+big.map(function(f){ return f.name; }).join(', ')); return; }
  if(window._fbOnline===false){ alert('The app is offline. The PDF was not uploaded. Try again once it reconnects.'); return; }
  /* Locked to this night now, so changing venue or month during the upload cannot misfile it. */
  var recKey=acctKey(ds);
  var by=_acctSoftEditorName();
  var drop=document.querySelector('#acctBody .acct-doc-drop[data-ds="'+ds+'"][data-kind="'+kind+'"]');
  if(drop) drop.classList.add('acct-doc-busy');
  Promise.all(list.map(function(file){
    return _acctGuessPdfPages(file).then(function(pages){
      return _acctReadDataUrl(file).then(function(dataUrl){
        var stamp=Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
        return {
          file:file,
          doc:{
            id:stamp,
            name:file.name||'document.pdf',
            stored:1,
            size:file.size||null,
            pages:pages,
            uploadedAt:new Date().toISOString(),
            uploadedBy:by
          },
          data:dataUrl
        };
      });
    });
  })).then(function(items){
    /* The file is stored first. It is listed on the night only once the database has confirmed it. */
    return Promise.all(items.map(function(it){
      return new Promise(function(resolve, reject){
        _acctTrackedWrite('acctFiles/'+it.doc.id, {name:it.doc.name, key:recKey, data:it.data}, 'set', function(err){ if(err) reject(err); else resolve(); });
      });
    })).then(function(){ return items; });
  }).then(function(items){
    if(!acctData[recKey]) acctData[recKey]={items:[],r365:0};
    var acct=_acctNormalize(acctData[recKey]);
    acct[key]=(acct[key]||[]).concat(items.map(function(it){ return it.doc; }));
    _acctPushLog(acct, kind==='invoice'?'Invoice PDF':'Contract PDF', '', items.length+' file(s)', by);
    window._acctFreshDocs=window._acctFreshDocs||{};
    window._acctFreshZones=window._acctFreshZones||{};
    items.forEach(function(it){ window._acctFreshDocs[it.doc.id]=1; });
    window._acctFreshZones[ds+'|'+kind]=1;
    _acctPersistDay(recKey, [key]);
    acctSyncApFromDocs(recKey);
    if(curView==='accounting') renderAccounting();
  }).catch(function(err){
    console.error(err);
    alert('That PDF was not saved. Try again, or choose the file from the box.');
    if(drop) drop.classList.remove('acct-doc-busy');
  });
}
function _acctOpenPdf(id, dataUrl){
  var win=window.open('','_blank');
  function show(data){
    if(!data){ if(win) win.close(); alert('That PDF could not be opened. Refresh and try again.'); return; }
    fetch(data).then(function(r){ return r.blob(); }).then(function(blob){
      var url=URL.createObjectURL(blob);
      if(win) win.location=url; else window.open(url,'_blank');
    }).catch(function(){ show(null); });
  }
  if(dataUrl){ show(dataUrl); return; }
  window._fbRef.child('acctFiles/'+id+'/data').once('value').then(function(s){ show(s.val()); }, function(){ show(null); });
}
function removeAcctPdf(ds, kind, idx){
  var acct=_acctNormalize(getAcct(ds));
  var key=_acctDocsKey(kind);
  var docs=acct[key]||[];
  var doc=docs[idx];
  if(!doc) return;
  if(!confirm('Remove '+((doc.name)||'this PDF')+'?')) return;
  docs.splice(idx,1);
  acct[key]=docs;
  _acctPushLog(acct, kind==='invoice'?'Invoice PDF':'Contract PDF', doc.name||'', 'removed', _acctSoftEditorName());
  _acctPersistDay(ds, [key]);
  acctSyncApFromDocs(ds);
  if(doc.stored&&window._fbRef) window._fbRef.child('acctFiles/'+doc.id).remove();
  if(curView==='accounting') renderAccounting();
}
function wireAccountingDocDrops(){
  if(!window._acctDocDragBound){
    window._acctDocDragBound=true;
    document.addEventListener('dragover',function(e){
      var zone=e.target&&e.target.closest?e.target.closest('#acctBody [data-action="docDrop"]'):null;
      if(!zone) return;
      e.preventDefault();
      if(e.dataTransfer) e.dataTransfer.dropEffect='copy';
      zone.classList.add('dragover');
    }, true);
    document.addEventListener('drop',function(e){
      var zone=e.target&&e.target.closest?e.target.closest('#acctBody [data-action="docDrop"]'):null;
      if(!zone) return;
      e.preventDefault();
      e.stopPropagation();
      zone.classList.remove('dragover');
      if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length) addAcctPdfFiles(zone.dataset.ds, zone.dataset.kind, e.dataTransfer.files);
    }, true);
  }
  document.querySelectorAll('#acctBody [data-action="docDrop"]').forEach(function(zone){
    if(zone.dataset.wired==='1') return;
    zone.dataset.wired='1';
    var input=document.createElement('input');
    input.type='file';
    input.accept='application/pdf,.pdf';
    input.multiple=true;
    input.style.display='none';
    zone.appendChild(input);
    zone.addEventListener('click',function(e){
      if(e.target.closest('[data-action="docDel"]')||e.target.closest('a')) return;
      if(zone.classList.contains('acct-doc-max')) return;
      input.click();
    });
    input.addEventListener('change',function(){
      if(input.files&&input.files.length) addAcctPdfFiles(zone.dataset.ds, zone.dataset.kind, input.files);
      input.value='';
    });
    zone.addEventListener('dragleave',function(e){
      if(!zone.contains(e.relatedTarget)) zone.classList.remove('dragover');
    });
    zone.querySelectorAll('.acct-doc-chip a').forEach(function(a){
      a.addEventListener('click',function(e){
        var href=a.getAttribute('href')||'', id=a.getAttribute('data-file');
        if(!id&&href.indexOf('data:')!==0) return;
        e.preventDefault();
        e.stopPropagation();
        _acctOpenPdf(id, id?'':href);
      });
    });
  });
  document.querySelectorAll('#acctBody [data-action="docDel"]').forEach(function(btn){
    btn.addEventListener('click',function(e){
      e.preventDefault(); e.stopPropagation();
      removeAcctPdf(btn.dataset.ds, btn.dataset.kind, parseInt(btn.dataset.idx,10));
    });
  });
  if(window._acctFreshDocs&&Object.keys(window._acctFreshDocs).length){
    var freshIds=window._acctFreshDocs;
    var freshZones=window._acctFreshZones;
    setTimeout(function(){
      if(window._acctFreshDocs===freshIds) window._acctFreshDocs={};
      if(window._acctFreshZones===freshZones) window._acctFreshZones={};
    }, 1200);
  }
}
function wireAccountingEvents(){
  document.querySelectorAll('#acctBody [data-action="add"]').forEach(function(btn){
    btn.addEventListener('click',function(){ openAddModal(btn.dataset.ds); });
  });
  document.querySelectorAll('#acctBody [data-action="edit"]').forEach(function(btn){
    btn.addEventListener('click',function(){ openEditModal(parseInt(btn.dataset.idx,10), btn.dataset.uid); });
  });
  document.querySelectorAll('#acctBody [data-action="djStatus"]').forEach(function(sel){
    _wireDjStatusSelect(sel, function(){
      if(sel.dataset.idx!=null && sel.dataset.idx!=='') updateShowDjStatus(+sel.dataset.idx, sel.value, sel, sel.dataset.uid);
      else updateAcctDjStatus(sel.dataset.ds, sel.value, sel);
    });
  });
  document.querySelectorAll('#acctBody [data-action="apStatus"]').forEach(function(sel){
    sel.addEventListener('change',function(){ updateAcctApStatus(sel.dataset.ds, sel.value, sel); });
  });
  document.querySelectorAll('#acctBody [data-action="acctNote"]').forEach(function(ta){
    var _noteTmr=null;
    ta.addEventListener('focus', function(){ window._calStatusMenuOpen=true; });
    ta.addEventListener('input', function(){
      if(_noteTmr) clearTimeout(_noteTmr);
      _noteTmr=setTimeout(function(){ _noteTmr=null; updateAcctNote(ta.dataset.ds, ta.value); }, 600);
    });
    ta.addEventListener('blur', function(){
      if(_noteTmr){ clearTimeout(_noteTmr); _noteTmr=null; }
      window._calStatusMenuOpen=false;
      updateAcctNote(ta.dataset.ds, ta.value);
      if(typeof _calFlushPendingRefresh==='function') setTimeout(_calFlushPendingRefresh, 0);
    });
  });
  document.querySelectorAll('#acctBody [data-action="acctAgency"]').forEach(function(inp){
    inp.addEventListener('focus', function(){ window._calStatusMenuOpen=true; });
    inp.addEventListener('keydown', function(e){
      if(e.key==='Enter'){ e.preventDefault(); inp.blur(); }
    });
    inp.addEventListener('blur', function(){
      window._calStatusMenuOpen=false;
      updateShowAgency(inp.dataset.uid, inp.dataset.idx, inp.value, inp.dataset.ds);
      if(typeof _calFlushPendingRefresh==='function') setTimeout(_calFlushPendingRefresh, 0);
    });
  });
  document.querySelectorAll('#acctBody [data-action="acctHist"]').forEach(function(btn){
    btn.addEventListener('click',function(){ showAcctHistory(btn.dataset.ds); });
  });
  document.querySelectorAll('#acctBody [data-action="r365"]').forEach(function(chk){
    chk.addEventListener('change',function(){ updateR365(chk, chk.dataset.ds); });
  });
  document.querySelectorAll('#acctBody [data-action="finStatus"]').forEach(function(sel){
    _wireDjStatusSelect(sel, function(){ if(typeof faSetFinanceFromSelect==='function') faSetFinanceFromSelect(sel); });
  });
  if(typeof wireAccountingDocDrops==='function') wireAccountingDocDrops();
}

var _acctStatusFilter=null; /* when set, only show rows matching this status */

function acctStatusClass(status){
  if(!status) return 'acct-st-notset';
  if(status==='Paid') return 'acct-st-paid';
  if(status==='Deposit Paid'||status==='Deposit paid') return 'acct-st-deposit';
  if(status==='On Workflow') return 'acct-st-pending';
  if(status.indexOf('Missing')===0) return 'acct-st-missing';
  if(status==='Confirmed'||status==='Invoice + Contract Signed'||status==='Contract + invoice received'||status==='Ready for Payment') return 'acct-st-confirmed';
  if(status==='Offer sent'||status==='Hold 1'||status==='Finance to Approve') return 'acct-st-pending';
  if(status==='Finance Approved') return 'acct-st-confirmed';
  if(status==='Finance declined'||status==='Refused') return 'acct-st-missing';
  return 'acct-st-notset';
}
function _acctCanonicalApStatus(st){
  if(!st) return st;
  var map={
    'Missing contract':'Missing Contract',
    'Missing invoice':'Missing Invoice',
    'Missing Contract and Invoice':'Missing Contract & Invoice',
    'Missing contract & invoice':'Missing Contract & Invoice',
    'Missing Mika Signature':'Missing Signature',
    'On workflow':'On Workflow',
    'Deposit paid':'Deposit Paid',
    'Contract + invoice received':'Invoice + Contract Signed'
  };
  return map[st]||st;
}
function _acctNormalize(acct){
  if(!acct) return acct;
  if(acct.djStatus==null && acct.apStatus==null && acct.status){
    if(ACCT_DJ_STATUS.indexOf(acct.status)>=0) acct.djStatus=acct.status;
    else if(ACCT_AP_STATUS.indexOf(acct.status)>=0 || _acctCanonicalApStatus(acct.status)!==acct.status){
      acct.apStatus=_acctCanonicalApStatus(acct.status);
    }
  }
  if(acct.apStatus) acct.apStatus=_acctCanonicalApStatus(acct.apStatus);
  if(!acct.log) acct.log=[];
  if(!Array.isArray(acct.contracts)) acct.contracts=[];
  if(!Array.isArray(acct.invoices)) acct.invoices=[];
  return acct;
}
function _acctEffectiveStatus(acct){
  _acctNormalize(acct);
  return acct.apStatus || acct.djStatus || acct.status || null;
}
/* Saves only the named fields of one night, so two people can work on the same night without overwriting each other.
   ds is a date (current venue and year) or a full record key. The save is tracked until the database confirms it. */
function _acctPersistDay(ds, fields){
  if(!ds) return;
  var k=String(ds).indexOf('|')>=0?String(ds):acctKey(ds);
  var rec=acctData&&acctData[k];
  if(!rec) return;
  var patch={};
  (fields||['djStatus']).concat(['status','log','updatedAt','updatedBy']).forEach(function(f){
    patch[f]=rec[f]===undefined?null:JSON.parse(JSON.stringify(rec[f]));
  });
  _acctTrackedWrite('acctData/'+k, patch, 'update');
}
/* Pending accounting saves: shown next to the month title, and closing the tab warns while one is unconfirmed. */
var _acctSaves={pending:0, failed:0, at:null, oldest:null};
var ACCT_FILE_MAX=7*1024*1024;
function _acctTrackedWrite(path, value, how, done){
  _acctSaves.pending++;
  _acctSaves.failed=0;
  _acctPaintSaveState();
  setTimeout(_acctPaintSaveState, 6000);
  var started=Date.now(), answered=false;
  _acctSaves.oldest=_acctSaves.oldest||started;
  function finish(err){
    if(answered) return;
    answered=true;
    _acctSaves.pending=Math.max(0,_acctSaves.pending-1);
    if(!_acctSaves.pending) _acctSaves.oldest=null;
    if(err){ _acctSaves.failed++; console.error('Accounting save failed', path, err); }
    else { _acctSaves.failed=0; _acctSaves.at=new Date(); }
    _acctPaintSaveState();
    if(typeof done==='function'){ done(err||null); return; }
    if(err) alert('Your last accounting change was NOT saved. Please make the change again. If this keeps happening, refresh the page.');
  }
  try{
    if(!window._fbRef) throw new Error('No database connection');
    window._fbRef.child(path)[how||'set'](value, finish);
  }catch(e){ finish(e); }
}
function _acctPaintSaveState(){
  var el=document.getElementById('acctSaveState');
  if(!el) return;
  var s=_acctSaves, txt='', cls='';
  if(s.failed){ txt='✕ Last change not saved'; cls=' bad'; }
  else if(s.pending && (window._fbOnline===false || (s.oldest && Date.now()-s.oldest>5500))){ txt='Not saved yet, reconnecting. Keep this tab open.'; cls=' bad'; }
  else if(s.pending) txt='Saving…';
  else if(s.at){ txt='✓ Saved '+s.at.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}); cls=' ok'; }
  el.textContent=txt;
  el.className='acct-save-state'+cls;
}
window.addEventListener('beforeunload', function(e){
  if(!_acctSaves.pending) return;
  e.preventDefault();
  e.returnValue='';
});
function _acctEditorName(){
  var by=sessionStorage.getItem('rdg_acct_editor')||'';
  if(!by){
    by=prompt('Your name (saved for edit history):')||'';
    by=by.trim();
    if(!by) return null;
    sessionStorage.setItem('rdg_acct_editor', by);
  }
  return by;
}
function _acctRequireApPassword(){
  /* Password gate removed — AP Status edits use the same soft editor identity as DJ Status. */
  return _acctSoftEditorName();
}
function _acctPushLog(acct, field, fromVal, toVal, by){
  if(!acct.log) acct.log=[];
  acct.log.push({
    at: new Date().toISOString(),
    by: by,
    field: field,
    from: fromVal||'',
    to: toVal||''
  });
  if(acct.log.length>40) acct.log=acct.log.slice(-40);
  acct.updatedAt=new Date().toISOString();
  acct.updatedBy=by;
}
function _acctSoftEditorName(){
  /* DJ Status: no name prompt required ? use presence/session if known */
  try{
    var p=(typeof _presenceName==='function')?_presenceName():'';
    if(p) return p;
  }catch(e){}
  try{
    var s=sessionStorage.getItem('rdg_acct_editor')||'';
    if(s) return s;
  }catch(e2){}
  return 'Unknown';
}
function updateAcctDjStatus(ds,val,sel){
  var acct=_acctNormalize(getAcct(ds));
  var prev=acct.djStatus||'';
  var next=val||'';
  if(prev===next) return;
  var dayShow=null;
  (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
    if(dayShow||!r||r._s==='empty'||r.d!==ds) return;
    if(typeof curV!=='undefined' && (r.v||r.venue)!==curV) return;
    dayShow=r;
  });
  if(dayShow && typeof faBlockLiveStatus==='function' && faBlockLiveStatus(dayShow, next, prev)){
    try{ if(sel) sel.value=prev; }catch(eBlock){}
    return;
  }
  var by=_acctSoftEditorName();
  acct.djStatus=next||null;
  /* Clearing Not set must also clear legacy status or Confirmed resurrects via _acctNormalize */
  if(!next){
    if((typeof ACCT_DJ_STATUS!=='undefined'?ACCT_DJ_STATUS:[]).indexOf(acct.status||'')>=0){
      acct.status=acct.apStatus||null;
    } else if(!acct.apStatus){
      acct.status=null;
    }
  } else {
    acct.status=_acctEffectiveStatus(acct);
  }
  _acctPushLog(acct,'DJ Status',prev,next||'Not set',by);
  _acctPersistDay(ds);
  if(sel) sel.className='acct-status-sel '+acctStatusClass(next||null);
  window._calStatusMenuOpen=false;
  _calRequestRefresh(curView==='accounting'?'go':false);
}
/* Keep DJ Status <select> open: Firebase soft-refreshes were rebuilding the
   calendar mid-open and snapping the menu shut. Lock paint while focused. */
window._calStatusMenuOpen=false;
window._calPendingRefresh=false;
function _calUiBusy(){
  if(window._calStatusMenuOpen) return true;
  /* Do not rebuild calendar/accounting under an open Add/Edit Show modal —
     Firebase echoes were freezing the UI mid-edit (esp. null-fee bake nights). */
  try{
    var modal=document.getElementById('evModal');
    if(modal && !modal.classList.contains('hidden')) return true;
  }catch(eModal){}
  var ae=document.activeElement;
  if(!ae) return false;
  if(ae.tagName==='SELECT' && (ae.getAttribute('data-action')==='djStatus'||ae.getAttribute('data-action')==='finStatus')) return true;
  if(ae.tagName==='SELECT' && ae.classList && ae.classList.contains('acct-status-sel')) return true;
  if(ae.tagName==='TEXTAREA' && ae.getAttribute('data-action')==='acctNote') return true;
  if(ae.tagName==='INPUT' && ae.getAttribute('data-action')==='acctAgency') return true;
  return false;
}
function _calRequestRefresh(forceGo){
  if(_calUiBusy()){
    window._calPendingRefresh=forceGo?'go':'cal';
    return;
  }
  if(forceGo==='go' || window._calPendingRefresh==='go'){
    window._calPendingRefresh=false;
    if(typeof go==='function') go();
    return;
  }
  window._calPendingRefresh=false;
  if(curView==='calendar' && typeof renderCal==='function') renderCal();
  else if(curView==='accounting' && typeof renderAccounting==='function') renderAccounting();
}
function _calFlushPendingRefresh(){
  if(!window._calPendingRefresh || _calUiBusy()) return;
  var kind=window._calPendingRefresh;
  window._calPendingRefresh=false;
  if(kind==='go' && typeof go==='function') go();
  else if(curView==='calendar' && typeof renderCal==='function') renderCal();
  else if(curView==='accounting' && typeof renderAccounting==='function') renderAccounting();
}
function _wireDjStatusSelect(sel, onChange){
  if(!sel || sel._djStatusWired) return;
  sel._djStatusWired=1;
  function lock(e){
    window._calStatusMenuOpen=true;
    if(e){ e.stopPropagation(); }
  }
  function unlock(){
    window._calStatusMenuOpen=false;
    setTimeout(_calFlushPendingRefresh, 0);
  }
  sel.addEventListener('pointerdown', lock);
  sel.addEventListener('mousedown', lock);
  sel.addEventListener('touchstart', lock, {passive:true});
  sel.addEventListener('focus', lock);
  sel.addEventListener('blur', unlock);
  sel.addEventListener('change', function(){
    window._calStatusMenuOpen=false;
    if(typeof onChange==='function') onChange();
  });
  sel.addEventListener('click', function(e){ e.stopPropagation(); });
}
/* Per-performance DJ status (calendar). New/edited shows start at Not set.
   Status writes must NEVER rewrite DJ guest name / fee / date. */
function updateShowDjStatus(idx,val,sel,uid){
  var wantUid=uid||(sel&&sel.dataset&&sel.dataset.uid)||'';
  var wantDs=(sel&&sel.dataset&&sel.dataset.ds)||'';
  if(!wantUid){
    try{ console.warn('updateShowDjStatus: missing uid — ignored to protect other nights'); }catch(e){}
    return;
  }
  var r=_findSchedByUidOrIdx
    ? _findSchedByUidOrIdx(wantUid, -1)
    : null;
  if(!r||!r.d) return;
  if(typeof window._schedCanEdit==='function' && !window._schedCanEdit()){
    try{ alert('DJ status change blocked — live schedule is not synced yet.'); }catch(eGate){}
    try{ if(sel) sel.value = (typeof getShowDjStatus==='function' ? (getShowDjStatus(r,r.d)||'') : ''); }catch(eRev){}
    return;
  }
  /* Hard date check — never apply status to a different night than the control. */
  if(wantDs && r.d!==wantDs){
    try{ console.warn('updateShowDjStatus: date mismatch', wantDs, r.d); }catch(e2){}
    return;
  }
  if(String(ensureShowUid(r))!==String(wantUid)) return;
  var next=val||'';
  var prev=getShowDjStatus(r,r.d)||'';
  if(prev===next) return;
  if(typeof faBlockLiveStatus==='function' && faBlockLiveStatus(r, next, prev)){
    try{ if(sel) sel.value=prev; }catch(eBlock){}
    return;
  }
  r.djStatus=next||null;
  ensureShowUid(r);
  showHistPush(r._uid, 'DJ Status', prev||'Not set', next||'Not set');
  if(typeof persistShowDjStatusOnly==='function') persistShowDjStatusOnly(r);
  else {
    try{ console.warn('persistShowDjStatusOnly missing — refusing full persist to protect fee/DJ'); }catch(eMiss){}
  }
  var sameDay=SCHED.filter(function(x){
    return x && x._s!=='empty' && (x.v||x.venue)===(r.v||r.venue) && x.d===r.d;
  });
  if(sameDay.length<=1){
    var acct=_acctNormalize(getAcct(r.d));
    var by=_acctSoftEditorName();
    var prevAcct=acct.djStatus||'';
    acct.djStatus=next||null;
    if(!next){
      if((typeof ACCT_DJ_STATUS!=='undefined'?ACCT_DJ_STATUS:[]).indexOf(acct.status||'')>=0){
        acct.status=acct.apStatus||null;
      } else if(!acct.apStatus){
        acct.status=null;
      }
    } else {
      acct.status=_acctEffectiveStatus(acct);
    }
    if(prevAcct!==next) _acctPushLog(acct,'DJ Status',prevAcct,next||'Not set',by);
    _acctPersistDay(r.d);
  }
  /* Update this control in place — full calendar rebuild can wait until the
     menu is closed (and Firebase echo must not snap it shut mid-pick). */
  if(sel) sel.className='acct-status-sel '+acctStatusClass(next||null);
  window._calStatusMenuOpen=false;
  _calRequestRefresh(curView==='accounting'?'go':false);
}
function _djStatusSelectHtml(djSt, extraAttrs, show){
  if(show && typeof faInScope==='function' && faInScope(show) && typeof faStatusSelectOptionsHtml==='function'){
    var live=(typeof faDjStatus==='function')?faDjStatus(show):(djSt||'');
    var locked=(typeof faDjLocked==='function')&&faDjLocked(show);
    var lockTitle=(typeof faDjLockTitle==='function')?faDjLockTitle(show):'Locked until Finance Approved';
    return '<select class="acct-status-sel '+acctStatusClass(live||null)+(locked?' fa-dj-locked':'')+'" '+(extraAttrs||'')
      +(locked?' disabled title="'+lockTitle+'"':'')+'>'+faStatusSelectOptionsHtml(show, live)+'</select>';
  }
  var h='<select class="acct-status-sel '+acctStatusClass(djSt||null)+'" '+(extraAttrs||'')+'>';
  var opts=(typeof faStatusOptions==='function')?faStatusOptions(show, djSt||''):(typeof ACCT_DJ_STATUS!=='undefined'?ACCT_DJ_STATUS:['Offer sent','Hold 1','Confirmed']);
  /* Always keep Not set available (including when clearing a prior status) */
  h+='<option value=""'+(!djSt?' selected':'')+'>Not set</option>';
  h+=opts.map(function(opt){return '<option value="'+opt+'"'+(djSt===opt?' selected':'')+'>'+opt+'</option>';}).join('');
  return h+'</select>';
}
function updateAcctApStatus(ds,val,sel){
  var acct=_acctNormalize(getAcct(ds));
  var prev=acct.apStatus||'';
  var next=val||'';
  if(prev===next && !!acct.apManual===!!next) return;
  var by=_acctRequireApPassword();
  if(!by){
    if(sel) sel.value=prev;
    return;
  }
  acct.apStatus=next||null;
  acct.apManual=!!next;
  acct.status=_acctEffectiveStatus(acct);
  _acctPushLog(acct,'AP Status',prev,acct.apStatus||'',by);
  _acctPersistDay(ds, ['apStatus','apManual']);
  renderAccounting();
}
function updateAcctNote(ds,val){
  if(!ds) return;
  var acct=_acctNormalize(getAcct(ds));
  var next=String(val==null?'':val).trim()||null;
  var prev=acct.note||null;
  if((prev||'')===(next||'')) return;
  acct.note=next;
  /* Autosave runs while typing. Keep one history line per person per editing session, not one per pause. */
  var by=_acctSoftEditorName(), last=(acct.log||[])[acct.log.length-1];
  if(last&&last.field==='Notes'&&last.by===by&&Date.now()-Date.parse(last.at)<600000){
    last.to=next||'(cleared)';
    acct.updatedAt=last.at=new Date().toISOString();
    acct.updatedBy=by;
  }else _acctPushLog(acct,'Notes',prev||'',next||'(cleared)',by);
  try{
    if(typeof inboxNotify==='function'){
      var nShow=SCHED.filter(function(x){ return x&&x.d===ds&&(x.v||x.venue)===curAcctV&&x._s!=='empty'; })[0];
      inboxNotify(prev, next, {kind:'Accounting note', view:'accounting', venue:curAcctV, date:ds, dj:nShow?(typeof djLabel==='function'?djLabel(nShow.dj):nShow.dj):''});
    }
  }catch(eInbox){}
  _acctPersistDay(ds, ['note']);
}
function updateShowAgency(uid, idx, val, ds){
  var r=_findSchedByUidOrIdx
    ? _findSchedByUidOrIdx(uid, idx!=null && idx!=='' ? +idx : -1)
    : null;
  if(!r && idx!=null && idx!=='' && SCHED[+idx]) r=SCHED[+idx];
  if(!r) return;
  if(ds && r.d && r.d!==ds) return;
  var next=String(val==null?'':val).trim()||null;
  var prev=r.agency||null;
  if((prev||'')===(next||'')) return;
  r.agency=next;
  ensureShowUid(r);
  /* Agency only — never full persistSchedShow (that rewrote fee/DJ on adds). */
  if(typeof persistShowAgencyOnly==='function') persistShowAgencyOnly(r);
  else if(typeof window._guardSchedWrite==='function'){
    window._guardSchedWrite({
      d: r.d,
      v: r.v||r.venue||'',
      venue: r.venue||r.v||'',
      _uid: ensureShowUid(r),
      agency: next,
      _writeKind: 'agency'
    });
  }
}
function updateAcctStatus(ds,val){ /* legacy */ updateAcctDjStatus(ds,val); }
function _fmtAcctWhen(iso){
  if(!iso) return '';
  try{
    var d=new Date(iso);
    return d.toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  }catch(e){ return iso; }
}
function showHistActor(){
  try{
    var email=(typeof signInCurrentEmail==='function')?signInCurrentEmail():'';
    if(email && typeof RDG_SIGNIN_ALLOW!=='undefined' && RDG_SIGNIN_ALLOW[email]) return RDG_SIGNIN_ALLOW[email];
  }catch(e){}
  return _acctSoftEditorName();
}
function showHistList(uid){
  var raw=uid && window.SHOW_HISTORY ? window.SHOW_HISTORY[uid] : null;
  if(!raw) return [];
  var list=Array.isArray(raw)?raw:Object.keys(raw).map(function(k){ return raw[k]; });
  return list.filter(function(e){ return e && e.at; });
}
function showHistPush(uid, field, fromVal, toVal, meta){
  if(!uid || !field) return;
  var entry={
    at:new Date().toISOString(),
    by:showHistActor(),
    field:field,
    from:fromVal==null||fromVal===''?'Not set':String(fromVal),
    to:toVal==null||toVal===''?'Not set':String(toVal)
  };
  if(meta && meta.reason) entry.reason=String(meta.reason).trim();
  if(meta && meta.note) entry.note=String(meta.note).trim();
  window.SHOW_HISTORY=window.SHOW_HISTORY||{};
  if(!window.SHOW_HISTORY[uid] || typeof window.SHOW_HISTORY[uid]!=='object' || Array.isArray(window.SHOW_HISTORY[uid])) window.SHOW_HISTORY[uid]={};
  window._showHistSeq=(window._showHistSeq||0)+1;
  window.SHOW_HISTORY[uid]['local_'+Date.now().toString(36)+'_'+window._showHistSeq]=entry;
  try{
    if(window._fbRef) window._fbRef.child('showHistory/'+uid).push(entry);
  }catch(e){}
}
function showHistMoney(n){
  if(n==null||n==='') return 'Not set';
  var v=+n;
  if(!isFinite(v)) return String(n);
  return (typeof $k==='function')?$k(v):String(v);
}
function showHistIsGuest(field){
  var f=String(field||'').toLowerCase().replace(/\s+/g,' ');
  return f==='dj'||f==='dj name'||f==='guest dj'||f==='fee'||f==='finance status'||f==='finance'||f==='dj status';
}
function showHistMergedList(uid, ds){
  var seen={};
  var list=[];
  function add(e){
    if(!e||!e.at||!showHistIsGuest(e.field)) return;
    var key=e.at+'|'+(e.field||'')+'|'+(e.from||'')+'|'+(e.to||'')+'|'+(e.by||'');
    if(seen[key]) return;
    seen[key]=1;
    list.push(e);
  }
  showHistList(uid).forEach(add);
  try{
    var acct=_acctNormalize(getAcct(ds));
    (acct.log||[]).forEach(function(e){
      if(!e||!e.at||!showHistIsGuest(e.field)) return;
      var t=new Date(e.at).getTime();
      var dup=list.some(function(x){
        if((x.field||'')!==(e.field||'')) return false;
        if(String(x.from||'Not set')!==String(e.from||'Not set')) return false;
        if(String(x.to||'Not set')!==String(e.to||'Not set')) return false;
        var xt=new Date(x.at).getTime();
        return isFinite(t)&&isFinite(xt)&&Math.abs(xt-t)<8000;
      });
      if(!dup) add(e);
    });
  }catch(eLog){}
  list.sort(function(a,b){ return a.at<b.at?1:(a.at>b.at?-1:0); });
  return list;
}
function showHistRowsHtml(uid, ds){
  var list=showHistMergedList(uid, ds);
  return list.map(function(e){
    var extra='';
    if(e.reason) extra+='<div class="acct-hist-reason">Reason: <b>'+_escHtml(e.reason)+'</b></div>';
    if(e.note) extra+='<div class="acct-hist-note">'+_escHtml(e.note)+'</div>';
    return '<div class="acct-hist-row"><b>'+_fmtAcctWhen(e.at)+'</b> &middot; '+_escHtml(e.by||'?')
      +'<br><span style="color:var(--ink3)">'+_escHtml(e.field||'Change')+': </span>'
      +'<span style="color:var(--ink4)">'+_escHtml(e.from||'Not set')+'</span> \u2192 <b>'+_escHtml(e.to||'Not set')+'</b>'+extra+'</div>';
  }).join('') || '<div class="acct-hist-row" style="color:var(--ink3)">No edits yet. Changes made before this history are not on file.</div>';
}
function showCalHistory(uid, ds, djName){
  var list=showHistMergedList(uid, ds);
  var old=document.getElementById('acctHistModal');
  if(old) old.remove();
  var last=list[0];
  var rows=showHistRowsHtml(uid, ds);
  var modal=document.createElement('div');
  modal.id='acctHistModal';
  modal.className='acct-hist-modal';
  modal.innerHTML='<div class="acct-hist-card"><h3>Guest DJ history</h3>'
    +'<div style="font-size:11px;color:var(--ink3);margin-bottom:8px">'+_escHtml(ds||'')+' &middot; '+_escHtml(curV||'')+(djName?' &middot; '+_escHtml(djName):'')+'</div>'
    +(last?'<div style="font-size:11px;margin-bottom:10px">Last edit: <b>'+_escHtml(last.by||'?')+'</b> &middot; '+_fmtAcctWhen(last.at)+'</div>':'')
    +rows
    +'<div style="margin-top:12px;text-align:right"><button type="button" id="acctHistClose" style="padding:6px 14px;border-radius:8px;border:none;background:var(--ink);color:#fff;font-weight:700;cursor:pointer">Close</button></div>'
    +'</div>';
  modal.addEventListener('click',function(ev){ if(ev.target===modal) modal.remove(); });
  document.body.appendChild(modal);
  var closeBtn=document.getElementById('acctHistClose');
  if(closeBtn) closeBtn.addEventListener('click',function(){ modal.remove(); });
}
function wireShowCalHistory(){
  if(window._showCalHistBound) return;
  window._showCalHistBound=true;
  /* Audit trail on right-click: open to every signed-in user. DJ, fee and status cells on the calendar and Accounting. */
  document.addEventListener('contextmenu',function(e){
    var t=e.target;
    if(!t||!t.closest) return;
    var cell=t.closest('#calBody td.fee-cell, #calBody td.sc-dj-cell, #acctBody td.acct-hist-cell');
    var status=t.closest('#calBody [data-action="djStatus"]');
    /* Anywhere on a Guest DJ show row opens it (date, agency, finance, invoice, contract, AP, notes), not only DJ / fee / status.
       Typing boxes keep the browser menu so Copy and Paste still work there. */
    /* Month grid: right-click a show chip. */
    var chip=(!cell && !status)?t.closest('#calBody .cg-chip[data-uid]'):null;
    if(chip){
      e.preventDefault();
      var chipDay=chip.closest('.cg-day');
      var chipDj=chip.querySelector('.cg-chip-dj');
      showCalHistory(chip.getAttribute('data-uid'), chipDay?chipDay.getAttribute('data-ds'):'', chipDj?chipDj.textContent:'');
      return;
    }
    if(!cell && !status && !(t.closest('input[type="text"],textarea'))){
      var wide=t.closest('#calBody tr[data-cal-ds], #acctBody tr');
      var anchor=wide&&wide.querySelector?wide.querySelector('.acct-hist-cell, td.fee-cell, td.sc-dj-cell'):null;
      if(anchor && anchor.getAttribute('data-uid')) cell=anchor;
    }
    if(!cell && !status) return;
    e.preventDefault();
    if(!cell) cell=status.closest('td');
    var tr=cell&&cell.closest?cell.closest('tr'):null;
    var uid=(cell&&cell.getAttribute('data-uid'))||(status&&status.getAttribute('data-uid'))||'';
    var ds=(status&&status.getAttribute('data-ds'))||(cell&&cell.getAttribute('data-ds'))||(tr&&tr.getAttribute('data-cal-ds'))||'';
    var djEl=tr&&tr.querySelector?tr.querySelector('.dj-clickname, .acct-dj-name'):null;
    showCalHistory(uid, ds, djEl?djEl.textContent:'');
  }, true);
}
wireShowCalHistory();
function showAcctHistory(ds){
  var acct=_acctNormalize(getAcct(ds));
  var log=acct.log||[];
  var old=document.getElementById('acctHistModal');
  if(old) old.remove();
  var modal=document.createElement('div');
  modal.id='acctHistModal';
  modal.className='acct-hist-modal';
  var rows=log.slice().reverse().map(function(e){
    return '<div class="acct-hist-row"><b>'+_fmtAcctWhen(e.at)+'</b> &middot; '+ (e.by||'?')
      +'<br><span style="color:var(--ink3)">'+e.field+': </span>'
      +'<span style="color:var(--ink4)">'+(e.from||'Not set')+'</span> \u2192 <b>'+(e.to||'Not set')+'</b></div>';
  }).join('') || '<div class="acct-hist-row" style="color:var(--ink3)">No edits yet.</div>';
  modal.innerHTML='<div class="acct-hist-card"><h3>Edit history</h3>'
    +'<div style="font-size:11px;color:var(--ink3);margin-bottom:8px">'+ds+' &middot; '+curV+'</div>'
    +(acct.updatedBy?'<div style="font-size:11px;margin-bottom:10px">Last edit: <b>'+acct.updatedBy+'</b> &middot; '+_fmtAcctWhen(acct.updatedAt)+'</div>':'')
    +rows
    +'<div style="margin-top:12px;text-align:right"><button onclick="document.getElementById(\'acctHistModal\').remove()" style="padding:6px 14px;border-radius:8px;border:none;background:var(--ink);color:#fff;font-weight:700;cursor:pointer">Close</button></div>'
    +'</div>';
  modal.addEventListener('click',function(ev){ if(ev.target===modal) modal.remove(); });
  document.body.appendChild(modal);
}
function updateR365(inp,ds){
  getAcct(ds).r365=inp.checked?1:0;
  _acctPersistDay(ds, ['r365']);
}
function setAcctStatusFilter(status){
  _acctStatusFilter = (_acctStatusFilter===status) ? null : status;
  renderAccounting();
}

/* ---------------------------------------------------------------
   VIP DATA ? last week per-show / per-tier breakdown
   Pulled live from Toast. Updated each Monday by the AI assistant.
   --------------------------------------------------------------- */
/* --- VIP multi-venue data --------------------------------------- */
var VIP_VENUES = [
/* --- W28 (Jul 6-12, 2026) LIVE TOAST DATA --- */
{"venue":"Casa Neos Beach Club","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-11","label":"Saturday, July 11","dj":"BARUT","fee":500,"bsActual":15688.38,"bsMin":37500,"tablesActual":5,"tablesBudget":30,"tiers":{"Diamond":{"soldTables":2,"totalTables":3,"totalSales":9803,"avgPerTable":4902,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":0,"totalTables":2,"totalSales":0,"avgPerTable":0,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},"Platinum":{"soldTables":3,"totalTables":15,"totalSales":4676,"avgPerTable":1559,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":0,"totalTables":5,"totalSales":0,"avgPerTable":0,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},"Riverwalk":{"soldTables":0,"totalTables":5,"totalSales":0,"avgPerTable":0,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"51","tier":"Diamond","sales":9767,"checks":1,"minPerTable":4000},{"table":"46","tier":"Platinum","sales":2301,"checks":1,"minPerTable":2000},{"table":"35","tier":"Platinum","sales":1328,"checks":1,"minPerTable":2000},{"table":"33","tier":"Platinum","sales":1047,"checks":1,"minPerTable":2000},{"table":"52","tier":"Diamond","sales":36,"checks":2,"minPerTable":4000},{"table":"34","tier":"Diamond","sales":0,"checks":0,"minPerTable":4000},{"table":"31","tier":"Prestige","sales":0,"checks":0,"minPerTable":3500},{"table":"41","tier":"Prestige","sales":0,"checks":0,"minPerTable":3500},{"table":"32","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"36","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"42","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"43","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"45","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"47","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"48","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"49","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"53","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"54","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"55","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"56","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"24","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"25","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"26","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"27","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"28","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"19","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"20","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"21","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"22","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"23","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000}],"roiActual":31.3768,"roiTarget":75},{"date":"2026-07-12","label":"Sunday, July 12","dj":"JOEZI","fee":12000,"bsActual":187594,"bsMin":60000,"tablesActual":27,"tablesBudget":30,"tiers":{"Diamond":{"soldTables":2,"totalTables":3,"totalSales":21502,"avgPerTable":10751,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":2,"totalTables":2,"totalSales":20498,"avgPerTable":10249,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},"Platinum":{"soldTables":14,"totalTables":15,"totalSales":84049,"avgPerTable":6004,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":23243,"avgPerTable":4649,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},"Riverwalk":{"soldTables":4,"totalTables":5,"totalSales":13358,"avgPerTable":3340,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"48","tier":"Platinum","sales":26160,"checks":1,"minPerTable":2000},{"table":"41","tier":"Prestige","sales":14150,"checks":1,"minPerTable":3500},{"table":"34","tier":"Diamond","sales":14050,"checks":2,"minPerTable":4000},{"table":"54","tier":"Platinum","sales":8010,"checks":1,"minPerTable":2000},{"table":"26","tier":"Gold","sales":7826,"checks":1,"minPerTable":1500},{"table":"49","tier":"Platinum","sales":7728,"checks":1,"minPerTable":2000},{"table":"51","tier":"Diamond","sales":7452,"checks":1,"minPerTable":4000},{"table":"32","tier":"Platinum","sales":7155,"checks":1,"minPerTable":2000},{"table":"24","tier":"Gold","sales":6722,"checks":1,"minPerTable":1500},{"table":"31","tier":"Prestige","sales":6348,"checks":2,"minPerTable":3500},{"table":"23","tier":"Riverwalk","sales":4971,"checks":1,"minPerTable":1000},{"table":"56","tier":"Platinum","sales":4869,"checks":1,"minPerTable":2000},{"table":"42","tier":"Platinum","sales":4280,"checks":1,"minPerTable":2000},{"table":"33","tier":"Platinum","sales":4056,"checks":1,"minPerTable":2000},{"table":"55","tier":"Platinum","sales":4056,"checks":1,"minPerTable":2000},{"table":"36","tier":"Platinum","sales":3842,"checks":1,"minPerTable":2000},{"table":"25","tier":"Gold","sales":3708,"checks":1,"minPerTable":1500},{"table":"53","tier":"Platinum","sales":3506,"checks":1,"minPerTable":2000},{"table":"27","tier":"Gold","sales":3452,"checks":2,"minPerTable":1500},{"table":"22","tier":"Riverwalk","sales":3364,"checks":1,"minPerTable":1000},{"table":"19","tier":"Riverwalk","sales":3146,"checks":1,"minPerTable":1000},{"table":"47","tier":"Platinum","sales":3113,"checks":1,"minPerTable":2000},{"table":"46","tier":"Platinum","sales":2708,"checks":1,"minPerTable":2000},{"table":"43","tier":"Platinum","sales":2616,"checks":1,"minPerTable":2000},{"table":"35","tier":"Platinum","sales":1950,"checks":1,"minPerTable":2000},{"table":"21","tier":"Riverwalk","sales":1877,"checks":1,"minPerTable":1000},{"table":"28","tier":"Gold","sales":1535,"checks":1,"minPerTable":1500},{"table":"52","tier":"Diamond","sales":0,"checks":0,"minPerTable":4000},{"table":"45","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"20","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000}],"roiActual":15.6328,"roiTarget":5}]},{"venue":"MILA Lounge","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-08","label":"Wednesday, July 8","dj":"LEX","fee":500,"bsActual":105,"bsMin":15000,"tablesActual":0,"tablesBudget":18,"tiers":{"Diamond":{"soldTables":0,"totalTables":8,"totalSales":0,"avgPerTable":0,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":0,"totalTables":2,"totalSales":0,"avgPerTable":0,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":0,"totalTables":8,"totalSales":0,"avgPerTable":0,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"305","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"307","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"409","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"404","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"301","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"302","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"303","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"304","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"308","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"401","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"410","tier":"Gold","sales":0,"checks":0,"minPerTable":1000}],"roiActual":0.21,"roiTarget":30},{"date":"2026-07-09","label":"Thursday, July 9","dj":"SPARROW","fee":6500,"bsActual":39342,"bsMin":25000,"tablesActual":11,"tablesBudget":18,"tiers":{"Diamond":{"soldTables":6,"totalTables":8,"totalSales":19315,"avgPerTable":3219,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":3348,"avgPerTable":3348,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":4,"totalTables":8,"totalSales":7704,"avgPerTable":1926,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"307","tier":"Diamond","sales":5622,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3827,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":3348,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":3147,"checks":1,"minPerTable":1000},{"table":"409","tier":"Diamond","sales":2899,"checks":2,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2464,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":2437,"checks":1,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":2066,"checks":1,"minPerTable":2000},{"table":"308","tier":"Gold","sales":2000,"checks":1,"minPerTable":1000},{"table":"302","tier":"Gold","sales":1392,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":1165,"checks":2,"minPerTable":1000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"303","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"401","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"410","tier":"Gold","sales":0,"checks":0,"minPerTable":1000}],"roiActual":6.0526,"roiTarget":3.8462},{"date":"2026-07-10","label":"Friday, July 10","dj":"ENOO NAPA","fee":7000,"bsActual":82915.5,"bsMin":45000,"tablesActual":13,"tablesBudget":18,"tiers":{"Diamond":{"soldTables":5,"totalTables":8,"totalSales":42709,"avgPerTable":8542,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":7756,"avgPerTable":7756,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":7,"totalTables":8,"totalSales":22993,"avgPerTable":3285,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"407","tier":"Diamond","sales":18824,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":12478,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":7756,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":4688,"checks":2,"minPerTable":1000},{"table":"303","tier":"Gold","sales":4482,"checks":1,"minPerTable":1000},{"table":"401","tier":"Gold","sales":4280,"checks":1,"minPerTable":1000},{"table":"306","tier":"Diamond","sales":4050,"checks":1,"minPerTable":2000},{"table":"304","tier":"Gold","sales":3902,"checks":1,"minPerTable":1000},{"table":"409","tier":"Diamond","sales":3803,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":3554,"checks":1,"minPerTable":2000},{"table":"308","tier":"Gold","sales":2248,"checks":1,"minPerTable":1000},{"table":"410","tier":"Gold","sales":2082,"checks":1,"minPerTable":1000},{"table":"302","tier":"Gold","sales":1311,"checks":1,"minPerTable":1000},{"table":"307","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000}],"roiActual":11.8451,"roiTarget":6.4286},{"date":"2026-07-11","label":"Saturday, July 11","dj":"SAMANTHA LOVERIDGE","fee":1000,"bsActual":72141,"bsMin":45000,"tablesActual":15,"tablesBudget":18,"tiers":{"Diamond":{"soldTables":6,"totalTables":8,"totalSales":23410,"avgPerTable":3902,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":3220,"avgPerTable":3220,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":8,"totalTables":8,"totalSales":23760,"avgPerTable":2970,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"409","tier":"Diamond","sales":5902,"checks":4,"minPerTable":2000},{"table":"301","tier":"Gold","sales":5520,"checks":2,"minPerTable":1000},{"table":"307","tier":"Diamond","sales":4847,"checks":2,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":3776,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3692,"checks":1,"minPerTable":2000},{"table":"401","tier":"Gold","sales":3545,"checks":1,"minPerTable":1000},{"table":"308","tier":"Gold","sales":3466,"checks":1,"minPerTable":1000},{"table":"404","tier":"Prestige","sales":3220,"checks":1,"minPerTable":3000},{"table":"303","tier":"Gold","sales":2666,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":2649,"checks":1,"minPerTable":1000},{"table":"305","tier":"Diamond","sales":2599,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2594,"checks":1,"minPerTable":2000},{"table":"302","tier":"Gold","sales":2162,"checks":2,"minPerTable":1000},{"table":"402","tier":"Gold","sales":2042,"checks":1,"minPerTable":1000},{"table":"410","tier":"Gold","sales":1710,"checks":1,"minPerTable":1000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000}],"roiActual":72.141,"roiTarget":45}]},{"venue":"Casa Neos Lounge","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-09","label":"Thursday, July 9","dj":"BARUT","fee":500,"bsActual":24970,"bsMin":25000,"tablesActual":11,"tablesBudget":20,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":12984,"avgPerTable":2164,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":4,"totalTables":10,"totalSales":4923,"avgPerTable":1231,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":1,"totalTables":4,"totalSales":1570,"avgPerTable":1570,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"809","tier":"Diamond","sales":4118,"checks":1,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":3132,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":2867,"checks":77,"minPerTable":0},{"table":"908","tier":"Platinum","sales":1635,"checks":1,"minPerTable":1500},{"table":"903","tier":"Diamond","sales":1605,"checks":1,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":1580,"checks":1,"minPerTable":1500},{"table":"806","tier":"Gold","sales":1570,"checks":1,"minPerTable":1000},{"table":"902","tier":"Diamond","sales":1549,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":1545,"checks":1,"minPerTable":2000},{"table":"905","tier":"Diamond","sales":1035,"checks":1,"minPerTable":2000},{"table":"909","tier":"Platinum","sales":928,"checks":1,"minPerTable":1500},{"table":"807","tier":"Platinum","sales":780,"checks":1,"minPerTable":1500},{"table":"810","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"906","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"910","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"911","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"912","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"803","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"804","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"805","tier":"Gold","sales":0,"checks":0,"minPerTable":1000}],"roiActual":49.94,"roiTarget":0},{"date":"2026-07-10","label":"Friday, July 10","dj":"JENIA TERSOL b2b ECHONOMIST","fee":12000,"bsActual":53542,"bsMin":52500,"tablesActual":16,"tablesBudget":20,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":22839,"avgPerTable":3807,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":6,"totalTables":10,"totalSales":15436,"avgPerTable":2573,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":4,"totalTables":4,"totalSales":7668,"avgPerTable":1917,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"903","tier":"Diamond","sales":6569,"checks":3,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":5627,"checks":2,"minPerTable":1500},{"table":"806","tier":"Gold","sales":4710,"checks":1,"minPerTable":1000},{"table":"904","tier":"Diamond","sales":4617,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3833,"checks":54,"minPerTable":0},{"table":"809","tier":"Diamond","sales":3590,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":3063,"checks":1,"minPerTable":2000},{"table":"905","tier":"Diamond","sales":3000,"checks":1,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":2974,"checks":1,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":2535,"checks":1,"minPerTable":1500},{"table":"807","tier":"Platinum","sales":2154,"checks":1,"minPerTable":1500},{"table":"902","tier":"Diamond","sales":2000,"checks":1,"minPerTable":2000},{"table":"906","tier":"Platinum","sales":1111,"checks":1,"minPerTable":1500},{"table":"803","tier":"Gold","sales":1044,"checks":1,"minPerTable":1000},{"table":"910","tier":"Platinum","sales":1035,"checks":1,"minPerTable":1500},{"table":"804","tier":"Gold","sales":1000,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":914,"checks":1,"minPerTable":1000},{"table":"908","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"911","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"912","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500}],"roiActual":4.4618,"roiTarget":0},{"date":"2026-07-11","label":"Saturday, July 11","dj":"ONOMA or BIRDS OF MIND","fee":1000,"bsActual":36520,"bsMin":45000,"tablesActual":12,"tablesBudget":20,"tiers":{"Diamond":{"soldTables":5,"totalTables":6,"totalSales":16610,"avgPerTable":3322,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":5,"totalTables":10,"totalSales":10390,"avgPerTable":2078,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":2,"totalTables":4,"totalSales":3444,"avgPerTable":1722,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"809","tier":"Diamond","sales":6561,"checks":2,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3596,"checks":41,"minPerTable":0},{"table":"807","tier":"Platinum","sales":3550,"checks":1,"minPerTable":1500},{"table":"903","tier":"Diamond","sales":3204,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":3042,"checks":1,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":2451,"checks":1,"minPerTable":1500},{"table":"806","tier":"Gold","sales":2370,"checks":1,"minPerTable":1000},{"table":"908","tier":"Platinum","sales":2250,"checks":1,"minPerTable":1500},{"table":"904","tier":"Diamond","sales":2224,"checks":1,"minPerTable":2000},{"table":"907","tier":"Platinum","sales":2085,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1579,"checks":1,"minPerTable":2000},{"table":"805","tier":"Gold","sales":1074,"checks":2,"minPerTable":1000},{"table":"910","tier":"Platinum","sales":54,"checks":1,"minPerTable":1500},{"table":"902","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"906","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"911","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"912","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"803","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"804","tier":"Gold","sales":0,"checks":0,"minPerTable":1000}],"roiActual":36.52,"roiTarget":0},{"date":"2026-07-12","label":"Sunday, July 12","dj":"AFTERDARK","fee":500,"bsActual":74650,"bsMin":20000,"tablesActual":17,"tablesBudget":20,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":30048,"avgPerTable":5008,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":7,"totalTables":10,"totalSales":19572,"avgPerTable":2796,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":4,"totalTables":4,"totalSales":10937,"avgPerTable":2734,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"903","tier":"Diamond","sales":7078,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":6605,"checks":126,"minPerTable":0},{"table":"806","tier":"Gold","sales":6536,"checks":4,"minPerTable":1000},{"table":"809","tier":"Diamond","sales":6183,"checks":2,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":6134,"checks":2,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":5287,"checks":2,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":4766,"checks":2,"minPerTable":1500},{"table":"902","tier":"Diamond","sales":4015,"checks":1,"minPerTable":2000},{"table":"910","tier":"Platinum","sales":3743,"checks":2,"minPerTable":1500},{"table":"803","tier":"Gold","sales":2777,"checks":2,"minPerTable":1000},{"table":"807","tier":"Platinum","sales":2672,"checks":1,"minPerTable":1500},{"table":"906","tier":"Platinum","sales":2542,"checks":1,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":2262,"checks":1,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":2045,"checks":1,"minPerTable":1500},{"table":"810","tier":"Platinum","sales":1542,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1351,"checks":1,"minPerTable":2000},{"table":"804","tier":"Gold","sales":899,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":725,"checks":1,"minPerTable":1000},{"table":"908","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"911","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"912","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500}],"roiActual":149.3,"roiTarget":0}]},
/* --- W27 (Jul 4-5, 2026) --- */
/* --- W28 (Jul 6-12, 2026) LIVE TOAST DATA --- */
{"venue":"Casa Neos Beach Club","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-11","label":"Saturday, July 11","dj":"BARUT","fee":500,"bsActual":15688.38,"bsMin":37500,"tablesActual":5,"tablesBudget":30,"tiers":{"Diamond":{"soldTables":2,"totalTables":3,"totalSales":9803,"avgPerTable":4902,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":0,"totalTables":2,"totalSales":0,"avgPerTable":0,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},"Platinum":{"soldTables":3,"totalTables":15,"totalSales":4676,"avgPerTable":1559,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":0,"totalTables":5,"totalSales":0,"avgPerTable":0,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},"Riverwalk":{"soldTables":0,"totalTables":5,"totalSales":0,"avgPerTable":0,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"51","tier":"Diamond","sales":9767,"checks":1,"minPerTable":4000},{"table":"46","tier":"Platinum","sales":2301,"checks":1,"minPerTable":2000},{"table":"35","tier":"Platinum","sales":1328,"checks":1,"minPerTable":2000},{"table":"33","tier":"Platinum","sales":1047,"checks":1,"minPerTable":2000},{"table":"52","tier":"Diamond","sales":36,"checks":2,"minPerTable":4000},{"table":"34","tier":"Diamond","sales":0,"checks":0,"minPerTable":4000},{"table":"31","tier":"Prestige","sales":0,"checks":0,"minPerTable":3500},{"table":"41","tier":"Prestige","sales":0,"checks":0,"minPerTable":3500},{"table":"32","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"36","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"42","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"43","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"45","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"47","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"48","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"49","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"53","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"54","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"55","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"56","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"24","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"25","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"26","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"27","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"28","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"19","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"20","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"21","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"22","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"23","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000}],"roiActual":31.3768,"roiTarget":75},{"date":"2026-07-12","label":"Sunday, July 12","dj":"JOEZI","fee":12000,"bsActual":187594,"bsMin":60000,"tablesActual":27,"tablesBudget":30,"tiers":{"Diamond":{"soldTables":2,"totalTables":3,"totalSales":21502,"avgPerTable":10751,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":2,"totalTables":2,"totalSales":20498,"avgPerTable":10249,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},"Platinum":{"soldTables":14,"totalTables":15,"totalSales":84049,"avgPerTable":6004,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":23243,"avgPerTable":4649,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},"Riverwalk":{"soldTables":4,"totalTables":5,"totalSales":13358,"avgPerTable":3340,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"48","tier":"Platinum","sales":26160,"checks":1,"minPerTable":2000},{"table":"41","tier":"Prestige","sales":14150,"checks":1,"minPerTable":3500},{"table":"34","tier":"Diamond","sales":14050,"checks":2,"minPerTable":4000},{"table":"54","tier":"Platinum","sales":8010,"checks":1,"minPerTable":2000},{"table":"26","tier":"Gold","sales":7826,"checks":1,"minPerTable":1500},{"table":"49","tier":"Platinum","sales":7728,"checks":1,"minPerTable":2000},{"table":"51","tier":"Diamond","sales":7452,"checks":1,"minPerTable":4000},{"table":"32","tier":"Platinum","sales":7155,"checks":1,"minPerTable":2000},{"table":"24","tier":"Gold","sales":6722,"checks":1,"minPerTable":1500},{"table":"31","tier":"Prestige","sales":6348,"checks":2,"minPerTable":3500},{"table":"23","tier":"Riverwalk","sales":4971,"checks":1,"minPerTable":1000},{"table":"56","tier":"Platinum","sales":4869,"checks":1,"minPerTable":2000},{"table":"42","tier":"Platinum","sales":4280,"checks":1,"minPerTable":2000},{"table":"33","tier":"Platinum","sales":4056,"checks":1,"minPerTable":2000},{"table":"55","tier":"Platinum","sales":4056,"checks":1,"minPerTable":2000},{"table":"36","tier":"Platinum","sales":3842,"checks":1,"minPerTable":2000},{"table":"25","tier":"Gold","sales":3708,"checks":1,"minPerTable":1500},{"table":"53","tier":"Platinum","sales":3506,"checks":1,"minPerTable":2000},{"table":"27","tier":"Gold","sales":3452,"checks":2,"minPerTable":1500},{"table":"22","tier":"Riverwalk","sales":3364,"checks":1,"minPerTable":1000},{"table":"19","tier":"Riverwalk","sales":3146,"checks":1,"minPerTable":1000},{"table":"47","tier":"Platinum","sales":3113,"checks":1,"minPerTable":2000},{"table":"46","tier":"Platinum","sales":2708,"checks":1,"minPerTable":2000},{"table":"43","tier":"Platinum","sales":2616,"checks":1,"minPerTable":2000},{"table":"35","tier":"Platinum","sales":1950,"checks":1,"minPerTable":2000},{"table":"21","tier":"Riverwalk","sales":1877,"checks":1,"minPerTable":1000},{"table":"28","tier":"Gold","sales":1535,"checks":1,"minPerTable":1500},{"table":"52","tier":"Diamond","sales":0,"checks":0,"minPerTable":4000},{"table":"45","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"20","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000}],"roiActual":15.6328,"roiTarget":5}]},{"venue":"MILA Lounge","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-08","label":"Wednesday, July 8","dj":"LEX","fee":500,"bsActual":105,"bsMin":15000,"tablesActual":0,"tablesBudget":18,"tiers":{"Diamond":{"soldTables":0,"totalTables":8,"totalSales":0,"avgPerTable":0,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":0,"totalTables":2,"totalSales":0,"avgPerTable":0,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":0,"totalTables":8,"totalSales":0,"avgPerTable":0,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"305","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"307","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"409","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"404","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"301","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"302","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"303","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"304","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"308","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"401","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"410","tier":"Gold","sales":0,"checks":0,"minPerTable":1000}],"roiActual":0.21,"roiTarget":30},{"date":"2026-07-09","label":"Thursday, July 9","dj":"SPARROW","fee":6500,"bsActual":39342,"bsMin":25000,"tablesActual":11,"tablesBudget":18,"tiers":{"Diamond":{"soldTables":6,"totalTables":8,"totalSales":19315,"avgPerTable":3219,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":3348,"avgPerTable":3348,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":4,"totalTables":8,"totalSales":7704,"avgPerTable":1926,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"307","tier":"Diamond","sales":5622,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3827,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":3348,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":3147,"checks":1,"minPerTable":1000},{"table":"409","tier":"Diamond","sales":2899,"checks":2,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2464,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":2437,"checks":1,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":2066,"checks":1,"minPerTable":2000},{"table":"308","tier":"Gold","sales":2000,"checks":1,"minPerTable":1000},{"table":"302","tier":"Gold","sales":1392,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":1165,"checks":2,"minPerTable":1000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"303","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"401","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"410","tier":"Gold","sales":0,"checks":0,"minPerTable":1000}],"roiActual":6.0526,"roiTarget":3.8462},{"date":"2026-07-10","label":"Friday, July 10","dj":"ENOO NAPA","fee":7000,"bsActual":82915.5,"bsMin":45000,"tablesActual":13,"tablesBudget":18,"tiers":{"Diamond":{"soldTables":5,"totalTables":8,"totalSales":42709,"avgPerTable":8542,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":7756,"avgPerTable":7756,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":7,"totalTables":8,"totalSales":22993,"avgPerTable":3285,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"407","tier":"Diamond","sales":18824,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":12478,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":7756,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":4688,"checks":2,"minPerTable":1000},{"table":"303","tier":"Gold","sales":4482,"checks":1,"minPerTable":1000},{"table":"401","tier":"Gold","sales":4280,"checks":1,"minPerTable":1000},{"table":"306","tier":"Diamond","sales":4050,"checks":1,"minPerTable":2000},{"table":"304","tier":"Gold","sales":3902,"checks":1,"minPerTable":1000},{"table":"409","tier":"Diamond","sales":3803,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":3554,"checks":1,"minPerTable":2000},{"table":"308","tier":"Gold","sales":2248,"checks":1,"minPerTable":1000},{"table":"410","tier":"Gold","sales":2082,"checks":1,"minPerTable":1000},{"table":"302","tier":"Gold","sales":1311,"checks":1,"minPerTable":1000},{"table":"307","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000}],"roiActual":11.8451,"roiTarget":6.4286},{"date":"2026-07-11","label":"Saturday, July 11","dj":"SAMANTHA LOVERIDGE","fee":1000,"bsActual":72141,"bsMin":45000,"tablesActual":15,"tablesBudget":18,"tiers":{"Diamond":{"soldTables":6,"totalTables":8,"totalSales":23410,"avgPerTable":3902,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":3220,"avgPerTable":3220,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":8,"totalTables":8,"totalSales":23760,"avgPerTable":2970,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"}},"tableDetail":[{"table":"409","tier":"Diamond","sales":5902,"checks":4,"minPerTable":2000},{"table":"301","tier":"Gold","sales":5520,"checks":2,"minPerTable":1000},{"table":"307","tier":"Diamond","sales":4847,"checks":2,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":3776,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3692,"checks":1,"minPerTable":2000},{"table":"401","tier":"Gold","sales":3545,"checks":1,"minPerTable":1000},{"table":"308","tier":"Gold","sales":3466,"checks":1,"minPerTable":1000},{"table":"404","tier":"Prestige","sales":3220,"checks":1,"minPerTable":3000},{"table":"303","tier":"Gold","sales":2666,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":2649,"checks":1,"minPerTable":1000},{"table":"305","tier":"Diamond","sales":2599,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2594,"checks":1,"minPerTable":2000},{"table":"302","tier":"Gold","sales":2162,"checks":2,"minPerTable":1000},{"table":"402","tier":"Gold","sales":2042,"checks":1,"minPerTable":1000},{"table":"410","tier":"Gold","sales":1710,"checks":1,"minPerTable":1000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000}],"roiActual":72.141,"roiTarget":45}]},{"venue":"Casa Neos Lounge","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-09","label":"Thursday, July 9","dj":"BARUT","fee":500,"bsActual":24970,"bsMin":25000,"tablesActual":17,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":12984,"avgPerTable":2164,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":3,"totalTables":6,"totalSales":4143,"avgPerTable":1381,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":2,"totalTables":5,"totalSales":2350,"avgPerTable":1175,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":6,"totalTables":24,"totalSales":2626,"avgPerTable":438,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"809","tier":"Diamond","sales":4118,"checks":1,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":3132,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":2867,"checks":77,"minPerTable":0},{"table":"908","tier":"Platinum","sales":1635,"checks":1,"minPerTable":1500},{"table":"903","tier":"Diamond","sales":1605,"checks":1,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":1580,"checks":1,"minPerTable":1500},{"table":"806","tier":"Gold","sales":1570,"checks":1,"minPerTable":1000},{"table":"902","tier":"Diamond","sales":1549,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":1545,"checks":1,"minPerTable":2000},{"table":"L4","tier":"Lounge","sales":1074,"checks":21,"minPerTable":500},{"table":"905","tier":"Diamond","sales":1035,"checks":1,"minPerTable":2000},{"table":"909","tier":"Platinum","sales":928,"checks":1,"minPerTable":1500},{"table":"807","tier":"Gold","sales":780,"checks":1,"minPerTable":1000},{"table":"L8A","tier":"Lounge","sales":500,"checks":1,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":500,"checks":1,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":357,"checks":13,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":185,"checks":5,"minPerTable":500},{"table":"L3","tier":"Lounge","sales":10,"checks":1,"minPerTable":500},{"table":"906","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"810","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"803","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"804","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"805","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":49.94,"roiTarget":0},{"date":"2026-07-10","label":"Friday, July 10","dj":"JENIA TERSOL b2b ECHONOMIST","fee":12000,"bsActual":53542,"bsMin":52500,"tablesActual":23,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":22839,"avgPerTable":3807,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":4,"totalTables":6,"totalSales":12247,"avgPerTable":3062,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":9822,"avgPerTable":1964,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":8,"totalTables":24,"totalSales":3766,"avgPerTable":471,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"903","tier":"Diamond","sales":6569,"checks":3,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":5627,"checks":2,"minPerTable":1500},{"table":"806","tier":"Gold","sales":4710,"checks":1,"minPerTable":1000},{"table":"904","tier":"Diamond","sales":4617,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3833,"checks":54,"minPerTable":0},{"table":"809","tier":"Diamond","sales":3590,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":3063,"checks":1,"minPerTable":2000},{"table":"905","tier":"Diamond","sales":3000,"checks":1,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":2974,"checks":1,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":2535,"checks":1,"minPerTable":1500},{"table":"807","tier":"Gold","sales":2154,"checks":1,"minPerTable":1000},{"table":"902","tier":"Diamond","sales":2000,"checks":1,"minPerTable":2000},{"table":"L3","tier":"Lounge","sales":1122,"checks":22,"minPerTable":500},{"table":"906","tier":"Platinum","sales":1111,"checks":1,"minPerTable":1500},{"table":"803","tier":"Gold","sales":1044,"checks":1,"minPerTable":1000},{"table":"804","tier":"Gold","sales":1000,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":914,"checks":1,"minPerTable":1000},{"table":"L5","tier":"Lounge","sales":816,"checks":9,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":513,"checks":7,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":406,"checks":2,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":314,"checks":2,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":239,"checks":4,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":237,"checks":2,"minPerTable":500},{"table":"L4","tier":"Lounge","sales":119,"checks":4,"minPerTable":500},{"table":"908","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":4.4618,"roiTarget":0},{"date":"2026-07-11","label":"Saturday, July 11","dj":"ONOMA or BIRDS OF MIND","fee":1000,"bsActual":36520,"bsMin":45000,"tablesActual":16,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":5,"totalTables":6,"totalSales":16610,"avgPerTable":3322,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":3,"totalTables":6,"totalSales":6786,"avgPerTable":2262,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":3,"totalTables":5,"totalSales":6994,"avgPerTable":2331,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":5,"totalTables":24,"totalSales":2480,"avgPerTable":496,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"809","tier":"Diamond","sales":6561,"checks":2,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3596,"checks":41,"minPerTable":0},{"table":"807","tier":"Gold","sales":3550,"checks":1,"minPerTable":1000},{"table":"903","tier":"Diamond","sales":3204,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":3042,"checks":1,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":2451,"checks":1,"minPerTable":1500},{"table":"806","tier":"Gold","sales":2370,"checks":1,"minPerTable":1000},{"table":"908","tier":"Platinum","sales":2250,"checks":1,"minPerTable":1500},{"table":"904","tier":"Diamond","sales":2224,"checks":1,"minPerTable":2000},{"table":"907","tier":"Platinum","sales":2085,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1579,"checks":1,"minPerTable":2000},{"table":"805","tier":"Gold","sales":1074,"checks":2,"minPerTable":1000},{"table":"L3","tier":"Lounge","sales":952,"checks":17,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":880,"checks":8,"minPerTable":500},{"table":"L4","tier":"Lounge","sales":480,"checks":12,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":144,"checks":3,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":24,"checks":1,"minPerTable":500},{"table":"902","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"906","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"803","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"804","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":36.52,"roiTarget":0},{"date":"2026-07-12","label":"Sunday, July 12","dj":"AFTERDARK","fee":500,"bsActual":74650,"bsMin":20000,"tablesActual":23,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":30048,"avgPerTable":5008,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":5,"totalTables":6,"totalSales":13157,"avgPerTable":2631,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":13609,"avgPerTable":2722,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":7,"totalTables":24,"totalSales":7488,"avgPerTable":1070,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"903","tier":"Diamond","sales":7078,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":6605,"checks":126,"minPerTable":0},{"table":"806","tier":"Gold","sales":6536,"checks":4,"minPerTable":1000},{"table":"809","tier":"Diamond","sales":6183,"checks":2,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":6134,"checks":2,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":5287,"checks":2,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":4766,"checks":2,"minPerTable":1500},{"table":"902","tier":"Diamond","sales":4015,"checks":1,"minPerTable":2000},{"table":"803","tier":"Gold","sales":2777,"checks":2,"minPerTable":1000},{"table":"807","tier":"Gold","sales":2672,"checks":1,"minPerTable":1000},{"table":"906","tier":"Platinum","sales":2542,"checks":1,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":2262,"checks":1,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":2045,"checks":1,"minPerTable":1500},{"table":"L5","tier":"Lounge","sales":1951,"checks":42,"minPerTable":500},{"table":"L3","tier":"Lounge","sales":1880,"checks":38,"minPerTable":500},{"table":"810","tier":"Platinum","sales":1542,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1351,"checks":1,"minPerTable":2000},{"table":"L4","tier":"Lounge","sales":1285,"checks":19,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":1163,"checks":2,"minPerTable":500},{"table":"804","tier":"Gold","sales":899,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":725,"checks":1,"minPerTable":1000},{"table":"L5A","tier":"Lounge","sales":591,"checks":5,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":332,"checks":5,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":286,"checks":10,"minPerTable":500},{"table":"908","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":149.3,"roiTarget":0}]},
/* --- W27 (Jul 4-5, 2026) --- */
/* --- W28 (Jul 6-12, 2026) LIVE TOAST DATA --- */
{"venue":"Casa Neos Beach Club","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-11","label":"Saturday, July 11","dj":"BARUT","fee":500,"bsActual":15688.38,"bsMin":37500,"tablesActual":5,"tablesBudget":30,"tiers":{"Diamond":{"soldTables":2,"totalTables":3,"totalSales":9803,"avgPerTable":4902,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":0,"totalTables":2,"totalSales":0,"avgPerTable":0,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},"Platinum":{"soldTables":3,"totalTables":15,"totalSales":4676,"avgPerTable":1559,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":0,"totalTables":5,"totalSales":0,"avgPerTable":0,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},"Riverwalk":{"soldTables":0,"totalTables":5,"totalSales":0,"avgPerTable":0,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"51","tier":"Diamond","sales":9767,"checks":1,"minPerTable":4000},{"table":"46","tier":"Platinum","sales":2301,"checks":1,"minPerTable":2000},{"table":"35","tier":"Platinum","sales":1328,"checks":1,"minPerTable":2000},{"table":"33","tier":"Platinum","sales":1047,"checks":1,"minPerTable":2000},{"table":"52","tier":"Diamond","sales":36,"checks":2,"minPerTable":4000},{"table":"34","tier":"Diamond","sales":0,"checks":0,"minPerTable":4000},{"table":"31","tier":"Prestige","sales":0,"checks":0,"minPerTable":3500},{"table":"41","tier":"Prestige","sales":0,"checks":0,"minPerTable":3500},{"table":"32","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"36","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"42","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"43","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"45","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"47","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"48","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"49","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"53","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"54","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"55","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"56","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"24","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"25","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"26","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"27","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"28","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"19","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"20","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"21","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"22","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"23","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000}],"roiActual":31.3768,"roiTarget":75},{"date":"2026-07-12","label":"Sunday, July 12","dj":"JOEZI","fee":12000,"bsActual":187594,"bsMin":60000,"tablesActual":27,"tablesBudget":30,"tiers":{"Diamond":{"soldTables":2,"totalTables":3,"totalSales":21502,"avgPerTable":10751,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":2,"totalTables":2,"totalSales":20498,"avgPerTable":10249,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},"Platinum":{"soldTables":14,"totalTables":15,"totalSales":84049,"avgPerTable":6004,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":23243,"avgPerTable":4649,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},"Riverwalk":{"soldTables":4,"totalTables":5,"totalSales":13358,"avgPerTable":3340,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"48","tier":"Platinum","sales":26160,"checks":1,"minPerTable":2000},{"table":"41","tier":"Prestige","sales":14150,"checks":1,"minPerTable":3500},{"table":"34","tier":"Diamond","sales":14050,"checks":2,"minPerTable":4000},{"table":"54","tier":"Platinum","sales":8010,"checks":1,"minPerTable":2000},{"table":"26","tier":"Gold","sales":7826,"checks":1,"minPerTable":1500},{"table":"49","tier":"Platinum","sales":7728,"checks":1,"minPerTable":2000},{"table":"51","tier":"Diamond","sales":7452,"checks":1,"minPerTable":4000},{"table":"32","tier":"Platinum","sales":7155,"checks":1,"minPerTable":2000},{"table":"24","tier":"Gold","sales":6722,"checks":1,"minPerTable":1500},{"table":"31","tier":"Prestige","sales":6348,"checks":2,"minPerTable":3500},{"table":"23","tier":"Riverwalk","sales":4971,"checks":1,"minPerTable":1000},{"table":"56","tier":"Platinum","sales":4869,"checks":1,"minPerTable":2000},{"table":"42","tier":"Platinum","sales":4280,"checks":1,"minPerTable":2000},{"table":"33","tier":"Platinum","sales":4056,"checks":1,"minPerTable":2000},{"table":"55","tier":"Platinum","sales":4056,"checks":1,"minPerTable":2000},{"table":"36","tier":"Platinum","sales":3842,"checks":1,"minPerTable":2000},{"table":"25","tier":"Gold","sales":3708,"checks":1,"minPerTable":1500},{"table":"53","tier":"Platinum","sales":3506,"checks":1,"minPerTable":2000},{"table":"27","tier":"Gold","sales":3452,"checks":2,"minPerTable":1500},{"table":"22","tier":"Riverwalk","sales":3364,"checks":1,"minPerTable":1000},{"table":"19","tier":"Riverwalk","sales":3146,"checks":1,"minPerTable":1000},{"table":"47","tier":"Platinum","sales":3113,"checks":1,"minPerTable":2000},{"table":"46","tier":"Platinum","sales":2708,"checks":1,"minPerTable":2000},{"table":"43","tier":"Platinum","sales":2616,"checks":1,"minPerTable":2000},{"table":"35","tier":"Platinum","sales":1950,"checks":1,"minPerTable":2000},{"table":"21","tier":"Riverwalk","sales":1877,"checks":1,"minPerTable":1000},{"table":"28","tier":"Gold","sales":1535,"checks":1,"minPerTable":1500},{"table":"52","tier":"Diamond","sales":0,"checks":0,"minPerTable":4000},{"table":"45","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"20","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000}],"roiActual":15.6328,"roiTarget":5}]},{"venue":"MILA Lounge","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-08","label":"Wednesday, July 8","dj":"LEX","fee":500,"bsActual":105,"bsMin":15000,"tablesActual":1,"tablesBudget":72,"tiers":{"Diamond":{"soldTables":0,"totalTables":8,"totalSales":0,"avgPerTable":0,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":0,"totalTables":2,"totalSales":0,"avgPerTable":0,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":0,"totalTables":8,"totalSales":0,"avgPerTable":0,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Booths":{"soldTables":1,"totalTables":24,"totalSales":32,"avgPerTable":32,"minPerTable":500,"color":"#ffeaa7","textColor":"#6c4f00"},"Seating":{"soldTables":0,"totalTables":30,"totalSales":0,"avgPerTable":0,"minPerTable":200,"color":"#dfe6e9","textColor":"#2d3436"}},"tableDetail":[{"table":"4","tier":"Booths","sales":32,"checks":1,"minPerTable":500},{"table":"305","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"307","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"409","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"404","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"301","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"302","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"303","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"304","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"308","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"401","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"410","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"1","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"2","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"5","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"6","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"7","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"8","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"9","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"1A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"2A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"4A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"5A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"6A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"7A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"8A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"9A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"S1","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S2","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S3","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S4","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S5","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S6","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S7","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S8","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S9","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S10","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S11","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S12","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S13","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S14","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S15","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S16","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S17","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S18","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S19","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S20","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S21","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S22","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S23","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S24","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S25","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S26","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S27","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S28","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S29","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S30","tier":"Seating","sales":0,"checks":0,"minPerTable":200}],"roiActual":0.21,"roiTarget":30},{"date":"2026-07-09","label":"Thursday, July 9","dj":"SPARROW","fee":6500,"bsActual":39342,"bsMin":25000,"tablesActual":31,"tablesBudget":72,"tiers":{"Diamond":{"soldTables":6,"totalTables":8,"totalSales":19315,"avgPerTable":3219,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":3348,"avgPerTable":3348,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":4,"totalTables":8,"totalSales":7704,"avgPerTable":1926,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Booths":{"soldTables":12,"totalTables":24,"totalSales":1838,"avgPerTable":153,"minPerTable":500,"color":"#ffeaa7","textColor":"#6c4f00"},"Seating":{"soldTables":8,"totalTables":30,"totalSales":794,"avgPerTable":99,"minPerTable":200,"color":"#dfe6e9","textColor":"#2d3436"}},"tableDetail":[{"table":"307","tier":"Diamond","sales":5622,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3827,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":3348,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":3147,"checks":1,"minPerTable":1000},{"table":"409","tier":"Diamond","sales":2899,"checks":2,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2464,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":2437,"checks":1,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":2066,"checks":1,"minPerTable":2000},{"table":"308","tier":"Gold","sales":2000,"checks":1,"minPerTable":1000},{"table":"302","tier":"Gold","sales":1392,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":1165,"checks":2,"minPerTable":1000},{"table":"8","tier":"Booths","sales":472,"checks":12,"minPerTable":500},{"table":"S4","tier":"Seating","sales":295,"checks":6,"minPerTable":200},{"table":"9","tier":"Booths","sales":276,"checks":7,"minPerTable":500},{"table":"7","tier":"Booths","sales":246,"checks":7,"minPerTable":500},{"table":"6","tier":"Booths","sales":243,"checks":6,"minPerTable":500},{"table":"11A","tier":"Booths","sales":180,"checks":1,"minPerTable":500},{"table":"S5","tier":"Seating","sales":128,"checks":3,"minPerTable":200},{"table":"s2","tier":"Other","sales":127,"checks":2,"minPerTable":0},{"table":"S3","tier":"Seating","sales":101,"checks":3,"minPerTable":200},{"table":"5","tier":"Booths","sales":100,"checks":1,"minPerTable":500},{"table":"S6","tier":"Seating","sales":92,"checks":2,"minPerTable":200},{"table":"4A","tier":"Booths","sales":88,"checks":2,"minPerTable":500},{"table":"6A","tier":"Booths","sales":76,"checks":2,"minPerTable":500},{"table":"S7","tier":"Seating","sales":66,"checks":2,"minPerTable":200},{"table":"4","tier":"Booths","sales":65,"checks":1,"minPerTable":500},{"table":"S1","tier":"Seating","sales":48,"checks":1,"minPerTable":200},{"table":"8A","tier":"Booths","sales":45,"checks":2,"minPerTable":500},{"table":"S9","tier":"Seating","sales":44,"checks":1,"minPerTable":200},{"table":"9A","tier":"Booths","sales":25,"checks":1,"minPerTable":500},{"table":"2A","tier":"Booths","sales":22,"checks":1,"minPerTable":500},{"table":"S15","tier":"Seating","sales":20,"checks":1,"minPerTable":200},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"303","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"401","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"410","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"1","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"2","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"1A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"5A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"7A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"S2","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S8","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S10","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S11","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S12","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S13","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S14","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S16","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S17","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S18","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S19","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S20","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S21","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S22","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S23","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S24","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S25","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S26","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S27","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S28","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S29","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S30","tier":"Seating","sales":0,"checks":0,"minPerTable":200}],"roiActual":6.0526,"roiTarget":3.8462},{"date":"2026-07-10","label":"Friday, July 10","dj":"ENOO NAPA","fee":7000,"bsActual":82915.5,"bsMin":45000,"tablesActual":37,"tablesBudget":72,"tiers":{"Diamond":{"soldTables":5,"totalTables":8,"totalSales":42709,"avgPerTable":8542,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":7756,"avgPerTable":7756,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":7,"totalTables":8,"totalSales":22993,"avgPerTable":3285,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Booths":{"soldTables":17,"totalTables":24,"totalSales":5623,"avgPerTable":331,"minPerTable":500,"color":"#ffeaa7","textColor":"#6c4f00"},"Seating":{"soldTables":7,"totalTables":30,"totalSales":1058,"avgPerTable":151,"minPerTable":200,"color":"#dfe6e9","textColor":"#2d3436"}},"tableDetail":[{"table":"407","tier":"Diamond","sales":18824,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":12478,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":7756,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":4688,"checks":2,"minPerTable":1000},{"table":"303","tier":"Gold","sales":4482,"checks":1,"minPerTable":1000},{"table":"401","tier":"Gold","sales":4280,"checks":1,"minPerTable":1000},{"table":"306","tier":"Diamond","sales":4050,"checks":1,"minPerTable":2000},{"table":"304","tier":"Gold","sales":3902,"checks":1,"minPerTable":1000},{"table":"409","tier":"Diamond","sales":3803,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":3554,"checks":1,"minPerTable":2000},{"table":"308","tier":"Gold","sales":2248,"checks":1,"minPerTable":1000},{"table":"410","tier":"Gold","sales":2082,"checks":1,"minPerTable":1000},{"table":"302","tier":"Gold","sales":1311,"checks":1,"minPerTable":1000},{"table":"6A","tier":"Booths","sales":960,"checks":4,"minPerTable":500},{"table":"9","tier":"Booths","sales":880,"checks":17,"minPerTable":500},{"table":"8","tier":"Booths","sales":573,"checks":7,"minPerTable":500},{"table":"5","tier":"Booths","sales":482,"checks":1,"minPerTable":500},{"table":"1A","tier":"Booths","sales":421,"checks":8,"minPerTable":500},{"table":"S5","tier":"Seating","sales":340,"checks":6,"minPerTable":200},{"table":"9A","tier":"Booths","sales":323,"checks":8,"minPerTable":500},{"table":"8A","tier":"Booths","sales":315,"checks":4,"minPerTable":500},{"table":"4","tier":"Booths","sales":275,"checks":4,"minPerTable":500},{"table":"S6","tier":"Seating","sales":265,"checks":5,"minPerTable":200},{"table":"S7","tier":"Seating","sales":227,"checks":6,"minPerTable":200},{"table":"11A","tier":"Booths","sales":222,"checks":2,"minPerTable":500},{"table":"7","tier":"Booths","sales":208,"checks":4,"minPerTable":500},{"table":"2A","tier":"Booths","sales":203,"checks":3,"minPerTable":500},{"table":"4A","tier":"Booths","sales":177,"checks":2,"minPerTable":500},{"table":"S9","tier":"Seating","sales":163,"checks":2,"minPerTable":200},{"table":"6","tier":"Booths","sales":161,"checks":2,"minPerTable":500},{"table":"10A","tier":"Booths","sales":124,"checks":2,"minPerTable":500},{"table":"5A","tier":"Booths","sales":122,"checks":2,"minPerTable":500},{"table":"2","tier":"Booths","sales":94,"checks":2,"minPerTable":500},{"table":"3A","tier":"Booths","sales":83,"checks":2,"minPerTable":500},{"table":"s2","tier":"Other","sales":44,"checks":2,"minPerTable":0},{"table":"S8","tier":"Seating","sales":40,"checks":1,"minPerTable":200},{"table":"S16","tier":"Seating","sales":21,"checks":1,"minPerTable":200},{"table":"S17","tier":"Seating","sales":2,"checks":1,"minPerTable":200},{"table":"307","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"402","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"1","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"7A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"S1","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S2","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S3","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S4","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S10","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S11","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S12","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S13","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S14","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S15","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S18","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S19","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S20","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S21","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S22","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S23","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S24","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S25","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S26","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S27","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S28","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S29","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S30","tier":"Seating","sales":0,"checks":0,"minPerTable":200}],"roiActual":11.8451,"roiTarget":6.4286},{"date":"2026-07-11","label":"Saturday, July 11","dj":"SAMANTHA LOVERIDGE","fee":1000,"bsActual":72141,"bsMin":45000,"tablesActual":39,"tablesBudget":72,"tiers":{"Diamond":{"soldTables":6,"totalTables":8,"totalSales":23410,"avgPerTable":3902,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":3220,"avgPerTable":3220,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":8,"totalTables":8,"totalSales":23760,"avgPerTable":2970,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Booths":{"soldTables":16,"totalTables":24,"totalSales":4355,"avgPerTable":272,"minPerTable":500,"color":"#ffeaa7","textColor":"#6c4f00"},"Seating":{"soldTables":8,"totalTables":30,"totalSales":906,"avgPerTable":113,"minPerTable":200,"color":"#dfe6e9","textColor":"#2d3436"}},"tableDetail":[{"table":"409","tier":"Diamond","sales":5902,"checks":4,"minPerTable":2000},{"table":"301","tier":"Gold","sales":5520,"checks":2,"minPerTable":1000},{"table":"307","tier":"Diamond","sales":4847,"checks":2,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":3776,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3692,"checks":1,"minPerTable":2000},{"table":"401","tier":"Gold","sales":3545,"checks":1,"minPerTable":1000},{"table":"308","tier":"Gold","sales":3466,"checks":1,"minPerTable":1000},{"table":"404","tier":"Prestige","sales":3220,"checks":1,"minPerTable":3000},{"table":"303","tier":"Gold","sales":2666,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":2649,"checks":1,"minPerTable":1000},{"table":"305","tier":"Diamond","sales":2599,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2594,"checks":1,"minPerTable":2000},{"table":"302","tier":"Gold","sales":2162,"checks":2,"minPerTable":1000},{"table":"402","tier":"Gold","sales":2042,"checks":1,"minPerTable":1000},{"table":"410","tier":"Gold","sales":1710,"checks":1,"minPerTable":1000},{"table":"2","tier":"Booths","sales":1205,"checks":5,"minPerTable":500},{"table":"4","tier":"Booths","sales":890,"checks":2,"minPerTable":500},{"table":"6","tier":"Booths","sales":595,"checks":1,"minPerTable":500},{"table":"S9","tier":"Seating","sales":391,"checks":2,"minPerTable":200},{"table":"10A","tier":"Booths","sales":279,"checks":5,"minPerTable":500},{"table":"5A","tier":"Booths","sales":252,"checks":2,"minPerTable":500},{"table":"4A","tier":"Booths","sales":250,"checks":3,"minPerTable":500},{"table":"5","tier":"Booths","sales":161,"checks":3,"minPerTable":500},{"table":"S3","tier":"Seating","sales":141,"checks":1,"minPerTable":200},{"table":"9A","tier":"Booths","sales":139,"checks":2,"minPerTable":500},{"table":"1A","tier":"Booths","sales":138,"checks":1,"minPerTable":500},{"table":"S4","tier":"Seating","sales":131,"checks":3,"minPerTable":200},{"table":"11A","tier":"Booths","sales":128,"checks":2,"minPerTable":500},{"table":"8A","tier":"Booths","sales":98,"checks":3,"minPerTable":500},{"table":"S11","tier":"Seating","sales":80,"checks":1,"minPerTable":200},{"table":"3A","tier":"Booths","sales":72,"checks":1,"minPerTable":500},{"table":"S6","tier":"Seating","sales":70,"checks":1,"minPerTable":200},{"table":"7","tier":"Booths","sales":61,"checks":1,"minPerTable":500},{"table":"2A","tier":"Booths","sales":55,"checks":1,"minPerTable":500},{"table":"S7","tier":"Seating","sales":53,"checks":1,"minPerTable":200},{"table":"s2","tier":"Other","sales":50,"checks":2,"minPerTable":0},{"table":"8","tier":"Booths","sales":20,"checks":1,"minPerTable":500},{"table":"S8","tier":"Seating","sales":20,"checks":1,"minPerTable":200},{"table":"S5","tier":"Seating","sales":20,"checks":1,"minPerTable":200},{"table":"7A","tier":"Booths","sales":12,"checks":1,"minPerTable":500},{"table":"405","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"1","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"9","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"6A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"S1","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S2","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S10","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S12","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S13","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S14","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S15","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S16","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S17","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S18","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S19","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S20","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S21","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S22","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S23","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S24","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S25","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S26","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S27","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S28","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S29","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S30","tier":"Seating","sales":0,"checks":0,"minPerTable":200}],"roiActual":72.141,"roiTarget":45}]},{"venue":"Casa Neos Lounge","weekOf":"Jul 6  Jul 12, 2026","weekKey":"2026-W28","shows":[{"date":"2026-07-09","label":"Thursday, July 9","dj":"BARUT","fee":500,"bsActual":24970,"bsMin":25000,"tablesActual":17,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":12984,"avgPerTable":2164,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":3,"totalTables":6,"totalSales":4143,"avgPerTable":1381,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":2,"totalTables":5,"totalSales":2350,"avgPerTable":1175,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":6,"totalTables":24,"totalSales":2626,"avgPerTable":438,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"809","tier":"Diamond","sales":4118,"checks":1,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":3132,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":2867,"checks":77,"minPerTable":0},{"table":"908","tier":"Platinum","sales":1635,"checks":1,"minPerTable":1500},{"table":"903","tier":"Diamond","sales":1605,"checks":1,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":1580,"checks":1,"minPerTable":1500},{"table":"806","tier":"Gold","sales":1570,"checks":1,"minPerTable":1000},{"table":"902","tier":"Diamond","sales":1549,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":1545,"checks":1,"minPerTable":2000},{"table":"L4","tier":"Lounge","sales":1074,"checks":21,"minPerTable":500},{"table":"905","tier":"Diamond","sales":1035,"checks":1,"minPerTable":2000},{"table":"909","tier":"Platinum","sales":928,"checks":1,"minPerTable":1500},{"table":"807","tier":"Gold","sales":780,"checks":1,"minPerTable":1000},{"table":"L8A","tier":"Lounge","sales":500,"checks":1,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":500,"checks":1,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":357,"checks":13,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":185,"checks":5,"minPerTable":500},{"table":"L3","tier":"Lounge","sales":10,"checks":1,"minPerTable":500},{"table":"906","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"810","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"803","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"804","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"805","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":49.94,"roiTarget":0},{"date":"2026-07-10","label":"Friday, July 10","dj":"JENIA TERSOL b2b ECHONOMIST","fee":12000,"bsActual":53542,"bsMin":52500,"tablesActual":23,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":22839,"avgPerTable":3807,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":4,"totalTables":6,"totalSales":12247,"avgPerTable":3062,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":9822,"avgPerTable":1964,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":8,"totalTables":24,"totalSales":3766,"avgPerTable":471,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"903","tier":"Diamond","sales":6569,"checks":3,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":5627,"checks":2,"minPerTable":1500},{"table":"806","tier":"Gold","sales":4710,"checks":1,"minPerTable":1000},{"table":"904","tier":"Diamond","sales":4617,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3833,"checks":54,"minPerTable":0},{"table":"809","tier":"Diamond","sales":3590,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":3063,"checks":1,"minPerTable":2000},{"table":"905","tier":"Diamond","sales":3000,"checks":1,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":2974,"checks":1,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":2535,"checks":1,"minPerTable":1500},{"table":"807","tier":"Gold","sales":2154,"checks":1,"minPerTable":1000},{"table":"902","tier":"Diamond","sales":2000,"checks":1,"minPerTable":2000},{"table":"L3","tier":"Lounge","sales":1122,"checks":22,"minPerTable":500},{"table":"906","tier":"Platinum","sales":1111,"checks":1,"minPerTable":1500},{"table":"803","tier":"Gold","sales":1044,"checks":1,"minPerTable":1000},{"table":"804","tier":"Gold","sales":1000,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":914,"checks":1,"minPerTable":1000},{"table":"L5","tier":"Lounge","sales":816,"checks":9,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":513,"checks":7,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":406,"checks":2,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":314,"checks":2,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":239,"checks":4,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":237,"checks":2,"minPerTable":500},{"table":"L4","tier":"Lounge","sales":119,"checks":4,"minPerTable":500},{"table":"908","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":4.4618,"roiTarget":0},{"date":"2026-07-11","label":"Saturday, July 11","dj":"ONOMA or BIRDS OF MIND","fee":1000,"bsActual":36520,"bsMin":45000,"tablesActual":16,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":5,"totalTables":6,"totalSales":16610,"avgPerTable":3322,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":3,"totalTables":6,"totalSales":6786,"avgPerTable":2262,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":3,"totalTables":5,"totalSales":6994,"avgPerTable":2331,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":5,"totalTables":24,"totalSales":2480,"avgPerTable":496,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"809","tier":"Diamond","sales":6561,"checks":2,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3596,"checks":41,"minPerTable":0},{"table":"807","tier":"Gold","sales":3550,"checks":1,"minPerTable":1000},{"table":"903","tier":"Diamond","sales":3204,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":3042,"checks":1,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":2451,"checks":1,"minPerTable":1500},{"table":"806","tier":"Gold","sales":2370,"checks":1,"minPerTable":1000},{"table":"908","tier":"Platinum","sales":2250,"checks":1,"minPerTable":1500},{"table":"904","tier":"Diamond","sales":2224,"checks":1,"minPerTable":2000},{"table":"907","tier":"Platinum","sales":2085,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1579,"checks":1,"minPerTable":2000},{"table":"805","tier":"Gold","sales":1074,"checks":2,"minPerTable":1000},{"table":"L3","tier":"Lounge","sales":952,"checks":17,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":880,"checks":8,"minPerTable":500},{"table":"L4","tier":"Lounge","sales":480,"checks":12,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":144,"checks":3,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":24,"checks":1,"minPerTable":500},{"table":"902","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"906","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"803","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"804","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":36.52,"roiTarget":0},{"date":"2026-07-12","label":"Sunday, July 12","dj":"AFTERDARK","fee":500,"bsActual":74650,"bsMin":20000,"tablesActual":23,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":30048,"avgPerTable":5008,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":5,"totalTables":6,"totalSales":13157,"avgPerTable":2631,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":13609,"avgPerTable":2722,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":7,"totalTables":24,"totalSales":7488,"avgPerTable":1070,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"903","tier":"Diamond","sales":7078,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":6605,"checks":126,"minPerTable":0},{"table":"806","tier":"Gold","sales":6536,"checks":4,"minPerTable":1000},{"table":"809","tier":"Diamond","sales":6183,"checks":2,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":6134,"checks":2,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":5287,"checks":2,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":4766,"checks":2,"minPerTable":1500},{"table":"902","tier":"Diamond","sales":4015,"checks":1,"minPerTable":2000},{"table":"803","tier":"Gold","sales":2777,"checks":2,"minPerTable":1000},{"table":"807","tier":"Gold","sales":2672,"checks":1,"minPerTable":1000},{"table":"906","tier":"Platinum","sales":2542,"checks":1,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":2262,"checks":1,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":2045,"checks":1,"minPerTable":1500},{"table":"L5","tier":"Lounge","sales":1951,"checks":42,"minPerTable":500},{"table":"L3","tier":"Lounge","sales":1880,"checks":38,"minPerTable":500},{"table":"810","tier":"Platinum","sales":1542,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1351,"checks":1,"minPerTable":2000},{"table":"L4","tier":"Lounge","sales":1285,"checks":19,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":1163,"checks":2,"minPerTable":500},{"table":"804","tier":"Gold","sales":899,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":725,"checks":1,"minPerTable":1000},{"table":"L5A","tier":"Lounge","sales":591,"checks":5,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":332,"checks":5,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":286,"checks":10,"minPerTable":500},{"table":"908","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":149.3,"roiTarget":0}]},
/* --- W27 (Jul 4-5, 2026) --- */
/* --- W29 (Jul 7-13, 2026) LIVE TOAST DATA --- */
{"venue":"Casa Neos Beach Club","weekOf":"Jul 7  Jul 13, 2026","weekKey":"2026-W29","shows":[{"date":"2026-07-11","label":"Saturday, July 11","dj":"BARUT","fee":500,"bsActual":15688.38,"bsMin":37500,"tablesActual":5,"tablesBudget":30,"tiers":{"Diamond":{"soldTables":2,"totalTables":3,"totalSales":9803,"avgPerTable":4902,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":0,"totalTables":2,"totalSales":0,"avgPerTable":0,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},"Platinum":{"soldTables":3,"totalTables":15,"totalSales":4676,"avgPerTable":1559,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":0,"totalTables":5,"totalSales":0,"avgPerTable":0,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},"Riverwalk":{"soldTables":0,"totalTables":5,"totalSales":0,"avgPerTable":0,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"51","tier":"Diamond","sales":9767,"checks":1,"minPerTable":4000},{"table":"46","tier":"Platinum","sales":2301,"checks":1,"minPerTable":2000},{"table":"35","tier":"Platinum","sales":1328,"checks":1,"minPerTable":2000},{"table":"33","tier":"Platinum","sales":1047,"checks":1,"minPerTable":2000},{"table":"52","tier":"Diamond","sales":36,"checks":2,"minPerTable":4000},{"table":"34","tier":"Diamond","sales":0,"checks":0,"minPerTable":4000},{"table":"31","tier":"Prestige","sales":0,"checks":0,"minPerTable":3500},{"table":"41","tier":"Prestige","sales":0,"checks":0,"minPerTable":3500},{"table":"32","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"36","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"42","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"43","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"45","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"47","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"48","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"49","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"53","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"54","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"55","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"56","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"24","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"25","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"26","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"27","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"28","tier":"Gold","sales":0,"checks":0,"minPerTable":1500},{"table":"19","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"20","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"21","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"22","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000},{"table":"23","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000}],"roiActual":31.3768,"roiTarget":75},{"date":"2026-07-12","label":"Sunday, July 12","dj":"JOEZI","fee":12000,"bsActual":187594,"bsMin":60000,"tablesActual":27,"tablesBudget":30,"tiers":{"Diamond":{"soldTables":2,"totalTables":3,"totalSales":21502,"avgPerTable":10751,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":2,"totalTables":2,"totalSales":20498,"avgPerTable":10249,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},"Platinum":{"soldTables":14,"totalTables":15,"totalSales":84049,"avgPerTable":6004,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":23243,"avgPerTable":4649,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},"Riverwalk":{"soldTables":4,"totalTables":5,"totalSales":13358,"avgPerTable":3340,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"48","tier":"Platinum","sales":26160,"checks":1,"minPerTable":2000},{"table":"41","tier":"Prestige","sales":14150,"checks":1,"minPerTable":3500},{"table":"34","tier":"Diamond","sales":14050,"checks":2,"minPerTable":4000},{"table":"54","tier":"Platinum","sales":8010,"checks":1,"minPerTable":2000},{"table":"26","tier":"Gold","sales":7826,"checks":1,"minPerTable":1500},{"table":"49","tier":"Platinum","sales":7728,"checks":1,"minPerTable":2000},{"table":"51","tier":"Diamond","sales":7452,"checks":1,"minPerTable":4000},{"table":"32","tier":"Platinum","sales":7155,"checks":1,"minPerTable":2000},{"table":"24","tier":"Gold","sales":6722,"checks":1,"minPerTable":1500},{"table":"31","tier":"Prestige","sales":6348,"checks":2,"minPerTable":3500},{"table":"23","tier":"Riverwalk","sales":4971,"checks":1,"minPerTable":1000},{"table":"56","tier":"Platinum","sales":4869,"checks":1,"minPerTable":2000},{"table":"42","tier":"Platinum","sales":4280,"checks":1,"minPerTable":2000},{"table":"33","tier":"Platinum","sales":4056,"checks":1,"minPerTable":2000},{"table":"55","tier":"Platinum","sales":4056,"checks":1,"minPerTable":2000},{"table":"36","tier":"Platinum","sales":3842,"checks":1,"minPerTable":2000},{"table":"25","tier":"Gold","sales":3708,"checks":1,"minPerTable":1500},{"table":"53","tier":"Platinum","sales":3506,"checks":1,"minPerTable":2000},{"table":"27","tier":"Gold","sales":3452,"checks":2,"minPerTable":1500},{"table":"22","tier":"Riverwalk","sales":3364,"checks":1,"minPerTable":1000},{"table":"19","tier":"Riverwalk","sales":3146,"checks":1,"minPerTable":1000},{"table":"47","tier":"Platinum","sales":3113,"checks":1,"minPerTable":2000},{"table":"46","tier":"Platinum","sales":2708,"checks":1,"minPerTable":2000},{"table":"43","tier":"Platinum","sales":2616,"checks":1,"minPerTable":2000},{"table":"35","tier":"Platinum","sales":1950,"checks":1,"minPerTable":2000},{"table":"21","tier":"Riverwalk","sales":1877,"checks":1,"minPerTable":1000},{"table":"28","tier":"Gold","sales":1535,"checks":1,"minPerTable":1500},{"table":"52","tier":"Diamond","sales":0,"checks":0,"minPerTable":4000},{"table":"45","tier":"Platinum","sales":0,"checks":0,"minPerTable":2000},{"table":"20","tier":"Riverwalk","sales":0,"checks":0,"minPerTable":1000}],"roiActual":15.6328,"roiTarget":5}]},{"venue":"MILA Lounge","weekOf":"Jul 7  Jul 13, 2026","weekKey":"2026-W29","shows":[{"date":"2026-07-08","label":"Wednesday, July 8","dj":"LEX","fee":500,"bsActual":105,"bsMin":15000,"tablesActual":1,"tablesBudget":70,"tiers":{"Diamond":{"soldTables":0,"totalTables":8,"totalSales":0,"avgPerTable":0,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":0,"totalTables":2,"totalSales":0,"avgPerTable":0,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":0,"totalTables":6,"totalSales":0,"avgPerTable":0,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Booths":{"soldTables":1,"totalTables":24,"totalSales":32,"avgPerTable":32,"minPerTable":500,"color":"#ffeaa7","textColor":"#6c4f00"},"Seating":{"soldTables":0,"totalTables":30,"totalSales":0,"avgPerTable":0,"minPerTable":200,"color":"#dfe6e9","textColor":"#2d3436"}},"tableDetail":[{"table":"4","tier":"Booths","sales":32,"checks":1,"minPerTable":500},{"table":"305","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"307","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"409","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"410","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"404","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"301","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"302","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"303","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"304","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"308","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"401","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"1","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"2","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"5","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"6","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"7","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"8","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"9","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"1A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"2A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"4A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"5A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"6A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"7A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"8A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"9A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"S1","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S2","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S3","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S4","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S5","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S6","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S7","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S8","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S9","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S10","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S11","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S12","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S13","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S14","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S15","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S16","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S17","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S18","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S19","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S20","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S21","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S22","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S23","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S24","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S25","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S26","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S27","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S28","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S29","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S30","tier":"Seating","sales":0,"checks":0,"minPerTable":200}],"roiActual":0.21,"roiTarget":30},{"date":"2026-07-09","label":"Thursday, July 9","dj":"SPARROW","fee":6500,"bsActual":39342,"bsMin":25000,"tablesActual":31,"tablesBudget":70,"tiers":{"Diamond":{"soldTables":6,"totalTables":8,"totalSales":19315,"avgPerTable":3219,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":3348,"avgPerTable":3348,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":4,"totalTables":6,"totalSales":7704,"avgPerTable":1926,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Booths":{"soldTables":12,"totalTables":24,"totalSales":1838,"avgPerTable":153,"minPerTable":500,"color":"#ffeaa7","textColor":"#6c4f00"},"Seating":{"soldTables":8,"totalTables":30,"totalSales":794,"avgPerTable":99,"minPerTable":200,"color":"#dfe6e9","textColor":"#2d3436"}},"tableDetail":[{"table":"307","tier":"Diamond","sales":5622,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3827,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":3348,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":3147,"checks":1,"minPerTable":1000},{"table":"409","tier":"Diamond","sales":2899,"checks":2,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2464,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":2437,"checks":1,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":2066,"checks":1,"minPerTable":2000},{"table":"308","tier":"Gold","sales":2000,"checks":1,"minPerTable":1000},{"table":"302","tier":"Gold","sales":1392,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":1165,"checks":2,"minPerTable":1000},{"table":"8","tier":"Booths","sales":472,"checks":12,"minPerTable":500},{"table":"S4","tier":"Seating","sales":295,"checks":6,"minPerTable":200},{"table":"9","tier":"Booths","sales":276,"checks":7,"minPerTable":500},{"table":"7","tier":"Booths","sales":246,"checks":7,"minPerTable":500},{"table":"6","tier":"Booths","sales":243,"checks":6,"minPerTable":500},{"table":"11A","tier":"Booths","sales":180,"checks":1,"minPerTable":500},{"table":"S5","tier":"Seating","sales":128,"checks":3,"minPerTable":200},{"table":"s2","tier":"Other","sales":127,"checks":2,"minPerTable":0},{"table":"S3","tier":"Seating","sales":101,"checks":3,"minPerTable":200},{"table":"5","tier":"Booths","sales":100,"checks":1,"minPerTable":500},{"table":"S6","tier":"Seating","sales":92,"checks":2,"minPerTable":200},{"table":"4A","tier":"Booths","sales":88,"checks":2,"minPerTable":500},{"table":"6A","tier":"Booths","sales":76,"checks":2,"minPerTable":500},{"table":"S7","tier":"Seating","sales":66,"checks":2,"minPerTable":200},{"table":"4","tier":"Booths","sales":65,"checks":1,"minPerTable":500},{"table":"S1","tier":"Seating","sales":48,"checks":1,"minPerTable":200},{"table":"8A","tier":"Booths","sales":45,"checks":2,"minPerTable":500},{"table":"S9","tier":"Seating","sales":44,"checks":1,"minPerTable":200},{"table":"9A","tier":"Booths","sales":25,"checks":1,"minPerTable":500},{"table":"2A","tier":"Booths","sales":22,"checks":1,"minPerTable":500},{"table":"S15","tier":"Seating","sales":20,"checks":1,"minPerTable":200},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"410","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"303","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"401","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"1","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"2","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"1A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"5A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"7A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"S2","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S8","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S10","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S11","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S12","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S13","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S14","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S16","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S17","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S18","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S19","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S20","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S21","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S22","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S23","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S24","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S25","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S26","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S27","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S28","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S29","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S30","tier":"Seating","sales":0,"checks":0,"minPerTable":200}],"roiActual":6.0526,"roiTarget":3.8462},{"date":"2026-07-10","label":"Friday, July 10","dj":"ENOO NAPA","fee":7000,"bsActual":82915.5,"bsMin":45000,"tablesActual":37,"tablesBudget":70,"tiers":{"Diamond":{"soldTables":6,"totalTables":8,"totalSales":44791,"avgPerTable":7465,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":7756,"avgPerTable":7756,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":6,"totalTables":6,"totalSales":20911,"avgPerTable":3485,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Booths":{"soldTables":17,"totalTables":24,"totalSales":5623,"avgPerTable":331,"minPerTable":500,"color":"#ffeaa7","textColor":"#6c4f00"},"Seating":{"soldTables":7,"totalTables":30,"totalSales":1058,"avgPerTable":151,"minPerTable":200,"color":"#dfe6e9","textColor":"#2d3436"}},"tableDetail":[{"table":"407","tier":"Diamond","sales":18824,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":12478,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":7756,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":4688,"checks":2,"minPerTable":1000},{"table":"303","tier":"Gold","sales":4482,"checks":1,"minPerTable":1000},{"table":"401","tier":"Gold","sales":4280,"checks":1,"minPerTable":1000},{"table":"306","tier":"Diamond","sales":4050,"checks":1,"minPerTable":2000},{"table":"304","tier":"Gold","sales":3902,"checks":1,"minPerTable":1000},{"table":"409","tier":"Diamond","sales":3803,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":3554,"checks":1,"minPerTable":2000},{"table":"308","tier":"Gold","sales":2248,"checks":1,"minPerTable":1000},{"table":"410","tier":"Diamond","sales":2082,"checks":1,"minPerTable":2000},{"table":"302","tier":"Gold","sales":1311,"checks":1,"minPerTable":1000},{"table":"6A","tier":"Booths","sales":960,"checks":4,"minPerTable":500},{"table":"9","tier":"Booths","sales":880,"checks":17,"minPerTable":500},{"table":"8","tier":"Booths","sales":573,"checks":7,"minPerTable":500},{"table":"5","tier":"Booths","sales":482,"checks":1,"minPerTable":500},{"table":"1A","tier":"Booths","sales":421,"checks":8,"minPerTable":500},{"table":"S5","tier":"Seating","sales":340,"checks":6,"minPerTable":200},{"table":"9A","tier":"Booths","sales":323,"checks":8,"minPerTable":500},{"table":"8A","tier":"Booths","sales":315,"checks":4,"minPerTable":500},{"table":"4","tier":"Booths","sales":275,"checks":4,"minPerTable":500},{"table":"S6","tier":"Seating","sales":265,"checks":5,"minPerTable":200},{"table":"S7","tier":"Seating","sales":227,"checks":6,"minPerTable":200},{"table":"11A","tier":"Booths","sales":222,"checks":2,"minPerTable":500},{"table":"7","tier":"Booths","sales":208,"checks":4,"minPerTable":500},{"table":"2A","tier":"Booths","sales":203,"checks":3,"minPerTable":500},{"table":"4A","tier":"Booths","sales":177,"checks":2,"minPerTable":500},{"table":"S9","tier":"Seating","sales":163,"checks":2,"minPerTable":200},{"table":"6","tier":"Booths","sales":161,"checks":2,"minPerTable":500},{"table":"10A","tier":"Booths","sales":124,"checks":2,"minPerTable":500},{"table":"5A","tier":"Booths","sales":122,"checks":2,"minPerTable":500},{"table":"2","tier":"Booths","sales":94,"checks":2,"minPerTable":500},{"table":"3A","tier":"Booths","sales":83,"checks":2,"minPerTable":500},{"table":"s2","tier":"Other","sales":44,"checks":2,"minPerTable":0},{"table":"S8","tier":"Seating","sales":40,"checks":1,"minPerTable":200},{"table":"S16","tier":"Seating","sales":21,"checks":1,"minPerTable":200},{"table":"S17","tier":"Seating","sales":2,"checks":1,"minPerTable":200},{"table":"307","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"1","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"7A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"S1","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S2","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S3","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S4","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S10","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S11","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S12","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S13","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S14","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S15","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S18","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S19","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S20","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S21","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S22","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S23","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S24","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S25","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S26","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S27","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S28","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S29","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S30","tier":"Seating","sales":0,"checks":0,"minPerTable":200}],"roiActual":11.8451,"roiTarget":6.4286},{"date":"2026-07-11","label":"Saturday, July 11","dj":"SAMANTHA LOVERIDGE","fee":1000,"bsActual":72141,"bsMin":45000,"tablesActual":38,"tablesBudget":70,"tiers":{"Diamond":{"soldTables":7,"totalTables":8,"totalSales":25120,"avgPerTable":3589,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Prestige":{"soldTables":1,"totalTables":2,"totalSales":3220,"avgPerTable":3220,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},"Gold":{"soldTables":6,"totalTables":6,"totalSales":20008,"avgPerTable":3335,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Booths":{"soldTables":16,"totalTables":24,"totalSales":4355,"avgPerTable":272,"minPerTable":500,"color":"#ffeaa7","textColor":"#6c4f00"},"Seating":{"soldTables":8,"totalTables":30,"totalSales":906,"avgPerTable":113,"minPerTable":200,"color":"#dfe6e9","textColor":"#2d3436"}},"tableDetail":[{"table":"409","tier":"Diamond","sales":5902,"checks":4,"minPerTable":2000},{"table":"301","tier":"Gold","sales":5520,"checks":2,"minPerTable":1000},{"table":"307","tier":"Diamond","sales":4847,"checks":2,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":3776,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3692,"checks":1,"minPerTable":2000},{"table":"401","tier":"Gold","sales":3545,"checks":1,"minPerTable":1000},{"table":"308","tier":"Gold","sales":3466,"checks":1,"minPerTable":1000},{"table":"404","tier":"Prestige","sales":3220,"checks":1,"minPerTable":3000},{"table":"303","tier":"Gold","sales":2666,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":2649,"checks":1,"minPerTable":1000},{"table":"305","tier":"Diamond","sales":2599,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2594,"checks":1,"minPerTable":2000},{"table":"302","tier":"Gold","sales":2162,"checks":2,"minPerTable":1000},{"table":"410","tier":"Diamond","sales":1710,"checks":1,"minPerTable":2000},{"table":"2","tier":"Booths","sales":1205,"checks":5,"minPerTable":500},{"table":"4","tier":"Booths","sales":890,"checks":2,"minPerTable":500},{"table":"6","tier":"Booths","sales":595,"checks":1,"minPerTable":500},{"table":"S9","tier":"Seating","sales":391,"checks":2,"minPerTable":200},{"table":"10A","tier":"Booths","sales":279,"checks":5,"minPerTable":500},{"table":"5A","tier":"Booths","sales":252,"checks":2,"minPerTable":500},{"table":"4A","tier":"Booths","sales":250,"checks":3,"minPerTable":500},{"table":"5","tier":"Booths","sales":161,"checks":3,"minPerTable":500},{"table":"S3","tier":"Seating","sales":141,"checks":1,"minPerTable":200},{"table":"9A","tier":"Booths","sales":139,"checks":2,"minPerTable":500},{"table":"1A","tier":"Booths","sales":138,"checks":1,"minPerTable":500},{"table":"S4","tier":"Seating","sales":131,"checks":3,"minPerTable":200},{"table":"11A","tier":"Booths","sales":128,"checks":2,"minPerTable":500},{"table":"8A","tier":"Booths","sales":98,"checks":3,"minPerTable":500},{"table":"S11","tier":"Seating","sales":80,"checks":1,"minPerTable":200},{"table":"3A","tier":"Booths","sales":72,"checks":1,"minPerTable":500},{"table":"S6","tier":"Seating","sales":70,"checks":1,"minPerTable":200},{"table":"7","tier":"Booths","sales":61,"checks":1,"minPerTable":500},{"table":"2A","tier":"Booths","sales":55,"checks":1,"minPerTable":500},{"table":"S7","tier":"Seating","sales":53,"checks":1,"minPerTable":200},{"table":"s2","tier":"Other","sales":50,"checks":2,"minPerTable":0},{"table":"8","tier":"Booths","sales":20,"checks":1,"minPerTable":500},{"table":"S8","tier":"Seating","sales":20,"checks":1,"minPerTable":200},{"table":"S5","tier":"Seating","sales":20,"checks":1,"minPerTable":200},{"table":"7A","tier":"Booths","sales":12,"checks":1,"minPerTable":500},{"table":"406","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":0,"checks":0,"minPerTable":3000},{"table":"1","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"3","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"9","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"10","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"11","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"6A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"12A","tier":"Booths","sales":0,"checks":0,"minPerTable":500},{"table":"S1","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S2","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S10","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S12","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S13","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S14","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S15","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S16","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S17","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S18","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S19","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S20","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S21","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S22","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S23","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S24","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S25","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S26","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S27","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S28","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S29","tier":"Seating","sales":0,"checks":0,"minPerTable":200},{"table":"S30","tier":"Seating","sales":0,"checks":0,"minPerTable":200}],"roiActual":72.141,"roiTarget":45}]},{"venue":"Casa Neos Lounge","weekOf":"Jul 7  Jul 13, 2026","weekKey":"2026-W29","shows":[{"date":"2026-07-09","label":"Thursday, July 9","dj":"BARUT","fee":500,"bsActual":24970,"bsMin":25000,"tablesActual":17,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":12984,"avgPerTable":2164,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":3,"totalTables":6,"totalSales":4143,"avgPerTable":1381,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":2,"totalTables":5,"totalSales":2350,"avgPerTable":1175,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":6,"totalTables":24,"totalSales":2626,"avgPerTable":438,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"809","tier":"Diamond","sales":4118,"checks":1,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":3132,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":2867,"checks":77,"minPerTable":0},{"table":"908","tier":"Platinum","sales":1635,"checks":1,"minPerTable":1500},{"table":"903","tier":"Diamond","sales":1605,"checks":1,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":1580,"checks":1,"minPerTable":1500},{"table":"806","tier":"Gold","sales":1570,"checks":1,"minPerTable":1000},{"table":"902","tier":"Diamond","sales":1549,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":1545,"checks":1,"minPerTable":2000},{"table":"L4","tier":"Lounge","sales":1074,"checks":21,"minPerTable":500},{"table":"905","tier":"Diamond","sales":1035,"checks":1,"minPerTable":2000},{"table":"909","tier":"Platinum","sales":928,"checks":1,"minPerTable":1500},{"table":"807","tier":"Gold","sales":780,"checks":1,"minPerTable":1000},{"table":"L8A","tier":"Lounge","sales":500,"checks":1,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":500,"checks":1,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":357,"checks":13,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":185,"checks":5,"minPerTable":500},{"table":"L3","tier":"Lounge","sales":10,"checks":1,"minPerTable":500},{"table":"906","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"810","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"803","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"804","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"805","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":49.94,"roiTarget":0},{"date":"2026-07-10","label":"Friday, July 10","dj":"JENIA TERSOL b2b ECHONOMIST","fee":12000,"bsActual":53542,"bsMin":52500,"tablesActual":23,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":22839,"avgPerTable":3807,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":4,"totalTables":6,"totalSales":12247,"avgPerTable":3062,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":9822,"avgPerTable":1964,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":8,"totalTables":24,"totalSales":3766,"avgPerTable":471,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"903","tier":"Diamond","sales":6569,"checks":3,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":5627,"checks":2,"minPerTable":1500},{"table":"806","tier":"Gold","sales":4710,"checks":1,"minPerTable":1000},{"table":"904","tier":"Diamond","sales":4617,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3833,"checks":54,"minPerTable":0},{"table":"809","tier":"Diamond","sales":3590,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":3063,"checks":1,"minPerTable":2000},{"table":"905","tier":"Diamond","sales":3000,"checks":1,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":2974,"checks":1,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":2535,"checks":1,"minPerTable":1500},{"table":"807","tier":"Gold","sales":2154,"checks":1,"minPerTable":1000},{"table":"902","tier":"Diamond","sales":2000,"checks":1,"minPerTable":2000},{"table":"L3","tier":"Lounge","sales":1122,"checks":22,"minPerTable":500},{"table":"906","tier":"Platinum","sales":1111,"checks":1,"minPerTable":1500},{"table":"803","tier":"Gold","sales":1044,"checks":1,"minPerTable":1000},{"table":"804","tier":"Gold","sales":1000,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":914,"checks":1,"minPerTable":1000},{"table":"L5","tier":"Lounge","sales":816,"checks":9,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":513,"checks":7,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":406,"checks":2,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":314,"checks":2,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":239,"checks":4,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":237,"checks":2,"minPerTable":500},{"table":"L4","tier":"Lounge","sales":119,"checks":4,"minPerTable":500},{"table":"908","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":4.4618,"roiTarget":0},{"date":"2026-07-11","label":"Saturday, July 11","dj":"ONOMA or BIRDS OF MIND","fee":1000,"bsActual":36520,"bsMin":45000,"tablesActual":16,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":5,"totalTables":6,"totalSales":16610,"avgPerTable":3322,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":3,"totalTables":6,"totalSales":6786,"avgPerTable":2262,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":3,"totalTables":5,"totalSales":6994,"avgPerTable":2331,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":5,"totalTables":24,"totalSales":2480,"avgPerTable":496,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"809","tier":"Diamond","sales":6561,"checks":2,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3596,"checks":41,"minPerTable":0},{"table":"807","tier":"Gold","sales":3550,"checks":1,"minPerTable":1000},{"table":"903","tier":"Diamond","sales":3204,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":3042,"checks":1,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":2451,"checks":1,"minPerTable":1500},{"table":"806","tier":"Gold","sales":2370,"checks":1,"minPerTable":1000},{"table":"908","tier":"Platinum","sales":2250,"checks":1,"minPerTable":1500},{"table":"904","tier":"Diamond","sales":2224,"checks":1,"minPerTable":2000},{"table":"907","tier":"Platinum","sales":2085,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1579,"checks":1,"minPerTable":2000},{"table":"805","tier":"Gold","sales":1074,"checks":2,"minPerTable":1000},{"table":"L3","tier":"Lounge","sales":952,"checks":17,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":880,"checks":8,"minPerTable":500},{"table":"L4","tier":"Lounge","sales":480,"checks":12,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":144,"checks":3,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":24,"checks":1,"minPerTable":500},{"table":"902","tier":"Diamond","sales":0,"checks":0,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"906","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"803","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"804","tier":"Gold","sales":0,"checks":0,"minPerTable":1000},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":36.52,"roiTarget":0},{"date":"2026-07-12","label":"Sunday, July 12","dj":"AFTERDARK","fee":500,"bsActual":74650,"bsMin":20000,"tablesActual":23,"tablesBudget":41,"tiers":{"Diamond":{"soldTables":6,"totalTables":6,"totalSales":30048,"avgPerTable":5008,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},"Platinum":{"soldTables":5,"totalTables":6,"totalSales":13157,"avgPerTable":2631,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},"Gold":{"soldTables":5,"totalTables":5,"totalSales":13609,"avgPerTable":2722,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},"Lounge":{"soldTables":7,"totalTables":24,"totalSales":7488,"avgPerTable":1070,"minPerTable":500,"color":"#d4edda","textColor":"#155724"}},"tableDetail":[{"table":"903","tier":"Diamond","sales":7078,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":6605,"checks":126,"minPerTable":0},{"table":"806","tier":"Gold","sales":6536,"checks":4,"minPerTable":1000},{"table":"809","tier":"Diamond","sales":6183,"checks":2,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":6134,"checks":2,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":5287,"checks":2,"minPerTable":2000},{"table":"901","tier":"Platinum","sales":4766,"checks":2,"minPerTable":1500},{"table":"902","tier":"Diamond","sales":4015,"checks":1,"minPerTable":2000},{"table":"803","tier":"Gold","sales":2777,"checks":2,"minPerTable":1000},{"table":"807","tier":"Gold","sales":2672,"checks":1,"minPerTable":1000},{"table":"906","tier":"Platinum","sales":2542,"checks":1,"minPerTable":1500},{"table":"909","tier":"Platinum","sales":2262,"checks":1,"minPerTable":1500},{"table":"907","tier":"Platinum","sales":2045,"checks":1,"minPerTable":1500},{"table":"L5","tier":"Lounge","sales":1951,"checks":42,"minPerTable":500},{"table":"L3","tier":"Lounge","sales":1880,"checks":38,"minPerTable":500},{"table":"810","tier":"Platinum","sales":1542,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1351,"checks":1,"minPerTable":2000},{"table":"L4","tier":"Lounge","sales":1285,"checks":19,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":1163,"checks":2,"minPerTable":500},{"table":"804","tier":"Gold","sales":899,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":725,"checks":1,"minPerTable":1000},{"table":"L5A","tier":"Lounge","sales":591,"checks":5,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":332,"checks":5,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":286,"checks":10,"minPerTable":500},{"table":"908","tier":"Platinum","sales":0,"checks":0,"minPerTable":1500},{"table":"L1","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L10","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L3A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L8A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L11A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500},{"table":"L12A","tier":"Lounge","sales":0,"checks":0,"minPerTable":500}],"roiActual":149.3,"roiTarget":0}]},
/* --- W27 (Jul 4-5, 2026) --- */
{
  "venue":   "Casa Neos Beach Club",
  "weekOf":  "Jul 4 ? Jul 5, 2026",
  "weekKey": "2026-W27",
  "shows": [
    {
      "date": "2026-07-04", "label": "Saturday, July 4",
      "dj": "PEACE CONTROL", "fee": 10000,
      "bsActual": 80046, "bsMin": 35000,
      "tablesActual": 20, "tablesBudget": 27,
      "tiers": {
        "Diamond":  {"soldTables":3,"totalTables":3,"totalSales":19324,"avgPerTable":6441,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Prestige": {"soldTables":2,"totalTables":2,"totalSales":8775, "avgPerTable":4388,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},
        "Platinum": {"soldTables":10,"totalTables":13,"totalSales":37408,"avgPerTable":3741,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},
        "Gold":     {"soldTables":3,"totalTables":5,"totalSales":6684, "avgPerTable":2228,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},
        "Riverwalk":{"soldTables":2,"totalTables":5,"totalSales":2010, "avgPerTable":1005,"minPerTable":1000,"color":"#d4edda","textColor":"#155724"}
      },
      "tableDetail": [
        {"table":"51","tier":"Diamond","sales":7040,"checks":1},{"table":"52","tier":"Diamond","sales":6143,"checks":1},{"table":"34","tier":"Diamond","sales":6141,"checks":1},
        {"table":"41","tier":"Prestige","sales":4888,"checks":1},{"table":"31","tier":"Prestige","sales":3887,"checks":1},
        {"table":"35","tier":"Platinum","sales":5004,"checks":1},{"table":"53","tier":"Platinum","sales":4727,"checks":1},{"table":"54","tier":"Platinum","sales":4303,"checks":1},{"table":"56","tier":"Platinum","sales":4529,"checks":1},{"table":"46","tier":"Platinum","sales":4375,"checks":1},{"table":"33","tier":"Platinum","sales":3195,"checks":1},{"table":"32","tier":"Platinum","sales":3625,"checks":1},{"table":"42","tier":"Platinum","sales":3510,"checks":1},{"table":"55","tier":"Platinum","sales":2053,"checks":1},{"table":"43","tier":"Platinum","sales":2087,"checks":1},{"table":"45","tier":"Platinum","sales":0,"checks":0},{"table":"47","tier":"Platinum","sales":0,"checks":0},{"table":"48","tier":"Platinum","sales":0,"checks":0},{"table":"36","tier":"Platinum","sales":0,"checks":0},{"table":"49","tier":"Platinum","sales":0,"checks":0},
        {"table":"25","tier":"Gold","sales":2467,"checks":1},{"table":"27","tier":"Gold","sales":2094,"checks":1},{"table":"26","tier":"Gold","sales":2022,"checks":1},{"table":"28","tier":"Gold","sales":0,"checks":0},{"table":"24","tier":"Gold","sales":0,"checks":0},
        {"table":"23","tier":"Riverwalk","sales":1141,"checks":1},{"table":"22","tier":"Riverwalk","sales":869,"checks":1},{"table":"19","tier":"Riverwalk","sales":0,"checks":0},{"table":"20","tier":"Riverwalk","sales":0,"checks":0},{"table":"21","tier":"Riverwalk","sales":0,"checks":0}
      ]
    },
    {
      "date": "2026-07-05", "label": "Sunday, July 5",
      "dj": "TOM & COLLINS", "fee": 7000,
      "bsActual": 77877, "bsMin": 31500,
      "tablesActual": 19, "tablesBudget": 27,
      "tiers": {
        "Diamond":  {"soldTables":3,"totalTables":3,"totalSales":14486,"avgPerTable":4829,"minPerTable":4000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Prestige": {"soldTables":2,"totalTables":2,"totalSales":15265,"avgPerTable":7633,"minPerTable":3500,"color":"#e8d5ff","textColor":"#4a0080"},
        "Platinum": {"soldTables":9,"totalTables":13,"totalSales":28735,"avgPerTable":3193,"minPerTable":2000,"color":"#e8e8e8","textColor":"#2d2d2d"},
        "Gold":     {"soldTables":5,"totalTables":5,"totalSales":8768, "avgPerTable":1754,"minPerTable":1500,"color":"#fff3cd","textColor":"#7d5a00"},
        "Riverwalk":{"soldTables":0,"totalTables":5,"totalSales":0,    "avgPerTable":0,  "minPerTable":1000,"color":"#d4edda","textColor":"#155724"}
      },
      "tableDetail": [
        {"table":"51","tier":"Diamond","sales":6875,"checks":1},{"table":"52","tier":"Diamond","sales":5000,"checks":1},{"table":"34","tier":"Diamond","sales":2611,"checks":1},
        {"table":"41","tier":"Prestige","sales":7949,"checks":1},{"table":"31","tier":"Prestige","sales":7316,"checks":1},
        {"table":"35","tier":"Platinum","sales":5000,"checks":1},{"table":"53","tier":"Platinum","sales":4000,"checks":1},{"table":"54","tier":"Platinum","sales":4000,"checks":1},{"table":"56","tier":"Platinum","sales":3000,"checks":1},{"table":"46","tier":"Platinum","sales":3000,"checks":1},{"table":"33","tier":"Platinum","sales":3000,"checks":1},{"table":"32","tier":"Platinum","sales":2000,"checks":1},{"table":"42","tier":"Platinum","sales":0,"checks":0},{"table":"55","tier":"Platinum","sales":1000,"checks":1},{"table":"43","tier":"Platinum","sales":3735,"checks":1},{"table":"45","tier":"Platinum","sales":0,"checks":0},{"table":"47","tier":"Platinum","sales":0,"checks":0},{"table":"48","tier":"Platinum","sales":2505,"checks":1},{"table":"36","tier":"Platinum","sales":695,"checks":1},{"table":"49","tier":"Platinum","sales":52,"checks":1},
        {"table":"25","tier":"Gold","sales":3000,"checks":1},{"table":"27","tier":"Gold","sales":2000,"checks":1},{"table":"26","tier":"Gold","sales":1270,"checks":1},{"table":"28","tier":"Gold","sales":2002,"checks":1},{"table":"24","tier":"Gold","sales":597,"checks":1},
        {"table":"23","tier":"Riverwalk","sales":0,"checks":0},{"table":"22","tier":"Riverwalk","sales":0,"checks":0},{"table":"19","tier":"Riverwalk","sales":0,"checks":0},{"table":"20","tier":"Riverwalk","sales":0,"checks":0},{"table":"21","tier":"Riverwalk","sales":0,"checks":0}
      ]
    }
  ]
},
/* --- Casa Neos Lounge -------------------------------------------- */
{
  "venue":   "Casa Neos Lounge",
  "weekOf":  "Jul 2 ? Jul 5, 2026",
  "weekKey": "2026-W27",
  "shows": [
    {
      "date":"2026-07-02","label":"Wednesday, Jul 2",
      "dj":"BARUT","fee":1000,
      "bsActual":28750,"bsMin":25000,
      "tablesActual":21,"tablesBudget":20,
      "tiers":{
        "Diamond": {"soldTables":6,"totalTables":6,"totalSales":13170,"avgPerTable":2195,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Platinum":{"soldTables":4,"totalTables":9,"totalSales":3314, "avgPerTable":828, "minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},
        "Gold":    {"soldTables":2,"totalTables":5,"totalSales":2254, "avgPerTable":1127,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},
        "Lounge":  {"soldTables":9,"totalTables":24,"totalSales":4171,"avgPerTable":463, "minPerTable":500, "color":"#d4edda","textColor":"#155724"}
      },
      "tableDetail":[{"table":"No Table","tier":"Other","sales":5841,"checks":126,"minPerTable":0},{"table":"903","tier":"Diamond","sales":3800,"checks":3,"minPerTable":2000},{"table":"809","tier":"Diamond","sales":2538,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":2202,"checks":1,"minPerTable":2000},{"table":"904","tier":"Diamond","sales":1810,"checks":1,"minPerTable":2000},{"table":"907","tier":"Platinum","sales":1800,"checks":1,"minPerTable":1500},{"table":"902","tier":"Diamond","sales":1788,"checks":1,"minPerTable":2000},{"table":"807","tier":"Gold","sales":1319,"checks":1,"minPerTable":1000},{"table":"909","tier":"Platinum","sales":1310,"checks":1,"minPerTable":1500},{"table":"L3A","tier":"Lounge","sales":1153,"checks":25,"minPerTable":500},{"table":"905","tier":"Diamond","sales":1032,"checks":1,"minPerTable":2000},{"table":"805","tier":"Gold","sales":935,"checks":1,"minPerTable":1000},{"table":"L10A","tier":"Lounge","sales":579,"checks":14,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":506,"checks":5,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":505,"checks":4,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":485,"checks":4,"minPerTable":500},{"table":"L2A","tier":"Lounge","sales":463,"checks":11,"minPerTable":500},{"table":"L1A","tier":"Lounge","sales":252,"checks":5,"minPerTable":500},{"table":"901","tier":"Platinum","sales":184,"checks":1,"minPerTable":1500},{"table":"L5A","tier":"Lounge","sales":125,"checks":2,"minPerTable":500},{"table":"L1","tier":"Lounge","sales":103,"checks":4,"minPerTable":500},{"table":"908","tier":"Platinum","sales":20,"checks":1,"minPerTable":1500}]
    },
    {
      "date":"2026-07-03","label":"Thursday, Jul 3",
      "dj":"ONOMA","fee":500,
      "bsActual":13130,"bsMin":45000,
      "tablesActual":12,"tablesBudget":20,
      "tiers":{
        "Diamond": {"soldTables":4,"totalTables":6,"totalSales":7868,"avgPerTable":1967,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Platinum":{"soldTables":1,"totalTables":9,"totalSales":1750,"avgPerTable":1750,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},
        "Gold":    {"soldTables":1,"totalTables":5,"totalSales":43,  "avgPerTable":43,  "minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},
        "Lounge":  {"soldTables":6,"totalTables":24,"totalSales":1565,"avgPerTable":260,"minPerTable":500, "color":"#d4edda","textColor":"#155724"}
      },
      "tableDetail":[{"table":"903","tier":"Diamond","sales":3057,"checks":1,"minPerTable":2000},{"table":"809","tier":"Diamond","sales":2247,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":1904,"checks":40,"minPerTable":0},{"table":"908","tier":"Platinum","sales":1750,"checks":1,"minPerTable":1500},{"table":"808","tier":"Diamond","sales":1520,"checks":1,"minPerTable":2000},{"table":"902","tier":"Diamond","sales":1044,"checks":1,"minPerTable":2000},{"table":"L4","tier":"Lounge","sales":600,"checks":15,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":304,"checks":3,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":275,"checks":5,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":254,"checks":3,"minPerTable":500},{"table":"L3","tier":"Lounge","sales":78,"checks":2,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":54,"checks":1,"minPerTable":500},{"table":"803","tier":"Gold","sales":43,"checks":1,"minPerTable":1000}]
    },
    {
      "date":"2026-07-04","label":"Friday, Jul 4",
      "dj":"AMOG","fee":2000,
      "bsActual":28522,"bsMin":45000,
      "tablesActual":16,"tablesBudget":20,
      "tiers":{
        "Diamond": {"soldTables":5,"totalTables":6,"totalSales":11058,"avgPerTable":2211,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Platinum":{"soldTables":3,"totalTables":9,"totalSales":6464, "avgPerTable":2154,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},
        "Gold":    {"soldTables":1,"totalTables":5,"totalSales":4140, "avgPerTable":4140,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},
        "Lounge":  {"soldTables":7,"totalTables":24,"totalSales":3100,"avgPerTable":442, "minPerTable":500, "color":"#d4edda","textColor":"#155724"}
      },
      "tableDetail":[{"table":"807","tier":"Gold","sales":4140,"checks":1,"minPerTable":1000},{"table":"809","tier":"Diamond","sales":4127,"checks":1,"minPerTable":2000},{"table":"No Table","tier":"Other","sales":3553,"checks":48,"minPerTable":0},{"table":"810","tier":"Platinum","sales":2460,"checks":1,"minPerTable":1500},{"table":"901","tier":"Platinum","sales":2195,"checks":5,"minPerTable":1500},{"table":"904","tier":"Diamond","sales":2120,"checks":1,"minPerTable":2000},{"table":"908","tier":"Platinum","sales":1809,"checks":1,"minPerTable":1500},{"table":"903","tier":"Diamond","sales":1648,"checks":1,"minPerTable":2000},{"table":"902","tier":"Diamond","sales":1585,"checks":1,"minPerTable":2000},{"table":"808","tier":"Diamond","sales":1578,"checks":2,"minPerTable":2000},{"table":"L3","tier":"Lounge","sales":1199,"checks":14,"minPerTable":500},{"table":"L4","tier":"Lounge","sales":970,"checks":21,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":314,"checks":8,"minPerTable":500},{"table":"L5","tier":"Lounge","sales":281,"checks":8,"minPerTable":500},{"table":"L5A","tier":"Lounge","sales":176,"checks":4,"minPerTable":500},{"table":"L7A","tier":"Lounge","sales":110,"checks":1,"minPerTable":500},{"table":"L2","tier":"Lounge","sales":50,"checks":1,"minPerTable":500}]
    },
    {
      "date":"2026-07-05","label":"Saturday, Jul 5",
      "dj":"AFTERDARK","fee":1000,
      "bsActual":32187,"bsMin":20000,
      "tablesActual":24,"tablesBudget":20,
      "tiers":{
        "Diamond": {"soldTables":6,"totalTables":6,"totalSales":13629,"avgPerTable":2271,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Platinum":{"soldTables":5,"totalTables":9,"totalSales":8060, "avgPerTable":1612,"minPerTable":1500,"color":"#e8e8e8","textColor":"#2d2d2d"},
        "Gold":    {"soldTables":4,"totalTables":5,"totalSales":3588, "avgPerTable":897, "minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},
        "Lounge":  {"soldTables":9,"totalTables":24,"totalSales":3048,"avgPerTable":338, "minPerTable":500, "color":"#d4edda","textColor":"#155724"}
      },
      "tableDetail":[{"table":"No Table","tier":"Other","sales":3862,"checks":79,"minPerTable":0},{"table":"809","tier":"Diamond","sales":3708,"checks":1,"minPerTable":2000},{"table":"810","tier":"Platinum","sales":3642,"checks":1,"minPerTable":1500},{"table":"904","tier":"Diamond","sales":2952,"checks":1,"minPerTable":2000},{"table":"903","tier":"Diamond","sales":2454,"checks":2,"minPerTable":2000},{"table":"906","tier":"Platinum","sales":1950,"checks":1,"minPerTable":1500},{"table":"808","tier":"Diamond","sales":1903,"checks":1,"minPerTable":2000},{"table":"L5","tier":"Lounge","sales":1733,"checks":40,"minPerTable":500},{"table":"807","tier":"Gold","sales":1678,"checks":1,"minPerTable":1000},{"table":"901","tier":"Platinum","sales":1600,"checks":1,"minPerTable":1500},{"table":"905","tier":"Diamond","sales":1528,"checks":2,"minPerTable":2000},{"table":"902","tier":"Diamond","sales":1084,"checks":1,"minPerTable":2000},{"table":"804","tier":"Gold","sales":934,"checks":1,"minPerTable":1000},{"table":"805","tier":"Gold","sales":834,"checks":1,"minPerTable":1000},{"table":"909","tier":"Platinum","sales":771,"checks":1,"minPerTable":1500},{"table":"L4","tier":"Lounge","sales":509,"checks":9,"minPerTable":500},{"table":"L10A","tier":"Lounge","sales":360,"checks":3,"minPerTable":500},{"table":"L4A","tier":"Lounge","sales":173,"checks":3,"minPerTable":500},{"table":"806","tier":"Gold","sales":142,"checks":1,"minPerTable":1000},{"table":"L5A","tier":"Lounge","sales":114,"checks":4,"minPerTable":500},{"table":"908","tier":"Platinum","sales":97,"checks":1,"minPerTable":1500},{"table":"L7A","tier":"Lounge","sales":60,"checks":1,"minPerTable":500},{"table":"L9A","tier":"Lounge","sales":48,"checks":1,"minPerTable":500},{"table":"L6A","tier":"Lounge","sales":32,"checks":1,"minPerTable":500},{"table":"L3","tier":"Lounge","sales":20,"checks":1,"minPerTable":500}]
    }
  ]
},
/* --- MILA Lounge ------------------------------------------------- */
{
  "venue":   "MILA Lounge",
  "weekOf":  "Jul 1 ? Jul 4, 2026",
  "weekKey": "2026-W27",
  "shows": [
    {
      "date":"2026-07-01","label":"Wednesday, Jul 1",
      "dj":"","fee":0,
      "bsActual":12561,"bsMin":1800,
      "tablesActual":17,"tablesBudget":18,
      "tiers":{
        "Diamond": {"soldTables":3,"totalTables":9, "totalSales":4266,"avgPerTable":1422,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Gold":    {"soldTables":1,"totalTables":8, "totalSales":783, "avgPerTable":783, "minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},
        "Booths":  {"soldTables":12,"totalTables":24,"totalSales":1834,"avgPerTable":152,"minPerTable":500, "color":"#ffeaa7","textColor":"#6c4f00"},
        "Seating": {"soldTables":1,"totalTables":31,"totalSales":48,  "avgPerTable":48,  "minPerTable":200, "color":"#dfe6e9","textColor":"#2d3436"}
      },
      "tableDetail":[{"table":"406","tier":"Diamond","sales":3697,"checks":1,"minPerTable":2000},{"table":"307","tier":"Diamond","sales":2196,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":1130,"checks":1,"minPerTable":2000},{"table":"403","tier":"Prestige","sales":1100,"checks":1,"minPerTable":3000},{"table":"408","tier":"Diamond","sales":940,"checks":1,"minPerTable":2000},{"table":"410","tier":"Gold","sales":783,"checks":1,"minPerTable":1000},{"table":"10","tier":"Booths","sales":520,"checks":14,"minPerTable":500},{"table":"1","tier":"Booths","sales":215,"checks":7,"minPerTable":500},{"table":"11A","tier":"Booths","sales":170,"checks":2,"minPerTable":500},{"table":"1A","tier":"Booths","sales":114,"checks":1,"minPerTable":500},{"table":"11","tier":"Booths","sales":98,"checks":4,"minPerTable":500},{"table":"6A","tier":"Booths","sales":97,"checks":2,"minPerTable":500},{"table":"3A","tier":"Booths","sales":49,"checks":1,"minPerTable":500},{"table":"S3","tier":"Seating","sales":48,"checks":2,"minPerTable":200},{"table":"9A","tier":"Booths","sales":20,"checks":1,"minPerTable":500},{"table":"10A","tier":"Booths","sales":12,"checks":1,"minPerTable":500}]
    },
    {
      "date":"2026-07-02","label":"Thursday, Jul 2",
      "dj":"DIMITRIOS","fee":1000,
      "bsActual":26625,"bsMin":25000,
      "tablesActual":32,"tablesBudget":18,
      "tiers":{
        "Diamond": {"soldTables":4,"totalTables":9, "totalSales":5877, "avgPerTable":1469,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Prestige":{"soldTables":1,"totalTables":2, "totalSales":2076, "avgPerTable":2076,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},
        "Gold":    {"soldTables":6,"totalTables":8, "totalSales":7895, "avgPerTable":1315,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},
        "Booths":  {"soldTables":16,"totalTables":24,"totalSales":5167,"avgPerTable":322, "minPerTable":500, "color":"#ffeaa7","textColor":"#6c4f00"},
        "Seating": {"soldTables":5,"totalTables":31,"totalSales":542,  "avgPerTable":108, "minPerTable":200, "color":"#dfe6e9","textColor":"#2d3436"}
      },
      "tableDetail":[{"table":"403","tier":"Prestige","sales":3113,"checks":1,"minPerTable":3000},{"table":"410","tier":"Gold","sales":2164,"checks":1,"minPerTable":1000},{"table":"407","tier":"Diamond","sales":2133,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":2076,"checks":1,"minPerTable":3000},{"table":"305","tier":"Diamond","sales":2036,"checks":1,"minPerTable":2000},{"table":"304","tier":"Gold","sales":1842,"checks":1,"minPerTable":1000},{"table":"302","tier":"Gold","sales":1538,"checks":1,"minPerTable":1000},{"table":"306","tier":"Diamond","sales":1158,"checks":1,"minPerTable":2000},{"table":"303","tier":"Gold","sales":1133,"checks":1,"minPerTable":1000},{"table":"301","tier":"Gold","sales":1102,"checks":1,"minPerTable":1000},{"table":"408","tier":"Diamond","sales":550,"checks":1,"minPerTable":2000},{"table":"3","tier":"Booths","sales":545,"checks":2,"minPerTable":500},{"table":"10","tier":"Booths","sales":510,"checks":10,"minPerTable":500},{"table":"1","tier":"Booths","sales":500,"checks":1,"minPerTable":500},{"table":"11","tier":"Booths","sales":211,"checks":5,"minPerTable":500},{"table":"S8","tier":"Seating","sales":177,"checks":3,"minPerTable":200},{"table":"10A","tier":"Booths","sales":172,"checks":4,"minPerTable":500},{"table":"S5","tier":"Seating","sales":143,"checks":2,"minPerTable":200},{"table":"S4","tier":"Seating","sales":130,"checks":3,"minPerTable":200},{"table":"9A","tier":"Booths","sales":130,"checks":2,"minPerTable":500},{"table":"6A","tier":"Booths","sales":120,"checks":3,"minPerTable":500},{"table":"401","tier":"Gold","sales":116,"checks":1,"minPerTable":1000},{"table":"3A","tier":"Booths","sales":115,"checks":1,"minPerTable":500},{"table":"7A","tier":"Booths","sales":103,"checks":3,"minPerTable":500},{"table":"5A","tier":"Booths","sales":78,"checks":2,"minPerTable":500},{"table":"12","tier":"Booths","sales":74,"checks":1,"minPerTable":500},{"table":"8A","tier":"Booths","sales":69,"checks":2,"minPerTable":500},{"table":"11A","tier":"Booths","sales":48,"checks":1,"minPerTable":500},{"table":"S6","tier":"Seating","sales":48,"checks":1,"minPerTable":200},{"table":"S7","tier":"Seating","sales":44,"checks":1,"minPerTable":200},{"table":"4A","tier":"Booths","sales":28,"checks":2,"minPerTable":500}]
    },
    {
      "date":"2026-07-03","label":"Friday, Jul 3",
      "dj":"JUANY BRAVO","fee":3500,
      "bsActual":27477,"bsMin":45000,
      "tablesActual":29,"tablesBudget":18,
      "tiers":{
        "Diamond": {"soldTables":5,"totalTables":9, "totalSales":9435, "avgPerTable":1887,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Prestige":{"soldTables":1,"totalTables":2, "totalSales":4522, "avgPerTable":4522,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},
        "Gold":    {"soldTables":5,"totalTables":8, "totalSales":5909, "avgPerTable":1181,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},
        "Booths":  {"soldTables":15,"totalTables":24,"totalSales":3202,"avgPerTable":213, "minPerTable":500, "color":"#ffeaa7","textColor":"#6c4f00"},
        "Seating": {"soldTables":3,"totalTables":31,"totalSales":240,  "avgPerTable":80,  "minPerTable":200, "color":"#dfe6e9","textColor":"#2d3436"}
      },
      "tableDetail":[{"table":"404","tier":"Prestige","sales":4522,"checks":1,"minPerTable":3000},{"table":"307","tier":"Diamond","sales":2966,"checks":1,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":2865,"checks":1,"minPerTable":2000},{"table":"408","tier":"Diamond","sales":2569,"checks":1,"minPerTable":2000},{"table":"409","tier":"Diamond","sales":2109,"checks":1,"minPerTable":2000},{"table":"302","tier":"Gold","sales":1500,"checks":1,"minPerTable":1000},{"table":"304","tier":"Gold","sales":1135,"checks":1,"minPerTable":1000},{"table":"308","tier":"Gold","sales":1130,"checks":1,"minPerTable":1000},{"table":"403","tier":"Prestige","sales":1105,"checks":1,"minPerTable":3000},{"table":"301","tier":"Gold","sales":1100,"checks":1,"minPerTable":1000},{"table":"303","tier":"Gold","sales":1044,"checks":1,"minPerTable":1000},{"table":"407","tier":"Diamond","sales":1027,"checks":1,"minPerTable":2000},{"table":"305","tier":"Diamond","sales":764,"checks":1,"minPerTable":2000},{"table":"10A","tier":"Booths","sales":379,"checks":4,"minPerTable":500},{"table":"9A","tier":"Booths","sales":375,"checks":6,"minPerTable":500},{"table":"8A","tier":"Booths","sales":329,"checks":5,"minPerTable":500},{"table":"12A","tier":"Booths","sales":180,"checks":1,"minPerTable":500},{"table":"5A","tier":"Booths","sales":170,"checks":1,"minPerTable":500},{"table":"S7","tier":"Seating","sales":116,"checks":3,"minPerTable":200},{"table":"S6","tier":"Seating","sales":100,"checks":1,"minPerTable":200},{"table":"4A","tier":"Booths","sales":98,"checks":1,"minPerTable":500},{"table":"3","tier":"Booths","sales":88,"checks":3,"minPerTable":500},{"table":"10","tier":"Booths","sales":63,"checks":2,"minPerTable":500},{"table":"11","tier":"Booths","sales":48,"checks":2,"minPerTable":500},{"table":"2A","tier":"Booths","sales":25,"checks":1,"minPerTable":500},{"table":"S8","tier":"Seating","sales":24,"checks":1,"minPerTable":200},{"table":"7A","tier":"Booths","sales":23,"checks":1,"minPerTable":500}]
    },
    {
      "date":"2026-07-04","label":"Saturday, Jul 4",
      "dj":"ONOMA","fee":1000,
      "bsActual":34180,"bsMin":45000,
      "tablesActual":31,"tablesBudget":18,
      "tiers":{
        "Diamond": {"soldTables":4,"totalTables":9, "totalSales":18089,"avgPerTable":4522,"minPerTable":2000,"color":"#b9f2ff","textColor":"#0a4a6e"},
        "Prestige":{"soldTables":1,"totalTables":2, "totalSales":2821, "avgPerTable":2821,"minPerTable":3000,"color":"#e8d5ff","textColor":"#4a0080"},
        "Gold":    {"soldTables":4,"totalTables":8, "totalSales":5746, "avgPerTable":1436,"minPerTable":1000,"color":"#fff3cd","textColor":"#7d5a00"},
        "Booths":  {"soldTables":15,"totalTables":24,"totalSales":2142,"avgPerTable":142, "minPerTable":500, "color":"#ffeaa7","textColor":"#6c4f00"},
        "Seating": {"soldTables":7,"totalTables":31,"totalSales":762,  "avgPerTable":108, "minPerTable":200, "color":"#dfe6e9","textColor":"#2d3436"}
      },
      "tableDetail":[{"table":"408","tier":"Diamond","sales":7826,"checks":1,"minPerTable":2000},{"table":"306","tier":"Diamond","sales":4808,"checks":1,"minPerTable":2000},{"table":"406","tier":"Diamond","sales":3697,"checks":1,"minPerTable":2000},{"table":"407","tier":"Diamond","sales":3334,"checks":1,"minPerTable":2000},{"table":"404","tier":"Prestige","sales":2821,"checks":1,"minPerTable":3000},{"table":"305","tier":"Diamond","sales":2121,"checks":1,"minPerTable":2000},{"table":"304","tier":"Gold","sales":1583,"checks":1,"minPerTable":1000},{"table":"410","tier":"Gold","sales":1561,"checks":1,"minPerTable":1000},{"table":"301","tier":"Gold","sales":1419,"checks":1,"minPerTable":1000},{"table":"308","tier":"Gold","sales":1183,"checks":1,"minPerTable":1000},{"table":"3","tier":"Booths","sales":285,"checks":5,"minPerTable":500},{"table":"10A","tier":"Booths","sales":254,"checks":4,"minPerTable":500},{"table":"S7","tier":"Seating","sales":189,"checks":5,"minPerTable":200},{"table":"9A","tier":"Booths","sales":185,"checks":5,"minPerTable":500},{"table":"8A","tier":"Booths","sales":176,"checks":4,"minPerTable":500},{"table":"S5","tier":"Seating","sales":148,"checks":2,"minPerTable":200},{"table":"6A","tier":"Booths","sales":131,"checks":3,"minPerTable":500},{"table":"S8","tier":"Seating","sales":125,"checks":2,"minPerTable":200},{"table":"S16","tier":"Seating","sales":113,"checks":1,"minPerTable":200},{"table":"3A","tier":"Booths","sales":106,"checks":3,"minPerTable":500},{"table":"10","tier":"Booths","sales":96,"checks":3,"minPerTable":500},{"table":"S9","tier":"Seating","sales":94,"checks":1,"minPerTable":200},{"table":"1","tier":"Booths","sales":88,"checks":1,"minPerTable":500},{"table":"2A","tier":"Booths","sales":82,"checks":2,"minPerTable":500},{"table":"7A","tier":"Booths","sales":81,"checks":1,"minPerTable":500},{"table":"S6","tier":"Seating","sales":69,"checks":2,"minPerTable":200},{"table":"5A","tier":"Booths","sales":48,"checks":2,"minPerTable":500},{"table":"12","tier":"Booths","sales":36,"checks":1,"minPerTable":500},{"table":"S3","tier":"Seating","sales":24,"checks":1,"minPerTable":200}]
    }
  ]
}
];

/* backward-compat alias for any legacy references */
var VIP_DATA = VIP_VENUES[0];

var TIER_COLORS = {
  Diamond:"#b9f2ff",Prestige:"#e8d5ff",Platinum:"#e8e8e8",
  Gold:"#fff3cd",Riverwalk:"#d4edda",Cabana:"#ffeaa7",Deck:"#dfe6e9",
  Lounge:"#d4edda",Booths:"#ffeaa7",Seating:"#dfe6e9"
};
var TIER_TEXT = {
  Diamond:"#0a4a6e",Prestige:"#4a0080",Platinum:"#2d2d2d",
  Gold:"#7d5a00",Riverwalk:"#155724",Cabana:"#6c4f00",Deck:"#2d3436",
  Lounge:"#155724",Booths:"#6c4f00",Seating:"#2d3436"
};
var TIER_ORDER = ['Grand','Premier','Signature','Select','Reserve','Diamond','Prestige','Platinum','Gold','Riverwalk','Cabana','Deck','Lounge','Booths','Seating'];
/* Completed-week Toast tier actuals. Kept separate from per-show FourVenues
   pacing because Toast is the final source of truth for sold tables and sales. */
var VIP_WEEK_TIER_ACTUALS = {
  '2026-W30|Casa Neos Beach Club': {
    source:'Toast actual \u00b7 Jul 20\u201326',
    tiers:{
      Diamond:{soldTables:3,totalTables:3,totalSales:26471,avgPerTable:8824,minPerTable:4000},
      Prestige:{soldTables:2,totalTables:2,totalSales:1838,avgPerTable:919,minPerTable:3500},
      Platinum:{soldTables:12,totalTables:15,totalSales:54785,avgPerTable:4565,minPerTable:2000},
      Gold:{soldTables:4,totalTables:5,totalSales:4604,avgPerTable:1151,minPerTable:1500},
      Riverwalk:{soldTables:0,totalTables:5,totalSales:0,avgPerTable:0,minPerTable:1000}
    }
  },
  '2026-W31|Casa Neos Beach Club': {
    source:'Toast actual \u00b7 Jul 27\u2013Aug 2',
    tiers:{
      Diamond:{soldTables:3,totalTables:3,totalSales:26269,avgPerTable:8756,minPerTable:4000},
      Prestige:{soldTables:2,totalTables:2,totalSales:14415,avgPerTable:7208,minPerTable:3500},
      Platinum:{soldTables:15,totalTables:15,totalSales:57734,avgPerTable:3849,minPerTable:2000},
      Gold:{soldTables:5,totalTables:5,totalSales:13628,avgPerTable:2726,minPerTable:1500},
      Riverwalk:{soldTables:4,totalTables:5,totalSales:7020,avgPerTable:1755,minPerTable:1000}
    }
  },
  '2026-W34|Casa Neos Lounge': {
    source:'Toast actual \u00b7 Excel methodology \u00b7 Aug 17\u201323',
    tiers:{
      Diamond:{soldTables:6,totalTables:6,totalSales:21634,avgPerTable:3606,minPerTable:2000},
      Platinum:{soldTables:6,totalTables:10,totalSales:14909,avgPerTable:2485,minPerTable:1500},
      Gold:{soldTables:4,totalTables:4,totalSales:4479,avgPerTable:1120,minPerTable:1000}
    }
  },
  '2026-W34|MILA Lounge': {
    source:'Toast actual \u00b7 Excel methodology \u00b7 Aug 17\u201323',
    tiers:{
      Diamond:{soldTables:7,totalTables:9,totalSales:25008,avgPerTable:3573,minPerTable:2000},
      Prestige:{soldTables:2,totalTables:2,totalSales:7022,avgPerTable:3511,minPerTable:3000},
      Gold:{soldTables:7,totalTables:8,totalSales:12516,avgPerTable:1788,minPerTable:1000}
    }
  }
};
function _vipAllocateWeeklyTiers(shows, weekly){
  var out=(shows||[]).map(function(sh){
    var row={};
    Object.keys(sh).forEach(function(k){ row[k]=sh[k]; });
    row.tiers={};
    row._tierDataAvailable=true;
    row._tierAllocated=true;
    return row;
  });
  if(!out.length||!weekly||!weekly.tiers) return out;
  var totalTables=out.reduce(function(s,sh){return s+(+sh.tablesActual||0);},0);
  var totalBs=out.reduce(function(s,sh){return s+(+sh.bsActual||0);},0);
  Object.keys(weekly.tiers).forEach(function(tname){
    var wt=weekly.tiers[tname], sold=+wt.soldTables||0, sales=+wt.totalSales||0;
    var allocations=[], used=0;
    out.forEach(function(sh,i){
      var raw=totalTables?sold*((+sh.tablesActual||0)/totalTables):sold/out.length;
      var base=Math.floor(raw);
      allocations.push({i:i,n:base,rem:raw-base});
      used+=base;
    });
    allocations.sort(function(a,b){return b.rem-a.rem;});
    for(var left=sold-used, ai=0;left>0;left--,ai++) allocations[ai%allocations.length].n++;
    allocations.sort(function(a,b){return a.i-b.i;});
    /* Sales follow sold tables — never put dollars on a 0-sold show/tier. */
    var soldWeight=allocations.reduce(function(s,a){ return s+a.n; },0) || 1;
    var bsWeight=allocations.reduce(function(s,a){
      return s+(a.n>0?(+out[a.i].bsActual||0):0);
    },0);
    var salesUsed=0, withSold=[];
    allocations.forEach(function(a){ if(a.n>0) withSold.push(a); });
    out.forEach(function(sh,i){
      var n=allocations[i].n;
      var part=0;
      if(n>0 && sales>0){
        var last=withSold.length && withSold[withSold.length-1].i===i;
        if(last) part=sales-salesUsed;
        else if(bsWeight>0) part=Math.round(sales*((+sh.bsActual||0)/bsWeight));
        else part=Math.round(sales*(n/soldWeight));
        if(part<0) part=0;
        salesUsed+=part;
      }
      sh.tiers[tname]={
        soldTables:n,totalTables:+wt.totalTables||0,totalSales:part,
        avgPerTable:n?Math.round(part/n):0,minPerTable:+wt.minPerTable||0,
        color:wt.color||TIER_COLORS[tname]||'#eee',
        textColor:wt.textColor||TIER_TEXT[tname]||'#333'
      };
    });
  });
  return out;
}

function $kv(v){ if(v==null||v==='') return '\u2014'; return '$'+(Math.round(v)).toLocaleString(); }

var _vipActiveVenue = 0;
var _vipWeekOffset = 0; // 0=last week, 1=2 weeks ago, 2=3 weeks ago

function _fmtVar(v){
  if(v===0) return '<span style="color:var(--ink3)">\u2014</span>';
  return '<span class="'+(v>0?'beat':'miss')+'">'+(v>0?'+':'')+$kv(v)+'</span>';
}
function _fmtVarN(v){
  if(v===0) return '<span style="color:var(--ink3)">\u2014</span>';
  return '<span class="'+(v>0?'beat':'miss')+'">'+(v>0?'+':'')+v+'</span>';
}
function _fmtROI(bs,fee){
  if(!fee) return '\u2014';
  return (bs/fee).toFixed(1)+'x';
}
var _TARGET_BG = 'background:#FFF2CC;color:#7D5A00;font-weight:700';
function _vipFillTone(v){
  if(v==null || v===0) return '';
  return v>0?'beat':'miss';
}
function _vipVarPlain(v){
  if(v==null || v===0) return '\u2014';
  return (v>0?'+':'')+$kv(v);
}
function _vipTdFill(inner, tone, extraCls){
  var cls=(extraCls||'')+(tone?(' vip-fill-'+tone):'');
  return '<td'+(cls?' class="'+cls.trim()+'"':'')+'>'+inner+'</td>';
}
function _vipRoiToneCls(roiCls){
  if(roiCls==='hit') return 'beat';
  if(roiCls==='near') return 'near';
  if(roiCls==='low') return 'miss';
  return '';
}
function _vipVenueBlockHd(sectionLabel, venue, sub){
  return '<div class="vip-perf-hd vip-venue-hd">'
    +'<div class="vip-venue-hd-main">'
    +'<span class="vip-venue-name">'+venue+'</span>'
    +(sectionLabel?'<span class="vip-venue-sec">'+sectionLabel+'</span>':'')
    +'</div>'
    +(sub?'<span class="vip-venue-sub">'+sub+'</span>':'')
    +'</div>';
}

function _venueShortName(v){
  if(!v) return '';
  if(/Beach Club/i.test(v)) return 'Casa Neos BC';
  if(/Casa Neos Lounge/i.test(v)) return 'Casa Neos Lounge';
  if(/MILA/i.test(v)) return 'MILA Lounge';
  return v;
}
function _dowShortFromLabel(label){
  if(!label) return '';
  var m=String(label).match(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/i);
  return m?m[1]:'';
}
function _tierWins(sh){
  var wins=[], soft=[];
  Object.keys(sh.tiers||{}).forEach(function(t){
    var x=sh.tiers[t]; if(!x||!(x.soldTables>0)) return;
    if(x.avgPerTable>=x.minPerTable) wins.push(t); else soft.push(t);
  });
  return {wins:wins, soft:soft};
}
/* ---- Weekly Flash narrative helpers ---- */
function _flashShowRoi(s){
  if(s.roiActual!=null && !isNaN(+s.roiActual)) return Math.round(+s.roiActual*10)/10;
  var fee=+(s.fee||0);
  if(fee>0 && s.bsActual!=null) return Math.round(s.bsActual/fee*10)/10;
  return null;
}
function _flashShowRoiTarget(s){
  if(s.roiTarget!=null && +s.roiTarget>0) return Math.round(+s.roiTarget*10)/10;
  var fee=+(s.fee||0);
  if(fee>0 && s.bsMin>0) return Math.round(s.bsMin/fee*10)/10;
  return null;
}
function _flashShowTone(s){
  return (typeof perfTone==='function')
    ? perfTone(s.bsActual, s.bsMin, s.fee, s.roiActual, s.roiTarget)
    : (s.bsMin>0 && s.bsActual>=s.bsMin ? 'hit' : 'low');
}
function _flashShowBeat(s){ return _flashShowTone(s)==='hit'; }
function _flashShowNear(s){ return _flashShowTone(s)==='near'; }
function _flashAvgPerTable(s){
  if(!s.tablesActual || s.tablesActual<=0) return null;
  return Math.round((s.bsActual||0)/s.tablesActual);
}
function _flashMinAvgPerTable(s){
  if(!s.tablesBudget || !s.bsMin) return null;
  return Math.round(s.bsMin/s.tablesBudget);
}
function _flashPricingHealthy(s){
  var apt=_flashAvgPerTable(s), min=_flashMinAvgPerTable(s);
  if(apt!=null && min!=null) return apt>=min;
  var tw=_tierWins(s);
  if(!tw.wins.length && !tw.soft.length) return null;
  return tw.soft.length===0;
}
function _flashVenueDisplayName(venue, shows){
  var base=_venueShortName(venue);
  if(/Beach Club/i.test(venue) && (shows||[]).some(function(s){
    return typeof isCnbcSummerFloor==='function' && isCnbcSummerFloor(s.date);
  })) return 'Casa Neos BC / Rooftop';
  return base;
}
function _flashDayListText(shows){
  var days=(shows||[]).map(_dowShortFromLabel).filter(Boolean);
  if(!days.length) return '';
  if(days.length===1) return days[0];
  if(days.length===2) return days[0]+' and '+days[1];
  return days.slice(0,-1).join(', ')+' through '+days[days.length-1];
}
function _flashWeekMon(shows){
  var dates=(shows||[]).map(function(s){ return s.date; }).filter(Boolean).sort();
  return dates.length ? dates[0] : '';
}
function _flashPick(seed, variants){
  var list=variants||[];
  if(!list.length) return '';
  var s=String(seed||'0'), h=0, i;
  for(i=0;i<s.length;i++) h=((h<<5)-h)+s.charCodeAt(i)|0;
  return list[Math.abs(h)%list.length];
}
function _flashFill(tpl, map){
  return String(tpl||'').replace(/\{([a-zA-Z0-9_]+)\}/g, function(_, k){
    return (map && map[k]!=null)?String(map[k]):'';
  });
}
/* Same week and venue always pick the same wording. A new week, or the next venue, picks another. */
function _flashSay(seed, templates, map){
  return _flashFill(_flashPick(seed, templates), map||{});
}
function _flashOrdinal(n){
  var words=['','first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
  if(n>0 && n<words.length) return words[n];
  var mod10=n%10, mod100=n%100;
  if(mod10===1 && mod100!==11) return n+'st';
  if(mod10===2 && mod100!==12) return n+'nd';
  if(mod10===3 && mod100!==13) return n+'rd';
  return n+'th';
}
/* First Friday on/after Aug 1 — party weekends at the Rooftop (excludes Aug 1–2 soft open when Aug 1 is Sat/Sun). */
function _flashRooftopPartyStart(weekMon){
  var y=+String(weekMon||'').slice(0,4);
  if(!y) return '';
  var d=new Date(Date.UTC(y,7,1));
  var add=(5-d.getUTCDay()+7)%7;
  d.setUTCDate(d.getUTCDate()+add);
  return d.toISOString().slice(0,10);
}
function _flashRooftopWeekendIndex(venue, weekMon){
  if(!/Beach Club/i.test(venue) || !weekMon) return 0;
  var seasonStart=_flashRooftopPartyStart(weekMon);
  var wks={};
  if(typeof SCHED!=='undefined'){
    SCHED.forEach(function(r){
      if((r.v||r.venue)!==venue || !r.d || r._s==='empty') return;
      if(typeof isCnbcSummerFloor!=='function' || !isCnbcSummerFloor(r.d)) return;
      if(seasonStart && r.d<seasonStart) return;
      if(r.d>=weekMon) return;
      var dow=new Date(r.d+'T12:00:00Z').getUTCDay();
      if(dow!==5 && dow!==6 && dow!==0) return;
      wks[getISOWeek(new Date(r.d+'T12:00:00Z'))]=true;
    });
  }
  return Object.keys(wks).length+1;
}
function _flashTierAggregate(shows, mode, venue){
  /* mode: 'allBeat' = tiers beating min every night sold; 'anyBeat' = tiers with any wins */
  var excl=(typeof _vipExcludedTiers==='function' && venue)?_vipExcludedTiers(venue):[];
  var tierN={}, tierBeat={};
  (shows||[]).forEach(function(sh){
    Object.keys(sh.tiers||{}).forEach(function(t){
      if(excl.indexOf(t)>=0) return;
      var x=sh.tiers[t]; if(!x||!(x.soldTables>0)) return;
      tierN[t]=(tierN[t]||0)+1;
      if(x.avgPerTable>=x.minPerTable) tierBeat[t]=(tierBeat[t]||0)+1;
    });
  });
  if(mode==='allBeat') return Object.keys(tierN).filter(function(t){ return tierBeat[t]===tierN[t]; });
  return Object.keys(tierBeat).filter(function(t){ return tierBeat[t]>0; });
}
function _flashCancelSentence(venue, shows){
  if(typeof SCHED==='undefined') return '';
  var found=[];
  (shows||[]).forEach(function(sh){
    var note=String(sh.note||'');
    if(/cancel|replac|substitut|swap/i.test(note)){
      var m=note.match(/cancel(?:led|lation)?[^.]*?(?:replac(?:ed|ement)?|with|by)\s+([^,.]+)/i)
        || note.match(/replac(?:ed|ement)?[^.]*?(?:with|by)\s+([^,.]+)/i);
      if(m) found.push({orig:sh.dj||'the scheduled artist', repl:m[1].trim(), note:note});
    }
    var rows=(typeof SCHED!=='undefined'?SCHED:[]).filter(function(r){
      return (r.v||r.venue)===venue && r.d===sh.date;
    });
    rows.forEach(function(r){
      var note=String(r.note||'');
      if(!/cancel|replac|substitut|swap/i.test(note)) return;
      var m=note.match(/cancel(?:led|lation)?[^.]*?(?:replac(?:ed|ement)?|with|by)\s+([^,.]+)/i)
        || note.match(/replac(?:ed|ement)?[^.]*?(?:with|by)\s+([^,.]+)/i);
      if(m) found.push({orig:r.dj||'the scheduled artist', repl:m[1].trim(), note:note});
      else if(/cancel/i.test(note) && rows.length>1){
        rows.forEach(function(r2){
          if(r2!==r && r2.dj && r.dj && r2.dj!==r.dj)
            found.push({orig:r.dj, repl:r2.dj, note:note});
        });
      }
    });
    /* same-date pair: one row cancelled/TBD note, another is replacement */
    if(rows.length>=2){
      var cancelled=rows.filter(function(r){ return /cancel|withdraw|drop/i.test(String(r.note||'')) || r._s==='cancel'; });
      var active=rows.filter(function(r){ return r.dj && cancelled.indexOf(r)<0 && r._s!=='empty'; });
      cancelled.forEach(function(r){
        active.forEach(function(r2){
          if(r.dj && r2.dj && r.dj!==r2.dj)
            found.push({orig:r.dj, repl:r2.dj, note:r.note||''});
        });
      });
    }
  });
  if(!found.length) return '';
  var f=found[0];
  return ' It is also important to note that '+f.orig+'\'s scheduled performance was cancelled and replaced by '+f.repl+', which materially impacted the weekend\'s overall performance and should be considered when evaluating these results.';
}
function _flashPtdTail(venue, asOfDate, name, opts){
  opts=opts||{};
  if(typeof fiscalInfoForDate!=='function' || typeof _vipRoiCompletionStats!=='function') return '';
  var info=fiscalInfoForDate(asOfDate);
  var cur=_vipRoiCompletionStats(venue, info.year, info.monthIndex, asOfDate);
  if(!cur.measured) return '';
  var monthName=(typeof MN_SH!=='undefined'?MN_SH[info.monthIndex]:('P'+(info.monthIndex+1)));
  var pct=cur.pct!=null?cur.pct:null;
  var pctBit=(pct!=null?pct+'%':'—');
  var countBit=cur.beats+' of '+cur.measured+' performance'+(cur.measured===1?'':'s');
  var seed=venue+'|'+asOfDate+'|ptd';
  var opener;
  if(opts.volumeChallenge){
    opener=_flashPick(seed, [
      'Overall, volume remains '+name+'\'s critical challenge, with '+monthName+' now at only '+pctBit+' ROI completion ('+countBit+')',
      'Stepping back, '+monthName+' sits at just '+pctBit+' ROI completion ('+countBit+') — volume is still the binding constraint for '+name,
      'Zooming out, '+name+' is at '+pctBit+' ROI completion in '+monthName+' ('+countBit+'), underscoring that sell-through — not pricing — is the bottleneck',
      'Month-to-date, '+monthName+' is tracking at '+pctBit+' ROI completion ('+countBit+'), with table demand still the limiting factor for '+name
    ]);
  } else {
    opener=_flashPick(seed, [
      'Overall, '+monthName+' stands at '+pctBit+' ROI completion ('+countBit+')',
      'For context, '+monthName+' is at '+pctBit+' ROI completion ('+countBit+')',
      'Month-to-date, '+name+' sits at '+pctBit+' ROI completion in '+monthName+' ('+countBit+')',
      'Pulling back to the period, '+monthName+' is '+pctBit+' ROI complete ('+countBit+')'
    ]);
  }
  if(info.monthIndex>0){
    var priorEnd=fiscalPeriodRange(info.year, info.monthIndex-1).to;
    var prior=_vipRoiCompletionStats(venue, info.year, info.monthIndex-1, priorEnd);
    if(prior.measured && prior.pct!=null && pct!=null){
      var priorName=(typeof MN_SH!=='undefined'?MN_SH[info.monthIndex-1]:('P'+info.monthIndex));
      if(pct<prior.pct-5) opener+=_flashPick(seed+'|down', [
        ', a significant deterioration from '+priorName+'\'s already soft '+prior.pct+'%',
        ' — well below '+priorName+'\'s '+prior.pct+'%',
        ', down sharply versus '+priorName+' ('+prior.pct+'%)'
      ]);
      else if(pct>prior.pct+5) opener+=_flashPick(seed+'|up', [
        ', an improvement from '+priorName+'\'s '+prior.pct+'%',
        ' — ahead of '+priorName+'\'s '+prior.pct+'%',
        ', a step up from '+priorName+' ('+prior.pct+'%)'
      ]);
      else opener+=_flashPick(seed+'|flat', [
        ', compared with '+priorName+'\'s '+prior.pct+'%',
        ' — roughly in line with '+priorName+'\'s '+prior.pct+'%',
        ', similar to '+priorName+' ('+prior.pct+'%)'
      ]);
    }
  }
  return opener+'.';
}
function _flashMoney(n, signed){
  if(n==null || !isFinite(+n)) return '\u2014';
  var v=Math.round(+n), a=Math.abs(v);
  var sign=v<0?'-':(signed&&v>0?'+':'');
  if(a>=1000000) return sign+'$'+(a/1000000).toFixed(2)+'M';
  if(a>=10000){
    var k=a/1000;
    var ks=(Math.abs(k-Math.round(k))<0.05)?String(Math.round(k)):k.toFixed(1);
    return sign+'$'+ks+'K';
  }
  if(a>=1000) return sign+'$'+(a/1000).toFixed(1).replace(/\.0$/,'')+'K';
  return sign+'$'+a.toLocaleString();
}
function _flashPctChg(now, then){
  if(!(then>0) || now==null || !isFinite(+now)) return null;
  return (now-then)/then*100;
}
function _flashChgTxt(p){
  if(p==null || !isFinite(p)) return '';
  var r=Math.round(p*10)/10;
  var s=(Math.abs(r-Math.round(r))<0.05)?String(Math.round(r)):r.toFixed(1);
  return (r>0?'+':'')+s+'%';
}
function _flashRoiX(n){
  if(n==null || !isFinite(+n)) return null;
  return (Math.round(+n*10)/10).toFixed(1);
}
function _flashDjPretty(s){
  var n=String(s||'').replace(/\s+/g,' ').trim();
  if(!n) return '';
  n=n.replace(/[A-Za-z][A-Za-z']*/g, function(w){
    if(w.length>1 && w===w.toUpperCase()) return w.charAt(0)+w.slice(1).toLowerCase();
    return w;
  });
  return (n.split(/\s+b2b\s+|\s*\/\s*|\s+\+\s+/i)[0]||n).trim();
}
function _flashPoss(name){
  return /s$/i.test(name)?(name+"'"):(name+"'s");
}
function _flashJoin(parts){
  var a=(parts||[]).filter(Boolean);
  if(a.length<=2) return a.join(' and ');
  return a.slice(0,-1).join(', ')+', and '+a[a.length-1];
}
function _flashDaySpan(dates){
  var uniq=[];
  (dates||[]).slice().sort().forEach(function(dt){
    var n=_flashDayName(dt);
    if(n && uniq.indexOf(n)<0) uniq.push(n);
  });
  if(uniq.length<=2) return uniq.join(' and ');
  return uniq[0]+' to '+uniq[uniq.length-1];
}
function _flashDayName(date){
  var d=new Date(String(date||'')+'T12:00:00Z');
  if(isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US',{weekday:'long', timeZone:'UTC'});
}
function _flashShiftDay(date, days){
  var d=new Date(String(date)+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
function _flashTierTitle(t){
  var s=String(t||'');
  if(!s) return '';
  return s.charAt(0).toUpperCase()+s.slice(1).toLowerCase();
}
/** One past night from the calendar, else the 2025 performance file. */
function _flashHistNight(venue, date){
  var rows=(typeof SCHED!=='undefined'?SCHED:[]);
  for(var i=0;i<rows.length;i++){
    var r=rows[i];
    if(!r||r._s==='empty'||(r.v||r.venue)!==venue||r.d!==date) continue;
    if(r.bs_a==null || !(+r.bs_a>0)) continue;
    var fee=+(r.fee||r.cost||0)||0;
    var tgt=(typeof showTargets==='function')?showTargets(r):null;
    var min=tgt&&tgt.bs_m!=null?+tgt.bs_m:null;
    return {date:date, dj:r.dj, bs:+r.bs_a, fee:fee, min:min, roi:fee>0?+r.bs_a/fee:null};
  }
  var db=(typeof FV_PERF_DB!=='undefined'&&Array.isArray(FV_PERF_DB))?FV_PERF_DB:[];
  for(var j=0;j<db.length;j++){
    var x=db[j];
    if(!x||x.venue!==venue||x.date!==date||!(+x.finalBs>0)) continue;
    var f=+(x.fee||0)||0;
    return {date:date, dj:x.dj, bs:+x.finalBs, fee:f, min:null, roi:f>0?+x.finalBs/f:null};
  }
  return null;
}
function _flashVenueRecap(d){
  var shows=((d&&d.shows)||[]).filter(function(s){ return s && s.date && s.bsActual!=null && (+s.bsMin>0 || +s.bsActual>0); });
  if(!shows.length || !d.venue) return '';
  var name=d.venue;
  var measured=shows.filter(function(s){ return +s.bsMin>0; });
  var beat=measured.filter(function(s){ return +s.bsActual>=+s.bsMin; });
  var miss=measured.filter(function(s){ return +s.bsActual<+s.bsMin; });
  var bs=shows.reduce(function(s,sh){ return s+(+sh.bsActual||0); },0);
  var min=measured.reduce(function(s,sh){ return s+(+sh.bsMin||0); },0);
  var fee=shows.reduce(function(s,sh){ return s+(+sh.fee||0); },0);
  var tblA=shows.reduce(function(s,sh){ return s+(+sh.tablesActual||0); },0);
  var tblB=shows.reduce(function(s,sh){ return s+(+sh.tablesBudget||0); },0);
  var weekMon=_flashWeekMon(shows);
  var excl=(typeof _vipExcludedTiers==='function')?_vipExcludedTiers(name):['Cabana','Deck','Other'];
  var seed=(d.weekKey||weekMon||'')+'|'+name;
  var roiParen='';
  if(measured.length && measured.length<=4){
    var bits=beat.map(function(s){
      var a=_flashRoiX(_flashShowRoi(s)), t=_flashRoiX(_flashShowRoiTarget(s));
      return (a&&t&&a!==t)?(_flashDjPretty(s.dj)+' '+a+'x vs '+t+'x'):'';
    }).filter(Boolean);
    if(bits.length) roiParen=' ('+bits.join(', ')+')';
  }
  function _isSkipMilaWed(vName, dt){
    return vName==='MILA Lounge' && dt && new Date(dt+'T12:00:00Z').getUTCDay()===3;
  }
  var tableBit=tblB>0?_flashSay(seed+'|tables', [
    ' and {a} of {b} tables sold',
    ', and {a} of {b} tables were sold',
    ', with {a} of {b} tables sold'
  ], {a:String(tblA), b:String(tblB)}):'';
  var open=_flashSay(seed+'|open', [
    '{name}: Last week {beat} of {n} {show} beat {their} ROI target{roi}, with BS of {bs} vs a {min} minimum ({delta}){tables}.',
    '{name}: {beat} of {n} {show} cleared the ROI target last week{roi}, with BS of {bs} against a {min} minimum ({delta}){tables}.',
    '{name}: ROI was {beat} for {n} last week{roi}. BS landed at {bs} versus a {min} minimum ({delta}){tables}.',
    '{name}: The ROI target was beaten on {beat} of {n} {show} last week{roi}. Bottle sales were {bs}, against a {min} minimum ({delta}){tables}.'
  ], {
    name:name, beat:String(beat.length), n:String(measured.length),
    show:measured.length===1?'show':'shows', their:measured.length===1?'its':'their',
    roi:roiParen, bs:_flashMoney(bs), min:_flashMoney(min),
    delta:_flashMoney(bs-min, true), tables:tableBit
  });

  var sentences=[open];
  var namedMiss=miss.filter(function(s){ return !_isSkipMilaWed(name, s.date); });
  if(namedMiss.length){
    var missBits=namedMiss.map(function(s){
      var ra=_flashRoiX(_flashShowRoi(s)), rt=_flashRoiX(_flashShowRoiTarget(s));
      var det=[];
      if(ra&&rt) det.push(ra+'x vs '+rt+'x');
      if(+s.bsMin>0) det.push(_flashMoney(s.bsActual)+' vs '+_flashMoney(s.bsMin)+' min');
      return _flashDjPretty(s.dj)+(det.length?' ('+det.join(', ')+')':'');
    });
    sentences.push('Missed target: '+missBits.join(', ')+'.');
  }

  /* Records against every earlier week and night on the calendar. */
  var priorWeeks={}, priorNights=[];
  (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
    if(!r||r._s==='empty'||(r.v||r.venue)!==name||!r.d||!(+r.bs_a>0)) return;
    if(weekMon && r.d>=weekMon) return;
    var wk=(typeof getISOWeek==='function')?getISOWeek(new Date(r.d+'T12:00:00Z')):r.d;
    if(!priorWeeks[wk]) priorWeeks[wk]={bs:0, mon:r.d};
    priorWeeks[wk].bs+=+r.bs_a;
    if(r.d<priorWeeks[wk].mon) priorWeeks[wk].mon=r.d;
    priorNights.push({dj:r.dj, bs:+r.bs_a, date:r.d, fee:+(r.fee||r.cost||0)||0});
  });
  var weeks=Object.keys(priorWeeks).map(function(k){ return priorWeeks[k]; }).sort(function(a,b){ return b.bs-a.bs; });
  if(weeks.length && bs>0){
    var higher=weeks.filter(function(w){ return w.bs>bs+500; });
    function longDate(iso){ return new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{month:'long', day:'numeric', timeZone:'UTC'}); }
    if(!higher.length){
      sentences.push(_flashSay(seed+'|bestwk', [
        'It is the best week in the calendar (previous high {prev}).',
        'This is the highest week on the calendar, above the previous high of {prev}.',
        'No earlier week is higher. The previous high was {prev}.'
      ], {prev:_flashMoney(weeks[0].bs)}));
    } else if(higher.length===1){
      sentences.push(_flashPick(seed+'|second', [
        'It is the second-best week in the calendar.',
        'Only one week on the calendar has come in higher.',
        'This is the second-highest week on record.'
      ]));
    } else {
      var since=higher.map(function(w){ return w.mon; }).sort().pop();
      var lastLower=null;
      weeks.forEach(function(w){ if(w.bs<=bs+500 && (!lastLower||w.mon>lastLower)) lastLower=w.mon; });
      if(lastLower && lastLower<=_flashShiftDay(weekMon,-28) && bs<weeks[0].bs*0.55){
        sentences.push(_flashSay(seed+'|lowwk', [
          'It is the lowest BS week since the week of {date}.',
          'Bottle sales have not been this low since the week of {date}.',
          'This is the softest week since the week of {date}.'
        ], {date:longDate(lastLower)}));
      }
    }
  }
  var ranked=shows.slice().sort(function(a,b){ return (+b.bsActual||0)-(+a.bsActual||0); });
  var recordNights=ranked.filter(function(s){
    return priorNights.every(function(n){ return n.bs<=(+s.bsActual||0)+1; });
  });
  if(recordNights.length>=2){
    sentences.push(_flashSay(seed+'|twonights', [
      '{a} ({bsA}) and {b} ({bsB}) are the two best nights on record.',
      'The two best nights on record are {a} ({bsA}) and {b} ({bsB}).',
      '{a} at {bsA} and {b} at {bsB} are the strongest two nights the calendar has.'
    ], {
      a:_flashDjPretty(recordNights[0].dj), bsA:_flashMoney(recordNights[0].bsActual),
      b:_flashDjPretty(recordNights[1].dj), bsB:_flashMoney(recordNights[1].bsActual)
    }));
  } else if(recordNights.length===1){
    sentences.push(_flashSay(seed+'|onenight', [
      '{poss} {bs} is the best night on record{where}.',
      'The best night on record is {dj} at {bs}{where}.',
      '{poss} {bs} is the highest night posted{where}.'
    ], {
      poss:_flashPoss(_flashDjPretty(recordNights[0].dj)),
      dj:_flashDjPretty(recordNights[0].dj),
      bs:_flashMoney(recordNights[0].bsActual),
      where:/Lounge/i.test(name)?' at the Lounge':''
    }));
  }
  var roiBest=shows.filter(function(s){
    var roi=_flashShowRoi(s);
    if(!(roi>0)) return false;
    return priorNights.every(function(n){ return !(n.fee>0) || (n.bs/n.fee)<=roi+0.05; });
  }).sort(function(a,b){ return (_flashShowRoi(b)||0)-(_flashShowRoi(a)||0); })[0];
  if(roiBest && _flashShowRoi(roiBest)>=5){
    var lastHigher=null;
    priorNights.forEach(function(n){
      if(!(n.fee>0)) return;
      if(n.bs/n.fee>_flashShowRoi(roiBest)+0.05 && (!lastHigher||n.date>lastHigher)) lastHigher=n.date;
    });
    var roiSince=lastHigher?(' since '+new Date(lastHigher+'T12:00:00Z').toLocaleDateString('en-US',{month:'long', day:'numeric', timeZone:'UTC'})):' on record';
    sentences.push(_flashSay(seed+'|roi', [
      '{poss} {x}x is the highest ROI{since}.',
      '{poss} {x}x is the best return{since}.',
      'The highest ROI{since} is {poss} {x}x.'
    ], {poss:_flashPoss(_flashDjPretty(roiBest.dj)), x:_flashRoiX(_flashShowRoi(roiBest)), since:roiSince}));
  }

  /* Same weekday last year (52 weeks earlier). */
  var yBs=0, yFee=0, yBeat=0, yN=0, yAny=false;
  var nightCmp=[];
  var nightTpl=_flashPick(seed+'|night', [
    "{poss} {day} was {pct} vs 2025 ({now} vs {then})",
    "{day} with {dj} was {pct} versus 2025 ({now} vs {then})",
    "{dj} on {day} finished {pct} against 2025 ({now} vs {then})"
  ]);
  shows.forEach(function(s){
    var prev=_flashHistNight(name, _flashShiftDay(s.date, -364));
    if(!prev) return;
    yAny=true; yBs+=prev.bs; yFee+=prev.fee||0;
    if(prev.min!=null){ yN++; if(prev.bs>=prev.min) yBeat++; }
    var ch=_flashPctChg(+s.bsActual||0, prev.bs);
    if(ch!=null && Math.abs(ch)>=15 && !_isSkipMilaWed(name, s.date)) nightCmp.push(_flashFill(nightTpl, {
      poss:_flashPoss(_flashDjPretty(s.dj)), dj:_flashDjPretty(s.dj), day:_flashDayName(s.date),
      pct:_flashChgTxt(ch), now:_flashMoney(s.bsActual), then:_flashMoney(prev.bs)
    }));
  });
  if(!yAny){
    sentences.push(_flashPick(seed+'|noyoy', [
      'There is no 2025 comparison, as the venue did not operate then.',
      'There is no year-ago comparison, because the venue did not operate in 2025.',
      '2025 is not available as a comparison. The venue was not open.'
    ]));
  } else {
    var ratioClause='';
    if(fee>0 && yFee>0 && bs>0 && yBs>0){
      var rNow=fee/bs*100, rThen=yFee/yBs*100;
      var verb=rNow<=rThen
        ? _flashPick(seed+'|rverb', ['improved to','came down to','tightened to'])
        : _flashPick(seed+'|rverb', ['moved to','rose to','widened to']);
      ratioClause=_flashSay(seed+'|ratio', [
        ', while the DJ cost ratio {verb} {now}% from {then}%',
        '. The DJ cost ratio {verb} {now}% from {then}%',
        ', and the DJ cost ratio {verb} {now}%, from {then}% a year ago'
      ], {verb:verb, now:rNow.toFixed(1), then:rThen.toFixed(1)});
    }
    sentences.push(_flashSay(seed+'|yoy', [
      'BS is {pct} vs 2025 ({then}){ratio}.',
      'Against 2025, BS is {pct} ({then}){ratio}.',
      'Year over year, bottle sales are {pct} ({then}){ratio}.'
    ], {pct:_flashChgTxt(_flashPctChg(bs, yBs)), then:_flashMoney(yBs), ratio:ratioClause}));
    if(yN>0 && measured.length){
      var nowPct=Math.round(beat.length/measured.length*100);
      var thenPct=Math.round(yBeat/yN*100);
      sentences.push(nowPct===thenPct
        ? _flashSay(seed+'|beatflat', [
            'The ROI beat rate is unchanged at {pct}%.',
            'The hit rate is the same as 2025, at {pct}%.',
            'Wins against the ROI target are flat year over year, still {pct}%.'
          ], {pct:String(nowPct)})
        : _flashSay(seed+'|beat', [
            'The ROI beat rate is {now}% vs {then}%.',
            'Shows beat the ROI target {now}% of the time, against {then}% in 2025.',
            'The share of shows over target is {now}%, compared with {then}% last year.'
          ], {now:String(nowPct), then:String(thenPct)}));
    }
    if(nightCmp.length) sentences.push(_flashJoin(nightCmp.slice(0,4))+'.');
  }

  /* Pricing vs volume, from the tiers that count toward VIP. */
  var tier={};
  shows.forEach(function(sh){
    Object.keys(sh.tiers||{}).forEach(function(t){
      if(excl.indexOf(t)>=0) return;
      var x=sh.tiers[t]; if(!x) return;
      if(!tier[t]) tier[t]={sold:0, sales:0, min:+x.minPerTable||0, nights:0, softN:0};
      var sold=+x.soldTables||0, sales=+x.totalSales||+x.sales||0;
      if(sold>0){ tier[t].sold+=sold; tier[t].sales+=sales; tier[t].nights++; if((sales/sold)<(+x.minPerTable||0)) tier[t].softN++; }
    });
  });
  var soft=[], healthy=[];
  Object.keys(tier).forEach(function(t){
    var x=tier[t];
    if(!(x.sold>0) || !(x.min>0)) return;
    var avg=x.sales/x.sold;
    var bit=_flashTierTitle(t)+' '+_flashMoney(avg)+' vs a '+_flashMoney(x.min)+' minimum';
    /* A few hundred dollars under a five-figure minimum is not the gap. */
    if(avg<x.min*0.85) soft.push({t:t, bit:bit, all:x.softN===x.nights}); else healthy.push(bit);
  });
  var thin=shows.filter(function(s){ return !_isSkipMilaWed(name, s.date) && +s.tablesBudget>=8 && (+s.tablesActual||0)/(+s.tablesBudget)<0.4; });
  var gapNights=thin.slice();
  ((d&&d.shows)||[]).forEach(function(s){
    if(!s||!s.date||_isSkipMilaWed(name, s.date)||+s.tablesBudget<8||+s.tablesActual>0||+s.bsActual>0) return;
    if(gapNights.some(function(g){ return g.date===s.date; })) return;
    gapNights.push(s);
  });
  gapNights.sort(function(a,b){ return String(a.date).localeCompare(String(b.date)); });
  var goodNights=shows.filter(function(s){ return +s.tablesBudget>0 && !gapNights.some(function(g){ return g.date===s.date; }); });
  var allDark=gapNights.length && gapNights.every(function(s){ return !(+s.tablesActual>0); });
  function nightsPhrase(n){
    if(n===1) return 'on that night';
    if(n===2) return 'on both nights';
    if(n===3) return 'on all three nights';
    return 'on all '+n+' nights';
  }
  if(soft.length===1 && healthy.length && !gapNights.length){
    var oneRest=soft[0].bit.replace(_flashTierTitle(soft[0].t)+' ','')+(soft[0].all?(' '+nightsPhrase(shows.length)):'');
    sentences.push(_flashSay(seed+'|price1', [
      'The only gap is pricing: the {tier} tier averaged {rest}.',
      'Pricing is the only miss. The {tier} tier averaged {rest}.',
      'The room sold. The miss is price: the {tier} tier averaged {rest}.'
    ], {tier:_flashTierTitle(soft[0].t), rest:oneRest}));
  } else if(soft.length>1 && healthy.length && !gapNights.length){
    var priceBits=soft.map(function(s){ return 'the '+_flashTierTitle(s.t)+' tier averaged '+s.bit.replace(_flashTierTitle(s.t)+' ',''); });
    var allNights=soft.every(function(s){ return s.all; });
    var tail='';
    if(allNights){
      tail=(shows.length===2)?(', '+nightsPhrase(shows.length)):(', '+(soft.length===2?'both':'each')+' '+nightsPhrase(shows.length));
    }
    sentences.push(_flashSay(seed+'|pricen', [
      'The gap is pricing: {bits}{tail}.',
      'Price is the shortfall: {bits}{tail}.',
      'The tables were not the issue. Pricing was: {bits}{tail}.'
    ], {bits:_flashJoin(priceBits), tail:tail}));
  } else if(soft.length && !healthy.length && gapNights.length){
    var bothBits=soft.map(function(s){ return s.bit; }).slice(0,4).join(', ');
    sentences.push(_flashSay(seed+'|both', [
      'This is both volume and pricing: average spend per table was below minimum in every tier ({bits}).',
      'It missed on tables and on spend. Every tier finished under its minimum ({bits}).',
      'Volume and price both came up short. Every tier was below minimum ({bits}).'
    ], {bits:bothBits}));
  } else if(soft.length && !healthy.length){
    var priceOnly=soft.map(function(s){ return s.bit; }).slice(0,4).join(', ');
    sentences.push(_flashSay(seed+'|priceall', [
      'This is mainly pricing: average spend per table was below minimum in every tier ({bits}).',
      'The shortfall is price. Every tier finished under its minimum ({bits}).',
      'Spend, more than tables, is the miss. Every tier was below minimum ({bits}).'
    ], {bits:priceOnly}));
  } else if(!soft.length && healthy.length && allDark && goodNights.length){
    var goodA=goodNights.reduce(function(s,sh){ return s+(+sh.tablesActual||0); },0);
    var goodB=goodNights.reduce(function(s,sh){ return s+(+sh.tablesBudget||0); },0);
    var gapA=gapNights.reduce(function(s,sh){ return s+(+sh.tablesActual||0); },0);
    var gapB=gapNights.reduce(function(s,sh){ return s+(+sh.tablesBudget||0); },0);
    sentences.push(_flashSay(seed+'|dark', [
      '{good} sold {ga} of {gb} tables, with spend above minimum in every tier, and the gap is {gap} ({da} of {db} tables).',
      '{good} carried the week, {ga} of {gb} tables, and every tier spent above minimum. The hole is {gap}, at {da} of {db} tables.',
      'From {good}, {ga} of {gb} tables sold and every tier cleared its minimum. {gap} is the gap ({da} of {db} tables).'
    ], {
      good:_flashDaySpan(goodNights.map(function(s){ return s.date; })),
      gap:_flashDaySpan(gapNights.map(function(s){ return s.date; })),
      ga:String(goodA), gb:String(goodB), da:String(gapA), db:String(gapB)
    }));
  } else if(!soft.length && healthy.length && gapNights.length){
    var thinTbl=gapNights.reduce(function(s,sh){ return s+(+sh.tablesActual||0); },0);
    var thinB=gapNights.reduce(function(s,sh){ return s+(+sh.tablesBudget||0); },0);
    sentences.push(_flashSay(seed+'|vol', [
      'The {only}volume gap was {days} ({a} of {b} tables).',
      '{days} {was} where the room was light ({a} of {b} tables).',
      'Tables were the miss{onlyOn} ({a} of {b}).'
    ], {
      only:gapNights.length===1?'only ':'',
      days:_flashDaySpan(gapNights.map(function(s){ return s.date; })),
      was:gapNights.length===1?'is':'are',
      onlyOn:gapNights.length===1?(', and only on '+_flashDaySpan(gapNights.map(function(s){ return s.date; }))):(' on '+_flashDaySpan(gapNights.map(function(s){ return s.date; }))),
      a:String(thinTbl), b:String(thinB)
    }));
  } else if(!soft.length && healthy.length && tblB>0 && tblA/tblB>=0.7){
    sentences.push(_flashSay(seed+'|healthy', [
      'Average spend per table was above minimum in every tier ({bits}).',
      'Every tier spent above its minimum ({bits}).',
      'Pricing held: every tier cleared its minimum ({bits}).'
    ], {bits:healthy.slice(0,4).join(', ')}));
  } else if(soft.length===1 && gapNights.length){
    sentences.push(_flashSay(seed+'|volprice', [
      'This is mainly volume, with one pricing gap in {tier}.',
      'The miss is mostly tables, with {tier} the one tier under its minimum.',
      'Volume is the gap, and {tier} is the only pricing miss.'
    ], {tier:_flashTierTitle(soft[0].t)}));
  }

  var mtd=_flashMtdLine(name, shows.reduce(function(m,s){ return (!m||s.date>m)?s.date:m; }, ''));
  return sentences.join(' ')+(mtd?('\n\n'+mtd):'');
}
function _flashMtdLine(venue, asOf){
  if(!venue||!asOf||typeof fiscalInfoForDate!=='function') return '';
  var info=fiscalInfoForDate(asOf);
  var period=fiscalPeriodRange(info.year, info.monthIndex);
  function roll(year, from, to){
    var beats=0, n=0, bs=0, any=false;
    (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
      if(!r||r._s==='empty'||(r.v||r.venue)!==venue||!r.d||r.d<from||r.d>to) return;
      if(r.bs_a==null) return;
      any=true; bs+=+r.bs_a||0;
      var tgt=(typeof showTargets==='function')?showTargets(r):null;
      if(tgt&&tgt.bs_m!=null&&+tgt.bs_m>0){ n++; if(+r.bs_a>=+tgt.bs_m) beats++; }
    });
    if(!any && year){
      (typeof FV_PERF_DB!=='undefined'&&Array.isArray(FV_PERF_DB)?FV_PERF_DB:[]).forEach(function(x){
        if(!x||x.venue!==venue||!x.date||x.date<from||x.date>to||!(+x.finalBs>0)) return;
        any=true; bs+=+x.finalBs;
      });
    }
    return {beats:beats, n:n, bs:bs, any:any};
  }
  var cur=roll(info.year, period.from, asOf<period.to?asOf:period.to);
  if(!cur.any) return '';
  var elapsed=Math.round((new Date(asOf+'T12:00:00Z')-new Date(period.from+'T12:00:00Z'))/86400000);
  var prevP=fiscalPeriodRange(info.year-1, info.monthIndex);
  var prevTo=_flashShiftDay(prevP.from, Math.max(0, elapsed));
  if(prevTo>prevP.to) prevTo=prevP.to;
  var prev=roll(info.year-1, prevP.from, prevTo);
  var mtdSeed=venue+'|'+asOf;
  var core='';
  if(cur.n){
    var verb=_flashPick(mtdSeed+'|mtdv', cur.beats===1
      ? ['beat target','cleared target','was over target']
      : ['beat target','cleared target','were over target']);
    var vs=prev.n?_flashSay(mtdSeed+'|mtdvs', [
      ' vs {p}% in 2025',
      ', against {p}% in 2025',
      ' compared with {p}% last year'
    ], {p:String(Math.round(prev.beats/prev.n*100))}):'';
    core=cur.beats+' of '+cur.n+' shows '+verb+' ('+Math.round(cur.beats/cur.n*100)+'%'+vs+'), and BS is '+_flashMoney(cur.bs);
  } else core='BS is '+_flashMoney(cur.bs);
  if(prev.any && prev.bs>0) core+=' ('+_flashChgTxt(_flashPctChg(cur.bs, prev.bs))+' vs 2025)';
  return _flashSay(mtdSeed+'|mtd', [
    'MTD: {core}.',
    'Month to date: {core}.',
    'For the month so far, {core}.'
  ], {core:core});
}
function _generateVenueFlashParagraph(d){
  return _flashVenueRecap(d);
}
function _generateVenueFlashParagraphLegacy(d){
  var shows=(d&&d.shows)||[];
  if(!shows.length) return '';
  var name=_flashVenueDisplayName(d.venue, shows);
  var beat=shows.filter(_flashShowBeat);
  var near=shows.filter(function(s){ return !_flashShowBeat(s)&&_flashShowNear(s); });
  var miss=shows.filter(function(s){ return !_flashShowBeat(s)&&!_flashShowNear(s); });
  var n=shows.length;
  var beatPct=Math.round(beat.length/n*100);
  var weekMon=_flashWeekMon(shows);
  var asOfDate=shows.reduce(function(m,s){ return (!m||s.date>m)?s.date:m; }, '');
  var seed=(d.weekKey||weekMon||'')+'|'+d.venue;
  var parts=[];

  /* ---- Opening: ROI completion headline ---- */
  var withTbl=shows.filter(function(s){ return s.tablesBudget>0; });
  var tblNums=withTbl.map(function(s){ return s.tablesActual||0; });
  var minTbl=tblNums.length?Math.min.apply(null,tblNums):0;
  var maxTbl=tblNums.length?Math.max.apply(null,tblNums):0;
  var tblBudget=withTbl.length?withTbl[0].tablesBudget:0;
  var avgFill=withTbl.length?withTbl.reduce(function(s,sh){ return s+((sh.tablesActual||0)/(sh.tablesBudget||1)); },0)/withTbl.length:0;
  var isRooftop=/Beach Club/i.test(d.venue) && shows.some(function(s){ return typeof isCnbcSummerFloor==='function' && isCnbcSummerFloor(s.date); });
  var roofWk=isRooftop?_flashRooftopWeekendIndex(d.venue, weekMon):0;
  var perfWord=n===1?'performance':'performances';
  var ratioPhrase=_flashPick(seed+'|ratio', [
    'DJ Bottle Service Ratio targets',
    'bottle-service ROI targets',
    'DJ BS ratio targets',
    'ROI / bottle-service targets'
  ]);

  if(beat.length===n){
    var topTiers=_flashTierAggregate(shows,'allBeat',d.venue);
    var led=beat.slice().sort(function(a,b){ return (b.bsActual||0)-(a.bsActual||0); });
    var ledNames=led.slice(0,2).map(function(s){ return s.dj; }).filter(Boolean);
    if(avgFill>=0.65 && topTiers.length>=2){
      var ledBit=ledNames.length?(', led by an exceptional '+ledNames[0]+' performance'+(ledNames[1]?' and another strong showing from '+ledNames[1]:'')+'.'):'.';
      parts.push(_flashPick(seed+'|winStrong', [
        name+' delivered an outstanding week, with all '+n+' '+perfWord+' exceeding '+ratioPhrase+ledBit,
        name+' had a clean sweep — every performance cleared '+ratioPhrase+ledBit,
        'A full beat week for '+name+': all '+n+' '+perfWord+' cleared '+ratioPhrase+ledBit
      ]));
    } else {
      parts.push(_flashPick(seed+'|win', [
        name+' delivered a strong week, with every performance exceeding '+ratioPhrase+', resulting in 100% ROI completion.',
        name+' went 100% on ROI this week — all '+n+' '+perfWord+' cleared '+ratioPhrase+'.',
        name+' posted a complete beat week against '+ratioPhrase+' (100% ROI completion).'
      ]));
    }
  } else if(beat.length===0){
    if(isRooftop && roofWk>=1 && n<=3){
      var roofOrd=_flashOrdinal(roofWk);
      parts.push(_flashPick(seed+'|roof0', [
        'The '+roofOrd+' weekend since switching the party to the Rooftop stayed below ROI expectations, with all '+n+' '+perfWord+' missing '+ratioPhrase+' (0% ROI completion).',
        'Only the '+roofOrd+' weekend of the Rooftop party era — and already a miss: all '+n+' '+perfWord+' finished below '+ratioPhrase+', for 0% ROI completion.',
        'Weekend '+roofWk+' on the Rooftop (counting from the party switch) did not clear ROI hurdles — all '+n+' '+perfWord+' missed '+ratioPhrase+' (0% ROI completion).',
        'In the '+roofOrd+' weekend of parties at the Rooftop, '+name+' remained under water on ROI, with every one of the '+n+' '+perfWord+' missing '+ratioPhrase+'.'
      ]));
    } else if(minTbl<=2 || avgFill<0.35){
      parts.push(_flashPick(seed+'|missWeak', [
        name+' delivered a very challenging week, with all '+n+' '+perfWord+' missing '+ratioPhrase+', resulting in 0% ROI completion.',
        name+' had a rough week — none of the '+n+' '+perfWord+' cleared '+ratioPhrase+' (0% ROI completion).',
        'A full miss week for '+name+': all '+n+' '+perfWord+' finished below '+ratioPhrase+'.'
      ]));
    } else {
      parts.push(_flashPick(seed+'|miss', [
        name+' continued to face significant ROI challenges, with all '+n+' '+perfWord+' finishing below '+ratioPhrase+', resulting in 0% ROI completion.',
        name+' again finished the week without an ROI beat — all '+n+' '+perfWord+' missed '+ratioPhrase+'.',
        'ROI stayed elusive at '+name+', as every one of the '+n+' '+perfWord+' landed below '+ratioPhrase+' (0% ROI completion).'
      ]));
    }
  } else {
    var ranked=shows.slice().sort(function(a,b){
      var fa=a.tablesBudget?((a.tablesActual||0)/a.tablesBudget):0;
      var fb=b.tablesBudget?((b.tablesActual||0)/b.tablesBudget):0;
      return fb-fa;
    });
    var standNight=ranked[0];
    var standDay=_dowShortFromLabel(standNight&&standNight.label);
    if(beat.length===1 && n>=2 && standNight && _flashShowBeat(standNight) && standDay){
      parts.push(_flashPick(seed+'|oneStand', [
        name+' showed a meaningful improvement on '+standDay+', but the overall week remained under pressure, with only '+beat[0].dj+' exceeding the '+ratioPhrase.replace(/targets$/,'target')+', resulting in '+beatPct+'% ROI completion.',
        standDay+' was the bright spot for '+name+' ('+beat[0].dj+'), yet the week still landed at '+beatPct+'% ROI completion with the other night(s) under target.',
        name+' got one clear beat — '+beat[0].dj+' on '+standDay+' — but finished at only '+beatPct+'% ROI completion for the week.'
      ]));
    } else if(beat.length===1 && miss.length===1 && n===2){
      parts.push(_flashPick(seed+'|polar', [
        name+' experienced a highly polarized week, with '+beat[0].dj+' delivering an exceptional ROI performance that significantly exceeded '+ratioPhrase+', while '+miss[0].dj+' fell well below expectations, resulting in '+beatPct+'% ROI completion for the weekend.',
        'A tale of two nights at '+name+': '+beat[0].dj+' crushed '+ratioPhrase+', while '+miss[0].dj+' missed badly — '+beatPct+'% ROI completion overall.',
        name+' split sharply — '+beat[0].dj+' beat targets handily; '+miss[0].dj+' did not — leaving the weekend at '+beatPct+'% ROI completion.'
      ]));
    } else if(beat.length<=2 && miss.length>=1){
      var beatBits=beat.map(function(s){
        var sig=s.bsActual>(s.bsMin||0)*1.15;
        return s.dj+(sig?' significantly exceeding':' exceeding')+' targets';
      }).join(', while ');
      var missBits=miss.map(function(s){
        return s.dj+' fell '+(s.bsActual<(s.bsMin||0)*0.5?'well ':'')+'below expectations';
      }).join(' and ');
      parts.push(_flashPick(seed+'|split', [
        name+' delivered a split weekend, with '+beatBits+(missBits?', while '+missBits:'')+', resulting in '+beatPct+'% ROI completion.',
        name+' finished mixed at '+beatPct+'% ROI completion — '+beatBits+(missBits?', while '+missBits:'')+'.',
        'Results were uneven at '+name+' ('+beatPct+'% ROI completion): '+beatBits+(missBits?'; '+missBits:'')+'.'
      ]));
    } else {
      parts.push(_flashPick(seed+'|mixed', [
        name+' delivered a mixed week, with '+beat.length+' of '+n+' '+perfWord+' exceeding '+ratioPhrase+', resulting in '+beatPct+'% ROI completion.',
        name+' went '+beat.length+' for '+n+' against '+ratioPhrase+' ('+beatPct+'% ROI completion).',
        'A partial beat week for '+name+': '+beat.length+'/'+n+' '+perfWord+' cleared targets ('+beatPct+'% ROI completion).'
      ]));
    }
  }

  /* ---- Table volume narrative ---- */
  if(withTbl.length && tblBudget){
    var weakSorted=withTbl.slice().sort(function(a,b){
      return ((a.tablesActual||0)/(a.tablesBudget||1))-((b.tablesActual||0)/(b.tablesBudget||1));
    });
    var weak=weakSorted[0], strong=weakSorted[weakSorted.length-1];
    if(beat.length===n && minTbl>=Math.ceil(tblBudget*0.6)){
      var tiers=_flashTierAggregate(shows,'allBeat',d.venue);
      var tierBit=!tiers.length?'.'
        :(' and exceptional pricing across '+tiers.slice(0,3).join(', ')+' tier'+(tiers.length>1?'s':'')+', both of which materially exceeded target average spend.');
      parts.push(_flashPick(seed+'|volWin', [
        'Results were driven by significantly improved table volume ('+minTbl+'\u2013'+maxTbl+'/'+tblBudget+' sold)'+tierBit,
        'Table sell-through was the story ('+minTbl+'\u2013'+maxTbl+' of '+tblBudget+')'+tierBit,
        'Strong fills ('+minTbl+'\u2013'+maxTbl+'/'+tblBudget+') powered the week'+tierBit
      ]));
    } else if(beat.length===0 && maxTbl<tblBudget*0.5){
      var volSent=_flashPick(seed+'|volMiss', [
        'The primary issue was extremely weak table demand, with only '+minTbl+'\u2013'+maxTbl+' of '+tblBudget+' tables sold nightly',
        'Sell-through was the bottleneck — just '+minTbl+'\u2013'+maxTbl+' of '+tblBudget+' tables moved each night',
        'Table demand stayed thin at '+minTbl+'\u2013'+maxTbl+'/'+tblBudget+' sold',
        'Coverage never got off the ground: only '+minTbl+'\u2013'+maxTbl+' of '+tblBudget+' tables sold nightly'
      ]);
      var wDay=_dowShortFromLabel(weak.label);
      if(wDay && (weak.tablesActual||0)<=2) volSent+='; '+wDay+' was particularly concerning with just '+(weak.tablesActual||0)+' table'+((weak.tablesActual||0)===1?'':'s')+' sold';
      else if(wDay && (weak.tablesActual||0)<maxTbl) volSent+=_flashPick(seed+'|softDay', [
        '; '+wDay+' was particularly soft with only '+(weak.tablesActual||0)+' of '+tblBudget+' tables sold',
        '; '+wDay+' lagged furthest at '+(weak.tablesActual||0)+'/'+tblBudget,
        ', and '+wDay+' was the softest print ('+(weak.tablesActual||0)+' of '+tblBudget+')'
      ]);
      if(strong && strong!==weak && (strong.tablesActual||0)>minTbl)
        volSent+=_flashPick(seed+'|evenStrong', [
          ', while even '+(_dowShortFromLabel(strong.label)||'the strongest night')+'\'s '+(strong.tablesActual||0)+'-table performance was insufficient to reach the required bottle service level',
          ' — even '+(_dowShortFromLabel(strong.label)||'the better night')+' at '+(strong.tablesActual||0)+' tables could not clear the BS bar',
          '; '+(_dowShortFromLabel(strong.label)||'the best night')+'\'s '+(strong.tablesActual||0)+' tables still left bottle service short of target'
        ]);
      parts.push(volSent+'.');
    } else if(beat.length>0 && beat.length<n && strong && (strong.tablesActual||0)/strong.tablesBudget>=0.7){
      var sDay=_dowShortFromLabel(strong.label)||'The strongest night';
      var roiA=_flashShowRoi(strong), roiT=_flashShowRoiTarget(strong);
      parts.push(_flashPick(seed+'|standVol', [
        sDay+' clearly stood out, with '+(strong.tablesActual||0)+' of '+strong.tablesBudget+' tables sold'
          +(strong.bsMin?', bottle service '+(strong.bsActual>=strong.bsMin?'exceeding minimum ('+$kv(strong.bsActual||0)+' vs. '+$kv(strong.bsMin)+')':'at '+$kv(strong.bsActual||0)+' versus a '+$kv(strong.bsMin)+' minimum'):'')
          +(roiA!=null&&roiT!=null?', and a '+roiA+' ratio vs. '+roiT+' target':'')+'.',
        sDay+' carried the week on volume ('+(strong.tablesActual||0)+'/'+strong.tablesBudget+')'
          +(roiA!=null&&roiT!=null?', posting '+roiA+' vs. a '+roiT+' ROI target':'')+'.'
      ]));
      var softNights=withTbl.filter(function(s){ return s!==strong && ((s.tablesActual||0)/(s.tablesBudget||1))<0.5; });
      if(softNights.length){
        var softDays=softNights.map(_dowShortFromLabel).filter(Boolean);
        if(softDays.length) parts.push(_flashPick(seed+'|softContrast', [
          'By contrast, '+_flashDayListText(softNights)+' suffered from insufficient table volume, with only '+minTbl+'\u2013'+Math.max.apply(null,softNights.map(function(s){return s.tablesActual||0;}))+' tables sold.',
          _flashDayListText(softNights)+' could not match that pace — only '+minTbl+'\u2013'+Math.max.apply(null,softNights.map(function(s){return s.tablesActual||0;}))+' tables sold.',
          'The other night(s) ('+_flashDayListText(softNights)+') stayed light on fills.'
        ]));
      }
    } else if(beat.length===0 && withTbl.length<=3){
      var fills=withTbl.map(function(s){ return (s.tablesActual||0)+'/'+s.tablesBudget; });
      parts.push(_flashPick(seed+'|volLow', [
        'Table volume remained low at just '+fills.join(' and ')+' tables sold.',
        'Fills stayed muted ('+fills.join(', ')+').',
        'Coverage never recovered — '+fills.join(' and ')+' tables sold.'
      ]));
    } else if(beat.length>0 && beat.length<n && miss.length){
      var bShow=beat.slice().sort(function(a,b){ return (b.tablesActual||0)-(a.tablesActual||0); })[0];
      var mShow=miss.slice().sort(function(a,b){ return (a.tablesActual||0)-(b.tablesActual||0); })[0];
      if(bShow&&mShow&&bShow.tablesBudget){
        var contrast=_flashPick(seed+'|contrast', [
          'The contrast was driven almost entirely by table demand and premium-tier monetization: '+mShow.dj+' sold only '+(mShow.tablesActual||0)+' of '+mShow.tablesBudget+' tables, while '+bShow.dj+' sold '+(bShow.tablesActual||0)+' of '+bShow.tablesBudget,
          'Demand told the story: '+mShow.dj+' at '+(mShow.tablesActual||0)+'/'+mShow.tablesBudget+' vs. '+bShow.dj+' at '+(bShow.tablesActual||0)+'/'+bShow.tablesBudget,
          mShow.dj+' under-filled ('+(mShow.tablesActual||0)+'/'+mShow.tablesBudget+') while '+bShow.dj+' found volume ('+(bShow.tablesActual||0)+'/'+bShow.tablesBudget+')'
        ]);
        var bTiers=_flashTierAggregate([bShow],'anyBeat',d.venue);
        if(bTiers.length) contrast+=', with '+bTiers.slice(0,3).join(', ')+' tier'+(bTiers.length>1?'s':'')+' substantially outperforming target pricing';
        parts.push(contrast+'.');
      }
    }
  }

  /* ---- Pricing vs volume ---- */
  var priceOk=shows.filter(function(s){ return _flashPricingHealthy(s)===true; });
  var priceBad=shows.filter(function(s){ return _flashPricingHealthy(s)===false; });
  var priceDays=_flashDayListText(priceOk);
  if(beat.length===0 && priceOk.length>=1 && priceBad.length===0){
    if(priceDays){
      parts.push(_flashPick(seed+'|priceOk', [
        'Average spend per table remained above minimum on '+priceDays+', suggesting that pricing itself was not the core issue\u2014the lack of sell-through prevented healthy ROI conversion.',
        'Where tables did sell on '+priceDays+', average spend cleared minimums — the miss was volume, not check size.',
        'Pricing held on '+priceDays+'; guests who converted spent enough. The gap was how few tables sold.',
        'Spend-per-table looked healthy on '+priceDays+', so the ROI miss traces to thin coverage rather than soft pricing.'
      ]));
    } else {
      parts.push(_flashPick(seed+'|priceOkNoDay', [
        'Average spend per table remained above minimum where tables sold, suggesting pricing was not the core issue\u2014sell-through was.',
        'Check size held up on sold tables; the ROI gap came from how few tables moved.'
      ]));
    }
  } else if(beat.length===0 && priceOk.length && withTbl.length){
    var hiAvg=withTbl.filter(function(s){ var a=_flashAvgPerTable(s); return a!=null && a>=2000; });
    if(hiAvg.length){
      var avgs=hiAvg.map(function(s){ return $kv(_flashAvgPerTable(s)); }).join(' and ');
      parts.push(_flashPick(seed+'|priceHi', [
        'Average spend per table was exceptionally strong at '+avgs+', well above minimums\u2014reinforcing that pricing is not the issue; building demand'+(isRooftop?' at the Rooftop':'')+' remains the key priority.',
        'Guests who sat spent well ('+avgs+' avg)\u2014demand'+(isRooftop?' on the Rooftop':'')+', not pricing, is the lever.',
        'At '+avgs+' average spend, monetization of sold tables was healthy; the priority is filling more of them'+(isRooftop?' at the Rooftop':'')+'.'
      ]));
    }
  } else if(beat.length<n && priceOk.length && priceBad.length===0 && beat.length>0 && priceDays){
    parts.push(_flashPick(seed+'|priceMixed', [
      'Average spend per table exceeded minimum on '+priceDays+', despite softer nights elsewhere.',
      'Pricing stayed above minimum on '+priceDays+' even as other nights lagged.'
    ]));
  }

  /* ---- Close-to-target ROI (near misses) ---- */
  if(near.length && beat.length<n){
    near.sort(function(a,b){
      var ga=(_flashShowRoiTarget(a)||0)-(_flashShowRoi(a)||0);
      var gb=(_flashShowRoiTarget(b)||0)-(_flashShowRoi(b)||0);
      return ga-gb;
    });
    var nearBits=near.map(function(s){
      var ra=_flashShowRoi(s), rt=_flashShowRoiTarget(s);
      return s.dj+' came relatively close to ROI at '+(ra!=null?ra:'—')+' vs. '+(rt!=null?rt:'—')+' target';
    });
    var farMiss=miss.filter(function(s){
      var ra=_flashShowRoi(s), rt=_flashShowRoiTarget(s);
      return ra!=null&&rt!=null&&(rt-ra)>=2;
    });
    if(nearBits.length){
      var farBit=farMiss.length?('; whereas '+farMiss.map(function(s){
        return s.dj+' finished further behind at '+_flashShowRoi(s)+' vs. '+_flashShowRoiTarget(s);
      }).join(', ')):'';
      parts.push(nearBits.join(', ')+farBit+'.');
    }
  }

  /* ---- Tier / trend closing (when PTD tail not used) ---- */
  var cancelBit=_flashCancelSentence(d.venue, shows);
  var ptdBit='';
  var volumeChallenge=/MILA/i.test(d.venue)||(beat.length===0&&avgFill<0.45);
  if(asOfDate && typeof fiscalInfoForDate==='function'){
    var fi=fiscalInfoForDate(asOfDate);
    var weekInPeriod=shows.some(function(s){ return dateInFiscalPeriod(s.date, fi.year, fi.monthIndex); });
    if(weekInPeriod) ptdBit=_flashPtdTail(d.venue, asOfDate, name, {volumeChallenge:volumeChallenge});
  }

  if(!ptdBit){
    if(beat.length===n && avgFill>=0.65){
      parts.push(_flashPick(seed+'|closeWin', [
        'The combination of strong demand and premium-tier monetization translated into one of the venue\'s strongest ROI weeks of the year.',
        'Demand plus solid tier pricing made this one of '+name+'\'s better ROI prints recently.',
        'With both fills and spend cooperating, this lands among the stronger ROI weeks for '+name+'.'
      ]));
    } else if(isRooftop && beat.length===0){
      parts.push(_flashPick(seed+'|closeRoof', [
        'Early Rooftop party weekends still show healthy spend from guests who convert, but not enough table volume to consistently clear ROI.',
        'The Rooftop switch is still young: spend on sold tables looks fine, but coverage is too thin to hit ROI week after week.',
        'Given how recently the party moved upstairs, the pattern so far is strong checks and soft fills — volume has to catch up for ROI to follow.'
      ]));
    } else if(beat.length>0 && beat.length<n && /Beach Club/i.test(d.venue)){
      parts.push(_flashPick(seed+'|closeBc', [
        'The results reinforce that '+_venueShortName(d.venue)+' continues to generate exceptional ROI when table demand materializes, but even strong pricing cannot offset extremely weak volume.',
        'When '+_venueShortName(d.venue)+' fills, ROI responds — this week again showed that soft volume still caps the outcome.'
      ]));
    } else if(beatPct>=50 && beat.length<n){
      parts.push(_flashPick(seed+'|closeMixedHi', [
        'The week reinforces the same underlying trend: when '+name+' generates table volume, pricing is capable of supporting ROI, but inconsistent demand continues to prevent repeatable performance.',
        name+' can clear ROI when demand shows up; consistency of fills remains the open question.'
      ]));
    } else if(beatPct<50 && beat.length>0){
      parts.push(_flashPick(seed+'|closeMixedLo', [
        'The results reinforce that '+name+' delivers strong ROI when demand materializes, but inconsistent table volume prevented repeatable performance this week.',
        name+' still proves the model on stronger nights; weaker fills kept the week from repeating that result.'
      ]));
    } else if(/MILA/i.test(d.venue) && beatPct<60){
      parts.push(_flashPick(seed+'|closeMila', [
        'Volume remains '+name+'\'s critical challenge; pricing held on stronger nights but could not offset weak sell-through.',
        'For '+name+', sell-through is still the swing factor — pricing alone did not carry the week.'
      ]));
    } else if(beat.length===0){
      var anyTier=_flashTierAggregate(shows,'anyBeat',d.venue);
      if(anyTier.length) parts.push(_flashPick(seed+'|closeTier', [
        'While '+anyTier.slice(0,4).join(', ')+' pricing was healthy in places, low table volume prevented meaningful bottle service conversion throughout the week.',
        anyTier.slice(0,3).join('/')+' spend looked fine where tables sold; overall volume still blocked ROI.'
      ]));
      else parts.push(_flashPick(seed+'|closeFlat', [
        'Low table volume and insufficient bottle service conversion drove the weak ROI results.',
        'Thin coverage and soft bottle-service conversion explain the miss.'
      ]));
    }
  } else {
    parts.push(ptdBit);
  }

  if(cancelBit) parts.push(cancelBit.replace(/^\s+/,''));

  return parts.join(' ').replace(/\s+/g,' ').trim();
}
function _generateWeekFlashNarrative(venues){
  var list=(venues||[]).filter(function(v){return v&&v.shows&&v.shows.length;});
  if(!list.length) return '';
  var order=['Casa Neos Beach Club','Casa Neos Lounge','MILA Lounge'];
  list.sort(function(a,b){
    var ia=order.indexOf(a.venue), ib=order.indexOf(b.venue);
    if(ia<0) ia=99; if(ib<0) ib=99;
    return ia-ib;
  });
  var paras=[];
  list.forEach(function(v){
    String(_generateVenueFlashParagraph(v)||'').split(/\n\n/).forEach(function(p){ if(p.trim()) paras.push(p.trim()); });
  });
  if(!paras.length) return '';
  var weekNum=(list[0]&&list[0].weekKey)?((String(list[0].weekKey).match(/W(\d+)/)||[])[1]||''):'';
  var title=weekNum?('Week '+weekNum+' Narrative'):'Week Narrative';
  return '<div class="vip-week-narrative"><div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3);margin-bottom:8px">'+title+'</div>'
    +paras.map(function(p){return '<p>'+p+'</p>';}).join('')
    +'</div>';
}
function _generateInsight(d){
  var shows=d.shows, n=shows.length;
  if(!n) return '';
  var beat=shows.filter(function(s){return s.bsActual>=s.bsMin;}), miss=shows.filter(function(s){return s.bsActual<s.bsMin;});
  var totBS=shows.reduce(function(s,sh){return s+sh.bsActual;},0);
  var totMin=shows.reduce(function(s,sh){return s+sh.bsMin;},0);
  var totTbl=shows.reduce(function(s,sh){return s+(sh.tablesActual||0);},0);
  var totBudget=shows.reduce(function(s,sh){return s+(sh.tablesBudget||0);},0);
  var beatPct=Math.round(beat.length/n*100);
  var avgPerTbl=totTbl?Math.round(totBS/totTbl):0;
  /* sentiment */
  var tone = beatPct>=75?'strong':beatPct>=50?'mixed':beatPct>=25?'weak':'poor';
  var opener = {strong:'A strong week for ',mixed:'A mixed week for ',weak:'A challenging week for ',poor:'A difficult week for '}[tone];
  /* beat/miss artists */
  var beatNames=beat.map(function(s){return s.dj;}).join(' & ');
  var missNames=miss.map(function(s){return s.dj;}).join(' & ');
  /* table volume */
  var tblFillPct = (totTbl&&totBudget) ? Math.round(totTbl/totBudget*100) : null;
  /* build sentence */
  var s = opener+d.venue+'. ';
  if(beat.length===n) s += 'All '+n+' shows exceeded their BS target';
  else if(beat.length===0) s += 'None of the '+n+' shows met their BS target';
  else s += (beatNames?beatNames+' beat':'Beat shows beat')+' target'+(missNames?' while '+missNames+' fell short':'');
  s += ', delivering '+$kv(totBS)+' total bottle service (vs '+$kv(totMin)+' combined min). ';
  if(tblFillPct!=null) s += 'Table volume was '+tblFillPct+'% of budget ('+totTbl+'/'+totBudget+' tables sold), with an avg of '+$kv(avgPerTbl)+' per table. ';
  /* tier insight */
  var tierSetC={};
  shows.forEach(function(sh){Object.keys(sh.tiers).forEach(function(t){
    if(!tierSetC[t])tierSetC[t]={beatN:0,n:0};
    if(sh.tiers[t].soldTables>0){tierSetC[t].n++;if(sh.tiers[t].avgPerTable>=sh.tiers[t].minPerTable)tierSetC[t].beatN++;}
  });});
  var topTiers=Object.keys(tierSetC).filter(function(t){return tierSetC[t].n>0&&tierSetC[t].beatN===tierSetC[t].n;});
  var lowTiers=Object.keys(tierSetC).filter(function(t){return tierSetC[t].n>0&&tierSetC[t].beatN===0;});
  if(topTiers.length) s += topTiers.join(', ')+' tier'+(topTiers.length>1?'s':'')+' consistently hit minimums';
  if(lowTiers.length) s += (topTiers.length?' while ':'')+lowTiers.join(', ')+' remained below target';
  if(topTiers.length||lowTiers.length) s += '.';
  return s;
}

/* -------------------------------------------------------------------
   FORECAST DATA ? pulled from FourVenues via Playwright scrape
   Last refreshed: 2026-07-11
   ------------------------------------------------------------------- */
var FORECAST_DATA = [
  {"venue":"Casa Neos Beach Club","date":"2026-07-18","dj":"VITO (UK)","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-07-19","dj":"KAZ JAMES","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-07-25","dj":"MARIAN","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-07-26","dj":"AMOG","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-01","dj":"","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-02","dj":"","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-08","dj":"","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-09","dj":"NOTRE DAME","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-15","dj":"ARIEL VROMEN","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-16","dj":"DJEFF","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-22","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-23","dj":"MONKEY SAFARI","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Beach Club","date":"2026-08-29","dj":"ONOMA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-18","dj":"ANGELOS","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-22","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-22","dj":"AXEL BECA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-23","dj":"BARON | NO PHONES","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-24","dj":"XINOBI","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-24","dj":"K.O.B.A","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-25","dj":"DARMON","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-29","dj":"AXEL BECA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-29","dj":"AXEL BECA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-30","dj":"SIS","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-31","dj":"NICO DE ANDREA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-07-31","dj":"K.O.B.A","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-01","dj":"AMOG","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-05","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-06","dj":"SUPER FLU","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-07","dj":"JESSICA BRANKKA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-08","dj":"MARCO LYS","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-12","dj":"ONOMA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-13","dj":"TOM & COLLINS","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-14","dj":"NICO BERNARDINI","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-15","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-19","dj":"AXEL BECA","bookedTables":4,"totalTables":73,"totalRevenue":241,"tierSummary":{"Gold":{"sold":0,"soldTables":0,"total":8,"totalTables":8,"sales":0,"totalSales":0,"avgPerTable":0,"minPerTable":1000},"Prestige":{"sold":0,"soldTables":0,"total":2,"totalTables":2,"sales":0,"totalSales":0,"avgPerTable":0,"minPerTable":3000},"Diamond":{"sold":0,"soldTables":0,"total":9,"totalTables":9,"sales":0,"totalSales":0,"avgPerTable":0,"minPerTable":2000},"Booths":{"sold":4,"soldTables":4,"total":24,"totalTables":24,"sales":241,"totalSales":241,"avgPerTable":60,"minPerTable":500},"Seating":{"sold":0,"soldTables":0,"total":30,"totalTables":30,"sales":0,"totalSales":0,"avgPerTable":0,"minPerTable":200}},"hasData":true,"_source":"toast_excel_bs","_period":"2026-W34"},
  {"venue":"MILA Lounge","date":"2026-08-20","dj":"OMRI.","bookedTables":39,"totalTables":73,"totalRevenue":24923,"tierSummary":{"Gold":{"sold":5,"soldTables":5,"total":8,"totalTables":8,"sales":8687,"totalSales":8687,"avgPerTable":1737,"minPerTable":1000},"Prestige":{"sold":1,"soldTables":1,"total":2,"totalTables":2,"sales":3390,"totalSales":3390,"avgPerTable":3390,"minPerTable":3000},"Diamond":{"sold":3,"soldTables":3,"total":9,"totalTables":9,"sales":7071,"totalSales":7071,"avgPerTable":2357,"minPerTable":2000},"Booths":{"sold":22,"soldTables":22,"total":24,"totalTables":24,"sales":5427,"totalSales":5427,"avgPerTable":247,"minPerTable":500},"Seating":{"sold":8,"soldTables":8,"total":30,"totalTables":30,"sales":348,"totalSales":348,"avgPerTable":44,"minPerTable":200}},"hasData":true,"_source":"toast_excel_bs","_period":"2026-W34"},
  {"venue":"MILA Lounge","date":"2026-08-21","dj":"AUGUSTO YEPES","bookedTables":30,"totalTables":73,"totalRevenue":10061,"tierSummary":{"Gold":{"sold":2,"soldTables":2,"total":8,"totalTables":8,"sales":1732,"totalSales":1732,"avgPerTable":866,"minPerTable":1000},"Prestige":{"sold":1,"soldTables":1,"total":2,"totalTables":2,"sales":590,"totalSales":590,"avgPerTable":590,"minPerTable":3000},"Diamond":{"sold":3,"soldTables":3,"total":9,"totalTables":9,"sales":3411,"totalSales":3411,"avgPerTable":1137,"minPerTable":2000},"Booths":{"sold":20,"soldTables":20,"total":24,"totalTables":24,"sales":4086,"totalSales":4086,"avgPerTable":204,"minPerTable":500},"Seating":{"sold":4,"soldTables":4,"total":30,"totalTables":30,"sales":242,"totalSales":242,"avgPerTable":61,"minPerTable":200}},"hasData":true,"_source":"toast_excel_bs","_period":"2026-W34"},
  {"venue":"MILA Lounge","date":"2026-08-22","dj":"AJNA","bookedTables":32,"totalTables":73,"totalRevenue":24320,"tierSummary":{"Gold":{"sold":3,"soldTables":3,"total":8,"totalTables":8,"sales":2097,"totalSales":2097,"avgPerTable":699,"minPerTable":1000},"Prestige":{"sold":1,"soldTables":1,"total":2,"totalTables":2,"sales":3042,"totalSales":3042,"avgPerTable":3042,"minPerTable":3000},"Diamond":{"sold":6,"soldTables":6,"total":9,"totalTables":9,"sales":14526,"totalSales":14526,"avgPerTable":2421,"minPerTable":2000},"Booths":{"sold":19,"soldTables":19,"total":24,"totalTables":24,"sales":4439,"totalSales":4439,"avgPerTable":234,"minPerTable":500},"Seating":{"sold":3,"soldTables":3,"total":30,"totalTables":30,"sales":216,"totalSales":216,"avgPerTable":72,"minPerTable":200}},"hasData":true,"_source":"toast_excel_bs","_period":"2026-W34"},
  {"venue":"MILA Lounge","date":"2026-08-26","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-27","dj":"DIFFER","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-28","dj":"ONOMA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"MILA Lounge","date":"2026-08-29","dj":"DARMON","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-07-18","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-07-19","dj":"AFTERDARK","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-07-23","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-07-24","dj":"Mal?ne Morez","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-07-25","dj":"AMOG","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-07-26","dj":"AFTERDARK","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-07-30","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-07-31","dj":"BHASKAR","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-01","dj":"ONOMA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-02","dj":"AFTERDARK","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-06","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-07","dj":"AMOG","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-08","dj":"KIKO FRANCO","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-09","dj":"AFTERDARK","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-13","dj":"ONOMA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-14","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-15","dj":"DARMON","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-16","dj":"AFTERDARK","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-20","dj":"BARUT","bookedTables":3,"totalTables":44,"totalRevenue":405,"tierSummary":{"Diamond":{"sold":1,"soldTables":1,"total":6,"totalTables":6,"sales":235,"totalSales":235,"avgPerTable":235,"minPerTable":2000},"Platinum":{"sold":1,"soldTables":1,"total":10,"totalTables":10,"sales":78,"totalSales":78,"avgPerTable":78,"minPerTable":1500},"Gold":{"sold":1,"soldTables":1,"total":4,"totalTables":4,"sales":92,"totalSales":92,"avgPerTable":92,"minPerTable":1000},"Lounge":{"sold":0,"soldTables":0,"total":24,"totalTables":24,"sales":0,"totalSales":0,"avgPerTable":0,"minPerTable":500}},"hasData":true,"_source":"toast_excel_bs","_period":"2026-W34"},
  {"venue":"Casa Neos Lounge","date":"2026-08-21","dj":"ONOMA","bookedTables":17,"totalTables":44,"totalRevenue":23035,"tierSummary":{"Diamond":{"sold":5,"soldTables":5,"total":6,"totalTables":6,"sales":11295,"totalSales":11295,"avgPerTable":2259,"minPerTable":2000},"Platinum":{"sold":4,"soldTables":4,"total":10,"totalTables":10,"sales":9021,"totalSales":9021,"avgPerTable":2255,"minPerTable":1500},"Gold":{"sold":2,"soldTables":2,"total":4,"totalTables":4,"sales":44,"totalSales":44,"avgPerTable":22,"minPerTable":1000},"Lounge":{"sold":6,"soldTables":6,"total":24,"totalTables":24,"sales":2675,"totalSales":2675,"avgPerTable":446,"minPerTable":500}},"hasData":true,"_source":"toast_excel_bs","_period":"2026-W34"},
  {"venue":"Casa Neos Lounge","date":"2026-08-22","dj":"ROCKIN MOROCCIN","bookedTables":14,"totalTables":44,"totalRevenue":14990,"tierSummary":{"Diamond":{"sold":3,"soldTables":3,"total":6,"totalTables":6,"sales":3692,"totalSales":3692,"avgPerTable":1231,"minPerTable":2000},"Platinum":{"sold":3,"soldTables":3,"total":10,"totalTables":10,"sales":3886,"totalSales":3886,"avgPerTable":1295,"minPerTable":1500},"Gold":{"sold":3,"soldTables":3,"total":4,"totalTables":4,"sales":4343,"totalSales":4343,"avgPerTable":1448,"minPerTable":1000},"Lounge":{"sold":5,"soldTables":5,"total":24,"totalTables":24,"sales":3069,"totalSales":3069,"avgPerTable":614,"minPerTable":500}},"hasData":true,"_source":"toast_excel_bs","_period":"2026-W34"},
  {"venue":"Casa Neos Lounge","date":"2026-08-23","dj":"AFTERDARK","bookedTables":7,"totalTables":44,"totalRevenue":8336,"tierSummary":{"Diamond":{"sold":5,"soldTables":5,"total":6,"totalTables":6,"sales":6412,"totalSales":6412,"avgPerTable":1282,"minPerTable":2000},"Platinum":{"sold":2,"soldTables":2,"total":10,"totalTables":10,"sales":1924,"totalSales":1924,"avgPerTable":962,"minPerTable":1500},"Gold":{"sold":0,"soldTables":0,"total":4,"totalTables":4,"sales":0,"totalSales":0,"avgPerTable":0,"minPerTable":1000},"Lounge":{"sold":0,"soldTables":0,"total":24,"totalTables":24,"sales":0,"totalSales":0,"avgPerTable":0,"minPerTable":500}},"hasData":true,"_source":"toast_excel_bs","_period":"2026-W34"},
  {"venue":"Casa Neos Lounge","date":"2026-08-27","dj":"ONOMA","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-28","dj":"BARUT","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-29","dj":"DA MIKE","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"},
  {"venue":"Casa Neos Lounge","date":"2026-08-30","dj":"AFTERDARK","bookedTables":0,"totalTables":0,"totalRevenue":0,"tierSummary":{},"hasData":false,"_source":"sales_period_unattended","_period":"Last 7 days"}
];
var FV_PERF_DB = [{"venue":"MILA Lounge","date":"2025-01-01","dj":"Sub Zero","djKey":"SUB ZERO","dow":3,"fee":1500,"finalBs":5305,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-02","dj":"Nicolas Monier","djKey":"NICOLAS MONIER","dow":4,"fee":3500,"finalBs":51417,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-03","dj":"Laolu","djKey":"LAOLU","dow":5,"fee":2000,"finalBs":65355,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-04","dj":"Simone Vittulo","djKey":"SIMONE VITTULO","dow":6,"fee":3500,"finalBs":66196,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-01-05","dj":"Pippi Ciez","djKey":"PIPPI CIEZ","dow":0,"fee":4183,"finalBs":39391,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-08","dj":"Young Pulse","djKey":"YOUNG PULSE","dow":3,"fee":3000,"finalBs":1020,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-09","dj":"Komashov","djKey":"KOMASHOV","dow":4,"fee":10000,"finalBs":34546,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-10","dj":"Baron","djKey":"BARON","dow":5,"fee":3000,"finalBs":61609,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-11","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":6,"fee":6500,"finalBs":73443,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-01-12","dj":"Omar FNX/YAMIL","djKey":"OMAR FNX YAMIL","dow":0,"fee":7524,"finalBs":39055,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-15","dj":"Nicolas Bernardini","djKey":"NICOLAS BERNARDINI","dow":3,"fee":1500,"finalBs":13074,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-16","dj":"Kalamo","djKey":"KALAMO","dow":4,"fee":2500,"finalBs":33679,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-17","dj":"Fabrice Dayan","djKey":"FABRICE DAYAN","dow":5,"fee":3000,"finalBs":47897,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-18","dj":"Kintar","djKey":"KINTAR","dow":6,"fee":5000,"finalBs":59023,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-01-19","dj":"VALERON","djKey":"VALERON","dow":0,"fee":15000,"finalBs":85635,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-22","dj":"Bellaire","djKey":"BELLAIRE","dow":3,"fee":7000,"finalBs":15638,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-23","dj":"Valeron","djKey":"VALERON","dow":4,"fee":20000,"finalBs":54756,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-24","dj":"Yuma","djKey":"YUMA","dow":5,"fee":3500,"finalBs":52002,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-25","dj":"Darmon","djKey":"DARMON","dow":6,"fee":2500,"finalBs":51669,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-01-26","dj":"Bora Uzer","djKey":"BORA UZER","dow":0,"fee":25000,"finalBs":73340,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-29","dj":"Sandy Rivera","djKey":"SANDY RIVERA","dow":3,"fee":5000,"finalBs":11945,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-30","dj":"BLOND:ISH","djKey":"BLOND ISH","dow":4,"fee":110000,"finalBs":105210,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-01-31","dj":"Yulia Niko","djKey":"YULIA NIKO","dow":5,"fee":8000,"finalBs":52207,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-01","dj":"MonoBase","djKey":"MONOBASE","dow":6,"fee":2500,"finalBs":48981,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-02-02","dj":"MARTEN LOU","djKey":"MARTEN LOU","dow":0,"fee":8000,"finalBs":79938,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-05","dj":"Shapeshifter","djKey":"SHAPESHIFTER","dow":3,"fee":6000,"finalBs":8650,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-06","dj":"Nandu","djKey":"NANDU","dow":4,"fee":4500,"finalBs":40213,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-07","dj":"Joezi","djKey":"JOEZI","dow":5,"fee":7000,"finalBs":52704,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-02-08","dj":"APACHE","djKey":"APACHE","dow":6,"fee":6000,"finalBs":53701,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-08","dj":"Kimonos","djKey":"KIMONOS","dow":6,"fee":8000,"finalBs":59830,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-02-09","dj":"AMOG","djKey":"AMOG","dow":0,"fee":2000,"finalBs":70295,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-12","dj":"Sub Zero","djKey":"SUB ZERO","dow":3,"fee":1500,"finalBs":8341,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-13","dj":"Kaz James","djKey":"KAZ JAMES","dow":4,"fee":22500,"finalBs":46024,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-14","dj":"Onomaa","djKey":"ONOMAA","dow":5,"fee":500,"finalBs":45678,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-02-15","dj":"Derun","djKey":"DERUN","dow":6,"fee":6500,"finalBs":21680,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-15","dj":"Ariel VRomen","djKey":"ARIEL VROMEN","dow":6,"fee":5000,"finalBs":51958,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-02-16","dj":"Guy Gerber","djKey":"GUY GERBER","dow":0,"fee":35000,"finalBs":121627,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-19","dj":"AXEL BECA","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-20","dj":"Nadav","djKey":"NADAV","dow":4,"fee":2500,"finalBs":35231,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-21","dj":"AMOG","djKey":"AMOG","dow":5,"fee":2500,"finalBs":62371,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-02-22","dj":"Kiko Franco","djKey":"KIKO FRANCO","dow":6,"fee":3000,"finalBs":31282,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-22","dj":"Darmon","djKey":"DARMON","dow":6,"fee":2500,"finalBs":50505,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-02-23","dj":"Nick Morgan","djKey":"NICK MORGAN","dow":0,"fee":6000,"finalBs":86746,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-26","dj":"Danny Krivit","djKey":"DANNY KRIVIT","dow":3,"fee":5000,"finalBs":48100,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-27","dj":"Bontan","djKey":"BONTAN","dow":4,"fee":8000,"finalBs":40121,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-02-28","dj":"Sinego","djKey":"SINEGO","dow":5,"fee":5500,"finalBs":42015,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-01","dj":"Crisologo","djKey":"CRISOLOGO","dow":6,"fee":2211.2,"finalBs":41742,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-01","dj":"Marco Peruzzi","djKey":"MARCO PERUZZI","dow":6,"fee":2500,"finalBs":94160,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-02","dj":"SINEGO","djKey":"SINEGO","dow":0,"fee":5500,"finalBs":148728,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-05","dj":"Mike Dunn","djKey":"MIKE DUNN","dow":3,"fee":7000,"finalBs":7879,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-06","dj":"Avi Snow","djKey":"AVI SNOW","dow":4,"fee":3500,"finalBs":38012,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-07","dj":"Coya Music","djKey":"COYA MUSIC","dow":5,"fee":2500,"finalBs":76209,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-08","dj":"SOR & DARMON","djKey":"SOR AND DARMON","dow":6,"fee":5000,"finalBs":29410,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-08","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":6,"fee":4000,"finalBs":75243,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-09","dj":"Kimonos + Ariel Vromen","djKey":"KIMONOS ARIEL VROMEN","dow":0,"fee":13600,"finalBs":120355,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-12","dj":"Greg Cerrone","djKey":"GREG CERRONE","dow":3,"fee":2500,"finalBs":10319,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-13","dj":"Queen Rami","djKey":"QUEEN RAMI","dow":4,"fee":3000,"finalBs":44129,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-14","dj":"Yulia Niko","djKey":"YULIA NIKO","dow":5,"fee":8000,"finalBs":42029,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-15","dj":"MGT MONTANO","djKey":"MGT MONTANO","dow":6,"fee":3000,"finalBs":51472,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-15","dj":"Tiffy Vera","djKey":"TIFFY VERA","dow":6,"fee":2000,"finalBs":51431,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-16","dj":"Birds Of Mind","djKey":"BIRDS OF MIND","dow":0,"fee":12000,"finalBs":113887,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-19","dj":"Jojo Flores","djKey":"JOJO FLORES","dow":3,"fee":2000,"finalBs":10301,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-20","dj":"Valeron","djKey":"VALERON","dow":4,"fee":15000,"finalBs":44596,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-21","dj":"Mat.Joe","djKey":"MAT JOE","dow":5,"fee":5000,"finalBs":67489,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-22","dj":"Gustavo Ibarra","djKey":"GUSTAVO IBARRA","dow":6,"fee":2000,"finalBs":41454,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-22","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":67589,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-23","dj":"Valeron","djKey":"VALERON","dow":0,"fee":15000,"finalBs":131036,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-26","dj":"Kenny Dope","djKey":"KENNY DOPE","dow":3,"fee":15000,"finalBs":11976,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-27","dj":"Dennis Cruz","djKey":"DENNIS CRUZ","dow":4,"fee":60000,"finalBs":70352,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-28","dj":"Kaz James","djKey":"KAZ JAMES","dow":5,"fee":22500,"finalBs":73442,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-29","dj":"Mahmut Orhan/Evita beach club","djKey":"MAHMUT ORHAN EVITA BEACH CLUB","dow":6,"fee":47500,"finalBs":97557,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-29","dj":"Nico De Andrea","djKey":"NICO DE ANDREA","dow":6,"fee":5000,"finalBs":86688,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-03-30","dj":"Pablo Fierro","djKey":"PABLO FIERRO","dow":0,"fee":20050,"finalBs":1105,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-03-30","dj":"Saraga","djKey":"SARAGA","dow":0,"fee":4500,"finalBs":10429,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-02","dj":"Scollo","djKey":"SCOLLO","dow":3,"fee":700,"finalBs":6705,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-03","dj":"AABEL","djKey":"AABEL","dow":4,"fee":2500,"finalBs":43028,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-04","dj":"Tito","djKey":"TITO","dow":5,"fee":2500,"finalBs":69423,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-04-05","dj":"Simone Vittulo","djKey":"SIMONE VITTULO","dow":6,"fee":3000,"finalBs":33866,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-05","dj":"Darmon","djKey":"DARMON","dow":6,"fee":3000,"finalBs":44578,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-04-06","dj":"AMEME","djKey":"AMEME","dow":0,"fee":20000,"finalBs":171958,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-09","dj":"Sub Zero","djKey":"SUB ZERO","dow":3,"fee":1500,"finalBs":13129,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-10","dj":"Yulia Niko","djKey":"YULIA NIKO","dow":4,"fee":8000,"finalBs":38997,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-11","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":5,"fee":6500,"finalBs":48423,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-04-12","dj":"2 Nomads","djKey":"2 NOMADS","dow":6,"fee":3000,"finalBs":36094,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-12","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":60641,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-04-13","dj":"Gioli & Assya","djKey":"GIOLI AND ASSYA","dow":0,"fee":20000,"finalBs":115085,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-16","dj":"Jojoflores","djKey":"JOJOFLORES","dow":3,"fee":2500,"finalBs":5215,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-17","dj":"Kimonos","djKey":"KIMONOS","dow":4,"fee":8000,"finalBs":47727,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-18","dj":"Steve Lawler","djKey":"STEVE LAWLER","dow":5,"fee":8000,"finalBs":50850,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-04-19","dj":"Nommis","djKey":"NOMMIS","dow":6,"fee":2500,"finalBs":41945,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-19","dj":"CJ Jeff","djKey":"CJ JEFF","dow":6,"fee":2500,"finalBs":65913,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-04-20","dj":"Avant Gart Talabot","djKey":"AVANT GART TALABOT","dow":0,"fee":10000,"finalBs":127774,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-23","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":2500,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-24","dj":"Nick Morgan","djKey":"NICK MORGAN","dow":4,"fee":6000,"finalBs":45121,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-25","dj":"Floyd Lavine","djKey":"FLOYD LAVINE","dow":5,"fee":2500,"finalBs":55540,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-04-26","dj":"Double Touch","djKey":"DOUBLE TOUCH","dow":6,"fee":4500,"finalBs":37733,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-26","dj":"Fabrice Dayan","djKey":"FABRICE DAYAN","dow":6,"fee":4500,"finalBs":48768,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-04-27","dj":"Satori","djKey":"SATORI","dow":0,"fee":40000,"finalBs":138559,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-04-30","dj":"Dennis Ferrer","djKey":"DENNIS FERRER","dow":3,"fee":15000,"finalBs":25081,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-01","dj":"WMW","djKey":"WMW","dow":4,"fee":4500,"finalBs":87678,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-02","dj":"CARLITA","djKey":"CARLITA","dow":5,"fee":16500,"finalBs":175753,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-03","dj":"ANOTR","djKey":"ANOTR","dow":6,"fee":180000,"finalBs":222598,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-03","dj":"KAZ JAMES","djKey":"KAZ JAMES","dow":6,"fee":22500,"finalBs":143837,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-04","dj":"B?douin","djKey":"BDOUIN","dow":0,"fee":55000,"finalBs":187545,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-04","dj":"Rony Seikaly","djKey":"RONY SEIKALY","dow":0,"fee":32000,"finalBs":27821,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-07","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":2500,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-08","dj":"Chambord","djKey":"CHAMBORD","dow":4,"fee":2000,"finalBs":22927,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-09","dj":"Tim Engerlhardt","djKey":"TIM ENGERLHARDT","dow":5,"fee":2500,"finalBs":41755,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-10","dj":"BALEX","djKey":"BALEX","dow":6,"fee":1500,"finalBs":34550,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-10","dj":"Demaya","djKey":"DEMAYA","dow":6,"fee":2000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-11","dj":"AMOG","djKey":"AMOG","dow":0,"fee":2000,"finalBs":87750,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-14","dj":"Ray Kash","djKey":"RAY KASH","dow":3,"fee":500,"finalBs":11938,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-15","dj":"Tamir Regev","djKey":"TAMIR REGEV","dow":4,"fee":3000,"finalBs":36369,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-16","dj":"AMOG","djKey":"AMOG","dow":5,"fee":3000,"finalBs":68774,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-17","dj":"Nicola Bernardini b2b Tiffy Vera","djKey":"NICOLA BERNARDINI TIFFY VERA","dow":6,"fee":4000,"finalBs":20717,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-17","dj":"LUCH","djKey":"LUCH","dow":6,"fee":4000,"finalBs":69288,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-18","dj":"TOM & COLLINS","djKey":"TOM AND COLLINS","dow":0,"fee":7000,"finalBs":110788,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-21","dj":"Nicola Bernardini","djKey":"NICOLA BERNARDINI","dow":3,"fee":2000,"finalBs":3909,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-22","dj":"TMP0007","djKey":"TMP0007","dow":4,"fee":8000,"finalBs":31255,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-23","dj":"Kid Bamboo","djKey":"KID BAMBOO","dow":5,"fee":3000,"finalBs":33915,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-24","dj":"AUGUSTO YEPES","djKey":"AUGUSTO YEPES","dow":6,"fee":4000,"finalBs":23599,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-24","dj":"Greg Cerrone","djKey":"GREG CERRONE","dow":6,"fee":6500,"finalBs":54735,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-25","dj":"Nic Fanciulli","djKey":"NIC FANCIULLI","dow":0,"fee":20000,"finalBs":121955,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-28","dj":"Mel.Bundo","djKey":"MEL BUNDO","dow":3,"fee":750,"finalBs":9580,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-29","dj":"Abel","djKey":"ABEL","dow":4,"fee":2500,"finalBs":27328,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-30","dj":"2Nomads/D'witches","djKey":"2NOMADS D WITCHES","dow":5,"fee":2500,"finalBs":76110,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-05-31","dj":"Aabel+2nomads","djKey":"AABEL 2NOMADS","dow":6,"fee":6000,"finalBs":159924,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-05-31","dj":"Black Circle","djKey":"BLACK CIRCLE","dow":6,"fee":2500,"finalBs":48365,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-01","dj":"Roy Rosenfield","djKey":"ROY ROSENFIELD","dow":0,"fee":8000,"finalBs":70029,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-04","dj":"Umit","djKey":"UMIT","dow":3,"fee":2000,"finalBs":1431,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-05","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":4,"fee":7500,"finalBs":33247,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-06","dj":"Lato","djKey":"LATO","dow":5,"fee":3000,"finalBs":36148,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-07","dj":"BAKAYAN","djKey":"BAKAYAN","dow":6,"fee":2700,"finalBs":11595,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-07","dj":"D Witches","djKey":"D WITCHES","dow":6,"fee":3000,"finalBs":40822,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-08","dj":"Dorian Craft","djKey":"DORIAN CRAFT","dow":0,"fee":3575,"finalBs":95935,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-11","dj":"Tony Touch","djKey":"TONY TOUCH","dow":3,"fee":3500,"finalBs":11437,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-12","dj":"Chris Luno","djKey":"CHRIS LUNO","dow":4,"fee":6000,"finalBs":34719,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-13","dj":"Tiffy Vera","djKey":"TIFFY VERA","dow":5,"fee":2000,"finalBs":34560,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-14","dj":"Cristian Lex","djKey":"CRISTIAN LEX","dow":6,"fee":0,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-14","dj":"Baron","djKey":"BARON","dow":6,"fee":3000,"finalBs":42702,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-15","dj":"Baron B2B Darmon","djKey":"BARON DARMON","dow":0,"fee":5500,"finalBs":101958,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-18","dj":"Scollo","djKey":"SCOLLO","dow":3,"fee":700,"finalBs":17252,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-19","dj":"Aabel","djKey":"AABEL","dow":4,"fee":3000,"finalBs":20870,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-20","dj":"SuperFlu","djKey":"SUPERFLU","dow":5,"fee":7000,"finalBs":53449,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-21","dj":"AMOG","djKey":"AMOG","dow":6,"fee":0,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-21","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":52932,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-22","dj":"PARALLELLE","djKey":"PARALLELLE","dow":0,"fee":12000,"finalBs":116725,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-25","dj":"David Berrie","djKey":"DAVID BERRIE","dow":3,"fee":1500,"finalBs":4294,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-26","dj":"Jessica Branka","djKey":"JESSICA BRANKA","dow":4,"fee":5000,"finalBs":19032,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-27","dj":"JUNO","djKey":"JUNO","dow":5,"fee":3000,"finalBs":30148,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-28","dj":"Cristian Lex","djKey":"CRISTIAN LEX","dow":6,"fee":0,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-06-28","dj":"Darmon","djKey":"DARMON","dow":6,"fee":3000,"finalBs":41340,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-06-29","dj":"KASANGO","djKey":"KASANGO","dow":0,"fee":7000,"finalBs":73991,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-02","dj":"Jojo Flores","djKey":"JOJO FLORES","dow":3,"fee":700,"finalBs":3790,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-03","dj":"Samson","djKey":"SAMSON","dow":4,"fee":3000,"finalBs":11017,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-04","dj":"Klement Bonelli","djKey":"KLEMENT BONELLI","dow":5,"fee":2500,"finalBs":27553,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-07-05","dj":"Axel Beca","djKey":"AXEL BECA","dow":6,"fee":0,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-05","dj":"Gustavo Ibarra","djKey":"GUSTAVO IBARRA","dow":6,"fee":2000,"finalBs":35279,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-07-06","dj":"Kaz James","djKey":"KAZ JAMES","dow":0,"fee":22000,"finalBs":64533,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-09","dj":"Scollo","djKey":"SCOLLO","dow":3,"fee":1500,"finalBs":1112,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-10","dj":"Darmon","djKey":"DARMON","dow":4,"fee":3000,"finalBs":22266,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-11","dj":"Simone Vittulo","djKey":"SIMONE VITTULO","dow":5,"fee":3500,"finalBs":30417,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-07-12","dj":"Cristian Lex","djKey":"CRISTIAN LEX","dow":6,"fee":0,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-12","dj":"Fabrice Dayan","djKey":"FABRICE DAYAN","dow":6,"fee":3000,"finalBs":43209,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-07-13","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":0,"fee":7000,"finalBs":59443,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-16","dj":"Greg Cerrone","djKey":"GREG CERRONE","dow":3,"fee":2000,"finalBs":5172,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-17","dj":"Onomaa","djKey":"ONOMAA","dow":4,"fee":1000,"finalBs":12671,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-18","dj":"Kiko Franco","djKey":"KIKO FRANCO","dow":5,"fee":2500,"finalBs":40097,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-07-19","dj":"Onoma","djKey":"ONOMA","dow":6,"fee":0,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-19","dj":"AXEL BECA","djKey":"AXEL BECA","dow":6,"fee":1000,"finalBs":25145,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-07-20","dj":"Abel","djKey":"ABEL","dow":0,"fee":3000,"finalBs":82473,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-20","dj":"AMIRAM KADOSH 7/19","djKey":"AMIRAM KADOSH 7 19","dow":0,"fee":4025,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-23","dj":"Sam Baroni","djKey":"SAM BARONI","dow":3,"fee":700,"finalBs":1758,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-24","dj":"HOAX","djKey":"HOAX","dow":4,"fee":3500,"finalBs":5716,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-25","dj":"Liam Fitzgerald","djKey":"LIAM FITZGERALD","dow":5,"fee":2500,"finalBs":37381,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-07-26","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":9590,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-26","dj":"Airrica","djKey":"AIRRICA","dow":6,"fee":3500,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-07-27","dj":"CALUSSA","djKey":"CALUSSA","dow":0,"fee":10000,"finalBs":65723,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-30","dj":"MR BONES","djKey":"MR BONES","dow":3,"fee":1000,"finalBs":2937,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-07-31","dj":"Lee Foss","djKey":"LEE FOSS","dow":4,"fee":10000,"finalBs":17340,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-01","dj":"Onoma","djKey":"ONOMA","dow":5,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-02","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":17103,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-02","dj":"Pippi Ciez","djKey":"PIPPI CIEZ","dow":6,"fee":4000,"finalBs":40553,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-03","dj":"Rockin Morroccin","djKey":"ROCKIN MORROCCIN","dow":0,"fee":3525,"finalBs":52960,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-06","dj":"Jojo Flores","djKey":"JOJO FLORES","dow":3,"fee":2000,"finalBs":1120,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-07","dj":"Santiago Garcia","djKey":"SANTIAGO GARCIA","dow":4,"fee":3000,"finalBs":19006,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-08","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":5,"fee":7000,"finalBs":46560,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-09","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":8777,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-09","dj":"Hoomance","djKey":"HOOMANCE","dow":6,"fee":3500,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-10","dj":"FAHLBERG","djKey":"FAHLBERG","dow":0,"fee":6000,"finalBs":73668,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-13","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-14","dj":"Ariel VRomen","djKey":"ARIEL VROMEN","dow":4,"fee":5000,"finalBs":32818,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-15","dj":"K.O.B.A","djKey":"K O B A","dow":5,"fee":2500,"finalBs":37379,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-16","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":15532,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-16","dj":"The Neighbors","djKey":"THE NEIGHBORS","dow":6,"fee":2500,"finalBs":79629,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-17","dj":"THEMBA","djKey":"THEMBA","dow":0,"fee":12000,"finalBs":97670,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-20","dj":"Scollo","djKey":"SCOLLO","dow":3,"fee":700,"finalBs":2896,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-21","dj":"Mia Moretti","djKey":"MIA MORETTI","dow":4,"fee":4000,"finalBs":24529,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-22","dj":"AMOG","djKey":"AMOG","dow":5,"fee":2000,"finalBs":35481,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-23","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":16531,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-23","dj":"Demaya","djKey":"DEMAYA","dow":6,"fee":4000,"finalBs":41448,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-24","dj":"AMOG","djKey":"AMOG","dow":0,"fee":2000,"finalBs":89992,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-27","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-28","dj":"AKIRA ft Darmon","djKey":"AKIRA FT DARMON","dow":4,"fee":6919,"finalBs":27077,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-29","dj":"Re.You","djKey":"RE YOU","dow":5,"fee":4000,"finalBs":33396,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-30","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":12257,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-30","dj":"Jean Marc","djKey":"JEAN MARC","dow":6,"fee":1500,"finalBs":41617,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-08-31","dj":"PABLO FIERRO","djKey":"PABLO FIERRO","dow":0,"fee":null,"finalBs":134191,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-08-31","dj":"Onoma","djKey":"ONOMA","dow":0,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-03","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-04","dj":"Avantgart Tabldot","djKey":"AVANTGART TABLDOT","dow":4,"fee":10000,"finalBs":12328,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-05","dj":"Jean Massey","djKey":"JEAN MASSEY","dow":5,"fee":2000,"finalBs":37779,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-09-06","dj":"GREG CERRONE","djKey":"GREG CERRONE","dow":6,"fee":2300,"finalBs":12131,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-09-07","dj":"APACHE","djKey":"APACHE","dow":0,"fee":6000,"finalBs":82219,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-10","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":2000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-11","dj":"Rodriguez JR.","djKey":"RODRIGUEZ JR","dow":4,"fee":2000,"finalBs":20858,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-12","dj":"AMOG","djKey":"AMOG","dow":5,"fee":2000,"finalBs":52197,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-09-13","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":15434,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-13","dj":"Fabrice Dayan","djKey":"FABRICE DAYAN","dow":6,"fee":3000,"finalBs":45757,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-09-14","dj":"Allen Husley","djKey":"ALLEN HUSLEY","dow":0,"fee":6030,"finalBs":63499,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-17","dj":"Scollo","djKey":"SCOLLO","dow":3,"fee":700,"finalBs":1472,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-18","dj":"Dorian Craft + Friends","djKey":"DORIAN CRAFT FRIENDS","dow":4,"fee":3500,"finalBs":12596,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-19","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":5,"fee":7000,"finalBs":48284,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-09-20","dj":"Tito Koba","djKey":"TITO KOBA","dow":6,"fee":2000,"finalBs":7403,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-20","dj":"Augusto Yepes","djKey":"AUGUSTO YEPES","dow":6,"fee":4000,"finalBs":49932,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-09-21","dj":"Steve Lawler+Pete Tong","djKey":"STEVE LAWLER PETE TONG","dow":0,"fee":25500,"finalBs":117184,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-24","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-25","dj":"Catz&Dogz","djKey":"CATZ AND DOGZ","dow":4,"fee":8000,"finalBs":29629,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-26","dj":"Ramyen","djKey":"RAMYEN","dow":5,"fee":3500,"finalBs":59172,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-09-27","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":12801,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-09-27","dj":"Qwartz","djKey":"QWARTZ","dow":6,"fee":1500,"finalBs":37143,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-09-28","dj":"MONKEY SAFARI","djKey":"MONKEY SAFARI","dow":0,"fee":10010,"finalBs":127834,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-01","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-02","dj":"CHUS","djKey":"CHUS","dow":4,"fee":6000,"finalBs":18718,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-03","dj":"Chris IDH","djKey":"CHRIS IDH","dow":5,"fee":4000,"finalBs":56815,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-10-04","dj":"AUGUSTO YEPES","djKey":"AUGUSTO YEPES","dow":6,"fee":4000,"finalBs":10292,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-04","dj":"CJ JEFF","djKey":"CJ JEFF","dow":6,"fee":2500,"finalBs":44420,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-10-05","dj":"AMOG","djKey":"AMOG","dow":0,"fee":2000,"finalBs":125698,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-08","dj":"James De Torres","djKey":"JAMES DE TORRES","dow":3,"fee":1500,"finalBs":3748,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-09","dj":"Enoo Napa","djKey":"ENOO NAPA","dow":4,"fee":8000,"finalBs":35574,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-10","dj":"NA SAYA","djKey":"NA SAYA","dow":5,"fee":4000,"finalBs":50918,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-10-11","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":16096,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-11","dj":"Tiffy Vera","djKey":"TIFFY VERA","dow":6,"fee":2000,"finalBs":63580,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-10-12","dj":"MALONE","djKey":"MALONE","dow":0,"fee":7000,"finalBs":92714,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-15","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-16","dj":"Darmon","djKey":"DARMON","dow":4,"fee":3000,"finalBs":36851,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-17","dj":"SImon Kidzoo","djKey":"SIMON KIDZOO","dow":5,"fee":3000,"finalBs":53604,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-10-18","dj":"Kiko Franco","djKey":"KIKO FRANCO","dow":6,"fee":3000,"finalBs":38103,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-18","dj":"Kimonos","djKey":"KIMONOS","dow":6,"fee":10000,"finalBs":64335,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-10-19","dj":"ANDHIM","djKey":"ANDHIM","dow":0,"fee":7000,"finalBs":62901,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-23","dj":"Echonomist","djKey":"ECHONOMIST","dow":4,"fee":10000,"finalBs":45845,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-24","dj":"Cameron Jack","djKey":"CAMERON JACK","dow":5,"fee":4000,"finalBs":62024,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-10-25","dj":"AABEL","djKey":"AABEL","dow":6,"fee":3000,"finalBs":20092,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-25","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":52549,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-10-26","dj":"AMEME, DARMON","djKey":"AMEME DARMON","dow":0,"fee":22500,"finalBs":108599,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-29","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-30","dj":"DJ Tennis","djKey":"DJ TENNIS","dow":4,"fee":20000,"finalBs":42406,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-10-31","dj":"Birds Of Mind","djKey":"BIRDS OF MIND","dow":5,"fee":11000,"finalBs":67210,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-01","dj":"SIMONE VITTULO","djKey":"SIMONE VITTULO","dow":6,"fee":3000,"finalBs":31689,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-01","dj":"Augusto Yepes","djKey":"AUGUSTO YEPES","dow":6,"fee":4000,"finalBs":38365,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-02","dj":"LEE BURIDGE","djKey":"LEE BURIDGE","dow":0,"fee":25000,"finalBs":68796,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-05","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-06","dj":"James Mac","djKey":"JAMES MAC","dow":4,"fee":6000,"finalBs":32966,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-07","dj":"Yamagucci","djKey":"YAMAGUCCI","dow":5,"fee":5000,"finalBs":56903,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-08","dj":"GUSTAVO IBARRA","djKey":"GUSTAVO IBARRA","dow":6,"fee":2000,"finalBs":49279,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-08","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":59337,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-09","dj":"PABLO FIERRO","djKey":"PABLO FIERRO","dow":0,"fee":20000,"finalBs":126410,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-12","dj":"Cristian Perrera","djKey":"CRISTIAN PERRERA","dow":3,"fee":1000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-13","dj":"Gioli & Assia","djKey":"GIOLI AND ASSIA","dow":4,"fee":20000,"finalBs":48250,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-14","dj":"Sinego","djKey":"SINEGO","dow":5,"fee":5000,"finalBs":63401,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-15","dj":"KIMONOS","djKey":"KIMONOS","dow":6,"fee":10000,"finalBs":29321,"finalSrc":"toast","d14Rev":0,"d7Rev":0,"d4Rev":4000,"d1Rev":4000,"d0Rev":8000,"tablesD4":1,"tablesFinal":2,"multD4":7.33,"eventId":"g2eoweolgek8t4me81rcxr9ffx0rxc2j","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-11-15","dj":"Deff","djKey":"DEFF","dow":6,"fee":5000,"finalBs":49216,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-16","dj":"SINEGO / BORA UZER","djKey":"SINEGO BORA UZER","dow":0,"fee":31000,"finalBs":132782,"finalSrc":"toast","d14Rev":0,"d7Rev":0,"d4Rev":20000,"d1Rev":50000,"d0Rev":75500,"tablesD4":4,"tablesFinal":17,"multD4":6.639,"eventId":"tq61mql2hxhy713a4glqitzmz40no4l7","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-11-19","dj":"Onoma","djKey":"ONOMA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-20","dj":"Raffa Guidos","djKey":"RAFFA GUIDOS","dow":4,"fee":3500,"finalBs":29145,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-21","dj":"Steve Lawler","djKey":"STEVE LAWLER","dow":5,"fee":8000,"finalBs":72730,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-22","dj":"GAEB & MEDINA","djKey":"GAEB AND MEDINA","dow":6,"fee":3000,"finalBs":41832,"finalSrc":"toast","d14Rev":0,"d7Rev":5000,"d4Rev":5000,"d1Rev":5000,"d0Rev":5000,"tablesD4":5,"tablesFinal":8,"multD4":8.366,"eventId":"e1aqtx2w8qgbuvqk4spqz41nn80kg61k","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-11-22","dj":"Baron","djKey":"BARON","dow":6,"fee":4000,"finalBs":28536,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-23","dj":"MASON COLLECTIVE","djKey":"MASON COLLECTIVE","dow":0,"fee":15000,"finalBs":117925,"finalSrc":"toast","d14Rev":0,"d7Rev":12500,"d4Rev":43000,"d1Rev":57000,"d0Rev":77000,"tablesD4":10,"tablesFinal":18,"multD4":2.742,"eventId":"r0mcxvkhcerc919gpmikrqtmoe29ngco","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-11-26","dj":"Aabel","djKey":"AABEL","dow":3,"fee":3000,"finalBs":22231,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-27","dj":"Onoma","djKey":"ONOMA","dow":4,"fee":1000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-11-28","dj":"Nomis","djKey":"NOMIS","dow":5,"fee":3000,"finalBs":47923,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-29","dj":"2NOMADS","djKey":"2NOMADS","dow":6,"fee":3000,"finalBs":24462,"finalSrc":"toast","d14Rev":0,"d7Rev":0,"d4Rev":1000,"d1Rev":2000,"d0Rev":2500,"tablesD4":1,"tablesFinal":3,"multD4":24.462,"eventId":"wb2c4shhumfhil2a7kuaf9zbg82qu7rj","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-11-29","dj":"Darmon","djKey":"DARMON","dow":6,"fee":3000,"finalBs":35733,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-11-30","dj":"VALERON","djKey":"VALERON","dow":0,"fee":15000,"finalBs":87648,"finalSrc":"toast","d14Rev":18500,"d7Rev":21000,"d4Rev":21000,"d1Rev":31000,"d0Rev":44000,"tablesD4":5,"tablesFinal":13,"multD4":4.174,"eventId":"tphk38km2ymfr0accgny41ozxo3sak8n","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-12-02","dj":"MIGUELLE & TONS / LUCIANO","djKey":"MIGUELLE AND TONS LUCIANO","dow":2,"fee":35000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-03","dj":"ANOTR","djKey":"ANOTR","dow":3,"fee":130000,"finalBs":131923,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-04","dj":"DIXON","djKey":"DIXON","dow":4,"fee":65000,"finalBs":140471,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-05","dj":"ADRIATIQUE","djKey":"ADRIATIQUE","dow":5,"fee":100000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-05","dj":"DESIREE","djKey":"DESIREE","dow":5,"fee":20000,"finalBs":141281,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-06","dj":"PAWSA","djKey":"PAWSA","dow":6,"fee":130000,"finalBs":461980,"finalSrc":"toast","d14Rev":188000,"d7Rev":202000,"d4Rev":212000,"d1Rev":276000,"d0Rev":305000,"tablesD4":17,"tablesFinal":25,"multD4":2.179,"eventId":"mzmnfhkq00ilwjw25h3u4rbkk3gcodge","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-12-06","dj":"VALERON","djKey":"VALERON","dow":6,"fee":15000,"finalBs":132457,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-07","dj":"MARCO CAROLA","djKey":"MARCO CAROLA","dow":0,"fee":120000,"finalBs":269756,"finalSrc":"toast","d14Rev":119000,"d7Rev":119000,"d4Rev":141000,"d1Rev":157000,"d0Rev":176000,"tablesD4":14,"tablesFinal":18,"multD4":1.913,"eventId":"ow5s9lyatndzcocy36hahbewp6d0y9yg","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-12-07","dj":"KIMONOS","djKey":"KIMONOS","dow":0,"fee":10000,"finalBs":9744,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-10","dj":"Cristian Lex","djKey":"CRISTIAN LEX","dow":3,"fee":500,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-13","dj":"tk","djKey":"TK","dow":6,"fee":null,"finalBs":58251,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-13","dj":"Augusto Yepes","djKey":"AUGUSTO YEPES","dow":6,"fee":4000,"finalBs":47411,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-14","dj":"TOM&COLLINS","djKey":"TOM AND COLLINS","dow":0,"fee":7000,"finalBs":81441,"finalSrc":"toast","d14Rev":0,"d7Rev":0,"d4Rev":3500,"d1Rev":15500,"d0Rev":35000,"tablesD4":1,"tablesFinal":16,"multD4":23.269,"eventId":"rsui264xhoqtqfksztoup211eu5kn0u2","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-12-17","dj":"FALYN","djKey":"FALYN","dow":3,"fee":3000,"finalBs":9307,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-18","dj":"Darmon b2b AAbel","djKey":"DARMON AABEL","dow":4,"fee":5000,"finalBs":21579,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-19","dj":"Sinego","djKey":"SINEGO","dow":5,"fee":6000,"finalBs":20084,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-20","dj":"AABEL+VANJEE","djKey":"AABEL VANJEE","dow":6,"fee":13500,"finalBs":37578,"finalSrc":"toast","d14Rev":0,"d7Rev":4000,"d4Rev":5000,"d1Rev":12500,"d0Rev":14000,"tablesD4":2,"tablesFinal":9,"multD4":7.516,"eventId":"ldjvruj22q6mco1w7zo9l57b8ur3614t","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-12-20","dj":"Nick Morgan","djKey":"NICK MORGAN","dow":6,"fee":7000,"finalBs":55418,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-21","dj":"NIC FANCIULLI","djKey":"NIC FANCIULLI","dow":0,"fee":20000,"finalBs":67253,"finalSrc":"toast","d14Rev":8000,"d7Rev":16000,"d4Rev":20000,"d1Rev":25000,"d0Rev":40500,"tablesD4":4,"tablesFinal":10,"multD4":3.363,"eventId":"lqs0s61ez3ov6ru4k8t4qetd4bwa360x","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-12-25","dj":"Onoma","djKey":"ONOMA","dow":4,"fee":1000,"finalBs":24384,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-26","dj":"BLACK CHILD","djKey":"BLACK CHILD","dow":5,"fee":10000,"finalBs":28806,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-27","dj":"WHOMADEWHO","djKey":"WHOMADEWHO","dow":6,"fee":70000,"finalBs":95227,"finalSrc":"toast","d14Rev":5500,"d7Rev":11000,"d4Rev":21500,"d1Rev":52000,"d0Rev":57500,"tablesD4":4,"tablesFinal":13,"multD4":4.429,"eventId":"fdv0d5u11zzfqcifptv3kpifsfjsfhtb","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-12-27","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":25022,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-28","dj":"BEN STERLING","djKey":"BEN STERLING","dow":0,"fee":45000,"finalBs":125779,"finalSrc":"toast","d14Rev":12000,"d7Rev":20500,"d4Rev":20500,"d1Rev":33000,"d0Rev":44500,"tablesD4":5,"tablesFinal":12,"multD4":6.136,"eventId":"gfn1gssuu6qe3l4yzz9exna0ynjozaur","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2025-12-28","dj":"Steve Lawler","djKey":"STEVE LAWLER","dow":0,"fee":8000,"finalBs":13784,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-29","dj":"AMEME","djKey":"AMEME","dow":1,"fee":25000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-30","dj":"BLONDISH","djKey":"BLONDISH","dow":2,"fee":130000,"finalBs":144198,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-30","dj":"CHLOE CAILLET","djKey":"CHLOE CAILLET","dow":2,"fee":25000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2025-12-31","dj":"CARLITA","djKey":"CARLITA","dow":3,"fee":100000,"finalBs":255785,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2025-12-31","dj":"LIVA K","djKey":"LIVA K","dow":3,"fee":20000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-01","dj":"Apache","djKey":"APACHE","dow":4,"fee":7000,"finalBs":51107,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-02","dj":"Maxi Meraki","djKey":"MAXI MERAKI","dow":5,"fee":10000,"finalBs":70372,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-03","dj":"CLOONEE","djKey":"CLOONEE","dow":6,"fee":100000,"finalBs":150779,"finalSrc":"toast","d14Rev":7000,"d7Rev":18000,"d4Rev":23000,"d1Rev":58000,"d0Rev":92000,"tablesD4":3,"tablesFinal":19,"multD4":6.556,"eventId":"njfxn5wwv8hmzculyff682vi35kzyoay","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-03","dj":"Luch","djKey":"LUCH","dow":6,"fee":5000,"finalBs":51741,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-04","dj":"JAN BLOMQVIST","djKey":"JAN BLOMQVIST","dow":0,"fee":42500,"finalBs":95548,"finalSrc":"toast","d14Rev":7000,"d7Rev":7000,"d4Rev":14000,"d1Rev":36000,"d0Rev":54000,"tablesD4":4,"tablesFinal":13,"multD4":6.825,"eventId":"dgxiih7b31e3q4adf0et1olzq90lnoqy","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-07","dj":"ONOMA","djKey":"ONOMA","dow":3,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-08","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":4,"fee":7000,"finalBs":22767,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-09","dj":"Chris IDH","djKey":"CHRIS IDH","dow":5,"fee":3500,"finalBs":37566,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-10","dj":"GORDO","djKey":"GORDO","dow":6,"fee":75000,"finalBs":124890,"finalSrc":"toast","d14Rev":38000,"d7Rev":38000,"d4Rev":38000,"d1Rev":68500,"d0Rev":74500,"tablesD4":4,"tablesFinal":10,"multD4":3.287,"eventId":"h4ghuco5n3qkdvet7uojfkn7ictohhiq","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-10","dj":"Andrea Oliva","djKey":"ANDREA OLIVA","dow":6,"fee":15000,"finalBs":61795,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-11","dj":"DENNIS CRUZ","djKey":"DENNIS CRUZ","dow":0,"fee":60000,"finalBs":123943,"finalSrc":"toast","d14Rev":0,"d7Rev":0,"d4Rev":12000,"d1Rev":36000,"d0Rev":44000,"tablesD4":1,"tablesFinal":9,"multD4":10.329,"eventId":"c72jnqjdloku0x52ts8a8bsnebpyiqf2","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-14","dj":"Cristian Perera","djKey":"CRISTIAN PERERA","dow":3,"fee":null,"finalBs":5736,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-15","dj":"Da Mike","djKey":"DA MIKE","dow":4,"fee":3500,"finalBs":59097,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-16","dj":"KASANGO","djKey":"KASANGO","dow":5,"fee":6000,"finalBs":59615,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-17","dj":"AABEL / SCENARIO","djKey":"AABEL SCENARIO","dow":6,"fee":13000,"finalBs":53206,"finalSrc":"toast","d14Rev":0,"d7Rev":500,"d4Rev":500,"d1Rev":6000,"d0Rev":16500,"tablesD4":1,"tablesFinal":10,"multD4":106.412,"eventId":"wu243bnxmmbj0nofgtacrfih5buopu3q","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-17","dj":"Gustavo Ibarra","djKey":"GUSTAVO IBARRA","dow":6,"fee":1500,"finalBs":57544,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-18","dj":"NOTRE DAME","djKey":"NOTRE DAME","dow":0,"fee":20000,"finalBs":157028,"finalSrc":"toast","d14Rev":10000,"d7Rev":25000,"d4Rev":65000,"d1Rev":85000,"d0Rev":108500,"tablesD4":13,"tablesFinal":21,"multD4":2.416,"eventId":"e2agvqakn1oc6lx7ajsina1a6pnlcndb","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-21","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":3587,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-22","dj":"Monkey Safari","djKey":"MONKEY SAFARI","dow":4,"fee":10000,"finalBs":39426,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-23","dj":"Sinego","djKey":"SINEGO","dow":5,"fee":6000,"finalBs":69221,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-24","dj":"STEVE LAWLER","djKey":"STEVE LAWLER","dow":6,"fee":8000,"finalBs":55439,"finalSrc":"toast","d14Rev":0,"d7Rev":0,"d4Rev":5500,"d1Rev":22000,"d0Rev":25500,"tablesD4":4,"tablesFinal":12,"multD4":10.08,"eventId":"uhxam8bhvdb1izyydr4vpnlsonzy722q","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-24","dj":"Liam Fitzgerald","djKey":"LIAM FITZGERALD","dow":6,"fee":2500,"finalBs":41657,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-25","dj":"SINEGO","djKey":"SINEGO","dow":0,"fee":6000,"finalBs":127320,"finalSrc":"toast","d14Rev":3000,"d7Rev":3000,"d4Rev":10000,"d1Rev":25000,"d0Rev":52000,"tablesD4":3,"tablesFinal":14,"multD4":12.732,"eventId":"hfoqm6d9y0wzwttt7bjgdjx0r1gvhyxj","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-28","dj":"Cristian Perera","djKey":"CRISTIAN PERERA","dow":3,"fee":null,"finalBs":7687,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-29","dj":"Valeron","djKey":"VALERON","dow":4,"fee":15000,"finalBs":40211,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-01-30","dj":"Super Flu","djKey":"SUPER FLU","dow":5,"fee":7000,"finalBs":46453,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-01-31","dj":"CALUSSA","djKey":"CALUSSA","dow":6,"fee":10000,"finalBs":63268,"finalSrc":"toast","d14Rev":0,"d7Rev":500,"d4Rev":2500,"d1Rev":12500,"d0Rev":18000,"tablesD4":3,"tablesFinal":11,"multD4":25.307,"eventId":"jqtdaq0gskwi672c1ojrn8su9g4wutxo","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-01-31","dj":"Kashoski","djKey":"KASHOSKI","dow":6,"fee":3500,"finalBs":44521,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-02-01","dj":"VALERON","djKey":"VALERON","dow":0,"fee":10000,"finalBs":72572,"finalSrc":"toast","d14Rev":3000,"d7Rev":8000,"d4Rev":12000,"d1Rev":18000,"d0Rev":21000,"tablesD4":4,"tablesFinal":8,"multD4":6.048,"eventId":"zxxz28p3frigc6lgru1lrk919bizyfl4","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-02-04","dj":"Kiko Franco","djKey":"KIKO FRANCO","dow":3,"fee":3500,"finalBs":67414,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-05","dj":"Caiiro","djKey":"CAIIRO","dow":4,"fee":10000,"finalBs":18487,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-06","dj":"Peace Control","djKey":"PEACE CONTROL","dow":5,"fee":10000,"finalBs":73260,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-02-07","dj":"OPENER  /  TOM&COLLINS","djKey":"OPENER TOM AND COLLINS","dow":6,"fee":7000,"finalBs":69395,"finalSrc":"toast","d14Rev":0,"d7Rev":2000,"d4Rev":8500,"d1Rev":24000,"d0Rev":37000,"tablesD4":5,"tablesFinal":22,"multD4":8.164,"eventId":"yk60izojwe7jo6iirnv46xkoy3qu5oib","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-02-07","dj":"Ramyen","djKey":"RAMYEN","dow":6,"fee":3500,"finalBs":58252,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-02-08","dj":"FRANKY RIZARDO","djKey":"FRANKY RIZARDO","dow":0,"fee":40000,"finalBs":86683,"finalSrc":"toast","d14Rev":16000,"d7Rev":27500,"d4Rev":27500,"d1Rev":44500,"d0Rev":55500,"tablesD4":5,"tablesFinal":14,"multD4":3.152,"eventId":"c0pjeurmzllbidzi2ljovpuo2ivs1uq8","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-02-11","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":491,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-12","dj":"Kaz James","djKey":"KAZ JAMES","dow":4,"fee":25000,"finalBs":41218,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-13","dj":"Ariel Vromen","djKey":"ARIEL VROMEN","dow":5,"fee":4000,"finalBs":49991,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-02-14","dj":"DJEFF B2B AWEN","djKey":"DJEFF AWEN","dow":6,"fee":17000,"finalBs":33668,"finalSrc":"toast","d14Rev":0,"d7Rev":7500,"d4Rev":12000,"d1Rev":20500,"d0Rev":20500,"tablesD4":3,"tablesFinal":5,"multD4":2.806,"eventId":"mu6lakomuy0g1qbaspd2ake1vvhpid98","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-02-14","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":51507,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-02-15","dj":"SILVIE LOTTO","djKey":"SILVIE LOTTO","dow":0,"fee":8000,"finalBs":139084,"finalSrc":"toast","d14Rev":10000,"d7Rev":10000,"d4Rev":47500,"d1Rev":59184,"d0Rev":71184,"tablesD4":9,"tablesFinal":16,"multD4":2.928,"eventId":"b9cvvqcs450b6jn5v446pjlh24xk79np","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-02-15","dj":"Cristian Lex","djKey":"CRISTIAN LEX","dow":0,"fee":500,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-18","dj":"Leo Gira","djKey":"LEO GIRA","dow":3,"fee":1000,"finalBs":12335,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-19","dj":"SOMMA","djKey":"SOMMA","dow":4,"fee":4500,"finalBs":21302,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-20","dj":"Nick Morgan","djKey":"NICK MORGAN","dow":5,"fee":8000,"finalBs":39125,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-02-21","dj":"PABLO FIERRO","djKey":"PABLO FIERRO","dow":6,"fee":25000,"finalBs":62554,"finalSrc":"toast","d14Rev":0,"d7Rev":0,"d4Rev":8500,"d1Rev":22500,"d0Rev":30500,"tablesD4":3,"tablesFinal":10,"multD4":7.359,"eventId":"r4aprjmxv8gv2rw83shepnt6xhuoubet","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-02-21","dj":"Kimonos","djKey":"KIMONOS","dow":6,"fee":10000,"finalBs":74135,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-02-22","dj":"BEDOUIN","djKey":"BEDOUIN","dow":0,"fee":70000,"finalBs":180943,"finalSrc":"toast","d14Rev":27000,"d7Rev":45500,"d4Rev":79000,"d1Rev":91500,"d0Rev":111500,"tablesD4":13,"tablesFinal":18,"multD4":2.29,"eventId":"i1jn2wct9fkyke4a9406lv9a5xvxgvz2","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-02-25","dj":"Onoma","djKey":"ONOMA","dow":3,"fee":null,"finalBs":22306,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-26","dj":"Malne","djKey":"MALNE","dow":4,"fee":7000,"finalBs":40086,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-02-27","dj":"AMOG","djKey":"AMOG","dow":5,"fee":2000,"finalBs":34854,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-02-28","dj":"AABEL DAMIAN LAZARUS","djKey":"AABEL DAMIAN LAZARUS","dow":6,"fee":60000,"finalBs":97180,"finalSrc":"toast","d14Rev":8000,"d7Rev":15000,"d4Rev":19000,"d1Rev":40000,"d0Rev":62000,"tablesD4":4,"tablesFinal":15,"multD4":5.115,"eventId":"zjnurwjr9qghn7lc0pqjsmehntwb7hdi","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-02-28","dj":"Augusto Yepes","djKey":"AUGUSTO YEPES","dow":6,"fee":4000,"finalBs":68467,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-01","dj":"MARCO CAROLA","djKey":"MARCO CAROLA","dow":0,"fee":120000,"finalBs":187240,"finalSrc":"toast","d14Rev":11000,"d7Rev":23000,"d4Rev":51000,"d1Rev":94000,"d0Rev":117000,"tablesD4":4,"tablesFinal":14,"multD4":3.671,"eventId":"yxpgde4izkl6hyad8dy6wc78vrd9vf8d","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-03-04","dj":"onoma","djKey":"ONOMA","dow":3,"fee":500,"finalBs":6131,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-05","dj":"KAZ JAMES","djKey":"KAZ JAMES","dow":4,"fee":25000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-05","dj":"Kimonos","djKey":"KIMONOS","dow":4,"fee":10000,"finalBs":52337,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-06","dj":"RONY SEIKALI","djKey":"RONY SEIKALI","dow":5,"fee":40000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-06","dj":"SINEGO","djKey":"SINEGO","dow":5,"fee":6000,"finalBs":63636,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-07","dj":"PRIVATE EVENT w/ RUFUS DU SOL","djKey":"PRIVATE EVENT W RUFUS DU SOL","dow":6,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-07","dj":"CLOSED FOR P.E","djKey":"CLOSED FOR P E","dow":6,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-07","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":47655,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-08","dj":"BOB MOSES","djKey":"BOB MOSES","dow":0,"fee":85000,"finalBs":143741,"finalSrc":"toast","d14Rev":0,"d7Rev":15500,"d4Rev":27500,"d1Rev":79500,"d0Rev":88500,"tablesD4":4,"tablesFinal":15,"multD4":5.227,"eventId":"ouw89r8qdqu6qqb85omhksypi0hr4dsb","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-03-08","dj":"SINEGO","djKey":"SINEGO","dow":0,"fee":6000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-11","dj":"Osoraro Okan","djKey":"OSORARO OKAN","dow":3,"fee":1000,"finalBs":304,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-12","dj":"Luca Saporito (audiofly)","djKey":"LUCA SAPORITO AUDIOFLY","dow":4,"fee":3500,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-12","dj":"AJ Christou","djKey":"AJ CHRISTOU","dow":4,"fee":4000,"finalBs":27543,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-13","dj":"Deer Jade","djKey":"DEER JADE","dow":5,"fee":10000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-13","dj":"Enoo Napa b2b Da Capo","djKey":"ENOO NAPA DA CAPO","dow":5,"fee":12000,"finalBs":30662,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-14","dj":"MIGUELLE & TONS","djKey":"MIGUELLE AND TONS","dow":6,"fee":15000,"finalBs":80268,"finalSrc":"toast","d14Rev":7000,"d7Rev":10000,"d4Rev":13000,"d1Rev":35500,"d0Rev":44000,"tablesD4":4,"tablesFinal":16,"multD4":6.174,"eventId":"xoedo6akhfiulpx92su8r3pgyd843vlo","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-03-14","dj":"Kadosh","djKey":"KADOSH","dow":6,"fee":3000,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-14","dj":"Dorian Craft","djKey":"DORIAN CRAFT","dow":6,"fee":3500,"finalBs":29527,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-15","dj":"MITA GAMI","djKey":"MITA GAMI","dow":0,"fee":45000,"finalBs":81785,"finalSrc":"toast","d14Rev":0,"d7Rev":14000,"d4Rev":28000,"d1Rev":59000,"d0Rev":69000,"tablesD4":6,"tablesFinal":14,"multD4":2.921,"eventId":"ar1n4ndtvgtjceqxh952gq6ousxj7z2h","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-03-15","dj":"Barut","djKey":"BARUT","dow":0,"fee":1000,"finalBs":34911,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-18","dj":"Lance","djKey":"LANCE","dow":3,"fee":1000,"finalBs":21539,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-19","dj":"Yung Omz","djKey":"YUNG OMZ","dow":4,"fee":3500,"finalBs":16480,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-19","dj":"Camilo Franco","djKey":"CAMILO FRANCO","dow":4,"fee":5000,"finalBs":41229,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-20","dj":"Tiffy Vera","djKey":"TIFFY VERA","dow":5,"fee":3000,"finalBs":49084,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-20","dj":"Da Mike","djKey":"DA MIKE","dow":5,"fee":3500,"finalBs":75926,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-21","dj":"ANDREA OLIVA","djKey":"ANDREA OLIVA","dow":6,"fee":12500,"finalBs":110703,"finalSrc":"toast","d14Rev":9000,"d7Rev":20500,"d4Rev":20500,"d1Rev":47500,"d0Rev":65500,"tablesD4":6,"tablesFinal":22,"multD4":5.4,"eventId":"ut14p9fxicte9osegxh0hns53hnay0q1","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-03-21","dj":"Poulardo","djKey":"POULARDO","dow":6,"fee":5000,"finalBs":62811,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-21","dj":"CJ Jeff","djKey":"CJ JEFF","dow":6,"fee":3500,"finalBs":59922,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-22","dj":"ROGER SANCHEZ","djKey":"ROGER SANCHEZ","dow":0,"fee":15000,"finalBs":151987,"finalSrc":"toast","d14Rev":7500,"d7Rev":42500,"d4Rev":69500,"d1Rev":77500,"d0Rev":109000,"tablesD4":16,"tablesFinal":23,"multD4":2.187,"eventId":"cqz1izpvila9jooljwda68l58j1boqac","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-03-22","dj":"Barut","djKey":"BARUT","dow":0,"fee":1000,"finalBs":48889,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-25","dj":"AAA","djKey":"AAA","dow":3,"fee":10000,"finalBs":45575,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-26","dj":"ADAM TEN","djKey":"ADAM TEN","dow":4,"fee":45000,"finalBs":123596,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-26","dj":"SHIMZA","djKey":"SHIMZA","dow":4,"fee":35000,"finalBs":70034,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-03-27","dj":"TOMAN","djKey":"TOMAN","dow":5,"fee":12000,"finalBs":86469,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-27","dj":"KAZ JAMES","djKey":"KAZ JAMES","dow":5,"fee":25000,"finalBs":75926,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-28","dj":"CAMELPHAT","djKey":"CAMELPHAT","dow":6,"fee":80000,"finalBs":258501,"finalSrc":"toast","d14Rev":109500,"d7Rev":157500,"d4Rev":163500,"d1Rev":198500,"d0Rev":198500,"tablesD4":24,"tablesFinal":27,"multD4":1.581,"eventId":"rsjix5ych577qm59vlcnm1edwg6mao47","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-03-28","dj":"MASON COLLECTIVE","djKey":"MASON COLLECTIVE","dow":6,"fee":15000,"finalBs":81576,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-28","dj":"MARTEN LOU","djKey":"MARTEN LOU","dow":6,"fee":10000,"finalBs":118551,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-03-29","dj":"LUCIANO","djKey":"LUCIANO","dow":0,"fee":70000,"finalBs":145977,"finalSrc":"toast","d14Rev":39500,"d7Rev":44500,"d4Rev":44500,"d1Rev":73000,"d0Rev":98000,"tablesD4":7,"tablesFinal":18,"multD4":3.28,"eventId":"ip4expi32du6r87rib5zrbyokjkmkctw","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-03-29","dj":"MIGUELLE & TONS","djKey":"MIGUELLE AND TONS","dow":0,"fee":15000,"finalBs":104127,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-03-29","dj":"ONOMA","djKey":"ONOMA","dow":0,"fee":500,"finalBs":15113,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-01","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":500,"finalBs":515,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-02","dj":"ECHONOMIST","djKey":"ECHONOMIST","dow":4,"fee":12000,"finalBs":14235,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-02","dj":"Blair","djKey":"BLAIR","dow":4,"fee":4000,"finalBs":35501,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-03","dj":"CHAMBORD","djKey":"CHAMBORD","dow":5,"fee":6000,"finalBs":35403,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-03","dj":"Kid Bamboo","djKey":"KID BAMBOO","dow":5,"fee":3000,"finalBs":55749,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-04-04","dj":"ZEEBA ft AVI live","djKey":"ZEEBA FT AVI LIVE","dow":6,"fee":10000,"finalBs":65511,"finalSrc":"toast","d14Rev":2500,"d7Rev":2500,"d4Rev":2500,"d1Rev":15500,"d0Rev":34500,"tablesD4":1,"tablesFinal":13,"multD4":26.204,"eventId":"b29rdq6faqin4ekilzsxz3gzh43wotxy","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-04-04","dj":"JESSICA BRANKA","djKey":"JESSICA BRANKA","dow":6,"fee":4000,"finalBs":72815,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-04","dj":"DMTRI","djKey":"DMTRI","dow":6,"fee":2500,"finalBs":44226,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-04-05","dj":"SHIMZA","djKey":"SHIMZA","dow":0,"fee":40000,"finalBs":172621,"finalSrc":"toast","d14Rev":0,"d7Rev":26500,"d4Rev":40000,"d1Rev":79500,"d0Rev":103500,"tablesD4":7,"tablesFinal":21,"multD4":4.316,"eventId":"bq7b9x7o7go4ptjex7uhi3mq5wdamzuu","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-04-05","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":30919,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-08","dj":"Leo Gira","djKey":"LEO GIRA","dow":3,"fee":1500,"finalBs":5299,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-09","dj":"YULIA NIKO","djKey":"YULIA NIKO","dow":4,"fee":8000,"finalBs":5673,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-09","dj":"AABEL","djKey":"AABEL","dow":4,"fee":3000,"finalBs":64572,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-10","dj":"BARON","djKey":"BARON","dow":5,"fee":4000,"finalBs":34663,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-10","dj":"Tom&Collins","djKey":"TOM AND COLLINS","dow":5,"fee":7000,"finalBs":56291,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-04-11","dj":"VANJEE","djKey":"VANJEE","dow":6,"fee":8000,"finalBs":72499,"finalSrc":"toast","d14Rev":0,"d7Rev":4000,"d4Rev":7000,"d1Rev":21500,"d0Rev":29000,"tablesD4":2,"tablesFinal":12,"multD4":10.357,"eventId":"vfajl9df5ax2r9siapuonm2erlk3dts9","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-04-11","dj":"TOM ZETA","djKey":"TOM ZETA","dow":6,"fee":3500,"finalBs":65847,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-11","dj":"DEMAY","djKey":"DEMAY","dow":6,"fee":4000,"finalBs":35869,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-04-12","dj":"DARMON B2B BARON","djKey":"DARMON BARON","dow":0,"fee":8000,"finalBs":134411,"finalSrc":"toast","d14Rev":0,"d7Rev":9000,"d4Rev":34500,"d1Rev":47500,"d0Rev":61500,"tablesD4":9,"tablesFinal":17,"multD4":3.896,"eventId":"bmdlbdbz4duj90zdq9ij7evaaxdca7fy","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-04-12","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":43828,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-15","dj":"Axel Beca","djKey":"AXEL BECA","dow":3,"fee":500,"finalBs":10726,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-16","dj":"ARIEL VROMEN/KIMONOS","djKey":"ARIEL VROMEN KIMONOS","dow":4,"fee":14000,"finalBs":30653,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-16","dj":"JIMI JULES","djKey":"JIMI JULES","dow":4,"fee":40000,"finalBs":60081,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-17","dj":"JEAN MARC","djKey":"JEAN MARC","dow":5,"fee":2500,"finalBs":39470,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-17","dj":"Chris IDH","djKey":"CHRIS IDH","dow":5,"fee":3500,"finalBs":22047,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-04-18","dj":"NICO DE ANDREA","djKey":"NICO DE ANDREA","dow":6,"fee":8000,"finalBs":58682,"finalSrc":"toast","d14Rev":4000,"d7Rev":7500,"d4Rev":7500,"d1Rev":19500,"d0Rev":27500,"tablesD4":2,"tablesFinal":9,"multD4":7.824,"eventId":"iiwjno4d5pxkr79oq4e3gwphsy016kz4","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-04-18","dj":"MONOBASE","djKey":"MONOBASE","dow":6,"fee":2500,"finalBs":46307,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-18","dj":"Sama","djKey":"SAMA","dow":6,"fee":1500,"finalBs":56557,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-04-19","dj":"ENOO NAPA b2b CAIIRO","djKey":"ENOO NAPA CAIIRO","dow":0,"fee":20000,"finalBs":114848,"finalSrc":"toast","d14Rev":4500,"d7Rev":12500,"d4Rev":18500,"d1Rev":43000,"d0Rev":58500,"tablesD4":4,"tablesFinal":14,"multD4":6.208,"eventId":"wtoc3qu6pvqq7e10agid2zql7iuofu3x","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-04-19","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":37241,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-22","dj":"Jay  V","djKey":"JAY V","dow":3,"fee":500,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-23","dj":"MEDNAS/naas/saad","djKey":"MEDNAS NAAS SAAD","dow":4,"fee":5000,"finalBs":14268,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-23","dj":"BUN XAPA","djKey":"BUN XAPA","dow":4,"fee":3500,"finalBs":42032,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-24","dj":"BARUT","djKey":"BARUT","dow":5,"fee":1000,"finalBs":29368,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-24","dj":"Rockin Morroccin","djKey":"ROCKIN MORROCCIN","dow":5,"fee":4000,"finalBs":52676,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-04-25","dj":"PATRICK TOPPING","djKey":"PATRICK TOPPING","dow":6,"fee":60000,"finalBs":81713,"finalSrc":"toast","d14Rev":40000,"d7Rev":40000,"d4Rev":54000,"d1Rev":81000,"d0Rev":88000,"tablesD4":7,"tablesFinal":15,"multD4":1.513,"eventId":"v5eayel7yfk71bp0czys4jqmirmeadkn","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-04-25","dj":"FLETCH","djKey":"FLETCH","dow":6,"fee":5000,"finalBs":47427,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-25","dj":"Apache","djKey":"APACHE","dow":6,"fee":6000,"finalBs":41180,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-04-26","dj":"BORA UZER","djKey":"BORA UZER","dow":0,"fee":20000,"finalBs":128908,"finalSrc":"toast","d14Rev":0,"d7Rev":11000,"d4Rev":21500,"d1Rev":45000,"d0Rev":67000,"tablesD4":4,"tablesFinal":18,"multD4":5.996,"eventId":"yzzfrjg8eusf7rcjycac4unp0hikddr0","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-04-26","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":20073,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-29","dj":"Onoma","djKey":"ONOMA","dow":3,"fee":500,"finalBs":4014,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-04-30","dj":"CARLITA","djKey":"CARLITA","dow":4,"fee":70000,"finalBs":140912,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-04-30","dj":"GUY GERBER","djKey":"GUY GERBER","dow":4,"fee":45000,"finalBs":79754,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-01","dj":"ADRIATIQUE","djKey":"ADRIATIQUE","dow":5,"fee":150000,"finalBs":467197,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-01","dj":"CHLOE CAILLET","djKey":"CHLOE CAILLET","dow":5,"fee":30000,"finalBs":105691,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-01","dj":"KAZ JAMES","djKey":"KAZ JAMES","dow":5,"fee":25000,"finalBs":100832,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-02","dj":"MESTIZA","djKey":"MESTIZA","dow":6,"fee":45000,"finalBs":235881,"finalSrc":"toast","d14Rev":91000,"d7Rev":130000,"d4Rev":145000,"d1Rev":169000,"d0Rev":178000,"tablesD4":13,"tablesFinal":17,"multD4":1.627,"eventId":"iuwp3gs7e2jx0qzbl49y1bnt6szbc2mr","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-02","dj":"JADEN THOMSON","djKey":"JADEN THOMSON","dow":6,"fee":5000,"finalBs":99923,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-02","dj":"MASON COLLECTIVE","djKey":"MASON COLLECTIVE","dow":6,"fee":20000,"finalBs":135388,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-03","dj":"SETH TROXLER","djKey":"SETH TROXLER","dow":0,"fee":60000,"finalBs":227159,"finalSrc":"toast","d14Rev":23000,"d7Rev":36000,"d4Rev":62000,"d1Rev":120000,"d0Rev":168000,"tablesD4":13,"tablesFinal":25,"multD4":3.664,"eventId":"h84hgevtvl6xayonsrm1cy0jbdi4a4o3","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-03","dj":"AFTER DARK","djKey":"AFTER DARK","dow":0,"fee":1000,"finalBs":134645,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-03","dj":"KIMONOS","djKey":"KIMONOS","dow":0,"fee":10000,"finalBs":22811,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-06","dj":"AXEL BECA","djKey":"AXEL BECA","dow":3,"fee":1000,"finalBs":24481,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-07","dj":"DARMON","djKey":"DARMON","dow":4,"fee":4000,"finalBs":7585,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-07","dj":"MASSUMA","djKey":"MASSUMA","dow":4,"fee":5000,"finalBs":60152,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-08","dj":"BARUT","djKey":"BARUT","dow":5,"fee":2500,"finalBs":7799,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-08","dj":"AMOG","djKey":"AMOG","dow":5,"fee":3500,"finalBs":47702,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-09","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":42858,"finalSrc":"toast","d14Rev":0,"d7Rev":5500,"d4Rev":13500,"d1Rev":20500,"d0Rev":20500,"tablesD4":4,"tablesFinal":6,"multD4":3.175,"eventId":"h688mc6sixudk8rjq2jdthybrmg8i9ah","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-09","dj":"TIFFY VERA","djKey":"TIFFY VERA","dow":6,"fee":4000,"finalBs":35072,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-09","dj":"GUSTAVO IBARRA","djKey":"GUSTAVO IBARRA","dow":6,"fee":1500,"finalBs":22114,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-10","dj":"APACHE","djKey":"APACHE","dow":0,"fee":6000,"finalBs":45560,"finalSrc":"toast","d14Rev":5000,"d7Rev":5000,"d4Rev":9500,"d1Rev":14000,"d0Rev":18000,"tablesD4":3,"tablesFinal":7,"multD4":4.796,"eventId":"db516hvzt5gf6s8w34pmgr4t261ymz5h","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-10","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":11917,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-13","dj":"LEX","djKey":"LEX","dow":3,"fee":1500,"finalBs":15020,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-14","dj":"MONKEY SAFARI / GAEB","djKey":"MONKEY SAFARI GAEB","dow":4,"fee":12000,"finalBs":20079,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-14","dj":"STEVE LAWLER","djKey":"STEVE LAWLER","dow":4,"fee":3000,"finalBs":19878,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-15","dj":"Mr BONES","djKey":"MR BONES","dow":5,"fee":2000,"finalBs":26268,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-15","dj":"AUGUSTO YEPES","djKey":"AUGUSTO YEPES","dow":5,"fee":4250,"finalBs":37554,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-16","dj":"KIMONOS","djKey":"KIMONOS","dow":6,"fee":10000,"finalBs":46827,"finalSrc":"toast","d14Rev":7500,"d7Rev":10500,"d4Rev":30500,"d1Rev":33500,"d0Rev":34500,"tablesD4":8,"tablesFinal":10,"multD4":1.535,"eventId":"xa3uhfsb6zoic41kgmyczqmulln1levi","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-16","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":60857,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-16","dj":"MAXI MERAKI  / POP UP MOMENTO","djKey":"MAXI MERAKI POP UP MOMENTO","dow":6,"fee":10000,"finalBs":39739,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-17","dj":"MONOLINK","djKey":"MONOLINK","dow":0,"fee":100000,"finalBs":153094,"finalSrc":"toast","d14Rev":22500,"d7Rev":46000,"d4Rev":73000,"d1Rev":82000,"d0Rev":89000,"tablesD4":9,"tablesFinal":13,"multD4":2.097,"eventId":"gl9v2u2gt1spvx065bp2l2nok6l4u9ad","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-17","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":28631,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-20","dj":"ONOMA","djKey":"ONOMA","dow":3,"fee":null,"finalBs":139,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-21","dj":"JAMIIE / MEJIAS","djKey":"JAMIIE MEJIAS","dow":4,"fee":7000,"finalBs":9580,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-21","dj":"APE DRUMS","djKey":"APE DRUMS","dow":4,"fee":8000,"finalBs":23167,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-22","dj":"TECHNASIA","djKey":"TECHNASIA","dow":5,"fee":5500,"finalBs":13887,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-22","dj":"CJ JEFF","djKey":"CJ JEFF","dow":5,"fee":2500,"finalBs":74195,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-23","dj":"STEVE LAWLER","djKey":"STEVE LAWLER","dow":6,"fee":8000,"finalBs":94061,"finalSrc":"toast","d14Rev":8000,"d7Rev":13500,"d4Rev":13500,"d1Rev":16500,"d0Rev":30500,"tablesD4":5,"tablesFinal":10,"multD4":6.967,"eventId":"mo12gvn1fzn5hh6nf4w6r1tgppv05wje","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-23","dj":"SIMON KIDZOO / CALUSSA","djKey":"SIMON KIDZOO CALUSSA","dow":6,"fee":2000,"finalBs":76855,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-23","dj":"NICK MORGAN","djKey":"NICK MORGAN","dow":6,"fee":8000,"finalBs":44376,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-24","dj":"TOM & COLLINS","djKey":"TOM AND COLLINS","dow":0,"fee":7000,"finalBs":146819,"finalSrc":"toast","d14Rev":28000,"d7Rev":38000,"d4Rev":60000,"d1Rev":92000,"d0Rev":92000,"tablesD4":16,"tablesFinal":24,"multD4":2.447,"eventId":"qvj41y5ecsawfvf893bll9cgbif5e9li","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-24","dj":"AFTER ARK","djKey":"AFTER ARK","dow":0,"fee":1000,"finalBs":77659,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-24","dj":"DA CAPO","djKey":"DA CAPO","dow":0,"fee":null,"finalBs":null,"finalSrc":null,"d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-25","dj":"PABLO FIERRO","djKey":"PABLO FIERRO","dow":1,"fee":20000,"finalBs":37215,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-27","dj":"LEX","djKey":"LEX","dow":3,"fee":500,"finalBs":8370,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-28","dj":"BARUT","djKey":"BARUT","dow":4,"fee":1000,"finalBs":2544,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-28","dj":"KIMONOS","djKey":"KIMONOS","dow":4,"fee":10000,"finalBs":42244,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-05-29","dj":"CAMERON JACK","djKey":"CAMERON JACK","dow":5,"fee":4000,"finalBs":12487,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-29","dj":"AMEME","djKey":"AMEME","dow":5,"fee":25000,"finalBs":53371,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-30","dj":"VANJEE","djKey":"VANJEE","dow":6,"fee":12000,"finalBs":102103,"finalSrc":"toast","d14Rev":16500,"d7Rev":16500,"d4Rev":30500,"d1Rev":47500,"d0Rev":49500,"tablesD4":8,"tablesFinal":14,"multD4":3.348,"eventId":"fhb5rmybmapu1axje6uaakrtjpjn5h36","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-30","dj":"TMPLE","djKey":"TMPLE","dow":6,"fee":3500,"finalBs":37177,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-05-30","dj":"DARMON","djKey":"DARMON","dow":6,"fee":4000,"finalBs":29543,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-05-31","dj":"BONTAN","djKey":"BONTAN","dow":0,"fee":10000,"finalBs":93865,"finalSrc":"toast","d14Rev":1500,"d7Rev":8500,"d4Rev":15500,"d1Rev":27000,"d0Rev":33000,"tablesD4":5,"tablesFinal":11,"multD4":6.056,"eventId":"wy1oskc2b88nzuvi64o9fq318suaypa3","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-05-31","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":30820,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-03","dj":"AXEL BECA","djKey":"AXEL BECA","dow":3,"fee":500,"finalBs":175,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-06-04","dj":"BOB MOSES","djKey":"BOB MOSES","dow":4,"fee":40000,"finalBs":41336,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-04","dj":"MEL","djKey":"MEL","dow":4,"fee":6000,"finalBs":8175,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-06-05","dj":"NINO (FR)","djKey":"NINO FR","dow":5,"fee":2500,"finalBs":11899,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-05","dj":"K.O.B.A","djKey":"K O B A","dow":5,"fee":2000,"finalBs":24471,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-06-06","dj":"AABEL","djKey":"AABEL","dow":6,"fee":3000,"finalBs":62389,"finalSrc":"toast","d14Rev":2500,"d7Rev":16000,"d4Rev":16000,"d1Rev":23500,"d0Rev":28500,"tablesD4":6,"tablesFinal":13,"multD4":3.899,"eventId":"oskmpwl0phjv82qgftwslk0bgx287mqj","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-06-06","dj":"AMOG","djKey":"AMOG","dow":6,"fee":2000,"finalBs":34656,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-06","dj":"JAMES MAC","djKey":"JAMES MAC","dow":6,"fee":3500,"finalBs":28076,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-06-07","dj":"CEDRIC GERVAIS","djKey":"CEDRIC GERVAIS","dow":0,"fee":15000,"finalBs":100144,"finalSrc":"toast","d14Rev":0,"d7Rev":11000,"d4Rev":15000,"d1Rev":34000,"d0Rev":43000,"tablesD4":5,"tablesFinal":17,"multD4":6.676,"eventId":"emso07kvwflsjs4ohwjrz7v8762vw047","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-06-07","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":31821,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-10","dj":"LEX","djKey":"LEX","dow":3,"fee":500,"finalBs":289,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-06-11","dj":"ONOMA","djKey":"ONOMA","dow":4,"fee":1000,"finalBs":484,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-11","dj":"OSCAAR","djKey":"OSCAAR","dow":4,"fee":2500,"finalBs":16025,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-06-12","dj":"K.O.B.A","djKey":"K O B A","dow":5,"fee":2000,"finalBs":23900,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-12","dj":"TIM ENGELHARDT","djKey":"TIM ENGELHARDT","dow":5,"fee":5000,"finalBs":25997,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-06-13","dj":"AMINE K","djKey":"AMINE K","dow":6,"fee":4000,"finalBs":37511,"finalSrc":"toast","d14Rev":3000,"d7Rev":6000,"d4Rev":12500,"d1Rev":25000,"d0Rev":26500,"tablesD4":4,"tablesFinal":13,"multD4":3.001,"eventId":"jhtwxpjaq63529xoynfzlxk39smx0f4a","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-06-13","dj":"AUGUSTO YEPES","djKey":"AUGUSTO YEPES","dow":6,"fee":4000,"finalBs":18638,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-13","dj":"MELOKO","djKey":"MELOKO","dow":6,"fee":4000,"finalBs":31111,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-06-14","dj":"ADAM TEN","djKey":"ADAM TEN","dow":0,"fee":30000,"finalBs":158296,"finalSrc":"toast","d14Rev":22500,"d7Rev":54500,"d4Rev":54500,"d1Rev":73000,"d0Rev":83000,"tablesD4":10,"tablesFinal":15,"multD4":2.905,"eventId":"njzxhohshrpkrd7fhxzdqrct9ijc65z7","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-06-14","dj":"DJ TENNIS","djKey":"DJ TENNIS","dow":0,"fee":25000,"finalBs":34682,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-17","dj":"ONOMA","djKey":"ONOMA","dow":3,"fee":1000,"finalBs":13049,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-06-18","dj":"BARUT","djKey":"BARUT","dow":4,"fee":1000,"finalBs":2103,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-18","dj":"RSQUARED","djKey":"RSQUARED","dow":4,"fee":4000,"finalBs":11818,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-06-19","dj":"GIOLI & ASSIA","djKey":"GIOLI AND ASSIA","dow":5,"fee":20000,"finalBs":13524,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-19","dj":"SAMM","djKey":"SAMM","dow":5,"fee":10000,"finalBs":45532,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-06-20","dj":"DARMON","djKey":"DARMON","dow":6,"fee":4000,"finalBs":59964,"finalSrc":"toast","d14Rev":5500,"d7Rev":8500,"d4Rev":12000,"d1Rev":24500,"d0Rev":31000,"tablesD4":7,"tablesFinal":18,"multD4":4.997,"eventId":"jn1ncfyk31bzvoeaal9f8vn5fpsvw6e2","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-06-20","dj":"DORIAN CRAFT","djKey":"DORIAN CRAFT","dow":6,"fee":3500,"finalBs":51173,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-20","dj":"FRANC FALA","djKey":"FRANC FALA","dow":6,"fee":4000,"finalBs":47412,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-06-21","dj":"MARTEN LOU","djKey":"MARTEN LOU","dow":0,"fee":10000,"finalBs":126254,"finalSrc":"toast","d14Rev":8000,"d7Rev":12000,"d4Rev":25000,"d1Rev":38000,"d0Rev":56000,"tablesD4":15,"tablesFinal":23,"multD4":5.05,"eventId":"iqtcgmjp2dfhd2q9sxbufv95fdmgbmly","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-06-21","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":52130,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-24","dj":"KIKO FRANCO","djKey":"KIKO FRANCO","dow":3,"fee":3000,"finalBs":15871,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-06-25","dj":"2NOMADS","djKey":"2NOMADS","dow":4,"fee":5000,"finalBs":55262,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-25","dj":"BENJA","djKey":"BENJA","dow":4,"fee":3500,"finalBs":42584,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-06-26","dj":"TOM ZETTA","djKey":"TOM ZETTA","dow":5,"fee":5000,"finalBs":52448,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-26","dj":"SINEGO","djKey":"SINEGO","dow":5,"fee":6500,"finalBs":48828,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-06-27","dj":"CALUSSA","djKey":"CALUSSA","dow":6,"fee":12000,"finalBs":49926,"finalSrc":"toast","d14Rev":500,"d7Rev":2500,"d4Rev":8500,"d1Rev":20500,"d0Rev":25000,"tablesD4":6,"tablesFinal":14,"multD4":5.874,"eventId":"i9gvv2xxkbqompnw45qhaxhzap9jegh3","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-06-27","dj":"AUGUSTO YEPES","djKey":"AUGUSTO YEPES","dow":6,"fee":4250,"finalBs":30413,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-06-27","dj":"GUSTAVO IBARRA","djKey":"GUSTAVO IBARRA","dow":6,"fee":2000,"finalBs":68159,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-06-28","dj":"THEMBA","djKey":"THEMBA","dow":0,"fee":15000,"finalBs":172603,"finalSrc":"toast","d14Rev":26000,"d7Rev":43500,"d4Rev":56000,"d1Rev":74000,"d0Rev":80000,"tablesD4":20,"tablesFinal":23,"multD4":3.082,"eventId":"onbog3plcvcttlzhehpn9myrjyuhhppb","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-06-28","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":1000,"finalBs":84669,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-01","dj":"AXEL BECA","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":12561,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-07-02","dj":"BARUT","djKey":"BARUT","dow":4,"fee":500,"finalBs":28750,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-02","dj":"AMOG","djKey":"AMOG","dow":4,"fee":1000,"finalBs":26510,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-07-03","dj":"ONOMA","djKey":"ONOMA","dow":5,"fee":2000,"finalBs":13130,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-03","dj":"JUANY BRAVO","djKey":"JUANY BRAVO","dow":5,"fee":3500,"finalBs":27477,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-07-04","dj":"PEACE CONTROL","djKey":"PEACE CONTROL","dow":6,"fee":10000,"finalBs":79706,"finalSrc":"toast","d14Rev":3000,"d7Rev":6000,"d4Rev":13500,"d1Rev":31500,"d0Rev":34500,"tablesD4":5,"tablesFinal":15,"multD4":5.904,"eventId":"zas3ftykszy6hfrbske4g3ghu6hguv3o","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-04","dj":"AMOG","djKey":"AMOG","dow":6,"fee":1000,"finalBs":28315,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-04","dj":"LUCAS SAPORITO","djKey":"LUCAS SAPORITO","dow":6,"fee":4000,"finalBs":33832,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-07-05","dj":"TOM&COLLINS","djKey":"TOM AND COLLINS","dow":0,"fee":7000,"finalBs":77799,"finalSrc":"toast","d14Rev":15000,"d7Rev":25000,"d4Rev":28500,"d1Rev":32000,"d0Rev":42000,"tablesD4":12,"tablesFinal":17,"multD4":2.73,"eventId":"a25pz7r6iuzokj1srtdbe36zwmv5uqzu","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-05","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":500,"finalBs":32188,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-08","dj":"LEX","djKey":"LEX","dow":3,"fee":500,"finalBs":105,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-07-09","dj":"BARUT","djKey":"BARUT","dow":4,"fee":500,"finalBs":24970,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-09","dj":"SPARROW","djKey":"SPARROW","dow":4,"fee":6500,"finalBs":39342,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-07-10","dj":"JENIA TERSOL b2b ECHONOMIST","djKey":"JENIA TERSOL ECHONOMIST","dow":5,"fee":12000,"finalBs":53542,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-10","dj":"ENOO NAPA","djKey":"ENOO NAPA","dow":5,"fee":7000,"finalBs":82916,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-07-11","dj":"BARUT","djKey":"BARUT","dow":6,"fee":500,"finalBs":15688,"finalSrc":"toast","d14Rev":3000,"d7Rev":3000,"d4Rev":4500,"d1Rev":13500,"d0Rev":14500,"tablesD4":2,"tablesFinal":7,"multD4":3.486,"eventId":"b3fjqje0cro4hhm0pj9lapz1og7rsdf2","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-11","dj":"ONOMA or BIRDS OF MIND","djKey":"ONOMA OR BIRDS OF MIND","dow":6,"fee":1000,"finalBs":36520,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-11","dj":"SAMANTHA LOVERIDGE","djKey":"SAMANTHA LOVERIDGE","dow":6,"fee":1000,"finalBs":72141,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Beach Club","date":"2026-07-12","dj":"JOEZI","djKey":"JOEZI","dow":0,"fee":12000,"finalBs":187594,"finalSrc":"toast","d14Rev":16500,"d7Rev":34000,"d4Rev":71000,"d1Rev":105000,"d0Rev":121000,"tablesD4":19,"tablesFinal":27,"multD4":2.642,"eventId":"doezxpcprf8qtyudvqb1all2wrv9ic44","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-12","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":500,"finalBs":74650,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-15","dj":"ONOMA","djKey":"ONOMA","dow":3,"fee":500,"finalBs":60,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-07-16","dj":"BEN STERLING","djKey":"BEN STERLING","dow":4,"fee":45000,"finalBs":38086,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"MILA Lounge","date":"2026-07-16","dj":"DARMON","djKey":"DARMON","dow":4,"fee":4000,"finalBs":18382,"finalSrc":"toast","d14Rev":null,"d7Rev":null,"d4Rev":null,"d1Rev":null,"d0Rev":null,"tablesD4":null,"tablesFinal":null,"multD4":null,"eventId":null,"scrapedAt":null},{"venue":"Casa Neos Lounge","date":"2026-07-17","dj":"LUCH","djKey":"LUCH","dow":5,"fee":null,"finalBs":2000,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":2000,"d0Rev":2000,"tablesD4":0,"tablesFinal":1,"multD4":null,"eventId":"yqm8q6fdj0kbvaj4xoi6jgbdzpwcw4kd","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-07-17","dj":"LAZARE","djKey":"LAZARE","dow":5,"fee":null,"finalBs":3500,"finalSrc":"fv","d14Rev":0,"d7Rev":3500,"d4Rev":3500,"d1Rev":3500,"d0Rev":3500,"tablesD4":1,"tablesFinal":1,"multD4":1,"eventId":"uzmzhox5ym6rtx2h3gcqj6g1gf0dzees","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-07-18","dj":"VITO (UK)","djKey":"VITO UK","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"ryekj8lnrqqz3q9yliar8dqhrg96psvy","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-18","dj":"BARUT","djKey":"BARUT","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"q8vn9181neki0fsz8crgn4pazprnd7wu","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-07-18","dj":"ANGELOS","djKey":"ANGELOS","dow":6,"fee":null,"finalBs":1000,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":1000,"d1Rev":1000,"d0Rev":1000,"tablesD4":1,"tablesFinal":1,"multD4":1,"eventId":"rzt47kplb1yphaiftgp0dazh5barnz0m","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-07-19","dj":"KAZ JAMES","djKey":"KAZ JAMES","dow":0,"fee":null,"finalBs":47000,"finalSrc":"fv","d14Rev":6000,"d7Rev":14000,"d4Rev":29000,"d1Rev":47000,"d0Rev":47000,"tablesD4":9,"tablesFinal":11,"multD4":1.621,"eventId":"bhv61fopi0au52egpi7pmnoqnsprawkh","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-19","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"k5mc6rwl8l9vnp2sgxbpl6s27tcikpp6","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-07-22","dj":"BARUT","djKey":"BARUT","dow":3,"fee":null,"finalBs":500,"finalSrc":"fv","d14Rev":0,"d7Rev":500,"d4Rev":500,"d1Rev":500,"d0Rev":500,"tablesD4":1,"tablesFinal":1,"multD4":1,"eventId":"ikp921xpzdduoiomw1b354lqhl1vrtm2","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-23","dj":"BARUT","djKey":"BARUT","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"ulluw6ximbhk33ie4rs2574t31kd9cgk","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-07-23","dj":"BARON | NO PHONES","djKey":"BARON NO PHONES","dow":4,"fee":null,"finalBs":4500,"finalSrc":"fv","d14Rev":2500,"d7Rev":4500,"d4Rev":4500,"d1Rev":4500,"d0Rev":4500,"tablesD4":2,"tablesFinal":2,"multD4":1,"eventId":"z8y50feudynrk59qzyqrqda3eyyv0dcu","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-24","dj":"Mal?ne Morez","djKey":"MAL NE MOREZ","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"tunxy8lpn8wsw6fgftq897j2mzm33l6c","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-07-24","dj":"XINOBI","djKey":"XINOBI","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"xwerckecf3edru4maoz8n683t4yyhoa8","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-07-25","dj":"MARIAN","djKey":"MARIAN","dow":6,"fee":null,"finalBs":13500,"finalSrc":"fv","d14Rev":10500,"d7Rev":13500,"d4Rev":13500,"d1Rev":13500,"d0Rev":13500,"tablesD4":7,"tablesFinal":7,"multD4":1,"eventId":"ub75v9l2gqazfcv7xoph1010pyeoeavm","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-25","dj":"AMOG","djKey":"AMOG","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"pptwbni6yqjbkw2c7cxmuzi2gkufgg5c","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-07-25","dj":"DARMON","djKey":"DARMON","dow":6,"fee":null,"finalBs":1000,"finalSrc":"fv","d14Rev":0,"d7Rev":1000,"d4Rev":1000,"d1Rev":1000,"d0Rev":1000,"tablesD4":1,"tablesFinal":1,"multD4":1,"eventId":"qun10yp3igcsagk69uzmmpuli1ay2akc","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-07-26","dj":"AMOG","djKey":"AMOG","dow":0,"fee":null,"finalBs":3000,"finalSrc":"fv","d14Rev":3000,"d7Rev":3000,"d4Rev":3000,"d1Rev":3000,"d0Rev":3000,"tablesD4":2,"tablesFinal":2,"multD4":1,"eventId":"f8dpai5r3qb9fzumitl4ljt30d3e0s5v","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-26","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"pgz7s7sodib1w0rtwz5ywl5atqn6fqb7","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-07-29","dj":"AXEL BECA","djKey":"AXEL BECA","dow":3,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"b1074lzitmwpsnl4rq1lbyypjzettr8v","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-30","dj":"BARUT","djKey":"BARUT","dow":4,"fee":null,"finalBs":2000,"finalSrc":"fv","d14Rev":2000,"d7Rev":2000,"d4Rev":2000,"d1Rev":2000,"d0Rev":2000,"tablesD4":1,"tablesFinal":1,"multD4":1,"eventId":"fig04dinf41t48f02ehamyiuye25dqza","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-07-30","dj":"SIS","djKey":"SIS","dow":4,"fee":null,"finalBs":2000,"finalSrc":"fv","d14Rev":2000,"d7Rev":2000,"d4Rev":2000,"d1Rev":2000,"d0Rev":2000,"tablesD4":1,"tablesFinal":1,"multD4":1,"eventId":"vhjryjlysq8pyqdp49gurf6pojvy4g25","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-07-31","dj":"BHASKAR","djKey":"BHASKAR","dow":5,"fee":null,"finalBs":3000,"finalSrc":"fv","d14Rev":3000,"d7Rev":3000,"d4Rev":3000,"d1Rev":3000,"d0Rev":3000,"tablesD4":2,"tablesFinal":2,"multD4":1,"eventId":"e1w95dfendscgq0tvbwv5tk36q7lcz4i","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-01","dj":"","djKey":"","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"yhbtiojfhu9czbuv5opeor9w7i46nme5","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-01","dj":"ONOMA","djKey":"ONOMA","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"peyuj5fhuvuhpnl9b78jxoqf3ecafup1","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-01","dj":"AMOG","djKey":"AMOG","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"wbi0lgeivigrzvnslb5l4ray5wcasx3t","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-02","dj":"","djKey":"","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"o4e1172cgd712iz36x0hkmuwa9z4807o","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-02","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"wq1rbcqygj0zhnlgfvv39yercbs30hwu","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-05","dj":"","djKey":"","dow":3,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"r73lsadl4p9pdbhahtrr4wcb4gmiw905","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-06","dj":"BARUT","djKey":"BARUT","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"h002dluy10wbocztyckq85cohinmr32t","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-06","dj":"SUPER FLU","djKey":"SUPER FLU","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"mnx2mnmjxm6nlsukn1yuy9quz1atcrrl","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-07","dj":"AMOG","djKey":"AMOG","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"z0u8iwt2q99916kd8z8rpgxvb5cr3ngs","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-07","dj":"JESSICA BRANKKA","djKey":"JESSICA BRANKKA","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"k9l8557ttmejhhpvlexbny1oy7xzxipw","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-08","dj":"","djKey":"","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"pjnk52n3wge5xvxsl7v9q3lab34y33tl","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-08","dj":"KIKO FRANCO","djKey":"KIKO FRANCO","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"c6u47nnpnwbc3wqgbxwsakab4cszkimy","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-08","dj":"MARCO LYS","djKey":"MARCO LYS","dow":6,"fee":null,"finalBs":3000,"finalSrc":"fv","d14Rev":3000,"d7Rev":3000,"d4Rev":3000,"d1Rev":3000,"d0Rev":3000,"tablesD4":1,"tablesFinal":1,"multD4":1,"eventId":"w8eyneujx0kuuehn2v2kqtircr70d9wm","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-09","dj":"NOTRE DAME","djKey":"NOTRE DAME","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"bl7x9zi1cpa18tkunkgtmb1l7h01z7w2","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-09","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"ckiajyiaus5vu5suap9c7kzwrl5w4i35","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-12","dj":"","djKey":"","dow":3,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"xklxq45fwbk23hiqhtjokkz1senqj6bc","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-13","dj":"ONOMA","djKey":"ONOMA","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"peakuxamy2osc2gsocntvs1a5mqjlhjg","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-13","dj":"TOM & COLLINS","djKey":"TOM AND COLLINS","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"kb51l7noerfstcu4ce6jz61j6kd8symz","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-14","dj":"BARUT","djKey":"BARUT","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"hn93qsljkh46tzj0nj1jmzucmcvmy1za","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-14","dj":"NICO BERNARDINI","djKey":"NICO BERNARDINI","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"k4xwjzz1mfnfr35h3i0ywelkchmh1ng6","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-15","dj":"ARIEL VROMEN","djKey":"ARIEL VROMEN","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"bmhwefmiz2m58bliv33sv4n9y5o9feyh","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-15","dj":"DARMON","djKey":"DARMON","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"pho8t43ozk2l5l45vxhy4a4s4nhugxf6","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-15","dj":"BARUT","djKey":"BARUT","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"favmuu9st8633r2lxst4anvyce5ymkmd","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-16","dj":"DJEFF","djKey":"DJEFF","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"l0flq3rcy86w2rwf1mm0khnf3ksvd7yi","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-16","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"x02eboomloyz1xce5lel3p3hqa8chkp4","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-19","dj":"","djKey":"","dow":3,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"vikkgdprambq8cjd0ioljv3y9tfb1ouc","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-20","dj":"BARUT","djKey":"BARUT","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"d9g8qmdw1sjancisr5qm05qgcjp20ptn","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-20","dj":"OMRI","djKey":"OMRI","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"j1ewueh6qu7hg8prl6mauuok5ftakmrf","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-21","dj":"","djKey":"","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"ec84vy5ia2nw4ywl2vy9au63f0271gyf","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-21","dj":"AUGUSTO YEPES","djKey":"AUGUSTO YEPES","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"hft6v0vdfvwmido5jyuq49got8jt9wt6","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-22","dj":"BARUT","djKey":"BARUT","dow":6,"fee":null,"finalBs":1500,"finalSrc":"fv","d14Rev":1500,"d7Rev":1500,"d4Rev":1500,"d1Rev":1500,"d0Rev":1500,"tablesD4":1,"tablesFinal":1,"multD4":1,"eventId":"krfjsfzlfji631rk508msxeowmbo922a","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-22","dj":"ROCKIN MOROCCIN","djKey":"ROCKIN MOROCCIN","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"fpdyer3tbn19j0v9vqgop52w6cot0vf5","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-22","dj":"AJNA","djKey":"AJNA","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"x8cneulisd4edcfovgt1xjw4tt4hxnsw","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-23","dj":"MONKEY SAFARI","djKey":"MONKEY SAFARI","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"byx53ieeljqv801m4jljj1uui4zx5gtm","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-23","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"nx8vqwhnqudmxpfxhzevrp7tmwsu6yzh","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-26","dj":"","djKey":"","dow":3,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"mkh46qihlqab2ln4fmrd0inxiq30vspv","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-27","dj":"ONOMA","djKey":"ONOMA","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"dz3z27vkaaozify689u0l7w6y77e684x","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-27","dj":"DIFFER","djKey":"DIFFER","dow":4,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"xkd0l7b28mifvfc9uat0nmxp8gd7p1r7","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-28","dj":"BARUT","djKey":"BARUT","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"ncbt9czjhpc10tone1dtodduya3pahat","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-28","dj":"ONOMA","djKey":"ONOMA","dow":5,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"rxm6w9uyxbielz8m1gpoqgdfa3jogv8g","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Beach Club","date":"2026-08-29","dj":"ONOMA","djKey":"ONOMA","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"rgsldfn0lzy3y063pthc6qcuibxdlu64","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-29","dj":"DA MIKE","djKey":"DA MIKE","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"ksvjrr939emazngg9zsr1c6suurelfig","scrapedAt":"2026-07-17"},{"venue":"MILA Lounge","date":"2026-08-29","dj":"DARMON","djKey":"DARMON","dow":6,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"bxfglvn0ypm7opxj3a3v8rwskt88dzxl","scrapedAt":"2026-07-17"},{"venue":"Casa Neos Lounge","date":"2026-08-30","dj":"AFTERDARK","djKey":"AFTERDARK","dow":0,"fee":null,"finalBs":0,"finalSrc":"fv","d14Rev":0,"d7Rev":0,"d4Rev":0,"d1Rev":0,"d0Rev":0,"tablesD4":0,"tablesFinal":0,"multD4":null,"eventId":"eycjc23e9e36l0xxhwubopp47g9og2ik","scrapedAt":"2026-07-17"}];



var _fcastActiveVenue = 0;
var _fcastActiveView = 'venue'; // 'venue' or 'all'
var FCAST_VENUES = ['Casa Neos Beach Club','MILA Lounge','Casa Neos Lounge','HONO Lounge'];

function _fmtK(n){ return n>=1000?'$'+(n/1000).toFixed(1)+'k':'$'+n; }
function _fmtMoney(n){ return n?'$'+n.toLocaleString():'?'; }
function _daysTo(dateStr){
  var now = new Date(); now.setHours(0,0,0,0);
  var d = new Date(dateStr+'T12:00:00'); d.setHours(0,0,0,0);
  return Math.round((d-now)/86400000);
}
/* Forecast row filters: chart = next N from today (any date); details/pickup = today through +1 month */
function _fcastFromToday(events){
  return (events||[]).filter(function(e){ return _daysTo(e.date) >= 0; });
}
function _fcastMonthEndDate(){
  var now = new Date(); now.setHours(0,0,0,0);
  var end = new Date(now);
  end.setMonth(end.getMonth()+1);
  return end;
}
function _fcastWithinOneMonth(events){
  var now = new Date(); now.setHours(0,0,0,0);
  var end = _fcastMonthEndDate();
  return (events||[]).filter(function(e){
    var d = new Date(e.date+'T12:00:00'); d.setHours(0,0,0,0);
    return d >= now && d <= end;
  });
}
function _fcastSchedRows(venue, date){
  if(typeof SCHED==='undefined') return [];
  return SCHED.filter(function(r){
    if(!r||!r.d||r._s==='empty') return false;
    return (r.v||r.venue)===venue && r.d===date;
  });
}
function _fcastApplyLiveRow(e){
  if(!e) return e;
  var live = window._forecastLive;
  if(!live || !live.events) return e;
  var key = (e.venue + '_' + e.date).replace(/[^a-zA-Z0-9_-]/g, '_');
  var row = live.events[key];
  if(!row) return e;
  if(row.totalRevenue != null && (row.hasData || row.totalRevenue>0 || e.totalRevenue==null)) e.totalRevenue = row.totalRevenue;
  if(row.bookedTables != null && (row.hasData || row.bookedTables>0 || !e.bookedTables)) e.bookedTables = row.bookedTables;
  if(row.totalTables != null && (row.hasData || row.totalTables>0 || !e.totalTables)) e.totalTables = row.totalTables;
  if(row.dj != null && row.dj !== '') e.dj = row.dj;
  if(row.tierSummary) e.tierSummary = row.tierSummary;
  if(row.hasData != null) e.hasData = row.hasData;
  if(row._source) e._source = row._source;
  return e;
}
/* Merge baked FORECAST_DATA with live SCHED — SCHED is source of truth for upcoming show list + fees. */
function _fcastEventKey(date, dj){
  return String(date||'')+'|'+String(dj||'').toUpperCase().replace(/\s+/g,' ').trim();
}
function _fcastVenueEvents(vname){
  var fcByKey={}, fcByDate={};
  (FORECAST_DATA||[]).forEach(function(e){
    if(!e||e.venue!==vname) return;
    fcByKey[_fcastEventKey(e.date, e.dj)]=e;
    if(!fcByDate[e.date]) fcByDate[e.date]=e;
  });
  var seen={}, list=[];
  function pushEntry(entry){
    var k=_fcastEventKey(entry.date, entry.dj);
    if(seen[k]) return;
    seen[k]=true;
    list.push(_fcastEnrich(_fcastApplyLiveRow(entry), true));
  }
  if(typeof SCHED!=='undefined'){
    SCHED.forEach(function(r){
      if(!r||!r.d||r._s==='empty') return;
      if((r.v||r.venue)!==vname) return;
      if(_daysTo(r.d)<0) return;
      var dj=r.dj||'';
      var fc=fcByKey[_fcastEventKey(r.d, dj)]||fcByDate[r.d];
      if(fc){
        var entry=fc;
        if(dj&&(!entry.dj||/^\?+$/.test(entry.dj)||entry.dj==='TBD'||entry.dj==='TBA')) entry.dj=dj;
        pushEntry(entry);
      } else {
        pushEntry({
          venue:vname, date:r.d, dj:dj,
          bookedTables:0, totalTables:0, totalRevenue:0,
          tierSummary:{}, hasData:false, _fromSched:true
        });
      }
    });
  }
  (FORECAST_DATA||[]).forEach(function(e){
    if(!e||e.venue!==vname) return;
    if(_daysTo(e.date)<0) return;
    pushEntry(e);
  });
  list.sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:0; });
  return list;
}

/* For a forecast event, get fee + dj name from SCHED and compute bsTarget via ROI rules */
function _fcastEnrich(e, force){
  if(!e) return e;
  if(!force && e._enriched) return e;
  _fcastApplyLiveRow(e);
  var matches = _fcastSchedRows(e.venue, e.date);
  var match = matches[0];
  if(matches.length > 1 && e.dj){
    var djUp = String(e.dj).toUpperCase();
    var byDj = matches.find(function(r){ return String(r.dj||'').toUpperCase()===djUp; });
    if(byDj) match = byDj;
  }
  var fee = (match && (match.fee!=null ? match.fee : match.cost)) || e.djCost || 0;
  e.djCost = fee;
  if(match && match.dj && (!e.dj || /^\?+$/.test(e.dj) || e.dj==='TBD' || e.dj==='TBA')){
    e.dj = match.dj;
  }
  var tgtRow = (match && typeof showTargets==='function') ? showTargets(match) : null;
  /* A night that is over keeps the targets saved for it. Venue ROI Rules only drive today and later. */
  var frozenNight = !!(tgtRow && typeof isPastPerformanceDate==='function' && isPastPerformanceDate(e.date) && (tgtRow.bs_m != null || tgtRow.roi_t != null));
  var roi = (!frozenNight && typeof venueRoiLookup==='function') ? venueRoiLookup(e.venue, e.date, fee) : null;
  e.bsTarget = (roi && roi.bsTarget) ? roi.bsTarget
    : (tgtRow && tgtRow.bs_m != null) ? +tgtRow.bs_m
    : (match && match.bs_m != null) ? +match.bs_m : null;
  e.roiTarget = (roi && roi.roiTarget) ? roi.roiTarget
    : (tgtRow && tgtRow.roi_t != null) ? +tgtRow.roi_t
    : (match && match.roi_t != null) ? +match.roi_t
    : (fee > 0 && e.bsTarget) ? Math.round(e.bsTarget/fee*10)/10 : null;
  if(match && match.bs_a != null) e._toastActual = match.bs_a;
  e._enriched = true;
  return e;
}
function refreshForecastRoiCache(){
  if(typeof FORECAST_DATA==='undefined'||!Array.isArray(FORECAST_DATA)) return;
  FORECAST_DATA.forEach(function(e){
    if(!e) return;
    e._enriched=false;
    e.bsTarget=null;
    _fcastEnrich(e, true);
  });
}

/* ?? Pacing sparkline ??????????????????????????????????????????????????????
   pacingObj: { "YYYY-MM-DD": {tables, revenue}, ... }
   capacity:  totalTables for the event (cap line)
   Returns an inline SVG string (80?30px).
   ?????????????????????????????????????????????????????????????????????????? */
function _sparkline(pacingObj, capacity){
  if(!pacingObj) return '<span style="color:var(--ink4);font-size:9px">No data yet</span>';
  var days = Object.keys(pacingObj).sort();
  if(!days.length) return '<span style="color:var(--ink4);font-size:9px">No data yet</span>';
  var vals = days.map(function(d){ return (pacingObj[d]&&pacingObj[d].tables)||0; });
  var maxV = capacity || Math.max.apply(null,vals) || 1;
  var W=84, H=30, pad=3;
  var w=W-pad*2, h=H-pad*2;
  var n=vals.length;
  function px(i){ return pad + (n===1?w/2:i/(n-1)*w); }
  function py(v){ return pad+h - Math.min(1,v/maxV)*h; }
  var capY = py(maxV);
  var pts = vals.map(function(v,i){ return px(i)+','+py(v); }).join(' ');
  var col = vals[vals.length-1]>=maxV*0.8?'#22c55e':vals[vals.length-1]>=maxV*0.4?'#f59e0b':'#60a5fa';
  var svg = '<svg width="'+W+'" height="'+H+'" style="vertical-align:middle">'
    + '<line x1="'+pad+'" y1="'+capY+'" x2="'+(W-pad)+'" y2="'+capY+'" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="2,2"/>'
    + '<polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>';
  vals.forEach(function(v,i){
    svg += '<circle cx="'+px(i)+'" cy="'+py(v)+'" r="2" fill="'+col+'"/>';
  });
  svg += '<text x="'+(W-pad)+'" y="'+(H-1)+'" text-anchor="end" font-size="7" fill="'+col+'">'+vals[vals.length-1]+(capacity?'/'+capacity:'')+'</text>';
  svg += '</svg>';
  return svg;
}

/** DJ name for Forecast UI ? keep ? placeholders as entered. */
function _fcastDjName(dj){
  if(dj==null) return '';
  return String(dj).trim();
}

/** Day-over-day pace: Today ALWAYS = Sales-export FORECAST (fallbackRev).
 *  Firebase pacing is history only (Yesterday) ? never override Today's Actual. */
function _fcastDayDelta(venue, date, fallbackRev, fallbackTables){
  var key = (venue + '_' + date).replace(/[^a-zA-Z0-9_-]/g, '_');
  var hist = window._pacingData ? window._pacingData[key] : null;
  var days = hist ? Object.keys(hist).sort() : [];
  var todayRev = fallbackRev != null ? fallbackRev : 0;
  var todayTbl = fallbackTables != null ? fallbackTables : 0;
  var prevRev = null, prevTbl = null, prevDay = null, latestDay = null;
  // Miami calendar "today" for snapshot selection
  var miamiToday = (function(){
    try{
      var fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
      return fmt.format(new Date());
    }catch(e){ return new Date().toISOString().slice(0,10); }
  })();
  if(days.length){
    latestDay = days[days.length - 1];
    // "Yesterday" must be the prior Miami calendar day. Never present a
    // stale snapshot from several days ago as yesterday's position.
    var yDate=new Date(miamiToday+'T12:00:00');
    yDate.setDate(yDate.getDate()-1);
    var yStr=yDate.getFullYear()+'-'+String(yDate.getMonth()+1).padStart(2,'0')+'-'+String(yDate.getDate()).padStart(2,'0');
    if(hist[yStr]){
      prevDay=yStr;
      var prev=hist[yStr]||{};
      prevRev=prev.revenue!=null?prev.revenue:null;
      prevTbl=prev.tables!=null?prev.tables:null;
    }
  }
  var bodRev=null, bodTbl=null, bodDay=null;
  if(hist && hist[miamiToday]){
    bodDay=miamiToday;
    var bod=hist[bodDay]||{};
    bodRev=bod.revenue!=null?bod.revenue:null;
    bodTbl=bod.tables!=null?bod.tables:null;
  }
  var weekStartRev=null, weekStartTbl=null, weekStartDay=null;
  try{
    var mt=new Date(miamiToday+'T12:00:00');
    var dow=mt.getDay();
    var mon=new Date(mt); mon.setDate(mt.getDate()-(dow===0?6:dow-1));
    var monStr=mon.getFullYear()+'-'+String(mon.getMonth()+1).padStart(2,'0')+'-'+String(mon.getDate()).padStart(2,'0');
    if(hist && hist[monStr]){
      weekStartDay=monStr;
      var ws=hist[weekStartDay]||{};
      weekStartRev=ws.revenue!=null?ws.revenue:null;
      weekStartTbl=ws.tables!=null?ws.tables:null;
    }
  }catch(e){}
  return {
    todayRev: todayRev, todayTbl: todayTbl,
    prevRev: prevRev, prevTbl: prevTbl,
    prevDay: prevDay, latestDay: latestDay,
    bodRev: bodRev, bodTbl: bodTbl, bodDay: bodDay,
    weekStartRev: weekStartRev, weekStartTbl: weekStartTbl, weekStartDay: weekStartDay,
    dRev: prevRev == null ? null : (todayRev - prevRev),
    dTbl: prevTbl == null ? null : (todayTbl - prevTbl),
    dBod: bodRev == null ? null : (todayRev - bodRev),
    dWeek: weekStartRev == null ? null : (todayRev - weekStartRev),
    hasPrev: prevRev != null,
    hasBod: bodRev != null,
    hasWeek: weekStartRev != null
  };
}

/* ---- LIVE: day-of Toast Bottle Service (all venues) ---- */
var _livePrevBs = {};
var _liveAnimTok = 0;
function _liveMiamiParts(){
  var fmt = new Intl.DateTimeFormat('en-US', {
    timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hour12:false
  });
  var parts={};
  fmt.formatToParts(new Date()).forEach(function(p){ if(p.type!=='literal') parts[p.type]=p.value; });
  var hour = parts.hour==='24' ? 0 : +parts.hour;
  return { dateStr: parts.year+'-'+parts.month+'-'+parts.day, hour:hour, minute:+parts.minute };
}
function _liveBizDate(){
  var p=_liveMiamiParts();
  // After midnight until 5am still belongs to last night's show (Toast BS window)
  if(p.hour < 5){
    var d=new Date(p.dateStr+'T12:00:00'); d.setDate(d.getDate()-1);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  return p.dateStr;
}
function _liveWindowActive(){
  var h=_liveMiamiParts().hour;
  return h>=23 || h<5;
}
function _liveFmtMoney(n){
  if(n==null || !isFinite(n)) return '?';
  return '$'+Math.round(n).toLocaleString();
}
function _liveAnimateMoney(el, from, to, deltaEl){
  if(!el) return;
  from = from==null ? 0 : +from;
  to = to==null ? 0 : +to;
  if(to <= from || !isFinite(to)){
    el.textContent = _liveFmtMoney(to);
    return;
  }
  var tok = ++_liveAnimTok;
  var t0 = performance.now();
  var dur = 900;
  function frame(now){
    if(tok !== _liveAnimTok) return;
    var t = Math.min(1, (now - t0) / dur);
    var ease = 1 - Math.pow(1 - t, 3);
    var val = from + (to - from) * ease;
    el.textContent = _liveFmtMoney(val);
    if(t < 1) requestAnimationFrame(frame);
    else {
      el.textContent = _liveFmtMoney(to);
      if(deltaEl && to > from){
        deltaEl.textContent = '+$' + Math.round(to - from).toLocaleString();
        deltaEl.className = 'live-delta';
      }
    }
  }
  requestAnimationFrame(frame);
}
function refreshLive(){
  var btn = document.getElementById('liveRefreshBtn');
  if(btn){ btn.textContent = 'Pulling Toast?'; btn.disabled = true; }
  var prevAt = (window._liveNight && window._liveNight.updatedAt) || '';
  var cfg = window._rdgConfig || {};
  var url = (cfg.liveRefreshUrl || '').trim();
  // Never accept GitHub PATs from Firebase/browser config ? that path leaked tokens publicly.

  function done(ok, msg){
    if(btn){ btn.textContent = 'Refresh'; btn.disabled = false; }
    if(msg){
      var tip = document.getElementById('liveRefreshTip');
      if(!tip){
        tip = document.createElement('div');
        tip.id = 'liveRefreshTip';
        tip.style.cssText = 'font-size:11px;margin:0 0 10px;color:var(--ink3)';
        var body = document.getElementById('liveBody');
        if(body && body.parentNode) body.parentNode.insertBefore(tip, body);
      }
      tip.textContent = msg;
      tip.style.color = ok ? '#0f766e' : '#b91c1c';
    }
    renderLive(true);
  }

  function pollUntilUpdated(tries){
    tries = tries || 0;
    if(tries > 45){
      done(false, 'Toast pull timed out ? check Sanity / GitHub Actions Live Refresh.');
      return;
    }
    var cur = (window._liveNight && window._liveNight.updatedAt) || '';
    var req = window._liveRefreshRequest || {};
    if((cur && cur !== prevAt) || req.status === 'done' || req.status === 'failed'){
      done(req.status !== 'failed', req.message || (cur && cur !== prevAt ? 'Toast LIVE updated.' : 'Refresh finished.'));
      return;
    }
    // Faster poll ? Firebase usually updates as soon as the worker finishes
    setTimeout(function(){ pollUntilUpdated(tries + 1); }, 1200);
  }

  // Mark request in Firebase (Sanity + workers can see it)
  if(window._fbDb){
    window._fbDb.ref('rdg/liveRefreshRequest').set({
      status: 'pending',
      requestedAt: new Date().toISOString(),
      source: 'dashboard_refresh_btn'
    }).catch(function(){});
  }

  var kick = Promise.resolve(null);
  if(url){
    kick = fetch(url.replace(/\/$/, '') + (url.indexOf('/live-refresh') >= 0 ? '' : '/live-refresh'), {
      method: 'POST',
      headers: Object.assign(
        { 'Content-Type': 'application/json' },
        cfg.liveRefreshKey ? { 'x-live-key': cfg.liveRefreshKey } : {}
      ),
      body: '{}'
    }).then(function(r){
      if(!r.ok) throw new Error('HTTP ' + r.status);
      return r.json().catch(function(){ return {}; });
    });
  } else {
    done(false, 'Live Refresh not configured. Set a private liveRefreshUrl endpoint (never store GitHub tokens in Firebase).');
    return;
  }

  kick.then(function(result){
    // HTTP endpoint already finished the Toast pull ? no long wait
    if(result && result.payload && result.payload.date){
      window._liveNight = result.payload;
      done(!!result.ok, result.payload && result.message
        ? result.message
        : (result.ok ? 'Toast LIVE updated (all venues).' : 'Toast pull finished with errors.'));
      return;
    }
    if(result && result.ok === false && result.error){
      done(false, 'Toast pull failed: ' + result.error);
      return;
    }
    pollUntilUpdated(0);
  }).catch(function(err){
    done(false, 'Could not start Toast pull: ' + (err && err.message ? err.message : err));
  });
}
function renderLive(animate){
  var el=document.getElementById('liveBody');
  if(!el) return;
  var biz=_liveBizDate();
  var live=window._liveNight;
  // Always show tonight (biz date). Ignore stale Firebase nights like Jul 17.
  var showDate = biz;
  var liveFresh = !!(live && live.date === biz);
  var salesByVenue = liveFresh ? ((live && live.salesByVenue) || {}) : {};
  var statsByVenue = liveFresh ? ((live && live.statsByVenue) || {}) : {};
  var inWin=_liveWindowActive();

  // LIVE is always all venues for the night ? ignore sidebar venue selection (curV)
  var shows = SCHED.filter(function(r){
    if(r.d!==showDate) return false;
    if(r._s==='empty') return false;
    var dj=String(r.dj||'').trim();
    return !!dj && dj.toUpperCase()!=='TBD';
  });
  // Also surface any Toast live rows that aren't in SCHED yet (tonight only)
  if(liveFresh && live && live.rows && live.rows.length){
    live.rows.forEach(function(row){
      if(!row || row.date!==showDate) return;
      var already = shows.some(function(r){
        return (r.v||r.venue)===row.venue && String(r.dj||'')===String(row.dj||'');
      });
      if(already) return;
      var dj=String(row.dj||'').trim();
      if(!dj || dj.toUpperCase()==='TBD') return;
      shows.push({
        v: row.venue, venue: row.venue, d: row.date, dj: row.dj,
        fee: row.fee, cost: row.fee, bs_m: row.bs_m, bs_a: row.bs_a,
        roi_t: row.roi_t, roi_a: row.roi_a, _s: 'fut'
      });
    });
  }
  shows.sort(function(a,b){
    var va=(a.v||a.venue||'').localeCompare(b.v||b.venue||'');
    if(va) return va;
    return (a.dj||'').localeCompare(b.dj||'');
  });

  var h='';
  var nightLabel = (function(){
    var d=new Date(showDate+'T12:00:00');
    return d.toLocaleDateString('en-US',{weekday:'short', month:'short', day:'numeric'});
  })();
  h += '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap">';
  h += '<div><div style="font-size:15px;font-weight:900">'+nightLabel+'</div>'
    + '<div style="font-size:11px;color:var(--ink3);margin-top:2px">All venues ? night of '+showDate+'</div></div>';
  if(inWin) h += '<div style="font-size:11px;font-weight:800;color:#dc2626">UPDATING</div>';
  h += '</div>';
  if(live && live.date && live.date !== biz){
    var staleLbl = (function(){
      var d=new Date(live.date+'T12:00:00');
      return d.toLocaleDateString('en-US',{weekday:'short', month:'short', day:'numeric'});
    })();
    h += '<div style="font-size:11px;color:#b45309;margin:0 0 10px;background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:8px 10px">'
      + 'Last Toast pull was <b>'+staleLbl+'</b>. Press <b>Refresh</b> for tonight\'s LIVE numbers.'
      + '</div>';
  } else if(!liveFresh){
    h += '<div style="font-size:11px;color:var(--ink3);margin:0 0 10px">Press <b>Refresh</b> to pull tonight\'s Toast BS for all venues.</div>';
  }

  if(!shows.length){
    h += '<div style="background:var(--card);border-radius:12px;padding:20px;color:var(--ink3)">No shows tonight across MILA / Casa Neos Beach Club / Lounge.</div>';
    el.innerHTML=h;
    return;
  }

  h += '<div style="background:var(--card);border-radius:12px;overflow:auto">';
  h += '<table class="live-tbl"><thead><tr>'
    + '<th class="left">DJ</th>'
    + '<th>Cost</th>'
    + '<th style="background:#FFF2CC;color:#7D5A00">Target</th>'
    + '<th>BS Actual</th>'
    + '<th>Active Tables</th>'
    + '<th>Need / Table</th>'
    + '<th>% </th>'
    + '</tr></thead><tbody>';

  var nextPrev = {};
  shows.forEach(function(r, idx){
    var venue=r.v||r.venue;
    var fee=r.fee!=null?r.fee:(r.cost!=null?r.cost:0);
    var tgtLookup=venueRoiLookup(venue, r.d, fee);
    var bsTgt=(tgtLookup&&tgtLookup.bsTarget!=null)?tgtLookup.bsTarget:(r.bs_m!=null?r.bs_m:null);
    var liveBs = salesByVenue[venue];
    var activeTbl = null;
    if(liveBs==null && live && live.rows){
      var hit=(live.rows||[]).find(function(x){ return x.venue===venue && x.date===r.d; });
      if(hit){
        if(hit.bs_a!=null) liveBs=hit.bs_a;
        if(hit.activeTables!=null) activeTbl=hit.activeTables;
      }
    }
    if(statsByVenue[venue] && statsByVenue[venue].activeTables!=null) activeTbl = statsByVenue[venue].activeTables;
    var bsA = liveBs!=null ? liveBs : (r.bs_a!=null?r.bs_a:null);
    var key = venue+'|'+r.d;
    var prev = _livePrevBs[key];
    nextPrev[key] = bsA;
    var pct = (bsTgt>0 && bsA!=null) ? Math.round(bsA/bsTgt*100) : null;
    var hitTgt = bsTgt!=null && bsA!=null && bsA >= bsTgt;
    var bsCls = bsA==null || bsA===0 ? 'bs-zero' : (hitTgt ? 'bs-hit' : 'bs-miss');
    var pctCol = pct==null?'var(--ink4)':(pct>=100?'#15803d':pct>=50?'#f59e0b':'#dc2626');
    var gap = (bsTgt!=null && bsA!=null) ? Math.max(0, bsTgt - bsA) : null;
    var needPer = (gap!=null && activeTbl>0) ? Math.round(gap / activeTbl) : (gap!=null && gap>0 ? gap : null);
    var shortVen = venue.replace('Casa Neos ','CN ').replace(' Lounge','');
    h += '<tr data-live-key="'+key.replace(/"/g,'')+'">';
    h += '<td class="left"><div style="font-weight:900;text-transform:uppercase;font-size:14px">'+(r.dj||'')+'</div>'
      + '<div style="font-size:10px;color:var(--ink3);margin-top:2px">'+shortVen+'</div></td>';
    h += '<td>'+(fee?$k(fee):'\u2014')+'</td>';
    h += '<td style="background:#FFF2CC;font-weight:800;color:#7D5A00">'+(bsTgt!=null?$k(bsTgt):'\u2014')+'</td>';
    h += '<td class="bs-act '+bsCls+'"><span class="live-tick" data-live-bs="'+idx+'">'+(bsA!=null?_liveFmtMoney(bsA):'?')+'</span>'
      + '<span data-live-delta="'+idx+'"></span></td>';
    h += '<td style="font-weight:800">'+(activeTbl!=null?activeTbl:'?')+'</td>';
    h += '<td style="font-weight:700;color:'+(needPer!=null && needPer>0?'#dc2626':'#15803d')+'">'
      +(gap===0?'Hit':(needPer!=null?$k(needPer):'\u2014'))+'</td>';
    h += '<td class="vs-tgt" style="color:'+pctCol+'">'+(pct!=null?pct+'%':'\u2014')+'</td>';
    h += '</tr>';
  });
  h += '</tbody></table></div>';
  el.innerHTML=h;

  // Count-up animation when Refresh / new data increases BS
  if(animate){
    shows.forEach(function(r, idx){
      var venue=r.v||r.venue;
      var key=venue+'|'+r.d;
      var to = nextPrev[key];
      var from = _livePrevBs[key];
      if(to==null) return;
      if(from==null || to<=from) return;
      var bsEl = el.querySelector('[data-live-bs="'+idx+'"]');
      var dEl = el.querySelector('[data-live-delta="'+idx+'"]');
      _liveAnimateMoney(bsEl, from, to, dEl);
    });
  }
  _livePrevBs = nextPrev;
}

function _ensurePdfLibs(){
  function loadPdfScript(src,ready){
    if(ready()) return Promise.resolve();
    return new Promise(function(resolve,reject){
      var s=document.createElement('script');
      s.src=src;
      s.onload=function(){ ready()?resolve():reject(new Error('PDF library unavailable after load')); };
      s.onerror=function(){ reject(new Error('Could not load PDF library')); };
      document.head.appendChild(s);
    });
  }
  return Promise.all([
    loadPdfScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',function(){return !!window.html2canvas;}),
    loadPdfScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',function(){return !!(window.jspdf&&window.jspdf.jsPDF);})
  ]);
}

function _captureDomToCanvas(part, exportWidth, opts){
  opts=opts||{};
  var capScale=opts.scale||2;
  exportWidth=Math.max(1200,Math.ceil(part.scrollWidth||0),exportWidth||1200);
  var stage=document.createElement('div');
  stage.className='fcast-pdf-stage';
  stage.style.cssText='position:fixed;left:0;top:0;width:'+exportWidth+'px;max-width:none;background:#fff;padding:0;margin:0;overflow:visible;z-index:2147483646;pointer-events:none;box-sizing:border-box';
  var clone=part.cloneNode(true);
  clone.style.cssText+=';display:flex!important;position:relative!important;left:0!important;top:0!important;transform:none!important;zoom:1!important;width:'+exportWidth+'px!important;max-width:none!important;margin:0!important;padding:24px!important;overflow:visible!important;box-sizing:border-box!important';
  clone.querySelectorAll('.fcast-chart-wrap,.fcast-tbl-wrap,.tbl-wrap,.vip-perf-block').forEach(function(node){
    node.style.setProperty('overflow','visible','important');
    node.style.setProperty('max-height','none','important');
  });
  stage.appendChild(clone);
  document.body.appendChild(stage);
  var fontsReady=document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve();
  return fontsReady.then(function(){
    return window.html2canvas(clone,{
      scale:capScale,useCORS:true,logging:false,backgroundColor:'#ffffff',
      windowWidth:Math.ceil(clone.getBoundingClientRect().width||exportWidth)
    });
  }).then(function(canvas){
    if(stage.parentNode) stage.parentNode.removeChild(stage);
    return canvas;
  },function(err){
    if(stage.parentNode) stage.parentNode.removeChild(stage);
    throw err;
  });
}

function _pdfFromCanvases(canvases, filename, asBlob, jpegQuality){
  var quality=jpegQuality||0.98;
  var pdf=new window.jspdf.jsPDF({unit:'in',format:'letter',orientation:'landscape',compress:true});
  var first=true;
  function addCanvasPaged(canvas){
    var pw=pdf.internal.pageSize.getWidth(), ph=pdf.internal.pageSize.getHeight(), margin=0.25;
    var usableW=pw-margin*2, usableH=ph-margin*2;
    /* Fit width; split vertically so tall appendix pages are never shrunk/clipped. */
    var scale=usableW/canvas.width;
    var pagePxH=usableH/scale;
    if(canvas.height*scale <= usableH+0.01){
      if(!first) pdf.addPage('letter','landscape');
      first=false;
      var w=canvas.width*scale, h=canvas.height*scale;
      pdf.addImage(canvas.toDataURL('image/jpeg',quality),'JPEG',margin,margin,w,h,undefined,'FAST');
      return;
    }
    var y=0;
    while(y < canvas.height-0.5){
      if(!first) pdf.addPage('letter','landscape');
      first=false;
      var sliceH=Math.min(pagePxH, canvas.height-y);
      var slice=document.createElement('canvas');
      slice.width=canvas.width;
      slice.height=Math.max(1, Math.ceil(sliceH));
      var ctx=slice.getContext('2d');
      ctx.fillStyle='#ffffff';
      ctx.fillRect(0,0,slice.width,slice.height);
      ctx.drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      var sw=slice.width*scale, sh=slice.height*scale;
      pdf.addImage(slice.toDataURL('image/jpeg',quality),'JPEG',margin,margin,sw,sh,undefined,'FAST');
      y+=sliceH;
    }
  }
  canvases.forEach(function(c){ addCanvasPaged(c); });
  if(asBlob){
    var bytes=new Uint8Array(pdf.output('arraybuffer'));
    var head=String.fromCharCode(bytes[0]||0,bytes[1]||0,bytes[2]||0,bytes[3]||0);
    if(bytes.length<800 || head!=='%PDF'){
      return Promise.reject(new Error('PDF attachment was empty'));
    }
    var tail='';
    var tailStart=Math.max(0, bytes.length-16);
    for(var ti=tailStart; ti<bytes.length; ti++) tail+=String.fromCharCode(bytes[ti]);
    if(tail.indexOf('%%EOF')<0){
      return Promise.reject(new Error('PDF attachment was cut off'));
    }
    return Promise.resolve(new Blob([bytes],{type:'application/pdf'}));
  }
  pdf.save(filename);
  return Promise.resolve(null);
}

function exportViewPdf(viewId){
  if(viewId && curView !== viewId) setView(viewId);
  var targetId = 'view-'+(viewId||curView||'page');
  var el = document.getElementById(targetId);
  if(!el){ alert('Nothing to export'); return; }
  var filename = 'RDG-'+(viewId||curView||'page')+'-'+new Date().toISOString().slice(0,10)+'.pdf';
  function run(){
    document.body.classList.add('printing-'+(viewId||curView||'page'));
    function cleanup(){ document.body.classList.remove('printing-forecast','printing-vip','printing-page','printing-basel'); }
    var exportType=viewId||curView;
    var exportJob;
    if(exportType==='basel' || exportType==='nye'){
      var bslPage=el.querySelector('.bsl-print-page');
      if(!bslPage){
        cleanup();
        alert((exportType==='nye'?'NYE':'Basel')+' data has not synced yet');
        return;
      }
      filename=(exportType==='nye'?'RDG-NYE-Tracker-':'RDG-Basel-Tracker-')+new Date().toISOString().slice(0,10)+'.pdf';
      exportJob=_captureDomToCanvas(bslPage,1400).then(function(c){
        return _pdfFromCanvases([c], filename, false);
      });
    } else if(exportType==='forecast' || exportType==='vip'){
      var pages;
      if(exportType==='vip'){
        filename='RDG-Weekly-Flash-'+new Date().toISOString().slice(0,10)+'.pdf';
        exportJob=exportWeeklyFlashPdf(filename);
        pages=null;
      } else {
        pages=[el.querySelector('.fcast-print-page1'), el.querySelector('.fcast-print-page2')].filter(Boolean);
      }
      if(exportType!=='vip' && pages.length<2){
        cleanup();
        alert('PDF sections unavailable');
        return;
      }
      if(exportType!=='vip'){
        var width=Math.max(1200,Math.ceil(el.getBoundingClientRect().width||0));
        var canvases=[];
        var chain=Promise.resolve();
        pages.forEach(function(page){
          chain=chain.then(function(){
            return _captureDomToCanvas(page,width).then(function(c){ canvases.push(c); });
          });
        });
        exportJob=chain.then(function(){
          return _pdfFromCanvases(canvases, filename, false);
        });
      }
    } else {
      if(!window.html2pdf){
        cleanup();
        alert('PDF library unavailable');
        return;
      }
      exportJob=window.html2pdf().set({
        margin:[0.35,0.35,0.35,0.35], filename:filename,
        image:{type:'jpeg',quality:0.96},
        html2canvas:{scale:2,useCORS:true,logging:false,windowWidth:Math.max(1200,el.scrollWidth)},
        jsPDF:{unit:'in',format:'letter',orientation:'landscape'},
        pagebreak:{mode:['css','legacy']}
      }).from(el).save();
    }
    Promise.resolve(exportJob).then(function(){ cleanup(); }).catch(function(err){
      console.warn('PDF export failed', err);
      cleanup();
      alert('PDF download failed. Please try again.');
    });
  }
  _ensurePdfLibs().then(function(){
    if((viewId||curView)==='forecast'||(viewId||curView)==='vip'||(viewId||curView)==='basel'||(viewId||curView)==='nye') run();
    else if(window.html2pdf) run();
    else {
      var s=document.createElement('script');
      s.src='https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
      s.onload=function(){ run(); };
      s.onerror=function(){ alert('Could not load PDF library. Check your network connection.'); };
      document.head.appendChild(s);
    }
  }).catch(function(){
    alert('Could not load PDF libraries. Check your network connection.');
  });
}

var _FCAST_EMAIL_TO = [
  'michael@rivieradininggroup.com',
  'fabien@rivieradininggroup.com',
  'greg@rivieradininggroup.com',
  'marine@rivieradininggroup.com',
  'sheena@rivieradininggroup.com'
];
var _FCAST_EMAIL_CC = [
  'Salesteam@rivieradininggroup.com',
  'matthias@rivieradininggroup.com',
  'marissa@rivieradininggroup.com',
  'takuma@rivieradininggroup.com',
  'VIP@rivieradininggroup.com',
  'yulyana@rivieradininggroup.com',
  'g.moorefield@rivieradininggroup.com',
  'Perrine@rivieradininggroup.com',
  'j.costini@rivieradininggroup.com',
  'gabrielle@rivieradininggroup.com',
  'w.fily@casa-neos.com',
  'anzou@casaneoslounge.com',
  'goran@milarestaurant.com',
  's.aubert@milarestaurant.com',
  'm.compper@milarestaurant.com',
  'a.rey@casa-neos.com',
  'l.harzic@casaneoslounge.com',
  'raymond@casa-neos.com'
];

function _fcastVenueShortFile(v){
  if(/Beach Club/i.test(v)) return 'Casa-Neos-BC';
  if(/Casa Neos Lounge/i.test(v)) return 'Casa-Neos-Lounge';
  if(/MILA/i.test(v)) return 'MILA-Lounge';
  return String(v||'Venue').replace(/\s+/g,'-');
}

function _blobToBase64(blob){
  return new Promise(function(resolve,reject){
    var fr=new FileReader();
    fr.onload=function(){
      var s=String(fr.result||'');
      var i=s.indexOf(',');
      resolve(i>=0?s.slice(i+1):s);
    };
    fr.onerror=reject;
    fr.readAsDataURL(blob);
  });
}

function _downloadBlob(blob, filename){
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');
  a.href=url; a.download=filename;
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(url); if(a.parentNode) a.parentNode.removeChild(a); }, 4000);
  return url;
}
function _openBlobInApp(blob, filename){
  var url=URL.createObjectURL(blob);
  /* Download only. A second tab on the blob URL shows the raw draft and hides the PDF. */
  var a=document.createElement('a');
  a.href=url; a.download=filename||'message.eml';
  document.body.appendChild(a); a.click();
  setTimeout(function(){
    if(a.parentNode) a.parentNode.removeChild(a);
    try{ URL.revokeObjectURL(url); }catch(eRev){}
  }, 4000);
  return url;
}

function _emlPushB64(push, b64){
  b64=String(b64||'').replace(/\s+/g,'');
  while(b64.length%4) b64+='=';
  for(var i=0;i<b64.length;i+=76) push(b64.slice(i,i+76));
}
function _emlUtf8B64(str){
  return btoa(unescape(encodeURIComponent(String(str||''))));
}

function _buildForecastFlashEml(opts){
  /* opts: {to,cc,subject,htmlBody,attachments:[{filename,contentType,base64}], inlines:[{cid,contentType,base64}]}
     Flat multipart/mixed. Outlook's unsent importer drops PDFs that sit outside a
     nested multipart/related, so snapshots and PDFs are siblings of the HTML part. */
  var boundary='----=_RDG_'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  var lines=[];
  function push(s){ lines.push(s); }
  var atts=opts.attachments||[];
  push('To: '+(opts.to||[]).join(', '));
  if(opts.cc && opts.cc.length) push('Cc: '+opts.cc.join(', '));
  push('Subject: '+opts.subject);
  push('X-Unsent: 1');
  if(atts.length) push('X-MS-Has-Attach: yes');
  push('MIME-Version: 1.0');
  push('Content-Type: multipart/mixed; boundary="'+boundary+'"');
  push('');
  push('--'+boundary);
  push('Content-Type: text/html; charset="UTF-8"');
  push('Content-Transfer-Encoding: base64');
  push('');
  _emlPushB64(push, _emlUtf8B64(opts.htmlBody||''));
  push('');
  (opts.inlines||[]).forEach(function(img){
    var name=img.filename||'image.jpg';
    push('--'+boundary);
    push('Content-Type: '+(img.contentType||'image/jpeg')+'; name="'+name+'"');
    push('Content-Transfer-Encoding: base64');
    push('Content-ID: <'+img.cid+'>');
    push('Content-Disposition: inline; filename="'+name+'"');
    push('');
    _emlPushB64(push, img.base64);
    push('');
  });
  atts.forEach(function(att){
    var name=att.filename||'attachment.pdf';
    var b64=String(att.base64||'').replace(/\s+/g,'');
    if(b64.indexOf('JVBERi')!==0) throw new Error('PDF attachment '+name+' is not a valid PDF');
    push('--'+boundary);
    push('Content-Type: '+(att.contentType||'application/pdf')+'; name="'+name+'"');
    push('Content-Transfer-Encoding: base64');
    push('Content-Disposition: attachment; filename="'+name+'"');
    push('');
    _emlPushB64(push, b64);
    push('');
  });
  push('--'+boundary+'--');
  push('');
  var parts=[];
  for(var li=0; li<lines.length; li++){
    parts.push(lines[li]);
    parts.push('\r\n');
  }
  return new Blob(parts,{type:'application/octet-stream'});
}

function prepareForecastFlashEmail(){
  var btn=document.getElementById('fcastEmailBtn');
  if(btn){ btn.disabled=true; btn.textContent='Preparing email…'; }
  var pm=(_fcastMode==='pm');
  _buildForecastFlashEmailPack({mode:pm?'pm':'am'}).then(function(pack){
    var eml=_buildForecastFlashEml({
      to:pack.to,
      cc:pack.cc,
      subject:(pack.subjectPrefix||'')+pack.subject,
      htmlBody:pack.htmlBody,
      inlines:pack.results.map(function(r){
        return {cid:r.cid, filename:r.short+'-snap.jpg', contentType:'image/jpeg', base64:r.snapB64};
      }),
      attachments:pack.results.map(function(r){
        return {filename:r.pdfName, contentType:'application/pdf', base64:r.pdfB64};
      })
    });
    _openBlobInApp(eml, (pm?'BASEL-Tracker-Update-W':'DJ-Booking-Performance-Flash-W')+pack.weekNum+'.eml');
    if(btn){ btn.disabled=false; _fcastSyncModeUI(); }
  }).catch(function(err){
    console.warn('Forecast email prepare failed', err);
    document.body.classList.remove('printing-forecast');
    if(btn){ btn.disabled=false; _fcastSyncModeUI(); }
    alert('Could not prepare the email. '+(err&&err.message?err.message:'Check your network and try again.'));
  });
}

/** Shared pack for UI "Send all emails" + unattended automation.
 *  opts: { to?: string[], cc?: string[] }
 *  Returns Promise<{ subject, weekNum, todayLabel, to, cc, htmlBody, results }>
 */
function _buildWeekPerfFlashHtml(weekNum){
  try{
    var biz=(typeof _liveBizDate==='function')?_liveBizDate():((typeof miamiToday==='function')?miamiToday():new Date().toISOString().slice(0,10));
    var dt=new Date(biz+'T12:00:00');
    var dow=dt.getDay();
    dt.setDate(dt.getDate()+(dow===0?-6:1-dow));
    var dates=[];
    for(var i=0;i<7;i++){
      var d=new Date(dt.getTime()); d.setDate(dt.getDate()+i);
      dates.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));
    }
    var from=dates[0], to=dates[dates.length-1];
    var venues=[
      {name:'Casa Neos Beach Club', short:'Beach Club', color:'#b45309'},
      {name:'MILA Lounge', short:'MILA Lounge', color:'#be185d'},
      {name:'Casa Neos Lounge', short:'CN Lounge', color:'#0f766e'}
    ];
    var names=venues.map(function(v){ return v.name; });
    var isNye=dates.indexOf('2026-12-31')>=0;
    var prefix=isNye?'NYE':('WEEK '+(weekNum||''));
    var schedRows=(typeof SCHED!=='undefined'&&Array.isArray(SCHED)?SCHED:[]).filter(function(r){
      var v=r&&(r.v||r.venue);
      if(!(r&&r.d&&r.d>=from&&r.d<=to&&names.indexOf(v)>=0&&(r.dj||r.fee))) return false;
      if(r._s==='empty'||r._s==='cancel'||/cancel|withdraw|did not (happen|perform)|no[- ]show/i.test(String(r.note||'')+' '+String(r.djStatus||''))) return false;
      return true;
    });
    if(!schedRows.length) return '';
    var hasVenueDate={};
    schedRows.forEach(function(r){ hasVenueDate[(r.v||r.venue)+'|'+r.d]=1; });
    function money(n){ return '$'+Math.round(+n||0).toLocaleString(); }
    function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
    var th='padding:5px 10px;border:1px solid #d1d5db;background:#f3f4f6;font-size:12px;text-align:right;white-space:nowrap';
    var td='padding:5px 10px;border:1px solid #d1d5db;font-size:13px;text-align:right;white-space:nowrap';
    var colTot=dates.map(function(){ return null; });
    var tixCol=dates.map(function(){ return null; });
    var tixGrand=null, grand=null;
    var h='<div style="margin:8px 0 14px"><div style="font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#48484a;margin-bottom:4px">'+prefix+' \u00b7 Actual BS + Tickets</div>'
      +'<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-family:Segoe UI,Arial,sans-serif"><tr>'
      +'<th style="'+th+';text-align:left">Location</th>'
      +dates.map(function(d){ return '<th style="'+th+'">'+_baselDayLabel(d)+'</th>'; }).join('')
      +'<th style="'+th+'">Total</th></tr>';
    venues.forEach(function(v){
      var tot=null;
      var cells=dates.map(function(d, idx){
        if(!hasVenueDate[v.name+'|'+d]) return '<td style="'+td+';color:#c7c7cc">\u2013</td>';
        var a=_baselActualBs(v.name, d);
        var tx=_baselTickets(v.name, d);
        if(tx!=null&&biz&&d>biz) tx=null;
        if(a!=null){
          var cell=a+(tx>0?tx:0);
          tot=(tot||0)+cell; colTot[idx]=(colTot[idx]||0)+cell;
          if(tx!=null){ tixCol[idx]=(tixCol[idx]||0)+tx; tixGrand=(tixGrand||0)+tx; }
          return '<td style="'+td+';font-weight:700">'+money(cell)+'</td>';
        }
        return '<td style="'+td+';color:#8e8e93">\u2014</td>';
      }).join('');
      if(tot!=null) grand=(grand||0)+tot;
      h+='<tr><td style="'+td+';text-align:left;font-weight:700;color:'+v.color+'">'+v.short+'</td>'+cells
        +'<td style="'+td+';font-weight:800">'+(tot==null?'\u2014':money(tot))+'</td></tr>';
    });
    h+='<tr><td style="'+td+';text-align:left;font-weight:800;background:#f9fafb">All locations</td>'
      +colTot.map(function(t){ return '<td style="'+td+';font-weight:800;background:#f9fafb">'+(t==null?'\u2014':money(t))+'</td>'; }).join('')
      +'<td style="'+td+';font-weight:800;background:#f9fafb">'+(grand==null?'\u2014':money(grand))+'</td></tr>'
      +'<tr><td style="'+td+';text-align:left;font-style:italic;color:#6b7280">incl. Ticket Sales</td>'
      +tixCol.map(function(t){ return '<td style="'+td+';font-style:italic;color:#6b7280">'+(t==null?'\u2014':money(t))+'</td>'; }).join('')
      +'<td style="'+td+';font-style:italic;color:#6b7280">'+(tixGrand==null?'\u2014':money(tixGrand))+'</td></tr></table></div>';
    h+='<div style="font-size:10px;color:#8e8e93;margin:-8px 0 12px">Each figure = Toast table sales (BS) + tickets sold in FourVenues (net of refunds). The last row shows the ticket part. ROI Actual and Result use the same total.</div>';
    /* Table 2: Performances by location */
    var order={}; names.forEach(function(n, idx){ order[n]=idx; });
    var shortMap={}; venues.forEach(function(v){ shortMap[v.name]=v; });
    schedRows.sort(function(a,b){ return a.d<b.d?-1:a.d>b.d?1:(order[a.v||a.venue]-order[b.v||b.venue]); });
    var th2='padding:5px 9px;border:1px solid #d1d5db;background:#f3f4f6;font-size:12px;text-align:right;white-space:nowrap';
    var td2='padding:5px 9px;border:1px solid #d1d5db;font-size:13px;text-align:right;white-space:nowrap';
    h+='<div style="margin:0 0 14px"><div style="font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#48484a;margin-bottom:4px">'+prefix+' \u00b7 Performances by location</div>'
      +'<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-family:Segoe UI,Arial,sans-serif"><tr>'
      +'<th style="'+th2+';text-align:left">Day</th><th style="'+th2+';text-align:left">Location</th><th style="'+th2+';text-align:left">Performance</th>'
      +'<th style="'+th2+'">Cost</th><th style="'+th2+'">BS Target</th><th style="'+th2+'">BS Actual</th><th style="'+th2+'">Ticket Sales</th><th style="'+th2+'">Total</th><th style="'+th2+'">% Target</th>'
      +'<th style="'+th2+'">ROI Target</th><th style="'+th2+'">ROI Actual</th><th style="'+th2+';text-align:center">Result</th></tr>';
    schedRows.forEach(function(r){
      var venue=r.v||r.venue, v=shortMap[venue]||{short:venue,color:'#475569'};
      var t=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m,roi_t:r.roi_t};
      var fee=+(r.fee!=null?r.fee:r.cost)||0;
      var done=biz&&r.d<biz, tonight=biz&&r.d===biz;
      var act=_baselActualBs(venue, r.d);
      var tix=_baselTickets(venue, r.d);
      var total=act!=null?act+(tix>0?tix:0):null;
      var roi=total!=null?(fee>0?total/fee:null):null;
      var res, resCol, resBg;
      if(total!=null&&(done||tonight)){
        var hit=(t.roi_t>0&&roi!=null)?roi>=t.roi_t:(t.bs_m>0?total>=t.bs_m:null);
        if(tonight){ res='Tonight'; resCol='#1d4ed8'; resBg='#dbeafe'; }
        else if(hit===true){ res='Beat'; resCol='#15803d'; resBg='#dcfce7'; }
        else if(hit===false){ res='Missed'; resCol='#b91c1c'; resBg='#fee2e2'; }
        else { res='\u2014'; resCol='#8e8e93'; resBg=''; }
      } else if(done){ res='No data'; resCol='#8e8e93'; resBg=''; }
      else { res=tonight?'Tonight':'Pending'; resCol=tonight?'#1d4ed8':'#92400e'; resBg=tonight?'#dbeafe':'#fef3c7'; }
      var pct=(total!=null&&t.bs_m>0)?Math.round(total/t.bs_m*100)+'%':'\u2014';
      h+='<tr><td style="'+td2+';text-align:left">'+_baselDayLabel(r.d)+'</td>'
        +'<td style="'+td2+';text-align:left;font-weight:700;color:'+v.color+'">'+esc(v.short)+'</td>'
        +'<td style="'+td2+';text-align:left;font-weight:700;white-space:normal;min-width:140px">'+esc(r.dj||'\u2014')+'</td>'
        +'<td style="'+td2+'">'+(fee?money(fee):'\u2014')+'</td>'
        +'<td style="'+td2+'">'+(t.bs_m>0?money(t.bs_m):'\u2014')+'</td>'
        +'<td style="'+td2+(act!=null?';font-weight:800':';color:#8e8e93')+'">'+(act!=null?money(act):'\u2014')+'</td>'
        +'<td style="'+td2+(tix!=null&&tix>0?';font-weight:700':';color:#8e8e93')+'">'+(tix!=null?money(tix):'\u2014')+'</td>'
        +'<td style="'+td2+(total!=null?';font-weight:800':';color:#8e8e93')+'">'+(total!=null?money(total):'\u2014')+'</td>'
        +'<td style="'+td2+'">'+pct+'</td>'
        +'<td style="'+td2+'">'+(t.roi_t>0?(+t.roi_t).toFixed(2)+'x':'\u2014')+'</td>'
        +'<td style="'+td2+(roi!=null?';font-weight:800':';color:#8e8e93')+'">'+(roi!=null?roi.toFixed(2)+'x':'\u2014')+'</td>'
        +'<td style="'+td2+';text-align:center;font-weight:800;color:'+resCol+(resBg?';background:'+resBg:'')+'">'+res+'</td></tr>';
    });
    h+='</table></div>';
    return h;
  }catch(e){ console.warn('Week performance flash failed', e); return ''; }
}
function _buildForecastFlashEmailPack(opts){
  opts=opts||{};
  var pm=(opts.mode==='pm');
  var venues=['Casa Neos Beach Club','MILA Lounge','Casa Neos Lounge'];
  var prevView=curView, prevV=curV, prevMode=_fcastMode;
  _fcastMode=pm?'pm':'am';
  var weekKey=getISOWeek(new Date());
  var weekNum=(String(weekKey).match(/W(\d+)/)||[])[1]||'';
  var todayLabel=(function(){
    var d=new Date();
    return (d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear();
  })();
  var subject=pm ? 'LATE NIGHT BASEL TRACKER FLASH' : 'DJ Booking Performance Flash : Week '+weekNum;
  var toList=(opts.to && opts.to.length) ? opts.to.slice() : _FCAST_EMAIL_TO.slice();
  var ccList=(opts.cc!=null) ? opts.cc.slice() : _FCAST_EMAIL_CC.slice();

  function restore(){
    _fcastMode=prevMode;
    curV=prevV;
    if(typeof buildVenTabs==='function') buildVenTabs();
    if(typeof buildSidebar==='function') buildSidebar();
    if(typeof updateTopbarLogo==='function') updateTopbarLogo(curV);
    if(prevView!=='forecast') setView(prevView);
    else { curView='forecast'; renderForecast(); }
  }

  return _ensurePdfLibs().then(function(){
    if(curView!=='forecast') setView('forecast');
    var results=[];
    var chain=Promise.resolve();
    (pm?[]:venues).forEach(function(venue, vi){
      chain=chain.then(function(){
        curV=venue;
        if(typeof buildVenTabs==='function') buildVenTabs();
        if(typeof updateTopbarLogo==='function') updateTopbarLogo(curV);
        renderForecast();
        document.body.classList.add('printing-forecast');
        var el=document.getElementById('view-forecast');
        var width=Math.max(1200,Math.ceil(el.getBoundingClientRect().width||0));
        var capOpts={scale:1.35};
        var p1=el&&el.querySelector('.fcast-print-page1');
        var p2=el&&el.querySelector('.fcast-print-page2');
        if(!p1||!p2) throw new Error('Forecast sections missing for '+venue);
        return _captureDomToCanvas(p1,width,capOpts).then(function(c1){
          return _captureDomToCanvas(p2,width,capOpts).then(function(c2){
            document.body.classList.remove('printing-forecast');
            var snapJpeg=c1.toDataURL('image/jpeg',0.8);
            var short=_fcastVenueShortFile(venue);
            var pdfName='RDG-Booking-Performance-'+short+'-W'+weekNum+'.pdf';
            return _pdfFromCanvases([c1,c2], pdfName, true, 0.82).then(function(pdfBlob){
              return _blobToBase64(pdfBlob).then(function(pdfB64){
                results.push({
                  venue:venue, short:short, pdfName:pdfName, pdfB64:pdfB64,
                  snapB64:snapJpeg.split(',')[1]||'', cid:'snap'+vi+'@rdg'
                });
              });
            });
          });
        });
      });
    });
    if(!pm && window._nyeTracker && window._nyeTracker.nights) chain=chain.then(function(){
      _fcastMode='nye';
      renderForecast();
      document.body.classList.add('printing-forecast');
      var el=document.getElementById('view-forecast');
      var pg=el&&el.querySelector('.bsl-print-page');
      if(!pg){ document.body.classList.remove('printing-forecast'); return; }
      return _captureDomToCanvas(pg, 1400, {scale:1.35}).then(function(cn){
        document.body.classList.remove('printing-forecast');
        var snapJpegNye=cn.toDataURL('image/jpeg',0.82);
        var pdfNameNye='RDG-NYE-Tracker-W'+weekNum+'.pdf';
        return _pdfFromCanvases([cn], pdfNameNye, true, 0.82).then(function(pdfBlob){
          return _blobToBase64(pdfBlob).then(function(pdfB64){
            results.push({
              venue:'NYE Tracker', short:'NYE', pdfName:pdfNameNye, pdfB64:pdfB64,
              snapB64:snapJpegNye.split(',')[1]||'', cid:'snapnye@rdg'
            });
          });
        });
      });
    });
    if(pm) chain=chain.then(function(){
      /* Afternoon: one page = the Basel Tracker with now vs this morning vs yesterday. */
      renderForecast();
      document.body.classList.add('printing-forecast');
      var el=document.getElementById('view-forecast');
      var pg=el&&el.querySelector('.fcast-pm-page');
      if(!pg) throw new Error('Afternoon forecast page missing');
      var width=Math.max(1200,Math.ceil(el.getBoundingClientRect().width||0));
      return _captureDomToCanvas(pg,width,{scale:1.35}).then(function(cp){
        document.body.classList.remove('printing-forecast');
        var snapJpegPm=cp.toDataURL('image/jpeg',0.85);
        var pdfNamePm='RDG-Basel-Afternoon-W'+weekNum+'.pdf';
        return _pdfFromCanvases([cp], pdfNamePm, true, 0.82).then(function(pdfBlob){
          return _blobToBase64(pdfBlob).then(function(pdfB64){
            results.push({
              venue:'BASEL Tracker', short:'Basel', pdfName:pdfNamePm, pdfB64:pdfB64,
              snapB64:snapJpegPm.split(',')[1]||'', cid:'snapbasel@rdg'
            });
          });
        });
      });
    });
    return chain.then(function(){
      document.body.classList.remove('printing-forecast');
      var html='<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#1c1c1e;line-height:1.5">';
      html+='<p>Hi team,</p>';
      if(pm){
        html+='<p>Please find below our BASEL Tracker update as of <b>'+todayLabel+'</b>, by location and by day.</p>';
        html+='<p>We will be sending a second flash to compare the morning flash sales as well as yesterday, to track traction.</p>';
        results.forEach(function(r){
          html+='<img src="cid:'+r.cid+'" alt="BASEL Tracker afternoon update" style="max-width:100%;border:1px solid #e5e5ea;border-radius:8px;display:block"/>';
        });
        html+=_baselAfternoonBullets();
        html+='<p style="margin-top:18px;font-size:12px;color:#8e8e93">PDF attached. The morning forecast (Actual vs Target, Details, Pick up pace) goes out at 9 AM.</p>';
      } else {
        html+='<p>Please find below our booking performance as of <b>'+todayLabel+'</b>.</p>';
        html+=_buildWeekPerfFlashHtml(weekNum);
        results.forEach(function(r){
          html+='<div style="margin:18px 0 8px;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#48484a">'+r.venue+'</div>';
          html+='<img src="cid:'+r.cid+'" alt="'+r.venue+' booking performance" style="max-width:100%;border:1px solid #e5e5ea;border-radius:8px;display:block"/>';
        });
        html+='<p style="margin-top:18px;font-size:12px;color:#8e8e93">PDFs attached for each location (page 1 = Actual vs Target + Details, each with vs yesterday; page 2 = Pick up pace).</p>';
      }
      html+='</div>';
      restore();
      return {
        subject:subject, subjectPrefix:'', mode:(pm?'pm':'am'),
        weekNum:weekNum, todayLabel:todayLabel,
        to:toList, cc:ccList, htmlBody:html, results:results
      };
    });
  }).catch(function(err){
    document.body.classList.remove('printing-forecast');
    try{ restore(); }catch(eR){}
    throw err;
  });
}
window._buildForecastFlashEmailPack = _buildForecastFlashEmailPack;
window._buildForecastAfternoonPack = function(opts){
  return _buildForecastFlashEmailPack(Object.assign({}, opts||{}, {mode:'pm'}));
};
window.setFcastMode = setFcastMode;
window._buildForecastFlashEml = _buildForecastFlashEml;

var _VIP_EMAIL_TO = [
  'Salesteam@rivieradininggroup.com',
  'takuma@rivieradininggroup.com',
  'michael@rivieradininggroup.com',
  'fabien@rivieradininggroup.com',
  'greg@rivieradininggroup.com',
  'marine@rivieradininggroup.com'
];
var _VIP_EMAIL_CC = [
  'matthias@rivieradininggroup.com',
  'w.fily@casa-neos.com',
  'anzou@casaneoslounge.com',
  'goran@milarestaurant.com',
  'e.leroux@rivieradininggroup.com'
];

function _buildVipFlashEmailPack(){
  var prevView=curView;
  var weekOffset=_vipWeekOffset;
  var pack=_vipCollectFlashVenues(weekOffset);
  var venues=pack.venues;
  var weekKey=pack.rangeWkKey;
  var weekNum=(String(weekKey).match(/W(\d+)/)||[])[1]||'';
  var thisRoi=_vipRoiWeekStats(venues);
  var priorPack=_vipCollectFlashVenues(weekOffset+1);
  var priorRoi=_vipRoiWeekStats(priorPack.venues);
  var subject='DJ ROI Performance Analysis : Week '+weekNum;
  function restore(){
    if(prevView!=='vip') setView(prevView);
    else { curView='vip'; renderVIP(); }
  }
  return _ensurePdfLibs().then(function(){
    if(curView!=='vip') setView('vip');
    renderVIP();
    document.body.classList.add('printing-vip');
    var el=document.getElementById('view-vip');
    if(!el) throw new Error('Weekly Flash view missing');
    var summaries=[].slice.call(el.querySelectorAll('.vip-print-page2'));
    if(!summaries.length || typeof flashPdfTargets!=='function' || flashPdfTargets().length<2) throw new Error('Weekly Flash sections missing');
    var capOpts={scale:1.35};
    return flashCaptureCanvases().then(function(canvases){
      return Promise.all(summaries.map(function(node){
        var w=Math.max(1200,Math.ceil(node.scrollWidth||el.getBoundingClientRect().width||0));
        return _captureDomToCanvas(node, w, capOpts);
      })).then(function(shots){
        var inlines=[];
        var imgHtml='';
        shots.forEach(function(shot, si){
          var cid='vipweek'+si+'@rdg';
          var jpeg=shot.toDataURL('image/jpeg',0.82);
          inlines.push({cid:cid, filename:'last-week-performance-'+(si+1)+'.jpg', contentType:'image/jpeg', base64:jpeg.split(',')[1]||''});
          imgHtml+='<img src="cid:'+cid+'" alt="Last week performance '+(si+1)+'" style="max-width:100%;border:1px solid #e5e5ea;border-radius:8px;display:block;margin-top:'+(si?'12px':'16px')+'"/>';
        });
        var pdfName='RDG-DJ-ROI-Performance-W'+weekNum+'.pdf';
        return flashPdfFromCanvases(canvases, pdfName, true, 0.82).then(function(pdfBlob){
          return _blobToBase64(pdfBlob).then(function(pdfB64){
            document.body.classList.remove('printing-vip');
            function blurb(d){
              return (typeof _generateVenueFlashParagraph==='function')?String(_generateVenueFlashParagraph(d||{})||''):'';
            }
            var order=['Casa Neos Beach Club','Casa Neos Lounge','MILA Lounge'];
            var by={};
            (venues||[]).forEach(function(v){ if(v&&v.venue) by[v.venue]=v; });
            var html='<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#1c1c1e;line-height:1.55">';
            html+='<h2 style="margin:0 0 8px;font-size:18px;letter-spacing:.04em">PERFORMANCE SUMMARY</h2>';
            html+='<p>Hello all,</p>';
            html+='<p>Please find the recap of our DJ ROI for last week at Casa Neos BC / Lounge &amp; Mila Lounge. Please note the ROI was adjusted last week.</p>';
            html+='<p><b>ROI :</b> '+thisRoi.beats+'/'+thisRoi.total
              +' vs. '+priorRoi.beats+'/'+priorRoi.total+' last week.</p>';
            order.forEach(function(name){
              var v=by[name];
              if(!v) return;
              var sentence=blurb(v);
              sentence.split(/\n\n/).forEach(function(para, pi){
                var t=para.trim();
                if(!t) return;
                var esc=_escHtml(t);
                if(pi===0){
                  var pref=_escHtml(name)+':';
                  if(esc.indexOf(pref)===0) esc='<b>'+pref+'</b>'+esc.slice(pref.length);
                }
                html+='<p style="margin:'+(pi?'4px':'16px')+' 0 10px">'+esc+'</p>';
              });
            });
            html+=imgHtml;
            html+='<p style="margin-top:18px;font-size:12px;color:#8e8e93">Full Weekly Flash PDF attached.</p>';
            html+='</div>';
            restore();
            return {
              to:_VIP_EMAIL_TO.slice(),
              cc:_VIP_EMAIL_CC.slice(),
              subject:subject,
              weekKey:weekKey,
              weekNum:weekNum,
              htmlBody:html,
              inlines:inlines,
              attachments:[{filename:pdfName, contentType:'application/pdf', base64:pdfB64}]
            };
          });
        });
      });
    });
  }).catch(function(err){
    document.body.classList.remove('printing-vip');
    restore();
    throw err;
  });
}
window._buildVipFlashEmailPack = _buildVipFlashEmailPack;

function prepareVipFlashEmail(){
  var btn=document.getElementById('vipEmailBtn');
  if(btn){ btn.disabled=true; btn.textContent='Preparing email…'; }
  _buildVipFlashEmailPack().then(function(pack){
    var eml=_buildForecastFlashEml({
      to:pack.to,
      cc:pack.cc,
      subject:pack.subject,
      htmlBody:pack.htmlBody,
      inlines:pack.inlines,
      attachments:pack.attachments
    });
    _openBlobInApp(eml, 'DJ-ROI-Performance-Analysis-W'+pack.weekNum+'.eml');
    if(btn){ btn.disabled=false; btn.textContent='Send all emails'; }
  }).catch(function(err){
    console.warn('VIP flash email prepare failed', err);
    if(btn){ btn.disabled=false; btn.textContent='Send all emails'; }
    alert('Could not prepare the Weekly Flash email. '+(err&&err.message?err.message:'Check your network and try again.'));
  });
}

function renderSystem(){
  var el = document.getElementById('systemBody');
  if(!el) return;
  var st = window._scrapeStatus || {};
  var fv = st.fourvenues || null;
  var forecastEmail = st.forecastEmail || null;
  var toast = st.toast || null;
  var toastLive = st.toastLive || null;
  var fbOk = !!window._fbReady;
  var cfg = window._rdgConfig || {};
  var liveCfgOk = !!cfg.liveRefreshUrl;
  var forecastLive = window._forecastLive || null;
  var liveNight = window._liveNight || null;
  var liveReq = window._liveRefreshRequest || null;

  function ageHours(iso){
    if(!iso) return null;
    var t = Date.parse(iso);
    if(!t) return null;
    return (Date.now() - t) / 3600000;
  }
  function health(data, maxHours){
    if(!data) return { badge:'#94a3b8', label:'No run yet', stale:true };
    if(data.ok === false) return { badge:'#ef4444', label:'FAILED', stale:true };
    var h = ageHours(data.at || data.updatedAt);
    if(h != null && maxHours != null && h > maxHours) return { badge:'#f59e0b', label:'STALE', stale:true };
    return { badge:'#22c55e', label:'OK', stale:false };
  }
  function card(title, defaultSchedule, data, maxHours, extra){
    var sched = (data && (data.schedule || data.Schedule)) || defaultSchedule;
    var what = (data && data.what) || '';
    var hx = health(data, maxHours);
    var when = data && (data.atLocal || data.at) ? (data.atLocal || data.at) : '\u2014';
    var msg  = data && (data.message || data.msg) ? (data.message || data.msg) : '';
    return '<div style="background:var(--card);border-radius:12px;padding:14px 16px;border-left:4px solid '+hx.badge+'">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">'
      + '<div style="font-size:13px;font-weight:800">'+title+'</div>'
      + '<span style="font-size:10px;font-weight:800;padding:3px 8px;border-radius:20px;background:'+hx.badge+';color:#fff">'+hx.label+'</span>'
      + '</div>'
      + (what ? '<div style="margin-top:8px;font-size:11px;color:var(--ink2)"><b>Pulls:</b> '+what+'</div>' : '')
      + '<div style="margin-top:6px;font-size:11px;color:var(--ink3)">When: <b style="color:var(--ink2)">'+sched+'</b></div>'
      + '<div style="margin-top:4px;font-size:11px;color:var(--ink3)">Last run: <b style="color:var(--ink2)">'+when+'</b></div>'
      + (msg ? '<div style="margin-top:6px;font-size:11px;color:var(--ink2)">'+msg+'</div>' : '')
      + (extra || '')
      + '</div>';
  }

  var overallBad = (!fbOk) || (fv && fv.ok === false) || (toast && toast.ok === false) || !liveCfgOk
    || (forecastEmail && forecastEmail.ok === false && forecastEmail.failedAlertSent);
  var overallWarn = !overallBad && (
    health(fv, 36).stale || health(toast, 84).stale || health(toastLive, 36).stale
    || (forecastEmail && forecastEmail.pending)
  );

  var h = '';
  h += (typeof signInPeopleCardHtml==='function')?signInPeopleCardHtml():'';
  h += '<div style="background:var(--card);border-radius:12px;padding:14px 16px;border-left:4px solid '+(overallBad?'#ef4444':(overallWarn?'#f59e0b':'#22c55e'))+'">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">'
    + '<div style="font-size:14px;font-weight:900">Overall</div>'
    + '<span style="font-size:10px;font-weight:800;padding:3px 8px;border-radius:20px;background:'+(overallBad?'#ef4444':(overallWarn?'#f59e0b':'#22c55e'))+';color:#fff">'
    + (overallBad ? 'NEEDS ATTENTION' : (overallWarn ? 'CHECK STALE DATA' : 'HEALTHY'))
    + '</span></div>'
    + '<div style="margin-top:8px;font-size:11px;color:var(--ink3);line-height:1.55">'
    + 'GitHub Pages hosts the site. Toast + FourVenues (Integrations API and 30-day Channel API) pull automatically at <b>9:00</b> ET every day (GitHub Actions). Approval reminders never start a pull. '
    + 'If the 9:00 pull is missing, the 9:30 retry runs it. If still failing after 9:30, Sanity stays <b style="color:#ef4444">RED</b>. '
    + 'Forecast flash email auto-sends Mon–Fri at <b>9:30</b> only when the 9:00 pull is confirmed — max one email per day. '
    + ''
    + 'LIVE only updates when someone presses Refresh (Toast API to Firebase).'
    + '</div></div>';

  h += '<div style="background:var(--card);border-radius:12px;padding:14px 16px;border-left:4px solid #1d4ed8">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">'
    + '<div>'
    + '<div style="font-size:13px;font-weight:800">Export calendar</div>'
    + '<div style="margin-top:4px;font-size:11px;color:var(--ink3);line-height:1.45">2025, 2026, and 2027, one sheet each. Date, DJ fee, BS target, BS actual, ROI target, ROI actual.</div>'
    + '</div>'
    + '<button type="button" onclick="exportSanityCalendarExcel()" style="flex-shrink:0;font-size:12px;font-weight:800;padding:8px 14px;border-radius:8px;border:0;background:#1d4ed8;color:#fff;cursor:pointer">Export to Excel</button>'
    + '</div></div>';

  h += '<div style="background:var(--card);border-radius:12px;padding:14px 16px;border-left:4px solid '+(fbOk?'#22c55e':'#f59e0b')+'">'
    + '<div style="display:flex;justify-content:space-between;align-items:center">'
    + '<div style="font-size:13px;font-weight:800">Firebase connection</div>'
    + '<span style="font-size:10px;font-weight:800;padding:3px 8px;border-radius:20px;background:'+(fbOk?'#22c55e':'#f59e0b')+';color:#fff">'+(fbOk?'Connected':'Connecting...')+'</span>'
    + '</div>'
    + '<div style="margin-top:6px;font-size:11px;color:var(--ink3)">People edits + live overlays (Forecast / LIVE) sync here for every viewer.</div>'
    + '</div>';

  var people=_activePresenceRows();
  var peopleRows=people.map(function(p){
    var isMe=p._id===_presenceSessionId;
    var seen=p.lastSeen?new Date(+p.lastSeen).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'now';
    var device=p.device||'Unknown device';
    return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:0.5px solid var(--hair)">'
      +'<div><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#22c55e;margin-right:7px"></span>'
      +'<b>'+_escHtml(p.name||'Unnamed')+'</b>'+(isMe?' <span style="font-size:9px;color:var(--ink3)">(you)</span>':'')
      +'<div style="font-size:9px;color:var(--ink3);margin:2px 0 0 15px">'+_escHtml(device)+' ? Viewing '+_escHtml(p.view||'dashboard')+'</div></div>'
      +'<span style="font-size:9px;color:var(--ink4)">active '+seen+'</span></div>';
  }).join('');
  h += '<div style="background:var(--card);border-radius:12px;padding:14px 16px;border-left:4px solid #22c55e">'
    +'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">'
    +'<div style="font-size:13px;font-weight:800">Connected people</div>'
    +'<span style="font-size:10px;font-weight:800;padding:3px 8px;border-radius:20px;background:#22c55e;color:#fff">'+people.length+' ONLINE</span></div>'
    +'<div style="font-size:10px;color:var(--ink3);margin-top:5px">Each computer must enter a name on open. Click the online chip in the top bar to change it.</div>'
    +(peopleRows||'<div style="font-size:11px;color:var(--ink3);padding-top:9px">No active sessions detected.</div>')
    +'</div>';

  var fvExtra = forecastLive && forecastLive.updatedAt
    ? '<div style="margin-top:6px;font-size:11px;color:var(--ink3)">forecastLive: <b style="color:var(--ink2)">'+forecastLive.updatedAt+'</b>'
      + (forecastLive.source ? ' ? '+forecastLive.source : '') + '</div>'
    : '';
  h += card('FourVenues (Forecast BS Actual)', 'Dispatch ~8:25 ET · retries 9:00 & 9:30 if needed · Integrations API · laptop off', fv, 36, fvExtra);

  h += card('Forecast flash email (auto Send all)', 'Mon–Fri 9:00 ET · retry 9:30 · only if FourVenues OK · max 1/day', forecastEmail, 36,
    (forecastEmail && forecastEmail.subject
      ? '<div style="margin-top:6px;font-size:11px;color:var(--ink3)">Subject: <b style="color:var(--ink2)">'+forecastEmail.subject+'</b></div>'
      : ''));

  h += card('Toast BS Actual (calendar / history)', 'Dispatch ~8:25 ET · retries 9:00 & 9:30 if needed · Excel methodology · toastActuals + VIP nights', toast, 84,
    (window._toastActuals && window._toastActuals.updatedAt
      ? '<div style="margin-top:6px;font-size:11px;color:var(--ink3)">toastActuals: <b style="color:var(--ink2)">'+window._toastActuals.updatedAt+'</b></div>'
      : '')
    +(window._toastVipNights && window._toastVipNights.updatedAt
      ? '<div style="margin-top:4px;font-size:11px;color:var(--ink3)">toastVipNights: <b style="color:var(--ink2)">'+window._toastVipNights.updatedAt+'</b></div>'
      : ''));

  var liveExtra = '';
  if(liveNight && liveNight.updatedAt){
    liveExtra += '<div style="margin-top:6px;font-size:11px;color:var(--ink3)">liveNight: <b style="color:var(--ink2)">'+(liveNight.updatedAtLocal||liveNight.updatedAt)+'</b> ? night '+(liveNight.date||'')+'</div>';
  }
  if(liveReq && liveReq.status){
    liveExtra += '<div style="margin-top:4px;font-size:11px;color:var(--ink3)">Last Refresh request: <b style="color:var(--ink2)">'+liveReq.status+'</b>'
      + (liveReq.requestedAt || liveReq.finishedAt ? ' ? '+(liveReq.finishedAt||liveReq.requestedAt) : '') + '</div>';
  }
  liveExtra += '<div style="margin-top:6px;font-size:11px;color:'+(liveCfgOk?'#0f766e':'#b91c1c')+'">'
    + (liveCfgOk
      ? 'Refresh button wired (private HTTP endpoint).'
      : 'Refresh not wired ? set rdg/config/liveRefreshUrl to a private server endpoint (never store GitHub tokens in Firebase).')
    + '</div>';
  h += card('Toast LIVE (on-demand only)', 'Only when someone presses Refresh ? no night schedule', toastLive, 36, liveExtra);

  /* Historical Per-Table Data Export (DJ, Fee, FV Set, FV Sold, Sold On, Toast Actual, ROI Target) */
  h += '<div style="background:var(--card);border-radius:12px;padding:14px 16px;border-left:4px solid #0b2e40">'
    + '<div style="font-size:13px;font-weight:800;margin-bottom:4px">Historical Per-Table Data Export</div>'
    + '<div style="font-size:11px;color:var(--ink3);margin-bottom:10px;line-height:1.45">Download the complete per-table history: DJ Name, DJ Fee, ROI Target, FourVenues ROI, Set Price, FourVenues Sold Price, Sold On date, Days Ahead, and Toast Actual per table.</div>'
    + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
    + '<select id="sysExpVenue" style="padding:6px 10px;border-radius:8px;border:1px solid var(--hair);font-size:12px;background:#fff">'
      + '<option value="all">All 3 Locations</option>'
      + '<option value="MILA Lounge">MILA Lounge</option>'
      + '<option value="Casa Neos Lounge">Casa Neos Lounge</option>'
      + '<option value="Casa Neos Beach Club">Casa Neos Beach Club</option>'
    + '</select>'
    + '<button type="button" class="btn-sw" id="sysExpBtn" onclick="if(typeof ndExportFullTablesCsv===\'function\') ndExportFullTablesCsv(document.getElementById(\'sysExpVenue\').value, this)">Export Per-Table CSV</button>'
    + '</div></div>';

  /* Excel source files used by Weekly Flash — click to download */
  var excelCats=(typeof window.FLASH_EXCEL_CATALOG!=='undefined' && window.FLASH_EXCEL_CATALOG)||[];
  h += '<div style="background:var(--card);border-radius:12px;padding:14px 16px;border-left:4px solid #0f766e">'
    + '<div style="font-size:13px;font-weight:800;margin-bottom:4px">Weekly Flash Excel files</div>'
    + '<div style="font-size:10px;color:var(--ink3);margin-bottom:10px;line-height:1.45">Source workbooks dropped for Sales, Live Ent, Prior Year, and Budget. Click a name to download.</div>';
  if(!excelCats.length){
    h += '<div style="font-size:11px;color:var(--ink3)">No catalog loaded.</div>';
  } else {
    excelCats.forEach(function(cat){
      h += '<div style="margin-top:10px;padding-top:10px;border-top:0.5px solid var(--hair)">'
        + '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--ink2);margin-bottom:6px">'+cat.category+'</div>';
      (cat.files||[]).forEach(function(f){
        h += '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:6px 0">'
          + '<div style="min-width:0">'
          + '<a href="'+f.path+'" download style="font-size:12px;font-weight:700;color:#0f766e;text-decoration:underline">'+(f.name||f.path)+'</a>'
          + (f.note?'<div style="font-size:10px;color:var(--ink3);margin-top:2px;line-height:1.4">'+f.note+'</div>':'')
          + '</div>'
          + '<a href="'+f.path+'" download style="flex-shrink:0;font-size:10px;font-weight:800;padding:4px 10px;border-radius:8px;border:0.5px solid #99f6e4;background:#ecfdf5;color:#0f766e;text-decoration:none">Download</a>'
          + '</div>';
      });
      h += '</div>';
    });
  }
  h += '</div>';

  h += '<div style="background:var(--card);border-radius:12px;padding:14px 16px">'
    + '<div style="font-size:13px;font-weight:800;margin-bottom:6px">How the pieces fit</div>'
    + '<div style="font-size:11px;color:var(--ink3);line-height:1.6">'
    + '<b style="color:var(--ink2)">GitHub Pages (rdg-dj):</b> the published website everyone opens.<br>'
    + '<b style="color:var(--ink2)">GitHub Actions (boh-dashboard):</b> cloud robot ~8:25 ET, retries 9:00 &amp; 9:30 if needed (schedule = late backup) &middot; laptop can be off.<br>'
    + '<b style="color:var(--ink2)">FourVenues:</b> Integrations API bookings (accepted + not-completed price) ? Forecast Actuals.<br>'
    + '<b style="color:var(--ink2)">Firebase:</b> instant overlays (Forecast Actuals, LIVE night, Sanity status).'
    + '</div></div>';

  if(typeof mrSanitySectionHtml==='function') h += mrSanitySectionHtml();
  el.innerHTML = h;
}

function nightTableExport(r){
  var venue=r&&(r.v||r.venue)||'';
  var sold=null;
  /* Same source as the VIP page: Toast night tier totals (non-excluded tiers). */
  var toastRow=(typeof _vipToastVipRow==='function')?_vipToastVipRow(venue, r.d):null;
  var ts=toastRow&&toastRow.tierSummary;
  if(ts&&typeof ts==='object'&&Object.keys(ts).length){
    var exclSold=(typeof _vipExcludedTiers==='function')?_vipExcludedTiers(venue):[];
    var soldTot=0;
    Object.keys(ts).forEach(function(name){
      if(exclSold.indexOf(name)>=0) return;
      var x=ts[name]||{};
      var s=x.soldTables!=null?x.soldTables:(x.sold!=null?x.sold:0);
      soldTot+=+s||0;
    });
    sold=soldTot;
  } else if(typeof _vipResolveTables==='function'){
    var n=_vipResolveTables(venue, r.d, null);
    if(n!=null && n!=='' && isFinite(+n)) sold=+n;
  }
  var target=null;
  if(typeof getVipFloorPlan==='function'){
    var fp=getVipFloorPlan(venue, r.d)||{};
    var excl=(typeof _vipExcludedTiers==='function')?_vipExcludedTiers(venue):[];
    var tot=0;
    Object.keys(fp.tiers||{}).forEach(function(name){
      if(excl.indexOf(name)>=0) return;
      tot+=+((fp.tiers[name]||{}).total)||0;
    });
    if(tot>0) target=tot;
  }
  return {sold:sold, target:target};
}
/* Month tab this night sits under on the DJ Calendar (e.g. January 2027). */
function _sanityCalMonthLabel(ds){
  try{
    var fi=fiscalInfoForDate(ds);
    return MN_FULL[fi.monthIndex]+' '+fi.year;
  }catch(e){ return ''; }
}
function _sanityCalendarSheetRows(year){
  var rows=[['Venue','Date','DJ','DJ Fee','BS Target','BS Actual','ROI Target','ROI Actual','Tables Sold','Floor Plan Tables','DJ Calendar Month']];
  (SCHED||[]).filter(function(r){
    return r && r._s!=='empty' && r.d && (typeof dateInFiscalYear==='function'?dateInFiscalYear(r.d, +year):String(r.d).slice(0,4)===String(year));
  }).sort(function(a,b){
    var byDate=String(a.d).localeCompare(String(b.d));
    if(byDate) return byDate;
    return String(a.v||a.venue||'').localeCompare(String(b.v||b.venue||''));
  }).forEach(function(r){
    var feeRaw=r.fee!=null&&r.fee!==''?r.fee:(r.cost!=null&&r.cost!==''?r.cost:null);
    var fee=feeRaw!=null&&!isNaN(+feeRaw)?+feeRaw:null;
    var tgt=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m,roi_t:r.roi_t};
    var bsTarget=tgt&&tgt.bs_m!=null&&!isNaN(+tgt.bs_m)?+tgt.bs_m:null;
    var roiTarget=tgt&&tgt.roi_t!=null&&!isNaN(+tgt.roi_t)?+tgt.roi_t:null;
    var bsActual=r.bs_a!=null&&r.bs_a!==''&&!isNaN(+r.bs_a)?+r.bs_a:null;
    var roiActual=r.roi_a!=null&&r.roi_a!==''&&!isNaN(+r.roi_a)?+r.roi_a:null;
    if(roiActual==null&&fee>0&&bsActual!=null) roiActual=Math.round((bsActual/fee)*10000)/10000;
    var tables=nightTableExport(r);
    rows.push([
      r.v||r.venue||'',
      r.d,
      (typeof djLabel==='function'?djLabel(r.dj):(r.dj||''))||'',
      fee,
      bsTarget,
      bsActual,
      roiTarget,
      roiActual,
      tables.sold,
      tables.target,
      _sanityCalMonthLabel(r.d)
    ]);
  });
  return rows;
}
function _sanityCalendarSheet(rows){
  var ws=XLSX.utils.aoa_to_sheet(rows);
  ws['!cols']=[{wch:24},{wch:12},{wch:28},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14},{wch:18},{wch:22}];
  ws['!autofilter']={ref:'A1:K'+rows.length};
  for(var i=2;i<=rows.length;i++){
    ['D','E','F'].forEach(function(col){
      var cell=ws[col+i];
      if(cell&&typeof cell.v==='number') cell.z='$#,##0';
    });
    ['G','H'].forEach(function(col){
      var cell=ws[col+i];
      if(cell&&typeof cell.v==='number') cell.z='0.0"x"';
    });
  }
  return ws;
}
function exportSanityCalendarExcel(){
  if(typeof XLSX==='undefined'||!XLSX.utils||!XLSX.writeFile){
    alert('Excel export is still loading. Try again in a moment.');
    return;
  }
  var wb=XLSX.utils.book_new();
  [2025,2026,2027].forEach(function(year){
    XLSX.utils.book_append_sheet(wb, _sanityCalendarSheet(_sanityCalendarSheetRows(year)), String(year));
  });
  XLSX.writeFile(wb, 'RDG Calendar 2025-2027.xlsx');
}


/* ---- Forecast weather (Open-Meteo, Miami) ---- */
var _WX_LAT = 25.7617, _WX_LON = -80.1918; /* Miami */
var _wxCache = null;
var _wxCacheAt = 0;
var _wxLoading = false;

function _wxCodeInfo(code){
  var c = code|0;
  if(c===0) return {ico:'\u2600\uFE0F', lbl:'Clear'};
  if(c<=3) return {ico:'\u26C5', lbl:c===1?'Mostly clear':'Partly cloudy'};
  if(c===45||c===48) return {ico:'\uD83C\uDF2B\uFE0F', lbl:'Fog'};
  if(c>=51&&c<=57) return {ico:'\uD83C\uDF27\uFE0F', lbl:'Drizzle'};
  if(c>=61&&c<=67) return {ico:'\uD83C\uDF27\uFE0F', lbl:'Rain'};
  if(c>=71&&c<=77) return {ico:'\uD83C\uDF28\uFE0F', lbl:'Snow'};
  if(c>=80&&c<=82) return {ico:'\uD83C\uDF26\uFE0F', lbl:'Showers'};
  if(c>=95) return {ico:'\u26C8\uFE0F', lbl:'Storms'};
  return {ico:'\u2601\uFE0F', lbl:'Cloudy'};
}
function _wxF(c){ return Math.round((c*9/5)+32); }
function _wxShowMap(events){
  var m={};
  (events||[]).forEach(function(e){
    if(!e||!e.date) return;
    if(_daysTo(e.date)<-1) return;
    var nm=_fcastDjName(e.dj)||'Show';
    if(!m[e.date]) m[e.date]=[];
    m[e.date].push(nm);
  });
  return m;
}
function _wxRenderHtml(data, events){
  if(!data||!data.daily||!data.daily.time){
    return '<div class="fcast-wx"><div class="fcast-wx-err">Weather unavailable right now.</div></div>';
  }
  var d=data.daily;
  var shows=_wxShowMap(events);
  var h='<div class="fcast-wx">';
  h+='<div class="fcast-wx-hd"><div class="fcast-wx-title">Weather &mdash; Miami</div>';
  h+='<div class="fcast-wx-sub">Next 7 days &middot; Open-Meteo &middot; evenings matter for outdoor / patio nights</div></div>';
  h+='<div class="fcast-wx-row">';
  for(var i=0;i<d.time.length && i<7;i++){
    var ds=d.time[i];
    var info=_wxCodeInfo(d.weather_code?d.weather_code[i]:d.weathercode?d.weathercode[i]:3);
    var hi=_wxF(d.temperature_2m_max[i]);
    var lo=_wxF(d.temperature_2m_min[i]);
    var rain=d.precipitation_probability_max?d.precipitation_probability_max[i]:null;
    var dateObj=new Date(ds+'T12:00:00');
    var dow=dateObj.toLocaleDateString('en-US',{weekday:'short'});
    var md=dateObj.toLocaleDateString('en-US',{month:'short',day:'numeric'});
    var showList=shows[ds]||[];
    var cls='fcast-wx-day'+(showList.length?' has-show':'');
    h+='<div class="'+cls+'">';
    h+='<div class="fcast-wx-dow">'+dow+'</div>';
    h+='<div class="fcast-wx-date">'+md+'</div>';
    h+='<div class="fcast-wx-ico">'+info.ico+'</div>';
    h+='<div class="fcast-wx-cond">'+info.lbl+'</div>';
    h+='<div class="fcast-wx-temp">'+hi+'\u00b0 <span>/ '+lo+'\u00b0</span></div>';
    if(rain!=null) h+='<div class="fcast-wx-rain">'+rain+'% rain</div>';
    if(showList.length) h+='<div class="fcast-wx-show" title="'+showList.join(', ')+'">'+showList[0]+(showList.length>1?' +'+(showList.length-1):'')+'</div>';
    h+='</div>';
  }
  h+='</div></div>';
  return h;
}
function _wxFetch(cb){
  var now=Date.now();
  if(_wxCache && (now-_wxCacheAt)<55*60*1000){ cb(null,_wxCache); return; }
  if(_wxLoading){ cb(null,_wxCache); return; }
  _wxLoading=true;
  var url='https://api.open-meteo.com/v1/forecast'
    +'?latitude='+_WX_LAT+'&longitude='+_WX_LON
    +'&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    +'&temperature_unit=celsius&timezone=America%2FNew_York&forecast_days=7';
  fetch(url).then(function(r){ return r.json(); }).then(function(j){
    _wxLoading=false;
    _wxCache=j; _wxCacheAt=Date.now();
    try{ sessionStorage.setItem('rdg_wx', JSON.stringify({at:_wxCacheAt,data:j})); }catch(e){}
    cb(null,j);
  }).catch(function(err){
    _wxLoading=false;
    cb(err,null);
  });
}
function _wxEnsureMounted(events){
  var host=document.getElementById('fcastWxHost');
  if(!host) return;
  try{
    if(!_wxCache){
      var raw=sessionStorage.getItem('rdg_wx');
      if(raw){ var o=JSON.parse(raw); if(o&&o.data&&(Date.now()-o.at)<55*60*1000){ _wxCache=o.data; _wxCacheAt=o.at; } }
    }
  }catch(e){}
  if(_wxCache){ host.innerHTML=_wxRenderHtml(_wxCache, events); }
  else { host.innerHTML='<div class="fcast-wx"><div class="fcast-wx-err">Loading Miami weather\u2026</div></div>'; }
  _wxFetch(function(err,data){
    if(!document.getElementById('fcastWxHost')) return;
    if(err||!data){
      if(!_wxCache) document.getElementById('fcastWxHost').innerHTML='<div class="fcast-wx"><div class="fcast-wx-err">Could not load weather. Check connection and retry.</div></div>';
      return;
    }
    document.getElementById('fcastWxHost').innerHTML=_wxRenderHtml(data, events);
  });
}


var _fcastRangeMode = 'all'; /* '3d' | 'all' */
function setFcastRange(mode){ _fcastRangeMode = mode; renderForecast(); }
function _fcastActColor(act, tgt){
  if(!act) return 'fcast-bar-act-zero';
  if(!tgt) return 'fcast-bar-act-hi';
  return act >= tgt ? 'fcast-bar-act-hi' : 'fcast-bar-act-lo';
}
function _fcastBarChartHtml(rows, venueTitle){
  var maxV = 1;
  rows.forEach(function(r){ maxV = Math.max(maxV, r.act||0, r.tgt||0); });
  var h = '<div class="fcast-perf-title">'+(venueTitle||'BOOKING PERFORMANCE')+' : ACTUAL VS. TARGET</div>';
  h += '<div class="fcast-bars">';
  rows.forEach(function(r){
    var act = r.act||0, tgt = r.tgt||0;
    var pct = tgt>0 ? Math.round(act/tgt*100) : (act>0?100:0);
    var actCls = !act ? 'fcast-bar-act-zero' : (tgt && act>=tgt ? 'fcast-bar-act-hi' : 'fcast-bar-act');
    var tw = Math.max(tgt?3:0, Math.round((tgt/maxV)*100));
    var aw = Math.max(act?3:0, Math.round((act/maxV)*100));
    h += '<div class="fcast-hbar-row" title="'+(r.tip||'')+'">';
    h += '<div class="fcast-hbar-meta"><div class="fcast-hbar-name">'+(r.label||'')+'</div><div class="fcast-hbar-sub">'+(r.dateLabel||r.sub||'')+'</div><div class="fcast-hbar-pct-inline">'+pct+'% complete</div></div>';
    h += '<div class="fcast-hbar-tracks">';
    h += '<div class="fcast-hbar-track"><div class="fcast-hbar-rail"><div class="fcast-hbar-fill '+actCls+'" style="width:'+aw+'%"></div></div><div class="fcast-hbar-amt">$'+(act?act.toLocaleString():'0')+'</div></div>';
    h += '<div class="fcast-hbar-track"><div class="fcast-hbar-rail"><div class="fcast-hbar-fill fcast-bar-tgt" style="width:'+tw+'%"></div></div><div class="fcast-hbar-amt">$'+(tgt?tgt.toLocaleString():'0')+'</div></div>';
    h += '</div></div>';
  });
  h += '</div>';
  h += '<div class="fcast-legend"><span><i style="background:#C62828"></i>Actual</span><span><i style="background:#E8A317"></i>Target</span></div>';
  return h;
}
/* Details table for PDF page 2 / Forecast layout (Artist, fee, ROI, Actual, Target, tables left, upside, %) */
/* Table inventory for a forecast event. A dated floor-plan range (Art Basel, 45 tables) is the inventory;
   otherwise the night's own total, then the floor plan as the fallback. */
function _fcastDatedPlan(e){
  var drop=(e && typeof roiFloorPlanDropFor==='function')?roiFloorPlanDropFor(e.venue, e.date):null;
  return !!(drop && drop.end);
}
/* Tables sold exactly as the Weekly Flash counts them (same week builder), so "# Table Left" matches the Flash. */
var _fcastFlashTblCache={t:0,w:{}};
/** Tables sold per the Basel Tracker (FourVenues bookings) — the number everyone sees on the tracker. */
function _baselTrackerTables(venue, date){
  try{
    var raw=window._baselTracker;
    if(!raw||!venue||!date) return null;
    var vs=(raw.venues&&raw.venues.length)?raw.venues:[{key:'casa_neos_bc',name:raw.venue||'Casa Neos Beach Club',nights:raw.nights}];
    for(var i=0;i<vs.length;i++){
      var v=vs[i];
      if(_baselVenueName(v)!==venue) continue;
      var ns=v.nights||[];
      for(var j=0;j<ns.length;j++){
        if(ns[j]&&ns[j].date===date&&ns[j].bookings!=null) return +ns[j].bookings||0;
      }
    }
  }catch(err){}
  return null;
}
function _fcastFlashTablesSold(e){
  try{
    if(e&&e.date){ var _bt=_baselTrackerTables(e.venue, e.date); if(_bt!=null) return _bt; }
    if(!e||!e.date||typeof _vipCollectFlashVenues!=='function'||typeof getVipWeekRange!=='function') return null;
    var d=new Date(e.date+'T12:00:00Z');
    var mon=new Date(d.getTime()-((d.getUTCDay()+6)%7)*86400000).toISOString().slice(0,10);
    var curMon=getVipWeekRange(0).mon;
    /* weeksBack semantics: 0 = last complete week, -1 = current week */
    var off=Math.round((new Date(curMon+'T12:00:00Z').getTime()-new Date(mon+'T12:00:00Z').getTime())/(7*86400000));
    var now=Date.now();
    if(now-_fcastFlashTblCache.t>5000) _fcastFlashTblCache={t:now,w:{}};
    /* The exact venue/show list the Weekly Flash renders for that week. */
    var vs=_fcastFlashTblCache.w[mon]||(_fcastFlashTblCache.w[mon]=_vipCollectFlashVenues(off));
    var list=Array.isArray(vs)?vs:((vs&&vs.venues)||[]);
    var v=list.find(function(x){ return x && x.venue===e.venue; });
    var sh=v&&(v.shows||[]).find(function(s){ return s.date===e.date; });
    return (sh && sh.tablesActual!=null) ? +sh.tablesActual : null;
  }catch(err){ return null; }
}
function _fcastTotalTables(e){
  if(!e) return 0;
  var fp=(typeof getVipFloorPlan==='function')?getVipFloorPlan(e.venue, e.date):null;
  var fpB=fp ? (fp.budget||0) : ((typeof _vipFloorPlan!=='undefined' && _vipFloorPlan[e.venue]) ? (_vipFloorPlan[e.venue].budget||0) : 0);
  var drop=(typeof roiFloorPlanDropFor==='function')?roiFloorPlanDropFor(e.venue, e.date):null;
  if(drop && drop.end && fpB>0) return fpB;
  return (e.totalTables>0 ? e.totalTables : fpB) || 0;
}
function _fcastDetailsTableHtml(events, venueShort){
  var rows = (events||[]).slice();
  var title = (venueShort||'VENUE')+' BOOKING PERFORMANCE : DETAILS';
  var h = '<div class="fcast-chart-wrap fcast-print-details" style="padding:0;overflow:hidden">';
  h += '<div class="fcast-perf-title">'+title+'</div>';
  h += '<div class="fcast-tbl-wrap" style="padding:0 0 10px"><table class="fcast-tbl fcast-details-tbl">';
  h += '<thead><tr>'
    + '<th class="left">Artist</th>'
    + '<th>DJ Cost</th>'
    + '<th>Date</th>'
    + '<th>ROI</th>'
    + '<th style="background:#dcfce7;color:#166534">Actual</th>'
    + '<th style="background:#FFF2CC;color:#7D5A00">Target</th>'
    + '<th style="background:#eef2ff;color:#3730a3">vs Yesterday</th>'
    + '<th># Table Left</th>'
    + '<th>Potential $ Upside</th>'
    + '<th>$ Ticket Sold</th>'
    + '<th>% Completion</th>'
    + '</tr></thead><tbody>';
  if(!rows.length){
    h += '<tr><td colspan="11" style="padding:14px;color:var(--ink3)">No upcoming shows</td></tr>';
  }
  rows.forEach(function(e){
    _fcastEnrich(e, true);
    var fee = e.djCost || 0;
    var dltY = _fcastDayDelta(e.venue, e.date, e.totalRevenue||0, e.bookedTables||0);
    var yPrev = _fcastSnapsFor(e, dltY).prev;
    var yDelta = _fcastFmtDelta(yPrev!=null ? (e.totalRevenue||0) - yPrev : null);
    var act = e.totalRevenue || 0;
    var tgt = e.bsTarget || (function(){ var r=venueRoiLookup(e.venue,e.date,fee); return r?r.bsTarget:0; })() || 0;
    var roi = e.roiTarget || (fee>0 && tgt>0 ? Math.round((tgt/fee)*10)/10 : (fee>0 && act>0 ? Math.round((act/fee)*10)/10 : 0));
    var fpPlan = (typeof getVipFloorPlan==='function') ? getVipFloorPlan(e.venue, e.date) : null;
    var fpBudget = fpPlan ? (fpPlan.budget||0) : ((typeof _vipFloorPlan!=='undefined' && _vipFloorPlan[e.venue]) ? (_vipFloorPlan[e.venue].budget||0) : 0);
    var totTables = _fcastTotalTables(e);
    var booked = e.bookedTables || 0;
    if(_fcastDatedPlan(e)){ var _fs=_fcastFlashTablesSold(e); if(_fs!=null) booked=_fs; } /* Art Basel: same sold count as the Flash */
    var tablesLeft = totTables>0 ? Math.max(0, totTables - booked) : null;
    var upside = tgt>0 ? Math.max(0, tgt - act) : 0;
    if(tablesLeft!=null && totTables>0 && tgt>0){
      upside = Math.max(upside, Math.round(tablesLeft * (tgt / totTables)));
    }
    var pct = tgt>0 ? Math.round(act/tgt*10000)/100 : null;
    var pctBg = pct==null ? '' : (pct>=100 ? '#dcfce7' : pct>0 ? '#fce7f3' : '');
    var dateObj = new Date(e.date+'T12:00:00');
    var dateStr = (dateObj.getMonth()+1)+'/'+dateObj.getDate()+'/'+dateObj.getFullYear();
    var artist = _fcastDjName(e.dj) || 'TBA';
    h += '<tr>';
    h += '<td class="left" style="font-weight:800">'+artist+'</td>';
    h += '<td>'+(fee?('$'+fee.toLocaleString()):'$0')+'</td>';
    h += '<td>'+dateStr+'</td>';
    h += '<td>'+(roi||0)+'</td>';
    h += '<td style="background:#dcfce7;font-weight:700">'+(act?('$'+act.toLocaleString()):'')+'</td>';
    h += '<td style="background:#FFF2CC;font-weight:700">'+(tgt?('$'+tgt.toLocaleString()):'')+'</td>';
    h += '<td style="background:#f5f7ff;font-weight:800;color:'+yDelta.c+'">'+yDelta.s+'</td>';
    h += '<td>'+(tablesLeft!=null?tablesLeft:'')+'</td>';
    h += '<td>'+(upside?('$'+upside.toLocaleString()):'')+'</td>';
    var tix = (typeof _fvTicketSales==='function') ? (_fvTicketSales(e.venue, e.date) || 0) : 0;
    h += '<td style="font-weight:700">'+(tix>0?('$'+Math.round(tix).toLocaleString()):'')+'</td>';
    h += '<td style="'+(pctBg?'background:'+pctBg+';':'')+'font-weight:800">'+(pct!=null?(pct.toFixed(2)+'%'):'')+'</td>';
    h += '</tr>';
  });
  h += '</tbody></table></div></div>';
  return h;
}
function _fcastPickupPct(dlt, tgt){
  if(!dlt || !dlt.hasPrev) return null;
  var gap = Math.max(0, (tgt||0) - (dlt.prevRev||0));
  if(gap <= 0){
    if((dlt.dRev||0) > 0) return 100;
    return 0;
  }
  return Math.round((dlt.dRev / gap) * 100);
}

/* ---- Morning / Afternoon forecast mode ----
   am = the original forecast (Actual vs Target, Details, Pick up pace, Basel) + vs-yesterday.
   pm = high level by location only: every day of the location, now vs this morning vs yesterday. */
var _fcastMode = 'am';
function setFcastMode(m){ _fcastMode = (m==='pm'||m==='nye') ? m : 'am'; renderForecast(); }
function _fcastSyncModeUI(){
  ['am','pm','nye'].forEach(function(k){
    var b = document.getElementById('fcastMode_'+k);
    if(b){ b.classList.toggle('on', _fcastMode===k); b.setAttribute('aria-pressed', _fcastMode===k?'true':'false'); }
  });
  var eb = document.getElementById('fcastEmailBtn');
  if(eb && !eb.disabled) eb.textContent = (_fcastMode==='pm') ? 'Send afternoon email' : 'Send all emails';
}
function _fcastFmtMoney(v){
  return (v==null || !isFinite(v)) ? '\u2014' : '$'+Math.round(v).toLocaleString();
}
function _fcastFmtDelta(v){
  if(v==null || !isFinite(v)) return {s:'\u2014', c:'#8e8e93'};
  var r = Math.round(v);
  if(r>0) return {s:'+$'+r.toLocaleString(), c:'#15803d'};
  if(r<0) return {s:'-$'+Math.abs(r).toLocaleString(), c:'#dc2626'};
  return {s:'$0', c:'#8e8e93'};
}
function _fcastFmtPts(v){
  if(v==null || !isFinite(v)) return {s:'\u2014', c:'#8e8e93'};
  var r = Math.round(v*10)/10;
  if(r>0) return {s:'+'+r.toFixed(1)+' pts', c:'#15803d'};
  if(r<0) return {s:'-'+Math.abs(r).toFixed(1)+' pts', c:'#dc2626'};
  return {s:'0.0 pts', c:'#8e8e93'};
}
function _fcastVenueTitle(v){
  return (v==='Casa Neos Beach Club') ? 'CASA NEOS BC'
    : (v==='Casa Neos Lounge') ? 'CASA NEOS LOUNGE'
    : (v==='MILA Lounge') ? 'MILA LOUNGE'
    : String(v||'VENUE').toUpperCase();
}
function _fcastMiamiDayStr(offset){
  var s;
  try{ s = new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()); }
  catch(e){ s = new Date().toISOString().slice(0,10); }
  if(!offset) return s;
  var d = new Date(s+'T12:00:00'); d.setDate(d.getDate()+offset);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
var _fcastSyncedCache = {ref:null, days:null};
/** Days on which the daily FourVenues sync wrote pacing snapshots (any show). */
function _fcastSyncedDays(){
  var pd = window._pacingData;
  if(_fcastSyncedCache.ref===pd && _fcastSyncedCache.days) return _fcastSyncedCache.days;
  var days = {};
  Object.keys(pd||{}).forEach(function(k){ var h=pd[k]; if(h) Object.keys(h).forEach(function(dd){ days[dd]=1; }); });
  _fcastSyncedCache = {ref:pd, days:days};
  return days;
}
/** Snapshots only exist for shows that already had bookings. If the sync ran that day and the show
 *  had never been booked before it, the position that day was $0 (not "unknown"). */
function _fcastImpliedZero(e, day){
  if(!_fcastSyncedDays()[day]) return null;
  var key = (e.venue+'_'+e.date).replace(/[^a-zA-Z0-9_-]/g,'_');
  var h = window._pacingData ? window._pacingData[key] : null;
  var ds = h ? Object.keys(h).sort() : [];
  if(!ds.length) return 0;
  return ds[0] > day ? 0 : null;
}
/** {prev, bod} positions for one show: yesterday's and this morning's first sync of the day. */
function _fcastSnapsFor(e, d){
  var prev = d.hasPrev ? d.prevRev : _fcastImpliedZero(e, _fcastMiamiDayStr(-1));
  var bod  = d.hasBod  ? d.bodRev  : _fcastImpliedZero(e, _fcastMiamiDayStr(0));
  return { prev:prev, bod:bod };
}
/** One row per show: now, this morning (BOD snapshot), yesterday (prior Miami day snapshot). */
function _fcastPosRows(events){
  return (events||[]).map(function(e){
    _fcastEnrich(e, true);
    var tgt = e.bsTarget || (function(){ var r=venueRoiLookup(e.venue,e.date,e.djCost||0); return r?r.bsTarget:0; })() || 0;
    var act = e.totalRevenue || 0;
    var d = _fcastDayDelta(e.venue, e.date, act, e.bookedTables||0);
    var s = _fcastSnapsFor(e, d);
    return { e:e, act:act, tgt:tgt, d:d, prev:s.prev, bod:s.bod };
  });
}
/** Location totals. Deltas only use days that have the comparison snapshot, so they stay like-for-like. */
function _fcastPosTotals(rows){
  var t = {n:rows.length, act:0, tgt:0, prev:0, prevN:0, prevAct:0, prevTgt:0, bod:0, bodN:0, bodAct:0, bodTgt:0};
  rows.forEach(function(r){
    t.act += r.act; t.tgt += r.tgt;
    if(r.prev!=null){ t.prevN++; t.prev += r.prev; t.prevAct += r.act; t.prevTgt += r.tgt; }
    if(r.bod!=null){ t.bodN++; t.bod += r.bod; t.bodAct += r.act; t.bodTgt += r.tgt; }
  });
  t.dPrev = t.prevN ? (t.prevAct - t.prev) : null;
  t.dBod  = t.bodN  ? (t.bodAct  - t.bod)  : null;
  t.pct = t.tgt>0 ? t.act/t.tgt*100 : null;
  t.ptsPrev = t.prevTgt>0 ? (t.prevAct - t.prev)/t.prevTgt*100 : null;
  t.ptsBod  = t.bodTgt>0  ? (t.bodAct  - t.bod)/t.bodTgt*100  : null;
  return t;
}
function _fcastKpiSub(label, f){
  var arrow = (f.c==='#15803d') ? '\u25B2 ' : (f.c==='#dc2626') ? '\u25BC ' : '';
  return '<div style="font-size:12px;font-weight:800;margin-top:3px;color:'+f.c+'">'+arrow+f.s+' <span style="font-weight:600;color:var(--ink3)">'+label+'</span></div>';
}
function _fcastAsOfLabel(when){
  try{
    var live = window._forecastLive;
    var ts = when ? new Date(when) : (live && live.updatedAt) ? new Date(live.updatedAt) : new Date();
    return ts.toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' ET';
  }catch(e){ return ''; }
}
/* ---- Basel Tracker comparisons: now vs this morning vs yesterday ---- */
function _baselVenueName(v){
  if(v && v.name) return v.name;
  var k = v && v.key;
  return k==='casa_neos_bc' ? 'Casa Neos Beach Club' : k==='mila_lounge' ? 'MILA Lounge' : k==='casa_neos_lounge' ? 'Casa Neos Lounge' : '';
}
/** Yesterday / this-morning position of one night (pacing snapshots; no bookings then = $0). */
function _baselNightCmp(venueName, date, rev){
  return _fcastSnapsFor({venue:venueName, date:date}, _fcastDayDelta(venueName, date, rev, 0));
}
/** ACTUAL sales of a night that is over: Toast bottle service + FourVenues ticket sales (same number as the calendar BS Actual). null while the night is tonight or later. */
function _baselNightActual(venueName, date){
  var biz=(typeof _liveBizDate==='function')?_liveBizDate():'';
  if(!biz || !date || !(date<biz) || typeof _baselActualBs!=='function') return null;
  var a=_baselActualBs(venueName, date);
  if(a==null) return null;
  return a + ((typeof _tixInBs==='function') ? (+_tixInBs(venueName, date)||0) : 0);
}
/**
 * Copy of the Basel Tracker data where every night that is over carries its ACTUAL sales instead of the FourVenues
 * booking total. Nights/venues/totals are flagged (_actual, _fvRevenue keeps the FourVenues figure) so referrer and
 * channel tables, which are FourVenues bookings, still add up.
 */
function _baselActualize(raw){
  if(!raw || !raw.nights) return raw;
  var out={}, k;
  for(k in raw) out[k]=raw[k];
  var actByKeyDate={}, deltaByDate={}, totalDelta=0, anyAct=false, lastAct='';
  function cloneNights(v, name){
    var vd=0;
    var ns=(v.nights||[]).map(function(n){
      if(!n || !n.date) return n;
      var a=_baselNightActual(name, n.date);
      if(a==null) return n;
      var n2={}; for(var kk in n) n2[kk]=n[kk];
      n2._fvRevenue=+n.totalRevenue||0; n2._actual=true; n2.totalRevenue=a;
      var d=a-n2._fvRevenue; vd+=d;
      deltaByDate[n.date]=(deltaByDate[n.date]||0)+d;
      actByKeyDate[(v.key||name)+'|'+n.date]=a;
      anyAct=true; if(n.date>lastAct) lastAct=n.date;
      return n2;
    });
    return {nights:ns, delta:vd};
  }
  if(raw.venues && raw.venues.length){
    out.venues=raw.venues.map(function(v){
      var r=cloneNights(v, _baselVenueName(v));
      var v2={}; for(var kk in v) v2[kk]=v[kk];
      v2.nights=r.nights;
      v2._fvRevenue=+v.totalRevenue||0;
      v2.totalRevenue=v2._fvRevenue + r.delta;
      totalDelta+=r.delta;
      return v2;
    });
    out.nights=(raw.nights||[]).map(function(n){
      if(!n || deltaByDate[n.date]==null) return n;
      var n2={}; for(var kk in n) n2[kk]=n[kk];
      n2._fvRevenue=+n.totalRevenue||0;
      n2.totalRevenue=n2._fvRevenue + deltaByDate[n.date];
      var bv={}, all=true, any=false;
      Object.keys(n.byVenue||{}).forEach(function(key){
        var c={}; for(var kk in n.byVenue[key]) c[kk]=n.byVenue[key][kk];
        var a=actByKeyDate[key+'|'+n.date];
        if(a!=null){ c.revenue=a; c._actual=true; any=true; } else all=false;
        bv[key]=c;
      });
      n2.byVenue=bv; n2._actual=any && all;
      return n2;
    });
  } else {
    var one={key:'casa_neos_bc', name:raw.venue||'Casa Neos Beach Club', nights:raw.nights};
    var r1=cloneNights(one, one.name);
    out.nights=r1.nights; totalDelta+=r1.delta;
  }
  out._fvRevenue=+raw.totalRevenue||0;
  out.totalRevenue=out._fvRevenue + totalDelta;
  out._actualThrough=anyAct ? lastAct : '';
  return out;
}
/** Small ACTUAL label for a night that is over. */
function _baselActualTag(onDark){
  return '<i class="bsl-actual" style="display:block;font-style:normal;font-size:10px;font-weight:900;letter-spacing:.09em;line-height:1.3;color:'+(onDark?'#86efac':'#15803d')+'">ACTUAL</i>';
}
function _baselNightItems(v){
  var name = _baselVenueName(v);
  return (v.nights||[]).filter(function(n){ return n && n.date; }).map(function(n){
    return { venue:name, date:n.date, rev:+n.totalRevenue||0, tb:+n.bookings||0, actual:!!n._actual };
  });
}
/** Sum a set of nights. Deltas only use nights that have the comparison snapshot. */
function _baselCmpSum(items){
  var t = {n:items.length, now:0, prev:0, prevN:0, prevNow:0, bod:0, bodN:0, bodNow:0};
  items.forEach(function(it){
    /* An ACTUAL night is Toast sales, not comparable with FourVenues snapshots, so it carries no delta. */
    if(it.actual){ it.prev=null; it.bod=null; }
    else if(it.prev===undefined){ var s=_baselNightCmp(it.venue, it.date, it.rev); it.prev=s.prev; it.bod=s.bod; }
    t.now += it.rev;
    if(it.prev!=null){ t.prevN++; t.prev += it.prev; t.prevNow += it.rev; }
    if(it.bod!=null){ t.bodN++; t.bod += it.bod; t.bodNow += it.rev; }
  });
  t.dPrev = t.prevN ? t.prevNow - t.prev : null;
  t.dBod  = t.bodN  ? t.bodNow  - t.bod  : null;
  return t;
}
/** Like _fcastFmtDelta but a zero reads "no change". */
function _fcastDeltaTxt(v){
  if(v==null || !isFinite(v)) return {s:'n/a', c:'#8e8e93'};
  var r = Math.round(v);
  if(r>0) return {s:'+$'+r.toLocaleString(), c:'#15803d'};
  if(r<0) return {s:'-$'+Math.abs(r).toLocaleString(), c:'#dc2626'};
  return {s:'no change', c:'#8e8e93'};
}
function _fcastOnDark(c){ return c==='#15803d' ? '#86efac' : c==='#dc2626' ? '#fca5a5' : '#cbd5e1'; }
function _baselDeltaTag(v, label, tag, onDark){
  var f = _fcastDeltaTxt(v);
  var arrow = (f.c==='#15803d') ? '\u25B2 ' : (f.c==='#dc2626') ? '\u25BC ' : '';
  return '<'+(tag||'i')+' class="bsl-delta" style="color:'+(onDark?_fcastOnDark(f.c):f.c)+'">'+arrow+f.s+' <span class="bsl-delta-lbl">'+label+'</span></'+(tag||'i')+'>';
}
function _baselDayLabel(date){
  var d = new Date(date+'T12:00:00');
  return isNaN(d.getTime()) ? date : d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
}
function _baselAfternoonModel(){
  var raw = _baselActualize(window._baselTracker);
  if(!raw || !raw.nights) return null;
  var venues = (raw.venues && raw.venues.length) ? raw.venues : [{
    key:'casa_neos_bc', name:raw.venue||'Casa Neos Beach Club', totalRevenue:raw.totalRevenue,
    totalBookings:raw.totalBookings, nights:raw.nights
  }];
  var all = [];
  var list = venues.map(function(v){
    var items = _baselNightItems(v);
    var sum = _baselCmpSum(items);
    items.forEach(function(it){ all.push(it); });
    return {
      key:v.key, name:_baselVenueName(v),
      short:BASEL_VENUE_SHORT[v.key] || _baselVenueName(v),
      color:BASEL_VENUE_COLORS[v.key] || '#475569',
      rev:(+v.totalRevenue>0 ? +v.totalRevenue : sum.now), tb:+v.totalBookings||0,
      items:items, sum:sum
    };
  });
  var total = _baselCmpSum(all);
  return { venues:list, sum:total, rev:(+raw.totalRevenue>0 ? +raw.totalRevenue : total.now), updatedAt:raw.updatedAt };
}
/** Afternoon forecast = the Basel Tracker on one page: each location and day, now vs this morning vs yesterday. */
function _baselAfternoonHtml(){
  var m = _baselAfternoonModel();
  if(!m) return '<div class="fcast-pm-page"><div class="bsl-empty">Basel weekend sales have not synced yet.</div></div>';
  function money(n){ return '$'+Math.round(+n||0).toLocaleString(); }
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  var span = m.venues.map(function(v){
    var ds = v.items.map(function(i){ return i.date; });
    return v.short + (ds.length>1 ? ' '+_baselDayLabel(ds[0])+' \u2013 '+_baselDayLabel(ds[ds.length-1]) : '');
  }).join(' \u00b7 ');
  var h = '<div class="fcast-pm-page">';
  h += '<div class="bsl-hero"><div><div class="bsl-hero-kicker">Art Basel 2026 \u00b7 Afternoon update</div>'
     + '<div class="bsl-hero-title">BASEL Tracker</div>'
     + '<div class="bsl-hero-sub">'+esc(span)+'</div></div>'
     + '<div class="bsl-hero-right"><div class="bsl-hero-total">'+money(m.rev)+'</div>'
     + _baselDeltaTag(m.sum.dBod, 'vs this morning', 'div', true)
     + _baselDeltaTag(m.sum.dPrev, 'vs yesterday', 'div', true)
     + '<div class="bsl-hero-upd">FourVenues \u00b7 updated '+_fcastAsOfLabel(m.updatedAt)+'</div></div></div>';
  h += '<div class="bsl-venue-grid">';
  m.venues.forEach(function(v){
    h += '<div class="bsl-venue" style="border-left-color:'+v.color+'">'
       + '<div class="bsl-venue-name" style="color:'+v.color+'">'+esc(v.short)+'</div>'
       + '<div class="bsl-venue-total">'+money(v.rev)+'</div>'
       + _baselDeltaTag(v.sum.dBod, 'vs this morning', 'div')
       + _baselDeltaTag(v.sum.dPrev, 'vs yesterday', 'div')
       + '<div class="bsl-venue-days" style="margin-top:10px">';
    v.items.forEach(function(it, i){
      var c = baselDayColor(it.date, i);
      h += '<div class="bsl-venue-day" style="background:'+c.soft+'">'
         + '<span style="color:'+c.ink+'">'+_baselDayLabel(it.date)+'</span>'
         + '<b>'+money(it.rev)+'</b><em>'+it.tb+' tb</em>'
         + (it.actual ? _baselActualTag()
            : _baselDeltaTag(it.bod!=null ? it.rev-it.bod : null, 'morning')
              + _baselDeltaTag(it.prev!=null ? it.rev-it.prev : null, 'yesterday'))
         + '</div>';
    });
    h += '</div></div>';
  });
  h += '</div>';
  h += '<div class="bsl-muted" style="font-size:10px">morning = first FourVenues sync today &middot; yesterday = first sync yesterday &middot; nights with no bookings then count as $0. ACTUAL = Toast bottle service + FourVenues ticket sales for nights that are over.</div>';
  h += '</div>';
  return h;
}
/** Toast actual bottle service for one venue night (finished nights from the schedule, tonight from the live feed). */
function _baselActualBs(venue, date){
  var live=window._liveNight;
  if(live && live.date===date && live.salesByVenue && live.salesByVenue[venue]!=null && +live.salesByVenue[venue]>0) return +live.salesByVenue[venue];
  var row=(typeof SCHED!=='undefined'?SCHED:[]).find(function(r){ return r && (r.v||r.venue)===venue && r.d===date; });
  /* bs_a already includes the ticket part (bs_tix) from this week on; the emails show BS and tickets in separate columns. */
  if(row && row.bs_a!=null && +row.bs_a>0) return Math.max(0, +row.bs_a - (+row.bs_tix||0));
  /* A night that is over with no Toast sales is $0, never "no data". Tonight and later stay open (null). */
  var biz=(typeof _liveBizDate==='function')?_liveBizDate():'';
  return (biz && date<biz) ? 0 : null;
}
/** Ticket sales FourVenues sold for one venue night (net of refunds), or null when FourVenues has no record of the night. */
function _fvTicketSales(venue, date){
  var f=window._fvTickets;
  var m=f && f.byVenueDate && f.byVenueDate[venue];
  var c=m && m[date];
  if(c==null) return null;
  var v=+(typeof c==='object' ? c.sales : c);
  return isFinite(v) ? v : null;
}
/** First night whose BS Actual includes FourVenues ticket sales (this Basel week onward). */
var RDG_TIX_FROM='2026-11-30';
/** Ticket part added to BS Actual for a venue night: FourVenues tickets from RDG_TIX_FROM through tonight, else 0. */
function _tixInBs(venue, date){
  if(!date || date<RDG_TIX_FROM) return 0;
  var biz=(typeof _liveBizDate==='function')?_liveBizDate():'';
  if(biz && date>biz) return 0;
  var v=_fvTicketSales(venue, date);
  return (v!=null && v>0) ? v : 0;
}
/** Ticket sales for a schedule row, 0 when none. FourVenues is the source; Toast (table-less ticket items) only when FourVenues has no record. */
function _showTickets(r){
  if(!r) return 0;
  var fvT=_fvTicketSales(r.v||r.venue, r.d);
  if(fvT!=null) return fvT>0 ? fvT : 0;
  var ta=window._toastActuals;
  var m=ta && ta.ticketsByVenueDate && ta.ticketsByVenueDate[r.v||r.venue];
  var v=m && r.d ? +m[r.d] : 0;
  return isFinite(v) && v>0 ? v : 0;
}
/** Toast ticket sales (items named "ticket") for one venue night. Finished nights with none sold are $0; tonight and later stay open (null). */
function _baselTickets(venue, date){
  var fvT=_fvTicketSales(venue, date);
  if(fvT!=null) return fvT;
  var ta=window._toastActuals;
  var m=ta && ta.ticketsByVenueDate && ta.ticketsByVenueDate[venue];
  if(m && m[date]!=null && isFinite(+m[date])) return +m[date];
  var biz=(typeof _liveBizDate==='function')?_liveBizDate():'';
  return (biz && date<biz) ? 0 : null;
}
/** Small email table: ACTUAL bottle service per location and Basel day, plus totals. Plain HTML for the email body. */
function _baselActualBsTableHtml(){
  var m=_baselAfternoonModel();
  if(!m) return '';
  var dates=[];
  m.venues.forEach(function(v){ v.items.forEach(function(it){ if(dates.indexOf(it.date)<0) dates.push(it.date); }); });
  dates.sort();
  if(!dates.length) return '';
  function money(n){ return '$'+Math.round(+n||0).toLocaleString(); }
  var th='padding:5px 10px;border:1px solid #d1d5db;background:#f3f4f6;font-size:12px;text-align:right;white-space:nowrap';
  var td='padding:5px 10px;border:1px solid #d1d5db;font-size:13px;text-align:right;white-space:nowrap';
  var colTot=dates.map(function(){ return null; });
  var tixCol=dates.map(function(){ return null; });
  var tixGrand=null;
  var _bizNow=(typeof _liveBizDate==='function')?_liveBizDate():'';
  var grand=null;
  var h='<div style="margin:8px 0 14px"><div style="font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#48484a;margin-bottom:4px">BASEL \u00b7 Actual BS + Tickets</div>'
    +'<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-family:Segoe UI,Arial,sans-serif"><tr>'
    +'<th style="'+th+';text-align:left">Location</th>'
    +dates.map(function(d){ return '<th style="'+th+'">'+_baselDayLabel(d)+'</th>'; }).join('')
    +'<th style="'+th+'">Total</th></tr>';
  m.venues.forEach(function(v){
    var tot=null;
    var cells=dates.map(function(d, i){
      var has=v.items.some(function(it){ return it.date===d; });
      if(!has) return '<td style="'+td+';color:#c7c7cc">\u2013</td>';
      var a=_baselActualBs(v.name, d);
      var tx=_baselTickets(v.name, d);
      if(tx!=null && _bizNow && d>_bizNow) tx=null; /* advance sales for nights that have not started are not an actual yet */
      /* Cell = Toast BS + FourVenues tickets. A night with no BS yet stays open. */
      if(a!=null){
        var cell=a+(tx>0?tx:0);
        tot=(tot||0)+cell; colTot[i]=(colTot[i]||0)+cell;
        if(tx!=null){ tixCol[i]=(tixCol[i]||0)+tx; tixGrand=(tixGrand||0)+tx; }
        return '<td style="'+td+';font-weight:700">'+money(cell)+'</td>';
      }
      return '<td style="'+td+';color:#8e8e93">\u2014</td>';
    }).join('');
    if(tot!=null) grand=(grand||0)+tot;
    h+='<tr><td style="'+td+';text-align:left;font-weight:700;color:'+v.color+'">'+v.short+'</td>'+cells
      +'<td style="'+td+';font-weight:800">'+(tot==null?'\u2014':money(tot))+'</td></tr>';
  });
  h+='<tr><td style="'+td+';text-align:left;font-weight:800;background:#f9fafb">All locations</td>'
    +colTot.map(function(t){ return '<td style="'+td+';font-weight:800;background:#f9fafb">'+(t==null?'\u2014':money(t))+'</td>'; }).join('')
    +'<td style="'+td+';font-weight:800;background:#f9fafb">'+(grand==null?'\u2014':money(grand))+'</td></tr>'
    +'<tr><td style="'+td+';text-align:left;font-style:italic;color:#6b7280">incl. Ticket Sales</td>'
    +tixCol.map(function(t){ return '<td style="'+td+';font-style:italic;color:#6b7280">'+(t==null?'\u2014':money(t))+'</td>'; }).join('')
    +'<td style="'+td+';font-style:italic;color:#6b7280">'+(tixGrand==null?'\u2014':money(tixGrand))+'</td></tr></table></div>';
  h+='<div style="font-size:10px;color:#8e8e93;margin:-8px 0 12px">Each figure = Toast table sales (BS) + tickets sold in FourVenues (net of refunds). The last row shows the ticket part. ROI Actual and Result use the same total.</div>';
  try{ h+=_baselPerfTableHtml(dates, m); }catch(e){ console.warn('Basel performance table failed', e); }
  return h;
}
/** Scheduled performances that never took place, hidden from the Basel email tables: venue|date|DJ (upper case). */
var _BASEL_EMAIL_SKIP=['Casa Neos Lounge|2026-12-02|ONOMA'];
/** Email table: every Basel performance (DJ) by day and location with fee, target, actual BS, ROI and result; later nights stay Pending. */
function _baselPerfTableHtml(dates, m){
  var from=dates[0], to=dates[dates.length-1];
  var biz=(typeof _liveBizDate==='function')?_liveBizDate():'';
  var names=m.venues.map(function(v){ return v.name; });
  var rows=(typeof SCHED!=='undefined'?SCHED:[]).filter(function(r){
    var v=r && (r.v||r.venue);
    if(!(r && r.d && r.d>=from && r.d<=to && names.indexOf(v)>=0 && (r.dj||r.fee))) return false;
    /* Performances that did not happen stay out of the email: marked cancelled in the schedule, or listed here. */
    if(r._s==='cancel' || /cancel|withdraw|did not (happen|perform)|no[- ]show/i.test(String(r.note||'')+' '+String(r.djStatus||''))) return false;
    if(_BASEL_EMAIL_SKIP.indexOf(v+'|'+r.d+'|'+String(r.dj||'').toUpperCase())>=0) return false;
    return true;
  });
  if(!rows.length) return '';
  var order={}; names.forEach(function(n,i){ order[n]=i; });
  rows.sort(function(a,b){ return a.d<b.d?-1:a.d>b.d?1:(order[a.v||a.venue]-order[b.v||b.venue]); });
  var short={}; m.venues.forEach(function(v){ short[v.name]=v; });
  function money(n){ return '$'+Math.round(+n||0).toLocaleString(); }
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  var th='padding:5px 9px;border:1px solid #d1d5db;background:#f3f4f6;font-size:12px;text-align:right;white-space:nowrap';
  var td='padding:5px 9px;border:1px solid #d1d5db;font-size:13px;text-align:right;white-space:nowrap';
  var h='<div style="margin:0 0 14px"><div style="font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#48484a;margin-bottom:4px">BASEL \u00b7 Performances by location</div>'
    +'<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-family:Segoe UI,Arial,sans-serif"><tr>'
    +'<th style="'+th+';text-align:left">Day</th><th style="'+th+';text-align:left">Location</th><th style="'+th+';text-align:left">Performance</th>'
    +'<th style="'+th+'">Cost</th><th style="'+th+'">BS Target</th><th style="'+th+'">BS Actual</th><th style="'+th+'">Ticket Sales</th><th style="'+th+'">Total</th><th style="'+th+'">% Target</th>'
    +'<th style="'+th+'">ROI Target</th><th style="'+th+'">ROI Actual</th><th style="'+th+';text-align:center">Result</th></tr>';
  rows.forEach(function(r){
    var venue=r.v||r.venue, v=short[venue]||{short:venue,color:'#475569'};
    var t=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m,roi_t:r.roi_t};
    var fee=+(r.fee!=null?r.fee:r.cost)||0;
    var done=biz && r.d<biz, tonight=biz && r.d===biz;
    var act=_baselActualBs(venue, r.d);
    var tix=_baselTickets(venue, r.d);
    /* Total actual = BS + ticket sales; it feeds ROI Actual, % Target and the Beat/Missed result in this email. */
    var total=act!=null ? act+(tix>0?tix:0) : null;
    var roi=total!=null ? (fee>0 ? total/fee : null) : null;
    var res, resCol, resBg;
    if(total!=null && (done||tonight)){
      var hit=(t.roi_t>0 && roi!=null) ? roi>=t.roi_t : (t.bs_m>0 ? total>=t.bs_m : null);
      if(tonight){ res='Tonight'; resCol='#1d4ed8'; resBg='#dbeafe'; }
      else if(hit===true){ res='Beat'; resCol='#15803d'; resBg='#dcfce7'; }
      else if(hit===false){ res='Missed'; resCol='#b91c1c'; resBg='#fee2e2'; }
      else { res='\u2014'; resCol='#8e8e93'; resBg=''; }
    } else if(done){ res='No data'; resCol='#8e8e93'; resBg=''; }
    else { res=tonight?'Tonight':'Pending'; resCol=tonight?'#1d4ed8':'#92400e'; resBg=tonight?'#dbeafe':'#fef3c7'; }
    var pct=(total!=null && t.bs_m>0) ? Math.round(total/t.bs_m*100)+'%' : '\u2014';
    h+='<tr><td style="'+td+';text-align:left">'+_baselDayLabel(r.d)+'</td>'
      +'<td style="'+td+';text-align:left;font-weight:700;color:'+v.color+'">'+esc(v.short)+'</td>'
      +'<td style="'+td+';text-align:left;font-weight:700;white-space:normal;min-width:140px">'+esc(r.dj||'\u2014')+'</td>'
      +'<td style="'+td+'">'+(fee?money(fee):'\u2014')+'</td>'
      +'<td style="'+td+'">'+(t.bs_m>0?money(t.bs_m):'\u2014')+'</td>'
      +'<td style="'+td+(act!=null?';font-weight:800':';color:#8e8e93')+'">'+(act!=null?money(act):'\u2014')+'</td>'
      +'<td style="'+td+(tix!=null&&tix>0?';font-weight:700':';color:#8e8e93')+'">'+(tix!=null?money(tix):'\u2014')+'</td>'
      +'<td style="'+td+(total!=null?';font-weight:800':';color:#8e8e93')+'">'+(total!=null?money(total):'\u2014')+'</td>'
      +'<td style="'+td+'">'+pct+'</td>'
      +'<td style="'+td+'">'+(t.roi_t>0?(+t.roi_t).toFixed(2)+'x':'\u2014')+'</td>'
      +'<td style="'+td+(roi!=null?';font-weight:800':';color:#8e8e93')+'">'+(roi!=null?roi.toFixed(2)+'x':'\u2014')+'</td>'
      +'<td style="'+td+';text-align:center;font-weight:800;color:'+resCol+(resBg?';background:'+resBg:'')+'">'+res+'</td></tr>';
  });
  h+='</table></div>';
  return h;
}
/** One bullet per location for the afternoon email: total, then each day, vs this morning and yesterday. */
function _baselAfternoonBullets(){
  var m = _baselAfternoonModel();
  if(!m) return '';
  function money(n){ return '$'+Math.round(+n||0).toLocaleString(); }
  /* Only real changes are listed; a zero (or unknown) change is left out. */
  function changed(v){ return v!=null && isFinite(v) && Math.round(v)!==0; }
  function parts(dBod, dPrev){
    var out = [];
    [[dBod,'vs this morning'],[dPrev,'vs yesterday']].forEach(function(x){
      if(!changed(x[0])) return;
      var f = _fcastDeltaTxt(x[0]);
      out.push('<span style="color:'+f.c+';font-weight:700">'+f.s+'</span> '+x[1]);
    });
    return out;
  }
  var h = '<ul style="margin:10px 0 0;padding-left:20px">';
  m.venues.forEach(function(v){
    var vp = parts(v.sum.dBod, v.sum.dPrev);
    h += '<li style="margin:0 0 10px"><b>'+v.name+'</b>: '+money(v.rev)+' now'+(vp.length ? ' ('+vp.join(', ')+')' : ' (no change)');
    v.items.forEach(function(it){
      var ip = parts(it.bod!=null ? it.rev-it.bod : null, it.prev!=null ? it.rev-it.prev : null);
      if(!ip.length) return;
      h += '<br>&nbsp;&nbsp;&bull; '+_baselDayLabel(it.date)+': '+money(it.rev)+' ('+ip.join(', ')+')';
    });
    h += '</li>';
  });
  var tp = parts(m.sum.dBod, m.sum.dPrev);
  h += '</ul>';
  h += '<div style="margin:4px 0 0;padding-top:8px;border-top:1px solid #d1d5db"><b>Total, all locations</b>: <b>'+money(m.rev)+'</b> now'
    + (tp.length ? ' ('+tp.join(', ')+')' : ' (no change)') + '</div>';
  return h;
}

/* ---- Projected sales from FV_PERF_DB (artist D-4 pace + weekday/Sunday baselines) ---- */
function _perfNormDj(s){
  return String(s||'').toUpperCase().replace(/\?+/g,'').replace(/&/g,' AND ').replace(/B2B/g,' ')
    .replace(/[^A-Z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}
function _perfRows(){
  return (typeof FV_PERF_DB!=='undefined' && Array.isArray(FV_PERF_DB)) ? FV_PERF_DB : [];
}
function _perfIsHistorical(r){
  if(!r || !r.date) return false;
  var n=new Date();
  var today=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');
  if(r.date >= today) return false;
  if(r.finalBs==null) return false;
  if(r.finalSrc==='toast') return true;
  return !!(r.scrapedAt && r.scrapedAt > r.date);
}
function _perfMedian(nums){
  var a=(nums||[]).filter(function(n){ return n!=null && isFinite(n); }).slice().sort(function(x,y){ return x-y; });
  if(!a.length) return null;
  var m=Math.floor(a.length/2);
  return a.length%2 ? a[m] : (a[m-1]+a[m])/2;
}
function _perfRevAtDaysOut(row, daysOut){
  if(!row || daysOut==null) return null;
  if(daysOut>=12) return row.d14Rev;
  if(daysOut>=6) return row.d7Rev;
  if(daysOut>=3) return row.d4Rev;
  if(daysOut>=1) return row.d1Rev;
  return row.d0Rev!=null ? row.d0Rev : row.finalBs;
}
/** Snapshot revenue N days before event from Firebase pacing (live). */
function _fcastSnapAtDaysOut(venue, date, daysOut){
  var key=(venue+'_'+date).replace(/[^a-zA-Z0-9_-]/g,'_');
  var hist=window._pacingData ? window._pacingData[key] : null;
  if(!hist) return null;
  var target=new Date(date+'T12:00:00');
  target.setDate(target.getDate()-daysOut);
  var want=_ymdLocal ? _ymdLocal(target) : target.toISOString().slice(0,10);
  if(hist[want] && hist[want].revenue!=null) return { day:want, revenue:hist[want].revenue, tables:hist[want].tables };
  // nearest snapshot within ?1 day
  var best=null, bestDist=99;
  Object.keys(hist).forEach(function(d){
    var dist=Math.abs((new Date(d+'T12:00:00')-target)/86400000);
    if(dist<bestDist){ bestDist=dist; best={ day:d, revenue:hist[d].revenue, tables:hist[d].tables }; }
  });
  return (best && bestDist<=1.5) ? best : null;
}
function _perfArtistComps(venue, dj, excludeDate){
  var key=_perfNormDj(dj);
  if(!key) return [];
  return _perfRows().filter(function(r){
    if(!_perfIsHistorical(r)) return false;
    if(r.venue!==venue) return false;
    if(excludeDate && r.date===excludeDate) return false;
    return r.djKey===key || (r.djKey && (r.djKey.indexOf(key)>=0 || key.indexOf(r.djKey)>=0) && Math.min(r.djKey.length,key.length)>=4);
  }).sort(function(a,b){ return a.date<b.date?1:a.date>b.date?-1:0; });
}
function _perfWeekdayComps(venue, dow, excludeDate){
  return _perfRows().filter(function(r){
    if(!_perfIsHistorical(r)) return false;
    if(r.venue!==venue) return false;
    if(r.dow!==dow) return false;
    if(excludeDate && r.date===excludeDate) return false;
    return true;
  });
}
/**
 * Project final BS for an upcoming show.
 * 1) Artist history: median(final / rev_at_similar_days_out) ? current
 * 2) Weekday/Sunday baseline: same using D-4 mult when available, else median final
 * 3) Blend when both exist
 */
function _fcastProjectSales(e){
  _fcastEnrich(e);
  var days=_daysTo(e.date);
  var cur=e.totalRevenue||0;
  var dow=new Date(e.date+'T12:00:00').getDay();
  var artist=_perfArtistComps(e.venue, e.dj, e.date);
  var weekday=_perfWeekdayComps(e.venue, dow, e.date);
  var DOW_N=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  function multsFrom(rows){
    var ms=[];
    rows.forEach(function(r){
      var past=_perfRevAtDaysOut(r, Math.max(0, days));
      if(past!=null && past>0 && r.finalBs!=null) ms.push(r.finalBs/past);
      else if(r.multD4!=null && days>=3 && days<=5) ms.push(r.multD4);
    });
    return ms;
  }

  var artistMult=_perfMedian(multsFrom(artist));
  var weekMult=_perfMedian(multsFrom(weekday));
  var weekFinalMed=_perfMedian(weekday.map(function(r){ return r.finalBs; }));
  var weekD4Med=_perfMedian(weekday.filter(function(r){ return r.d4Rev>0; }).map(function(r){ return r.d4Rev; }));
  var weekMultD4=_perfMedian(weekday.filter(function(r){ return r.multD4!=null; }).map(function(r){ return r.multD4; }));

  var artistProj=(artistMult!=null && cur>0) ? Math.round(cur*artistMult) : null;
  var weekProj=null;
  if(weekMult!=null && cur>0) weekProj=Math.round(cur*weekMult);
  else if(weekMultD4!=null && cur>0 && days<=5) weekProj=Math.round(cur*weekMultD4);
  else if(weekFinalMed!=null) weekProj=Math.round(weekFinalMed);

  var projected=null, method='?';
  if(artistProj!=null && weekProj!=null){
    projected=Math.round(artistProj*0.6 + weekProj*0.4);
    method='Artist + '+DOW_N[dow]+' blend';
  } else if(artistProj!=null){
    projected=artistProj; method='Artist history';
  } else if(weekProj!=null){
    projected=weekProj; method=DOW_N[dow]+' baseline';
  }

  // Best prior artist show for "4 days out last time" story
  var prior=null;
  for(var i=0;i<artist.length;i++){
    if(artist[i].d4Rev!=null || artist[i].finalBs!=null){ prior=artist[i]; break; }
  }

  return {
    days:days, cur:cur, dow:dow, dowLabel:DOW_N[dow],
    projected:projected, method:method,
    artistMult:artistMult, weekMult:weekMult, weekMultD4:weekMultD4,
    weekFinalMed:weekFinalMed, weekD4Med:weekD4Med,
    artistN:artist.length, weekN:weekday.length,
    prior:prior,
    artistProj:artistProj, weekProj:weekProj
  };
}
function _fmtMoneyShort(n){
  if(n==null || !isFinite(n)) return '\u2014';
  var a=Math.abs(n);
  if(a>=1e6) return (n<0?'-':'')+'$'+(a/1e6).toFixed(2)+'M';
  if(a>=1000) return (n<0?'-':'')+'$'+(a/1000).toFixed(1).replace(/\.0$/,'')+'K';
  return (n<0?'-':'')+'$'+Math.round(a);
}

/* ---- Forecast page-1: last-night recap (3 venues) ---- */
var FCAST_NIGHT_VENUES = ['Casa Neos Beach Club','Casa Neos Lounge','MILA Lounge','HONO Lounge'];
function _fcastSameVenue(a, b){
  if(!a || !b) return false;
  if(a === b) return true;
  var A = String(a).toLowerCase(), B = String(b).toLowerCase();
  if(A === B) return true;
  var beach = /beach/.test(A), lounge = /lounge/.test(A) && !/mila|mm\s*club/.test(A), mila = /mila|mm\s*club/.test(A);
  var beachB = /beach/.test(B), loungeB = /lounge/.test(B) && !/mila|mm\s*club/.test(B), milaB = /mila|mm\s*club/.test(B);
  return (beach && beachB) || (lounge && loungeB) || (mila && milaB);
}
function _fcastLastNightBizDate(){
  var p = (typeof _liveMiamiParts === 'function') ? _liveMiamiParts() : null;
  if(p && p.hour < 5 && typeof _liveBizDate === 'function') return _liveBizDate();
  var miami = (function(){
    try{
      return new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    }catch(e){ return new Date().toISOString().slice(0,10); }
  })();
  var d = new Date(miami + 'T12:00:00');
  d.setDate(d.getDate() - 1);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function _fcastDayBefore(dateStr){
  var d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() - 1);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function _fcastNightVenueShort(venue){
  if(/HONO/i.test(venue)) return 'HONO Lounge';
  if(/Beach/i.test(venue)) return 'Casa Neos BC';
  if(/Lounge/i.test(venue) && !/MILA|MM/i.test(venue)) return 'Casa Neos Lounge';
  if(/MILA|MM/i.test(venue)) return 'MILA Lounge';
  return venue;
}
function _fcastSchedShowForNight(venue, dateStr){
  if(typeof SCHED === 'undefined' || !SCHED) return null;
  var hit = null;
  SCHED.forEach(function(r){
    if(!r || r._s === 'empty' || !r.d || r.d !== dateStr) return;
    if(!_fcastSameVenue(r.v || r.venue, venue)) return;
    if(!(r.dj || r.bs_a != null || r.fee || r.cost)) return;
    hit = r;
  });
  return hit;
}
function _fcastVipShowForNight(venue, dateStr){
  var hit = null;
  (typeof VIP_VENUES !== 'undefined' ? VIP_VENUES : []).forEach(function(week){
    if(!week || !_fcastSameVenue(week.venue, venue)) return;
    (week.shows || []).forEach(function(sh){
      if(sh && sh.date === dateStr) hit = sh;
    });
  });
  return hit;
}
function _fcastFlashPullForNight(venue, dateStr){
  var aliases = [venue];
  if(/Beach/i.test(venue)) aliases.push('Casa Neos Beach Club');
  if(/Lounge/i.test(venue) && !/MILA|MM/i.test(venue)) aliases.push('Casa Neos Lounge');
  if(/MILA|MM/i.test(venue)) aliases.push('MILA Lounge','MM Club at Mila');
  var hist = null;
  for(var i = 0; i < aliases.length && !hist; i++){
    var key = (aliases[i] + '_' + dateStr).replace(/[^a-zA-Z0-9_-]/g, '_');
    if(window._pacingData && window._pacingData[key]) hist = window._pacingData[key];
  }
  if(hist){
    var before = _fcastDayBefore(dateStr);
    if(hist[before] && hist[before].revenue != null){
      return {rev:+hist[before].revenue || 0, tbl:hist[before].tables != null ? +hist[before].tables : null, src:'day-before pull'};
    }
    if(hist[dateStr] && hist[dateStr].revenue != null){
      return {rev:+hist[dateStr].revenue || 0, tbl:hist[dateStr].tables != null ? +hist[dateStr].tables : null, src:'BOD flash'};
    }
    var days = Object.keys(hist).sort(), best = null;
    days.forEach(function(d){
      if(d <= dateStr && hist[d] && hist[d].revenue != null) best = d;
    });
    if(best){
      return {rev:+hist[best].revenue || 0, tbl:hist[best].tables != null ? +hist[best].tables : null, src:'prior flash'};
    }
  }
  /* Fallback: FORECAST_DATA / forecastLive export for that venue+date */
  if(typeof FORECAST_DATA !== 'undefined' && FORECAST_DATA){
    for(var fi = 0; fi < FORECAST_DATA.length; fi++){
      var e = FORECAST_DATA[fi];
      if(!e || e.date !== dateStr || !_fcastSameVenue(e.venue, venue)) continue;
      if(e.totalRevenue != null){
        return {rev:+e.totalRevenue || 0, tbl:e.bookedTables != null ? +e.bookedTables : null, src:'forecast export'};
      }
    }
  }
  return {rev:null, tbl:null, src:null};
}
function _fcastTierAvgVsTarget(vipShow){
  if(!vipShow || !vipShow.tiers) return null;
  var sold = 0, sales = 0, minSum = 0, minN = 0;
  Object.keys(vipShow.tiers).forEach(function(t){
    var x = vipShow.tiers[t];
    if(!x) return;
    var n = +x.soldTables || 0;
    if(n <= 0) return;
    sold += n;
    sales += (+x.totalSales || 0);
    if(x.minPerTable != null){ minSum += (+x.minPerTable) * n; minN += n; }
  });
  if(!sold){
    var tables = +vipShow.tablesActual || 0;
    var bs = +vipShow.bsActual || 0;
    if(!tables) return null;
    return {avg:Math.round(bs / tables), target:null, delta:null, pct:null, tables:tables};
  }
  var avg = Math.round(sales / sold);
  var target = minN ? Math.round(minSum / minN) : null;
  var delta = (target != null) ? (avg - target) : null;
  var pct = (target != null && target > 0) ? Math.round((avg - target) / target * 100) : null;
  return {avg:avg, target:target, delta:delta, pct:pct, tables:sold};
}
function _fcastLastNightRecap(venue){
  var dateStr = _fcastLastNightBizDate();
  var sched = _fcastSchedShowForNight(venue, dateStr);
  var vip = _fcastVipShowForNight(venue, dateStr);
  if(!sched && !vip) return {venue:venue, date:dateStr, hasShow:false};
  var dj = (sched && sched.dj) || (vip && vip.dj) || 'TBD';
  var flash = _fcastFlashPullForNight(venue, dateStr);
  var finalBs = null;
  if(sched && sched.bs_a != null) finalBs = +sched.bs_a;
  else if(vip && vip.bsActual != null) finalBs = +vip.bsActual;
  if(finalBs == null && window._toastActuals && window._toastActuals.byVenueDate){
    var byV = window._toastActuals.byVenueDate;
    Object.keys(byV).forEach(function(vn){
      if(!_fcastSameVenue(vn, venue)) return;
      if(byV[vn] && byV[vn][dateStr] != null) finalBs = +byV[vn][dateStr];
    });
  }
  var tables = null;
  if(vip && vip.tablesActual != null) tables = +vip.tablesActual;
  else if(flash.tbl != null && finalBs == null) tables = flash.tbl;
  var tier = _fcastTierAvgVsTarget(vip);
  if(tables == null && tier && tier.tables) tables = tier.tables;
  var avg = tier ? tier.avg : (tables && finalBs != null ? Math.round(finalBs / tables) : null);
  var target = tier ? tier.target : null;
  var pct = tier ? tier.pct : null;
  var delta = tier ? tier.delta : null;
  if(avg != null && target != null && pct == null && target > 0){
    delta = avg - target;
    pct = Math.round(delta / target * 100);
  }
  return {
    venue:venue, date:dateStr, hasShow:true, dj:dj,
    flashRev:flash.rev, flashSrc:flash.src,
    finalBs:finalBs, tables:tables,
    avg:avg, target:target, delta:delta, pct:pct
  };
}
function _fcastLastNightRecapHtml(){
  var dateStr = _fcastLastNightBizDate();
  var dateObj = new Date(dateStr + 'T12:00:00');
  var dateLbl = dateObj.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  var money = (typeof _fmtMoneyShort === 'function') ? _fmtMoneyShort : function(n){
    if(n == null || !isFinite(n)) return '\u2014';
    var a = Math.abs(n);
    if(a >= 1e6) return (n < 0 ? '-' : '') + '$' + (a / 1e6).toFixed(2) + 'M';
    if(a >= 1000) return (n < 0 ? '-' : '') + '$' + (a / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return (n < 0 ? '-' : '') + '$' + Math.round(a);
  };
  var h = '<div class="fcast-night-recap">';
  h += '<div class="fcast-night-recap-hd">Last night recap <span>' + dateLbl + '</span></div>';
  h += '<div class="fcast-night-recap-grid">';
  FCAST_NIGHT_VENUES.forEach(function(venue){
    var r = _fcastLastNightRecap(venue);
    var short = _fcastNightVenueShort(venue);
    h += '<div class="fcast-night-card' + (r.hasShow ? '' : ' is-empty') + '">';
    h += '<div class="fcast-night-card-venue">' + short + '</div>';
    if(!r.hasShow){
      h += '<div class="fcast-night-empty">No show</div>';
      h += '</div>';
      return;
    }
    var djLabel = (typeof _fcastDjName === 'function') ? _fcastDjName(r.dj) : (r.dj || 'TBD');
    h += '<div class="fcast-night-card-dj">' + djLabel + ' <span class="fcast-night-card-date">' + dateLbl + '</span></div>';
    h += '<div class="fcast-night-metrics">';
    h += '<div class="fcast-night-metric"><span>Flash / day-before</span><b>' + money(r.flashRev) + '</b></div>';
    h += '<div class="fcast-night-metric"><span>Final BS Actual</span><b class="fcast-night-final">' + money(r.finalBs) + '</b></div>';
    h += '<div class="fcast-night-metric"><span>Tables sold</span><b>' + (r.tables != null ? r.tables : '\u2014') + '</b></div>';
    var rateTxt = '\u2014';
    var rateCls = '';
    if(r.avg != null && r.target != null){
      var sign = (r.pct != null && r.pct > 0) ? '+' : '';
      rateTxt = money(r.avg) + ' vs ' + money(r.target) + (r.pct != null ? (' \u00b7 ' + sign + r.pct + '%') : '');
      rateCls = (r.pct != null && r.pct >= 0) ? ' pos' : ' neg';
    } else if(r.avg != null){
      rateTxt = money(r.avg) + '/tbl';
    }
    h += '<div class="fcast-night-metric fcast-night-rate"><span>Avg $/tbl vs tier target</span><b class="' + rateCls + '">' + rateTxt + '</b></div>';
    h += '</div></div>';
  });
  h += '</div></div>';
  return h;
}

var BASEL_DAY_COLORS = [
  {bg:'#1d4ed8', soft:'#dbeafe', ink:'#1e3a8a'},
  {bg:'#7c3aed', soft:'#ede9fe', ink:'#4c1d95'},
  {bg:'#ea580c', soft:'#ffedd5', ink:'#7c2d12'}
];
var BASEL_DAY_COLOR_BY_DOW = {
  2:{bg:'#0f766e', soft:'#ccfbf1', ink:'#134e4a'},
  3:{bg:'#0369a1', soft:'#e0f2fe', ink:'#0c4a6e'},
  4:{bg:'#a16207', soft:'#fef3c7', ink:'#713f12'},
  5:{bg:'#1d4ed8', soft:'#dbeafe', ink:'#1e3a8a'},
  6:{bg:'#7c3aed', soft:'#ede9fe', ink:'#4c1d95'},
  0:{bg:'#ea580c', soft:'#ffedd5', ink:'#7c2d12'}
};
function baselDayColor(dateStr, i){
  var d = new Date(dateStr+'T12:00:00');
  if(!isNaN(d.getTime()) && BASEL_DAY_COLOR_BY_DOW[d.getDay()]) return BASEL_DAY_COLOR_BY_DOW[d.getDay()];
  return BASEL_DAY_COLORS[(i||0) % BASEL_DAY_COLORS.length];
}
var BASEL_REF_COLORS = ['#0f766e','#db2777','#2563eb','#ca8a04','#7c3aed','#dc2626','#0891b2','#65a30d'];
var BASEL_VENUE_SHORT = {casa_neos_bc:'Beach Club', mila_lounge:'MILA Lounge', casa_neos_lounge:'CN Lounge'};
var BASEL_VENUE_COLORS = {casa_neos_bc:'#b45309', mila_lounge:'#be123c', casa_neos_lounge:'#0f766e'};
window._baselVenueFilter = window._baselVenueFilter || 'all';

window._nyeVenueFilter = window._nyeVenueFilter || 'all';
function setReferralVenueFilter(mode, key){
  var CFG = REFERRAL_CFG[mode] || REFERRAL_CFG.basel;
  window[CFG.filter] = key || 'all';
  /* Forecast embeds the NYE tracker, so its pills re-render in that panel. */
  var host = (mode==='nye' && typeof curView!=='undefined' && curView==='forecast') ? document.getElementById('fcastBody') : null;
  renderReferralTracker(mode, host, false);
}
function setBaselVenueFilter(key){ setReferralVenueFilter('basel', key); }

/* Scale the tracker so the hero, days, and referrer table stay inside the view. */
function fitBaselPage(){
  var body=document.getElementById(typeof curView!=='undefined'&&curView==='nye'?'nyeBody':'baselBody');
  if(!body||(typeof curView!=='undefined'&&curView!=='basel'&&curView!=='nye')) return;
  var fit=body.querySelector('.bsl-fit');
  var page=fit&&fit.querySelector('.bsl-print-page');
  if(!page) return;
  page.style.zoom='1';
  var availW=fit.clientWidth||body.clientWidth;
  var availH=fit.clientHeight;
  if(availH<40){
    if((fit._bslFitTries||0)<8){
      fit._bslFitTries=(fit._bslFitTries||0)+1;
      requestAnimationFrame(fitBaselPage);
    }
    return;
  }
  fit._bslFitTries=0;
  var needW=page.scrollWidth||1;
  var needH=page.scrollHeight||1;
  /* Height fit never goes below BSL_MIN_ZOOM; past that the panel scrolls so text stays readable. */
  var BSL_MIN_ZOOM=0.66;
  var z=Math.min(1,(availW-2)/needW,Math.max((availH-2)/needH, BSL_MIN_ZOOM));
  if(!isFinite(z)||z<=0) return;
  page.style.zoom=z<0.999?String(Math.floor(z*1000)/1000):'';
  requestAnimationFrame(function(){
    if(!page.isConnected) return;
    void page.offsetHeight;
    var r=page.getBoundingClientRect();
    var box=fit.getBoundingClientRect();
    var cur=parseFloat(page.style.zoom)||1;
    if(r.height<2||r.width<2) return;
    var cap=1;
    if(r.width>box.width+1) cap=(box.width-2)/r.width*cur;
    var zH=(box.height-2)/r.height*cur;
    var z2=Math.min(cap, Math.max(zH, BSL_MIN_ZOOM));
    if(!isFinite(z2)||z2<=0||Math.abs(z2-cur)<0.008) return;
    page.style.zoom=z2<0.999?String(Math.floor(z2*1000)/1000):'';
  });
  if(page._bslSettle) return;
  page._bslSettle=1;
  var again=function(){
    if(!page.isConnected||page._bslSettle!==1) return;
    page._bslSettle=2;
    fitBaselPage();
  };
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(again);
  setTimeout(again, 450);
}
if(!window._bslFitBound){
  window._bslFitBound=true;
  window.addEventListener('resize',function(){
    if(typeof curView!=='undefined'&&(curView==='basel'||curView==='nye')) fitBaselPage();
  });
}

/* One tracker renderer for Art Basel and NYE: same layout, referrers, channels and nights. */
var REFERRAL_CFG = {
  basel:{src:'_baselTracker', filter:'_baselVenueFilter', bodyId:'baselBody', kicker:'Art Basel 2026', title:'BASEL Tracker', empty:'Basel weekend sales have not synced yet.'},
  nye:{src:'_nyeTracker', filter:'_nyeVenueFilter', bodyId:'nyeBody', kicker:'NYE 2026\u20132027 \u00b7 Carlita NYE at Casa Neos Parcel (45 tables)', title:'NYE Tracker', empty:'NYE sales have not synced yet.'}
};
function renderBaselTracker(targetEl, forceAll, cmp){ return renderReferralTracker('basel', targetEl, forceAll, cmp); }
function renderReferralTracker(mode, targetEl, forceAll, cmp){
  var CFG = REFERRAL_CFG[mode] || REFERRAL_CFG.basel;
  var el = targetEl || document.getElementById(CFG.bodyId);
  if(!el) return;
  var raw = _baselActualize(window[CFG.src] || null);
  var showY = (cmp==='yday');   /* morning flash: show vs yesterday on totals, locations and days */
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function money(n){
    if(n==null || !isFinite(+n)) return '\u2014';
    return '$'+Math.round(+n).toLocaleString();
  }
  function pct(part, whole){ return whole>0 ? Math.round(part/whole*100) : 0; }
  function dayLabel(dateStr, opts){
    var d = new Date(dateStr+'T12:00:00');
    if(isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', opts||{weekday:'short', month:'short', day:'numeric'});
  }
  if(!raw || !raw.nights){
    el.innerHTML = '<div class="bsl-empty">'+CFG.empty+'</div>';
    return;
  }
  var venues = raw.venues && raw.venues.length ? raw.venues : [{
    key:'casa_neos_bc', name:raw.venue||'Casa Neos Beach Club', totalRevenue:raw.totalRevenue,
    totalBookings:raw.totalBookings, nights:raw.nights, referrers:raw.referrers
  }];
  var filter = forceAll ? 'all' : window[CFG.filter];
  var picked = venues.filter(function(v){ return v.key===filter; })[0] || null;
  if(!picked) filter = 'all';
  var isAll = filter==='all' && venues.length>1;
  var data = isAll ? raw : (picked || venues[0]);
  function venueFullName(v){
    if(v && v.name) return v.name;
    if(v && v.key==='casa_neos_bc') return 'Casa Neos Beach Club';
    if(v && v.key==='mila_lounge') return 'MILA Lounge';
    if(v && v.key==='casa_neos_lounge') return 'Casa Neos Lounge';
    return '';
  }
  /* Tables on that night's floor plan (Basel Beach Club is 45, so 3 nights = 135). */
  function nightInventory(venueName, dateStr){
    if(!venueName||!dateStr||typeof getVipFloorPlan!=='function') return 0;
    var plan=getVipFloorPlan(venueName, dateStr);
    var n=plan?+plan.budget:0;
    return n>0?n:0;
  }
  function spanInventory(v){
    var name=venueFullName(v);
    var sum=0;
    (v.nights||[]).forEach(function(n){ if(n&&n.date) sum+=nightInventory(name, n.date); });
    return sum;
  }
  /* Calendar BS target for that night, the same figure the calendar shows. */
  function nightTarget(venueName, dateStr){
    var sum=0, any=false;
    (typeof SCHED!=='undefined'?SCHED:[]).forEach(function(r){
      if(!r||r._s==='empty'||r.d!==dateStr) return;
      if(String(r.v||r.venue||'')!==venueName) return;
      var tgt=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m};
      var n=tgt&&tgt.bs_m!=null&&isFinite(+tgt.bs_m)?+tgt.bs_m:null;
      if(n!=null&&n>0){ sum+=n; any=true; }
    });
    return any?sum:null;
  }
  function spanTarget(v){
    var name=venueFullName(v);
    var sum=0, any=false;
    (v.nights||[]).forEach(function(n){
      if(!n||!n.date) return;
      var t=nightTarget(name, n.date);
      if(t!=null){ sum+=t; any=true; }
    });
    return any?sum:null;
  }
  function vsTargetLabel(sold, target){
    if(!(target>0)) return '';
    return money(sold)+' vs '+money(target)+' \u00b7 '+pct(sold, target)+'%';
  }
  function dateInventory(dateStr){
    if(!isAll) return nightInventory(venueFullName(data), dateStr);
    var sum=0;
    venues.forEach(function(v){
      var open=(v.nights||[]).some(function(n){ return n&&n.date===dateStr; });
      if(open) sum+=nightInventory(venueFullName(v), dateStr);
    });
    return sum;
  }
  function occLabel(sold, inventory){
    sold=+sold||0;
    var tables=sold===1?'table':'tables';
    if(!(inventory>0)) return sold+' '+tables;
    return sold+' of '+inventory+' '+tables+' · '+pct(sold, inventory)+'%';
  }
  function occWidth(sold, inventory){
    if(!(inventory>0)) return 0;
    return Math.min(100, pct(+sold||0, inventory));
  }
  function venueShort(v){ return BASEL_VENUE_SHORT[v.key] || v.name; }
  function venueCol(v){ return BASEL_VENUE_COLORS[v.key] || '#475569'; }
  function artistLabel(dj, date, venueName){
    var s = String(dj||'').trim();
    if(s && s!=='...' && s!=='TBD' && s!=='-') return s;
    var sched = (typeof SCHED!=='undefined' ? SCHED : []).filter(function(r){
      return r && r.d===date && String(r.venue||r.v||'')===venueName && r.dj;
    })[0];
    return (sched && String(sched.dj).trim()) || 'TBD';
  }
  var dates = isAll
    ? ((raw.dates && raw.dates.length) ? raw.dates.slice() : (data.nights||[]).map(function(n){ return n.date; }))
    : (data.nights||[]).map(function(n){ return n.date; });
  var nightsByDate = {};
  (data.nights||[]).forEach(function(n){ nightsByDate[n.date] = n; });
  var refs = (data.referrers || []).slice();
  var total = +data.totalRevenue || 0;
  /* Referrer and channel tables are FourVenues bookings, so they are measured against the FourVenues total. */
  var fvTotal = data._fvRevenue!=null ? +data._fvRevenue : total;
  var actThrough = raw._actualThrough || '';
  /* Share to one decimal, so small channels do not round to 0% or 100%. */
  function pct1(part, whole){ return whole>0 ? (Math.round(part/whole*1000)/10).toFixed(1)+'%' : '0.0%'; }
  function baselDistributionHtml(){
    var chan = data.channels || null;
    if(!chan) return '';
    var DEFS = [
      {k:'pro',      label:'Referrer-led (booked in PRO)', col:'#7c3aed'},
      {k:'direct',   label:'Direct web, no referrer',      col:'#f59e0b'},
      {k:'webRef',   label:'Web via a referrer',           col:'#0ea5e9'},
      {k:'proNoRef', label:'PRO, no referrer',             col:'#64748b'},
      {k:'other',    label:'Other / unknown',              col:'#94a3b8'}
    ];
    var rowsC = DEFS.map(function(d){
      var c = chan[d.k] || {};
      return {label:d.label, col:d.col, rev:+c.revenue||0, tb:+c.bookings||0, key:d.k};
    }).filter(function(x){ return x.rev>0 || x.tb>0; });
    var chTotal = rowsC.reduce(function(s,x){ return s+x.rev; }, 0);
    if(!(chTotal>0)) return '';
    function stack(items, whole){
      return '<div class="bsl-stack">'+items.filter(function(x){ return x.rev>0; }).map(function(x){
        return '<span style="width:'+(x.rev/whole*100)+'%;background:'+x.col+'" title="'+esc(x.label)+'"></span>';
      }).join('')+'</div>';
    }
    function line(x, whole){
      return '<div class="bsl-dist-row"><span class="bsl-dot" style="background:'+x.col+'"></span>'
        + '<span class="bsl-dist-name">'+esc(x.label)+'</span>'
        + '<span class="bsl-day-ref-tb">'+x.tb+' tb</span>'
        + '<b>'+money(x.rev)+'</b><span class="bsl-dist-pct">'+pct1(x.rev, whole)+'</span></div>';
    }
    var out = '<div class="bsl-section-hd">Sales distribution</div><div class="bsl-dist-grid">';

    /* A. All sales by channel */
    out += '<div class="bsl-dist-card"><div class="bsl-dist-hd">All sales by channel</div>'
      + '<div class="bsl-dist-big">'+money(chTotal)+'</div>'
      + stack(rowsC, chTotal);
    rowsC.forEach(function(x){ out += line(x, chTotal); });
    if(isAll){
      /* Channel mix inside each venue. */
      out += '<div class="bsl-dist-sub2">By venue · channel mix</div>';
      venues.forEach(function(v){
        var vc = v.channels || {};
        var vItems = DEFS.map(function(d){ return {label:d.label, col:d.col, rev:(vc[d.k]&&+vc[d.k].revenue)||0}; });
        var vTot = vItems.reduce(function(s,x){ return s+x.rev; }, 0);
        if(!(vTot>0)) return;
        out += '<div class="bsl-dist-row"><span class="bsl-dot" style="background:'+venueCol(v)+'"></span>'
          + '<span class="bsl-dist-name bsl-dist-vname">'+esc(venueShort(v))+'</span>'
          + '<div class="bsl-dist-mini">'+stack(vItems, vTot)+'</div>'
          + '<b>'+money(vTot)+'</b></div>';
      });
      out += '<div class="bsl-dist-key"><span class="bsl-dot" style="background:#7c3aed"></span>PRO <span class="bsl-dot" style="background:#f59e0b"></span>Direct web <span class="bsl-dot" style="background:#0ea5e9"></span>Web via referrer</div>';
    }
    out += '</div>';

    /* B. "No referrer" distribution */
    var nr = refs.filter(function(r){ return r.name==='No referrer'; })[0] || null;
    var nrRev = nr ? (+nr.totalRevenue||0) : 0;
    out += '<div class="bsl-dist-card"><div class="bsl-dist-hd">No referrer distribution</div>';
    if(!nr || !(nrRev>0)){
      out += '<div class="bsl-muted" style="font-size:11px">No bookings without a referrer yet.</div>';
    } else {
      out += '<div class="bsl-dist-big">'+money(nrRev)+' <span class="bsl-dist-sub">'+pct1(nrRev, chTotal)+' of sales · '+(nr.bookings||0)+' tb</span></div>';
      var direct = (chan.direct && +chan.direct.revenue)||0;
      var proNo  = (chan.proNoRef && +chan.proNoRef.revenue)||0;
      var otherNo = Math.max(0, nrRev - direct - proNo);
      var srcRows = [
        {label:'FourVenues web (guest booked online)', col:'#f59e0b', rev:direct, tb:(chan.direct&&+chan.direct.bookings)||0},
        {label:'FourVenues PRO (team entered)',        col:'#64748b', rev:proNo,  tb:(chan.proNoRef&&+chan.proNoRef.bookings)||0},
        {label:'Outside FourVenues / unknown',         col:'#94a3b8', rev:otherNo, tb:0}
      ].filter(function(x, i){ return i===0 || x.rev>0; });
      out += '<div class="bsl-dist-sub2">By source</div>' + stack(srcRows, nrRev);
      srcRows.forEach(function(x){ out += line(x, nrRev); });
      if(isAll){
        out += '<div class="bsl-dist-sub2">By venue</div>';
        var vrows = venues.map(function(v){
          var c = nr.byVenue && nr.byVenue[v.key];
          return {label:venueShort(v), col:venueCol(v), rev:c?+c.revenue||0:0, tb:c?+c.bookings||0:0};
        }).filter(function(x){ return x.rev>0; }).sort(function(a,b){ return b.rev-a.rev; });
        out += stack(vrows, nrRev);
        vrows.forEach(function(x){ out += line(x, nrRev); });
      }
      out += '<div class="bsl-dist-sub2">By night</div><div class="bsl-dist-nights">';
      dates.forEach(function(d, i){
        var c = nr.byDate && nr.byDate[d];
        var rev = c?+c.revenue||0:0;
        if(!(rev>0)) return;
        var dc = baselDayColor(d, i);
        out += '<div class="bsl-venue-day" style="background:'+dc.soft+'"><span style="color:'+dc.ink+'">'+dayLabel(d,{weekday:'short', month:'short', day:'numeric'})+'</span>'
          + '<b>'+money(rev)+'</b><em>'+pct1(rev, nrRev)+' · '+(c.bookings||0)+' tb</em></div>';
      });
      out += '</div>';
    }
    out += '</div></div>';
    return out;
  }
  var when = '';
  try{ when = new Date(raw.updatedAt).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}); }catch(e){}
  var refColor = {};
  refs.forEach(function(r, i){ refColor[r.name] = r.name==='No referrer' ? '#94a3b8' : BASEL_REF_COLORS[i % BASEL_REF_COLORS.length]; });

  var h = '';
  if(!forceAll && venues.length>1){
    h += '<div class="bsl-pills no-print">';
    h += '<button type="button" class="bsl-pill'+(isAll?' on':'')+'" onclick="setReferralVenueFilter(\''+mode+'\',\'all\')">All venues</button>';
    venues.forEach(function(v){
      var on = !isAll && data.key===v.key;
      h += '<button type="button" class="bsl-pill'+(on?' on':'')+'" style="'+(on?'background:'+venueCol(v)+';border-color:'+venueCol(v):'border-left:3px solid '+venueCol(v))+'" onclick="setReferralVenueFilter(\''+mode+'\',\''+v.key+'\')">'+esc(venueShort(v))+'</button>';
    });
    h += '</div>';
  }

  h += '<div class="bsl-fit"><div class="bsl-print-page">';
  function venueSpan(v){
    var ns = (v.nights||[]).map(function(n){ return n.date; });
    if(ns.length<2) return venueShort(v);
    return venueShort(v)+' '+dayLabel(ns[0], {weekday:'short', month:'short', day:'numeric'})+' – '+dayLabel(ns[ns.length-1], {weekday:'short', month:'short', day:'numeric'});
  }
  var venueLine = isAll ? venues.map(venueSpan).join(' · ') : venueSpan(data);
  h += '<div class="bsl-hero">'
    + '<div><div class="bsl-hero-kicker">'+CFG.kicker+'</div>'
    + '<div class="bsl-hero-title">'+CFG.title+(isAll?'':' · '+esc(venueShort(data)))+'</div>'
    + '<div class="bsl-hero-sub">'+esc(venueLine)+'</div></div>'
    + '<div class="bsl-hero-right"><div class="bsl-hero-total">'+money(total)+'</div>'
    + (actThrough ? '<div class="bsl-hero-sub" style="font-weight:800;color:#86efac">ACTUAL through '+dayLabel(actThrough,{weekday:'short', month:'short', day:'numeric'})+' &middot; FourVenues bookings after</div>' : '')
    + '<div class="bsl-hero-sub">'+occLabel(data.totalBookings, isAll?venues.reduce(function(s,v){ return s+spanInventory(v); },0):spanInventory(data))+' · '+refs.length+' referrers</div>'
    + (function(){
        var tgt=isAll?venues.reduce(function(s,v){ var t=spanTarget(v); return t!=null?s+t:s; },0):spanTarget(data);
        var line=vsTargetLabel(total, tgt);
        return line?'<div class="bsl-hero-sub">'+line+'</div>':'';
      })()
    + (showY ? _baselDeltaTag(_baselCmpSum(isAll
        ? venues.reduce(function(a,v){ return a.concat(_baselNightItems(v)); }, [])
        : _baselNightItems(data)).dPrev, 'vs yesterday', 'div', true) : '')
    + (when ? '<div class="bsl-hero-upd">FourVenues · updated '+esc(when)+'</div>' : '')
    + '</div></div>';

  if(isAll){
    h += '<div class="bsl-section-hd">By venue</div><div class="bsl-venue-grid">';
    venues.forEach(function(v){
      var col = venueCol(v);
      var sold = +v.totalBookings||0;
      var inv = spanInventory(v);
      h += '<div class="bsl-venue" style="border-left-color:'+col+'">'
        + '<div class="bsl-venue-name" style="color:'+col+'">'+esc(venueShort(v))+'</div>'
        + '<div class="bsl-venue-total">'+money(v.totalRevenue)+'</div>'
        + (showY ? _baselDeltaTag(_baselCmpSum(_baselNightItems(v)).dPrev, 'vs yesterday', 'div') : '')
        + '<div class="bsl-day-meta">'+occLabel(sold, inv)+'</div>'
        + (function(){ var line=vsTargetLabel(v.totalRevenue, spanTarget(v)); return line?'<div class="bsl-vs-target">'+line+'</div>':''; })()
        + '<div class="bsl-bar"><span style="width:'+occWidth(sold, inv)+'%;background:'+col+'"></span></div>'
        + '<div class="bsl-venue-days">';
      (v.nights||[]).forEach(function(n, i){
        var c = baselDayColor(n.date, i);
        var dj = artistLabel(n.dj, n.date, venueFullName(v));
        var djBit = (dj && dj !== 'TBD') ? ' \u00b7 ' + esc(dj) : '';
        h += '<div class="bsl-venue-day" style="background:'+c.soft+'"><span style="color:'+c.ink+'">'+dayLabel(n.date,{weekday:'short'})+djBit+'</span><b>'+money(n.totalRevenue)+'</b><em>'+(n.bookings||0)+' tb</em>'
          + (n._actual ? _baselActualTag()
             : (showY ? (function(){ var s=_baselNightCmp(venueFullName(v), n.date, +n.totalRevenue||0); return _baselDeltaTag(s.prev!=null ? (+n.totalRevenue||0)-s.prev : null, 'yesterday'); })() : ''))
          + '</div>';
      });
      h += '</div></div>';
    });
    h += '</div>';
  }

  /* Sales distribution: all sales by channel, and the "No referrer" slice. */
  h += baselDistributionHtml();

  h += '<div class="bsl-section-hd">By day</div>';
  h += '<div class="bsl-day-grid" style="grid-template-columns:repeat('+Math.max(dates.length,1)+',minmax(0,1fr))">';
  dates.forEach(function(d, i){
    var n = nightsByDate[d] || {date:d, totalRevenue:0, bookings:0};
    var c = baselDayColor(d, i);
    var dayRefs = refs.map(function(r){
      var cell = r.byDate && r.byDate[d];
      return {name:r.name, revenue:cell?+cell.revenue||0:0, bookings:cell?+cell.bookings||0:0};
    }).filter(function(x){ return x.revenue>0 || x.bookings>0; })
      .sort(function(a,b){ return b.revenue-a.revenue; });
    var daySold = +n.bookings||0;
    var dayInv = dateInventory(d);
    h += '<div class="bsl-day" style="border-top-color:'+c.bg+'">'
      + '<div class="bsl-day-hd" style="background:'+c.bg+'">'
      + '<span>'+dayLabel(d,{weekday:'long'})+'</span><span>'+dayLabel(d,{month:'short',day:'numeric'})+'</span></div>'
      + '<div class="bsl-day-body">';
    if(!isAll) h += '<div class="bsl-day-dj" style="color:'+c.ink+'">'+esc(artistLabel(n.dj, d, data.name))+'</div>';
    h += '<div class="bsl-day-sales">'+money(n.totalRevenue)+'</div>'
      + (n._actual ? _baselActualTag() : '')
      + ((showY && !n._actual) ? _baselDeltaTag(_baselCmpSum(isAll
          ? venues.reduce(function(a,v){ return a.concat(_baselNightItems(v).filter(function(it){ return it.date===d; })); }, [])
          : _baselNightItems(data).filter(function(it){ return it.date===d; })).dPrev, 'vs yesterday', 'div') : '')
      + '<div class="bsl-day-meta">'+occLabel(daySold, dayInv)+'</div>'
      + '<div class="bsl-bar"><span style="width:'+occWidth(daySold, dayInv)+'%;background:'+c.bg+'"></span></div>';
    if(isAll){
      h += '<div class="bsl-day-refs-hd" style="color:'+c.ink+'">Venues</div>';
      venues.forEach(function(v){
        var vn = n.byVenue && n.byVenue[v.key];
        if(!vn) return;
        h += '<div class="bsl-day-ref"><span class="bsl-dot" style="background:'+venueCol(v)+'"></span>'
          + '<span class="bsl-day-ref-name"><b>'+esc(venueShort(v))+'</b> <span class="bsl-day-ref-tb">'+esc(artistLabel(vn.dj, d, v.name))+'</span></span>'
          + '<span class="bsl-day-ref-tb">'+(vn.bookings||0)+' tb</span>'
          + '<b>'+money(vn.revenue||0)+'</b></div>';
      });
      h += '<div class="bsl-day-gap"></div>';
    }
    h += '<div class="bsl-day-refs-hd" style="color:'+c.ink+'">Referrers</div>';
    if(!dayRefs.length) h += '<div class="bsl-day-ref bsl-muted">No bookings yet</div>';
    dayRefs.forEach(function(x){
      h += '<div class="bsl-day-ref"><span class="bsl-dot" style="background:'+refColor[x.name]+'"></span>'
        + '<span class="bsl-day-ref-name">'+esc(x.name)+'</span>'
        + '<span class="bsl-day-ref-tb">'+x.bookings+' tb</span>'
        + '<b>'+money(x.revenue)+'</b></div>';
    });
    h += '</div></div>';
  });
  h += '</div>';

  h += '<div class="bsl-section-hd">By referrer</div>';
  h += '<div class="bsl-tbl-wrap"><table class="bsl-tbl"><thead><tr>'
    + '<th class="left bsl-th-dark">Referrer</th>';
  dates.forEach(function(d, i){
    var c = baselDayColor(d, i);
    h += '<th style="background:'+c.bg+'">'+dayLabel(d)+'</th>';
  });
  if(isAll) venues.forEach(function(v){ h += '<th style="background:'+venueCol(v)+'">'+esc(venueShort(v))+'</th>'; });
  h += '<th class="bsl-th-dark">Total</th><th class="bsl-th-dark">Tables</th><th class="left bsl-th-dark">Share</th></tr></thead><tbody>';
  var colCount = dates.length + (isAll?venues.length:0) + 4;
  if(!refs.length){
    h += '<tr><td class="left bsl-muted" colspan="'+colCount+'">No referrer bookings yet.</td></tr>';
  }
  function cellHtml(cell, soft, ink){
    if(cell && (cell.revenue || cell.bookings)){
      return '<td style="background:'+soft+'"><b style="color:'+ink+'">'+money(cell.revenue)+'</b> <span class="bsl-cell-sub">'+cell.bookings+' tb</span></td>';
    }
    return '<td class="bsl-muted">\u2014</td>';
  }
  refs.forEach(function(r){
    var share = pct(+r.totalRevenue||0, fvTotal);
    var col = refColor[r.name];
    h += '<tr><td class="left bsl-ref-name"><span class="bsl-dot" style="background:'+col+'"></span>'+esc(r.name||'No referrer')+'</td>';
    dates.forEach(function(d, i){
      var c = baselDayColor(d, i);
      h += cellHtml(r.byDate && r.byDate[d], c.soft, c.ink);
    });
    if(isAll) venues.forEach(function(v){
      h += cellHtml(r.byVenue && r.byVenue[v.key], '#f8fafc', venueCol(v));
    });
    h += '<td class="bsl-total-cell">'+money(r.totalRevenue)+'</td>';
    h += '<td>'+(r.bookings!=null?r.bookings:'\u2014')+'</td>';
    h += '<td class="left"><div class="bsl-share"><div class="bsl-bar"><span style="width:'+share+'%;background:'+col+'"></span></div><b>'+share+'%</b></div></td></tr>';
  });
  if(refs.length){
    h += '<tr class="bsl-total-row"><td class="left">Total</td>';
    dates.forEach(function(d){
      var n = nightsByDate[d];
      h += '<td>'+money(n ? (n._fvRevenue!=null ? n._fvRevenue : n.totalRevenue) : 0)+' <span class="bsl-cell-sub">'+(n?n.bookings||0:0)+' tb</span></td>';
    });
    if(isAll) venues.forEach(function(v){
      h += '<td>'+money(v._fvRevenue!=null ? v._fvRevenue : v.totalRevenue)+' <span class="bsl-cell-sub">'+(v.totalBookings||0)+' tb</span></td>';
    });
    h += '<td>'+money(fvTotal)+'</td><td>'+(data.totalBookings||0)+'</td><td class="left">100%</td></tr>';
  }
  h += '</tbody></table></div>';
  h += '<div class="bsl-foot">ACTUAL = nights that are over, as Toast bottle service plus FourVenues ticket sales (the calendar BS Actual); nights not yet played show FourVenues bookings. Referrer and channel tables stay FourVenues bookings. Sales = FourVenues reservation price for accepted + not-completed bookings (same as Forecast). Tables = spaces on that reservation, separated by a comma. Referrer = FourVenues PPRR; “No referrer” when none is set. Channel: web = guest booked on the FourVenues page, PRO = entered inside FourVenues PRO.</div>';
  h += '</div></div>';
  el.innerHTML = h;
  if(targetEl) return;
  fitBaselPage();
  if(mode!=='basel') return;
  var meta = document.getElementById('baselMeta');
  if(meta) meta.textContent = (isAll
    ? 'MILA Lounge Tuesday–Sunday · Beach Club and CN Lounge Friday–Sunday'
    : venueSpan(data))+' · same sales method as Forecast, plus referrer';
}

/* ---- NYE Tracker: same renderer as Art Basel (referrers, channels, nights), data from rdg/nyeTracker ---- */
function setNyeVenueFilter(key){ setReferralVenueFilter('nye', key); }
function renderNyeTracker(targetEl, forceAll){ return renderReferralTracker('nye', targetEl, forceAll, undefined); }

function renderForecast(venueIdx, view){
  if(venueIdx!==undefined) _fcastActiveVenue = venueIdx;
  if(view!==undefined) _fcastActiveView = view;
  // Enrich all forecast events with fee + bsTarget
  FORECAST_DATA.forEach(function(e){ _fcastEnrich(e, true); });

  var TCOL = {GRAND:'#e5e5e5',PREMIER:'#bfdbfe',SIGNATURE:'#fef08a',SELECT:'#e9d5ff',RESERVE:'#fecaca',DIAMOND:'#b9f2ff',PRESTIGE:'#c8b4e8',PLATINUM:'#e8e8e8',GOLD:'#ffe082',RIVERWALK:'#b2dfdb',SLIP:'#ffccbc',LOUNGE:'#c8e6c9',BOOTHS:'#fff9c4',SEATING:'#f0f4c3',Other:'#eeeeee'};
  var TTXT = {GRAND:'#18181b',PREMIER:'#1e3a8a',SIGNATURE:'#713f12',SELECT:'#581c87',RESERVE:'#7f1d1d',DIAMOND:'#0a4a6e',PRESTIGE:'#4a1a7a',PLATINUM:'#2d2d2d',GOLD:'#7d5a00',RIVERWALK:'#00574b',SLIP:'#7d3000',LOUNGE:'#155724',BOOTHS:'#666000',SEATING:'#4a5400',Other:'#555'};
  var TIER_ORDER_FC = ['GRAND','PREMIER','SIGNATURE','SELECT','RESERVE','DIAMOND','PRESTIGE','PLATINUM','GOLD','RIVERWALK','SLIP','LOUNGE','BOOTHS','SEATING','Other'];
  var now = new Date(); now.setHours(0,0,0,0);
  var todayStr = now.toISOString().split('T')[0];

  var h = '';

  // No separate venue tabs ? Forecast follows the global venue selector (curV)

  if(false && _fcastActiveView==='all'){
    // -- ALL VENUES SUMMARY (disabled ? venue now driven by global selector) ---
    var allEvts = FORECAST_DATA.slice().sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:0; });
    // Top KPI strip
    var totalRev = allEvts.reduce(function(s,e){return s+e.totalRevenue;},0);
    var totalTarget = allEvts.reduce(function(s,e){return s+(e.bsTarget||0);},0);
    var totalPct = totalTarget>0?Math.round(totalRev/totalTarget*100):0;
    h += '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px">';
    [{lbl:'Total Shows',val:allEvts.length},{lbl:'With Bookings',val:allEvts.filter(function(e){return e.totalRevenue>0;}).length},
     {lbl:'Revenue Committed',val:'$'+totalRev.toLocaleString()},{lbl:'Total Target',val:'$'+totalTarget.toLocaleString()},
     {lbl:'Overall % Complete',val:totalPct+'%',col:totalPct>=50?'#22c55e':totalPct>=20?'#f59e0b':'#ef4444'}
    ].forEach(function(s){
      h += '<div style="background:var(--card);border-radius:10px;padding:9px 14px;min-width:110px">'
         + '<div style="font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--ink3)">'+s.lbl+'</div>'
         + '<div style="font-size:18px;font-weight:900;letter-spacing:-.5px;color:'+(s.col||'inherit')+'">'+s.val+'</div>'
         + '</div>';
    });
    h += '</div>';

    // All-venues table
    h += '<div class="fcast-tbl-wrap"><table class="fcast-tbl">';
    h += '<thead><tr>'
       + '<th class="left">Date</th><th class="left">Venue</th><th class="left">Artist</th>'
       + '<th>BS Actual</th><th style="background:#FFF2CC;color:#7D5A00">BS Target</th>'
       + '<th>% Complete</th><th>Pickup Pace</th><th>Tables</th><th>Days Out</th>'
       + '<th>Booking Pace</th>'
       + '</tr></thead><tbody>';

    allEvts.forEach(function(e){
      var days = _daysTo(e.date);
      if(days < -1) return; // skip past events
      // Derive target live from VENUE_ROI_RULES if not pre-set
      var bsTarget = e.bsTarget || 0;
      var dispActAll = (e._toastActual!=null) ? e._toastActual : e.totalRevenue;
      var pct = bsTarget>0?Math.round(dispActAll/bsTarget*100):0;
      var pctCol = pct>=70?'#22c55e':pct>=30?'#f59e0b':'#ef4444';
      if(pct===0&&!dispActAll) pctCol='#94a3b8';
      var dateObj = new Date(e.date+'T12:00:00');
      var dateFmt = dateObj.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
      // Pickup pace: pct per week assuming scrape was done 0 days ago (Jul 11)
      // Days elapsed since event was last updated = 0 (just scraped)
      // Weeks to event:
      var weeksLeft = Math.max(1, Math.ceil(days/7));
      var neededPerWeek = e.bsTarget>0 ? Math.round((e.bsTarget-e.totalRevenue)/weeksLeft) : 0;
      var paceStr = (days>0 && e.bsTarget>0) ? '+'+_fmtK(neededPerWeek)+'/wk needed' : '?';
      var vShort = e.venue==='Casa Neos Beach Club'?'BC':e.venue==='MILA Lounge'?'MILA':'Lounge';
      h += '<tr>';
      h += '<td class="left" style="font-size:10px;color:var(--ink3)">'+dateFmt+'</td>';
      h += '<td class="left"><span style="font-size:9px;font-weight:800;padding:2px 7px;border-radius:20px;background:var(--hair);color:var(--ink2)">'+vShort+'</span></td>';
      h += '<td class="left" style="font-weight:700">'+e.dj+'</td>';
      h += '<td style="font-weight:700">'+(e.totalRevenue>0?'$'+e.totalRevenue.toLocaleString():'?')+'</td>';
      h += '<td style="background:#FFF2CC;color:#7D5A00;font-weight:700">'+(bsTarget?'$'+bsTarget.toLocaleString():'?')+'</td>';
      h += '<td>';
      if(bsTarget>0){
        h += '<div style="display:flex;align-items:center;gap:5px">'
           + '<b style="color:'+pctCol+'">'+pct+'%</b>'
           + '<div style="width:50px;height:6px;background:var(--hair);border-radius:3px;overflow:hidden"><div style="width:'+Math.min(100,pct)+'%;height:100%;background:'+pctCol+';border-radius:3px"></div></div>'
           + '</div>';
      } else { h += '?'; }
      h += '</td>';
      h += '<td style="font-size:10px;color:'+(neededPerWeek>0?'#f59e0b':'var(--ink3)')+'">'+paceStr+'</td>';
      var _tt=_fcastTotalTables(e);
      var _bk=e.bookedTables; if(_fcastDatedPlan(e)){ var _fs2=_fcastFlashTablesSold(e); if(_fs2!=null) _bk=_fs2; }
      h += '<td>'+(_tt>0?'<b>'+_bk+'</b><span style="color:var(--ink3)">/'+_tt+'</span>':'?')+'</td>';
      h += '<td style="font-size:10px;color:'+(days<=7?'#ef4444':days<=14?'#f59e0b':'var(--ink3)')+'">'+days+'d</td>';
      // Pacing sparkline
      var _pk = (e.venue+'_'+e.date).replace(/[^a-zA-Z0-9_-]/g,'_');
      var _ph = window._pacingData ? window._pacingData[_pk] : null;
      h += '<td>'+_sparkline(_ph, _tt)+'</td>';
      h += '</tr>';
    });
    h += '</tbody></table></div>';

  } else {
    // -- SINGLE VENUE VIEW ? follows global venue selector (curV) ---
    var vname = curV;
    var events = _fcastVenueEvents(vname);
    var upcomingToday = _fcastFromToday(events);
    var upcomingMonth = _fcastWithinOneMonth(events);

    _fcastSyncModeUI();
    if(_fcastMode==='pm'){
      /* Afternoon forecast: the Basel Tracker on one page, now vs this morning vs yesterday. */
      document.getElementById('fcastBody').innerHTML = _baselAfternoonHtml();
      document.getElementById('fcastMeta').textContent = 'Afternoon forecast = BASEL Tracker, one page \u00b7 now vs this morning\u2019s first sync and yesterday\u2019s first sync \u00b7 same snapshot as the UPDATE #2 email';
      return;
    }
    if(_fcastMode==='nye'){
      renderNyeTracker(document.getElementById('fcastBody'), false);
      document.getElementById('fcastMeta').textContent = 'NYE Tracker \u00b7 MILA Mon\u2013Sat \u00b7 CN Lounge thru Sun \u00b7 Beach Club NYE (Carlita \u00b7 Parcel) & performances';
      return;
    }

    /* KPI strip: same show set as Booking Details (today → +1 month) */
    var posTot = _fcastPosTotals(_fcastPosRows(upcomingMonth));
    var totalRev = upcomingMonth.reduce(function(s,e){return s+(e.totalRevenue||0);},0);
    var totalTarget = upcomingMonth.reduce(function(s,e){
      if(e.bsTarget) return s+e.bsTarget;
      var r=venueRoiLookup(e.venue,e.date,e.djCost||0); return s+(r?r.bsTarget:0);
    },0);
    var totalPct = totalTarget>0?Math.round(totalRev/totalTarget*100):0;
    h += '<div class="fcast-print-page1">';
    h += _fcastLastNightRecapHtml();
    h += '<div class="fcast-print-kpis" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px">';
    [{lbl:'BS Actual (export)',val:'$'+totalRev.toLocaleString(),col:'#0f766e',sub:_fcastKpiSub('vs yesterday', _fcastFmtDelta(posTot.dPrev))},
     {lbl:'BS Target',val:'$'+totalTarget.toLocaleString(),col:'#7d5a00'},
     {lbl:'% of Target',val:totalPct+'%',col:totalPct>=50?'#22c55e':totalPct>=20?'#f59e0b':'#ef4444',sub:_fcastKpiSub('vs yesterday', _fcastFmtPts(posTot.ptsPrev))}
    ].forEach(function(s){
      h += '<div style="background:var(--card);border-radius:10px;padding:12px 16px;min-width:130px;flex:1">'
         + '<div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--ink3)">'+s.lbl+'</div>'
         + '<div style="font-size:22px;font-weight:900;letter-spacing:-.5px;margin-top:2px;color:'+(s.col||'inherit')+'">'+s.val+'</div>'
         + (s.sub||'')
         + '</div>';
    });
    h += '</div>';

    var chartLimit = (curV==='Casa Neos Beach Club') ? 4 : 8;
    var viewRows = upcomingToday.slice(0, chartLimit);
    var monthEnd = _fcastMonthEndDate().toLocaleDateString('en-US',{month:'short',day:'numeric'});
    var venueShort = (curV==='Casa Neos Beach Club') ? 'CASA NEOS BC'
      : (curV==='Casa Neos Lounge') ? 'CASA NEOS LOUNGE'
      : (curV==='MILA Lounge') ? 'MILA LOUNGE'
      : String(curV||'VENUE').toUpperCase();
    h += '<div style="font-size:10px;color:var(--ink3);margin:-2px 0 10px">Chart: next <b>'+chartLimit+'</b> performances (any date) &middot; Details &amp; KPIs: <b>today – '+monthEnd+'</b> ('+upcomingMonth.length+' show'+(upcomingMonth.length===1?'':'s')+')</div>';

    // ============================================================
    // 1) RESULTS ? booking performance snapshot (PDF page 1)
    // ============================================================
    h += '<div class="fcast-chart-wrap fcast-print-snap" style="padding:0;overflow:hidden">';
    if(!viewRows.length){
      h += '<div style="padding:16px;color:var(--ink3)">No upcoming shows.</div>';
    } else {
      var chartRows = viewRows.map(function(e){
        _fcastEnrich(e, true);
        var act = e.totalRevenue||0;
        var tgt = e.bsTarget || (function(){ var r=venueRoiLookup(e.venue,e.date,e.djCost||0); return r?r.bsTarget:0; })();
        var dateObj = new Date(e.date+'T12:00:00');
        var mm = ('0'+(dateObj.getMonth()+1)).slice(-2);
        var dd = ('0'+dateObj.getDate()).slice(-2);
        var yyyy = dateObj.getFullYear();
        var dateLabel = mm+'/'+dd+'/'+yyyy;
        var djLabel = _fcastDjName(e.dj) || 'TBD';
        var pct = tgt>0?Math.round(act/tgt*100):0;
        return { act:act, tgt:tgt, label:djLabel, dateLabel:dateLabel, tip:djLabel+' \u2014 Actual $'+act.toLocaleString()+' / Target $'+(tgt||0).toLocaleString()+' ('+pct+'%)' };
      });
      h += _fcastBarChartHtml(chartRows, venueShort+' BOOKING PERFORMANCE');
    }
    h += '</div>';

    // ============================================================
    // 2) DETAILS ? booking performance detail table (PDF page 1)
    // ============================================================
    h += _fcastDetailsTableHtml(upcomingMonth, venueShort);
    h += '</div>';

    // ============================================================
    // Pick up pace ? PDF page 2
    // ============================================================
    h += '<div class="fcast-print-page2">';
    h += '<div class="fcast-chart-wrap fcast-print-below" style="padding:0;overflow:hidden">';
    h += '<div class="fcast-chart-title" style="padding:12px 16px 0">PICK UP PACE</div>';
    h += '<div style="padding:4px 16px 10px;font-size:10px;color:var(--ink3)">Today = FourVenues Sales export &middot; vs yesterday, beginning of day, and week start (Mon) &middot; Pickup % = day gain vs remaining gap to target.</div>';
    var paceFocus = upcomingMonth.slice();
    h += '<table style="width:100%;border-collapse:collapse;font-size:12px">';
    h += '<thead><tr>'
       + '<th style="text-align:left;padding:8px 12px;border-bottom:1px solid var(--rule);color:var(--ink3);font-size:10px">Date / Artist</th>'
       + '<th style="text-align:right;padding:8px 8px;border-bottom:1px solid var(--rule);color:var(--ink3);font-size:10px">Week start</th>'
       + '<th style="text-align:right;padding:8px 8px;border-bottom:1px solid var(--rule);color:var(--ink3);font-size:10px">Yesterday</th>'
       + '<th style="text-align:right;padding:8px 8px;border-bottom:1px solid var(--rule);color:var(--ink3);font-size:10px">BOD</th>'
       + '<th style="text-align:right;padding:8px 8px;border-bottom:1px solid var(--rule);color:#0f766e;font-size:10px">Today</th>'
       + '<th style="text-align:right;padding:8px 8px;border-bottom:1px solid var(--rule);color:var(--ink3);font-size:10px">&Delta; Yday</th>'
       + '<th style="text-align:right;padding:8px 8px;border-bottom:1px solid var(--rule);color:var(--ink3);font-size:10px">&Delta; BOD</th>'
       + '<th style="text-align:right;padding:8px 8px;border-bottom:1px solid var(--rule);color:#7d5a00;font-size:10px">Target</th>'
       + '<th style="text-align:right;padding:8px 8px;border-bottom:1px solid var(--rule);color:var(--ink3);font-size:10px">% Done</th>'
       + '<th style="text-align:right;padding:8px 12px;border-bottom:1px solid var(--rule);color:var(--ink3);font-size:10px">Pickup %</th>'
       + '</tr></thead><tbody>';
    if(!paceFocus.length){
      h += '<tr><td colspan="10" style="padding:14px 16px;color:var(--ink3)">No upcoming shows</td></tr>';
    }
    paceFocus.forEach(function(e){
      _fcastEnrich(e, true);
      var tgt = e.bsTarget || (function(){ var r=venueRoiLookup(e.venue,e.date,e.djCost||0); return r?r.bsTarget:0; })();
      var dlt = _fcastDayDelta(e.venue, e.date, e.totalRevenue||0, e.bookedTables||0);
      var pct = _fcastPickupPct(dlt, tgt);
      var donePct = tgt>0 ? Math.round((e.totalRevenue||0)/tgt*100) : 0;
      var doneCol = !(e.totalRevenue) ? '#94a3b8' : (donePct>=100 ? '#15803d' : donePct>=30 ? '#f59e0b' : '#dc2626');
      var dateObj = new Date(e.date+'T12:00:00');
      var dateFmt = dateObj.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
      var djLabel = _fcastDjName(e.dj);
      function _pd(v,ok){ if(!ok||v==null) return {s:'\u2014',c:'var(--ink3)'}; var c=v>0?'#22c55e':v<0?'#ef4444':'var(--ink3)'; var s=v>0?('+$'+Math.round(v).toLocaleString()):(v<0?('-$'+Math.round(Math.abs(v)).toLocaleString()):'$0'); return {s:s,c:c}; }
      var dY=_pd(dlt.dRev,dlt.hasPrev), dB=_pd(dlt.dBod,dlt.hasBod);
      var pctCol = pct==null ? 'var(--ink4)' : (pct>=20 ? '#22c55e' : pct>0 ? '#f59e0b' : '#94a3b8');
      var pctStr = pct==null ? '\u2014' : ((pct>0?'+':'')+pct+'%');
      h += '<tr>';
      h += '<td style="padding:10px 12px;border-bottom:0.5px solid var(--hair)"><div style="font-weight:800">'+(djLabel||'&nbsp;')+'</div><div style="font-size:10px;color:var(--ink3)">'+dateFmt+' &middot; '+_daysTo(e.date)+'d out</div></td>';
      h += '<td style="padding:10px 8px;border-bottom:0.5px solid var(--hair);text-align:right;color:var(--ink3)">'+(dlt.hasWeek?'$'+Math.round(dlt.weekStartRev).toLocaleString():'\u2014')+'</td>';
      h += '<td style="padding:10px 8px;border-bottom:0.5px solid var(--hair);text-align:right;color:var(--ink3)">'+(dlt.hasPrev?'$'+Math.round(dlt.prevRev).toLocaleString():'\u2014')+'</td>';
      h += '<td style="padding:10px 8px;border-bottom:0.5px solid var(--hair);text-align:right;color:var(--ink3)">'+(dlt.hasBod?'$'+Math.round(dlt.bodRev).toLocaleString():'\u2014')+'</td>';
      h += '<td style="padding:10px 8px;border-bottom:0.5px solid var(--hair);text-align:right;font-weight:800;color:#0f766e">$'+Math.round(dlt.todayRev).toLocaleString()+'</td>';
      h += '<td style="padding:10px 8px;border-bottom:0.5px solid var(--hair);text-align:right;font-weight:800;color:'+dY.c+'">'+dY.s+'</td>';
      h += '<td style="padding:10px 8px;border-bottom:0.5px solid var(--hair);text-align:right;font-weight:800;color:'+dB.c+'">'+dB.s+'</td>';
      h += '<td style="padding:10px 8px;border-bottom:0.5px solid var(--hair);text-align:right;font-weight:800;color:#7d5a00;background:#FFF2CC">'+(tgt?'$'+tgt.toLocaleString():'\u2014')+'</td>';
      h += '<td style="padding:10px 8px;border-bottom:0.5px solid var(--hair);text-align:right;font-weight:900;color:'+doneCol+'">'+donePct+'%</td>';
      h += '<td style="padding:10px 12px;border-bottom:0.5px solid var(--hair);text-align:right;font-weight:900;color:'+pctCol+'">'+pctStr+'</td>';
      h += '</tr>';
    });
    h += '</tbody></table></div>';

    h += '</div>';
  }

  document.getElementById('fcastBody').innerHTML = h;
  var fvNote='FourVenues Actual = live Firebase (today\u22127 through today+30 days; $0 until a booking posts)';
  var live=window._forecastLive;
  if(live&&live.updatedAt){
    try{
      var when=new Date(live.updatedAt).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      fvNote='FourVenues Actual = live sync '+when+(live.source?' ('+live.source+')':'')+' \u00b7 event dates today\u22127 \u2192 today+30';
    }catch(eL){}
  }
  document.getElementById('fcastMeta').textContent = fvNote+' \u00b7 KPIs = Booking Details window (today \u2192 +1 month) \u00b7 DJ Cost & Target = SCHED + ROI rules';
}


/* ---------------------------------------------------------------
   VIP WEEK NAVIGATION - week offset navigation
   --------------------------------------------------------------- */
function _vipShiftDate(dateStr, days) {
  var d = new Date(dateStr + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getVipWeekRange(weeksBack) {
  // weeksBack=0 = last complete week, weeksBack=1 = 2 weeks ago, etc.
  var nowMs = Date.now() - 4 * 60 * 60 * 1000;
  var todayStr = new Date(nowMs).toISOString().slice(0, 10);
  var dow = new Date(todayStr + 'T12:00:00Z').getUTCDay();
  var daysToLastMon = dow === 0 ? 6 : dow + 6;
  var lastMon = _vipShiftDate(todayStr, -daysToLastMon);
  var targetMon = _vipShiftDate(lastMon, -weeksBack * 7);
  var targetSun = _vipShiftDate(targetMon, 6);
  return { mon: targetMon, sun: targetSun };
}

function _fmtVipWeekLabel(weeksBack) {
  if (weeksBack === 0) return 'Last Week';
  var r = getVipWeekRange(weeksBack);
  var opts = { month: 'short', day: 'numeric', timeZone: 'UTC' };
  var ms = new Date(r.mon + 'T12:00:00Z').toLocaleDateString('en-US', opts);
  var ss = new Date(r.sun + 'T12:00:00Z').toLocaleDateString('en-US', opts);
  return ms + ' \u2013 ' + ss;
}

function vipWeekNav(delta) {
  var newOffset = _vipWeekOffset + delta;
  if (newOffset < 0) return; // can't go forward past "last week"
  var range = getVipWeekRange(newOffset);
  var hasData = SCHED.some(function(e) { return e.d >= range.mon && e.d <= range.sun && e.bs_a; });
  if (!hasData && delta > 0) return; // no data further back
  _vipWeekOffset = newOffset;
  renderVIP(_vipActiveVenue);
}

/* Sales / Live Entertainment standing for Weekly Flash (P&L actual vs OPEX budget). */
function _vipPlBucket(venue, year, months){
  var salesA=0, liveA=0, salesB=0, liveB=0, nA=0, nB=0;
  (months||[]).forEach(function(mm){
    var sa=getBgtActual(venue, year, mm, 'sales');
    var la=getBgtActual(venue, year, mm, 'live');
    if(sa!=null && sa>0){ salesA+=sa; nA++; if(la!=null) liveA+=la; }
    var sb=getBgtPlan(venue, year, mm, 'sales');
    var lb=getBgtPlan(venue, year, mm, 'live');
    if(sb!=null){ salesB+=sb; nB++; if(lb!=null) liveB+=lb; }
  });
  return {
    salesA:nA?salesA:null,
    liveA:nA?liveA:null,
    salesB:nB?salesB:null,
    liveB:nB?liveB:null,
    marginA:pctLive(nA?salesA:null, nA?liveA:null),
    marginB:pctLive(nB?salesB:null, nB?liveB:null)
  };
}
function _vipMonthStandingStats(venue, yr, monthIndex0, cutDate){
  var feeDone=0, feeRemain=0, bsDone=0, bsRemain=0, bsTargetMonth=0, nRemain=0;
  SCHED.forEach(function(r){
    if(!r||r._s==='empty') return;
    if((r.v||r.venue)!==venue) return;
    if(!r.d || !dateInFiscalPeriod(r.d, yr, monthIndex0)) return;
    var fee=+(r.fee||r.cost||0)||0;
    var tgt=showTargets(r);
    var bsT=tgt&&tgt.bs_m!=null?+tgt.bs_m:null;
    if(bsT!=null) bsTargetMonth+=bsT;
    var isPast=r.d<=cutDate;
    if(isPast){
      feeDone+=fee;
      if(r.bs_a!=null) bsDone+=+r.bs_a;
      else if(bsT!=null) bsDone+=bsT;
    } else {
      feeRemain+=fee;
      nRemain++;
      if(bsT!=null) bsRemain+=bsT;
      else if(fee>0 && tgt && tgt.roi_t) bsRemain+=Math.round(fee*tgt.roi_t);
    }
  });
  var mm=fiscalMm(monthIndex0);
  var monthBgt=getMonthlyBudget(venue,yr,mm);
  var feeProj=feeDone+feeRemain;
  var bsProj=bsDone+bsRemain;
  return {
    mi:monthIndex0+1, mm:mm,
    feeDone:feeDone, feeRemain:feeRemain, feeProj:feeProj, nRemain:nRemain,
    bsDone:bsDone, bsRemain:bsRemain, bsProj:bsProj, bsTargetMonth:bsTargetMonth,
    monthBgt:monthBgt,
    feeVar:monthBgt!=null?(monthBgt-feeProj):null,
    feeUsedPct:monthBgt?Math.round(feeProj/monthBgt*100):null,
    bsVar:bsTargetMonth>0?(bsProj-bsTargetMonth):null,
    bsPct:bsTargetMonth>0?Math.round(bsProj/bsTargetMonth*100):null
  };
}
/* Past performances only: ROI beat (hit/near) vs total measured past shows. */
function _vipRoiCompletionStats(venue, yr, monthIndex0, cutDate){
  var beats=0, measured=0, pastShows=0;
  SCHED.forEach(function(r){
    if(!r||r._s==='empty') return;
    if((r.v||r.venue)!==venue) return;
    if(!r.d || !dateInFiscalPeriod(r.d, yr, monthIndex0)) return;
    if(r.d > cutDate) return;
    pastShows++;
    var fee=+(r.fee||r.cost||0)||0;
    var tgt=showTargets(r);
    if(r.bs_a==null || !tgt || tgt.bs_m==null) return;
    measured++;
    var tone=perfTone(r.bs_a, tgt.bs_m, fee, r.roi_a, tgt.roi_t);
    if(tone==='hit'||tone==='near') beats++;
  });
  return {
    beats:beats,
    measured:measured,
    pastShows:pastShows,
    pct:measured?Math.round(beats/measured*100):null
  };
}
function _vipStandingStripHtml(title, st, extraClass){
  function item(lbl, val, sub, cls){
    return '<div class="vip-stand-item"><div class="vip-stand-l">'+lbl+'</div>'
      +'<div class="vip-stand-v'+(cls?' '+cls:'')+'">'+val+'</div>'
      +(sub?'<div class="vip-stand-s">'+sub+'</div>':'')+'</div>';
  }
  return '<div class="vip-stand-month'+(extraClass?' '+extraClass:'')+'"><div class="vip-stand-month-title">'+title+'</div>'
    +'<div class="vip-stand-row">'
    +item('DJ Fees Actual + Forecast', st.feeProj?$k(st.feeProj):'-', $k(st.feeDone)+' actual + '+$k(st.feeRemain)+' remaining ('+st.nRemain+' shows)', '')
    +item('Budget', st.monthBgt!=null?$k(st.monthBgt):'-', 'Guest DJ monthly budget', '')
    +item('Variance vs Budget', st.feeVar!=null?$kv(st.feeVar):'-', st.feeUsedPct!=null?(st.feeUsedPct+'% of budget used'):(st.feeVar!=null?(st.feeVar>=0?'Under budget':'Over budget'):'-'), st.feeVar!=null?(st.feeVar>=0?'beat':'miss'):'')
    +item('BS Actual + Forecast', st.bsProj?$k(st.bsProj):'-', $k(st.bsDone)+' actual + '+$k(st.bsRemain)+' @ ROI target', '')
    +item('BS Target', st.bsTargetMonth?$k(st.bsTargetMonth):'-', 'ROI-target envelope', '')
    +item('BS vs Target', st.bsVar!=null?$kv(st.bsVar):'-', st.bsPct!=null?(st.bsPct+'% of target'):'-', st.bsVar!=null?(st.bsVar>=0?'beat':'miss'):'')
    +'</div></div>';
}
function _vipStandingHtml(venue, asOfDate){
  var info=fiscalInfoForDate(asOfDate);
  var yr=info.year;
  var mi=info.monthIndex+1;
  var period=fiscalPeriodRange(yr, info.monthIndex);
  var cutDate=(dateInFiscalPeriod(String(TODAY||''), yr, info.monthIndex)) ? String(TODAY) : (asOfDate>period.to?period.to:asOfDate);

  var monthSt=_vipMonthStandingStats(venue, yr, info.monthIndex, cutDate);
  var yFeeDone=0,yFeeRemain=0,yFeeProj=0,yFeeBgt=0,yHasBgt=false,yNRemain=0;
  var yBsDone=0,yBsRemain=0,yBsProj=0,yBsTgt=0;
  for(var m=0;m<=info.monthIndex;m++){
    var pEnd=fiscalPeriodRange(yr, m).to;
    var mCut=cutDate<pEnd?cutDate:pEnd;
    if(m<info.monthIndex) mCut=pEnd;
    var st=_vipMonthStandingStats(venue, yr, m, mCut);
    yFeeDone+=st.feeDone; yFeeRemain+=st.feeRemain; yFeeProj+=st.feeProj; yNRemain+=st.nRemain;
    yBsDone+=st.bsDone; yBsRemain+=st.bsRemain; yBsProj+=st.bsProj; yBsTgt+=st.bsTargetMonth;
    if(st.monthBgt!=null){ yFeeBgt+=st.monthBgt; yHasBgt=true; }
  }
  var yFeeVar=yHasBgt?(yFeeBgt-yFeeProj):null;
  var yFeeUsed=yHasBgt&&yFeeBgt?Math.round(yFeeProj/yFeeBgt*100):null;
  var yBsVar=yBsTgt>0?(yBsProj-yBsTgt):null;
  var yBsPct=yBsTgt>0?Math.round(yBsProj/yBsTgt*100):null;
  var ytdSt={
    feeDone:yFeeDone, feeRemain:yFeeRemain, feeProj:yFeeProj, nRemain:yNRemain,
    bsDone:yBsDone, bsRemain:yBsRemain, bsProj:yBsProj, bsTargetMonth:yBsTgt,
    monthBgt:yHasBgt?yFeeBgt:null, feeVar:yFeeVar, feeUsedPct:yFeeUsed, bsVar:yBsVar, bsPct:yBsPct
  };

  return '<div class="vip-stand">'
    +'<div class="vip-stand-hd"><span style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3)">Budget Standing</span>'
    +'<span style="font-size:10px;color:var(--ink3)">'+venue+' &middot; through '+cutDate+'</span></div>'
    +_vipStandingStripHtml(MN_SH[mi-1]+' '+yr+' <span style="font-weight:600;text-transform:none;letter-spacing:0;color:var(--ink3)"> — Month · Actual + Forecast</span>', monthSt)
    +_vipStandingStripHtml('YTD '+yr+' <span style="font-weight:600;text-transform:none;letter-spacing:0;color:var(--ink3)"> — Jan–'+MN_SH[mi-1]+' · same metrics</span>', ytdSt, 'vip-stand-ytd')
    +'<div class="vip-stand-note">DJ Fees = booked actual to date + remaining scheduled fees. Future BS assumes ROI target from venue rules. Green = favorable.</div>'
    +'</div>';
}

/* Build VIP venue data from SCHED for a given week range (used for historical weeks) */
/* Build a floor-plan reference (totalTables per tier, tablesBudget) from VIP_VENUES data.
   This is stable ? the floor plan doesn't change week to week. */
var _vipFloorPlan = (function(){
  var fp = {};
  (VIP_VENUES||[]).forEach(function(v){
    if(fp[v.venue]) return; // use first/most recent entry per venue
    var budget = 0;
    var tierRef = {};
    (v.shows||[]).forEach(function(sh){
      Object.keys(sh.tiers||{}).forEach(function(t){
        var td = sh.tiers[t];
        if(!tierRef[t]) tierRef[t] = { total: td.totalTables||0, min: td.minPerTable||0, color: td.color||'#eee', textColor: td.textColor||'#333' };
        budget = Math.max(budget, Object.values(sh.tiers).reduce(function(s,x){ return s+(x.totalTables||0); },0));
      });
    });
    fp[v.venue] = { budget: budget, tiers: tierRef };
  });
  return fp;
})();


function _vipToastVipRow(venue, date){
  var live=window._toastVipNights && window._toastVipNights.events;
  if(!live) return null;
  var key=(venue+'_'+date).replace(/[^a-zA-Z0-9_-]/g,'_');
  if(live[key] && live[key].tierSummary) return live[key];
  var keys=Object.keys(live);
  for(var j=0;j<keys.length;j++){
    var row=live[keys[j]];
    if(row && row.venue===venue && row.date===date && row.tierSummary) return row;
  }
  return null;
}
function _vipForecastRow(venue, date){
  var toast=_vipToastVipRow(venue, date);
  if(toast) return toast;
  if(typeof FORECAST_DATA!=='undefined' && Array.isArray(FORECAST_DATA)){
    for(var i=0;i<FORECAST_DATA.length;i++){
      var e=FORECAST_DATA[i];
      if(e && e.venue===venue && e.date===date) return e;
    }
  }
  var live=window._forecastLive && window._forecastLive.events;
  if(live){
    var key=(venue+'_'+date).replace(/[^a-zA-Z0-9_-]/g,'_');
    if(live[key]) return live[key];
    var keys=Object.keys(live);
    for(var j=0;j<keys.length;j++){
      var row=live[keys[j]];
      if(row && row.venue===venue && row.date===date) return row;
    }
  }
  return null;
}
function _vipPacingTables(venue, date){
  var key=(venue+'_'+date).replace(/[^a-zA-Z0-9_-]/g,'_');
  var hist=window._pacingData ? window._pacingData[key] : null;
  if(!hist) return null;
  var days=Object.keys(hist).sort();
  for(var i=days.length-1;i>=0;i--){
    var t=hist[days[i]] && hist[days[i]].tables;
    if(t!=null) return +t;
  }
  return null;
}
function _vipLiveRow(venue, date){
  var live=window._forecastLive && window._forecastLive.events;
  if(!live) return null;
  var key=(venue+'_'+date).replace(/[^a-zA-Z0-9_-]/g,'_');
  if(live[key]) return live[key];
  var keys=Object.keys(live);
  for(var j=0;j<keys.length;j++){
    var row=live[keys[j]];
    if(row && row.venue===venue && row.date===date) return row;
  }
  return null;
}
function _vipResolveTables(venue, date, fallback){
  if(fallback!=null && fallback!=='' && +fallback>0) return +fallback;
  var live=_vipLiveRow(venue, date);
  if(live && live.bookedTables!=null && (+live.bookedTables>0 || live.hasData)) return +live.bookedTables;
  var p=_vipPacingTables(venue, date);
  if(p!=null && +p>0) return +p;
  var f=_vipForecastRow(venue, date);
  if(f && f.bookedTables!=null && (+f.bookedTables>0 || f.hasData)) return +f.bookedTables;
  if(fallback!=null && fallback!=='') return +fallback;
  if(live && live.bookedTables!=null) return +live.bookedTables;
  if(f && f.bookedTables!=null) return +f.bookedTables;
  return null;
}

function buildVipFromSched(mon, sun) {
  var venueMap = {};
  var opts     = { month: 'short', day: 'numeric', timeZone: 'UTC' };
  var weekLabel = new Date(mon+'T12:00:00Z').toLocaleDateString('en-US', opts)
                + ' \u2013 ' + new Date(sun+'T12:00:00Z').toLocaleDateString('en-US', opts);
  var dateOpts = { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' };
  var weekKey = getISOWeek(new Date(mon + 'T12:00:00Z'));

  /* Index baked VIP show tiers by venue|date for reuse on non-rich weeks. */
  var bakedTier = {};
  (VIP_VENUES||[]).forEach(function(v){
    (v.shows||[]).forEach(function(sh){
      if(!sh||!sh.date||!sh.tiers) return;
      bakedTier[(v.venue||'')+'|'+sh.date]=sh;
    });
  });

  SCHED.forEach(function(e) {
    if (e.d < mon || e.d > sun) return;
    var vn = e.venue || e.v || '';
    if (!vn) return;
    if (!venueMap[vn]) venueMap[vn] = { venue: vn, weekOf: weekLabel, weekKey: weekKey, shows: [] };

    var fp      = (typeof getVipFloorPlan==='function') ? getVipFloorPlan(vn, e.d) : (_vipFloorPlan[vn] || {});
    var budget  = fp.budget || null;
    var tierRef = {};
    var planTierTotals = {};
    Object.keys(fp.tiers||{}).forEach(function(t){
      tierRef[t] = {
        soldTables: 0, totalTables: fp.tiers[t].total,
        totalSales: 0, avgPerTable: 0,
        minPerTable: fp.tiers[t].min,
        color: fp.tiers[t].color, textColor: fp.tiers[t].textColor
      };
      if((+fp.tiers[t].total||0)>0) planTierTotals[t]=+fp.tiers[t].total;
    });
    var hasFloorInventory = Object.keys(planTierTotals).length>0;

    /* Prefer Excel/Toast tier rows (FORECAST toast_excel_bs) over sparse FourVenues
       live rows that often have bookedTables=1 and empty tierSummary. */
    var liveFv = (typeof _vipLiveRow==='function') ? _vipLiveRow(vn, e.d) : null;
    var fcastRow = (typeof _vipForecastRow==='function') ? _vipForecastRow(vn, e.d) : null;
    var excelRow = (fcastRow && fcastRow._source==='toast_excel_bs' && fcastRow.tierSummary
      && Object.keys(fcastRow.tierSummary).length) ? fcastRow : null;
    var liveHasTiers = !!(liveFv && liveFv.tierSummary && typeof liveFv.tierSummary==='object'
      && Object.keys(liveFv.tierSummary).length
      && Object.keys(liveFv.tierSummary).some(function(t){
        var x=liveFv.tierSummary[t]||{};
        return (+x.soldTables||+x.sold||+x.booked||0)>0 || (+x.totalSales||+x.sales||+x.revenue||0)>0;
      }));
    var liveRow = excelRow || (liveHasTiers ? liveFv : null) || fcastRow || liveFv;

    var tablesActual = null;
    if(excelRow && excelRow.bookedTables!=null && +excelRow.bookedTables>0){
      tablesActual = +excelRow.bookedTables;
    } else if(typeof _vipResolveTables==='function'){
      tablesActual = _vipResolveTables(vn, e.d, null);
    }
    var hasTierActual=!!(liveRow&&liveRow.tierSummary&&typeof liveRow.tierSummary==='object'&&Object.keys(liveRow.tierSummary).length);
    var offPlanSold=0;
    if(hasTierActual){
      var exclEarly = (typeof _vipExcludedTiers==='function') ? _vipExcludedTiers(vn) : [];
      Object.keys(liveRow.tierSummary).forEach(function(tname){
        var src=liveRow.tierSummary[tname]||{};
        var canon=tname.charAt(0).toUpperCase()+tname.slice(1).toLowerCase();
        var key=tierRef[tname]?tname:(tierRef[canon]?canon:tname);
        var soldN=src.soldTables!=null?+src.soldTables:(src.sold!=null?+src.sold:(src.booked!=null?+src.booked:0));
        if(exclEarly.indexOf(key)>=0 || exclEarly.indexOf(tname)>=0 || exclEarly.indexOf(canon)>=0) return;
        /* Toast still reports the old Beach Club map (Riverwalk, Platinum 15, Gold 5).
           Inventory stays on the floor plan the 3D view is using. */
        if(hasFloorInventory && planTierTotals[key]==null){
          offPlanSold+=soldN;
          return;
        }
        if(!tierRef[key]){
          tierRef[key]={ soldTables:0, totalTables:0, totalSales:0, avgPerTable:0, minPerTable:0, color:TIER_COLORS[key]||'#eee', textColor:TIER_TEXT[key]||'#333' };
        }
        if(src.soldTables!=null) tierRef[key].soldTables=+src.soldTables;
        else if(src.sold!=null) tierRef[key].soldTables=+src.sold;
        else if(src.booked!=null) tierRef[key].soldTables=+src.booked;
        if(!hasFloorInventory){
          if(src.totalTables!=null) tierRef[key].totalTables=+src.totalTables;
          else if(src.total!=null) tierRef[key].totalTables=+src.total;
        }
        if(src.totalSales!=null) tierRef[key].totalSales=+src.totalSales;
        else if(src.sales!=null) tierRef[key].totalSales=+src.sales;
        else if(src.revenue!=null) tierRef[key].totalSales=+src.revenue;
        if(src.avgPerTable!=null) tierRef[key].avgPerTable=+src.avgPerTable;
        else if(tierRef[key].soldTables>0) tierRef[key].avgPerTable=Math.round(tierRef[key].totalSales/tierRef[key].soldTables);
        if(!hasFloorInventory && src.minPerTable!=null) tierRef[key].minPerTable=+src.minPerTable;
        if(src.color) tierRef[key].color=src.color;
        if(src.textColor) tierRef[key].textColor=src.textColor;
      });
      Object.keys(planTierTotals).forEach(function(t){
        if(tierRef[t]) tierRef[t].totalTables=planTierTotals[t];
      });
      /* TBL = VIP tiers only (MILA: Diamond+Prestige+Gold; never Booths/Seating). */
      var excl = (typeof _vipExcludedTiers==='function') ? _vipExcludedTiers(vn) : [];
      var sumSold=Object.keys(tierRef).reduce(function(s,t){
        if(excl.indexOf(t)>=0) return s;
        return s+(tierRef[t].soldTables||0);
      },0);
      if(excelRow || tablesActual==null || tablesActual===0 || excl.length || hasFloorInventory){
        tablesActual=sumSold+offPlanSold;
      }
    }

    /* Prefer exact baked VIP show for this date when live tier summary is missing. */
    var baked=bakedTier[vn+'|'+e.d];
    if(!hasTierActual && baked && baked.tiers){
      Object.keys(baked.tiers).forEach(function(tname){
        var src=baked.tiers[tname]||{};
        if(!tierRef[tname]){
          tierRef[tname]={ soldTables:0, totalTables:0, totalSales:0, avgPerTable:0, minPerTable:0, color:TIER_COLORS[tname]||'#eee', textColor:TIER_TEXT[tname]||'#333' };
        }
        if(src.soldTables!=null) tierRef[tname].soldTables=+src.soldTables;
        if(src.totalTables!=null) tierRef[tname].totalTables=+src.totalTables;
        if(src.totalSales!=null) tierRef[tname].totalSales=+src.totalSales;
        if(src.avgPerTable!=null) tierRef[tname].avgPerTable=+src.avgPerTable;
        if(src.minPerTable!=null) tierRef[tname].minPerTable=+src.minPerTable;
        if(src.color) tierRef[tname].color=src.color;
        if(src.textColor) tierRef[tname].textColor=src.textColor;
      });
      hasTierActual=Object.keys(baked.tiers).some(function(t){ var x=baked.tiers[t]; return x&&((x.soldTables>0)||(x.totalSales>0)); });
      if((tablesActual==null||tablesActual===0) && baked.tablesActual!=null) tablesActual=+baked.tablesActual;
    }

    var bsAct = e.bs_a || (liveRow && liveRow.totalRevenue) || (baked && baked.bsActual) || 0;
    var feeN = e.fee || e.cost || (baked && baked.fee) || 0;
    var tgtRow = (typeof showTargets==='function') ? showTargets(e) : null;
    var bsMinN = e.bs_m || (tgtRow && tgtRow.bs_m) || (baked && baked.bsMin) || 0;
    var roiTN = e.roi_t || (tgtRow && tgtRow.roi_t) || (baked && baked.roiTarget) || 0;
    /* VIP floor-plan budget = non-excluded tiers only (MILA = Diamond+Prestige+Gold). */
    var exclBudget = (typeof _vipExcludedTiers==='function') ? _vipExcludedTiers(vn) : [];
    var vipBudget = Object.keys(tierRef).reduce(function(s,t){
      if(exclBudget.indexOf(t)>=0) return s;
      return s+(+tierRef[t].totalTables||0);
    },0) || null;
    var tblBudget = vipBudget || budget || (baked && baked.tablesBudget) || null;
    venueMap[vn].shows.push({
      date:         e.d,
      label:        new Date(e.d+'T12:00:00Z').toLocaleDateString('en-US', dateOpts),
      dj:           e.dj || (liveRow && liveRow.dj) || (baked && baked.dj) || '',
      fee:          feeN,
      bsActual:     bsAct,
      bsMin:        bsMinN,
      tablesActual: tablesActual,
      tablesBudget: tblBudget,
      tiers:        tierRef,
      tableDetail:  (excelRow && excelRow.tableDetail) || (baked && baked.tableDetail) || null,
      _tierDataAvailable: hasTierActual,
      _tierExact: !!(excelRow || (liveRow && liveRow._source==='toast_excel_bs')),
      roiActual:    e.roi_a || (feeN > 0 ? Math.round(bsAct/feeN*100)/100 : 0),
      roiTarget:    roiTN || (feeN > 0 && bsMinN > 0 ? Math.round(bsMinN/feeN*100)/100 : 0),
      note:         e.note || null
    });
  });
  var order = ['Casa Neos Beach Club','MILA Lounge','Casa Neos Lounge'];
  var result = [];
  order.forEach(function(vn){ if(venueMap[vn]) result.push(venueMap[vn]); });
  Object.keys(venueMap).forEach(function(vn){ if(order.indexOf(vn)<0) result.push(venueMap[vn]); });
  return result;
}

/* ---- FourVenues ROI vs ROI Target tier comparison modal ---- */
function openFvRoiModal(venue, ds, idx){
  var fvSetup=(typeof getFvRateSetup==='function')?getFvRateSetup(venue, ds):null;
  var r=(idx!=null && typeof SCHED!=='undefined')?SCHED[idx]:null;
  var fee=r?((r.fee||r.cost)||0):0;
  var tgt=(r && typeof showTargets==='function')?showTargets(r):{bs_m:r&&r.bs_m, roi_t:r&&r.roi_t};
  var roiT=tgt&&tgt.roi_t!=null?+tgt.roi_t:0;
  var bsT=tgt&&tgt.bs_m!=null?+tgt.bs_m:0;
  var fvTotal=fvSetup?+fvSetup.totalSetup||0:0;
  var fvRoi=(fvTotal>0 && fee>0)?(fvTotal/fee):null;
  var fvLow=(fvRoi!=null && roiT>0 && Math.round(fvRoi*10)<Math.round(roiT*10));

  /* Live ROI target tier prices from Venue ROI Rules */
  var ruleByTier={};
  var tierOrder=[];
  if(typeof calcTierPricesForShow==='function'){
    try{
      var priced=calcTierPricesForShow(venue, ds, fee);
      ((priced&&priced.tiers)||[]).forEach(function(tp){
        var nm=String(tp.name||'').trim().toUpperCase();
        if(!nm) return;
        var pr=tp.suggested!=null?+tp.suggested:(tp.minimum!=null?+tp.minimum:0);
        var cnt=Array.isArray(tp.tables)?tp.tables.length:(+tp.tables||+tp.count||0);
        ruleByTier[nm]={name:tp.name, price:pr, tables:cnt, total:pr*cnt};
        if(tierOrder.indexOf(nm)<0) tierOrder.push(nm);
      });
    }catch(e){}
  }
  var fvByTier={};
  if(fvSetup && fvSetup.tiers){
    Object.keys(fvSetup.tiers).forEach(function(k){
      var nm=String(k).trim().toUpperCase();
      var o=fvSetup.tiers[k]||{};
      fvByTier[nm]={name:k, price:+o.price||0, tables:+o.tables||0, total:+o.total||((+o.price||0)*(+o.tables||0))};
      if(tierOrder.indexOf(nm)<0) tierOrder.push(nm);
    });
  }

  function fmt$(v){ if(v==null||!isFinite(+v)) return '\u2014'; return '$'+Math.round(+v).toLocaleString(); }
  function fmtDiff(v){
    if(v==null||!isFinite(+v)||Math.round(v)===0) return '<span style="color:#64748b">$0</span>';
    return '<span class="'+(v<0?'fv-gap-bad':'fv-gap-ok')+'">'+(v>0?'+':'\u2212')+'$'+Math.round(Math.abs(v)).toLocaleString()+'</span>';
  }

  var rows='', totFvTbl=0, totRuleTbl=0, totFvSum=0, totRuleSum=0;
  tierOrder.forEach(function(nm){
    var f=fvByTier[nm], ru=ruleByTier[nm];
    var fTbl=f?f.tables:0, rTbl=ru?ru.tables:0;
    var fPr=f?f.price:null, rPr=ru?ru.price:null;
    var fTot=f?f.total:0, rTot=ru?ru.total:0;
    totFvTbl+=fTbl; totRuleTbl+=rTbl; totFvSum+=fTot; totRuleSum+=rTot;
    var pGap=(fPr!=null && rPr!=null)?(fPr-rPr):null;
    var tGap=fTot-rTot;
    rows+='<tr>'
      +'<td><b>'+((f&&f.name)||(ru&&ru.name)||nm)+'</b></td>'
      +'<td>'+fTbl+' <span style="color:#94a3b8">/ '+rTbl+'</span></td>'
      +'<td>'+fmt$(fPr)+'</td>'
      +'<td style="background:#fefce8">'+fmt$(rPr)+'</td>'
      +'<td>'+fmtDiff(pGap)+'</td>'
      +'<td>'+fmtDiff(tGap)+'</td>'
      +'</tr>';
  });
  rows+='<tr class="tot">'
    +'<td>Total ('+(fvSetup&&fvSetup.zoneName?fvSetup.zoneName:'Floor plan')+')</td>'
    +'<td>'+totFvTbl+' / '+totRuleTbl+'</td>'
    +'<td>'+fmt$(totFvSum)+'</td>'
    +'<td style="background:#fef9c3">'+fmt$(totRuleSum||bsT)+'</td>'
    +'<td>\u2014</td>'
    +'<td>'+fmtDiff(totFvSum-(totRuleSum||bsT))+'</td>'
    +'</tr>';

  var old=document.getElementById('fvRoiCmpModal');
  if(old && old.parentNode) old.parentNode.removeChild(old);
  var ov=document.createElement('div');
  ov.id='fvRoiCmpModal';
  ov.className='fv-cmp-ov';
  ov.onclick=function(e){ if(e.target===ov) ov.remove(); };
  var djTitle=(r&&r.dj)?r.dj:(fvSetup&&fvSetup.eventName?fvSetup.eventName:'Show');
  var alignedTarget = totRuleSum || bsT;
  var bsSubNote = (bsT && totRuleSum && Math.round(bsT)!==Math.round(totRuleSum))
    ? '<div style="font-size:10px;color:#92400e;margin-top:2px">ROI min '+fmt$(bsT)+'</div>' : '';
  ov.innerHTML='<div class="fv-cmp-box">'
    +'<div class="fv-cmp-hd"><div>'
      +'<h3>FourVenues Setup vs ROI Target \u2014 '+String(venue).replace(/</g,'&lt;')+'</h3>'
      +'<div class="fv-cmp-sub">'+ds+' \u00b7 '+String(djTitle).replace(/</g,'&lt;')+' \u00b7 DJ Fee '+fmt$(fee)+'</div>'
    +'</div><button type="button" class="fv-cmp-x" onclick="document.getElementById(\'fvRoiCmpModal\').remove()">&times;</button></div>'
    +'<div class="fv-cmp-kpis">'
      +'<div class="fv-cmp-kpi '+(fvLow?'bad':'ok')+'"><span>FourVenues ROI</span><b>'+(fvRoi!=null?fvRoi.toFixed(1)+'x':'\u2014')+'</b></div>'
      +'<div class="fv-cmp-kpi ylw"><span>ROI Target</span><b>'+(roiT>0?roiT.toFixed(1)+'x':'\u2014')+'</b></div>'
      +'<div class="fv-cmp-kpi"><span>FourVenues Setup</span><b>'+fmt$(fvTotal)+'</b></div>'
      +'<div class="fv-cmp-kpi ylw"><span>BS Target (Tables)</span><b>'+fmt$(alignedTarget)+'</b>'+bsSubNote+'</div>'
    +'</div>'
    +'<table class="fv-cmp-tbl"><thead><tr>'
      +'<th>Tier</th><th>Tables (FV / Rule)</th><th>FV Price</th><th style="background:#fef9c3;color:#854d0e">ROI Target Price</th><th>Gap / Table</th><th>Total Gap</th>'
    +'</tr></thead><tbody>'+rows+'</tbody></table>'
  +'</div>';
  document.body.appendChild(ov);
}
window.openFvRoiModal=openFvRoiModal;

