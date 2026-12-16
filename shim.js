/* NYE 2027 — Supabase connector. Replaces the Claude runtime (db / user / downloads) so the page runs as a normal website. */
(function(){
  var URL_='https://drnnjvqobaufnamowpcw.supabase.co/rest/v1/rpc/', KEY='sb_publishable_FI7ZzY6kxApRITA5s2FTOg_flY4xSst';
  var pass=null, role=null, sid='';
  try{ sid=sessionStorage.getItem('nye_sid')||''; if(!sid){sid=Math.random().toString(36).slice(2,10); sessionStorage.setItem('nye_sid',sid);} }catch(e){ sid=Math.random().toString(36).slice(2,10); }
  function err(code,msg){var e=new Error(msg||code); e.code=code; return e;}
  async function rpc(fn,args){
    var r; try{ r=await fetch(URL_+fn,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(args)}); }
    catch(e){ throw err('unavailable','network'); }
    var t=await r.text(), j=null; try{j=t?JSON.parse(t):null;}catch(e){}
    if(!r.ok){ var m=(j&&(j.message||j.hint))||t; throw err(/not_granted/.test(m)?'not_granted':/invalid_argument/.test(m)?'invalid_argument':'unavailable',m); }
    return j;
  }
  var listeners={}, last={}, timer=null;
  async function refresh(c){
    var rows=await rpc('nye_list',{p:pass,c:c}); var sig=JSON.stringify(rows);
    if(sig===last[c]) return; last[c]=sig;
    var snap={docs:rows.map(function(r){return {id:r.id,version:r.version,exists:true,data:function(){return r.data;}};})};
    (listeners[c]||[]).forEach(function(l){ try{l.cb(snap);}catch(e){console.error(e);} });
  }
  function tick(){ if(document.hidden) return; Object.keys(listeners).forEach(function(c){ refresh(c).catch(function(e){ (listeners[c]||[]).forEach(function(l){ if(l.er) l.er(e); }); }); }); }
  function ensureTimer(){ if(!timer) timer=setInterval(tick,2500); document.addEventListener('visibilitychange',function(){ if(!document.hidden) tick(); }); }
  function split(path){ var i=path.indexOf('/'); return [path.slice(0,i),path.slice(i+1)]; }
  var db={
    doc:function(path){ var cd=split(path), c=cd[0], d=cd[1];
      return {
        get:async function(){ var r=await rpc('nye_get',{p:pass,c:c,d:d}); return {id:d,exists:!!r,data:function(){return r?r.data:undefined;}}; },
        set:async function(v){ await rpc('nye_write',{p:pass,c:c,d:d,mode:'set',v:v}); if(path==='meta/counter') await rpc('nye_acquire',{p:pass,k:path,holder:sid,ttl_ms:1}).catch(function(){}); refresh(c).catch(function(){}); },
        update:async function(v){ await rpc('nye_write',{p:pass,c:c,d:d,mode:'update',v:v}); refresh(c).catch(function(){}); },
        delete:async function(){ await rpc('nye_write',{p:pass,c:c,d:d,mode:'delete',v:{}}); refresh(c).catch(function(){}); },
        acquire:async function(o){ var ok=await rpc('nye_acquire',{p:pass,k:path,holder:(o&&o.holder)||sid,ttl_ms:(o&&o.ttlMs)||6000}); return {acquired:!!ok}; }
      };
    },
    collection:function(c){
      return {
        onSnapshot:function(cb,er){ (listeners[c]=listeners[c]||[]).push({cb:cb,er:er}); ensureTimer(); last[c]=null; refresh(c).catch(function(e){ if(er) er(e); }); return function(){ listeners[c]=(listeners[c]||[]).filter(function(l){return l.cb!==cb;}); }; },
        add:async function(v){ var id=Array.from(crypto.getRandomValues(new Uint8Array(10))).map(function(b){return b.toString(36).padStart(2,'0');}).join('').slice(0,20); await rpc('nye_write',{p:pass,c:c,d:id,mode:'set',v:v}); refresh(c).catch(function(){}); return {id:id}; }
      };
    }
  };
  var user={
    id:async function(){ return role+'-'+sid; },
    can:async function(){ return true; },
    canEdit:async function(){ return role==='admin'; },
    profiles:async function(ids){ var o={}; (ids||[]).forEach(function(i){ o[i]={name:/^admin/.test(i)?'ผู้ดูแล':'ทีมงาน'}; }); return o; }
  };
  var downloads={ save:async function(o){ var a=document.createElement('a'); var u=URL.createObjectURL(o.data); a.href=u; a.download=o.filename; document.body.appendChild(a); a.click(); setTimeout(function(){a.remove(); URL.revokeObjectURL(u);},1500); return {status:'saved'}; } };

  // ---- passcode gate ----
  function gate(){
    return new Promise(function(resolve){
      var saved=null; try{saved=sessionStorage.getItem('nye_pass');}catch(e){}
      async function tryLogin(p){ var r=await rpc('nye_login',{p:p}); return r; }
      async function ok(p,r){ pass=p; role=r; try{sessionStorage.setItem('nye_pass',p);}catch(e){} var g=document.getElementById('nyeGate'); if(g) g.remove(); resolve(); }
      function show(){
        var g=document.createElement('div'); g.id='nyeGate';
        g.style.cssText='position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:#0e1624;font-family:"IBM Plex Sans Thai",system-ui,sans-serif';
        g.innerHTML='<form style="background:#fff;border-radius:14px;padding:28px 24px;width:100%;max-width:360px;box-shadow:0 10px 40px rgba(0,0,0,.4)"><div style="font:700 20px \'Chakra Petch\',sans-serif;color:#15202c">NYE 2027 Reservation</div><div style="color:#5b6878;font-size:14px;margin:4px 0 18px">Thavorn Beach Village · สำหรับทีมงาน</div><label style="font-size:13px;color:#5b6878" for="nyePw">รหัสผ่าน</label><input id="nyePw" type="password" autocomplete="current-password" style="width:100%;box-sizing:border-box;margin:6px 0 12px;padding:12px;border:1px solid #d9dfe6;border-radius:8px;font-size:16px"><button style="width:100%;padding:12px;border:0;border-radius:8px;background:#b8892c;color:#fff;font:600 16px \'IBM Plex Sans Thai\',sans-serif;cursor:pointer">เข้าสู่ระบบ</button><div id="nyeMsg" style="color:#c0392b;font-size:14px;min-height:20px;margin-top:10px" role="alert"></div></form>';
        document.body.appendChild(g);
        var f=g.querySelector('form'), pw=g.querySelector('#nyePw'), msg=g.querySelector('#nyeMsg'); pw.focus();
        f.onsubmit=async function(e){ e.preventDefault(); msg.textContent='กำลังตรวจสอบ…'; try{ var r=await tryLogin(pw.value); if(r) ok(pw.value,r); else {msg.textContent='รหัสผ่านไม่ถูกต้อง'; pw.select();} }catch(x){ msg.textContent='เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง'; } };
      }
      if(saved){ tryLogin(saved).then(function(r){ if(r) ok(saved,r); else show(); }).catch(show); } else show();
    });
  }
  window.claude={ use:async function(name){ await (window.__nyeGate||(window.__nyeGate=gate())); return name==='db'?db:name==='user'?user:name==='downloads'?downloads:null; } };
})();
