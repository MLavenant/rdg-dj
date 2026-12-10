/* DATA: one saved record per night.
   Database root (outside rdg/, so the big rdg listener never downloads it):
     nightData/<Venue_YYYY-MM-DD>   dj, fee, targets{bs_m,roi_t} (saved once, never moved),
                                    actual{bs_a,roi_a,beat}, final,
                                    toast{tablesSold, bsTotal, tiers}  (night-data.cjs job, Toast)
                                    fv{tables, price, byTier, firstSold, lastSold}  (night-data.cjs job, FourVenues)
     nightDetail/<Venue_YYYY-MM-DD> toast.tables (sales per table), fv.bookings (price, tables, when sold)
   This page replaces Bottle Service Monthly Summary. */
var ND_DB_URL='https://rdg-dj-dashboard-default-rtdb.firebaseio.com';
var ND_TIER_ORDER=['Diamond','Prestige','Platinum','Gold','Riverwalk','MM Club','Booths','Seating','Lounge','Cabana','Deck','Other'];
var _ndCache={};          /* venue -> {at, map} */
var _ndDetail={};         /* key -> detail record */
var _ndOpen={};           /* key -> true when its table list is open */
var _ndMonth='all';
var _ndYear=null;         /* null = follow the year pills */
var _ndAllVenues=false;
var _ndWeek=null;         /* 1..53, Week 1 = first week of January */
var _ndTab='summary';     /* 'summary' | 'details' */
var _ndLoading=false;
var _ndFreezeAt=0;

