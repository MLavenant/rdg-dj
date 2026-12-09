/* Inbox: @mentions in notes and comments.
   Type @christophe (first name, full name without spaces, or the part before the @ of the email)
   in a show note, VIP comment, accounting note or Resident DJ comment. The tagged person gets a
   message in their Inbox with a red count until they open it. Messages stay as history.
   Stored in Firebase at rdg/inbox/<email key>/<id>. */

var _inboxItems=[];
var _inboxEmail='';
var _inboxRef=null;
var _inboxLoaded=false;
var _inboxKnown={};

function inboxKeyFor(email){
  return (typeof signInKey==='function')?signInKey(email):String(email||'').toLowerCase().replace(/[^a-z0-9]/g,'_');
}
function inboxMyEmail(){
  return (typeof signInCurrentEmail==='function')?signInCurrentEmail():'';
}
function inboxAlnum(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,''); }

/* @christophe -> christophe@rivieradininggroup.com (or '' when nobody matches). */
function inboxResolve(token){
  token=String(token||'').toLowerCase().replace(/[._-]+$/,'');
  if(!token) return '';
  var people=(typeof signInPeople==='function')?signInPeople():[];
  var flat=inboxAlnum(token), i, p, local, full, first;
  for(i=0;i<people.length;i++){
    p=people[i]; local=String(p.email||'').split('@')[0].toLowerCase();
    if(token===local) return p.email;
  }
  for(i=0;i<people.length;i++){
    p=people[i]; full=inboxAlnum(p.name);
    if(flat && flat===full) return p.email;
  }
  var hits=[];
  for(i=0;i<people.length;i++){
    p=people[i]; first=inboxAlnum(String(p.name||'').split(/\s+/)[0]);
    if(flat && flat===first) hits.push(p.email);
  }
  return hits.length===1?hits[0]:'';
}
function inboxMentionedEmails(text){
  var out=[], seen={}, re=/@([A-Za-z][A-Za-z0-9._-]*)/g, m;
  text=String(text||'');
  while((m=re.exec(text))){
    var email=inboxResolve(m[1]);
    if(email && !seen[email]){ seen[email]=1; out.push(email); }
  }
  return out;
}
function inboxAuthorName(){
  var email=inboxMyEmail();
  var name=(typeof signInName==='function')?signInName(email):'';
  if(!name){ try{ name=localStorage.getItem('rdg_presence_name')||''; }catch(e){} }
  return String(name||email||'Someone').trim()||'Someone';
}

/* Call after a note or comment is saved. Only people newly tagged since the previous text get a message. */
function inboxNotify(prevText, nextText, ctx){
  try{
    if(!window._fbDb || !nextText) return;
    var me=inboxMyEmail();
    var before={};
    inboxMentionedEmails(prevText).forEach(function(e){ before[e]=1; });
    var text=String(nextText).trim();
    inboxMentionedEmails(text).forEach(function(email){
      if(before[email] || email===me) return;
      var rec={
        fromName:inboxAuthorName(), fromEmail:me||'', at:new Date().toISOString(),
        kind:(ctx&&ctx.kind)||'Note', view:(ctx&&ctx.view)||'calendar',
        venue:(ctx&&ctx.venue)||'', date:(ctx&&ctx.date)||'', dj:(ctx&&ctx.dj)||'',
        text:text.slice(0,700), read:false
      };
      window._fbDb.ref('rdg/inbox/'+inboxKeyFor(email)).push(rec);
    });
  }catch(e){}
}

/* A name or fee changed on a night that was already Finance Approved and DJ-status Confirmed.
   Jessica AND all Owners get a message with who changed it, when, the reason, and any notes. */
