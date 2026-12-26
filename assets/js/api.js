/**
 * Compatibility bridge for Google Apps Script HTML-Service code.
 *
 * Existing application code can keep using:
 *   google.script.run
 *     .withSuccessHandler(fn)
 *     .withFailureHandler(fn)
 *     .serverFunction(arg1, arg2);
 *
 * On GitHub Pages this bridge converts the call to an HTTPS POST request
 * to the Apps Script Web App endpoint defined in config.js.
 */
(function () {
  'use strict';

  function getConfig() {
    return window.APP_CONFIG || {};
  }

  function getApiUrl() {
    const url = String(getConfig().API_URL || '').trim();
    if (!url || url.indexOf('PASTE_YOUR_APPS_SCRIPT') !== -1) {
      throw new Error('ยังไม่ได้ตั้งค่า Apps Script API URL ใน assets/js/config.js');
    }
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec(?:\?.*)?$/.test(url)) {
      console.warn('APP_CONFIG.API_URL ไม่ใช่รูปแบบ /exec ที่คาดไว้:', url);
    }
    return url;
  }

  function normalizeError(error) {
    if (error && typeof error === 'object' && error.message) return error;
    return new Error(typeof error === 'string' ? error : 'Unknown API error');
  }

  // Limit authenticated calls from a single page to reduce contention on the
  // central Portal ScriptLock. Public requests do not consume this queue.
  const pendingAuthCalls = [];
  let activeAuthCalls = 0;
  function pumpAuthCalls() {
    while(activeAuthCalls < 2 && pendingAuthCalls.length) {
      const task=pendingAuthCalls.shift();
      ++activeAuthCalls;
      Promise.resolve().then(task.run).then(task.resolve,task.reject).finally(()=>{
        --activeAuthCalls;
        pumpAuthCalls();
      });
    }
  }
  function queueAuthCall(run) {
    return new Promise((resolve,reject)=>{
      pendingAuthCalls.push({run,resolve,reject});pumpAuthCalls();
    });
  }
  function sessionChanged() {
    const e=new Error('Session changed');e.code='SESSION_CHANGED';return e;
  }
  const groupedReads=new Set(['getMyFiscalRegistration','getUserRegistrations','getMyMonthlyClaimStatuses','getMyMonthlyJobApplications']);
  let pendingReadBatch=null;
  function flushReadBatch(){
    const batch=pendingReadBatch;if(!batch)return;
    pendingReadBatch=null;clearTimeout(batch.timer);
    const calls=batch.calls;
    if(calls.length===1){
      const c=calls[0];queueAuthCall(()=>fetchApi(c.action,c.args,batch.token)).then(c.resolve,c.reject);return;
    }
    const items=calls.map(c=>({action:c.action,params:c.args.slice(1)}));
    queueAuthCall(()=>fetchApi('getStudentReadBundle',[batch.token,items],batch.token))
      .then(results=>{
        if(!Array.isArray(results)||results.length!==calls.length)throw new Error('ผลลัพธ์คำขอรวมไม่สมบูรณ์');
        calls.forEach((c,i)=>{
          const r=results[i];
          if(r&&r.ok===true)c.resolve(r.result);
          else{const e=new Error(r&&r.error&&r.error.message||'โหลดข้อมูลไม่สำเร็จ');if(r&&r.error&&r.error.code)e.code=r.error.code;c.reject(e);}
        });
      }).catch(error=>calls.forEach(c=>c.reject(error)));
  }
  function postToAppsScript(action,args,anonymous=false) {
    const authToken=anonymous?'':(sessionStorage.getItem('sessionToken')||'');
    args=Array.isArray(args)?args:[];
    if(authToken&&groupedReads.has(action)&&args[0]===authToken&&(action==='getUserRegistrations'?(args.length<=2&&(args.length===1||typeof args[1]==='string'&&args[1].length<=128)):args.length===1)){
      if(pendingReadBatch&&pendingReadBatch.token!==authToken)flushReadBatch();
      return new Promise((resolve,reject)=>{
        if(!pendingReadBatch)pendingReadBatch={token:authToken,calls:[],timer:setTimeout(flushReadBatch,8)};
        pendingReadBatch.calls.push({action,args,resolve,reject});
        if(pendingReadBatch.calls.length>=4)flushReadBatch();
      });
    }
    // Preserve request submission order around writes and session changes; never batch a mutation.
    if(authToken)flushReadBatch();
    const run=()=>fetchApi(action,args,authToken);
    return authToken?queueAuthCall(run):run();
  }
  async function fetchApi(action, args, authToken) {
    const config = getConfig();
    if(authToken&&sessionStorage.getItem('sessionToken')!==authToken)throw sessionChanged();
    let ownExpired=false;
    const controller = new AbortController();
    const timeoutMs = Number(config.REQUEST_TIMEOUT_MS || 120000);
    const timer = setTimeout(function () { controller.abort(); }, timeoutMs);
    try {
      const response = await fetch(getApiUrl(), {
        method:'POST',redirect:'follow',cache:'no-store',credentials:'omit',
        referrerPolicy:'no-referrer',
        headers:{'Content-Type':'text/plain;charset=utf-8'},
        body:JSON.stringify({action:String(action),args:Array.isArray(args)?args:[],authToken:authToken}),
        signal:controller.signal
      });
      if(authToken&&sessionStorage.getItem('sessionToken')!==authToken)throw sessionChanged();
      if(!response.ok)throw new Error('API HTTP '+response.status);
      const raw=await response.text();
      if(authToken&&sessionStorage.getItem('sessionToken')!==authToken)throw sessionChanged();
      let payload;
      try{payload=JSON.parse(raw);}catch(_){throw new Error('API ตอบกลับมาไม่ใช่ JSON กรุณาลองใหม่');}
      if(!payload||payload.ok!==true){
        const message=payload&&payload.error&&payload.error.message?payload.error.message:'Apps Script API returned an error';
        const err=new Error(message);
        if(payload&&payload.error&&payload.error.name)err.name=payload.error.name;
        if(payload&&payload.error&&payload.error.code)err.code=payload.error.code;
        // Never let an old request (or an anonymous request) clear a newly
        // issued session. Temporary central failures also preserve the token.
        if(authToken&&/^(Unauthorized|Session Expired):/i.test(message)&&sessionStorage.getItem('sessionToken')===authToken){
          ownExpired=true;
          try{
            sessionStorage.removeItem('sessionToken');sessionStorage.removeItem('currentUser');
            if(localStorage.getItem('sessionToken')===authToken){localStorage.removeItem('sessionToken');localStorage.removeItem('currentUser');}
          }catch(_){}
          const app=typeof document!=='undefined'?document.getElementById('appLayout'):null;
          if(app&&app.style.display!=='none'){
            if(typeof window.hideLoading==='function')window.hideLoading();
            if(typeof window.showAlert==='function')window.showAlert('เซสชันหรือสิทธิ์การใช้งานไม่พร้อม กรุณาเปิด A1 จาก S-MIS PORTAL ใหม่','warning');
          }
        }
        throw err;
      }
      if(config.DEBUG_API&&!['downloadAnnualWorkHistory','ssoLogin'].includes(action))console.debug('[GAS API]',action,'success',payload.timing||{});
      return payload.result;
    }catch(e){
      // Stale success/error callbacks should never affect the new session.
      // A true expiration clears our own token above, and retains its error.
      if(authToken&&!ownExpired&&sessionStorage.getItem('sessionToken')!==authToken)throw sessionChanged();
      throw e;
    }finally{clearTimeout(timer);}
  }
  let lastTempNotice=0;
  function notifyDefaultTemporary(error){
    if(error.code!=='PORTAL_TEMPORARY'&&!/^Temporary Unavailable:/i.test(String(error.message||'')))return;
    if(typeof window.hideLoading==='function')window.hideLoading();
    if(Date.now()-lastTempNotice<8000)return;
    lastTempNotice=Date.now();
    if(typeof window.showAlert==='function')window.showAlert('ระบบตรวจสอบสิทธิ์กลางไม่พร้อมชั่วคราว กรุณาลองเปิดเมนูนี้ใหม่','warning');
  }

  function createRunner(successHandler, failureHandler) {
    return new Proxy({}, {
      get: function (_target, property) {
        // Avoid accidental Promise/thenable detection.
        if (property === 'then') return undefined;

        if (property === 'withSuccessHandler') {
          return function (handler) {
            return createRunner(handler, failureHandler);
          };
        }

        if (property === 'withFailureHandler') {
          return function (handler) {
            return createRunner(successHandler, handler);
          };
        }

        return function () {
          const args = Array.prototype.slice.call(arguments);
          postToAppsScript(String(property), args)
            .then(function (result) {
              if (typeof successHandler === 'function') successHandler(result);
            })
            .catch(function (error) {
              const normalized = normalizeError(error);
              if(normalized.code==='SESSION_CHANGED')return;
              if (typeof failureHandler === 'function') {
                failureHandler(normalized);
              } else {
                console.error('[Apps Script API]', property, normalized);
                notifyDefaultTemporary(normalized);
              }
            });
        };
      }
    });
  }

  window.GAS_API = Object.freeze({
    call: (action,args)=>postToAppsScript(action,args),
    publicAnnouncements: ()=>postToAppsScript('getActiveAnnouncements',['student'],true),
    getUrl: getApiUrl
  });

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null);
})();
