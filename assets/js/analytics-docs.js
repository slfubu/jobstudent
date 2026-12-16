// --- ตัวแปรเก็บ Instance ของกราฟ (เพื่อทำลายก่อนสร้างใหม่) ---
let barChartInstance = null;
let pieChartInstance = null;

// --- 1. ตั้งค่าเมนู ---
setupNavClick('navExecReport', 'execReportSection', () => {
    loadExecChartData();
});

// --- 2. โหลดข้อมูลและวาดกราฟ ---
function loadExecChartData() {
    showLoading();
    const dataReady = new Promise((resolve, reject) => {
        google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).getExecutiveStats();
    });
    Promise.all([window.ensureUbuLibrary('chart'), dataReady]).then((results) => {
        const res = results[1];
        if (res && res.success) renderExecCharts(res.data);
        else showAlert((res && res.message) || 'ไม่สามารถโหลดข้อมูลกราฟได้', 'error');
    }).catch((error) => {
        showAlert((error && error.message) || String(error), 'error');
    }).finally(() => hideLoading());
}

// --- 3. ฟังก์ชันวาดกราฟ (ใช้ Chart.js) ---
function renderExecCharts(data) {
    // data = { labels: [...], allocated: [...], used: [...] }

    // --- กราฟที่ 1: Bar Chart (เปรียบเทียบ) ---
    const ctxBar = document.getElementById('deptBudgetChart').getContext('2d');
    
    // ทำลายกราฟเก่าถ้ามี (ป้องกันภาพซ้อน)
    if (barChartInstance) barChartInstance.destroy();

    barChartInstance = new Chart(ctxBar, {
        type: 'bar',
        data: {
            labels: data.labels, // ชื่อหน่วยงาน
            datasets: [
                {
                    label: 'งบได้รับจัดสรร',
                    data: data.allocated,
                    backgroundColor: 'rgba(54, 162, 235, 0.6)', // สีฟ้า
                    borderColor: 'rgba(54, 162, 235, 1)',
                    borderWidth: 1
                },
                {
                    label: 'เบิกจ่ายจริง',
                    data: data.used,
                    backgroundColor: 'rgba(255, 99, 132, 0.6)', // สีแดงอมชมพู
                    borderColor: 'rgba(255, 99, 132, 1)',
                    borderWidth: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) { return '฿' + value.toLocaleString(); } // ใส่หน่วยเงิน
                    }
                }
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + Number(context.raw).toLocaleString() + ' บาท';
                        }
                    }
                }
            }
        }
    });

    // --- กราฟที่ 2: Doughnut Chart (สัดส่วน) ---
    const ctxPie = document.getElementById('deptUsagePieChart').getContext('2d');
    if (pieChartInstance) pieChartInstance.destroy();

    pieChartInstance = new Chart(ctxPie, {
        type: 'doughnut',
        data: {
            labels: data.labels,
            datasets: [{
                data: data.used, // ใช้ข้อมูลการเบิกจ่ายจริง
                backgroundColor: [
                    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40', 
                    '#C9CBCF', '#E7E9ED', '#71B37C', '#E6B0AA', '#D7BDE2'
                ],
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const val = Number(context.raw);
                            const total = context.chart._metasets[context.datasetIndex].total;
                            const percentage = ((val / total) * 100).toFixed(1) + '%';
                            return context.label + ': ' + val.toLocaleString() + ' บาท (' + percentage + ')';
                        }
                    }
                }
            }
        }
    });
}
function confirmRevoke(studentId) {
    Swal.fire({
        title: 'ยืนยันการถอนสิทธิ์',
        text: `ต้องการลบสิทธิ์นักศึกษารหัส ${studentId} ใช่หรือไม่`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'ใช่ ถอนสิทธิ์',
        cancelButtonText: 'ยกเลิก'
    }).then((result) => {
        if (result.isConfirmed) {
            showLoading(); // แสดงหน้าจอโหลด
            
            // --- จุดเชื่อมต่อสำคัญ ---
            google.script.run
                .withSuccessHandler(res => {
                    hideLoading();
                    if(res.success) {
                        showAlert(res.message, 'success');
                        loadRegularEmployees(); // รีโหลดตารางใหม่เพื่ออัปเดตข้อมูลหน้าจอ
                    } else {
                        showAlert(res.message, 'error');
                    }
                })
                .withFailureHandler(err => {
                    hideLoading();
                    showAlert("ติดต่อ Server ไม่ได้: " + err, 'error');
                })
                .revokeRegularPermission(studentId); // ชื่อต้องตรงกับใน Code.gs
        }
    });
}
// =======================================================
// [START] SERVER-SIDE IMPERSONATION — Admin ทำรายการแทนบัญชีจริง
// =======================================================

let realAdminName = '';

function openImpersonateModal() {
  if (!currentUser || currentUser.role !== 'admin') {
    showAlert('เมนูทำรายการแทนใช้ได้เฉพาะผู้ดูแลระบบ', 'error');
    return;
  }

  const token = sessionStorage.getItem('sessionToken');
  Swal.fire({
    allowOutsideClick: false,
    didOpen: () => {
      Swal.showLoading();

      // HOTFIX: ใช้ getAllUsers() ซึ่งเป็น API เดิมที่ระบบใช้งานอยู่แล้ว
      // แล้วกรองเฉพาะบัญชี role=staff ฝั่ง Browser แทนการพึ่ง API ใหม่
      // getImpersonationStaffTargets() ในขั้นตอนเปิด Modal
      google.script.run
        .withSuccessHandler(users => {
          const list = (Array.isArray(users) ? users : [])
            .filter(u => String(u && u.role || '').trim().toLowerCase() === 'staff')
            .map(u => {
              const prefix = String(u.prefix || '').trim();
              const firstName = String(u.firstName || '').trim();
              const lastName = String(u.lastName || '').trim();
              const personName = `${prefix}${firstName}${lastName ? ' ' + lastName : ''}`.trim();
              const faculty = String(u.faculty || '').trim();
              const fallback = String(u.studentId || u.id || 'บัญชีหน่วยงาน').trim();
              return {
                id: String(u.id || '').trim(),
                name: faculty
                  ? `${faculty}${personName ? ' — ' + personName : ''}`
                  : (personName || fallback),
                faculty: faculty,
                displayName: personName || fallback
              };
            })
            .filter(u => u.id)
            .sort((a, b) => a.name.localeCompare(b.name, 'th'));

          showRoleSelectionPopup(list);
        })
        .withFailureHandler(err => {
          Swal.fire(
            'ไม่สามารถโหลดบัญชีหน่วยงานได้',
            (err && err.message) ? err.message : 'ไม่สามารถดึงข้อมูลบัญชีผู้ใช้งานได้',
            'error'
          );
        })
        .getAllUsers(token);
    }
  });
}