var INBOX_APPROVED_CHANGE_TO='jessica@rivieradininggroup.com';
function inboxFlagApprovedChange(ch){
  try{
    if(!window._fbDb || !ch) return;
    var me=String(inboxMyEmail()||'').toLowerCase();
    var who=inboxAuthorName();
    var recipients={}, list=[];
    function addRec(email){
      email=String(email||'').trim().toLowerCase();
      if(!email || recipients[email]) return;
      recipients[email]=1;
      list.push(email);
    }
    addRec(INBOX_APPROVED_CHANGE_TO);
    if(ch.locked && typeof signInPeople==='function'){
      signInPeople().forEach(function(p){
        if(!p||!p.email) return;
        var role=(typeof signInRole==='function')?signInRole(p.email):p.role;
        if(role==='owner') addRec(p.email);
      });
    }
    var detail=(ch.field||'Change')+': '+String(ch.from||'Not set')+' \u2192 '+String(ch.to||'Not set');
    if(ch.reason) detail+=' | Reason: '+String(ch.reason).trim();
    if(ch.note) detail+=' | Note: '+String(ch.note).trim();
    var whyTag=ch.locked&&ch.past?'Past performance (Finance Approved & Confirmed)'
      :(ch.locked?'Finance Approved & Confirmed':'Past performance');
    detail+='. '+whyTag+'. Changed '+new Date().toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+'.';
    var rec={
      fromName:who, fromEmail:me||'', at:new Date().toISOString(),
      kind:'Modifications', alert:true, field:ch.field||'',
      reason:ch.reason?String(ch.reason).trim():'', note:ch.note?String(ch.note).trim():'',
      view:'calendar', venue:ch.venue||'', date:ch.date||'', dj:ch.dj||'',
      from:String(ch.from==null?'':ch.from), to:String(ch.to==null?'':ch.to),
      text:detail, read:false
    };
    list.forEach(function(email){
      if(me && email===me && email!==INBOX_APPROVED_CHANGE_TO) return;
      window._fbDb.ref('rdg/inbox/'+inboxKeyFor(email)).push(rec);
    });
  }catch(e){}
}
window.inboxFlagApprovedChange=inboxFlagApprovedChange;
var INBOX_SPECIAL_PERF_TO='alexandra@rivieradininggroup.com';
function inboxFlagSpecialPerfChange(ch){
  try{
    if(!window._fbDb || !ch) return;
    var me=String(inboxMyEmail()||'').toLowerCase();
    var who=inboxAuthorName();
    var affected=[];
    if(ch.specials && ch.specials.length) affected.push('Special ROI rule: '+ch.specials.join(', '));
    if(ch.floors && ch.floors.length) affected.push('Special floor plan: '+ch.floors.join(', '));
    var detail='DJ Fee changed ('+String(ch.from||'Not set')+' \u2192 '+String(ch.to||'Not set')+') on '+(ch.date||'')
      +(ch.venue?' at '+ch.venue:'')+(ch.dj?' ('+ch.dj+')':'')+'.';
    if(ch.reason) detail+=' Reason: '+String(ch.reason).trim()+'.';
    if(ch.note) detail+=' Note: '+String(ch.note).trim()+'.';
    if(affected.length) detail+=' Removed '+affected.join(' & ')+' — reverted to standard ROI rules.';
    var rec={
      fromName:who, fromEmail:me||'', at:new Date().toISOString(),
      kind:'CHANGE OF SPECIAL PERFORMANCE', alert:true, field:'Fee',
      reason:ch.reason?String(ch.reason).trim():'', note:ch.note?String(ch.note).trim():'',
      view:'roirules', venue:ch.venue||'', date:ch.date||'', dj:ch.dj||'',
      from:String(ch.from==null?'':ch.from), to:String(ch.to==null?'':ch.to),
      text:detail, read:false
    };
    window._fbDb.ref('rdg/inbox/'+inboxKeyFor(INBOX_SPECIAL_PERF_TO)).push(rec);
  }catch(e){}
}
window.inboxFlagSpecialPerfChange=inboxFlagSpecialPerfChange;
function inboxFlagFutureNameChange(ch){
  try{
    if(!window._fbDb || !ch) return;
    var me=String(inboxMyEmail()||'').toLowerCase();
    var who=inboxAuthorName();
    var detail='Future performance DJ Name changed ('+String(ch.from||'Not set')+' \u2192 '+String(ch.to||'Not set')+') on '+(ch.date||'')
      +(ch.venue?' at '+ch.venue:'')+'.';
    if(ch.reason) detail+=' Reason: '+String(ch.reason).trim()+'.';
    if(ch.note) detail+=' Note: '+String(ch.note).trim()+'.';
    var rec={
      fromName:who, fromEmail:me||'', at:new Date().toISOString(),
      kind:'Modifications', alert:true, field:'DJ name',
      reason:ch.reason?String(ch.reason).trim():'', note:ch.note?String(ch.note).trim():'',
      view:'calendar', venue:ch.venue||'', date:ch.date||'', dj:ch.dj||String(ch.to||''),
      from:String(ch.from==null?'':ch.from), to:String(ch.to==null?'':ch.to),
      text:detail, read:false
    };
    window._fbDb.ref('rdg/inbox/'+inboxKeyFor(INBOX_SPECIAL_PERF_TO)).push(rec);
  }catch(e){}
}
window.inboxFlagFutureNameChange=inboxFlagFutureNameChange;
function inboxUnreadCount(){
  var n=0; _inboxItems.forEach(function(m){ if(!m.read) n++; }); return n;
}
function inboxBadgeHtml(){
  var n=inboxUnreadCount();
  return '<span class="sb-badge sb-badge-inbox"'+(n?'':' style="display:none"')+'>'+(n>99?'99+':n)+'</span>';
}
function inboxPaintBadge(){
  var n=inboxUnreadCount();
  document.querySelectorAll('.sb-badge-inbox').forEach(function(el){
    el.textContent=n>99?'99+':String(n);
    el.style.display=n?'':'none';
  });
}

