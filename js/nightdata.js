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

function ndHeaderHtml(tiers, showTix){
  var h='<thead><tr>'
    +'<th class="nd-sticky nd-c1">Date</th><th class="nd-sticky nd-c2">DJ</th>'
    +'<th>DJ Cost</th><th>ROI Target</th><th>BS Target</th><th>BS Actual</th><th>ROI Actual</th><th>Result</th>'
    +'<th>Tables sold</th><th>Avg / table</th>'+(showTix?'<th>Ticket sales</th>':'');
  tiers.forEach(function(t){ h+='<th class="nd-tier">'+ndEsc(t)+'</th>'; });
  h+='<th class="nd-fvh">FV tables</th><th class="nd-fvh">FV sold $</th><th class="nd-fvh">FV avg / table</th><th class="nd-fvh">First sold</th><th class="nd-fvh">Days ahead</th><th class="nd-fvh">Below min</th>';
  h+='</tr></thead>';
  return h;
}
function ndTierCell(row, t){
  var x=row.tiers[t], f=row.fvTiers[t];
  if(!x&&!f) return '<td class="nd-tier nd-nil">-</td>';
  var h='<td class="nd-tier">';
  if(x){
    var sold=+x.soldTables||+x.sold||0, tot=+x.totalTables||+x.total||0;
    h+='<b>'+sold+'/'+tot+'</b>';
    var sales=+x.totalSales||+x.sales||0;
    if(sales>0) h+='<span>'+ndMoney(sales)+' · avg '+ndMoney(+x.avgPerTable||0)+'</span>';
    if(x.minPerTable) h+='<span class="nd-min">min '+ndMoney(+x.minPerTable)+'</span>';
  }
  if(f){
    h+='<span class="nd-fv">FV '+(+f.tables||0)+' @ '+ndMoney((+f.tables>0)?(+f.price/+f.tables):0)+(f.below?' · '+f.below+' below min':'')+(f.comp?' · '+f.comp+' comp':'')+'</span>';
  }
  return h+'</td>';
}
function ndRowHtml(row, tiers, colspan, showTix){
  var cls=(typeof perfTone==='function')?perfTone(row.bsA,row.bsT,row.fee,row.roiA,row.roiT):'';
  var st=(typeof toneStyle==='function')?toneStyle(cls):'';
  var h='<tr class="nd-row'+(_ndOpen[row.key]?' open':'')+'" onclick="ndToggle(\''+row.key+'\')">';
  h+='<td class="nd-sticky nd-c1">'+ndDay(row.date)+'</td>';
  h+='<td class="nd-sticky nd-c2"><b>'+ndEsc(row.dj||'-')+'</b>'+(_ndAllVenues?'<span class="nd-sub">'+ndEsc(row.venue)+'</span>':'')+'</td>';
  h+='<td>'+ndMoney(row.fee)+'</td>';
  h+='<td title="'+(row.targetSaved?'Saved target':'Locked target')+'">'+ndX(row.roiT)+(row.targetSaved?'<i class="nd-lock" title="Saved"></i>':'')+'</td>';
  h+='<td>'+ndMoney(row.bsT)+'</td>';
  h+='<td style="'+st+'"><b>'+ndMoney(row.bsA)+'</b></td>';
  h+='<td style="'+st+'"><b>'+ndX(row.roiA)+'</b></td>';
  h+='<td>'+(row.beat==null?'-':'<span class="pill '+(row.beat?'p-beat':'p-miss')+'">'+(row.beat?'Beat':'Miss')+'</span>')+'</td>';
  h+='<td>'+(row.tablesSold!=null?'<b>'+row.tablesSold+'</b>':'<span class="nd-nil">-</span>')+'</td>';
  h+='<td>'+ndMoney(row.avgTable)+'</td>';
  if(showTix) h+='<td>'+(row.tickets==null?'<span class="nd-nil">-</span>':(row.tickets>0?ndMoney(row.tickets):'$0'))+'</td>';
  tiers.forEach(function(t){ h+=ndTierCell(row,t); });
  h+='<td class="nd-fvc">'+(row.fvTables!=null?row.fvTables:'-')+'</td>';
  h+='<td class="nd-fvc">'+ndMoney(row.fvPrice)+'</td>';
  h+='<td class="nd-fvc">'+ndMoney(row.fvAvg)+'</td>';
  h+='<td class="nd-fvc">'+(row.fv&&row.fv.firstSold?ndStamp(row.fv.firstSold):'-')+'</td>';
  h+='<td class="nd-fvc">'+(row.lead!=null?row.lead:'-')+'</td>';
  h+='<td class="nd-fvc">'+(row.fv?(row.fvBelow||0):'-')+'</td>';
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
  Object.keys(ts).forEach(function(t){ if(ndSkipTier(row.venue, tt[t]||'Other')) return; byTable[t]={t:t, tier:tt[t]||'Other', toast:+ts[t]}; });
  bookings.forEach(function(b){
    if(!(b.status&&/accepted|not-?completed/i.test(String(b.status).replace(/_/g,'-')))) return;
    (b.spaces||[]).forEach(function(s,i){
      if(!byTable[s] && ndSkipTier(row.venue, (b.tiers&&b.tiers[i])||'Other')) return;
      var o=byTable[s]||(byTable[s]={t:s, tier:(b.tiers&&b.tiers[i])||'Other', toast:null});
      o.fv=(o.fv||0)+(+b.perTable||0); o.created=b.created||o.created||null; o.channel=b.channel||'';
      if(b.joinedTables && b.joinedTables.length>1) o.joinedTables=b.joinedTables;
    });
  });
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
function ndSetYear(v){ _ndYear=(v==='all')?'all':+v; renderData(); }
function ndSetAll(on){ _ndAllVenues=!!on; renderData(); }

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
      +'<label class="nd-chk"><input type="checkbox" '+(_ndAllVenues?'checked ':'')+'onchange="ndSetAll(this.checked)"> All locations</label>'
      +'<button type="button" class="btn-sw" onclick="ndExportCsv()">Download CSV</button>';
  }
  if(!window._fbDb){ host.innerHTML='<div class="empty">Waiting for the connection...</div>'; return; }
  var paint=function(maps){
    var rows=[];
    venues.forEach(function(v){ rows=rows.concat(ndRowsFor(v, maps[v]||{})); });
    rows.sort(function(a,b){ return a.date<b.date?1:(a.date>b.date?-1:(a.venue<b.venue?-1:1)); });
    var tiers=ndTierNames(rows);
    _ndLastRows=rows; _ndLastTiers=tiers;
    var showTix=rows.some(function(r){ return r.tickets!=null; });
    var tixTot=rows.reduce(function(s,r){ return s+(r.tickets||0); },0);
    var colspan=10+(showTix?1:0)+tiers.length+6;
    var nights=rows.length, withBs=rows.filter(function(r){ return r.bsA!=null; });
    var totBs=withBs.reduce(function(s,r){ return s+r.bsA; },0);
    var totFee=withBs.reduce(function(s,r){ return s+(r.fee||0); },0);
    var tSold=rows.reduce(function(s,r){ return s+(r.tablesSold||0); },0);
    var tRows=rows.filter(function(r){ return r.tablesSold!=null; });
    var tNights=tRows.length;
    var tBs=tRows.reduce(function(s,r){ return s+(r.bsA||0); },0);
    var beats=rows.filter(function(r){ return r.beat===true; }).length, meas=rows.filter(function(r){ return r.beat!=null; }).length;
    var saved=rows.filter(function(r){ return r.targetSaved; }).length;
    var h='<div class="nd-cards">'
      +'<div class="nd-card"><b>'+nights+'</b><span>Nights</span></div>'
      +'<div class="nd-card"><b>'+ndMoney(totBs)+'</b><span>BS Actual</span></div>'
      +'<div class="nd-card"><b>'+(totFee>0?ndX(totBs/totFee):'-')+'</b><span>ROI Actual</span></div>'
      +'<div class="nd-card"><b>'+(meas?beats+'/'+meas:'-')+'</b><span>Beat</span></div>'
      +'<div class="nd-card"><b>'+(tNights?Math.round(tSold/tNights*10)/10:'-')+'</b><span>Tables sold / night</span></div>'
      +'<div class="nd-card"><b>'+(tSold>0?ndMoney(tBs/tSold):'-')+'</b><span>Avg per table</span></div>'
      +'<div class="nd-card"><b>'+saved+'/'+nights+'</b><span>Targets saved</span></div>'
      +(showTix?'<div class="nd-card"><b>'+(tixTot>0?ndMoney(tixTot):'$0')+'</b><span>Ticket sales</span></div>':'')
      +'</div>';
    if(!rows.length){
      host.innerHTML=h+'<div class="empty">No nights for this selection.</div>';
      return;
    }
    h+='<div class="nd-note">ROI Target and BS Target are saved the night they are played and do not change with Venue ROI Rules. Only floor-plan tables are counted (no Cabana, Deck, Booths, Seating or bar tables). BS Actual is still the full night total. FourVenues columns show what each table sold for and when it was sold. Click a night for its table list.</div>';
    h+='<div class="nd-wrap"><table class="nd-tbl">'+ndHeaderHtml(tiers,showTix)+'<tbody>';
    rows.forEach(function(r){ h+=ndRowHtml(r,tiers,colspan,showTix); });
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