function showRoleSelectionPopup(staffTargets) {
  const list = Array.isArray(staffTargets) ? staffTargets : [];
  const unitOptions = list
    .map(u => `<option value="${escapeHtmlAttrForImpersonation_(u.id)}">${escapeHtmlForImpersonation_(u.name)}</option>`)
    .join('');

  Swal.fire({
    title: '<h3 style="font-family:Sarabun; margin-bottom:5px;">ทำรายการแทนผู้ใช้งาน</h3><small style="color:#666; font-size:14px; font-weight:normal;">ระบบจะใช้งานด้วยสิทธิ์ของบัญชีที่เลือกจริง และบันทึกผู้ดูแลระบบผู้ดำเนินการไว้</small>',
    width: '680px',
    html: `
      <div style="text-align:left; font-family:Sarabun;">
        <div class="role-grid">
          <div class="role-card active" data-role="admin" onclick="selectRoleCard('admin')">
            <i class="material-icons role-icon">admin_panel_settings</i>
            <div class="role-label">บัญชี Admin</div>
          </div>
          <div class="role-card" data-role="unit" onclick="selectRoleCard('unit')">
            <i class="material-icons role-icon">business</i>
            <div class="role-label">แทนบัญชีหน่วยงาน</div>
          </div>
          <div class="role-card" data-role="student" onclick="selectRoleCard('student')">
            <i class="material-icons role-icon">school</i>
            <div class="role-label">แทนบัญชีนักศึกษา</div>
          </div>
        </div>

        <input type="hidden" id="selectedRoleValue" value="admin">

        <div id="dynamicInputArea" class="input-transition-box" style="display:none;">
          <div id="unitInputGroup" style="display:none;">
            <label style="font-weight:bold; color:#059669; display:block; margin-bottom:5px;">เลือกบัญชีเจ้าหน้าที่หน่วยงาน</label>
            <select id="imp-unit-select" class="swal2-input" style="width:100%; margin:0; font-size:16px;">
              <option value="">-- กรุณาเลือกบัญชี --</option>
              ${unitOptions}
            </select>
            ${list.length === 0 ? '<small style="color:#dc2626; display:block; margin-top:8px;">ยังไม่พบบัญชี role staff ในระบบ</small>' : ''}
          </div>

          <div id="studentInputGroup" style="display:none;">
            <label style="font-weight:bold; color:#d97706; display:block; margin-bottom:5px;">ระบุรหัสนักศึกษา</label>
            <input id="imp-student-id" class="swal2-input" placeholder="เช่น 66xxxxxxxx" style="width:100%; margin:0; font-size:16px;">
          </div>
        </div>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'เริ่มทำรายการแทน',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#1e3a8a',
    didOpen: () => {
      window.selectRoleCard = (role) => {
        document.querySelectorAll('.role-card').forEach(el => el.classList.remove('active'));
        const card = document.querySelector(`.role-card[data-role="${role}"]`);
        if (card) card.classList.add('active');
        document.getElementById('selectedRoleValue').value = role;

        const inputArea = document.getElementById('dynamicInputArea');
        const unitGroup = document.getElementById('unitInputGroup');
        const studentGroup = document.getElementById('studentInputGroup');

        if (role === 'admin') {
          inputArea.style.display = 'none';
        } else {
          inputArea.style.display = 'block';
          unitGroup.style.display = role === 'unit' ? 'block' : 'none';
          studentGroup.style.display = role === 'student' ? 'block' : 'none';
        }
      };
    },
    preConfirm: () => {
      const mode = document.getElementById('selectedRoleValue').value;
      if (mode === 'admin') return { mode: 'admin' };

      if (mode === 'unit') {
        const sel = document.getElementById('imp-unit-select');
        if (!sel || !sel.value) return Swal.showValidationMessage('กรุณาเลือกบัญชีหน่วยงาน');
        const option = sel.options[sel.selectedIndex];
        return {
          mode: 'unit',
          targetId: sel.value,
          targetName: option ? option.textContent : 'บัญชีหน่วยงาน'
        };
      }

      const sid = document.getElementById('imp-student-id').value.trim();
      if (!sid) return Swal.showValidationMessage('กรุณากรอกรหัสนักศึกษา');

      return new Promise(resolve => {
        google.script.run
          .withSuccessHandler(res => {
            if (res && res.found) {
              resolve({
                mode: 'student',
                targetId: (res.info && res.info.id) || res.realUserId || '',
                studentId: (res.info && res.info.studentId) || sid,
                targetName: res.name || sid
              });
            } else {
              Swal.showValidationMessage('ไม่พบบัญชีนักศึกษานี้ในระบบ');
              resolve(false);
            }
          })
          .withFailureHandler(err => {
            Swal.showValidationMessage(err.message || 'ตรวจสอบบัญชีไม่สำเร็จ');
            resolve(false);
          })
          .verifyStudentExist(sid);
      });
    }
  }).then(result => {
    if (result.isConfirmed) startImpersonation(result.value);
  });
}

function startImpersonation(data) {
  if (!data || data.mode === 'admin') return;
  if (!currentUser || currentUser.role !== 'admin') {
    showAlert('คุณไม่มีสิทธิ์ใช้งานโหมดทำรายการแทน', 'error');
    return;
  }

  const adminToken = sessionStorage.getItem('sessionToken');
  if (!adminToken) {
    showAlert('ไม่พบ Session ของผู้ดูแลระบบ กรุณาเข้าสู่ระบบใหม่', 'error');
    return;
  }

  const request = {
    mode: data.mode,
    targetUserId: data.targetId || '',
    studentId: data.studentId || ''
  };

  showLoading();
  google.script.run
    .withSuccessHandler(res => {
      if (!res || !res.success || !res.impersonationToken || !res.targetUser) {
        hideLoading();
        showAlert((res && res.message) || 'ไม่สามารถเริ่มทำรายการแทนได้', 'error');
        return;
      }

      // Keep the real Admin identity and token separately.
      sessionStorage.setItem('admin_backup', JSON.stringify(currentUser));
      sessionStorage.setItem('admin_session_token', adminToken);

      // From this point every API call uses the temporary target-account token.
      sessionStorage.setItem('sessionToken', res.impersonationToken);
      sessionStorage.setItem('impersonate_mode', 'true');
      sessionStorage.setItem('impersonate_target_name', res.targetName || data.targetName || 'ผู้ใช้งาน');
      sessionStorage.setItem('impersonated_user', JSON.stringify(res.targetUser));
      sessionStorage.setItem('currentUser', JSON.stringify(res.targetUser));

      currentUser = res.targetUser;
      forceRefreshSystem();

      const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2600 });
      Toast.fire({ icon: 'success', title: `กำลังทำรายการแทน ${res.targetName || data.targetName || ''}` });
      hideLoading();
    })
    .withFailureHandler(err => {
      hideLoading();
      showAlert(err.message || 'ไม่สามารถเริ่มทำรายการแทนได้', 'error');
    })
    .beginImpersonationSession(adminToken, request);
}

function exitImpersonation() {
  const isImpersonating = sessionStorage.getItem('impersonate_mode') === 'true';
  if (!isImpersonating) return;

  const impersonationToken = sessionStorage.getItem('sessionToken');
  const adminToken = sessionStorage.getItem('admin_session_token');
  const adminBackup = sessionStorage.getItem('admin_backup');

  if (!adminToken || !adminBackup) {
    showAlert('ไม่พบ Session ผู้ดูแลระบบ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่', 'error');
    return;
  }

  showLoading();
  google.script.run
    .withSuccessHandler(() => {
      // Restore the REAL Admin session only after the server revoked the temp token.
      sessionStorage.setItem('sessionToken', adminToken);
      sessionStorage.setItem('currentUser', adminBackup);
      currentUser = JSON.parse(adminBackup);

      clearImpersonationBrowserState_();
      forceRefreshSystem();

      const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2200 });
      Toast.fire({ icon: 'success', title: 'กลับสู่บัญชีผู้ดูแลระบบแล้ว' });
      hideLoading();
    })
    .withFailureHandler(err => {
      hideLoading();
      showAlert(err.message || 'ไม่สามารถออกจากโหมดทำรายการแทนได้', 'error');
    })
    .endImpersonationSession(impersonationToken);
}

function clearImpersonationBrowserState_() {
  sessionStorage.removeItem('admin_backup');
  sessionStorage.removeItem('admin_session_token');
  sessionStorage.removeItem('impersonate_mode');
  sessionStorage.removeItem('impersonate_target_name');
  sessionStorage.removeItem('impersonated_user');
  sessionStorage.removeItem('impersonation_started_at');
}

function forceRefreshSystem() {
  // Rehydrate the active account before any role-based UI logic runs.
  if ((!currentUser || typeof currentUser !== 'object') && typeof ensureCurrentUserReady_ === 'function') {
    ensureCurrentUserReady_();
  }
  if (!currentUser || typeof currentUser !== 'object') {
    hideLoading();
    console.error('forceRefreshSystem aborted: currentUser is not ready');
    if (typeof showAlert === 'function') {
      showAlert('ไม่สามารถโหลดข้อมูลบัญชีผู้ใช้งานได้ กรุณาเข้าสู่ระบบใหม่', 'error');
    }
    return;
  }
  currentUser.role = String(currentUser.role || 'user').trim().toLowerCase();

  updateNavbar();
  if (typeof updateAdminButtonVisibility === 'function') updateAdminButtonVisibility();

  if (currentUser.role === 'admin' || currentUser.role === 'staff' || currentUser.role === 'executive') {
    showSection('adminDashboardSection');
    loadDashboardOverview();
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const navDash = document.getElementById('navDashboard');
    if (navDash) navDash.classList.add('active');
  } else {
    showSection('userDashboardSection');
    updateUserDashboard();
    loadUserRegistrations();
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const navUser = document.getElementById('navUserDashboard');
    if (navUser) navUser.classList.add('active');
  }
  hideLoading();
}

function reInitializeSystem() {
  showLoading();
  const isImp = sessionStorage.getItem('impersonate_mode') === 'true';
  const storedUser = isImp
    ? sessionStorage.getItem('impersonated_user')
    : sessionStorage.getItem('currentUser');

  if (!storedUser) {
    hideLoading();
    if (typeof logout === 'function') logout();
    return;
  }

  try {
    currentUser = JSON.parse(storedUser);
    if (!currentUser || typeof currentUser !== 'object') throw new Error('Invalid user session');
    currentUser.role = String(currentUser.role || 'user').trim().toLowerCase();
  } catch (_) {
    hideLoading();
    if (typeof logout === 'function') logout();
    return;
  }

  const bar = document.getElementById('impersonation-bar');
  const target = document.getElementById('imp-target-name');
  const adminBtn = document.getElementById('admin-tools-btn');

  if (bar) bar.style.display = isImp ? 'block' : 'none';
  if (target && isImp) target.innerText = sessionStorage.getItem('impersonate_target_name') || '-';
  if (adminBtn) adminBtn.style.display = (currentUser.role === 'admin' || isImp) ? 'block' : 'none';

  updateNavbar();
  forceRefreshSystem();
}

function escapeHtmlForImpersonation_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeHtmlAttrForImpersonation_(value) {
  return escapeHtmlForImpersonation_(value);
}

// =======================================================
// [BLOCK: ปุ่ม Admin Tools] เช็คการแสดงผลปุ่ม
// =======================================================
function updateAdminButtonVisibility() {
    const btn = document.getElementById('admin-tools-btn');
    if (!btn) return;

    // เงื่อนไข 1: เป็น Admin จริงๆ
    const isAdmin = currentUser && currentUser.role === 'admin';
    
    // เงื่อนไข 2: กำลังสวมสิทธิ์อยู่ (ต้องโชว์ปุ่มเพื่อให้กดออกได้ แม้จะเป็น role student)
    const isImpersonating = sessionStorage.getItem('impersonate_mode') === 'true';

    // แสดงปุ่มถ้าเข้าเกณฑ์ข้อใดข้อหนึ่ง
    if (isAdmin || isImpersonating) {
        btn.style.display = 'block';
    } else {
        btn.style.display = 'none';
    }
}

function showSecurityNotice(callback) {
  Swal.fire({
    title: '<h2 style="font-family:Sarabun; margin-bottom:5px; color:#1e3a8a;">ความปลอดภัยและการใช้งานระบบ</h2>',
    html: `
      <div style="text-align: left; font-family: Sarabun; font-size: 16px; line-height: 1.6; color:#333; padding: 0 10px;">
        <p style="margin-bottom: 15px;">
          เพื่อความปลอดภัยในการให้บริการและการตรวจสอบการใช้งาน ระบบมีการจัดเก็บข้อมูลประวัติการใช้งานและข้อมูลจราจรทางอินเทอร์เน็ต (Internet Traffic Log) ของผู้ใช้งานทุกท่าน ตามมาตรฐานด้านความมั่นคงปลอดภัยของข้อมูล และเป็นไปตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
          ผู้ใช้งานโปรดใช้ระบบด้วยความระมัดระวัง การเข้าถึงหรือการนำข้อมูลของผู้อื่นไปใช้งานโดยมิชอบถือเป็นความผิดตามกฎหมาย และโปรดหลีกเลี่ยงการเปิดเผยข้อมูลส่วนบุคคลหรือข้อมูลสำคัญแก่บุคคลอื่นโดยไม่จำเป็น
        </p>
        <p style="color: #d32f2f; font-weight: 500;">
หากพบความผิดปกติหรือสงสัยว่ามีการเข้าถึงข้อมูลโดยไม่ได้รับอนุญาต โปรดแจ้งผู้ดูแลระบบทันที โทร.092-4058084 (ฝ่าย support ให้บริการทุกวัน 09:30-20:00 น.)
        </p>
      </div>
    `,
    icon: 'info',
    width: '600px',
    allowOutsideClick: false, 
    allowEscapeKey: false,    
    confirmButtonText: '<i class="material-icons" style="vertical-align:middle;">check_circle</i> รับทราบและตกลง',
    confirmButtonColor: '#1e3a8a', 
    customClass: {
      popup: 'swal-wide-popup' 
    }
  }).then((result) => {
    if (result.isConfirmed) {
      if (callback) callback(); // ทำงานต่อเมื่อกดตกลง
    }
  });
}
// [Block 4] JavaScript สำหรับดึงข้อมูลและสั่งพิมพ์

let currentVerifyDataCache = null; // เก็บข้อมูล Profile

// 1. ฟังก์ชันค้นหา (ปรับปรุงให้เก็บ Cache)
function doVerifySearch() {
    const verifySelectedYear = Number((document.getElementById('verifyFiscalYear') || {}).value || 0);
    if (![2569,2570].includes(verifySelectedYear)) { showAlert('กรุณาเลือกปีงบประมาณ 2569 หรือ 2570 ก่อนค้นหา', 'warning'); return; }

    const id = document.getElementById('verifyInputId').value.trim();
    if(!id) { showAlert('กรุณาระบุรหัสนักศึกษา', 'warning'); return; }

    const verifyRequestSerial = (window.__verifyFiscalRequestId = (window.__verifyFiscalRequestId || 0) + 1);
    showLoading();
    google.script.run.withSuccessHandler(res => {
        if (verifyRequestSerial !== window.__verifyFiscalRequestId || Number((document.getElementById('verifyFiscalYear') || {}).value) !== verifySelectedYear) { hideLoading(); return; }
        hideLoading();
        const resultArea = document.getElementById('verifyResultArea');
        const notFoundMsg = document.getElementById('vfNotFound');

        if (res.success && res.data) {
            const d = res.data;
            currentVerifyDataCache = d;
            const vyLabel = document.getElementById('vfSelectedYearLabel'); if (vyLabel) vyLabel.textContent = 'ข้อมูลรายชื่อประจำปีงบประมาณ พ.ศ. ' + verifySelectedYear; // เก็บข้อมูลไว้ใช้พิมพ์

            if(notFoundMsg) notFoundMsg.style.display = 'none';
            resultArea.style.display = 'block';

            // แสดงผลหน้าจอ (เหมือนเดิม)
            document.getElementById('vfName').textContent = d.fullName;
            document.getElementById('vfStudentId').textContent = d.studentId;
            document.getElementById('vfFaculty').textContent = d.faculty;
            document.getElementById('vfMajor').textContent = d.major || '-';
            document.getElementById('vfGpax').textContent = d.gpax || '-';
            document.getElementById('vfLoan').textContent = d.loan || '-';
            document.getElementById('vfScholar').textContent = d.scholarship || '-';
            document.getElementById('vfMobileLink').textContent = d.mobile || '-';
            document.getElementById('vfMobileLink').href = d.mobile ? `tel:${d.mobile}` : '#';
            document.getElementById('vfLine').textContent = d.line || '-';
            document.getElementById('vfFb').textContent = d.facebook || '-';
            document.getElementById('vfEmail').textContent = d.email || '-';
            document.getElementById('vfAgency').textContent = d.agency || 'ยังไม่ระบุ';
            document.getElementById('vfJobType').textContent = d.jobType || '-';
            document.getElementById('vfSkills').textContent = d.skills || '-';
            document.getElementById('vfReason').textContent = d.reason || '-';

        } else {
            currentVerifyDataCache = null;
            resultArea.style.display = 'none';
            if(notFoundMsg) notFoundMsg.style.display = 'block';
            showAlert((res && res.message) || 'ไม่พบรายชื่อในปีงบประมาณที่เลือก', 'error');
        }
    }).getStudentDetailsBySheet(token, id, verifySelectedYear);
}

function prepareAndPrintProfile() {
    if (!currentVerifyDataCache) {
        showAlert('กรุณาค้นหาข้อมูลนักศึกษาก่อน', 'warning');
        return;
    }

    const d = currentVerifyDataCache;
    const selectedVerifyFiscalYear = Number(d.fiscalYear || (document.getElementById('verifyFiscalYear') || {}).value);
    if (![2569,2570].includes(selectedVerifyFiscalYear)) { showAlert('กรุณาเลือกปีงบประมาณก่อนพิมพ์ประวัติ', 'warning'); return; }
    showLoading();
    
    // 🛡️ ดึง Token จากระบบ
    const token = sessionStorage.getItem('sessionToken');

    // เรียกดึงประวัติการทำงานของนักศึกษาคนนี้
    google.script.run.withSuccessHandler(resHistory => {
        hideLoading();
        
        // กรอกข้อมูลส่วนตัว
        var printFY=document.getElementById('ppFiscalYear'); if(printFY)printFY.textContent=String(selectedVerifyFiscalYear);
        document.getElementById('ppStudentId').textContent = d.studentId || '-';
        document.getElementById('ppName').textContent = d.fullName || '-';
        document.getElementById('ppFaculty').textContent = d.faculty || '-';
        document.getElementById('ppMajor').textContent = d.major || '-';
        document.getElementById('ppGpax').textContent = d.gpax || '-';
        document.getElementById('ppLoan').textContent = d.loan || '-';
        document.getElementById('ppScholar').textContent = d.scholarship || '-';
        document.getElementById('ppSkills').textContent = d.skills || '-';
        document.getElementById('ppJobType').textContent = d.jobType || '-';
        document.getElementById('ppReason').textContent = d.reason || '-';
        document.getElementById('ppPhone').textContent = d.mobile || '-';
        document.getElementById('ppEmail').textContent = d.email || '-';

        // วันที่พิมพ์ไทย
        const now = new Date();
        const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
        document.getElementById('ppPrintDate').textContent = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()+543}`;

        // สร้างตารางประวัติการทำงาน
        const tbody = document.getElementById('ppHistoryTableBody');
        tbody.innerHTML = ''; 

        let historyList = [];
        if (resHistory && resHistory.success && resHistory.data && resHistory.data.history) {
            historyList = resHistory.data.history;
        }

        // Payment history is year-scoped by WorkDate; rows without parseable dates are excluded.
        var verifyFiscalOfWorkDate = function(value) {
          var raw=String(value||'').trim(),m=raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/),y,mo,day;
          if(m){y=+m[1];mo=+m[2];day=+m[3];}
          else {m=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(!m)return null;day=+m[1];mo=+m[2];y=+m[3];}
          if(y>=2400)y-=543;
          var d=new Date(y,mo-1,day);
          if(d.getFullYear()!==y||d.getMonth()!==mo-1||d.getDate()!==day)return null;
          return y+543+(mo>=10?1:0);
        };
        historyList=historyList.filter(function(item){return verifyFiscalOfWorkDate(item.workDate)===selectedVerifyFiscalYear && String(item.status||'').trim()!=='ยกเลิก';});
        if (historyList.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; border: 1px solid #000;">- ไม่มีประวัติการทำงาน -</td></tr>`;
        } else {
            historyList.forEach((item, index) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="text-align:center; border:1px solid #000;">${index + 1}</td>
                    <td style="text-align:center; border:1px solid #000;">${item.workDate || '-'}</td>
                    <td style="border:1px solid #000; padding-left:10px;">${item.jobTitle || item.title || '-'}</td>
                    <td style="text-align:center; border:1px solid #000;">${item.department || item.jobAgency || '-'}</td>
                    <td style="text-align:right; padding-right:10px; border:1px solid #000;">${Number(item.amount).toLocaleString()}</td>
                `;
                tbody.appendChild(tr);
            });
        }

        // สั่งพิมพ์
        document.body.classList.add('print-mode-profile');
        window.print();
        document.body.classList.remove('print-mode-profile');

    }).withFailureHandler(err => {
        hideLoading();
        showAlert(err.message, 'error');
    }).getStudentPaymentHistoryAdmin(token, d.studentId); // 🛡️ แนบ Token
}
// --- Document Repository Variables ---
let allDocumentsCache = [];
let docYearToSelectAfterSave = '';
let docFiscalFilterInitialized = false;

function documentCurrentFiscalYear() {
    const date = new Date();
    return date.getFullYear() + 543 + (date.getMonth() >= 9 ? 1 : 0);
}
function documentFiscalYearForDate(dateText) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateText || ''));
    if (!match) return null;
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    const checked = new Date(Date.UTC(year, month - 1, day));
    if (checked.getUTCFullYear() !== year || checked.getUTCMonth() !== month - 1 || checked.getUTCDate() !== day) return null;
    return year + 543 + (month >= 10 ? 1 : 0);
}
function updateDocumentFiscalYearPreview() {
    const date = document.getElementById('docBookDate');
    const preview = document.getElementById('docFiscalYearPreview');
    const year = documentFiscalYearForDate(date && date.value);
    if (preview) preview.textContent = year ? `ปีงบประมาณ ${year} · เลขจัดเก็บออกโดยระบบอัตโนมัติ` : 'กรุณาเลือกวันที่ในหนังสือ';
}
function documentFiscalYearOf(doc) {
    const stored = Number(doc && doc.fiscalYear);
    if (stored > 2400) return stored;
    const candidates = [doc && doc.bookDate, doc && doc.createdAt];
    for (const candidate of candidates) {
        const raw = String(candidate || '').trim();
        let m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), year, month, day;
        if (m) { year=Number(m[1]); month=Number(m[2]); day=Number(m[3]); }
        else {
            m = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
            if (!m) continue;
            day=Number(m[1]); month=Number(m[2]); year=Number(m[3]);
        }
        if (year > 2400) year -= 543;
        const d = new Date(Date.UTC(year, month-1, day));
        if (year >= 1900 && month >= 1 && month <= 12 && day >= 1 && d.getUTCFullYear()===year && d.getUTCMonth()===month-1 && d.getUTCDate()===day)
            return year + 543 + (month >= 10 ? 1 : 0);
    }
    return '';
}
function documentEscapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
}
function populateDocumentFiscalYears(docs) {
    const select = document.getElementById('docFiscalYearFilter');
    if (!select) return;
    const chosen = docYearToSelectAfterSave || (docFiscalFilterInitialized ? select.value : String(documentCurrentFiscalYear()));
    const years = new Set([documentCurrentFiscalYear()]);
    (docs || []).forEach(d => {const year=documentFiscalYearOf(d);if (Number(year) > 2400) years.add(Number(year));});
    if (/^\d{4}$/.test(chosen)) years.add(Number(chosen));
    select.replaceChildren(new Option('ทุกปีงบประมาณ', ''));
    [...years].sort((a,b)=>b-a).forEach(y=>select.add(new Option('ปีงบประมาณ ' + y, String(y))));
    select.value = chosen;
    docYearToSelectAfterSave = '';
    docFiscalFilterInitialized = true;
}


// 1. Setup Navigation สำหรับหน้าจัดเก็บเอกสาร
setupNavClick('navDocumentRepo', 'documentRepoSection', () => {
    // เปลี่ยนมาใช้ฟังก์ชันที่ยุบรวมแล้วแทน
    populateMergedDepartments('docDeptFilter');
    populateMergedDepartments('docOwnerDept');
    // โหลดข้อมูลเอกสาร
    loadDocuments();
});

// Document upload/delete handlers; list rendering is implemented once below with fiscal-year filtering.

// 5. เปิด Modal เพิ่มเอกสาร
function openAddDocumentModal() {
    document.getElementById('addDocumentForm').reset();
    
    // ตั้งค่าวันที่เริ่มต้นเป็น "วันนี้"
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    document.getElementById('docBookDate').value = `${yyyy}-${mm}-${dd}`;
    updateDocumentFiscalYearPreview();
    
    // ตั้งค่าหน่วยงานเริ่มต้นถ้าเป็น Staff (ระบบจะแปลงชื่องานย่อยเป็น 'งานสวัสดิการนักศึกษา' ให้อัตโนมัติ)
    if(currentUser.role === 'staff') {
        const mappedAgency = getOfficialAgencyName(currentUser.faculty);
        document.getElementById('docOwnerDept').value = mappedAgency;
    }
    
    document.getElementById('addDocumentModal').style.display = 'flex';
}

// 6. ส่วนควบคุมการส่งฟอร์มบันทึกเอกสาร
document.getElementById('addDocumentForm').addEventListener('submit', function(e) {
    e.preventDefault();

    const fileInput = document.getElementById('docFile');
    if (fileInput.files.length === 0) {
        showAlert('กรุณาเลือกไฟล์เอกสาร', 'warning');
        return;
    }

    const file = fileInput.files[0];
    const maxMB = 15; // กำหนดเพดานไฟล์ที่ 15MB สำหรับ GAS
    if (file.size > maxMB * 1024 * 1024) {
        showAlert(`ไฟล์มีขนาดใหญ่เกินไป (จำกัดไม่เกิน ${maxMB}MB)`, 'error');
        return;
    }

    showLoading(); 

    const reader = new FileReader();
    reader.onload = function(e) {
        // เตรียมข้อมูลส่งไป Server
        const payload = {
            bookNo: document.getElementById('docBookNo').value,
            bookDate: document.getElementById('docBookDate').value,
            subject: document.getElementById('docSubject').value,
            department: document.getElementById('docOwnerDept').value,
            category: document.getElementById('docCategory').value,
            fileName: file.name,
            mimeType: file.type,
            fileContent: e.target.result, // ส่งก้อน Base64 ทั้งก้อนไป (Backend จะจัดการตัดหัวเอง)
            uploader: currentUser.firstName 
        };

        // 🛡️ ดึง Token จากระบบ (sessionStorage)
        const token = sessionStorage.getItem('sessionToken');

        if (!token) {
            hideLoading();
            showAlert('ไม่พบเซสชั่นการใช้งาน กรุณา Login ใหม่', 'error');
            return;
        }

        // เรียกฟังก์ชัน Server โดยส่ง Token เป็นตัวแรก
        google.script.run
            .withSuccessHandler(res => {
                hideLoading();
                if (res.success) {
                    document.getElementById('addDocumentModal').style.display = 'none';
                    showAlert(res.message, 'success');
                    docYearToSelectAfterSave = String(res.fiscalYear || '');
                    loadDocuments(); // รีโหลดตาราง
                } else {
                    showAlert(res.message, 'error');
                }
            })
            .withFailureHandler(err => {
                hideLoading();
                showAlert('การเชื่อมต่อล้มเหลว: ' + err, 'error');
            })
            .saveDocumentWithFile(token, payload); // 🛡️ ส่ง 2 ค่าตามลำดับ
    };
    
    reader.readAsDataURL(file);
});

// 7. ลบเอกสาร
function deleteDocument(docId, fileName) {
    Swal.fire({
        title: 'ยืนยันการลบ',
        text: `ต้องการลบเอกสาร "${fileName}" ใช่หรือไม่`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'ลบ',
        cancelButtonText: 'ยกเลิก'
    }).then((result) => {
        if (result.isConfirmed) {
            showLoading();
            google.script.run.withSuccessHandler(res => {
                hideLoading();
                if(res.success) {
                    showAlert('ลบเรียบร้อย', 'success');
                    loadDocuments();
                } else {
                    showAlert('เกิดข้อผิดพลาด', 'error');
                }
            }).deleteDocument(sessionStorage.getItem('sessionToken'), docId); // *ต้องมีฟังก์ชันนี้ใน Code.gs
        }
    });
}
// --- Document Pagination Variables ---
let currentDocPage = 1;
let docRowsPerPage = 10;
let filteredDocsCache = []; // เก็บผลลัพธ์การค้นหาเพื่อแบ่งหน้า

// 1. ฟังก์ชันเปลี่ยนจำนวนแถว
function changeDocRowsPerPage() {
    docRowsPerPage = parseInt(document.getElementById('docRowsPerPage').value);
    currentDocPage = 1;
    renderDocumentTableWithPagination();
}

// 2. ปรับปรุงฟังก์ชัน Filter ให้ฉลาดขึ้น (มองเห็นงานย่อยเป็นงานหลัก)
function filterDocuments() {
    const search = document.getElementById('docSearchInput').value.toLowerCase().trim();
    const dept = document.getElementById('docDeptFilter').value; // จะได้ค่า "งานสวัสดิการนักศึกษา"
    const type = document.getElementById('docTypeFilter').value;
    const fiscal = document.getElementById('docFiscalYearFilter')?.value || '';

    filteredDocsCache = allDocumentsCache.filter(doc => {
        // แปลงชื่อหน่วยงานของเอกสารเก่าที่เป็นงานย่อย ให้เป็นชื่องานหลักก่อนตรวจสอบ
        let docDeptMapped = getOfficialAgencyName(doc.department || '');

        const matchSearch = [doc.archiveNo,doc.bookNo,doc.subject,doc.department,doc.uploader].join(' ').toLowerCase().includes(search);
        const matchFiscal = !fiscal || String(documentFiscalYearOf(doc) || '') === fiscal;
        // เช็คกับชื่อที่ถูกแปลงแล้ว
        const matchDept = dept === "" || docDeptMapped === dept; 
        const matchType = type === "" || doc.category === type;
        
        return matchSearch && matchDept && matchType && matchFiscal;
    });

    currentDocPage = 1;
    renderDocumentTableWithPagination();
}

// 3. ฟังก์ชันวาดตารางแบบมีแบ่งหน้า (พร้อมรันเลขลำดับจากท้ายมาบน / มากไปน้อย)
function renderDocumentTableWithPagination() {
    const docs = filteredDocsCache || [];
    const tbody = document.querySelector('#documentTable tbody');
    const noData = document.getElementById('noDocData');
    const pagination = document.getElementById('docPagination');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (docs.length === 0) {
        if (noData) noData.style.display = 'block';
        if (pagination) pagination.style.display = 'none';
        return;
    }

    if (noData) noData.style.display = 'none';
    if (pagination) pagination.style.display = 'flex';

    const start = (currentDocPage - 1) * docRowsPerPage;
    const displayedDocs = docs.slice(start, start + docRowsPerPage);

    displayedDocs.forEach((doc, index) => {
        const tr = document.createElement('tr');
        const seqNo = docs.length - (start + index);
        const displayDept = getOfficialAgencyName(doc.department || '-');
        const safeDocUrl = /^https:\/\/(?:drive\.google\.com|docs\.google\.com)\//i.test(String(doc.fileUrl || '')) ? String(doc.fileUrl) : '';

        tr.innerHTML = `
            <td style="text-align:center; font-weight:600; color:#555;">${seqNo}</td>
            <td style="font-weight:600;">${documentEscapeHtml(doc.bookNo || '-')}</td>
            <td><div style="font-weight:600;color:#333;">${documentEscapeHtml(doc.subject || '-')}</div></td>
            <td>${documentEscapeHtml(displayDept)}</td>
            <td style="text-align:center;">
                ${safeDocUrl
                    ? `<a href="${documentEscapeHtml(safeDocUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-info" style="padding:5px 9px;font-size:12px;text-decoration:none;color:#fff;white-space:nowrap;"><i class="material-icons" style="font-size:14px;vertical-align:middle;">attach_file</i> เปิดไฟล์</a>`
                    : '<span style="color:#999;">ไม่มีไฟล์</span>'}
            </td>
        `;

        const actionCell = document.createElement('td');
        actionCell.style.textAlign = 'center';
        actionCell.style.whiteSpace = 'nowrap';

        const detailsBtn = document.createElement('button');
        detailsBtn.type = 'button';
        detailsBtn.className = 'btn btn-primary';
        detailsBtn.style.cssText = 'padding:5px 9px;font-size:12px;margin:2px;';
        detailsBtn.innerHTML = '<i class="material-icons" style="font-size:14px;vertical-align:middle;">visibility</i> ดูรายละเอียด';
        detailsBtn.addEventListener('click', () => openDocumentDetails(doc.id));

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'btn btn-danger';
        deleteBtn.style.cssText = 'padding:5px 9px;font-size:12px;margin:2px;';
        deleteBtn.innerHTML = '<i class="material-icons" style="font-size:14px;vertical-align:middle;">delete</i> ลบ';
        deleteBtn.addEventListener('click', () => deleteDocument(doc.id, doc.fileName || doc.bookNo || 'เอกสาร'));

        actionCell.append(detailsBtn, deleteBtn);
        tr.appendChild(actionCell);
        tbody.appendChild(tr);
    });

    renderDocPaginationButtons(docs.length);
}

// แสดงรายละเอียดเอกสารฉบับเต็ม โดยอ่านจากข้อมูลรายการที่โหลดไว้แล้ว
function openDocumentDetails(docId) {
    const doc = (allDocumentsCache || []).find(item => String(item.id) === String(docId));
    if (!doc) {
        showAlert('ไม่พบรายละเอียดเอกสาร กรุณาโหลดรายการใหม่', 'warning');
        return;
    }

    const fiscalYear = documentFiscalYearOf(doc);
    const bookDate = doc.bookDate ? formatDate(String(doc.bookDate).split('T')[0]) : '-';
    const detailValues = {
        docDetailArchiveNo: doc.archiveNo || 'เอกสารเดิม (ไม่มีเลขจัดเก็บ)',
        docDetailFiscalYear: fiscalYear ? 'พ.ศ. ' + fiscalYear : '-',
        docDetailCreatedAt: doc.createdAt || '-',
        docDetailBookNo: doc.bookNo || '-',
        docDetailBookDate: bookDate,
        docDetailSubject: doc.subject || '-',
        docDetailDepartment: getOfficialAgencyName(doc.department || '-'),
        docDetailCategory: doc.category || '-',
        docDetailUploader: doc.uploader || '-'
    };

    Object.keys(detailValues).forEach(id => {
        const element = document.getElementById(id);
        if (element) element.textContent = detailValues[id];
    });

    const fileLink = document.getElementById('docDetailFileLink');
    const fileMissing = document.getElementById('docDetailFileMissing');
    const safeDocUrl = /^https:\/\/(?:drive\.google\.com|docs\.google\.com)\//i.test(String(doc.fileUrl || '')) ? String(doc.fileUrl) : '';
    if (fileLink) {
        if (safeDocUrl) {
            fileLink.href = safeDocUrl;
            fileLink.style.display = 'inline-flex';
        } else {
            fileLink.removeAttribute('href');
            fileLink.style.display = 'none';
        }
    }
    if (fileMissing) fileMissing.style.display = safeDocUrl ? 'none' : 'inline';

    const modal = document.getElementById('documentDetailModal');
    if (modal) modal.style.display = 'flex';
}

function closeDocumentDetails() {
    const modal = document.getElementById('documentDetailModal');
    if (modal) modal.style.display = 'none';
}

// 4. สร้างปุ่มเปลี่ยนหน้า (คล้าย User Pagination)
function renderDocPaginationButtons(totalItems) {
    const totalPages = Math.ceil(totalItems / docRowsPerPage);
    const container = document.getElementById('docPageButtons');
    const info = document.getElementById('docPageInfo');
    
    container.innerHTML = '';
    info.textContent = `หน้า ${currentDocPage} / ${totalPages} (รวม ${totalItems} รายการ)`;

    // ปุ่มย้อนกลับ
    const prevBtn = document.createElement('button');
    prevBtn.className = 'page-btn';
    prevBtn.innerHTML = '<i class="material-icons" style="font-size:14px; vertical-align:middle;">chevron_left</i>';
    prevBtn.disabled = currentDocPage === 1;
    prevBtn.onclick = () => { currentDocPage--; renderDocumentTableWithPagination(); };
    container.appendChild(prevBtn);

    // ปุ่มตัวเลข (แสดงแบบย่อ ถ้าหน้าเยอะ)
    const createPageBtn = (i) => {
        const btn = document.createElement('button');
        btn.className = `page-btn ${i === currentDocPage ? 'active' : ''}`;
        btn.textContent = i;
        btn.onclick = () => { currentDocPage = i; renderDocumentTableWithPagination(); };
        container.appendChild(btn);
    };

    if (totalPages <= 7) {
        for (let i = 1; i <= totalPages; i++) createPageBtn(i);
    } else {
        // Logic ย่อหน้าแบบ ... (1 2 ... 5 ... 10)
        createPageBtn(1);
        if (currentDocPage > 3) container.appendChild(document.createTextNode('...'));
        
        let start = Math.max(2, currentDocPage - 1);
        let end = Math.min(totalPages - 1, currentDocPage + 1);
        
        for (let i = start; i <= end; i++) createPageBtn(i);
        
        if (currentDocPage < totalPages - 2) container.appendChild(document.createTextNode('...'));
        createPageBtn(totalPages);
    }

    const nextBtn = document.createElement('button');
    nextBtn.className = 'page-btn';
    nextBtn.innerHTML = '<i class="material-icons" style="font-size:14px; vertical-align:middle;">chevron_right</i>';
    nextBtn.disabled = currentDocPage === totalPages || totalPages === 0;
    nextBtn.onclick = () => { currentDocPage++; renderDocumentTableWithPagination(); };
    container.appendChild(nextBtn);
}

function loadDocuments() {
    showLoading();
    google.script.run.withSuccessHandler(data => {
        hideLoading();
        if (!data || data.length === 0) {
            allDocumentsCache = [];
            populateDocumentFiscalYears([]);
            filteredDocsCache = [];
            renderDocumentTableWithPagination();
            return;
        }
        allDocumentsCache = data;
        // The API already returns newest entries first; Thai-formatted dates should not be parsed with new Date().
        populateDocumentFiscalYears(allDocumentsCache);
        filterDocuments(); // เรียก Filter เพื่อเริ่มวาดตารางหน้า 1
    }).withFailureHandler(err => {
        hideLoading();
        showAlert('โหลดไม่สำเร็จ: ' + err.message, 'error');
    }).getAllDocumentsV2(sessionStorage.getItem('sessionToken'));
}
// ฟังก์ชันเมื่อกดปุ่ม "ตรวจสอบ" (ใน index.html)
document.getElementById('eligibilityForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const studentId = document.getElementById('checkEligibleId').value.trim();
    
    if(!studentId) return;

    showLoading();

    google.script.run.withSuccessHandler(res => {
        hideLoading();
        if (res.allowed) {
            Swal.fire({
                icon: 'success',
                title: 'ยืนยันสิทธิ์สำเร็จ',
                text: 'ท่านมีสิทธิ์ลงทะเบียนใช้งานระบบ',
                timer: 1500,
                showConfirmButton: false
            }).then(() => {
                showSection('signupSection');
                
                // 1. รหัสนักศึกษา (ยังคงดึงมาและล็อกไว้ เพื่อความถูกต้อง)
                document.getElementById('signupStudentId').value = studentId;
                document.getElementById('signupStudentId').readOnly = true; 
                document.getElementById('signupStudentId').style.backgroundColor = "#e9ecef";

                // 2. ส่วนข้อมูลอื่นๆ
                if (res.data) {
                    // คำนำหน้า (ถ้าต้องการให้เลือกเอง ก็ลบบรรทัดนี้ออกครับ)
                    if(res.data.prefix) document.getElementById('signupPrefix').value = res.data.prefix;

                    // --- [จุดที่แก้ไข] ไม่ต้องดึงชื่อ-สกุล มาใส่ (ปล่อยให้ User พิมพ์เอง) ---
                    // document.getElementById('signupFirstName').value = res.data.firstName;  <-- คอมเมนต์ออกหรือลบ
                    // document.getElementById('signupLastName').value = res.data.lastName;    <-- คอมเมนต์ออกหรือลบ
                    
                    // สั่งเคลียร์ค่าให้ว่าง (เผื่อมีค่าตกค้าง)
                    document.getElementById('signupFirstName').value = '';
                    document.getElementById('signupLastName').value = '';

                    // คณะ (ถ้าข้อมูลคณะถูกต้อง แนะนำให้คงไว้ครับ แต่ถ้าผิดก็ลบออกได้เช่นกัน)
                    if(res.data.faculty) document.getElementById('signupFaculty').value = res.data.faculty;
                }
            });
        } else {
            Swal.fire({
                icon: 'error',
                title: 'ไม่สามารถลงทะเบียนได้',
                text: res.message,
                confirmButtonColor: '#d33'
            });
        }
    }).withFailureHandler(err => {
        hideLoading();
        showAlert('เกิดข้อผิดพลาด: ' + err.message, 'error');
    }).checkStudentEligibilityForSignup(studentId);
});
setupNavClick('navFeedback', 'feedbackSection', () => {
    document.getElementById('feedbackForm').reset();
});

setupNavClick('navFeedbackReport', 'feedbackReportSection', () => {
    loadFeedbackReport();
    checkAdminFeedbackToggleStatus(); // ดึงสถานะปุ่มเปิด-ปิดมาโชว์แอดมิน
});
// ส่งข้อมูลประเมิน
document.getElementById('feedbackForm').addEventListener('submit', (e) => {
    e.preventDefault();
    
    // เช็คว่าตอบครบหรือยัง
    for(let i=1; i<=10; i++) {
        if (!document.querySelector(`input[name="q${i}"]:checked`)) {
            showAlert(`กรุณาให้คะแนนในข้อที่ ${i} ด้วยครับ`, 'warning');
            return;
        }
    }

    const data = {
        userId: currentUser.id,
        userName: `${currentUser.prefix}${currentUser.firstName} ${currentUser.lastName}`,
        userRole: currentUser.role,
        faculty: currentUser.faculty,
        q1: document.querySelector('input[name="q1"]:checked').value,
        q2: document.querySelector('input[name="q2"]:checked').value,
        q3: document.querySelector('input[name="q3"]:checked').value,
        q4: document.querySelector('input[name="q4"]:checked').value,
        q5: document.querySelector('input[name="q5"]:checked').value,
        q6: document.querySelector('input[name="q6"]:checked').value,
        q7: document.querySelector('input[name="q7"]:checked').value,
        q8: document.querySelector('input[name="q8"]:checked').value,
        q9: document.querySelector('input[name="q9"]:checked').value,
        q10: document.querySelector('input[name="q10"]:checked').value,
        comment: document.getElementById('feedbackText').value
    };

    showLoading();
    google.script.run.withSuccessHandler(res => {
        hideLoading();
        if(res.success) {
            Swal.fire({
                icon: 'success',
                title: 'ขอบคุณสำหรับคำประเมิน',
                text: 'ข้อมูลของท่านถูกส่งเรียบร้อยแล้ว',
                confirmButtonColor: '#28a745'
            }).then(() => {
                showSection('userDashboardSection'); 
            });
            document.getElementById('feedbackForm').reset();
        } else {
            showAlert(res.message, 'error');
        }
    }).saveFeedback(data);
});
// 1. เชื่อมต่อเมนู
setupNavClick('navFeedbackReport', 'feedbackReportSection', () => {
    loadFeedbackReport();
});

function loadFeedbackReport() {
    const root = document.getElementById('feedbackReportSection');
    let selector = document.getElementById('feedbackFiscalYear');
    if (!selector) {
        selector = document.createElement('select'); selector.id='feedbackFiscalYear'; selector.className='clean-input';
        const d=new Date(), fy=d.getFullYear()+543+(d.getMonth()>=9?1:0);
        for(let y=fy;y>=fy-5;y--) selector.add(new Option('ปีงบประมาณ '+y,y));
        selector.onchange=loadFeedbackReport; root.prepend(selector);
    }
    const year=selector.value;
    ['fbTotalUsers','fbGrandAvg',...Array.from({length:10},(_,i)=>'avgQ'+(i+1))].forEach(id=>{const e=document.getElementById(id);if(e)e.textContent='—';});
    document.querySelector('#feedbackTable tbody').textContent='';
    showLoading();
    google.script.run.withSuccessHandler(res => {
        hideLoading();
        if(selector.value!==year)return;
        const tbody = document.querySelector('#feedbackTable tbody');
        tbody.innerHTML = '';

        if (!res.success || !res.data || res.data.length === 0) {
            document.getElementById('noFeedbackData').style.display = 'block';
            return;
        }
        
        document.getElementById('noFeedbackData').style.display = 'none';

        document.getElementById('fbTotalUsers').innerText = res.stats.total;
        document.getElementById('fbGrandAvg').innerText = res.stats.avgTotal;
        
        // เติมคะแนน 10 ข้อ
        for(let i=1; i<=10; i++) {
            let el = document.getElementById(`avgQ${i}`);
            if(el) el.innerText = res.stats[`avgQ${i}`];
        }

        res.data.forEach(item => {
            let dateStr = item.timestamp;
            try {
                let d = new Date(item.timestamp);
                dateStr = d.toLocaleDateString('th-TH') + " " + d.toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'});
            } catch(e){}

            let color = item.avgScore >= 4 ? 'green' : (item.avgScore >= 3 ? 'orange' : 'red');

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><small style="color:#666;">${dateStr}</small></td>
                <td>
                    <div style="font-weight:bold;">${item.name}</div>
                    <small style="color:#1976D2;">${item.faculty}</small>
                </td>
                <td style="text-align:center;">
                    <span style="font-weight:bold; color:${color}; font-size:16px;">${item.avgScore}</span>
                </td>
                <td style="color:#444;">${item.comment || '-'}</td>
            `;
            tbody.appendChild(tr);
        });

    }).withFailureHandler(err=>{hideLoading();showAlert(err.message || String(err),"error");}).getFeedbackReport(Number(year));
}