function ndKey(venue, date){ return String(venue+'_'+date).replace(/[^a-zA-Z0-9_-]/g,'_'); }
function ndVenueKeyPrefix(venue){ return String(venue).replace(/[^a-zA-Z0-9_-]/g,'_')+'_'; }
function ndToday(){ return (typeof miamiToday==='function')?miamiToday():TODAY; }
function ndShift(ds, n){
  var d=new Date(ds+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
function ndNum(v){ return (v==null||v===''||isNaN(+v))?null:+v; }
function ndRound(v, p){ if(v==null||isNaN(+v)) return null; var m=Math.pow(10,p||0); return Math.round(+v*m)/m; }

/* ---------- save (runs quietly after load, and when the page opens) ---------- */
function ndBuildRecord(r, today){
  var venue=r.v||r.venue;
  var fee=ndNum(r.fee!=null?r.fee:r.cost);
  var tgt=(typeof showTargets==='function')?showTargets(r):{bs_m:r.bs_m, roi_t:r.roi_t};
  var bsM=ndNum(tgt&&tgt.bs_m!=null?tgt.bs_m:r.bs_m);
  var roiT=ndNum(tgt&&tgt.roi_t!=null?tgt.roi_t:r.roi_t);
  var bsA=ndNum(r.bs_a);
  var roiA=(bsA!=null&&fee>0)?ndRound(bsA/fee,4):ndNum(r.roi_a);
  var rec={
    venue:venue, date:r.d, dj:r.dj||'', fee:fee,
    actual:{bs_a:bsA, roi_a:roiA, beat:(bsA!=null&&bsM!=null)?(bsA>=bsM?1:0):null, at:new Date().toISOString()}
  };
  var targets=null;
  if(bsM!=null||roiT!=null){
    targets={bs_m:bsM, roi_t:roiT, at:new Date().toISOString()};
    var lk=(typeof _showTargetLockFor==='function')?_showTargetLockFor(r):null;
    if(lk&&lk.sp) targets.sp=1;
    if(lk&&lk.roiManual) targets.manual=1;
  }
  rec.final=!!((r.d<=ndShift(today,-4) && bsA!=null) || r.d<=ndShift(today,-14));
  return {rec:rec, targets:targets};
}
function ndShallowKeys(){
  return fetch(ND_DB_URL+'/nightData.json?shallow=true').then(function(res){ return res.ok?res.json():null; }).catch(function(){ return null; });
}
/* Writes a record for every night that is over and not saved yet. Recent nights are refreshed until they are final.
   Targets are written only when the night has none, so they never move afterwards. */
function ndFreezeAll(force){
  try{
    if(!window._fbDb || !window._fbReady || !window._showTargetLocksReady || !window._fbSchedLiveReady) return;
    if(typeof SCHED==='undefined'||!SCHED.length) return;
    var nowMs=Date.now();
    if(!force && nowMs-_ndFreezeAt<60000) return;
    _ndFreezeAt=nowMs;
    var today=ndToday();
    var recentFrom=ndShift(today,-14);
    ndShallowKeys().then(function(keys){
      if(keys==null) return;
      var updates={}, nNew=0, nRecent=0;
      var recentRows=[];
      SCHED.forEach(function(r){
        if(!r||!r.d||r._s==='empty'||String(r.d)>=today) return;
        var venue=r.v||r.venue; if(!venue) return;
        if(!(r.dj||ndNum(r.fee!=null?r.fee:r.cost)>0||r.bs_a!=null)) return;
        var k=ndKey(venue, r.d);
        if(!keys[k]){
          var b=ndBuildRecord(r,today);
          updates[k+'/venue']=b.rec.venue; updates[k+'/date']=b.rec.date; updates[k+'/dj']=b.rec.dj; updates[k+'/fee']=b.rec.fee;
          updates[k+'/actual']=b.rec.actual; updates[k+'/final']=b.rec.final;
          if(b.targets) updates[k+'/targets']=b.targets;
          nNew++;
        }else if(r.d>=recentFrom){
          recentRows.push({r:r,k:k});
        }
      });
      var chain=Promise.resolve();
      /* Recent nights: refresh show details and actual until final; add targets only if missing. */
      recentRows.forEach(function(x){
        chain=chain.then(function(){
          return window._fbDb.ref('nightData/'+x.k).once('value').then(function(snap){
            var cur=snap.val()||{};
            if(cur.final===true) return;
            var b=ndBuildRecord(x.r,today);
            updates[x.k+'/dj']=b.rec.dj; updates[x.k+'/fee']=b.rec.fee;
            updates[x.k+'/actual']=b.rec.actual; updates[x.k+'/final']=b.rec.final;
            if(!cur.targets && b.targets) updates[x.k+'/targets']=b.targets;
            nRecent++;
          });
        });
      });
      return chain.then(function(){
        var ks=Object.keys(updates);
        if(!ks.length) return;
        /* Chunk so one write never gets huge. */
        var paths=ks, i=0, p=Promise.resolve();
        for(;i<paths.length;i+=400){
          (function(part){
            var o={}; part.forEach(function(pk){ o[pk]=updates[pk]; });
            p=p.then(function(){ return window._fbDb.ref('nightData').update(o); });
          })(paths.slice(i,i+400));
        }
        return p.then(function(){ try{ console.info('[DATA] saved '+nNew+' new nights, refreshed '+nRecent); }catch(e){} });
      });
    }).catch(function(e){ try{ console.warn('[DATA] save skipped', e&&e.message); }catch(e2){} });
  }catch(e){}
}
(function ndBoot(){
  var tries=0;
  var iv=setInterval(function(){
    tries++;
    if(window._fbReady && window._showTargetLocksReady && window._fbSchedLiveReady){
      clearInterval(iv);
      setTimeout(function(){ ndFreezeAll(false); }, 8000);
    }else if(tries>200){ clearInterval(iv); }
  }, 1500);
})();

/* ---------- read ---------- */
function ndLoadVenue(venue){
  var c=_ndCache[venue];
  if(c && Date.now()-c.at<120000) return Promise.resolve(c.map);
  if(!window._fbDb) return Promise.resolve((c&&c.map)||{});
  var pre=ndVenueKeyPrefix(venue);
  return window._fbDb.ref('nightData').orderByKey().startAt(pre).endAt(pre+'\uf8ff').once('value').then(function(snap){
    var map=snap.val()||{};
    _ndCache[venue]={at:Date.now(), map:map};
    return map;
  }).catch(function(){ return (c&&c.map)||{}; });
}
function ndLoadDetail(key){
  if(_ndDetail[key]) return Promise.resolve(_ndDetail[key]);
  return window._fbDb.ref('nightDetail/'+key).once('value').then(function(snap){
    _ndDetail[key]=snap.val()||{};
    return _ndDetail[key];
  }).catch(function(){ return {}; });
}

/* ---------- rows ---------- */
function ndYearMatches(d){
  var y=(_ndYear==null)?curYr:_ndYear;
  if(y==='all') return true;
  return (typeof dateInFiscalYear==='function')?dateInFiscalYear(d, +y):String(d).slice(0,4)===String(y);
}
function ndMonthMatches(d){
  if(_ndMonth==='all') return true;
  return String(d).slice(5,7)===_ndMonth;
}
function ndRowsFor(venue, recMap){
  var today=ndToday();
  var rows={};
  SCHED.forEach(function(r){
    if(!r||!r.d||r._s==='empty'||(r.v||r.venue)!==venue) return;
    if(String(r.d)>today) return;
    if(!ndYearMatches(r.d)||!ndMonthMatches(r.d)) return;
    if(!(r.dj||ndNum(r.fee!=null?r.fee:r.cost)>0||r.bs_a!=null)) return;
    var k=ndKey(venue, r.d);
    var prev=rows[k];
    if(prev && (prev.sched.bs_a||0)>=(r.bs_a||0)) return;
    rows[k]={key:k, venue:venue, date:r.d, sched:r, rec:recMap[k]||null};
  });
  Object.keys(recMap||{}).forEach(function(k){
    var rec=recMap[k]; if(!rec||!rec.date||rows[k]) return;
    if(String(rec.date)>today||!ndYearMatches(rec.date)||!ndMonthMatches(rec.date)) return;
    rows[k]={key:k, venue:venue, date:rec.date, sched:null, rec:rec};
  });
  return Object.keys(rows).map(function(k){ return ndBuildRow(rows[k]); })
    .sort(function(a,b){ return a.date<b.date?1:(a.date>b.date?-1:0); });
}
/* Only real floor-plan tables count: Cabana/Deck (Beach Club), Booths/Seating (MILA), Lounge bar (CN Lounge) and tables off the plan ("Other") are left out. */
function ndSkipTier(venue, tier){
  if(tier==='Other') return true;
  if(tier==='MM Club') return false; /* MM Club tables (MILA 201-208, 501-504) are floor-plan tables on DATA, though not Flash VIP columns */
  var ex=(typeof _vipExcludedTiers==='function')?_vipExcludedTiers(venue):[];
  return ex.indexOf(tier)>=0;
}
/* Physical table pairs that FourVenues sells as ONE table while Toast rings them up as two checks.
   Each group is merged into one row ("401+402") so Toast actuals and the FV sale line up. */
var ND_TABLE_COMBOS={
  'MILA Lounge':[['401','402'],['405','406']]
};
/* Merge combo member rows in byTable into a single combined row (mutates byTable). */
function ndApplyTableCombos(byTable, venue){
  var groups=ND_TABLE_COMBOS[venue]||[];
  groups.forEach(function(members){
    var present=members.filter(function(m){ return byTable[m]; });
    if(!present.length) return;
    var g={t:members.join('+'), tier:'Other', ruleMin:null, toast:null, fv:null, created:'', joined:members.join('+'), joinedTables:members.slice(), span:members.length};
    present.forEach(function(p, idx){
      var o=byTable[p];
      if(o.toast!=null) g.toast=(g.toast||0)+o.toast;
      if(o.fv!=null) g.fv=(g.fv||0)+o.fv;
      if(g.ruleMin==null && o.ruleMin!=null) g.ruleMin=o.ruleMin;
      if(o.created && (!g.created || String(o.created)>g.created)) g.created=String(o.created);
      if(g.tier==='Other' && o.tier && o.tier!=='Other') g.tier=o.tier;
      delete byTable[p];
    });
    byTable[g.t]=g;
  });
}
function ndPlanOnly(venue, map){
  var o={};
  Object.keys(map||{}).forEach(function(k){ if(!ndSkipTier(venue,k)) o[k]=map[k]; });
  return o;
}
function ndBuildRow(x){
  var rec=x.rec||{}, r=x.sched;
  var saved=rec.final===true;
  var out={key:x.key, venue:x.venue, date:x.date, saved:saved, hasRec:!!x.rec};
  out.dj=(saved&&rec.dj!=null)?rec.dj:((r&&r.dj)||rec.dj||'');
  out.fee=(saved&&rec.fee!=null)?ndNum(rec.fee):ndNum(r?(r.fee!=null?r.fee:r.cost):rec.fee);
  /* Targets: always tie back to the live Guest DJ calendar target (including Special ROI rules).
     Fall back to the saved snapshot only when the live schedule row has no target. */
  var tg=rec.targets||null;
  var live=r&&(typeof showTargets==='function')?showTargets(r):null;
  out.bsT=ndNum(live&&live.bs_m!=null?live.bs_m:(tg?tg.bs_m:null));
  out.roiT=ndNum(live&&live.roi_t!=null?live.roi_t:(tg?tg.roi_t:null));
  out.targetSaved=!(live&&live.bs_m!=null)&&!!tg;
  var act=rec.actual||{};
  out.bsA=ndNum(saved&&act.bs_a!=null?act.bs_a:(r&&r.bs_a!=null?r.bs_a:act.bs_a));
  /* From this week on BS Actual includes FourVenues tickets. The live schedule row already does; a saved night stores Toast BS only. */
  if(saved&&act.bs_a!=null&&out.bsA!=null&&typeof _tixInBs==='function') out.bsA+=_tixInBs(x.venue,x.date);
  out.roiA=(out.bsA!=null&&out.fee>0)?out.bsA/out.fee:ndNum(act.roi_a);
  out.beat=(out.bsA!=null&&out.bsT!=null)?(out.bsA>=out.bsT):null;
  var t=rec.toast||null;
  out.toast=t;
  out.tiers=ndPlanOnly(x.venue,(t&&t.tiers)||{});
  var soldN=0, soldSales=0, anyTier=false;
  Object.keys(out.tiers).forEach(function(k){
    var q=out.tiers[k]; anyTier=true;
    soldN+=+q.soldTables||+q.sold||0; soldSales+=+q.totalSales||+q.sales||0;
  });
  /* Ticket sales = what FourVenues sold for the night; the Toast figure (table-less ticket items) only when FourVenues has none. */
  var fvT=(typeof _fvTicketSales==='function')?_fvTicketSales(x.venue,x.date):null;
  out.tickets=fvT!=null?fvT:((t&&t.ticketSales!=null)?ndNum(t.ticketSales):null);
  out.tablesSold=t?(anyTier?soldN:ndNum(t.tablesSold)):null;
  out.avgTable=(out.tablesSold>0&&anyTier)?soldSales/out.tablesSold:((out.tablesSold>0&&out.bsA!=null)?out.bsA/out.tablesSold:null);
  var f=rec.fv||null;
  out.fv=f;
  out.fvTiers=ndPlanOnly(x.venue,(f&&f.byTier)||{});
  var fvT=0, fvP=0, fvAny=false;
  Object.keys(out.fvTiers).forEach(function(k){ fvAny=true; fvT+=+out.fvTiers[k].tables||0; fvP+=+out.fvTiers[k].price||0; });
  out.fvTables=f?(fvAny?fvT:ndNum(f.tables)):null;
  out.fvPrice=f?(fvAny?fvP:ndNum(f.price)):null;
  out.fvAvg=(out.fvTables>0&&out.fvPrice!=null)?out.fvPrice/out.fvTables:null;
  out.fvBelow=0;
  Object.keys(out.fvTiers).forEach(function(k){ out.fvBelow+=+out.fvTiers[k].below||0; });
  out.lead=null;
  if(f&&f.firstSold){
    var ms=new Date(x.date+'T12:00:00').getTime()-new Date(f.firstSold).getTime();
    out.lead=Math.max(0, Math.round(ms/86400000));
  }
  return out;
}
function ndTierNames(rows){
  var seen={};
  rows.forEach(function(r){
    Object.keys(r.tiers).forEach(function(t){ seen[t]=1; });
    Object.keys(r.fvTiers).forEach(function(t){ seen[t]=1; });
  });
  var list=Object.keys(seen);
  list.sort(function(a,b){
    var ia=ND_TIER_ORDER.indexOf(a), ib=ND_TIER_ORDER.indexOf(b);
    if(ia<0) ia=99; if(ib<0) ib=99;
    return ia-ib || (a<b?-1:1);
  });
  return list;
}

/* ---------- page ---------- */
function ndMoney(n){ return (n==null||isNaN(+n))?'-':((typeof $k==='function')?$k(+n):('$'+Math.round(+n))); }
function ndX(n){ return (n==null||isNaN(+n))?'-':((typeof rx1==='function')?rx1(n):(+n).toFixed(1)+'x'); }
function ndDay(ds){
  if(!ds) return '-';
  return new Date(ds+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'2-digit'});
}
function ndStamp(iso){
  if(!iso) return '-';
  var d=new Date(iso); if(isNaN(d)) return '-';
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
}
function ndEsc(s){ return (typeof _escHtml==='function')?_escHtml(String(s==null?'':s)):String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }

function ndHeaderHtml(tiers){
  var h='<thead><tr>'
    +'<th class="nd-sticky nd-c1">Date</th><th class="nd-sticky nd-c2">DJ</th>'
    +'<th>DJ Cost</th><th style="background:#fef9c3;color:#854d0e">ROI Target</th><th>FV ROI</th><th>BS Target</th><th>BS Actual</th><th>ROI Actual</th><th>Result</th>'
    +'<th>Tables Sold</th>';
  tiers.forEach(function(t){ h+='<th class="nd-tier">'+ndEsc(t)+'<div style="font-size:9px;font-weight:600;color:#64748b">Set \u00b7 Sold \u00b7 Toast</div></th>'; });
  h+='<th class="nd-fvh">FV Set $</th><th class="nd-fvh">FV Sold $</th><th class="nd-fvh">First sold</th><th class="nd-fvh">Days ahead</th>';
  h+='</tr></thead>';
  return h;
}
function ndTierCell(row, t){
  var x=row.tiers[t], f=row.fvTiers[t];
  var fvSetup=(typeof getFvRateSetup==='function')?getFvRateSetup(row.venue, row.date):null;
  var fvSetTier=null;
  if(fvSetup && fvSetup.tiers){
    Object.keys(fvSetup.tiers).forEach(function(k){ if(k.toUpperCase()===String(t).toUpperCase()) fvSetTier=fvSetup.tiers[k]; });
  }
  if(!x&&!f&&!fvSetTier) return '<td class="nd-tier nd-nil">-</td>';
  var setPr=(fvSetTier&&fvSetTier.price>0)?+fvSetTier.price:((x&&x.minPerTable)?+x.minPerTable:((f&&f.min)?+f.min:0));
  var soldPr=(f&&(+f.tables>0))?(+f.price/+f.tables):null;
  var toastPr=(x&&(+x.soldTables||+x.sold)>0)?(+x.avgPerTable||((+x.totalSales||+x.sales)/(+x.soldTables||+x.sold))):null;
  var soldCls=(soldPr!=null&&setPr>0)?(soldPr>=setPr?'nd-c-ok':'nd-c-bad'):'';
  var toastCls=(toastPr!=null&&setPr>0)?(toastPr>=setPr?'nd-c-ok':'nd-c-bad'):'';
  var h='<td class="nd-tier">';
  if(setPr>0) h+='<span class="nd-t-line"><em class="nd-t-lbl">Set</em> <b>'+ndMoney(setPr)+'</b></span>';
  if(soldPr!=null) h+='<span class="nd-t-line '+soldCls+'"><em class="nd-t-lbl">Sold</em> <b>'+ndMoney(soldPr)+'</b></span>';
  if(toastPr!=null) h+='<span class="nd-t-line '+toastCls+'"><em class="nd-t-lbl">Toast</em> <b>'+ndMoney(toastPr)+'</b></span>';
  return h+'</td>';
}
function ndRowHtml(row, tiers, colspan){
  var cls=(typeof perfTone==='function')?perfTone(row.bsA,row.bsT,row.fee,row.roiA,row.roiT):'';
  var st=(typeof toneStyle==='function')?toneStyle(cls):'';
  var fvSetup=(typeof getFvRateSetup==='function')?getFvRateSetup(row.venue, row.date):null;
  var fvSetTotal=(fvSetup&&fvSetup.totalSetup>0)?+fvSetup.totalSetup:null;
  var fvRoi=(fvSetTotal>0&&row.fee>0)?(fvSetTotal/row.fee):null;
  var fvLow=(fvRoi!=null&&row.roiT>0&&Math.round(fvRoi*10)<Math.round(row.roiT*10));
  var fvOk=(fvRoi!=null&&row.roiT>0&&Math.round(fvRoi*10)>=Math.round(row.roiT*10));
  var h='<tr class="nd-row'+(_ndOpen[row.key]?' open':'')+'" onclick="ndToggle(\''+row.key+'\')">';
  h+='<td class="nd-sticky nd-c1">'+ndDay(row.date)+'</td>';
  h+='<td class="nd-sticky nd-c2"><b>'+ndEsc(row.dj||'-')+'</b>'+(_ndAllVenues?'<span class="nd-sub">'+ndEsc(row.venue)+'</span>':'')+'</td>';
  h+='<td>'+ndMoney(row.fee)+'</td>';
  h+='<td style="background:#fefce8" title="'+(row.targetSaved?'Saved target':'Locked target')+'">'+ndX(row.roiT)+(row.targetSaved?'<i class="nd-lock" title="Saved"></i>':'')+'</td>';
  h+='<td class="'+(fvLow?'nd-c-bad':(fvOk?'nd-c-ok':''))+'">'+(fvRoi!=null?('<b>'+ndX(fvRoi)+'</b>'):'-')+'</td>';
  h+='<td>'+ndMoney(row.bsT)+'</td>';
  h+='<td style="'+st+'"><b>'+ndMoney(row.bsA)+'</b></td>';
  h+='<td style="'+st+'"><b>'+ndX(row.roiA)+'</b></td>';
  h+='<td>'+(row.beat==null?'-':'<span class="pill '+(row.beat?'p-beat':'p-miss')+'">'+(row.beat?'Beat':'Miss')+'</span>')+'</td>';
  h+='<td>'+(row.tablesSold!=null?'<b>'+row.tablesSold+'</b>':'<span class="nd-nil">-</span>')+'</td>';
  tiers.forEach(function(t){ h+=ndTierCell(row,t); });
  h+='<td class="nd-fvc">'+ndMoney(fvSetTotal)+'</td>';
  h+='<td class="nd-fvc">'+ndMoney(row.fvPrice)+'</td>';
  h+='<td class="nd-fvc">'+(row.fv&&row.fv.firstSold?ndStamp(row.fv.firstSold):'-')+'</td>';
  h+='<td class="nd-fvc">'+(row.lead!=null?row.lead:'-')+'</td>';
  h+='</tr>';
  if(_ndOpen[row.key]) h+='<tr class="nd-detail"><td colspan="'+colspan+'" id="ndDet_'+row.key+'"><div class="nd-detwrap">'+ndDetailHtml(row)+'</div></td></tr>';
  return h;
}
function ndDetailHtml(row){
  var d=_ndDetail[row.key];
  if(!d) return '<div class="nd-det-load">Loading tables...</div>';
  var tt=(d.toast&&d.toast.tableTier)||{}, ts=(d.toast&&d.toast.tables)||{};
  var bookings=(d.fv&&d.fv.bookings)||[];
  var byTable={};
  function ndNormT(t){ return String(t||'').trim().replace(/bis$/i,'').trim(); }
  Object.keys(ts).forEach(function(t){
    if(ndSkipTier(row.venue, tt[t]||'Other')) return;
    var nt=ndNormT(t);
    var cur=byTable[nt]||(byTable[nt]={t:nt, tier:tt[t]||'Other', toast:0});
    cur.toast=(cur.toast||0)+(+ts[t]||0);
  });
  bookings.forEach(function(b){
    if(!(b.status&&/accepted|not-?completed/i.test(String(b.status).replace(/_/g,'-')))) return;
    (b.spaces||[]).forEach(function(s,i){
      if(!byTable[s] && ndSkipTier(row.venue, (b.tiers&&b.tiers[i])||'Other')) return;
      var o=byTable[s]||(byTable[s]={t:s, tier:(b.tiers&&b.tiers[i])||'Other', toast:null});
      o.fv=(o.fv||0)+(+b.perTable||0); o.created=b.created||o.created||null; o.channel=b.channel||'';
      if(b.joinedTables && b.joinedTables.length>1) o.joinedTables=b.joinedTables;
    });
  });
  ndApplyTableCombos(byTable, row.venue);
  var list=Object.keys(byTable).map(function(k){ return byTable[k]; });
  if(!list.length) return '<div class="nd-det-load">No table detail saved for this night yet.</div>';
  list.sort(function(a,b){
    var ia=ND_TIER_ORDER.indexOf(a.tier), ib=ND_TIER_ORDER.indexOf(b.tier);
    if(ia<0) ia=99; if(ib<0) ib=99;
    return ia-ib || String(a.t).localeCompare(String(b.t),undefined,{numeric:true});
  });
  /* Live table minimums from the Guest DJ calendar (Venue ROI Rules + Special ROI Rules + Floor Plan). */
  var liveMinByTier={};
  if(typeof calcTierPricesForShow==='function' && row.venue && row.date){
    try{
      var priced=calcTierPricesForShow(row.venue, row.date, row.fee);
      ((priced&&priced.tiers)||[]).forEach(function(tp){
        var nm=String(tp.name||'').trim().toLowerCase();
        var pr=tp.suggested!=null?tp.suggested:tp.minimum;
        if(nm && pr!=null && isFinite(+pr)) liveMinByTier[nm]=+pr;
      });
    }catch(eP){}
  }
  var h='<table class="nd-dtl"><thead><tr><th>Table</th><th>Tier</th><th>Minimum</th><th>FourVenues sold at</th><th>Sold on</th><th>Toast actual</th><th>Toast vs FourVenues</th></tr></thead><tbody>';
  list.forEach(function(o){
    var tKey=String(o.tier||'').trim().toLowerCase();
    var minv=(liveMinByTier[tKey]!=null)?liveMinByTier[tKey]:((row.tiers[o.tier]&&row.tiers[o.tier].minPerTable)||(row.fvTiers[o.tier]&&row.fvTiers[o.tier].min)||null);
    var diff=(o.toast!=null&&o.fv!=null&&o.fv>0)?(o.toast-o.fv):null;
    h+='<tr><td><b>'+ndEsc(o.t)+'</b>'+(o.joinedTables?' <span style="font-size:9px;color:#0b2e40;background:#e0f2fe;padding:1px 4px;border-radius:4px;font-weight:700" title="Same-owner tables joined across Toast & FourVenues">joined '+ndEsc(o.joinedTables.join('+'))+'</span>':'')+'</td><td>'+ndEsc(o.tier)+'</td><td>'+ndMoney(minv)+'</td>'
      +'<td>'+(o.fv!=null?(o.fv>0?ndMoney(o.fv):'comp'):'-')+(o.fv>0&&minv&&o.fv<minv?' <span class="nd-bad">below min</span>':'')+'</td>'
      +'<td>'+(o.created?ndStamp(o.created):(o.toast>0?'Sold · Toast':'-'))+'</td>'
      +'<td>'+(o.toast!=null?ndMoney(o.toast):'-')+'</td>'
      +'<td class="'+(diff==null?'':(diff>=0?'nd-up':'nd-dn'))+'">'+(diff==null?'-':((diff>=0?'+':'-')+ndMoney(Math.abs(diff))))+'</td></tr>';
  });
  return h+'</tbody></table>';
}
function ndToggle(key){
  _ndOpen[key]=!_ndOpen[key];
  if(_ndOpen[key] && !_ndDetail[key]){
    ndLoadDetail(key).then(function(){ if(curView==='data') renderData(true); });
  }
  renderData(true);
}
function ndSetMonth(v){ _ndMonth=v; renderData(); }
function ndSetYear(v){ _ndYear=(v==='all')?'all':+v; _ndWeek=null; renderData(); }
function ndSetAll(on){ _ndAllVenues=!!on; renderData(); }
function ndSetWeek(w){ _ndWeek=+w||1; renderData(true); }
function ndSetTab(t){ _ndTab=(t==='details')?'details':'summary'; renderData(true); }

/* Week 1 = first week of January (Jan 1..Jan 7, then 7-day blocks through Week 53) */
function ndWeekRange(yr, wk){
  var y = (yr && yr!=='all') ? +yr : +(ndToday().slice(0,4));
  var d0 = new Date(Date.UTC(y, 0, 1 + (wk - 1) * 7));
  var d1 = new Date(Date.UTC(y, 0, 1 + (wk - 1) * 7 + 6));
  return { from: d0.toISOString().slice(0,10), to: d1.toISOString().slice(0,10) };
}
function ndWeekOfDate(ds){
  if(!ds) return 1;
  var y = +ds.slice(0,4);
  var d0 = Date.UTC(y, 0, 1);
  var d = Date.UTC(y, +ds.slice(5,7)-1, +ds.slice(8,10));
  return Math.max(1, Math.min(53, Math.floor((d - d0) / (7*86400000)) + 1));
}
function ndWeekFmtK(v){
  if(v==null||!isFinite(+v)||+v<=0) return '';
  var n=+v;
  if(n>=1000000) return (Math.round(n/100000)/10)+'M';
  if(n>=10000) return Math.round(n/1000)+'k';
  if(n>=1000) return (Math.round(n/100)/10)+'k';
  return String(Math.round(n));
}
function ndWeekTierChartHtml(tierStats){
  if(!tierStats.length) return '<div class="nd-wk-empty">No tier data saved for this week.</div>';
  var W = Math.max(640, tierStats.length * 125 + 60), H = 225, padL = 48, padR = 16, padT = 22, padB = 34;
  var plotW = W - padL - padR, plotH = H - padT - padB;
  var rawMax = 0;
  tierStats.forEach(function(x){
    rawMax = Math.max(rawMax, x.rule||0, x.fvSet||0, x.fvSold||0, x.toast||0);
  });
  var stepBase = rawMax > 40000 ? 10000 : (rawMax > 10000 ? 5000 : 1000);
  var maxY = Math.max(2000, Math.ceil((rawMax * 1.15) / stepBase) * stepBase);
  var svg = '<svg class="nd-wk-svg" viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg">';
  for(var g=0; g<=4; g++){
    var val = (maxY / 4) * g;
    var y = padT + plotH - (plotH * g / 4);
    svg += '<line x1="'+padL+'" y1="'+y.toFixed(1)+'" x2="'+(W-padR)+'" y2="'+y.toFixed(1)+'" stroke="#e2e8f0" stroke-width="1"/>';
    svg += '<text x="'+(padL-6)+'" y="'+(y+3).toFixed(1)+'" text-anchor="end" font-size="10" fill="#64748b">$'+ndWeekFmtK(val)+'</text>';
  }
  var n = tierStats.length;
  var grpW = plotW / n;
  var barW = Math.min(20, Math.max(10, (grpW - 22) / 4));
  var gap = 3;
  var colors = ['#eab308','#3b82f6','#d97706','#16a34a'];
  tierStats.forEach(function(it, idx){
    var vals = [it.rule||0, it.fvSet||0, it.fvSold||0, it.toast||0];
    var cx = padL + grpW * idx + grpW / 2;
    var startX = cx - (barW * 4 + gap * 3) / 2;
    vals.forEach(function(v, bi){
      var bh = maxY > 0 ? Math.max(0, Math.min(plotH, (v / maxY) * plotH)) : 0;
      var bx = startX + bi * (barW + gap);
      var by = padT + plotH - bh;
      svg += '<rect x="'+bx.toFixed(1)+'" y="'+by.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+bh.toFixed(1)+'" rx="3" fill="'+colors[bi]+'"/>';
      if(v > 0){
        svg += '<text x="'+(bx+barW/2).toFixed(1)+'" y="'+(by-4).toFixed(1)+'" text-anchor="middle" font-size="8.5" font-weight="700" fill="#334155">$'+ndWeekFmtK(v)+'</text>';
      }
    });
    svg += '<text x="'+cx.toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0b2e40">'+ndEsc(it.tier)+'</text>';
  });
  svg += '</svg>';
  return '<div class="nd-wk-chart-wrap">'+svg+'</div>';
}

var _ndLastRows=[], _ndLastTiers=[];
function renderData(skipLoad){
  var host=document.getElementById('dataBody');
  if(!host) return;
  var sub=document.getElementById('pgSub');
  var venues=_ndAllVenues?((typeof listActiveVenues==='function')?listActiveVenues():[curV]):[curV];
  var yr=(_ndYear==null)?curYr:_ndYear;
  if(sub) sub.innerHTML='<span>DATA · '+(_ndAllVenues?'All locations':curV)+' · '+(yr==='all'?'All years':yr)+'</span>';
  var ctl=document.getElementById('dataCtl');
  if(ctl){
    var mOpts='<option value="all"'+(_ndMonth==='all'?' selected':'')+'>All months</option>';
    for(var i=1;i<=12;i++){ var mm=(i<10?'0':'')+i; mOpts+='<option value="'+mm+'"'+(_ndMonth===mm?' selected':'')+'>'+MN_FULL[i-1]+'</option>'; }
    var yOpts=['all',2024,2025,2026,2027].map(function(y){ return '<option value="'+y+'"'+(String(y)===String(yr)?' selected':'')+'>'+(y==='all'?'All years':y)+'</option>'; }).join('');
    ctl.innerHTML='<select onchange="ndSetYear(this.value)" title="Year">'+yOpts+'</select>'
      +'<select onchange="ndSetMonth(this.value)" title="Month">'+mOpts+'</select>'
      +'<label class="nd-chk"><input type="checkbox" '+(_ndAllVenues?'checked ':'')+'onchange="ndSetAll(this.checked)"> All locations</label>';
  }
  if(!window._fbDb){ host.innerHTML='<div class="empty">Waiting for the connection...</div>'; return; }
  var paint=function(maps){
    var rows=[];
    venues.forEach(function(v){ rows=rows.concat(ndRowsFor(v, maps[v]||{})); });
    rows.sort(function(a,b){ return a.date<b.date?1:(a.date>b.date?-1:(a.venue<b.venue?-1:1)); });
    var tiers=ndTierNames(rows);
    _ndLastRows=rows; _ndLastTiers=tiers;
    var colspan=10+tiers.length+4;

    /* Sub-module tabs: Summary (default) | Details */
    var h = '<div class="nd-subtabs">'
      + '<button type="button" class="nd-subtab'+(_ndTab==='summary'?' on':'')+'" onclick="ndSetTab(\'summary\')">Summary</button>'
      + '<button type="button" class="nd-subtab'+(_ndTab==='details'?' on':'')+'" onclick="ndSetTab(\'details\')">Details</button>'
      + '</div>';

    if(_ndTab==='summary'){
      /* Interactive Week Selector Summary + Average Per Tier Graph (Week 1 = first week of January) */
      var effYr = (yr && yr!=='all') ? +yr : +(ndToday().slice(0,4));
      if(_ndWeek==null){
        var recentD = (rows[0] && rows[0].date) ? rows[0].date : ndShift(ndToday(), -7);
        _ndWeek = ndWeekOfDate(recentD);
      }
      var wkRng = ndWeekRange(effYr, _ndWeek);
      var wkOpts = '';
      for(var w=1; w<=53; w++){
        var wr = ndWeekRange(effYr, w);
        wkOpts += '<option value="'+w+'"'+(_ndWeek===w?' selected':'')+'>Week '+w+' ('+wr.from.slice(5)+' \u2192 '+wr.to.slice(5)+')</option>';
      }
      var wkN = 0, wkFee=0, wkBsT=0, wkFvSet=0, wkFvSold=0, wkToast=0;
      var tAcc = {}, tOrder = [];
      venues.forEach(function(v){
        var mp=maps[v]||{};
        Object.keys(mp).forEach(function(k){
          var rec=mp[k]; if(!rec||!rec.date||rec.date<wkRng.from||rec.date>wkRng.to) return;
          var rObj=ndBuildRow({venue:v, date:rec.date, rec:rec});
          var fs=(typeof getFvRateSetup==='function')?getFvRateSetup(v, rec.date):null;
          var fvSet=(fs&&fs.totalSetup>0)?+fs.totalSetup:0;
          var fvSold=(rObj.fvPrice>0)?+rObj.fvPrice:0;
          var toastA=(rObj.bsA>0)?+rObj.bsA:0;
          var bsT=(rObj.bsT>0)?+rObj.bsT:0;
          var fee=(rObj.fee>0)?+rObj.fee:0;
          wkN++; wkFee+=fee; wkBsT+=bsT; wkFvSet+=fvSet; wkFvSold+=fvSold; wkToast+=toastA;

          /* Accumulate per-tier averages across the week's performances */
          var ruleBy = {};
          if(typeof calcTierPricesForShow==='function'){
            try{
              var priced = calcTierPricesForShow(v, rec.date, fee);
              ((priced&&priced.tiers)||[]).forEach(function(tp){
                var nm = String(tp.name||'').trim().toUpperCase();
                var pr = tp.suggested!=null ? +tp.suggested : (tp.minimum!=null ? +tp.minimum : 0);
                if(nm && pr>0) ruleBy[nm] = pr;
              });
            }catch(e){}
          }
          var setupTiers = (fs && fs.tiers) || {};
          var fvBy = rObj.fvTiers || {};
          var tsBy = rObj.tiers || {};
          var seen = {};
          function touchT(raw){
            var nm = String(raw||'').trim().toUpperCase();
            if(!nm || ndSkipTier(v, raw)) return;
            seen[nm] = 1;
            if(!tAcc[nm]){ tAcc[nm] = {ruleSum:0, ruleN:0, setSum:0, setN:0, fvP:0, fvT:0, tsS:0, tsT:0}; tOrder.push(nm); }
          }
          Object.keys(ruleBy).forEach(touchT);
          Object.keys(setupTiers).forEach(touchT);
          Object.keys(fvBy).forEach(touchT);
          Object.keys(tsBy).forEach(touchT);
          Object.keys(seen).forEach(function(nm){
            var a = tAcc[nm];
            var rPr = ruleBy[nm] || 0;
            if(!rPr) Object.keys(fvBy).forEach(function(fk){ if(fk.toUpperCase()===nm && fvBy[fk].min>0) rPr=+fvBy[fk].min; });
            if(rPr>0){ a.ruleSum+=rPr; a.ruleN++; }
            var sPr = 0;
            Object.keys(setupTiers).forEach(function(sk){ if(sk.toUpperCase()===nm && setupTiers[sk].price>0) sPr=+setupTiers[sk].price; });
            if(sPr>0){ a.setSum+=sPr; a.setN++; }
            Object.keys(fvBy).forEach(function(fk){
              if(fk.toUpperCase()===nm){ var f=fvBy[fk]||{}; if(+f.tables>0){ a.fvP+=(+f.price||0); a.fvT+=(+f.tables||0); } }
            });
            Object.keys(tsBy).forEach(function(tk){
              if(tk.toUpperCase()===nm){ var s=tsBy[tk]||{}; var st=+s.soldTables||+s.sold||0; if(st>0){ a.tsS+=(+s.totalSales||+s.sales||0); a.tsT+=st; } }
            });
          });
        });
      });

      var tierStats = tOrder.map(function(nm){
        var a = tAcc[nm];
        return {
          tier: nm,
          rule: a.ruleN ? a.ruleSum/a.ruleN : 0,
          fvSet: a.setN ? a.setSum/a.setN : 0,
          fvSold: a.fvT ? a.fvP/a.fvT : 0,
          toast: a.tsT ? a.tsS/a.tsT : 0,
          fvTables: a.fvT,
          toastTables: a.tsT
        };
      });
      var wkRoiT = wkFee>0 && wkBsT>0 ? (wkBsT/wkFee) : null;
      var wkFvRoi = wkFee>0 && wkFvSet>0 ? (wkFvSet/wkFee) : null;
      var wkActRoi = wkFee>0 && wkToast>0 ? (wkToast/wkFee) : null;

      h += '<div class="nd-wk-box">'
        +'<div class="nd-wk-hd">'
          +'<div class="nd-wk-title"><b>Weekly Average Per Tier</b><span>'+effYr+' \u00b7 '+wkN+' performance'+(wkN===1?'':'s')+'</span></div>'
          +'<div class="nd-wk-ctl">'
            +'<label style="font-size:11px;font-weight:700;color:#475569">Select Week</label>'
            +'<select onchange="ndSetWeek(this.value)">'+wkOpts+'</select>'
          +'</div>'
        +'</div>'
        +'<div class="nd-wk-kpis">'
          +'<div class="nd-wk-kpi"><span>DJ Fees</span><b>'+ndMoney(wkFee)+'</b></div>'
          +'<div class="nd-wk-kpi ylw"><span>ROI Tgt Set</span><b>'+ndMoney(wkBsT)+'</b><em>'+(wkRoiT?ndX(wkRoiT):'\u2014')+'</em></div>'
          +'<div class="nd-wk-kpi blu"><span>FourVenues Target</span><b>'+(wkFvSet>0?ndMoney(wkFvSet):'\u2014')+'</b><em>'+(wkFvRoi?ndX(wkFvRoi):'\u2014')+'</em></div>'
          +'<div class="nd-wk-kpi org"><span>FourVenues Sold</span><b>'+(wkFvSold>0?ndMoney(wkFvSold):'\u2014')+'</b></div>'
          +'<div class="nd-wk-kpi grn"><span>Toast Actual</span><b>'+(wkToast>0?ndMoney(wkToast):'\u2014')+'</b><em>'+(wkActRoi?ndX(wkActRoi):'\u2014')+'</em></div>'
        +'</div>'
        +'<div class="nd-wk-legend">'
          +'<span><i style="background:#eab308"></i>ROI Tgt Set (Avg / tbl)</span>'
          +'<span><i style="background:#3b82f6"></i>FourVenues Target (Avg / tbl)</span>'
          +'<span><i style="background:#d97706"></i>FourVenues Sold (Avg / tbl)</span>'
          +'<span><i style="background:#16a34a"></i>Toast Actual (Avg / tbl)</span>'
        +'</div>'
        +ndWeekTierChartHtml(tierStats);

      if(tierStats.length){
        h += '<table class="nd-wk-tbl"><thead><tr>'
          +'<th>Tier</th><th style="background:#fef9c3;color:#854d0e">ROI Tgt Avg</th><th>FV Target Avg</th><th>FV Sold Avg</th><th>Toast Actual Avg</th><th>Toast vs Target</th><th>Tables Sold</th>'
          +'</tr></thead><tbody>';
        tierStats.forEach(function(ts){
          var baseT = ts.fvSet || ts.rule || 0;
          var diff = (ts.toast>0 && baseT>0) ? (ts.toast - baseT) : null;
          var dCls = diff==null ? '' : (diff>=0 ? 'nd-c-ok' : 'nd-c-bad');
          h += '<tr>'
            +'<td><b>'+ndEsc(ts.tier)+'</b></td>'
            +'<td style="background:#fefce8">'+(ts.rule>0?ndMoney(ts.rule):'\u2014')+'</td>'
            +'<td>'+(ts.fvSet>0?ndMoney(ts.fvSet):'\u2014')+'</td>'
            +'<td>'+(ts.fvSold>0?ndMoney(ts.fvSold):'\u2014')+'</td>'
            +'<td><b>'+(ts.toast>0?ndMoney(ts.toast):'\u2014')+'</b></td>'
            +'<td class="'+dCls+'">'+(diff==null?'\u2014':((diff>=0?'+':'\u2212')+ndMoney(Math.abs(diff))))+'</td>'
            +'<td>'+(ts.toastTables||ts.fvTables||0)+'</td>'
            +'</tr>';
        });
        h += '</tbody></table>';
      }
      h += '</div>';
      host.innerHTML = h;
      return;
    }

    if(!rows.length){
      host.innerHTML=h+'<div class="empty">No nights for this selection.</div>';
      return;
    }
    h+='<div class="nd-note">Tier cells show <b>Set</b> (FourVenues / Rule min) \u00b7 <b>Sold</b> (FourVenues avg) \u00b7 <b>Toast</b> (actual avg) with green/red conditional formatting. Click any night for its per-table breakdown.</div>';
    h+='<div class="nd-wrap"><table class="nd-tbl">'+ndHeaderHtml(tiers)+'<tbody>';
    rows.forEach(function(r){ h+=ndRowHtml(r,tiers,colspan); });
    h+='</tbody></table></div>';
    host.innerHTML=h;
  };
  if(skipLoad){
    var cached={};
    venues.forEach(function(v){ cached[v]=(_ndCache[v]&&_ndCache[v].map)||{}; });
    paint(cached);
    return;
  }
  host.innerHTML='<div class="empty">Loading nights...</div>';
  if(typeof ndFreezeAll==='function') ndFreezeAll(false);
  Promise.all(venues.map(ndLoadVenue)).then(function(list){
    var maps={}; venues.forEach(function(v,i){ maps[v]=list[i]; });
    if(curView==='data') paint(maps);
  });
}
function ndExportCsv(){
  var rows=_ndLastRows||[], tiers=_ndLastTiers||[];
  var head=['Location','Date','DJ','DJ Cost','ROI Target','BS Target','BS Actual','ROI Actual','Result','Tables sold','Avg per table','Ticket sales'];
  tiers.forEach(function(t){ head.push(t+' sold'); head.push(t+' total'); head.push(t+' sales'); head.push(t+' avg'); head.push(t+' min'); head.push(t+' FV tables'); head.push(t+' FV $'); });
  head=head.concat(['FV tables','FV sold $','FV avg per table','First sold','Last sold','Days ahead','Below min']);
  var out=[head];
  rows.forEach(function(r){
    var line=[r.venue,r.date,r.dj,r.fee,ndRound(r.roiT,2),r.bsT,r.bsA,ndRound(r.roiA,2),r.beat==null?'':(r.beat?'Beat':'Miss'),r.tablesSold,ndRound(r.avgTable,0),r.tickets];
    tiers.forEach(function(t){
      var x=r.tiers[t]||{}, f=r.fvTiers[t]||{};
      line.push(x.soldTables!=null?x.soldTables:x.sold, x.totalTables!=null?x.totalTables:x.total, x.totalSales!=null?x.totalSales:x.sales, x.avgPerTable, x.minPerTable, f.tables, f.price);
    });
    line=line.concat([r.fvTables,r.fvPrice,ndRound(r.fvAvg,0),r.fv&&r.fv.firstSold||'',r.fv&&r.fv.lastSold||'',r.lead,r.fv?r.fvBelow:'']);
    out.push(line);
  });
  var csv=out.map(function(l){ return l.map(function(c){
    if(c==null) return '';
    var s=String(c);
    return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
  }).join(','); }).join('\r\n');
  var blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='RDG-DATA-'+(_ndAllVenues?'all-locations':String(curV).replace(/\s+/g,'-'))+'-'+ndToday()+'.csv';
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* Full per-table historical export (accessible from Settings) */
function ndExportFullTablesCsv(venueFilter, btn){
  var venues=(!venueFilter||venueFilter==='all')?['MILA Lounge','Casa Neos Lounge','Casa Neos Beach Club']:[venueFilter];
  var origTxt=btn?btn.textContent:'';
  if(btn){ btn.disabled=true; btn.textContent='Exporting\u2026'; }
  Promise.all([
    Promise.all(venues.map(ndLoadVenue)),
    fetch(ND_DB_URL+'/nightDetail.json').then(function(r){ return r.ok?r.json():{}; }).catch(function(){ return {}; })
  ]).then(function(res){
    var vMaps=res[0], allDet=res[1]||{};
    var head=['Location','Date','DJ Name','DJ Fees','ROI Tgt Set','Table','Tier','Status','FourVenues Target','FourVenues Sold','Sold On','Days Ahead','Toast Actual','Joined Tables'];
    var out=[head];
    venues.forEach(function(v, vi){
      var mp=vMaps[vi]||{};
      Object.keys(mp).sort().reverse().forEach(function(k){
        var rec=mp[k]; if(!rec||!rec.date) return;
        var row=ndBuildRow({venue:v, date:rec.date, rec:rec});
        var det=allDet[k]||{};
        var fvSetup=(typeof getFvRateSetup==='function')?getFvRateSetup(v, rec.date):null;
        var tt=(det.toast&&det.toast.tableTier)||{}, ts=(det.toast&&det.toast.tables)||{};
        var bookings=(det.fv&&det.fv.bookings)||[];
        var byTable={};
        /* Seed every table on the floor plan so unsold tables appear explicitly with $0. */
        if(typeof calcTierPricesForShow==='function'){
          try{
            var priced=calcTierPricesForShow(v, rec.date, row.fee);
            ((priced&&priced.tiers)||[]).forEach(function(tp){
              var tr=tp.name||'Other';
              if(ndSkipTier(v, tr)) return;
              var pr=tp.suggested!=null?+tp.suggested:(tp.minimum!=null?+tp.minimum:null);
              (Array.isArray(tp.tables)?tp.tables:[]).forEach(function(tbl){
                var sid=String(tbl).trim();
                if(sid && !byTable[sid]) byTable[sid]={t:sid, tier:tr, ruleMin:pr, toast:null, fv:null, created:'', joined:''};
              });
            });
          }catch(e){}
        }
        function ndNormTable(t){
          return String(t||'').trim().replace(/bis$/i,'').trim();
        }
        Object.keys(ts).forEach(function(t){
          if(ndSkipTier(v, tt[t]||'Other')) return;
          var nt=ndNormTable(t);
          var o=byTable[nt]||(byTable[nt]={t:nt, tier:tt[t]||'Other', ruleMin:null, toast:null, fv:null, created:'', joined:''});
          o.toast=(o.toast||0)+(+ts[t]||0);
          if(!o.tier || o.tier==='Other') o.tier=tt[t]||'Other';
        });
        /* Group countable FV bookings by ownerKey (or multi-space booking) so same-owner combos are always joined. */
        var countable=bookings.filter(function(b){ return b.status&&/accepted|not-?completed/i.test(String(b.status).replace(/_/g,'-')); });
        var ownerGroups={};
        countable.forEach(function(b){
          var gk=b.ownerKey?('o:'+b.ownerKey):('b:'+(b.id||''));
          if(!ownerGroups[gk]) ownerGroups[gk]={tables:[], fvTotal:0, bookings:[]};
          ownerGroups[gk].bookings.push(b);
          ownerGroups[gk].fvTotal+=(+b.price||0);
          (b.spaces||[]).forEach(function(s){ if(ownerGroups[gk].tables.indexOf(s)<0) ownerGroups[gk].tables.push(s); });
        });
        countable.forEach(function(b){
          var gk=b.ownerKey?('o:'+b.ownerKey):('b:'+(b.id||''));
          var grp=ownerGroups[gk];
          var joinedList=(b.joinedTables&&b.joinedTables.length>1)?b.joinedTables:((grp&&grp.tables.length>1)?grp.tables:null);
          var perTbl=(joinedList && grp && grp.tables.length>1)?(grp.fvTotal/grp.tables.length):(+b.perTable||0);
          (b.spaces||[]).forEach(function(s, i){
            var tr=(b.tiers&&b.tiers[i])||'Other';
            if(!byTable[s] && ndSkipTier(v, tr)) return;
            var o=byTable[s]||(byTable[s]={t:s, tier:tr, ruleMin:null, toast:null, fv:null, created:'', joined:''});
            o.fv=joinedList?perTbl:((o.fv||0)+perTbl);
            o.created=b.created||o.created||'';
            if(joinedList) o.joined=joinedList.join('+');
          });
        });
        ndApplyTableCombos(byTable, v);
        Object.keys(byTable).sort(function(a,b){ return String(a).localeCompare(String(b),undefined,{numeric:true}); }).forEach(function(t){
          var o=byTable[t];
          var setPr=null;
          if(fvSetup&&fvSetup.tiers){
            Object.keys(fvSetup.tiers).forEach(function(tk){ if(tk.toUpperCase()===String(o.tier).toUpperCase()) setPr=+fvSetup.tiers[tk].price; });
          }
          if(setPr==null) setPr=(o.ruleMin!=null?o.ruleMin:((row.tiers[o.tier]&&row.tiers[o.tier].minPerTable)||(row.fvTiers[o.tier]&&row.fvTiers[o.tier].min)||''));
          /* Combined rows (e.g. 401+402) carry the target of every table they cover. */
          if(o.span>1 && typeof setPr==='number' && isFinite(setPr)) setPr=setPr*o.span;
          var soldDate=o.created?String(o.created).slice(0,10):'';
          var lead='';
          if(soldDate && rec.date){
            var diffD=Math.round((new Date(rec.date+'T12:00:00Z')-new Date(soldDate+'T12:00:00Z'))/86400000);
            if(isFinite(diffD)) lead=diffD;
          }
          var hasFv=(o.fv!=null && o.fv>0);
          var hasToast=(o.toast!=null && o.toast>0);
          var st=o.joined?'Joined':(hasFv&&hasToast?'Sold':(hasToast?'Walk-in':(hasFv?'FV Only':'Unsold')));
          out.push([v, rec.date, row.dj||'', row.fee||0, row.bsT||'', o.t, o.tier, st, setPr, o.fv!=null?ndRound(o.fv,2):0, soldDate, lead, o.toast!=null?ndRound(o.toast,2):0, o.joined]);
        });
      });
    });
    var csv=out.map(function(l){ return l.map(function(c){
      if(c==null) return '';
      var s=String(c);
      return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
    }).join(','); }).join('\r\n');
    var blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});
    var a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='RDG-Historical-Tables-'+(venueFilter==='all'?'all-locations':String(venueFilter).replace(/\s+/g,'-'))+'-'+ndToday()+'.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }).finally(function(){
    if(btn){ btn.disabled=false; btn.textContent=origTxt||'Export Per-Table CSV'; }
  });
}
window.ndExportFullTablesCsv=ndExportFullTablesCsv;