function inboxStart(){
  var email=inboxMyEmail();
  if(!email || !window._fbDb) return;
  if(_inboxRef && _inboxEmail===email) return;
  if(_inboxRef){ try{ _inboxRef.off(); }catch(e){} }
  _inboxEmail=email; _inboxItems=[]; _inboxLoaded=false; _inboxKnown={};
  _inboxRef=window._fbDb.ref('rdg/inbox/'+inboxKeyFor(email));
  _inboxRef.limitToLast(500).on('value', function(snap){
    var val=snap.val()||{}, list=[];
    Object.keys(val).forEach(function(id){
      var m=val[id];
      if(m && typeof m==='object') list.push(Object.assign({id:id}, m, {read:!!m.read}));
    });
    list.sort(function(a,b){ return a.at<b.at?1:(a.at>b.at?-1:0); });
    /* A message that arrives while you are in the app pops up. Click it to open the page you were tagged on. */
    var fresh=[];
    if(_inboxLoaded) list.forEach(function(m){ if(!m.read && !_inboxKnown[m.id]) fresh.push(m); });
    list.forEach(function(m){ _inboxKnown[m.id]=1; });
    _inboxItems=list; _inboxLoaded=true;
    if(fresh.length) inboxToast(fresh[0], fresh.length);
    inboxPaintBadge();
    if(typeof curView!=='undefined' && curView==='inbox') renderInbox();
  });
}
setInterval(inboxStart, 1500);

function inboxSetRead(id, read){
  if(!_inboxRef) return;
  _inboxItems.forEach(function(m){ if(m.id===id) m.read=!!read; });
  try{
    _inboxRef.child(id).update({read:!!read, readAt:read?new Date().toISOString():null});
  }catch(e){}
  inboxPaintBadge();
}
function inboxMarkAllRead(){
  _inboxItems.forEach(function(m){ if(!m.read) inboxSetRead(m.id, true); });
  renderInbox();
}