// ดึงสถานะมาอัปเดตปุ่มสวิตช์ในหน้าแอดมิน
function checkAdminFeedbackToggleStatus() {
    google.script.run.withSuccessHandler(res => {
        const btn = document.getElementById('toggleFeedbackBtn');
        const txt = document.getElementById('feedbackStatusText');
        if(btn && txt) {
            btn.checked = res.isOpen;
            txt.textContent = res.isOpen ? "สถานะ: เปิดให้ประเมิน" : "สถานะ: ปิดการประเมิน";
            txt.style.color = res.isOpen ? "#059669" : "#dc2626";
        }
    }).getFeedbackStatus();
}

// เมื่อแอดมินกดเปิด-ปิดสวิตช์
function changeFeedbackStatus(el) {
    const isChecked = el.checked;
    showLoading();
    google.script.run.withSuccessHandler(res => {
        hideLoading();
        if(res.success) {
            showAlert(isChecked ? 'เปิดระบบประเมินแล้ว' : 'ปิดระบบประเมินแล้ว');
            checkAdminFeedbackToggleStatus();
        }
    }).setFeedbackStatus(isChecked);
}

// ฟังก์ชันเช็คการแสดงผลปุ่มทำแบบประเมิน
function applyFeedbackMenuVisibility() {
    const navItem = document.getElementById('navFeedback').closest('li');
    
    // 1. ถ้าเป็น "แอดมิน" หรือ "ผู้บริหาร" ให้บังคับซ่อนเมนูทำประเมินไปเลย (ให้ดูแค่หน้า Report พอ)
    if(currentUser && (currentUser.role === 'admin' || currentUser.role === 'executive')) {
        navItem.style.display = 'none';
        navItem.classList.remove('show');
        return;
    }

    // 2. ถ้าเป็น "หน่วยงาน (Staff)" ให้มองเห็นเมนูเพื่อเข้าไปประเมินได้
    if(currentUser && currentUser.role === 'staff') {
        navItem.style.display = '';
        navItem.classList.add('show');
        return;
    }

    // 3. ถ้าเป็น "นักศึกษา (User)" ต้องดึงสถานะเปิด/ปิดจากระบบมาเช็ค
    google.script.run.withSuccessHandler(res => {
        if(res.isOpen) {
            navItem.style.display = '';
            navItem.classList.add('show');
        } else {
            navItem.style.display = 'none'; // ถ้าแอดมินปิดสวิตช์ ก็ซ่อนเมนูนี้ทิ้ง
            navItem.classList.remove('show');
        }
    }).getFeedbackStatus();
}
// --- ตัวแปร Global สำหรับเก็บข้อมูล (ต้องอยู่นอกฟังก์ชัน) ---
// Payment Correction: one work item per row, year filters, safe actions and audit history.
let pcUi_={items:[],history:[],page:0,size:10,selected:new Set(),request:0,busy:false,ready:false,view:'submitted'};
const pcEl_=id=>document.getElementById(id);
function pcRpc_(name,...args){return new Promise((resolve,reject)=>{const token=sessionStorage.getItem('sessionToken');if(!token){reject(new Error('กรุณาเข้าสู่ระบบใหม่'));return;}google.script.run.withSuccessHandler(r=>{if(r&&r.success===true)resolve(r);else reject(new Error(r&&r.message||'ไม่สามารถดำเนินการได้'));}).withFailureHandler(reject)[name](token,...args);});}
function pcNorm_(v){return String(v??'').normalize('NFC').toLowerCase().replace(/[๐-๙]/g,d=>String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d))).replace(/[\s'’\u200b\u200c\u200d\ufeff]/g,'');}
function pcKey_(r){return r.source+'|'+r.row;}
function pcMoney_(v){return Number(v||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});}
function pcStatus_(v){return ({Submitted:'ส่งเบิก รอตรวจสอบ',Pending:'คืนแก้ไข / รอส่งเบิก',Approved:'อนุมัติแล้ว',cancelled:'ยกเลิก',DONE:'บันทึกสำเร็จ',PENDING:'ต้องตรวจสอบผลการบันทึก',REQUESTED:'รอตรวจสอบทางการเงิน'})[v]||v||'-';}
function pcAction_(v){return ({return:'คืนรายการ',cancel:'ยกเลิก / จำหน่าย',revoke:'เพิกถอนการอนุมัติ',review:'ส่งตรวจสอบการเงิน'})[v]||v;}
function pcBuild_(){const root=pcEl_('manageSubmittedSection');if(!root||pcEl_('pcTable'))return;
 root.innerHTML=`<style>
 #manageSubmittedSection .pc-shell{--pc-line:#d8e1ec;--pc-soft:#f5f8fc;--pc-muted:#64748b;--pc-text:#172b45;--pc-primary:#174a84;--pc-primary-2:#2563eb;--pc-accent:#eef5ff;--pc-shadow:0 18px 40px rgba(15,23,42,.08);color:var(--pc-text)}
 #manageSubmittedSection .pc-shell *,.pc-detail *{box-sizing:border-box}
 #manageSubmittedSection .pc-shell button:disabled,.pc-detail button:disabled{opacity:.42!important;cursor:not-allowed!important;box-shadow:none!important;pointer-events:none}
 #manageSubmittedSection .pc-shell .btn{border-radius:12px;font-weight:600;transition:.18s ease;box-shadow:none}
 #manageSubmittedSection .pc-shell .btn:hover{transform:translateY(-1px)}
 #manageSubmittedSection .pc-shell .btn-primary{background:linear-gradient(135deg,var(--pc-primary),var(--pc-primary-2));border-color:var(--pc-primary);color:#fff}
 #manageSubmittedSection .pc-shell .btn-secondary{background:#fff;color:#334155;border:1px solid var(--pc-line)}
 #manageSubmittedSection .pc-shell .btn-info{background:#eef5ff;color:#174a84;border:1px solid #cfe0f6}
 #manageSubmittedSection .pc-shell .btn-warning{background:#fff4d8;color:#8a5a00;border:1px solid #efd594}
 #manageSubmittedSection .pc-shell .btn-danger{background:#fff1f2;color:#b42318;border:1px solid #f4c1c7}
 #manageSubmittedSection .pc-shell .btn-success{background:#e8f7ed;color:#166534;border:1px solid #b9e0c5}
 #manageSubmittedSection .pc-shell .pc-hero{background:linear-gradient(135deg,#163d66,#2563eb);border-radius:22px;padding:22px 24px;color:#fff;box-shadow:var(--pc-shadow);margin-bottom:18px;position:relative;overflow:hidden}
 #manageSubmittedSection .pc-shell .pc-hero:after{content:'';position:absolute;right:-40px;top:-30px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.08)}
 #manageSubmittedSection .pc-shell .pc-hero:before{content:'';position:absolute;right:90px;bottom:-55px;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.08)}
 #manageSubmittedSection .pc-shell .pc-hero-main{position:relative;z-index:1;display:flex;justify-content:space-between;gap:18px;align-items:flex-start;flex-wrap:wrap}
 #manageSubmittedSection .pc-shell .pc-hero-title{display:flex;gap:14px;align-items:flex-start}
 #manageSubmittedSection .pc-shell .pc-hero-icon{width:54px;height:54px;border-radius:16px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;flex-shrink:0;backdrop-filter:blur(4px)}
 #manageSubmittedSection .pc-shell .pc-hero-icon .material-icons{font-size:28px}
 #manageSubmittedSection .pc-shell .pc-hero h2{margin:0 0 6px;font-size:26px;line-height:1.25;overflow-wrap:anywhere}
 #manageSubmittedSection .pc-shell .pc-hero p{margin:0;color:rgba(255,255,255,.9);line-height:1.6;max-width:760px}
 #manageSubmittedSection .pc-shell .pc-hero-badges{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;position:relative;z-index:1}
 #manageSubmittedSection .pc-shell .pc-badge{display:inline-flex;align-items:center;gap:7px;border-radius:999px;padding:8px 12px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.18);font-size:12px;font-weight:600;backdrop-filter:blur(4px)}
 #manageSubmittedSection .pc-shell .pc-badge .material-icons{font-size:17px}
 #manageSubmittedSection .pc-shell .pc-shell-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
 #manageSubmittedSection .pc-shell .pc-card{background:#fff;border:1px solid var(--pc-line);border-radius:20px;box-shadow:0 10px 28px rgba(15,23,42,.05);overflow:hidden}
 #manageSubmittedSection .pc-shell .pc-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;padding:18px 20px 0 20px;flex-wrap:wrap}
 #manageSubmittedSection .pc-shell .pc-card-head h3{margin:0;font-size:18px;color:#163d66}
 #manageSubmittedSection .pc-shell .pc-card-head p{margin:6px 0 0;color:var(--pc-muted);font-size:13px;line-height:1.6}
 #manageSubmittedSection .pc-shell .pc-card-body{padding:18px 20px 20px 20px}
 #manageSubmittedSection .pc-shell .pc-intro{display:grid;grid-template-columns:1.3fr .7fr;gap:14px;padding:16px 20px 20px 20px}
 #manageSubmittedSection .pc-shell .pc-note{background:var(--pc-soft);border:1px solid #e6edf5;border-radius:16px;padding:14px 16px;color:#334155;font-size:13px;line-height:1.7}
 #manageSubmittedSection .pc-shell .pc-note strong{color:#163d66}
 #manageSubmittedSection .pc-shell .pc-quick-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 #manageSubmittedSection .pc-shell .pc-quick-item{border:1px solid #e7eef6;background:#fff;border-radius:14px;padding:12px 13px}
 #manageSubmittedSection .pc-shell .pc-quick-item b{display:block;font-size:13px;color:#163d66;margin-bottom:4px}
 #manageSubmittedSection .pc-shell .pc-quick-item span{display:block;color:#64748b;font-size:12px;line-height:1.5}
 #manageSubmittedSection .pc-tabs{display:flex;flex-wrap:wrap;gap:8px;padding:0 20px 18px 20px;border-bottom:1px solid #eef2f7}
 #manageSubmittedSection .pc-tabs .btn{margin:0;padding:11px 14px;font-size:13px;border-radius:12px;border:1px solid var(--pc-line)}
 #manageSubmittedSection .pc-tabs .btn[aria-pressed="true"]{background:linear-gradient(135deg,var(--pc-primary),var(--pc-primary-2));color:#fff;border-color:#1f5fa7}
 #manageSubmittedSection .pc-panel{border:1px solid var(--pc-line);border-radius:18px;padding:18px;background:#fff;box-shadow:0 8px 24px rgba(15,23,42,.04)}
 #manageSubmittedSection .pc-panel-title{font-size:16px;font-weight:700;margin:0 0 14px;color:#173b61}
 #manageSubmittedSection .pc-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 16px}
 #manageSubmittedSection .pc-filters .clean-input-group{margin:0;min-width:0}
 #manageSubmittedSection .pc-filters .clean-input{width:100%;min-height:44px;box-sizing:border-box;border-radius:12px;border:1px solid #d9e3ef;background:#fbfdff}
 #manageSubmittedSection .pc-filter-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:16px}
 #manageSubmittedSection .pc-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:16px}
 #manageSubmittedSection .pc-metric{position:relative;border:1px solid #dce6f3;border-radius:18px;padding:16px;background:linear-gradient(180deg,#fff,#f8fbff);box-shadow:0 8px 20px rgba(15,23,42,.04);min-width:0;overflow:hidden}
 #manageSubmittedSection .pc-metric:before{content:'';position:absolute;top:0;left:0;width:100%;height:4px;background:linear-gradient(90deg,#1d4ed8,#60a5fa)}
 #manageSubmittedSection .pc-metric-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
 #manageSubmittedSection .pc-metric span{display:block;font-size:12px;color:var(--pc-muted)}
 #manageSubmittedSection .pc-metric strong{display:block;font-size:23px;line-height:1.2;margin-top:8px;overflow-wrap:anywhere;color:#163d66}
 #manageSubmittedSection .pc-metric i{width:42px;height:42px;border-radius:13px;display:inline-flex;align-items:center;justify-content:center;background:#eaf2ff;color:#1f5fa7;font-size:22px;flex-shrink:0}
 #manageSubmittedSection .pc-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:14px;padding:14px 16px;background:linear-gradient(180deg,#f9fbff,#f3f7fc);border:1px solid #dde7f2;border-radius:18px}
 #manageSubmittedSection .pc-toolbar-label{font-size:13px;font-weight:700;margin-right:auto;flex:1 1 220px;color:#163d66}
 #manageSubmittedSection .pc-toolbar .btn,#manageSubmittedSection .pc-filter-actions .btn,#manageSubmittedSection .pc-history-actions .btn{margin:0;min-height:38px;font-size:13px;padding:8px 14px}
 #manageSubmittedSection .pc-table-wrap{overflow-x:auto;border:1px solid #dfe7f2;border-radius:18px;background:#fff}
 #manageSubmittedSection #pcTable{width:100%;min-width:1080px;border-collapse:separate;border-spacing:0;table-layout:fixed;margin:0;font-size:13px}
 #manageSubmittedSection #pcTable th{background:#f1f6fb;color:#1f3f63;text-align:left;font-weight:700;white-space:normal;padding:13px 10px;border-bottom:1px solid #e3ebf5}
 #manageSubmittedSection #pcTable th:first-child{border-top-left-radius:18px}
 #manageSubmittedSection #pcTable th:last-child{border-top-right-radius:18px}
 #manageSubmittedSection #pcTable td{padding:12px 10px;vertical-align:middle;overflow-wrap:anywhere;white-space:normal;border-bottom:1px solid #edf2f7;line-height:1.5;background:#fff}
 #manageSubmittedSection #pcTable tbody tr:hover td{background:#fafcff}
 #manageSubmittedSection #pcTable tr:last-child td{border-bottom:0}
 #manageSubmittedSection #pcTable tr.pc-selected td{background:#edf5ff}
 #manageSubmittedSection #pcTable th:nth-child(1){width:7%}
 #manageSubmittedSection #pcTable th:nth-child(2){width:11%}
 #manageSubmittedSection #pcTable th:nth-child(3){width:15%}
 #manageSubmittedSection #pcTable th:nth-child(4){width:15%}
 #manageSubmittedSection #pcTable th:nth-child(5){width:10%;text-align:right}
 #manageSubmittedSection #pcTable th:nth-child(6){width:13%}
 #manageSubmittedSection #pcTable th:nth-child(7){width:13%}
 #manageSubmittedSection #pcTable th:nth-child(8){width:16%;text-align:center}
 #manageSubmittedSection .pc-number{display:flex;align-items:center;gap:7px;white-space:nowrap}
 #manageSubmittedSection .pc-number input{width:16px;height:16px;flex-shrink:0;margin:0;accent-color:#245b96;cursor:pointer}
 #manageSubmittedSection .pc-money{text-align:right;font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap!important;color:#163d66}
 #manageSubmittedSection .pc-row-action{text-align:center}
 #manageSubmittedSection .pc-row-action .btn{width:100%;font-size:12px;padding:8px 6px;margin:0;white-space:normal;border-radius:12px}
 #manageSubmittedSection .pc-group-buttons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 .pc-month-note{display:block;font-size:12px;color:#64748b;margin-top:4px}
 .pc-detail .pc-days-wrap{overflow-x:auto}.pc-detail .pc-days{border-collapse:collapse;width:100%;min-width:650px;font-size:13px}
 .pc-detail .pc-days th,.pc-detail .pc-days td{padding:9px 7px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top;white-space:normal;overflow-wrap:anywhere}
 .pc-detail .pc-days th{background:#edf2f7;color:#203d5e}.pc-detail .pc-days td:nth-child(4),.pc-detail .pc-days td:nth-child(5){text-align:right;white-space:nowrap}
 .pc-detail .pc-days td:nth-child(3){min-width:130px}.pc-detail .pc-days tfoot{font-weight:700;background:#f1f5f9}
 .pc-chip{display:inline-flex;align-items:center;justify-content:center;border-radius:999px;padding:5px 10px;font-size:12px;font-weight:700;line-height:1.4;background:#edf2f7;color:#334155;white-space:normal;overflow-wrap:anywhere;border:1px solid transparent}
 .pc-chip.pc-ok{background:#e8f5ec;color:#17633b;border-color:#bde2c8}.pc-chip.pc-warn{background:#fff3d9;color:#80500c;border-color:#f0d89f}.pc-chip.pc-danger{background:#fce8e7;color:#a51f24;border-color:#f1c5c4}.pc-chip.pc-info{background:#e8f0fb;color:#234f83;border-color:#c5d7f5}
 #manageSubmittedSection .pc-check-note{display:block;color:var(--pc-muted);font-size:11px;margin-top:5px}
 #manageSubmittedSection .pc-pagination{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:16px;font-size:13px;padding:14px 16px;border:1px solid #dde7f2;background:#fbfdff;border-radius:18px}
 #manageSubmittedSection .pc-page-group{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
 #manageSubmittedSection .pc-page-group .btn{min-height:36px;padding:8px 13px}
 #manageSubmittedSection .pc-page-status{font-weight:600;color:#334155}
 .pc-detail{text-align:left;color:#1e293b;font-size:14px;line-height:1.55;max-height:65vh;overflow-y:auto;padding:2px 3px 8px}
 .pc-detail .pc-d-summary{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;background:#f3f7fc;border:1px solid #dce3eb;border-radius:14px;padding:15px;margin-bottom:14px}
 .pc-detail .pc-d-name{font-size:19px;font-weight:700;overflow-wrap:anywhere}.pc-detail .pc-d-amount{font-size:24px;color:#163d66;font-weight:700;font-variant-numeric:tabular-nums}
 .pc-detail .pc-d-sub{font-size:12px;color:#64748b;margin-bottom:5px}
 .pc-detail .pc-d-section{border:1px solid #dce3eb;border-radius:12px;margin:0 0 12px;padding:13px 15px}
 .pc-detail .pc-d-title{margin:0 0 12px;font-size:15px;font-weight:700;color:#173b61;padding-bottom:8px;border-bottom:1px solid #e8edf3}
 .pc-detail .pc-d-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 20px}
 .pc-detail .pc-d-field{min-width:0}.pc-detail .pc-d-field.pc-wide{grid-column:1/-1}.pc-detail .pc-d-label{color:#64748b;font-size:12px;margin-bottom:3px}.pc-detail .pc-d-value{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}
 .pc-detail .pc-d-conflict{border:1px solid #f0ceca;border-left:3px solid #b91c1c;border-radius:10px;padding:12px;margin-top:10px;background:#fffafa}
 .pc-detail .pc-d-conflict-title{font-weight:700;color:#a51f24;margin-bottom:9px}
 .pc-detail .pc-d-actions{display:flex;flex-wrap:wrap;gap:8px}.pc-detail .pc-d-actions .btn{margin:0;min-height:36px;font-size:13px;white-space:normal;border-radius:12px}
 #manageSubmittedSection .pc-history-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:14px}
 @media(max-width:980px){#manageSubmittedSection .pc-shell .pc-intro{grid-template-columns:1fr}#manageSubmittedSection .pc-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:850px){#manageSubmittedSection .pc-filters{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:600px){#manageSubmittedSection .pc-shell .pc-hero{padding:18px}#manageSubmittedSection .pc-shell .pc-hero h2{font-size:22px}#manageSubmittedSection .pc-shell .pc-hero-title{gap:10px}#manageSubmittedSection .pc-shell .pc-hero-icon{width:48px;height:48px;border-radius:14px}#manageSubmittedSection .pc-card-head,#manageSubmittedSection .pc-card-body,#manageSubmittedSection .pc-tabs,#manageSubmittedSection .pc-intro{padding-left:16px;padding-right:16px}#manageSubmittedSection .pc-panel{padding:14px}#manageSubmittedSection .pc-summary{grid-template-columns:1fr}#manageSubmittedSection .pc-metric strong{font-size:21px}}
 @media(max-width:480px){#manageSubmittedSection .pc-filters,.pc-detail .pc-d-grid,#manageSubmittedSection .pc-shell .pc-quick-list{grid-template-columns:1fr}#manageSubmittedSection .pc-tabs .btn{flex:1 1 45%;font-size:12px}#manageSubmittedSection .pc-toolbar,#manageSubmittedSection .pc-pagination{padding:12px}#manageSubmittedSection .pc-page-group{width:100%}#manageSubmittedSection .pc-page-group .btn{flex:1 1 auto}.pc-detail .pc-d-name{font-size:17px}.pc-detail .pc-d-amount{font-size:21px}}
 </style><div class="pc-shell">
 <section class="pc-hero"><div class="pc-hero-main"><div><div class="pc-hero-title"><div class="pc-hero-icon"><i class="material-icons">restore_page</i></div><div><h2>การคืน / จำหน่าย / เพิกถอน / ยกเลิกรายการที่ส่งเบิก</h2><p>ตรวจสอบรายการที่ส่งเบิก รายการ Payroll และรายการที่ต้องตรวจสอบ พร้อมเก็บประวัติการดำเนินการทุกครั้งในรูปแบบที่อ่านง่ายขึ้น</p></div></div><div class="pc-hero-badges"><span class="pc-badge"><i class="material-icons">history</i> เก็บประวัติทุกครั้ง</span><span class="pc-badge"><i class="material-icons">rule</i> แยกตามสถานะและข้อจำกัด</span><span class="pc-badge"><i class="material-icons">fact_check</i> ใช้ดำเนินการได้สูงสุด 200 รายการต่อครั้ง</span></div></div></div></section>
 <div class="pc-shell-grid">
   <section class="pc-card"><div class="pc-card-head"><div><h3>ภาพรวมและแนวทางใช้งาน</h3><p>เลือกประเภทข้อมูล กรองรายการ และใช้ปุ่มจัดการเฉพาะรายการที่ตรงเงื่อนไข</p></div></div><div class="pc-intro"><div class="pc-note"><strong>คำแนะนำ:</strong> ใช้เมนูนี้สำหรับคืนแก้ไข เพิกถอนการอนุมัติ ยกเลิกรายการ หรือส่งตรวจสอบการเงิน โดยระบบจะไม่คืนงบหรือโอนเงินให้อัตโนมัติ ต้องตรวจสอบข้อมูลก่อนทุกครั้ง</div><div class="pc-quick-list"><div class="pc-quick-item"><b>คืนแก้ไข</b><span>ใช้กับรายการส่งเบิกที่ต้องให้นักศึกษาแก้ไขก่อนส่งใหม่</span></div><div class="pc-quick-item"><b>เพิกถอน</b><span>ใช้กับ Payroll ที่อนุมัติแล้วแต่ต้องย้อนกลับสถานะ</span></div><div class="pc-quick-item"><b>ยกเลิก / จำหน่าย</b><span>ตัดรายการออกจากกระบวนการ พร้อมบันทึกเหตุผลไว้ในประวัติ</span></div><div class="pc-quick-item"><b>ส่งตรวจสอบการเงิน</b><span>บันทึกคำขอตรวจสอบ โดยยังไม่เปลี่ยนสถานะการจ่ายเงิน</span></div></div></div><div id="pcTabs" class="pc-tabs" aria-label="ประเภทข้อมูล"><button type="button" class="btn btn-primary" data-pc-view="submitted">รายการส่งเบิก</button><button type="button" class="btn btn-secondary" data-pc-view="payroll">รายการ Payroll</button><button type="button" class="btn btn-secondary" data-pc-view="duplicate">รายการเวลาซ้ำ / ต้องตรวจสอบ</button><button type="button" class="btn btn-secondary" data-pc-view="history">ประวัติการดำเนินการ</button></div></section>
   <section class="pc-card"><div class="pc-card-head"><div><h3>ตัวกรองข้อมูล</h3><p>ค้นหารายการที่ต้องการด้วยปีงบประมาณ เดือน หน่วยงาน สถานะ รหัสนักศึกษา หรือชื่อผู้ปฏิบัติงาน</p></div></div><div class="pc-card-body"><div class="pc-panel" style="margin-bottom:0"><div class="pc-filters"><div class="clean-input-group"><label for="pcYear">ปีงบประมาณ</label><select id="pcYear" class="clean-input"></select></div><div class="clean-input-group"><label for="pcMonth">เดือนปฏิบัติงาน</label><select id="pcMonth" class="clean-input"><option value="">ทุกเดือน</option>${Array.from({length:12},(_,i)=>'<option value="'+String(i+1).padStart(2,'0')+'">'+String(i+1).padStart(2,'0')+'</option>').join('')}</select></div><div class="clean-input-group"><label for="pcDept">หน่วยงาน</label><select id="pcDept" class="clean-input"></select></div><div class="clean-input-group"><label for="pcStatus">สถานะ</label><select id="pcStatus" class="clean-input"></select></div><div class="clean-input-group"><label for="pcStudent">รหัสนักศึกษา</label><input id="pcStudent" class="clean-input" placeholder="ค้นหารหัสนักศึกษา"></div><div class="clean-input-group"><label for="pcName">ชื่อ–นามสกุล</label><input id="pcName" class="clean-input" placeholder="ค้นหาชื่อนักศึกษา"></div></div><div class="pc-filter-actions"><button type="button" class="btn btn-secondary" id="pcReset">ล้างตัวกรอง</button><button type="button" class="btn btn-primary" id="pcReload">รีเฟรชข้อมูล</button></div></div></div></section>
   <section class="pc-card"><div class="pc-card-head"><div><h3 id="pcListTitle">รายการส่งเบิก</h3><p>ภาพรวมรายการตามประเภทข้อมูลที่เลือก พร้อมจำนวนรายการที่ต้องตรวจสอบและยอดเงินที่เลือก</p></div></div><div class="pc-card-body"><div id="pcStats" class="pc-summary"></div><div id="pcActions" class="pc-toolbar"><span id="pcSelectionInfo" class="pc-toolbar-label"></span><button type="button" class="btn btn-warning" id="pcReturn">คืนแก้ไข</button><button type="button" class="btn btn-warning" id="pcRevoke">เพิกถอน</button><button type="button" class="btn btn-danger" id="pcCancel">ยกเลิก</button><button type="button" class="btn btn-secondary" id="pcClearSelection">ล้างการเลือก</button></div><div id="pcHistoryActions" class="pc-history-actions" style="display:none"><button type="button" class="btn btn-secondary" id="pcCSV">ส่งออกประวัติ CSV</button></div><div class="pc-table-wrap"><table id="pcTable"><thead></thead><tbody></tbody></table></div><div class="pc-pagination"><div id="pcPage" class="pc-page-status"></div><div class="pc-page-group"><button type="button" class="btn btn-secondary" id="pcPrev">ก่อนหน้า</button><button type="button" class="btn btn-secondary" id="pcNext">ถัดไป</button></div></div></div></section>
 </div></div>`;
 pcEl_('pcTabs').addEventListener('click',e=>{const b=e.target.closest('[data-pc-view]');if(!b||pcUi_.busy)return;pcUi_.view=b.dataset.pcView;pcOptions_();pcResetPage_();});
 ['pcMonth','pcDept','pcStatus','pcYear'].forEach(id=>pcEl_(id).addEventListener('change',pcResetPage_));
 ['pcStudent','pcName'].forEach(id=>pcEl_(id).addEventListener('input',pcResetPage_));
 pcEl_('pcReset').onclick=()=>{['pcMonth','pcDept','pcStatus','pcStudent','pcName'].forEach(id=>pcEl_(id).value='');pcEl_('pcYear').value=String(pcUi_.year||'');pcResetPage_();};pcEl_('pcReload').onclick=loadSubmittedLogs;
 pcEl_('pcPrev').onclick=()=>{pcUi_.page--;pcRender_();};pcEl_('pcNext').onclick=()=>{pcUi_.page++;pcRender_();};
 pcEl_('pcReturn').onclick=()=>pcPerform_('return',pcSelected_());pcEl_('pcCancel').onclick=()=>pcPerform_('cancel',pcSelected_());pcEl_('pcRevoke').onclick=()=>pcPerform_('revoke',pcSelected_());pcEl_('pcClearSelection').onclick=()=>{pcUi_.selected.clear();pcRender_();};pcEl_('pcCSV').onclick=()=>pcDownloadHistory_(pcFiltered_(),'PaymentCorrection_History.csv');
}
function pcSetOptions_(id,options,first,keep){const e=pcEl_(id),old=keep?e.value:'';e.replaceChildren(new Option(first,''));options.forEach(x=>e.add(new Option(x.label,x.value)));if(Array.from(e.options).some(x=>x.value===old))e.value=old;}
function pcOptions_(){const all=pcUi_.items.concat(pcUi_.history);pcSetOptions_('pcDept',[...new Set(all.map(r=>r.agency).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th')).map(v=>({value:v,label:v})),'ทุกหน่วยงาน',true);let source=pcViewRows_();pcSetOptions_('pcStatus',[...new Set(source.map(r=>pcUi_.view==='history'?r.result:r.status).filter(Boolean))].map(v=>({value:v,label:pcStatus_(v)})),'ทุกสถานะ',true);}
function pcViewRows_(){return pcUi_.view==='history'?pcUi_.history:pcUi_.items.filter(r=>pcUi_.view==='submitted'?r.source==='TimeLogs'&&r.status==='Submitted':pcUi_.view==='payroll'?r.source==='Payroll':(r.conflicts&&r.conflicts.length>0||!r.date||!r.studentId)&&!/ยกเลิก|cancel|reject|ปฏิเสธ|ไม่อนุมัติ/i.test(r.status));}
function pcFiltered_(){const y=pcEl_('pcYear').value,m=pcEl_('pcMonth').value,d=pcEl_('pcDept').value,s=pcEl_('pcStatus').value,id=pcNorm_(pcEl_('pcStudent').value),n=pcNorm_(pcEl_('pcName').value);return pcViewRows_().filter(r=>(!y||String(r.year)===y)&&(!m||String(r.date||'').slice(5,7)===m)&&(!d||r.agency===d)&&(!s||(pcUi_.view==='history'?r.result:r.status)===s)&&pcNorm_(r.studentId).includes(id)&&pcNorm_(r.name).includes(n));}
// Group only already-submitted logs; keep exact original row identities for every mutation.
function pcGroupRows_(raw){
 if(pcUi_.view!=='submitted')return raw;
 const groups=new Map();
 raw.forEach(r=>{
   const month=/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')?r.date.slice(0,7):'';
   const key=r.studentId&&r.agency&&month?JSON.stringify([r.studentId,r.agency,month]):pcKey_(r);
   if(!groups.has(key))groups.set(key,{...r,group:true,month,members:[],amount:0,conflicts:[]});
   const g=groups.get(key);g.members.push(r);g.amount+=Number(r.amount)||0;
 });
 return [...groups.values()].map(g=>{
   g.members.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.session||'').localeCompare(String(b.session||''))||a.row-b.row);
   g.block=g.members.find(r=>r.block)?.block||'';
   g.conflictDays=g.members.filter(r=>(r.conflicts||[]).length).length;
   g.conflicts=g.members.flatMap(r=>r.conflicts||[]);
   return g;
 });
}
function pcMembers_(r){return r.group?r.members:[r];}
function pcGroupCanPrint_(g){return !!g.month&&!!g.studentId&&!!g.agency&&g.members.length<=200&&g.members.every(r=>r.source==='TimeLogs'&&r.status==='Submitted'&&r.id)&&new Set(g.members.map(r=>r.id)).size===g.members.length;}
function pcMonthDisplay_(m){const a=String(m||'').match(/^(\d{4})-(\d{2})$/);return a?`${['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'][Number(a[2])-1]||a[2]} ${Number(a[1])+543}`:'ไม่ทราบเดือน';}
function pcGroupCheck_(r){if(!r.group)return pcCheckLabel_(r);if(r.conflictDays)return [r.conflictDays+' รายการที่ต้องตรวจสอบ','danger'];if(!r.month||!r.studentId||!r.agency)return ['ข้อมูลไม่ครบ','warn'];if(r.block)return ['จำกัดการดำเนินการ','warn'];return ['ไม่พบคู่ซ้ำ','ok'];}
function pcResetPage_(){pcUi_.page=0;pcUi_.selected.clear();pcRender_();}
function pcSelected_(){return pcFiltered_().filter(r=>pcUi_.selected.has(pcKey_(r))&&!r.block);}
function pcTd_(tr,value){let td=tr.insertCell();td.textContent=String(value??'-');return td;}
function pcBtn_(td,label,cls,fn,disabled=false){const b=document.createElement('button');b.type='button';b.className='btn '+cls;b.style.cssText='font-size:12px;padding:5px 8px;margin:2px;white-space:nowrap';b.textContent=label;b.disabled=disabled;b.onclick=fn;td.appendChild(b);return b;}
function pcNode_(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text??'-');return e;}
function pcChip_(host,label,tone=''){host.appendChild(pcNode_('span','pc-chip'+(tone?' pc-'+tone:''),label));}
function pcStatusTone_(v){if(/ยกเลิก|cancel|reject|ปฏิเสธ|ไม่อนุมัติ/i.test(v))return '';if(v==='โอนเงินสำเร็จ'||v==='DONE')return 'ok';if(v==='REQUESTED'||v==='PENDING'||v==='Pending'||v==='Submitted'||/รอตรวจสอบ/.test(v))return 'warn';return 'info';}
function pcCheckLabel_(r){if((r.conflicts||[]).length)return ['พบ '+r.conflicts.length+' คู่ที่ต้องตรวจสอบ','danger'];if(!r.date||!r.studentId)return ['ข้อมูลไม่ครบ','warn'];if(r.reviewRequested)return ['ส่งตรวจสอบการเงินแล้ว','info'];if(r.block)return ['จำกัดการดำเนินการ','warn'];return ['ไม่พบคู่ซ้ำ','ok'];}
function pcMetricIcon_(label){
 if(/ยอดเงิน/.test(label))return 'payments';
 if(/ต้องตรวจสอบ/.test(label))return 'warning_amber';
 if(/จำกัด/.test(label))return 'gpp_bad';
 if(/บันทึกสำเร็จ/.test(label))return 'task_alt';
 if(/รอตรวจสอบการเงิน/.test(label))return 'manage_search';
 if(/ต้องตรวจสอบผล/.test(label))return 'pending_actions';
 if(/ประวัติ/.test(label))return 'history';
 return 'assessment';
}
function pcMetric_(label,value){const e=pcNode_('div','pc-metric');const head=pcNode_('div','pc-metric-head');head.append(pcNode_('span','',label),pcNode_('i','material-icons',pcMetricIcon_(label)));e.append(head,pcNode_('strong','',value));return e;}
function pcRender_(){
 if(!pcEl_('pcTable'))return;
 const hist=pcUi_.view==='history',rows=pcGroupRows_(pcFiltered_()),pages=Math.max(1,Math.ceil(rows.length/pcUi_.size));
 pcUi_.page=Math.max(0,Math.min(pcUi_.page,pages-1));
 const visible=rows.slice(pcUi_.page*pcUi_.size,(pcUi_.page+1)*pcUi_.size),table=pcEl_('pcTable'),head=table.tHead,body=table.tBodies[0];
 head.replaceChildren();body.replaceChildren();const h=head.insertRow();
 const cols=['ลำดับ','รหัส','ชื่อ','หน่วยงาน','ยอดเงิน','สถานะ','ผลตรวจสอบ','จัดการ'];
 cols.forEach(c=>{const th=pcNode_('th','',c);th.scope='col';h.appendChild(th);});
 if(!hist){
   const label=pcNode_('label','pc-number'),all=pcNode_('input');all.type='checkbox';all.setAttribute('aria-label','เลือกรายการที่ดำเนินการได้ในหน้านี้');
   const eligible=visible.filter(r=>!r.block).flatMap(pcMembers_),count=eligible.filter(r=>pcUi_.selected.has(pcKey_(r))).length;
   all.disabled=!eligible.length||pcUi_.busy;all.checked=!!eligible.length&&count===eligible.length;all.indeterminate=count>0&&count<eligible.length;
   all.onchange=()=>{eligible.forEach(r=>all.checked?pcUi_.selected.add(pcKey_(r)):pcUi_.selected.delete(pcKey_(r)));pcRender_();};
   label.append(all,pcNode_('span','','ลำดับ'));h.cells[0].replaceChildren(label);
 }
 visible.forEach((r,i)=>{
   const tr=body.insertRow(),num=tr.insertCell(),number=pcNode_('span','pc-number');
   if(!hist){const c=pcNode_('input');c.type='checkbox';c.setAttribute('aria-label','เลือกรายการ '+(r.studentId||'-')+' ลำดับ '+(pcUi_.page*pcUi_.size+i+1));c.disabled=!!r.block||pcUi_.busy;const members=pcMembers_(r),picked=members.filter(x=>pcUi_.selected.has(pcKey_(x))).length;c.checked=picked===members.length;c.indeterminate=picked>0&&picked<members.length;if(picked)tr.classList.add('pc-selected');c.onchange=()=>{members.forEach(x=>c.checked?pcUi_.selected.add(pcKey_(x)):pcUi_.selected.delete(pcKey_(x)));pcRender_();};number.appendChild(c);}
   number.appendChild(pcNode_('span','',pcUi_.page*pcUi_.size+i+1));num.appendChild(number);
   pcTd_(tr,r.studentId||'-');pcTd_(tr,r.name||'-');const agency=pcTd_(tr,r.agency||'-');if(r.group)agency.appendChild(pcNode_('small','pc-month-note',pcMonthDisplay_(r.month)+' • '+r.members.length+' รายการลงเวลา'));
   pcTd_(tr,pcMoney_(r.amount)).className='pc-money';
   const status=tr.insertCell(),check=tr.insertCell();
   if(hist){pcChip_(status,pcStatus_(r.after),pcStatusTone_(r.after));pcChip_(check,pcStatus_(r.result),pcStatusTone_(r.result));}
   else{pcChip_(status,pcStatus_(r.status),pcStatusTone_(r.status));const [label,tone]=pcGroupCheck_(r);pcChip_(check,label,tone);if(r.block&&(r.conflicts||[]).length)check.appendChild(pcNode_('small','pc-check-note','มีข้อจำกัดการดำเนินการ'));}
   const actions=tr.insertCell();actions.className='pc-row-action';
   if(r.group){
     const controls=pcNode_('div','pc-group-buttons');actions.appendChild(controls);
     const add=(label,cls,fn,disabled=false)=>{const b=pcBtn_(controls,label,cls,fn,disabled);b.style.cssText='';};
     add('รายละเอียด','btn-info',()=>pcGroupDetails_(r));
     add('พิมพ์','btn-primary',()=>pcPrintGroup_(r),!pcGroupCanPrint_(r)||pcUi_.busy);
     add('ส่งคืน','btn-warning',()=>pcPerform_('return',r.members),!!r.block||pcUi_.busy);
     add('ยกเลิก','btn-danger',()=>pcPerform_('cancel',r.members),!!r.block||pcUi_.busy);
   }else{const btn=pcBtn_(actions,'รายละเอียด','btn-info',()=>hist?pcHistoryDetails_(r):pcDetails_(r));btn.style.cssText='';}
 });
 if(!rows.length){const tr=body.insertRow(),td=tr.insertCell();td.colSpan=cols.length;td.style.textAlign='center';td.textContent=pcUi_.ready?'ไม่พบข้อมูลตามเงื่อนไข':'ยังไม่ได้โหลดข้อมูล';}
 pcEl_('pcTabs').querySelectorAll('[data-pc-view]').forEach(b=>{const active=b.dataset.pcView===pcUi_.view;b.className='btn '+(active?'btn-primary':'btn-secondary');b.setAttribute('aria-pressed',String(active));});
 pcEl_('pcListTitle').textContent=({submitted:'รายการที่นักศึกษาส่งเบิกแล้ว (รายเดือน)',payroll:'รายการ Payroll',duplicate:'รายการเวลาซ้ำ / ต้องตรวจสอบ',history:'ประวัติการดำเนินการ'})[pcUi_.view];
 pcEl_('pcActions').style.display=hist?'none':'flex';pcEl_('pcHistoryActions').style.display=hist?'flex':'none';
 const selected=hist?[]:pcSelected_(),fmt=n=>n.toLocaleString('th-TH');
 const metrics=hist?[['ประวัติที่ค้นพบ',fmt(rows.length)],['บันทึกสำเร็จ',fmt(rows.filter(r=>r.result==='DONE').length)],['รอตรวจสอบการเงิน',fmt(rows.filter(r=>r.result==='REQUESTED').length)],['ต้องตรวจสอบผล',fmt(rows.filter(r=>r.result==='PENDING').length)]]:[[pcUi_.view==='submitted'?'ชุดส่งเบิกที่ค้นพบ':'รายการที่ค้นพบ',fmt(rows.length)],['รายการที่ต้องตรวจสอบ',fmt(rows.filter(r=>(r.conflicts||[]).length||!r.date||!r.studentId).length)],['จำกัดการดำเนินการ',fmt(rows.filter(r=>r.block).length)],['ยอดเงินที่เลือก (บาท)',pcMoney_(selected.reduce((sum,r)=>sum+r.amount,0))]];
 pcEl_('pcStats').replaceChildren(...metrics.map(([k,v])=>pcMetric_(k,v)));
 pcEl_('pcSelectionInfo').textContent='เลือก '+fmt(selected.length)+' รายการ • ดำเนินการกับรายการที่เลือก';
 pcEl_('pcReturn').disabled=pcUi_.busy||!selected.length||selected.some(r=>r.source!=='TimeLogs');
 pcEl_('pcCancel').disabled=pcUi_.busy||!selected.length;
 pcEl_('pcRevoke').disabled=pcUi_.busy||!selected.length||selected.some(r=>r.source!=='Payroll'||r.status!=='อนุมัติรอกองคลังโอนเงิน');
 pcEl_('pcClearSelection').disabled=pcUi_.busy||!selected.length;
 pcEl_('pcCSV').disabled=!rows.length;pcEl_('pcPrev').disabled=pcUi_.page===0;pcEl_('pcNext').disabled=pcUi_.page+1>=pages;
 pcEl_('pcPage').textContent=`หน้า ${pcUi_.page+1} / ${pages} (${fmt(rows.length)} ${pcUi_.view==='submitted'?'ชุดส่งเบิก':'รายการ'})`;
}
async function loadSubmittedLogs(){pcBuild_();if(!pcEl_('pcTable')||pcUi_.busy)return;const seq=++pcUi_.request;pcUi_.ready=false;pcUi_.items=[];pcUi_.history=[];pcUi_.selected.clear();pcRender_();showLoading();try{const r=await pcRpc_('getPaymentCorrectionData');if(seq!==pcUi_.request)return;pcUi_.items=Array.isArray(r.items)?r.items:[];pcUi_.history=Array.isArray(r.history)?r.history:[];pcUi_.year=r.year;const years=[...new Set([r.year,...pcUi_.items.concat(pcUi_.history).map(x=>x.year)].filter(x=>x>0))].sort((a,b)=>b-a);let old=pcEl_('pcYear').value;pcSetOptions_('pcYear',years.map(y=>({value:String(y),label:String(y)})).concat([{value:'0',label:'ไม่ทราบปีงบประมาณ'}]),'ทุกปีงบประมาณ',true);if(pcUi_.openDuplicates){pcEl_('pcYear').value='';pcUi_.openDuplicates=false;}else if(!pcUi_.hasLoaded)pcEl_('pcYear').value=String(r.year);else if(old)pcEl_('pcYear').value=old;pcUi_.hasLoaded=true;pcOptions_();pcUi_.ready=true;pcResetPage_();}catch(e){if(seq===pcUi_.request)showAlert('โหลดข้อมูลไม่สำเร็จ: '+(e.message||e),'error');}finally{hideLoading();}}
function pcDateDisplay_(v){const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?`${m[3]}/${m[2]}/${Number(m[1])+543}`:v||'-';}
function pcSessionDisplay_(v){return ({morning:'ช่วงเช้า',afternoon:'ช่วงบ่าย',evening:'ช่วงเย็น',full:'เต็มวัน',multi:'เต็มวัน'})[String(v||'').trim().toLowerCase()]||v||'ไม่ระบุช่วงเวลา';}
function pcDetailGrid_(fields){const g=pcNode_('div','pc-d-grid');fields.forEach(([k,v,wide])=>{const f=pcNode_('div','pc-d-field'+(wide?' pc-wide':''));f.append(pcNode_('div','pc-d-label',k),pcNode_('div','pc-d-value',v===undefined||v===null||v===''?'-':v));g.appendChild(f);});return g;}
function pcDetailSection_(d,title,fields){const sec=pcNode_('section','pc-d-section');sec.appendChild(pcNode_('h3','pc-d-title',title));if(fields)sec.appendChild(pcDetailGrid_(fields));d.appendChild(sec);return sec;}
function pcDetailBase_(r,status){const d=pcNode_('div','pc-detail'),summary=pcNode_('div','pc-d-summary'),student=pcNode_('div'),money=pcNode_('div');student.append(pcNode_('div','pc-d-sub','รหัสนักศึกษา '+(r.studentId||'-')),pcNode_('div','pc-d-name',r.name||'-'));pcChip_(student,pcStatus_(status),pcStatusTone_(status));money.append(pcNode_('div','pc-d-sub','ยอดเงิน (บาท)'),pcNode_('div','pc-d-amount',pcMoney_(r.amount)));summary.append(student,money);d.appendChild(summary);return d;}
function pcGroupDetails_(g){
 const d=pcDetailBase_(g,g.status);
 pcDetailSection_(d,'1. ข้อมูลชุดส่งเบิก',[['หน่วยงาน',g.agency,true],['เดือนปฏิบัติงาน',pcMonthDisplay_(g.month)],['ปีงบประมาณ',g.year||'ไม่ทราบ'],['จำนวนรายการลงเวลา',g.members.length],['สถานะ',pcStatus_(g.status)]]);
 const sec=pcDetailSection_(d,'2. รายละเอียดการปฏิบัติงาน'),wrap=pcNode_('div','pc-days-wrap'),table=pcNode_('table','pc-days');wrap.appendChild(table);sec.appendChild(wrap);
 const h=table.createTHead().insertRow();['วันที่','เวลาเข้า–ออก','รายละเอียดงาน','ชม.','ยอดเงิน','ผลตรวจสอบ','จัดการ'].forEach(v=>{const th=pcNode_('th','',v);th.scope='col';h.appendChild(th);});
 const body=table.createTBody();g.members.forEach(r=>{const tr=body.insertRow();[pcDateDisplay_(r.date),pcSessionDisplay_(r.session),r.job||'-',r.hours==null||r.hours===''?'-':r.hours,pcMoney_(r.amount)].forEach(v=>pcTd_(tr,v));const check=tr.insertCell(),[label,tone]=pcCheckLabel_(r);pcChip_(check,label,tone);const action=tr.insertCell();pcBtn_(action,'ดูรายการ','btn-info',()=>{Swal.close();pcDetails_(r,g);});});
 const total=table.createTFoot().insertRow(),label=total.insertCell();label.colSpan=3;label.textContent='รวม '+g.members.length+' รายการ';pcTd_(total,g.members.every(r=>r.hours!=null&&r.hours!=='')?Number(g.members.reduce((n,r)=>n+Number(r.hours),0).toFixed(2)):'-');pcTd_(total,pcMoney_(g.amount));total.insertCell().colSpan=2;
 const check=pcDetailSection_(d,'3. ผลตรวจสอบ');const [labelText,tone]=pcGroupCheck_(g);pcChip_(check,labelText,tone);check.appendChild(pcDetailGrid_([['ข้อจำกัดการดำเนินการ',g.block||'ดำเนินการได้ตามสถานะ',true],['ขอบเขตการส่งคืนหรือยกเลิก','ทั้งชุด '+g.members.length+' รายการ หากต้องการเฉพาะวันให้กดดูรายการในตาราง',true]]));
 const actions=pcNode_('div','pc-d-actions');pcDetailSection_(d,'4. ดำเนินการกับชุดส่งเบิก').appendChild(actions);
 const add=(label,cls,fn,disabled=false)=>{const b=pcBtn_(actions,label,cls,()=>{Swal.close();fn();},disabled);b.style.cssText='';};
 add('พิมพ์ใบลงเวลาแบบเดิม','btn-primary',()=>pcPrintGroup_(g),!pcGroupCanPrint_(g)||pcUi_.busy);
 add('ส่งคืนทั้งชุด','btn-warning',()=>pcPerform_('return',g.members),!!g.block||pcUi_.busy);
 add('ยกเลิกทั้งชุด','btn-danger',()=>pcPerform_('cancel',g.members),!!g.block||pcUi_.busy);
 Swal.fire({title:'รายละเอียดรายการส่งเบิก',html:d,width:'min(1000px, 96vw)',confirmButtonText:'ปิดรายละเอียด',confirmButtonColor:'#334155'});
}
function pcDetails_(r,parentGroup){
 const d=pcDetailBase_(r,r.status);
 pcDetailSection_(d,'1. ข้อมูลการปฏิบัติงาน',[['หน่วยงาน',r.agency,true],['ชื่องาน / รายละเอียดงาน',r.job,true],['วันที่ปฏิบัติงาน',pcDateDisplay_(r.date)],['ช่วงเวลา',pcSessionDisplay_(r.session)],['ปีงบประมาณ (วันที่ทำงาน)',r.year||'ไม่ทราบ'],['รหัสรายการ',r.id]]);
 pcDetailSection_(d,'2. ข้อมูลการเบิกจ่าย',[['สถานะปัจจุบัน',pcStatus_(r.status)],['วันที่กำหนดโอน',r.source==='Payroll'?(r.transfer?pcDateDisplay_(r.transfer):'ยังไม่กำหนด'):'ไม่เกี่ยวข้อง'],...(r.source==='Payroll'?[['ประวัติตัดงบ',r.budgetUsed?'พบประวัติตัดงบแล้ว':r.budgetUnknown?'ไม่สามารถยืนยันได้':'ไม่พบประวัติตัดงบ'],['ปีงบประมาณที่อนุมัติ',r.approvalYear||'ไม่ทราบ']]:[]),['แหล่งข้อมูล',r.source],['เลขแถวอ้างอิง',r.row]]);
 const check=pcDetailSection_(d,'3. ผลตรวจสอบ');const [label,tone]=pcCheckLabel_(r);pcChip_(check,label,tone);
 check.appendChild(pcDetailGrid_([['ข้อจำกัดการดำเนินการ',r.block||'ดำเนินการได้ตามสถานะ',true],...(r.reviewRequested?[['คำขอตรวจสอบการเงิน','บันทึกคำขอแล้ว',true]]:[])]));
 (r.conflicts||[]).forEach((c,i)=>{const conflict=pcNode_('div','pc-d-conflict');conflict.append(pcNode_('div','pc-d-conflict-title',`รายการที่ต้องตรวจสอบ ${i+1} — ${c.kind||'ตรวจสอบช่วงเวลา'}`),pcDetailGrid_([['หน่วยงาน',c.agency,true],['ชื่องาน / รายละเอียด',c.job,true],['ช่วงเวลา',pcSessionDisplay_(c.session)],['สถานะ',pcStatus_(c.status)],['แหล่งข้อมูล / แถว',`${c.source||'-'} / ${c.row||'-'}`],['รหัสรายการ',c.id]]));check.appendChild(conflict);});
 const sec=pcDetailSection_(d,'4. ดำเนินการกับรายการนี้'),actions=pcNode_('div','pc-d-actions');sec.appendChild(actions);
 const add=(title,cls,fn,disabled=false)=>{const b=pcBtn_(actions,title,cls,()=>{Swal.close();fn();},disabled);b.style.cssText='';};
 if(r.source==='TimeLogs'){add('พิมพ์ใบลงเวลา','btn-primary',()=>pcPrint_(r));add('คืนแก้ไข','btn-warning',()=>pcPerform_('return',[r]),!!r.block||pcUi_.busy);}
 else if(r.status==='อนุมัติรอกองคลังโอนเงิน')add('เพิกถอนการอนุมัติ','btn-warning',()=>pcPerform_('revoke',[r]),!!r.block||pcUi_.busy);
 add('ยกเลิกรายการ','btn-danger',()=>pcPerform_('cancel',[r]),!!r.block||pcUi_.busy);
 if(r.reviewNeeded)add(r.reviewRequested?'ส่งตรวจสอบแล้ว':'ส่งตรวจสอบการเงิน','btn-secondary',()=>pcPerform_('review',[r]),r.reviewRequested||pcUi_.busy);
 if(parentGroup)add('กลับไปยังชุดส่งเบิก','btn-secondary',()=>pcGroupDetails_(parentGroup));
 Swal.fire({title:'รายละเอียดรายการ',html:d,width:'min(850px, 96vw)',confirmButtonText:'ปิดรายละเอียด',confirmButtonColor:'#334155'});
}
function pcHistoryDetails_(r){
 const d=pcDetailBase_(r,r.after);
 pcDetailSection_(d,'1. ข้อมูลรายการเดิม',[['หน่วยงาน',r.agency,true],['ชื่องาน / รายละเอียดงาน',r.job,true],['วันที่ปฏิบัติงาน',pcDateDisplay_(r.date)],['ช่วงเวลา',pcSessionDisplay_(r.session)],['ปีงบประมาณ',r.year||'ไม่ทราบ'],['รหัสรายการ',r.id],['แหล่งข้อมูล',r.source]]);
 pcDetailSection_(d,'2. ประวัติการดำเนินการ',[['การดำเนินการ',pcAction_(r.action)],['ผลการบันทึก',pcStatus_(r.result)],['สถานะก่อน',pcStatus_(r.before)],['สถานะหลัง',pcStatus_(r.after)],['วันที่ดำเนินการ',r.time],['ผู้ดำเนินการ',r.actor],['เหตุผล',r.reason,true]]);
 Swal.fire({title:'รายละเอียดประวัติการดำเนินการ',html:d,width:'min(850px, 96vw)',confirmButtonText:'ปิดรายละเอียด',confirmButtonColor:'#334155'});
}
function pcPrintGroup_(g){
 if(pcUi_.busy||!pcGroupCanPrint_(g)){showAlert('ไม่สามารถพิมพ์ชุดนี้ได้ กรุณาตรวจสอบข้อมูลหรือสถานะรายการ','warning');return;}
 window.submittedGroupsCache=window.submittedGroupsCache||{};window.submittedGroupsCache.pcPrint={logIds:g.members.map(x=>x.id)};
 printAdminSubmittedTimesheetByGroupKey('pcPrint');
}
function pcPrint_(r){
 // From an individual detail, use the complete submitted monthly group, not unrelated dates.
 const month=String(r.date||'').slice(0,7),members=pcUi_.items.filter(x=>x.source==='TimeLogs'&&x.status==='Submitted'&&x.studentId===r.studentId&&x.agency===r.agency&&String(x.date||'').slice(0,7)===month);
 pcPrintGroup_({...r,month,members});
}
async function pcPerform_(action,rows){if(pcUi_.busy||!rows.length||rows.some(r=>action==='review'?!r.reviewNeeded||r.reviewRequested:r.block))return;if(rows.length>200){showAlert('เลือกได้ครั้งละไม่เกิน 200 รายการ','warning');return;}const reason=await Swal.fire({title:pcAction_(action)+' '+rows.length+' รายการ',text:'ยอดตามรายการ '+pcMoney_(rows.reduce((s,r)=>s+r.amount,0))+' บาท — ไม่มีการคืนงบหรือโอนเงินอัตโนมัติ',input:'select',inputOptions:{duplicate:'วัน/เวลาซ้ำซ้อน',date:'วันที่ผิด',time:'ช่วงเวลาผิด',amount:'ยอดเงินผิด',agency:'หน่วยงาน/งานผิด',document:'เอกสารไม่ครบ',absent:'ไม่ได้ปฏิบัติงาน',other:'เหตุผลอื่น'},inputPlaceholder:'เลือกเหตุผล',showCancelButton:true,confirmButtonText:'ถัดไป',cancelButtonText:'ยกเลิก',inputValidator:v=>!v?'กรุณาเลือกเหตุผล':undefined});if(!reason.isConfirmed)return;const labels={duplicate:'วัน/เวลาซ้ำซ้อน',date:'วันที่ผิด',time:'ช่วงเวลาผิด',amount:'ยอดเงินผิด',agency:'หน่วยงาน/งานผิด',document:'เอกสารไม่ครบ',absent:'ไม่ได้ปฏิบัติงาน',other:'เหตุผลอื่น'};const detail=await Swal.fire({title:'ยืนยัน'+pcAction_(action),text:action==='review'?'บันทึกคำขอไว้ในประวัติ รอเจ้าหน้าที่ตรวจสอบ ไม่เปลี่ยนสถานะหรือยอดงบ':'จะเก็บประวัติเดิมไว้'+(rows.some(r=>r.source==='Payroll'&&r.id.startsWith('TIME-'))?' และยกเลิกรายการลงเวลาที่เชื่อมโยง (หากต้องแก้ไขให้สร้างรายการลงเวลาใหม่)':''),input:'textarea',inputPlaceholder:'รายละเอียดประกอบการตรวจสอบ',showCancelButton:true,confirmButtonText:'ยืนยันดำเนินการ',cancelButtonText:'ยกเลิก',inputValidator:v=>reason.value==='other'&&!String(v||'').trim()?'กรุณาระบุรายละเอียด':String(v||'').length>900?'รายละเอียดไม่เกิน 900 ตัวอักษร':undefined});if(!detail.isConfirmed||pcUi_.busy)return;pcUi_.busy=true;pcRender_();showLoading();try{const res=await pcRpc_('processPaymentCorrection',{action,reason:labels[reason.value]+(detail.value?' — '+detail.value:''),items:rows.map(r=>({source:r.source,row:r.row,id:r.id,fingerprint:r.fingerprint}))});showAlert(res.message,'success');}catch(e){showAlert(e.message||String(e),'error');}finally{pcUi_.busy=false;hideLoading();await loadSubmittedLogs();}}
function pcDownloadHistory_(rows,name){if(!rows.length){showAlert('ไม่พบประวัติตามเงื่อนไข','warning');return false;}const cell=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,m=>"'"+m).replace(/"/g,'""')+'"';const fields=['time','actor','source','id','year','studentId','name','agency','date','session','amount','before','after','action','reason','result','job'];const labels=['วันที่ดำเนินการ','ผู้ดำเนินการ','แหล่งข้อมูล','รหัสรายการ','ปีงบประมาณ','รหัสนักศึกษา','ชื่อ','หน่วยงาน','วันที่ทำงาน','ช่วงเวลา','ยอดเดิม','สถานะก่อน','สถานะหลัง','การดำเนินการ','เหตุผล','ผลบันทึก','ชื่องาน'];const csv='\uFEFF'+[labels.map(cell).join(','),...rows.map(r=>fields.map(k=>cell(k==='action'?pcAction_(r[k]):['before','after','result'].includes(k)?pcStatus_(r[k]):r[k])).join(','))].join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;}
window.exportPaymentCorrectionHistoryFromCenter=async function(year){const r=await pcRpc_('getPaymentCorrectionHistory',Number(year));return pcDownloadHistory_(r.data||[],'PaymentCorrection_FY'+year+'.csv');};
window.openPaymentCorrectionDuplicates=function(){
  if(typeof currentUser==='undefined'||!currentUser||currentUser.role!=='admin')return;
  const nav=pcEl_('navManageSubmitted');if(!nav){showAlert('ไม่พบเมนูจัดการรายการเบิกจ่าย','warning');return;}
  if(pcUi_.busy){showAlert('กำลังบันทึกรายการ กรุณาตรวจสอบผลก่อน','warning');return;}
  pcBuild_();pcUi_.view='duplicate';pcUi_.openDuplicates=true;
  ['pcYear','pcMonth','pcDept','pcStatus','pcStudent','pcName'].forEach(id=>{if(pcEl_(id))pcEl_(id).value='';});
  pcResetPage_();nav.click();
};
setupNavClick('navManageSubmitted','manageSubmittedSection',loadSubmittedLogs);

// --- [UPDATED] Logic ควบคุมหน้าดาวน์โหลด (UI ใหม่) ---

// 1. เริ่มต้นหน้าจอ (Reset UI)
function initDownloadMenu() {
    deInitializeDownloadSummary();
    // รีเซ็ต Dropdown และปุ่ม
    const jobSelect = document.getElementById('dlJobSelect');
    const btnDl = document.getElementById('btnExecuteDownload');
    
    jobSelect.innerHTML = '<option value="">-- กรุณาเลือกหน่วยงานก่อน --</option>';
    jobSelect.disabled = true;
    jobSelect.style.backgroundColor = "#f9f9f9";
    
    btnDl.disabled = true;
    btnDl.style.opacity = "0.6";
    btnDl.style.boxShadow = "none";

    // ตรวจสอบสิทธิ์
    const agencyBox = document.getElementById('dlAdminAgencyBox');
    
    if (currentUser.role === 'admin') {
        // ADMIN: โชว์กล่องเลือกหน่วยงาน
        agencyBox.style.display = 'block';
        
        // โหลดรายชื่อหน่วยงาน
        showLoading();
        google.script.run.withSuccessHandler(agencies => {
            hideLoading();
            const select = document.getElementById('dlAgencySelect');
            select.innerHTML = '<option value="">-- กรุณาเลือกหน่วยงาน --</option>';
            deApplyAgencyOptions(agencies);
            agencies.forEach(ag => {
                const opt = document.createElement('option');
                opt.value = ag;
                opt.textContent = ag;
                select.appendChild(opt);
            });
        }).getAgenciesWithJobs();
        
    } else {
        // STAFF: ซ่อนกล่องหน่วยงาน แล้วโหลดงานของตัวเองเลย
        agencyBox.style.display = 'none';
        loadJobsForDownload(currentUser.faculty);
    }
}

// 2. โหลดงานใส่ Dropdown (เมื่อเลือกหน่วยงาน)
function loadJobsForDownload(agencyName) {
    const jobSelect = document.getElementById('dlJobSelect');
    
    if (!agencyName) {
        jobSelect.innerHTML = '<option value="">-- กรุณาเลือกหน่วยงานก่อน --</option>';
        jobSelect.disabled = true;
        checkDownloadButton();
        return;
    }

    showLoading();
    
    // เปลี่ยนข้อความระหว่างโหลด
    jobSelect.innerHTML = '<option>กำลังโหลดข้อมูล...</option>';

    google.script.run.withSuccessHandler(jobs => {
        hideLoading();
        jobSelect.innerHTML = '<option value="">-- คลิกเพื่อเลือกงานที่ต้องการ --</option>';
        
        if (jobs.length === 0) {
            jobSelect.innerHTML = '<option value="">-- ไม่พบรายการงานในหน่วยงานนี้ --</option>';
            jobSelect.disabled = true;
        } else {
            jobs.forEach(job => {
                const opt = document.createElement('option');
                opt.value = job.id; 
                opt.textContent = `${job.title} (${job.date})`; // โชว์ชื่อ+วันที่
                jobSelect.appendChild(opt);
            });
            
            // ปลดล็อคช่องเลือกงาน
            jobSelect.disabled = false;
            jobSelect.style.backgroundColor = "#fff";
            jobSelect.style.borderColor = "#28a745"; // สีเขียวให้รู้ว่าพร้อมเลือก
        }
        checkDownloadButton(); // อัปเดตสถานะปุ่ม
    }).getJobsByAgencyForDownload(agencyName);
}

// 3. เช็คสถานะปุ่มดาวน์โหลด (เปิด/ปิด)
function checkDownloadButton() {
    const jobId = document.getElementById('dlJobSelect').value;
    const btn = document.getElementById('btnExecuteDownload');
    
    if(jobId) {
        btn.disabled = false;
        btn.style.opacity = "1";
        btn.style.cursor = "pointer";
        btn.style.boxShadow = "0 4px 15px rgba(40, 167, 69, 0.4)"; // เพิ่มเงาให้ดูเด่น
    } else {
        btn.disabled = true;
        btn.style.opacity = "0.6";
        btn.style.cursor = "not-allowed";
        btn.style.boxShadow = "none";
    }
}

// 4. สั่งดาวน์โหลด
function executeDownloadByJob() {
    const jobId = document.getElementById('dlJobSelect').value;
    if (!jobId) return;

    showLoading();
    google.script.run.withSuccessHandler(res => {
        hideLoading();
        if (res.success) {
            const blob = base64ToBlob(res.data, 'text/csv;charset=utf-8;');
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = res.filename;
            link.click();
            
            // แจ้งเตือนเล็กน้อย
            const Toast = Swal.mixin({
                toast: true, position: 'top-end', showConfirmButton: false, timer: 3000, timerProgressBar: true
            });
            Toast.fire({ icon: 'success', title: 'เริ่มการดาวน์โหลดแล้ว' });
            
        } else {
            showAlert(res.message, 'error');
        }
    }).downloadRegistrationsByJobId(jobId);
}

// 5. [NEW] ฟังก์ชันเปิด/ปิด ส่วนเพิ่มเติม (Toggle)
function toggleAdvancedDownload() {
    const box = document.getElementById('dlAdvancedBox');
    const icon = document.getElementById('iconAdvDl');
    
    if (box.style.display === 'none') {
        box.style.display = 'block';
        // อนิเมชั่นเล็กน้อย
        box.style.animation = 'fadeIn 0.3s ease-in-out';
        icon.innerText = 'expand_less';
    } else {
        box.style.display = 'none';
        icon.innerText = 'expand_more';
    }
}
// --- แก้ไขฟังก์ชัน confirmCutBudget ในหน้า HTML ---

function confirmCutBudget() {
    if (window.__ubuBudgetCutSaving === true) return;
    const cutButton = document.querySelector('button[onclick="confirmCutBudget()"]');
    if (window.paymentReportBudgetStatusReady !== true) {
        Swal.fire('ไม่สามารถตัดงบประมาณ', 'กรุณาสร้างรายงานใหม่เพื่อโหลดข้อมูลปีงบประมาณและเลขครั้งที่จากระบบ', 'error');
        return;
    }
    const report = (typeof currentReportJobInfo !== 'undefined') ? currentReportJobInfo : null;
    const itemIds = report && Array.isArray(report.itemIds) ? report.itemIds : [];
    if (!itemIds.length || itemIds.some(id => !/^PAYROW-[1-9]\d*$/.test(String(id)))) {
        Swal.fire('ไม่สามารถตัดงบประมาณ', 'ไม่พบรายการ Payroll ที่อ้างอิงได้ กรุณาสร้างรายงานใหม่และตรวจสอบรายการ', 'error');
        return;
    }
    const get = id => document.getElementById(id);
    const runNo = Number(get('inputRunNo')?.value);
    const year = Number(get('inputFiscalYear')?.value);
    const month = String(get('inputMonth')?.value || '').trim();
    const prevBalance = Number(get('inputPrevBalance')?.value);
    const sourceCode = String(get('inputSourceCode')?.value || '').trim();
    const currentWithdrawal = Number(String(get('repGrandTotal')?.textContent || '').replace(/,/g, '').trim());
    const token = sessionStorage.getItem('sessionToken');
    if (!token || !Number.isInteger(runNo) || runNo < 1 || !Number.isInteger(year) ||
        !Number.isFinite(prevBalance) || prevBalance < 0 || !Number.isFinite(currentWithdrawal) || currentWithdrawal <= 0) {
        Swal.fire('ข้อมูลไม่ครบ', 'กรุณาสร้างรายงานใหม่ ตรวจสอบยอดเงิน และเข้าสู่ระบบใหม่หาก Session หมดอายุ', 'error');
        return;
    }
    if (currentWithdrawal > prevBalance) {
        Swal.fire('งบประมาณไม่เพียงพอ', 'ยอดขอเบิกสูงกว่างบประมาณคงเหลือ ระบบจะไม่บันทึกตัดงบ', 'error');
        return;
    }
    Swal.fire({
        title: 'ยืนยันการบันทึกตัดงบ',
        html: `<div style="text-align:left;font-size:14px"><b>ครั้งที่:</b> ${runNo}/${year}<br><b>เดือน:</b> ${month.replace(/</g,'&lt;')}<br><b>จำนวนรายการ:</b> ${itemIds.length}<br><b>ยอดยกมา:</b> ${prevBalance.toLocaleString()} บาท<br><b>ตัดเบิก:</b> ${currentWithdrawal.toLocaleString()} บาท</div>`,
        icon: 'warning', showCancelButton: true, confirmButtonText: 'บันทึกและตัดยอด', cancelButtonText: 'ยกเลิก'
    }).then(result => {
        if (!result.isConfirmed || window.__ubuBudgetCutSaving === true) return;
        window.__ubuBudgetCutSaving = true;
        if (cutButton) cutButton.disabled = true;
        showLoading();
        const finish = () => {
            window.__ubuBudgetCutSaving = false;
            hideLoading();
        };
        try {
            google.script.run
              .withSuccessHandler(res => {
                  finish();
                  if (!res || res.success !== true) {
                      if (cutButton) cutButton.disabled = false;
                      Swal.fire('บันทึกไม่สำเร็จ', res && res.message ? res.message : 'Backend ไม่ตอบรับรายการ', 'error');
                      return;
                  }
                  // Deliberately keep Save disabled: this report has been cut already.
                  window.paymentReportBudgetStatusReady = false;
                  const newBalance = Number(res.newBalance);
                  if (get('inputPrevBalance') && Number.isFinite(newBalance)) get('inputPrevBalance').value = newBalance;
                  if (get('inputRunNo')) get('inputRunNo').value = Number(res.runNo) + 1;
                  if (get('inputAlreadyWithdrawn')) get('inputAlreadyWithdrawn').value = Number(res.withdrawnBefore || 0) + currentWithdrawal;
                  if (typeof updatePrintPreview === 'function') updatePrintPreview();
                  Swal.fire('บันทึกสำเร็จ', `ตัดงบครั้งที่ ${res.runNo}/${year} เรียบร้อย คงเหลือ ${newBalance.toLocaleString('th-TH')} บาท กรุณาสร้างรายงานใหม่ก่อนบันทึกครั้งถัดไป`, 'success');
              })
              .withFailureHandler(err => {
                  finish();
                  // A server failure may occur after committing the sheet. Do NOT retry blindly.
                  // Force fresh status to avoid duplicate budget deductions.
                  window.paymentReportBudgetStatusReady = false;
                  Swal.fire('ตรวจสอบผลการบันทึก', 'การติดต่อเซิร์ฟเวอร์ขัดข้อง: ' + (err && err.message ? err.message : String(err)) + ' กรุณาเปิดประวัติการตัดงบก่อนทำรายการใหม่', 'error');
              })
              .saveBudgetRunNo(token, {
                  runNo: runNo, year: year, itemIds: itemIds, month: month,
                  prevBalance: prevBalance, withdrawn: currentWithdrawal, sourceCode: sourceCode
              });
        } catch (err) {
            finish();
            window.paymentReportBudgetStatusReady = false;
            Swal.fire('ข้อผิดพลาด', String(err && err.message || err) + ' กรุณาตรวจสอบประวัติการตัดงบก่อนลองอีกครั้ง', 'error');
        }
    });
}



// Admin-only: print the submitted monthly timesheet without returning or editing TimeLogs.
function adminSubmittedEscape_(text) {
    return String(text == null ? '' : text).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function adminSubmittedThaiDate_(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${Number(m[3])}/${Number(m[2])}/${Number(m[1]) + 543}` : String(iso || '-');
}
function adminSubmittedPrintHtml_(payload) {
    if (!payload || payload.success !== true || !Array.isArray(payload.logs) || !payload.logs.length) {
        throw new Error('ไม่พบข้อมูลใบลงเวลาสำหรับพิมพ์');
    }
    const months = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
        'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
    const parts = String(payload.monthKey || '').split('-');
    const month = Number(parts[1]);
    const year = Number(parts[0]);
    const monthLabel = month >= 1 && month <= 12 && year >= 1900
        ? `${months[month-1]} ${year+543}` : '-';
    const groups = new Map();
    payload.logs.forEach(log => {
        const key = String(log.date || '');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(log);
    });
    let total = 0;
    let index = 0;
    let rows = '';
    for (const [day, entries] of groups) {
        const hours = entries.reduce((n, row) => n + (Number(row.hours) || 0), 0);
        // Match the student's timesheet summary for regular 3.5h / 7h workdays.
        const rawAmount = entries.reduce((n, row) => n + (Number(row.amount) || 0), 0);
        const amount = hours >= 7 ? 300 : hours >= 3.5 ? 150 : rawAmount;
        total += amount;
        entries.forEach((log, j) => {
            rows += `<tr><td class="center">${++index}</td>`;
            if (j === 0) rows += `<td class="center" rowspan="${entries.length}">${adminSubmittedEscape_(adminSubmittedThaiDate_(day))}</td>`;
            rows += `<td class="center">${adminSubmittedEscape_(log.checkIn || '-')}</td>`;
            rows += `<td class="center">${adminSubmittedEscape_(log.checkOut || '-')}</td>`;
            if (j === 0) rows += `<td class="center" rowspan="${entries.length}">${hours.toLocaleString('th-TH')}</td><td class="center" rowspan="${entries.length}">${amount.toLocaleString('th-TH', {maximumFractionDigits:0})}</td>`;
            rows += `<td>${adminSubmittedEscape_(log.details || '-')}</td><td></td></tr>`;
        });
    }
    const moneyWords = typeof BAHTTEXT === 'function' ? BAHTTEXT(total) : `(${total.toLocaleString('th-TH')} บาท)`;
    const E = adminSubmittedEscape_;
    return `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>ใบลงเวลา ${E(payload.studentId)} ${E(monthLabel)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link id="ubuSarabunFontStylesheet" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700&amp;display=swap">
<style>
@page{size:A4 portrait;margin:12mm 10mm}*{box-sizing:border-box}
body{margin:0;background:#f1f5f9;color:#000;font-family:'Sarabun','TH Sarabun PSK','TH-Sarabun-PSK','TH Sarabun New',sans-serif;font-size:14px}
.toolbar{padding:14px;display:flex;gap:10px;align-items:center;justify-content:center;background:#e9f3ff}
.toolbar button{border:0;background:#0d47a1;color:white;border-radius:7px;padding:10px 18px;cursor:pointer;font-size:14px}
.sheet{width:210mm;min-height:297mm;padding:15mm 12mm;background:white;margin:15px auto;box-shadow:0 2px 20px #0002;line-height:1.4}
h2{text-align:center;font-size:20px;line-height:1.3;margin:0 0 15px;font-weight:700}
.header{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:5px;font-size:16px;line-height:1.8}
table{width:100%;border-collapse:collapse;margin-top:15px;font-size:14px}th,td{border:1px solid #333;padding:5px 4px;vertical-align:top}th{background:#f8fafc;text-align:center}.center{text-align:center;vertical-align:middle}
tr{break-inside:avoid}thead{display:table-header-group}
.notes{margin-top:20px;font-size:14px;line-height:1.5}
.signatures{display:flex;justify-content:space-between;gap:24px;margin-top:60px;text-align:center;break-inside:avoid}
.signatures>div{width:48%}.muted{color:#64748b;font-size:12px}
@media print{body{background:white}.toolbar{display:none!important}.sheet{width:auto;min-height:0;margin:0;padding:0;box-shadow:none}.sheet,.sheet *{font-family:'Sarabun','TH Sarabun PSK','TH-Sarabun-PSK','TH Sarabun New',sans-serif!important}th{background:white}}
</style></head><body>
<div class="toolbar"><button type="button" onclick="window.ubuAdminPrintTimesheet()">พิมพ์ / บันทึกเป็น PDF</button><span class="muted">ข้อมูลจากรายการส่งเบิกแล้ว · ไม่เปลี่ยนสถานะรายการ</span></div>
<main class="sheet"><h2>แบบลงเวลาทำงานระหว่างเรียน มหาวิทยาลัยอุบลราชธานี</h2>
<div class="header"><span><b>หน่วยงาน :</b> ${E(payload.agency)}</span><span><b>ประจำเดือน :</b> ${E(monthLabel)}</span></div>
<div class="header"><span><b>ชื่อ–นามสกุล :</b> ${E(payload.studentName)}</span><span><b>รหัสนักศึกษา :</b> ${E(payload.studentId)}</span><span><b>คณะ :</b> ${E(payload.faculty || '-')}</span></div>
<table><colgroup><col style="width:5%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:13%"><col><col style="width:13%"></colgroup><thead><tr><th>ลำดับ</th><th>วัน/เดือน/ปี</th><th>เวลามา</th><th>เวลากลับ</th><th>จำนวน (ชม.)</th><th>ค่าตอบแทน (บาท)</th><th>รายละเอียด</th><th>ลายมือชื่อ</th></tr></thead><tbody>${rows}</tbody>
<tfoot><tr><td colspan="5" class="center"><b>รวมเป็นเงินทั้งสิ้น</b></td><td class="center"><b>${total.toLocaleString('th-TH', {maximumFractionDigits:0})}</b></td><td colspan="2" class="center">${E(moneyWords)}</td></tr></tfoot></table>
<div class="notes"><b>อัตราค่าตอบแทน</b><div>1) ปฏิบัติงาน 3.5 ชั่วโมง ค่าตอบแทน 150 บาท</div><div>2) ปฏิบัติงาน 7 ชั่วโมง ค่าตอบแทน 300 บาท (ไม่นับรวมเวลาหยุดพัก 12.00–13.00 น.)</div></div>
<div class="signatures"><div>ลงชื่อ..........................................................<div>(${E(payload.studentName)})</div><div>ผู้ปฏิบัติงาน</div></div><div>ลงชื่อ..........................................................<div>(..........................................................)</div><div>ตำแหน่ง ...................................................</div><div>ผู้รับรองการปฏิบัติงาน</div></div></div>
</main></body></html>`;
}
function printAdminSubmittedTimesheetByGroupKey(key) {
    if (!currentUser || String(currentUser.role || '').toLowerCase() !== 'admin') {
        Swal.fire('ไม่มีสิทธิ์', 'เฉพาะ Admin สามารถพิมพ์รายการส่งเบิกย้อนหลังได้', 'error');
        return;
    }
    const group = window.submittedGroupsCache && window.submittedGroupsCache[key];
    if (!group || !Array.isArray(group.logIds) || !group.logIds.length) {
        Swal.fire('ไม่พบข้อมูล', 'กรุณารีเฟรชรายการส่งเบิกแล้วลองใหม่', 'warning');
        return;
    }
    const token = sessionStorage.getItem('sessionToken');
    if (!token) { Swal.fire('Session หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', 'warning'); return; }
    const popup = window.open('', '_blank'); // Must be opened by the user's click to avoid popup blocking.
    if (!popup) {
        Swal.fire('ไม่สามารถเปิดหน้าพิมพ์', 'โปรดอนุญาต Pop-ups สำหรับเว็บไซต์นี้แล้วลองใหม่', 'warning');
        return;
    }
    popup.document.open();
    popup.document.write('<!doctype html><html lang="th"><meta charset="utf-8"><title>กำลังเตรียมใบลงเวลา</title><body style="font-family:sans-serif;padding:30px">กำลังตรวจสอบข้อมูลใบลงเวลาจากระบบ...</body></html>');
    popup.document.close();
    google.script.run.withSuccessHandler(result => {
        try {
            const html = adminSubmittedPrintHtml_(result);
            if (popup.closed) return;
            popup.document.open();
            popup.document.write(html);
            popup.document.close();
            // Unlike the main student page, the new about:blank window does not inherit
            // the Sarabun webfont. Wait for that font before opening Windows print preview.
            popup.ubuAdminPrintTimesheet = async function() {
                try {
                    if (popup.document.fonts) {
                        await popup.document.fonts.load('400 14px Sarabun');
                        await popup.document.fonts.ready;
                    }
                } catch (fontError) {
                    console.warn('Sarabun webfont unavailable: printer may use locally installed TH Sarabun PSK.', fontError);
                }
                if (!popup.closed) { popup.focus(); popup.print(); }
            };
            popup.focus();
        } catch (err) {
            if (!popup.closed) popup.close();
            Swal.fire('ไม่สามารถสร้างใบลงเวลา', err && err.message ? err.message : String(err), 'error');
        }
    }).withFailureHandler(err => {
        if (!popup.closed) popup.close();
        Swal.fire('พิมพ์ใบลงเวลาไม่สำเร็จ', (err && err.message) || String(err), 'error');
    }).getSubmittedTimesheetForAdmin(token, group.logIds.slice());
}



// Data Export Center V26: work-date scoped CSV aggregation and matching Payroll statuses.
function deSetAggregateDateRange(reset) {
    const yearSelect = document.getElementById('dlAggregateFiscalYear');
    const from = document.getElementById('dlAggregateDateFrom');
    const to = document.getElementById('dlAggregateDateTo');
    const note = document.getElementById('dlAggregateRangeNote');
    if (!yearSelect || !from || !to) return;
    const year = Number(yearSelect.value);
    if (!Number.isInteger(year) || year < 2560 || year > 2700) return;
    const min = String(year - 544) + '-10-01';
    const max = String(year - 543) + '-09-30';
    from.min = min; from.max = max;
    to.min = min; to.max = max;
    if (reset || !from.value || from.value < min || from.value > max) from.value = min;
    if (reset || !to.value || to.value < min || to.value > max) to.value = max;
    if (note) note.textContent = 'เลือกวันที่ทำงานภายในปีงบประมาณ ' + year + ' (' + min + ' ถึง ' + max + ') รวมวันเริ่มต้นและวันสิ้นสุด';
}
function deInitializeDownloadSummary() {
    const yearSelect = document.getElementById('dlAggregateFiscalYear');
    const agencyBox = document.getElementById('dlAggregateAgencyBox');
    const agencySelect = document.getElementById('dlAggregateAgency');
    if (!yearSelect || !agencyBox || !agencySelect) return;
    const today = new Date();
    const currentFiscalYear = today.getFullYear() + 543 + (today.getMonth() >= 9 ? 1 : 0);
    if (!yearSelect.options.length) {
        for (let year = currentFiscalYear; year >= currentFiscalYear - 5; year--) {
            const option = document.createElement('option');
            option.value = String(year);
            option.textContent = String(year);
            yearSelect.appendChild(option);
        }
    }
    if (!yearSelect.dataset.deRangeBound) {
        yearSelect.addEventListener('change', function() { deSetAggregateDateRange(true); });
        yearSelect.dataset.deRangeBound = '1';
    }
    deSetAggregateDateRange(false);
    agencyBox.style.display = currentUser && currentUser.role === 'admin' ? 'block' : 'none';
    if (currentUser && currentUser.role !== 'admin') {
        agencySelect.replaceChildren();
        const option = document.createElement('option');
        option.value = currentUser.faculty || '';
        option.textContent = currentUser.faculty || 'หน่วยงานของฉัน';
        agencySelect.appendChild(option);
    }
}
function deApplyAgencyOptions(agencies) {
    const select = document.getElementById('dlAggregateAgency');
    if (!select || !currentUser || currentUser.role !== 'admin') return;
    select.replaceChildren();
    const all = document.createElement('option'); all.value = ''; all.textContent = 'ทุกหน่วยงาน'; select.appendChild(all);
    (Array.isArray(agencies) ? agencies : []).forEach(function(name) {
        const option = document.createElement('option');
        option.value = name; option.textContent = name; select.appendChild(option);
    });
}
function downloadConsolidatedApplicationsUi() {
    const year = document.getElementById('dlAggregateFiscalYear');
    const agency = document.getElementById('dlAggregateAgency');
    const dateFrom = document.getElementById('dlAggregateDateFrom');
    const dateTo = document.getElementById('dlAggregateDateTo');
    const button = document.getElementById('dlAggregateButton');
    const status = document.getElementById('dlAggregateStatus');
    if (!year || !dateFrom || !dateTo || !button || !status || button.disabled) return;
    deSetAggregateDateRange(false);
    const from = dateFrom.value, to = dateTo.value;
    if (!from || !to) { showAlert('กรุณาเลือกวันที่เริ่มต้นและวันที่สิ้นสุดการปฏิบัติงาน', 'warning'); return; }
    if (from > to) { showAlert('วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด', 'warning'); return; }
    if (from < dateFrom.min || to > dateTo.max) { showAlert('กรุณาเลือกช่วงวันที่ภายในปีงบประมาณที่กำหนด', 'warning'); return; }
    const token = sessionStorage.getItem('sessionToken') || '';
    if (!token) { showAlert('กรุณาเข้าสู่ระบบใหม่ก่อนดาวน์โหลดข้อมูล', 'warning'); return; }
    const opts = { fiscalYear: year.value, agency: agency ? agency.value : '', dateFrom: from, dateTo: to };
    button.disabled = true;
    status.textContent = 'กำลังรวมเฉพาะรายการทำงานวันที่ ' + from + ' ถึง ' + to + ' และตรวจสอบ Payroll...';
    google.script.run
      .withSuccessHandler(function(res) {
          button.disabled = false;
          if (!res || !res.success) { status.textContent = 'ไม่สามารถดาวน์โหลดได้'; showAlert((res && res.message) || 'ไม่พบข้อมูล', 'warning'); return; }
          try {
              const blob = deBase64ToBlob(res.data, 'text/csv;charset=utf-8;');
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url; link.download = res.filename; document.body.appendChild(link); link.click(); link.remove();
              setTimeout(function() { URL.revokeObjectURL(url); }, 12000);
              const info = res.summary || {};
              const skips = info.skipped || {};
              const skipped = Object.values(skips).reduce(function(a, b) { return a + (Number(b) || 0); }, 0);
              status.textContent = 'ดาวน์โหลดวันที่ ' + (info.dateFrom || from) + ' ถึง ' + (info.dateTo || to) + ': ' + (info.students || 0) + ' คน / ' + (info.periods || 0) + ' ช่วง / ' + Number(info.amount || 0).toLocaleString('th-TH') + ' บาท' + (skipped ? ' (ข้อมูลต้องตรวจสอบ ' + skipped + ' รายการ)' : '');
          } catch (e) { status.textContent = 'สร้างไฟล์ไม่สำเร็จ'; showAlert(e.message || String(e), 'error'); }
      })
      .withFailureHandler(function(err) {
          button.disabled = false; status.textContent = 'โหลดข้อมูลไม่สำเร็จ';
          showAlert((err && err.message) || 'ไม่สามารถดาวน์โหลดข้อมูลได้ กรุณาลองใหม่', 'error');
      })
      .downloadConsolidatedApplications(token, opts);
}


function deBase64ToBlob(data, mime) {
    const bytes = atob(data);
    const raw = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) raw[i] = bytes.charCodeAt(i);
    return new Blob([raw], { type: mime });
}
