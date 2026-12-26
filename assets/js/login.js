(function () {
  'use strict';

  let appBootPromise = null;

  const APP_DEPENDENCIES = [
    'https://cdn.jsdelivr.net/npm/chart.js',
    'https://unpkg.com/pdf-lib/dist/pdf-lib.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
  ];

  const APP_SCRIPTS = [
    './assets/js/core.js?v=20261226-performance',
    './assets/js/users.js?v=20261226-performance',
    './assets/js/budget.js',
    './assets/js/disbursement.js?v=20261208-report-fast-v1&report=20261220-v2',
    './assets/js/timekeeping.js?v=20261202-transfer-schedule-v2&report=20261220-v3',
    './assets/js/analytics-docs.js?v=20261204-payment-correction-group-v3&report=20261220-v2',
    './assets/js/audit-print.js?v=20261202-getcontext-fix&report=20261220-v2',
    './assets/js/auth-pdf.js?v=20261226-sso-stability1',
    './assets/js/history.js',
    './assets/js/checkin.js?report=20261220-v2',
    './assets/js/otp-admin.js',
    './assets/js/router.js',
    './assets/js/fiscal-reports.js?report=20261220-v2',
    './assets/js/report-center.js?v=20261226-annual-work-history'
  ];

  function showLoadingLocal() {
    const el = document.getElementById('customLoader');
    if (el) el.style.display = 'flex';
  }

  function hideLoadingLocal() {
    const el = document.getElementById('customLoader');
    if (el) el.style.display = 'none';
  }

  function alertLocal(message, type) {
    type = type || 'success';
    if (!window.Swal) {
      window.alert(String(message || ''));
      return;
    }
    if (type === 'success') {
      Swal.fire({ icon: 'success', title: 'สำเร็จ', text: message, confirmButtonText: 'ตกลง' });
    } else if (type === 'warning') {
      Swal.fire({ icon: 'warning', title: 'แจ้งเตือน', text: message, confirmButtonText: 'ตกลง' });
    } else {
      Swal.fire({ icon: 'error', title: 'แจ้งเตือน', text: message, confirmButtonText: 'ตกลง' });
    }
  }

  function showAuthSection(sectionId) {
    document.querySelectorAll('#authLayout .section').forEach(function (section) {
      section.classList.remove('active');
      section.style.display = 'none';
    });
    const target = document.getElementById(sectionId);
    if (target) {
      target.classList.add('active');
      target.style.display = '';
    }
    const auth = document.getElementById('authLayout');
    if (auth) auth.style.display = 'block';
    window.scrollTo(0, 0);
  }

  window.showSection = function (sectionId) {
     
    if (!document.getElementById('appLayout')) {
      showAuthSection(sectionId);
      return;
    }
     
    showAuthSection(sectionId);
  };

  window.togglePassword = function (inputId, iconElement) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      if (iconElement) iconElement.innerText = 'visibility';
    } else {
      input.type = 'password';
      if (iconElement) iconElement.innerText = 'visibility_off';
    }
  };

   
  window.showLoading = showLoadingLocal;
  window.hideLoading = hideLoadingLocal;
  window.showAlert = alertLocal;

  function apiCall(action) {
    const args = Array.prototype.slice.call(arguments, 1);
    if (!window.GAS_API || typeof window.GAS_API.call !== 'function') {
      return Promise.reject(new Error('ไม่พบตัวเชื่อมต่อ API'));
    }
    return window.GAS_API.call(action, args);
  }

  const scriptPromises=Object.create(null);
  function loadScript(src) {
    if(scriptPromises[src])return scriptPromises[src];
    scriptPromises[src]=new Promise(function (resolve, reject) {
      if (document.querySelector('script[data-ubu-src="' + src.replace(/"/g, '') + '"]')) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.dataset.ubuSrc = src;
      script.onload = resolve;
      script.onerror = function () { script.remove(); reject(new Error('โหลดไฟล์ไม่สำเร็จ: ' + src)); };
      document.head.appendChild(script);
    }).catch(error=>{delete scriptPromises[src];throw error;});
    return scriptPromises[src];
  }

  // Backward-compatible shared loader used by analytics-docs.js, audit-print.js and auth-pdf.js.
  // V35 preloads these libraries at application startup; this helper confirms readiness and
  // provides a retryable fallback when a library is not present.
  const OPTIONAL_LIBRARIES = Object.freeze({
    chart: {
      url: 'https://cdn.jsdelivr.net/npm/chart.js',
      ready: function () { return typeof window.Chart === 'function'; }
    },
    pdfLib: {
      url: 'https://unpkg.com/pdf-lib/dist/pdf-lib.min.js',
      ready: function () { return !!(window.PDFLib && window.PDFLib.PDFDocument); }
    },
    pdfJs: {
      url: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
      ready: function () { return !!window.pdfjsLib; }
    }
  });
  const optionalLibraryPromises = Object.create(null);

  window.ensureUbuLibrary = function (name) {
    const spec = OPTIONAL_LIBRARIES[name];
    if (!spec) return Promise.reject(new Error('ไม่พบไลบรารีที่ร้องขอ: ' + name));
    if (spec.ready()) return Promise.resolve();

    if (!optionalLibraryPromises[name]) {
      optionalLibraryPromises[name] = loadScript(spec.url).then(function () {
        if (!spec.ready()) throw new Error('โหลดไลบรารี ' + name + ' ไม่สมบูรณ์');
        if (name === 'pdfJs' && window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
      }).catch(function (error) {
        delete optionalLibraryPromises[name];
        throw error;
      });
    }
    return optionalLibraryPromises[name];
  };

  async function loadProtectedApplication(ssoShell) {
    if (appBootPromise) return appBootPromise;

    appBootPromise = (async function () {
      const token = sessionStorage.getItem('sessionToken');
      const userRaw = sessionStorage.getItem('currentUser');
      if (!token || !userRaw) throw new Error('Unauthorized: กรุณาเข้าสู่ระบบ');

      showLoadingLocal();
      const shell = typeof ssoShell==='string'&&ssoShell.indexOf('id="appLayout"')!==-1?ssoShell:await apiCall('getProtectedAppShell');
      if (typeof shell !== 'string' || shell.indexOf('id="appLayout"') === -1) {
        throw new Error('ไม่สามารถโหลดหน้าระบบได้');
      }

      const mount = document.getElementById('protectedAppMount');
      mount.innerHTML = shell;

       
      await Promise.all(APP_DEPENDENCIES.map(loadScript));
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }

       
       
      await Promise.all(APP_SCRIPTS.map(loadScript));

      window.__UBU_APP_MODULES_READY__ = true;
      if (typeof window.__UBU_RUN_CORE_INIT__ !== 'function') {
        throw new Error('ไม่พบตัวเริ่มต้นระบบหลังเข้าสู่ระบบ');
      }

       
      const auth = document.getElementById('authLayout');
      if (auth) auth.style.display = 'none';
      const app = document.getElementById('appLayout');
      if (app) app.style.display = 'flex';

      window.__UBU_RUN_CORE_INIT__();
      hideLoadingLocal();

       
      try {
        const user = JSON.parse(sessionStorage.getItem('currentUser') || 'null');
        if (user && ['admin', 'staff', 'executive'].includes(String(user.role || '').toLowerCase()) && typeof window.showSecurityNotice === 'function') {
          window.showSecurityNotice(function () {});
        }
        if (typeof window.trackUserAction === 'function') {
          window.trackUserAction('Login', 'เข้าสู่ระบบสำเร็จ');
        }
      } catch (_) {}

      return true;
    })().catch(function (error) {
      appBootPromise = null;
      hideLoadingLocal();
      throw error;
    });

    return appBootPromise;
  }

  window.loadProtectedApplication = loadProtectedApplication;

  async function finalizeLogin(res) {
    if (!res || !res.user || !res.token) {
      throw new Error('ข้อมูล Session ไม่สมบูรณ์');
    }
    sessionStorage.setItem('currentUser', JSON.stringify(res.user));
    sessionStorage.setItem('sessionToken', res.token);
    sessionStorage.removeItem('tempLoginId');
    if(res.annualRenewalRequired && res.user.role === 'user') {
      try {
        // Use the fiscal year reported by the server, never the browser clock.
        const status = await apiCall('getMyFiscalRegistration');
        if (!status || status.success !== true) {
          throw new Error(status && status.message || 'ตรวจสอบการลงทะเบียนประจำปีไม่สำเร็จ');
        }
        const year = Number(status.year || status.activeYear || status.fiscalYear);
        if (!Number.isInteger(year) || year < 2500) {
          throw new Error('ระบบไม่สามารถระบุปีงบประมาณ กรุณาติดต่อเจ้าหน้าที่');
        }
        if (!status.eligible) {
          throw new Error('ไม่มีรายชื่อผู้มีสิทธิ์ลงทะเบียนประจำปีงบประมาณ ' + year);
        }
        if (!status.registered) {
          const answer = await Swal.fire({
            title: 'ยืนยันลงทะเบียนประจำปีงบประมาณ ' + year,
            text: 'ท่านมีบัญชีเดิม กรุณายืนยันลงทะเบียนในปีปัจจุบันก่อนเข้าใช้งาน',
            icon: 'question', showCancelButton: true,
            confirmButtonText: 'ยืนยันลงทะเบียน', cancelButtonText: 'ยกเลิก'
          });
          if (!answer.isConfirmed) {
            sessionStorage.removeItem('sessionToken');
            sessionStorage.removeItem('currentUser');
            showAuthSection('loginSection');
            return;
          }
          const renew = await apiCall('registerMyFiscalYear');
          if (!renew || renew.success !== true) {
            throw new Error(renew && renew.message || 'ยืนยันลงทะเบียนไม่สำเร็จ');
          }
          if (renew.year != null && Number(renew.year) !== year) {
            throw new Error('ปีงบประมาณที่ยืนยันไม่ตรงกับระบบ กรุณาเข้าสู่ระบบใหม่');
          }
        }
      } catch(err) {
        sessionStorage.removeItem('sessionToken');
        sessionStorage.removeItem('currentUser');
        showAuthSection('loginSection');
        throw err;
      }
    }
    await loadProtectedApplication(res.appShell);
  }

function jobSignupHasPunctuation_(password){
  for(let i=0;i<password.length;i++){
    const code=password.charCodeAt(i);
    if((code>=33&&code<=47)||(code>=58&&code<=64)||(code>=91&&code<=96)||(code>=123&&code<=126))return true;
  }
  return false;
}
function jobSignupPasswordError_(password,username) {
  if(typeof password!=='string'||password.length<10)return 'กรุณาตั้งรหัสผ่านอย่างน้อย 10 ตัวอักษร';
  if(password.length>128)return 'รหัสผ่านยาวเกินไป กรุณาตั้งให้สั้นลง';
  if(password!==password.trim()||/[\x00-\x1f\x7f]/.test(password))return 'กรุณาไม่เว้นช่องว่างหน้าหรือท้ายรหัสผ่าน และไม่ขึ้นบรรทัดใหม่';
  if(!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password)||!jobSignupHasPunctuation_(password)){
    return 'รหัสผ่านต้องมีตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก ตัวเลข และอักขระพิเศษ';
  }
  const normalized=password.toLowerCase().replace(/[^a-z0-9]/g,'');
  const user=String(username||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  if(/password|passw0rd|qwerty|letmein|welcome123|admin123|123456|abcdef|111111|000000|ubustudent|changeme/i.test(normalized)||
      (user.length>=4&&normalized.includes(user))||/^(.{1,3})\1+$/.test(normalized)) {
    return 'รหัสผ่านนี้คาดเดาได้ง่ายหรือมีชื่อผู้ใช้ กรุณาเลือกรหัสผ่านอื่น';
  }
  return '';
}

function jobSignupValidate_(password, confirmation, studentId) {
  return jobSignupPasswordError_(password,studentId) ||
    (password!==confirmation ? 'รหัสผ่านและการยืนยันไม่ตรงกัน' : '');
}

function jobSignupPasswordVisibility_(id, visible) {
  const input=document.getElementById(id);
  const button=document.getElementById(id+'Toggle');
  const icon=document.getElementById(id+'Icon');
  if(!input||!button||!icon)return;
  input.type=visible?'text':'password';
  button.setAttribute('aria-pressed',String(visible));
  const label=(visible?'ซ่อน':'แสดง')+(id==='signupPasswordConfirm'?'รหัสผ่านยืนยัน':'รหัสผ่าน');
  button.setAttribute('aria-label',label);
  button.title=label;
  icon.textContent=visible?'visibility_off':'visibility';
}
function jobSignupHidePasswords_() {
  ['signupPassword','signupPasswordConfirm'].forEach(id=>jobSignupPasswordVisibility_(id,false));
}
function jobSignupBindPasswordEyes_() {
  ['signupPassword','signupPasswordConfirm'].forEach(id=>{
    document.getElementById(id+'Toggle').addEventListener('click',()=>{
      const input=document.getElementById(id);
      jobSignupPasswordVisibility_(id,input.type==='password');
    });
  });
  jobSignupHidePasswords_();
}

let jobSignupTicket_ = "";
let jobSignupInvite_ = "";
function jobSignupFill_(data,ticket) {
  const form=document.getElementById('signupForm');
  if(!data || typeof data.studentId!=='string'||!data.studentId.trim()) throw new Error('ไม่พบรหัสนักศึกษา กรุณาตรวจสอบสิทธิ์ใหม่');
  if(typeof ticket!=='string'||!ticket)throw new Error('กรุณาตรวจสอบสิทธิ์ใหม่');
  jobSignupTicket_=ticket;
  form.reset();
  jobSignupHidePasswords_();
  const field=document.getElementById('signupStudentId');
  field.value=data.studentId;
  field.readOnly=true;
  document.getElementById('signupPasswordStatus').textContent='';
}
function jobSignupRead_() {
  const get=id=>document.getElementById(id).value;
  return {signupTicket:jobSignupTicket_,inviteCode:jobSignupInvite_,studentId:get('signupStudentId'),prefix:get('signupPrefix'),firstName:get('signupFirstName'),lastName:get('signupLastName'),faculty:get('signupFaculty'),gmail:get('signupGmail'),phone:get('signupPhone'),password:get('signupPassword'),passwordConfirm:get('signupPasswordConfirm')};
}
function jobSignupLive_() {
  const data=jobSignupRead_(), out=document.getElementById('signupPasswordStatus');
  if(!data.password&&!data.passwordConfirm){out.textContent='';return;}
  const error=jobSignupValidate_(data.password,data.passwordConfirm,data.studentId);
  out.textContent=error||'รหัสผ่านผ่านเงื่อนไขและตรงกัน';
  out.style.color=error?'#b91c1c':'#166534';
}

  function bindEligibilityAndSignup() {
    let pending=false;
    const eligibility=document.getElementById('eligibilityForm');
    const signup=document.getElementById('signupForm');
    jobSignupBindPasswordEyes_();
    ['signupPassword','signupPasswordConfirm'].forEach(id=>document.getElementById(id).addEventListener('input',jobSignupLive_));
    eligibility.addEventListener('submit',async function(e){
      e.preventDefault();
      if(pending)return;
      const studentId=document.getElementById('checkEligibleId').value.trim();
      if(!studentId)return;
      pending=true;showLoadingLocal();
      try{
        const invite=document.getElementById('signupInviteCode').value.trim();
        const res=await apiCall('checkStudentEligibilityForSignup',studentId,invite);
        if(!res||!res.allowed) throw new Error(res&&res.message||'ไม่สามารถลงทะเบียนได้');
        if(!res.data||res.data.studentId!==studentId)throw new Error('ข้อมูลรายชื่อไม่ถูกต้อง กรุณาตรวจสอบสิทธิ์ใหม่');
        jobSignupInvite_=invite;
        jobSignupFill_(res.data,res.signupTicket);
        showAuthSection('signupSection');
      }catch(err){alertLocal(err.message||'ตรวจสอบสิทธิ์ไม่สำเร็จ','error');}
      finally{pending=false;hideLoadingLocal();}
    });
    signup.addEventListener('submit',async function(e){
      e.preventDefault();
      if(pending)return;
      const data=jobSignupRead_(),error=jobSignupValidate_(data.password,data.passwordConfirm,data.studentId);
      if(error){jobSignupLive_();alertLocal(error,'error');return;}
      pending=true;showLoadingLocal();
      try{
        const res=await apiCall('signUp',data);
        if(!res||!res.success) throw new Error(res&&res.message||'ลงทะเบียนไม่สำเร็จ');
        signup.reset();jobSignupHidePasswords_();jobSignupTicket_='';jobSignupInvite_='';document.getElementById('signupInviteCode').value='';document.getElementById('signupPasswordStatus').textContent='';
        showAuthSection('loginSection');alertLocal(res.message||'ลงทะเบียนสำเร็จ กรุณาเข้าสู่ S-MIS PORTAL','success');
      }catch(err){alertLocal(err.message||'ลงทะเบียนไม่สำเร็จ','error');}
      finally{pending=false;hideLoadingLocal();}
    });
  }

  async function loadPublicAnnouncements() {
    const container = document.getElementById('publicPrContainer');
    if (!container) return;
    try {
      const res = await window.GAS_API.publicAnnouncements();
      const list = res && res.success && Array.isArray(res.data) ? res.data : [];
      container.replaceChildren();
      if (!list.length) return;

      const wrap = document.createElement('div');
      wrap.style.cssText = 'border-top:1px solid #e2e8f0;margin-top:30px;padding-top:20px;text-align:left;';
      const title = document.createElement('h4');
      title.textContent = 'ข่าวประชาสัมพันธ์';
      title.style.cssText = 'color:#e91e63;font-size:16px;margin:0 0 15px;font-weight:700;';
      wrap.appendChild(title);
      list.forEach(function (item) {
        const card = document.createElement('div');
        card.style.cssText = 'background:#f8fafc;border-left:3px solid #e91e63;padding:12px;margin-bottom:10px;border-radius:4px;';
        const h = document.createElement('div');
        h.textContent = item.title || '';
        h.style.fontWeight = '700';
        const d = document.createElement('div');
        d.textContent = item.detail || '';
        d.style.cssText = 'color:#475569;font-size:13px;line-height:1.5;white-space:pre-wrap;';
        card.append(h, d);
        wrap.appendChild(card);
      });
      container.appendChild(wrap);
    } catch (_) {}
  }

  function takeSsoTokenFromUrl() {
    try {
      const rawHash = String(window.location.hash || '').replace(/^#/, '');
      if (!rawHash) return '';
      const params = new URLSearchParams(rawHash);
      const token = String(params.get('sso') || '').trim();
      if (token) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      return token;
    } catch (_) {
      return '';
    }
  }

  async function loginWithSsoToken(signedToken) {
    if (!signedToken || signedToken.length > 2048 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(signedToken)) {
      throw new Error('ข้อมูล Single Sign-On ไม่ถูกต้อง');
    }

    sessionStorage.removeItem('sessionToken');
    sessionStorage.removeItem('currentUser');
    sessionStorage.removeItem('tempLoginId');

    const res = await apiCall('ssoLogin', signedToken, true);
    if (!res || res.success !== true || !res.user || !res.token) {
      throw new Error(res && res.message ? res.message : 'Single Sign-On ไม่สำเร็จ');
    }

    await finalizeLogin(res);
  }

  async function bootstrapAuthentication() {
    const ssoToken = takeSsoTokenFromUrl();

    if (ssoToken) {
      showLoadingLocal();
      try {
        await loginWithSsoToken(ssoToken);
        hideLoadingLocal();
        return;
      } catch (err) {
        hideLoadingLocal();
        const temporary=err&&(err.code==='PORTAL_TEMPORARY'||/^Temporary Unavailable:/i.test(String(err.message||'')));
        const hasSession=!!sessionStorage.getItem('sessionToken')&&!!sessionStorage.getItem('currentUser');
        if(!temporary||!hasSession){
          sessionStorage.removeItem('sessionToken');sessionStorage.removeItem('currentUser');
        }
        sessionStorage.removeItem('tempLoginId');
        showAuthSection('loginSection');
        alertLocal(temporary?(hasSession?'ระบบตรวจสอบสิทธิ์กลางไม่พร้อมชั่วคราว กรุณารีเฟรชหน้านี้เพื่อลองใหม่':'ระบบตรวจสอบสิทธิ์กลางไม่พร้อมชั่วคราว กรุณารอสักครู่แล้วเปิด A1 จาก Portal ใหม่'):
          (err&&err.message?err.message:'Single Sign-On ไม่สำเร็จ กรุณาเปิดระบบจาก S-MIS PORTAL ใหม่'),temporary?'warning':'error');
        return;
      }
    }

    await restoreExistingSession();
  }

  async function restoreExistingSession() {
    const token = sessionStorage.getItem('sessionToken');
    const user = sessionStorage.getItem('currentUser');
    if (!token || !user) {
      showAuthSection('loginSection');
      hideLoadingLocal();
      return;
    }
    try {
      await loadProtectedApplication();
    } catch (err) {
      const temporary=err&&(err.code==='PORTAL_TEMPORARY'||/^Temporary Unavailable:/i.test(String(err.message||'')));
      if(!temporary&&sessionStorage.getItem('sessionToken')===token){
        sessionStorage.removeItem('sessionToken');sessionStorage.removeItem('currentUser');
      }
      sessionStorage.removeItem('tempLoginId');
      const mount=document.getElementById('protectedAppMount');
      if(mount)mount.replaceChildren();
      showAuthSection('loginSection');hideLoadingLocal();
      if(temporary)alertLocal('ระบบตรวจสอบสิทธิ์กลางไม่พร้อมชั่วคราว กรุณารอสักครู่แล้วรีเฟรชหน้านี้','warning');
    }
  }

  bindEligibilityAndSignup();
  loadPublicAnnouncements();
  bootstrapAuthentication();
})();