function inboxWhen(iso){
  var d=new Date(iso);
  if(isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
}
function inboxDateLabel(ds){
  if(!ds) return '';
  try{
    var d=new Date(String(ds).slice(0,10)+'T12:00:00');
    return d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
  }catch(e){ return ds; }
}
/* Wrap real @tags in a filled, underlined chip. Input is already HTML-escaped. */
function inboxTagify(escHtml){
  return String(escHtml==null?'':escHtml).replace(/@([A-Za-z][A-Za-z0-9._-]*)/g, function(all, tok){
    return inboxResolve(tok)?'<span class="ib-tag">'+all+'</span>':all;
  });
}
function inboxTextHtml(text){
  return inboxTagify(_escHtml(text));
}
function inboxSummarySentence(m){
  var who=_escHtml(m.fromName||'Someone');
  var when=inboxWhen(m.at);
  var dt=inboxDateLabel(m.date);
  var loc=m.venue?_escHtml(m.venue):'';
  var onWhat=[dt, loc].filter(Boolean).join(' at ');
  if(m._parts && m._parts.length){
    var bits=m._parts.map(function(p){
      return '<u>'+_escHtml(p.field||'Change')+'</u> ('+_escHtml(p.from||'Not set')+' \u2192 '+_escHtml(p.to||'Not set')+')';
    });
    var s='<b>'+who+'</b> changed '+bits.join(' and ')+(onWhat?' on '+onWhat:'')+'.';
    if(m.reason) s+=' Reason: '+_escHtml(m.reason)+'.';
    if(m.note) s+=' Note: '+_escHtml(m.note)+'.';
    return s+(when?' <span class="ib-when-in">('+_escHtml(when)+')</span>':'');
  }
  if(m.alert && m.field && (m.from||m.to)){
    var s2='<b>'+who+'</b> changed <u>'+_escHtml(m.field)+'</u> ('+_escHtml(m.from||'Not set')+' \u2192 '+_escHtml(m.to||'Not set')+')'+(onWhat?' on '+onWhat:'')+'.';
    if(m.reason) s2+=' Reason: '+_escHtml(m.reason)+'.';
    if(m.note) s2+=' Note: '+_escHtml(m.note)+'.';
    return s2+(when?' <span class="ib-when-in">('+_escHtml(when)+')</span>':'');
  }
  var txt=String(m.text||'').trim();
  if(String(m.kind||'')==='Finance question'){
    return '<b>'+who+'</b> asked about '+(m.dj?_escHtml(m.dj):'a booking')+(onWhat?' ('+onWhat+')':'')+(txt?': '+inboxTextHtml(txt):'.')+(when?' <span class="ib-when-in">('+_escHtml(when)+')</span>':'');
  }
  if(txt){
    return '<b>'+who+'</b>'+(onWhat?' ('+onWhat+(m.dj?' \u00b7 '+_escHtml(m.dj):'')+')':'')+': '+inboxTextHtml(txt)+(when?' <span class="ib-when-in">('+_escHtml(when)+')</span>':'');
  }
  return '<b>'+who+'</b> left a note'+(onWhat?' on '+onWhat:'')+'.'+(when?' <span class="ib-when-in">('+_escHtml(when)+')</span>':'');
}
function inboxMergeSameMinute(items){
  var out=[], byKey={};
  (items||[]).forEach(function(m){
    var minKey=String(m.at||'').slice(0,16);
    var canMerge=!!(m.alert && minKey && m.date);
    var key=canMerge?(inboxLocationOf(m)+'|'+inboxCategory(m)+'|'+m.date+'|'+(m.fromName||'')+'|'+minKey):null;
    if(key && byKey[key]){
      var g=byKey[key];
      g._mergedIds.push(m.id);
      if(!m.read) g.read=false;
      if(m.field && !g._parts.some(function(p){ return p.field===m.field; })){
        g._parts.push({field:m.field, from:m.from, to:m.to});
      }
      if(!g.reason && m.reason) g.reason=m.reason;
      if(!g.note && m.note) g.note=m.note;
      return;
    }
    var clone=Object.assign({}, m, {_mergedIds:[m.id]});
    if(m.alert && m.field && (m.from||m.to)) clone._parts=[{field:m.field, from:m.from, to:m.to}];
    if(key) byKey[key]=clone;
    out.push(clone);
  });
  return out;
}
function inboxItemHtml(m){
  var ids=(m._mergedIds&&m._mergedIds.length)?m._mergedIds.join(','):m.id;
  return '<div class="ib-item'+(m.read?'':' ib-unread')+'" data-id="'+_escHtml(m.id)+'" data-ids="'+_escHtml(ids)+'">'
    +'<span class="ib-dot"></span>'
    +'<div class="ib-main">'
      +'<div class="ib-line">'+inboxSummarySentence(m)+'</div>'
      +(m.read&&m.readAt?'<div class="ib-when">read '+_escHtml(inboxWhen(m.readAt))+'</div>':'')
    +'</div>'
    +'<div class="ib-acts">'
      +'<button type="button" class="ib-open" data-act="open">Open</button>'
      +'<button type="button" class="ib-toggle" data-act="toggle">'+(m.read?'Mark unread':'Mark read')+'</button>'
    +'</div>'
  +'</div>';
}
/* Where you were tagged. Messages are grouped by this so the Inbox reads by topic, not as one long list. */
var INBOX_CAT_ORDER=['Modifications','CHANGE OF SPECIAL PERFORMANCE','Finance questions','Guest DJ notes','VIP comments','Resident DJ tracker','Accounting notes'];
var _inboxCat='all';
var _inboxFold={};
function inboxCategory(m){
  var k=String((m&&m.kind)||'').trim();
  if(k==='CHANGE OF SPECIAL PERFORMANCE') return 'CHANGE OF SPECIAL PERFORMANCE';
  if(k==='Finance question') return 'Finance questions';
  if(k==='Modifications' || k==='Approved show changed' || (m && m.alert)) return 'Modifications';
  if(/^Resident DJ/i.test(k)) return 'Resident DJ tracker';
  if(/^Guest DJ/i.test(k)) return 'Guest DJ notes';
  if(/^VIP/i.test(k)) return 'VIP comments';
  if(/^Accounting/i.test(k)) return 'Accounting notes';
  if(!k || /^note$/i.test(k)) return 'Other notes';
  return k;
}
var _inboxLoc='all';
var INBOX_LOC_ORDER=['MILA Lounge','Casa Neos Lounge','Casa Neos Beach Club','General'];
function inboxLocationOf(m){
  var v=String((m&&m.venue)||'').trim();
  return v||'General';
}
function inboxLocationGroups(items){
  var map={}, groups=[];
  (items||[]).forEach(function(m){
    var loc=inboxLocationOf(m);
    if(!map[loc]){ map[loc]={name:loc, items:[], unread:0}; groups.push(map[loc]); }
    map[loc].items.push(m);
    if(!m.read) map[loc].unread++;
  });
  groups.sort(function(a,b){
    var ia=INBOX_LOC_ORDER.indexOf(a.name), ib=INBOX_LOC_ORDER.indexOf(b.name);
    if(ia<0) ia=99; if(ib<0) ib=99;
    return ia-ib || (a.name<b.name?-1:1);
  });
  return groups;
}
function inboxCategoryGroups(items){
  var map={}, groups=[];
  (items||_inboxItems).forEach(function(m){
    var c=inboxCategory(m);
    if(!map[c]){ map[c]={name:c, items:[], unread:0}; groups.push(map[c]); }
    map[c].items.push(m);
    if(!m.read) map[c].unread++;
  });
  groups.sort(function(a,b){
    var ia=INBOX_CAT_ORDER.indexOf(a.name), ib=INBOX_CAT_ORDER.indexOf(b.name);
    if(ia<0) ia=99; if(ib<0) ib=99;
    return ia-ib || (a.name<b.name?-1:1);
  });
  return groups;
}
function inboxCategoriesHtml(){
  var locGroups=inboxLocationGroups(_inboxItems);
  if(_inboxLoc!=='all' && !locGroups.some(function(g){ return g.name===_inboxLoc; })) _inboxLoc='all';
  var h='<div class="ib-locs">';
  h+='<button type="button" class="ib-cat'+(_inboxLoc==='all'?' on':'')+'" data-act="loc" data-loc="all">All locations <span>'+_inboxItems.length+'</span></button>';
  locGroups.forEach(function(lg){
    h+='<button type="button" class="ib-cat'+(_inboxLoc===lg.name?' on':'')+'" data-act="loc" data-loc="'+_escHtml(lg.name)+'">'+_escHtml(lg.name)
      +' <span>'+lg.items.length+'</span>'+(lg.unread?'<i class="ib-cat-dot" title="'+lg.unread+' unread"></i>':'')+'</button>';
  });
  h+='</div>';

  var scoped=_inboxLoc==='all'?_inboxItems:_inboxItems.filter(function(m){ return inboxLocationOf(m)===_inboxLoc; });
  var allCatGroups=inboxCategoryGroups(scoped);
  if(_inboxCat!=='all' && !allCatGroups.some(function(g){ return g.name===_inboxCat; })) _inboxCat='all';
  h+='<div class="ib-cats">';
  h+='<button type="button" class="ib-cat'+(_inboxCat==='all'?' on':'')+'" data-act="cat" data-cat="all">All types <span>'+scoped.length+'</span></button>';
  allCatGroups.forEach(function(g){
    h+='<button type="button" class="ib-cat'+(_inboxCat===g.name?' on':'')+'" data-act="cat" data-cat="'+_escHtml(g.name)+'">'+_escHtml(g.name)
      +' <span>'+g.items.length+'</span>'+(g.unread?'<i class="ib-cat-dot" title="'+g.unread+' unread"></i>':'')+'</button>';
  });
  h+='</div>';

  var shownLocs=_inboxLoc==='all'?locGroups:locGroups.filter(function(lg){ return lg.name===_inboxLoc; });
  shownLocs.forEach(function(lg){
    var locItems=_inboxCat==='all'?lg.items:lg.items.filter(function(m){ return inboxCategory(m)===_inboxCat; });
    if(!locItems.length) return;
    var locUnread=locItems.filter(function(m){ return !m.read; }).length;
    h+='<div class="ib-loc-sec">'
      +'<div class="ib-loc-hd"><b>'+_escHtml(lg.name)+'</b>'
      +'<span class="ib-hint">'+locItems.length+' message'+(locItems.length===1?'':'s')+(locUnread?' &middot; <em class="ib-unread-n">'+locUnread+' unread</em>':'')+'</span></div>';
    var groups=inboxCategoryGroups(locItems);
    groups.forEach(function(g){
      var fkey=lg.name+'::'+g.name;
      var folded=!!_inboxFold[fkey];
      h+='<div class="ib-group">'
        +'<div class="ib-group-hd"><button type="button" class="ib-fold" data-act="fold" data-cat="'+_escHtml(fkey)+'" aria-expanded="'+(folded?'false':'true')+'">'
          +'<span class="ib-caret">'+(folded?'&#9656;':'&#9662;')+'</span><b>'+_escHtml(g.name)+'</b>'
          +'<span class="ib-hint">'+g.items.length+' message'+(g.items.length===1?'':'s')+(g.unread?' &middot; <em class="ib-unread-n">'+g.unread+' unread</em>':'')+'</span></button>'
          +(g.unread?'<button type="button" class="ib-markall ib-markcat" data-act="catread" data-loc="'+_escHtml(lg.name)+'" data-cat="'+_escHtml(g.name)+'">Mark read</button>':'')
        +'</div>'
        +(folded?'':'<div class="ib-list">'+inboxMergeSameMinute(g.items).map(inboxItemHtml).join('')+'</div>')
      +'</div>';
    });
    h+='</div>';
  });
  return h;
}
function renderInbox(){
  var el=document.getElementById('inboxBody');
  if(!el) return;
  var n=inboxUnreadCount();
  var sub=document.getElementById('pgSub');
  if(sub) sub.innerHTML='<span>Inbox</span>';
  var h='<div class="ib-head"><div><b>'+(n?n+' unread':'All read')+'</b> <span class="ib-hint">'+_inboxItems.length+' message'+(_inboxItems.length===1?'':'s')+' kept</span></div>'
    +(n?'<button type="button" class="ib-markall" data-act="markall">Mark all as read</button>':'')+'</div>';
  if(!inboxMyEmail()){
    h+='<div class="bsl-empty">Sign in to see your messages.</div>';
  } else if(!_inboxLoaded){
    h+='<div class="bsl-empty">Loading…</div>';
  } else if(!_inboxItems.length){
    h+='<div class="bsl-empty">No messages yet. When someone writes @'+_escHtml((inboxAuthorName()||'you').split(/\s+/)[0].toLowerCase())+' in a note or comment, it shows up here.</div>';
  } else {
    h+=inboxCategoriesHtml();
  }
  el.innerHTML=h;
  if(!el._ibBound){
    el._ibBound=true;
    el.addEventListener('click', function(e){
      var btn=e.target.closest?e.target.closest('[data-act]'):null;
      var item=e.target.closest?e.target.closest('.ib-item'):null;
      if(btn && btn.getAttribute('data-act')==='markall'){ inboxMarkAllRead(); return; }
      if(btn && btn.getAttribute('data-act')==='loc'){ _inboxLoc=btn.getAttribute('data-loc')||'all'; renderInbox(); return; }
      if(btn && btn.getAttribute('data-act')==='cat'){ _inboxCat=btn.getAttribute('data-cat')||'all'; renderInbox(); return; }
      if(btn && btn.getAttribute('data-act')==='fold'){
        var fk=btn.getAttribute('data-cat'); _inboxFold[fk]=!_inboxFold[fk]; renderInbox(); return;
      }
      if(btn && btn.getAttribute('data-act')==='catread'){
        var ck=btn.getAttribute('data-cat');
        var lk=btn.getAttribute('data-loc');
        _inboxItems.forEach(function(m){ if(!m.read && inboxCategory(m)===ck && (!lk || inboxLocationOf(m)===lk)) inboxSetRead(m.id, true); });
        renderInbox(); return;
      }
      if(!item) return;
      var id=item.getAttribute('data-id');
      var ids=String(item.getAttribute('data-ids')||id).split(',').filter(Boolean);
      var act=btn?btn.getAttribute('data-act'):'open';
      if(act==='toggle'){
        var cur=_inboxItems.filter(function(m){ return m.id===id; })[0];
        var nextRead=!(cur&&cur.read);
        ids.forEach(function(mid){ inboxSetRead(mid, nextRead); });
        renderInbox();
        return;
      }
      ids.forEach(function(mid){ if(mid!==id) inboxSetRead(mid, true); });
      inboxOpen(id);
    });
  }
}

/* Opening a message marks it read, then jumps to where it was written: the same page, location, month,
   and the exact night, which pulses so it is easy to find. */
function inboxOpen(id){
  var m=_inboxItems.filter(function(x){ return x.id===id; })[0];
  if(!m) return;
  inboxSetRead(id, true);
  inboxCloseToast();
  var view=m.view||'calendar';
  try{
    var fi=(m.date && typeof fiscalInfoForDate==='function')?fiscalInfoForDate(m.date):null;
    if(m.venue) curV=m.venue;
    if(fi){ curYr=fi.year; curM=fi.monthIndex; }
    /* The Resident DJ and Accounting pages keep their own location and month, so set those too. */
    if(view==='resident'){
      if(m.venue && typeof RESIDENT_VENUES!=='undefined' && RESIDENT_VENUES.indexOf(m.venue)>=0) resVenue=m.venue;
      if(fi){ resYear=fi.year; resMonth=fi.monthIndex; }
    }
    if(view==='accounting'){
      if(m.venue) curAcctV=m.venue;
      if(typeof acctSubTab!=='undefined') acctSubTab='guest';
      if(fi) acctM=fi.monthIndex;
    }
    if(typeof buildVenTabs==='function') buildVenTabs();
    if(typeof buildYrPills==='function') buildYrPills();
    if(typeof updateTopbarLogo==='function') updateTopbarLogo(curV);
    setView(view);
    inboxLandOn(m, view);
  }catch(e){ renderInbox(); }
}
/* Scroll to the night the message is about and pulse it. The page can take a moment to paint, so retry briefly. */
function inboxLandOn(m, view){
  var ds=String(m.date||'').slice(0,10);
  if(!ds) return;
  var sel=view==='resident'?'#residentBody tr[data-ds="'+ds+'"]'
    :view==='accounting'?'#acctBody td[data-ds="'+ds+'"]'
    :'#calBody tr[data-cal-ds="'+ds+'"]';
  var tries=0;
  (function look(){
    var nodes=Array.prototype.slice.call(document.querySelectorAll(sel));
    if(nodes.length){
      var rows=nodes.map(function(n){ return n.closest?n.closest('tr'):n; }).filter(function(r,i,a){ return r && a.indexOf(r)===i; });
      var dj=String(m.dj||'').toLowerCase();
      var row=(dj && rows.filter(function(r){ return String(r.textContent||'').toLowerCase().indexOf(dj)>=0; })[0])||rows[0];
      try{ row.scrollIntoView({block:'center'}); }catch(eS){}
      row.classList.add('ib-landed');
      setTimeout(function(){ row.classList.remove('ib-landed'); }, 3200);
      return;
    }
    if(++tries<14) setTimeout(look, 150);
  })();
}

/* Pop-up for a message that just arrived. */
function inboxCloseToast(){
  var t=document.getElementById('ibToast');
  if(t && t.parentNode) t.parentNode.removeChild(t);
  if(window._ibToastTimer){ clearTimeout(window._ibToastTimer); window._ibToastTimer=null; }
}
function inboxToast(m, count){
  try{
    if(document.body.classList.contains('session-locked')) return;
    inboxCloseToast();
    var t=document.createElement('div');
    t.id='ibToast';
    t.className='ib-toast';
    t.setAttribute('role','button');
    var where=[m.venue, inboxDateLabel(m.date)].filter(Boolean).map(_escHtml).join(' &middot; ');
    t.innerHTML='<div style="flex:1;min-width:0"><b>'+_escHtml(m.fromName||'Someone')+'</b>'+(m.alert?' changed a confirmed show':' tagged you')+(count>1?' <span style="color:#94a3b8">(+'+(count-1)+' more)</span>':'')
      +(where?'<span class="ib-toast-q">'+where+'</span>':'')
      +'<span class="ib-toast-q">'+inboxTextHtml(String(m.text||'').slice(0,140))+'</span>'
      +'<span class="ib-toast-go">Click to open &rarr;</span></div>'
      +'<button type="button" class="ib-toast-x" aria-label="Dismiss">&times;</button>';
    t.addEventListener('click', function(e){
      if(e.target.closest && e.target.closest('.ib-toast-x')){ inboxCloseToast(); return; }
      inboxOpen(m.id);
    });
    document.body.appendChild(t);
    window._ibToastTimer=setTimeout(inboxCloseToast, 15000);
  }catch(e){}
}


/* ---- @ suggestions: type @ in any note or comment box to pick a person ---- */
/* The tag is the first name (@greg). If two people share a first name, or the first name is a single letter, it falls back to the email name. */
function inboxHandle(p){
  var people=(typeof signInPeople==='function')?signInPeople():[];
  var first=inboxAlnum(String(p.name||'').split(/\s+/)[0]);
  var same=people.filter(function(x){ return inboxAlnum(String(x.name||'').split(/\s+/)[0])===first; }).length;
  if(first.length>=2 && same===1) return first;
  return String(p.email||'').split('@')[0].toLowerCase();
}
var _mnPop=null, _mnTarget=null, _mnList=[], _mnIdx=0, _mnStart=-1;
function mnHide(){
  if(_mnPop) _mnPop.style.display='none';
  _mnTarget=null; _mnList=[]; _mnStart=-1;
}
function mnMatches(q){
  q=String(q||'').toLowerCase();
  var me=inboxMyEmail();
  var people=(typeof signInPeople==='function')?signInPeople():[];
  return people.filter(function(p){
    if(p.email===me) return false;
    if(!q) return true;
    var name=String(p.name||'').toLowerCase();
    var local=String(p.email||'').split('@')[0].toLowerCase();
    if(local.indexOf(q)===0 || inboxAlnum(name).indexOf(inboxAlnum(q))===0) return true;
    return name.split(/\s+/).some(function(w){ return w.replace(/[^a-z0-9]/g,'').indexOf(inboxAlnum(q))===0 && inboxAlnum(q); });
  }).slice(0,8);
}
function mnPaint(){
  if(!_mnPop){
    _mnPop=document.createElement('div');
    _mnPop.id='mentionPop';
    _mnPop.className='mn-pop';
    /* Keep the click inside the popup: it must not reach "click outside closes" handlers (comment boxes, menus). */
    _mnPop.addEventListener('mousedown', function(e){
      e.preventDefault();
      e.stopPropagation();
      var it=e.target.closest?e.target.closest('.mn-item'):null;
      if(it) mnPick(+it.getAttribute('data-i'));
    });
    _mnPop.addEventListener('click', function(e){ e.stopPropagation(); });
    _mnPop.addEventListener('mouseup', function(e){ e.stopPropagation(); });
    document.body.appendChild(_mnPop);
  }
  _mnPop.innerHTML=_mnList.map(function(p,i){
    return '<div class="mn-item'+(i===_mnIdx?' on':'')+'" data-i="'+i+'"><b>'+_escHtml(p.name)+'</b>'
      +'<span>@'+_escHtml(inboxHandle(p))+'</span></div>';
  }).join('');
  var r=_mnTarget.getBoundingClientRect();
  var w=Math.max(200, Math.min(300, r.width));
  _mnPop.style.display='block';
  _mnPop.style.width=w+'px';
  var h=_mnPop.offsetHeight;
  var top=r.bottom+4;
  if(top+h>window.innerHeight-8) top=Math.max(8, r.top-h-4);
  _mnPop.style.left=Math.max(8, Math.min(window.innerWidth-w-8, r.left))+'px';
  _mnPop.style.top=top+'px';
}
function mnPick(i){
  var ta=_mnTarget, p=_mnList[i];
  if(!ta || !p) return;
  var caret=ta.selectionStart;
  var before=ta.value.slice(0,_mnStart), after=ta.value.slice(caret);
  var tag='@'+inboxHandle(p)+' ';
  ta.value=before+tag+after;
  var pos=(before+tag).length;
  ta.setSelectionRange(pos,pos);
  mnHide();
  ta.dispatchEvent(new Event('input',{bubbles:true}));
  ta.focus();
}
document.addEventListener('input', function(e){
  var ta=e.target;
  if(!ta || ta.tagName!=='TEXTAREA') return;
  var caret=ta.selectionStart;
  var m=/(^|[\s(])@([A-Za-z0-9._-]*)$/.exec(ta.value.slice(0,caret));
  if(!m){ if(_mnTarget===ta) mnHide(); return; }
  var list=mnMatches(m[2]);
  if(!list.length){ mnHide(); return; }
  _mnTarget=ta; _mnList=list; _mnIdx=0; _mnStart=caret-m[2].length-1;
  mnPaint();
}, true);
document.addEventListener('keydown', function(e){
  if(!_mnTarget || e.target!==_mnTarget || !_mnPop || _mnPop.style.display==='none') return;
  if(e.key==='ArrowDown'){ _mnIdx=(_mnIdx+1)%_mnList.length; mnPaint(); }
  else if(e.key==='ArrowUp'){ _mnIdx=(_mnIdx-1+_mnList.length)%_mnList.length; mnPaint(); }
  else if(e.key==='Enter' || e.key==='Tab'){ mnPick(_mnIdx); }
  else if(e.key==='Escape'){ mnHide(); }
  else return;
  e.preventDefault(); e.stopPropagation();
}, true);
document.addEventListener('focusout', function(e){ if(e.target===_mnTarget) setTimeout(mnHide, 120); }, true);
window.addEventListener('scroll', function(){ if(_mnTarget) mnHide(); }, true);