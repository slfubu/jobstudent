(function () {
  'use strict';

  let busy = false;

  function currentAdmin() {
    try {
      const user = JSON.parse(sessionStorage.getItem('currentUser') || 'null');
      return user && String(user.role || '').toLowerCase() === 'admin' ? user : null;
    } catch (_) {
      return null;
    }
  }

  function token() {
    return sessionStorage.getItem('sessionToken') || '';
  }

  function api(action, args) {
    if (!window.GAS_API || typeof window.GAS_API.call !== 'function') {
      return Promise.reject(new Error('ไม่พบตัวเชื่อมต่อ API'));
    }
    return window.GAS_API.call(action, args || []);
  }

  function setBusy(value) {
    busy = !!value;
    ['btnOtpRefresh', 'btnOtpPause', 'btnOtpResume'].forEach(function (id) {
      const button = document.getElementById(id);
      if (button) button.disabled = busy;
    });
  }


  function renderPolicy(policy) {
    policy = policy || {};
    const enabled = policy.enabled !== false;
    const badge = document.getElementById('otpPolicyBadge');
    const headline = document.getElementById('otpPolicyHeadline');
    const description = document.getElementById('otpPolicyDescription');
    const meta = document.getElementById('otpPolicyMeta');
    const card = document.getElementById('otpPolicyStatusCard');
    const pauseButton = document.getElementById('btnOtpPause');
    const resumeButton = document.getElementById('btnOtpResume');
    const controls = document.getElementById('otpPauseControls');

    if (badge) {
      badge.innerHTML = enabled
        ? '<i class="material-icons" style="font-size:18px;">verified_user</i> กำลังส่ง OTP'
        : '<i class="material-icons" style="font-size:18px;">pause_circle</i> งดส่ง OTP';
      badge.style.background = enabled ? '#dcfce7' : '#fee2e2';
      badge.style.color = enabled ? '#166534' : '#991b1b';
    }
    if (headline) headline.textContent = enabled
      ? 'ระบบกำลังใช้ OTP เพื่อยืนยันตัวตน'
      : 'ระบบอนุญาตให้เข้าสู่ระบบด้วยรหัสผ่านเพียงอย่างเดียว';
    if (description) description.textContent = enabled
      ? 'เมื่อผู้ใช้กรอกรหัสผ่านถูกต้อง ระบบจะส่ง OTP ไปยังอีเมลที่ลงทะเบียน โดยจะใช้รหัสเดิมที่ยังไม่หมดอายุเพื่อลดการส่งอีเมลซ้ำ'
      : 'ระบบหยุดส่งอีเมล OTP และจะไม่แสดงขั้นตอนกรอกรหัส OTP จนกว่าผู้ดูแลระบบจะเปิดใช้งานอีกครั้ง';
    if (card) {
      card.style.background = enabled ? '#f0fdf4' : '#fff1f2';
      card.style.borderColor = enabled ? '#bbf7d0' : '#fecdd3';
    }
    if (meta) {
      const parts = [];
      if (!enabled) {
        parts.push('ไม่กำหนดเวลาเปิดกลับ: ต้องให้ผู้ดูแลระบบกดเปิด OTP เอง');
        if (policy.reason) parts.push('เหตุผล: ' + policy.reason);
      }
      if (policy.updatedAt) parts.push('ปรับปรุงล่าสุด: ' + new Date(policy.updatedAt).toLocaleString('th-TH'));
      if (policy.updatedBy) parts.push('ผู้ดำเนินการ: ' + policy.updatedBy);
      meta.textContent = parts.join(' • ');
    }
    if (pauseButton) pauseButton.style.display = enabled ? 'inline-flex' : 'none';
    if (resumeButton) resumeButton.style.display = enabled ? 'none' : 'inline-flex';
    const reason = document.getElementById('otpPauseReason');
    if (reason) reason.disabled = !enabled;
    if (controls) controls.style.opacity = enabled ? '1' : '0.95';
  }

  async function loadOtpDeliveryPolicy() {
    if (!currentAdmin()) {
      if (typeof showAlert === 'function') showAlert('เมนูนี้ใช้ได้เฉพาะผู้ดูแลระบบ', 'error');
      return;
    }
    if (busy) return;
    setBusy(true);
    if (typeof showLoading === 'function') showLoading();
    try {
      const result = await api('getOtpDeliveryPolicy', [token()]);
      if (!result || result.success !== true) throw new Error(result && result.message || 'โหลดสถานะ OTP ไม่สำเร็จ');
      renderPolicy(result);
    } catch (error) {
      if (typeof showAlert === 'function') showAlert(error.message || 'โหลดสถานะ OTP ไม่สำเร็จ', 'error');
    } finally {
      if (typeof hideLoading === 'function') hideLoading();
      setBusy(false);
    }
  }

  async function pauseOtpSending() {
    if (!currentAdmin() || busy) return;
    const reason = String((document.getElementById('otpPauseReason') || {}).value || '').trim();
    if (reason.length < 3) {
      if (typeof showAlert === 'function') showAlert('กรุณาระบุเหตุผลในการงดส่ง OTP', 'warning');
      return;
    }
    const confirmation = await Swal.fire({
      icon: 'warning',
      title: 'ยืนยันงดส่ง OTP?',
      html: 'ระบบจะอนุญาตให้ <b>ทุกบัญชี</b> เข้าสู่ระบบด้วยรหัสผ่านเพียงอย่างเดียว <b>จนกว่าผู้ดูแลระบบจะเปิด OTP อีกครั้ง</b><br><br><span style="color:#b91c1c">ไม่มีการเปิด OTP กลับอัตโนมัติ และความปลอดภัยของระบบจะลดลง</span>',
      showCancelButton: true,
      confirmButtonText: 'ยืนยันงดส่ง OTP',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#dc2626'
    });
    if (!confirmation.isConfirmed) return;

    setBusy(true);
    if (typeof showLoading === 'function') showLoading();
    try {
      const result = await api('setOtpDeliveryPolicy', [token(), false, reason]);
      if (!result || result.success !== true || !result.policy) throw new Error(result && result.message || 'เปลี่ยนสถานะ OTP ไม่สำเร็จ');
      renderPolicy(result.policy);
      if (typeof showAlert === 'function') showAlert('งดส่ง OTP แล้ว ระบบจะไม่เปิดกลับอัตโนมัติจนกว่าผู้ดูแลระบบจะกดเปิดใช้งาน', 'success');
    } catch (error) {
      if (typeof showAlert === 'function') showAlert(error.message || 'เปลี่ยนสถานะ OTP ไม่สำเร็จ', 'error');
    } finally {
      if (typeof hideLoading === 'function') hideLoading();
      setBusy(false);
    }
  }

  async function resumeOtpSending() {
    if (!currentAdmin() || busy) return;
    const confirmation = await Swal.fire({
      icon: 'question',
      title: 'เปิดส่ง OTP อีกครั้ง?',
      text: 'การเข้าสู่ระบบครั้งถัดไปจะต้องยืนยันรหัส OTP ทางอีเมลตามปกติ',
      showCancelButton: true,
      confirmButtonText: 'เปิดส่ง OTP',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#15803d'
    });
    if (!confirmation.isConfirmed) return;

    setBusy(true);
    if (typeof showLoading === 'function') showLoading();
    try {
      const result = await api('setOtpDeliveryPolicy', [token(), true, 'ผู้ดูแลระบบเปิดการส่ง OTP อีกครั้ง']);
      if (!result || result.success !== true || !result.policy) throw new Error(result && result.message || 'เปิดส่ง OTP ไม่สำเร็จ');
      renderPolicy(result.policy);
      if (typeof showAlert === 'function') showAlert('เปิดการส่ง OTP แล้ว', 'success');
    } catch (error) {
      if (typeof showAlert === 'function') showAlert(error.message || 'เปิดส่ง OTP ไม่สำเร็จ', 'error');
    } finally {
      if (typeof hideLoading === 'function') hideLoading();
      setBusy(false);
    }
  }

  window.loadOtpDeliveryPolicy = loadOtpDeliveryPolicy;

  const refreshButton = document.getElementById('btnOtpRefresh');
  if (refreshButton) refreshButton.addEventListener('click', loadOtpDeliveryPolicy);
  const pauseButton = document.getElementById('btnOtpPause');
  if (pauseButton) pauseButton.addEventListener('click', pauseOtpSending);
  const resumeButton = document.getElementById('btnOtpResume');
  if (resumeButton) resumeButton.addEventListener('click', resumeOtpSending);
})();
