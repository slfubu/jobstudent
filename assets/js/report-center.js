/* UBU Student Jobs • Central Report Export Hub */
(function () {
  'use strict';

  const byId = id => document.getElementById(id);

  function currentRole() {
    try {
      const user = JSON.parse(sessionStorage.getItem('currentUser') || 'null');
      return String(user && user.role || '').toLowerCase();
    } catch (_) {
      return '';
    }
  }

  function currentFiscalYear() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Bangkok', year: 'numeric', month: 'numeric'
    }).formatToParts(new Date());
    const year = Number(parts.find(x => x.type === 'year').value);
    const month = Number(parts.find(x => x.type === 'month').value);
    return year + 543 + (month >= 10 ? 1 : 0);
  }

  function injectStyles() {
    if (byId('reportCenterStyles')) return;
    const style = document.createElement('style');
    style.id = 'reportCenterStyles';
    style.textContent = `
      #reportCenterSection .rc-wrap{max-width:1200px;margin:0 auto}
      #reportCenterSection .rc-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;border-bottom:2px solid var(--secondary-color,#233b82);padding-bottom:16px;margin-bottom:18px}
      #reportCenterSection .rc-head h2{margin:0 0 5px;color:var(--secondary-color,#233b82);font-size:22px}
      #reportCenterSection .rc-head p{margin:0;color:#64748b;font-size:13px;line-height:1.6}
      #reportCenterSection .rc-filter{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#f5f8fc;border:1px solid #dbe5ef;border-radius:9px;padding:13px 15px;margin:16px 0 22px}
      #reportCenterSection .rc-filter label{font-weight:600;color:#334155;font-size:13px}
      #reportCenterSection .rc-filter select{min-width:150px;max-width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;font:inherit}
      #reportCenterSection .rc-group{margin:22px 0}
      #reportCenterSection .rc-group h3{display:flex;align-items:center;gap:8px;margin:0 0 12px;color:#26384a;font-size:17px}
      #reportCenterSection .rc-table-wrap{width:100%;overflow-x:auto;border:1px solid #dbe3ec;border-radius:8px;background:#fff}
      #reportCenterSection .rc-table{width:100%;min-width:850px;border-collapse:collapse;table-layout:fixed}
      #reportCenterSection .rc-table th{padding:12px 14px;background:#f1f5f9;color:#334155;text-align:left;font-size:13px;font-weight:700;border-bottom:1px solid #dbe3ec;white-space:nowrap}
      #reportCenterSection .rc-table td{padding:12px 14px;border-bottom:1px solid #e8edf3;vertical-align:middle;font-size:13px;color:#334155}
      #reportCenterSection .rc-table tbody tr:last-child td{border-bottom:0}
      #reportCenterSection .rc-table tbody tr:hover{background:#f8fafc}
      #reportCenterSection .rc-table th:nth-child(1),#reportCenterSection .rc-table td:nth-child(1){width:66px;text-align:center}
      #reportCenterSection .rc-table th:nth-child(2),#reportCenterSection .rc-table td:nth-child(2){width:29%}
      #reportCenterSection .rc-table th:nth-child(3),#reportCenterSection .rc-table td:nth-child(3){width:auto}
      #reportCenterSection .rc-table th:nth-child(4),#reportCenterSection .rc-table td:nth-child(4){width:250px}
      #reportCenterSection .rc-row-number{color:#64748b;font-weight:600}
      #reportCenterSection .rc-card-title{display:flex;align-items:center;gap:8px;font-weight:700;color:#26384a;line-height:1.5}
      #reportCenterSection .rc-card-title .material-icons{color:var(--secondary-color,#1976d2);font-size:20px;flex:0 0 auto}
      #reportCenterSection .rc-report-card p{font-size:12px;line-height:1.6;color:#64748b;margin:0}
      #reportCenterSection .rc-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:0}
      #reportCenterSection .rc-actions .btn{font-size:12px;padding:7px 10px;white-space:nowrap}
      #reportCenterSection .rc-actions select{max-width:180px}
      @media(max-width:700px){#reportCenterSection .rc-table{min-width:780px}#reportCenterSection .rc-filter{align-items:stretch}#reportCenterSection .rc-filter label{width:100%}#reportCenterSection .rc-filter select{width:100%}}
      #reportCenterSection .rc-status{margin-top:18px;padding:11px 14px;border-radius:7px;background:#f8fafc;border:1px solid #e2e8f0;color:#475569;font-size:13px;min-height:20px}
      #reportCenterSection .rc-status[aria-busy=true]{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}
      #reportCenterSection .rc-hint{margin:10px 0;color:#64748b;font-size:12px;line-height:1.6}
      @media(max-width:600px){#reportCenterSection .card{padding:15px}#reportCenterSection .rc-filter{align-items:stretch}#reportCenterSection .rc-filter label{width:100%}#reportCenterSection .rc-filter select{width:100%}}
    `;
    document.head.appendChild(style);
  }

  function yearOptions() {
    const current = currentFiscalYear();
    return Array.from({ length: 7 }, (_, i) => current - i)
      .map(year => `<option value="${year}" ${year === current ? 'selected' : ''}>ปีงบประมาณ ${year}</option>`)
      .join('');
  }

  function render() {
    const root = byId('reportCenterSection');
    if (!root) return;
    injectStyles();
    if (root.dataset.reportCenterBuilt === '1') {
      applyRoleVisibility();
      return;
    }

    root.innerHTML = `
      <div class="card rc-wrap">
        <div class="rc-head">
          <div>
            <h2><i class="material-icons" style="vertical-align:-5px;margin-right:6px">folder_special</i>ศูนย์รายงานข้อมูล</h2>
            <p>รวมรายการส่งออกรายงานจากหน้าต่าง ๆ ของระบบไว้ในที่เดียว เลือกปีงบประมาณและดาวน์โหลดไฟล์ได้จากหน้านี้</p>
          </div>
        </div>

        <div class="rc-filter">
          <label for="rcFiscalYear">ปีงบประมาณสำหรับรายงาน</label>
          <select id="rcFiscalYear">${yearOptions()}</select>
          <label for="rcPayrollStatus">สถานะรายการเบิกจ่าย</label>
          <select id="rcPayrollStatus">
            <option value="all">ทุกรายการ</option>
            <option value="pending">รอตรวจสอบ</option>
            <option value="approved">อนุมัติรอโอนเงิน</option>
            <option value="transferred">โอนเงินสำเร็จ</option>
          </select>
        </div>

        <div class="rc-group" data-rc-group="fiscal">
          <h3><i class="material-icons">account_balance</i>รายงานงบประมาณและการเบิกจ่าย</h3>
          <div class="rc-table-wrap"><table class="rc-table"><thead><tr><th scope="col">ลำดับ</th><th scope="col">รายงาน</th><th scope="col">รายละเอียด</th><th scope="col">จัดการ</th></tr></thead><tbody>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">1</td><td><div class="rc-card-title"><i class="material-icons">history</i>ประวัติการเบิกจ่ายงบประมาณ (Log)</div></td><td><p>รายการเบิกจ่ายตามปีงบประมาณ พร้อมวันที่ หน่วยงาน คณะ สถานะ และยอดเงิน</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-fiscal="historyLogSection"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">2</td><td><div class="rc-card-title"><i class="material-icons">calendar_month</i>รายงานสรุปประจำเดือน</div></td><td><p>รายการเบิกจ่ายรายเดือนของปีที่เลือก แยกยอดโอนสำเร็จและยอดอนุมัติรอโอน</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-fiscal="monthlyReportSection"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">3</td><td><div class="rc-card-title"><i class="material-icons">analytics</i>รายงานสรุปการเบิกจ่าย (Executive View)</div></td><td><p>ภาพรวมงบจัดสรร ยอดโอนสำเร็จ ยอดรอโอน และผลการดำเนินงานรายหน่วยงาน</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-fiscal="execReportSection"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">4</td><td><div class="rc-card-title"><i class="material-icons">pie_chart</i>วิเคราะห์งบประมาณรายไตรมาส</div></td><td><p>ยอดเบิกจ่ายและจำนวนรายการแยกตามไตรมาสของปีงบประมาณ</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-fiscal="quarterlyAnalysisSection"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">5</td><td><div class="rc-card-title"><i class="material-icons">school</i>สถิติการสมัครและการจ้างงานรายคณะ</div></td><td><p>จำนวนผู้สมัคร ผู้มีรายการเบิกจ่าย และอัตราการจ้าง แยกตามคณะ</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-fiscal="facultyStatsSection"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">6</td><td><div class="rc-card-title"><i class="material-icons">apartment</i>สถิติการสมัครและการจ้างงานรายหน่วยงาน</div></td><td><p>จำนวนผู้สมัคร รายการเบิกจ่าย และยอดโอนสำเร็จ แยกตามหน่วยงาน</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-fiscal="facultyStatsSection" data-rc-mode="agencies"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">7</td><td><div class="rc-card-title"><i class="material-icons">trending_up</i>การประมาณการงบประมาณ</div></td><td><p>ข้อมูลการใช้จ่ายจริงและประมาณการงบประมาณตามปีที่เลือก</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-fiscal="budgetForecastSection"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
          </tbody></table></div>
        </div>

        <div class="rc-group" data-rc-group="audit">
          <h3><i class="material-icons">fact_check</i>รายงานตรวจสอบและข้อมูลย้อนหลัง</h3>
          <div class="rc-table-wrap"><table class="rc-table"><thead><tr><th scope="col">ลำดับ</th><th scope="col">รายงาน</th><th scope="col">รายละเอียด</th><th scope="col">จัดการ</th></tr></thead><tbody>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">1</td><td><div class="rc-card-title"><i class="material-icons">receipt_long</i>รายงานตรวจสอบการเบิกจ่าย (รายละเอียด Log)</div></td><td><p>รายละเอียดการทำงานและการเบิกจ่ายของนักศึกษาในปีงบประมาณที่เลือก</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-audit="detail"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">2</td><td><div class="rc-card-title"><i class="material-icons">summarize</i>รายงานตรวจสอบสรุปยอดเงินรายคน</div></td><td><p>สรุปจำนวนงานและยอดเงินรวมของนักศึกษาแต่ละคนในปีงบประมาณที่เลือก</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-audit="summary"><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin,executive"><td class="rc-row-number">3</td><td><div class="rc-card-title"><i class="material-icons">archive</i>ประวัติการเบิกจ่ายสำหรับจัดเก็บย้อนหลัง</div></td><td><p>ส่งออกข้อมูลประวัติการเบิกจ่ายสำหรับสำรองและจัดเก็บเป็นไฟล์ CSV</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-year-end><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
          <tr class="rc-report-card" data-rc-roles="admin"><td class="rc-row-number">4</td><td><div class="rc-card-title"><i class="material-icons">restore_page</i>ประวัติการคืน / ยกเลิก / เพิกถอนรายการ</div></td><td><p>ประวัติการดำเนินการตามปีงบประมาณ พร้อมเหตุผล ผู้ดำเนินการ และสถานะก่อน–หลัง</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-correction><i class="material-icons">download</i> ดาวน์โหลด CSV</button></div></td></tr>
</tbody></table></div>
        </div>

        <div class="rc-group" data-rc-group="payroll">
          <h3><i class="material-icons">payments</i>รายงานรายการเบิกจ่ายและการโอนเงิน</h3>
          <div class="rc-table-wrap"><table class="rc-table"><thead><tr><th scope="col">ลำดับ</th><th scope="col">รายงาน</th><th scope="col">รายละเอียด</th><th scope="col">จัดการ</th></tr></thead><tbody>
            <tr class="rc-report-card" data-rc-roles="admin,staff"><td class="rc-row-number">1</td><td><div class="rc-card-title"><i class="material-icons">assignment_turned_in</i>รายการเบิกจ่ายตามสถานะ</div></td><td><p>ส่งออกรายการ Payroll ตามปีงบประมาณและสถานะที่เลือก รวมข้อมูลหน่วยงาน งาน นักศึกษา วันที่ และจำนวนเงิน</p></td><td><div class="rc-actions">
                <button class="btn btn-success" type="button" data-rc-payroll><i class="material-icons">download</i> ดาวน์โหลด CSV</button>
                <button class="btn btn-secondary" type="button" data-rc-open="payroll"><i class="material-icons">open_in_new</i> เลือกงาน/ดูรายละเอียด</button>
              </div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin"><td class="rc-row-number">2</td><td><div class="rc-card-title"><i class="material-icons">task_alt</i>รายงานงานที่ปิดบัญชีแล้ว</div></td><td><p>เลือกงานที่ปิดบัญชีแล้วเพื่อส่งออกรายชื่อนักศึกษาและยอดเงินเป็นไฟล์ CSV</p></td><td><div class="rc-actions">
                <select id="rcClosedJobSelect" aria-label="เลือกงานที่ปิดบัญชีแล้ว" style="flex:1;min-width:150px;padding:8px;border:1px solid #cbd5e1;border-radius:6px"><option value="">กดโหลดรายการก่อน</option></select>
                <button class="btn btn-secondary" type="button" data-rc-load-closed><i class="material-icons">refresh</i> โหลดรายการ</button>
                <button class="btn btn-success" type="button" data-rc-closed-download><i class="material-icons">download</i> ดาวน์โหลด CSV</button>
              </div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin"><td class="rc-row-number">3</td><td><div class="rc-card-title"><i class="material-icons">description</i>รายงานการเบิกจ่ายฉบับ Excel</div></td><td><p>ดาวน์โหลดไฟล์ Excel ของรายงานที่สร้างไว้แล้ว หากยังไม่ได้สร้างรายงาน ให้เปิดหน้าสร้างรายงานและเลือกหน่วยงาน/งานก่อน</p></td><td><div class="rc-actions">
                <button class="btn btn-success" type="button" data-rc-payment-export><i class="material-icons">download</i> ดาวน์โหลด Excel ที่สร้างไว้</button>
                <button class="btn btn-secondary" type="button" data-rc-open="payment"><i class="material-icons">open_in_new</i> ไปสร้างรายงาน</button>
              </div></td></tr>
          </tbody></table></div>
        </div>

        <div class="rc-group" data-rc-group="applicants">
          <h3><i class="material-icons">groups</i>รายงานผู้สมัครและข้อมูลการจ้างงาน</h3>
          <div class="rc-table-wrap"><table class="rc-table"><thead><tr><th scope="col">ลำดับ</th><th scope="col">รายงาน</th><th scope="col">รายละเอียด</th><th scope="col">จัดการ</th></tr></thead><tbody>
            <tr class="rc-report-card" data-rc-roles="admin,staff"><td class="rc-row-number">1</td><td><div class="rc-card-title"><i class="material-icons">cloud_download</i>ศูนย์ดาวน์โหลดข้อมูลผู้สมัคร</div></td><td><p>รวมเครื่องมือเดิมสำหรับดาวน์โหลดรายชื่อผู้สมัครรายกิจกรรม สรุปรายชื่อนักศึกษาตามช่วงวันที่ทำงาน และข้อมูลตามช่วงเวลา</p></td><td><div class="rc-actions"><button class="btn btn-primary" type="button" data-rc-open="applicants"><i class="material-icons">open_in_new</i> เปิดศูนย์ดาวน์โหลด</button></div></td></tr>
            <tr class="rc-report-card" data-rc-roles="admin"><td class="rc-row-number">2</td><td><div class="rc-card-title"><i class="material-icons">badge</i>รายชื่อผู้มีประวัติทำงานระหว่างเรียน</div></td><td><p>สรุปรายบุคคลตามปีงบประมาณ: เลขบัตรประชาชน (จากพร้อมเพย์ 13 หลัก), ชื่อ-นามสกุล, คณะ และยอดเงินรวมที่อนุมัติหรือโอนสำเร็จ ไม่ใช้ตัวกรองสถานะด้านบน</p></td><td><div class="rc-actions"><button class="btn btn-success" type="button" data-rc-work-history><i class="material-icons">download</i> ดาวน์โหลด Excel</button></div></td></tr>
          </tbody></table></div>
        </div>

        <p class="rc-hint">หมายเหตุ: รายงานที่มีตัวกรองจะใช้ปีงบประมาณหรือสถานะตามที่เลือกด้านบน ส่วนรายงาน Excel ต้องสร้างรายงานจากหน้าสร้างรายงานก่อนจึงจะดาวน์โหลดได้ ปุ่มดาวน์โหลดเดิมในแต่ละหน้ายังคงใช้งานได้ตามปกติ</p>
        <div class="rc-status" id="rcReportStatus" role="status" aria-live="polite">พร้อมดาวน์โหลดรายงาน เลือกรายงานที่ต้องการได้เลย</div>
      </div>
    `;
    root.dataset.reportCenterBuilt = '1';
    root.addEventListener('click', handleClick);
    applyRoleVisibility();
  }

  function applyRoleVisibility() {
    const root = byId('reportCenterSection');
    if (!root) return;
    const role = currentRole();
    root.querySelectorAll('[data-rc-roles]').forEach(card => {
      const allowed = String(card.getAttribute('data-rc-roles') || '').split(',').map(x => x.trim());
      card.style.display = allowed.includes(role) ? '' : 'none';
    });
    root.querySelectorAll('[data-rc-group]').forEach(group => {
      const cards = Array.from(group.querySelectorAll('.rc-report-card'));
      group.style.display = cards.some(card => card.style.display !== 'none') ? '' : 'none';
    });
  }

  function setStatus(message, busy) {
    const status = byId('rcReportStatus');
    if (!status) return;
    status.textContent = message;
    status.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  function openExistingPage(navId, fallbackSection) {
    const nav = byId(navId);
    if (nav) {
      nav.click();
      return true;
    }
    if (typeof window.showSection === 'function' && fallbackSection) {
      window.showSection(fallbackSection);
      return true;
    }
    return false;
  }

  async function downloadWorkHistory(year) {
    if (currentRole() !== 'admin') throw new Error('เฉพาะผู้ดูแลระบบเท่านั้น');
    const token = sessionStorage.getItem('sessionToken') || '';
    if (!token) throw new Error('กรุณาเข้าสู่ระบบใหม่');
    const response = await new Promise((resolve, reject) => {
      google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)
        .downloadAnnualWorkHistory(token, year);
    });
    if (!response || !response.success || !response.data) {
      throw new Error(response && response.message || 'ไม่พบข้อมูลตามเงื่อนไขที่เลือก');
    }
    const raw = atob(response.data);
    const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Student_Work_History_FY' + year + '.xlsx';
    document.body.appendChild(link);
    try { link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
    const skipped = response.skipped || {};
    const skippedCount = ['undated','missingStudentId','invalidAmount'].reduce((n,k) => n + (Number(skipped[k]) || 0),0);
    let status = 'ดาวน์โหลดรายชื่อปีงบประมาณ ' + year + ' จำนวน ' + Number(response.students).toLocaleString('th-TH') + ' คน ยอดเงินรวม ' + Number(response.totalAmount).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2}) + ' บาท';
    if (response.missingPromptPay) status += ' | เว้นเลขพร้อมเพย์ที่ไม่ครบ 13 หลัก ไม่พบ หรือบัญชีซ้ำ ' + response.missingPromptPay + ' คน';
    if (response.missingName) status += ' | ไม่พบชื่อ ' + response.missingName + ' คน';
    if (response.missingFaculty) status += ' | ไม่พบคณะ ' + response.missingFaculty + ' คน';
    if (skippedCount) status += ' | ข้ามรายการที่วันที่ไม่ถูกต้อง (ทุกปี) ' + (Number(skipped.undated)||0) + ' / รหัสนักศึกษาว่าง ' + (Number(skipped.missingStudentId)||0) + ' / ยอดเงินผิดปกติ ' + (Number(skipped.invalidAmount)||0);
    return status;
  }

  async function handleClick(event) {
    const button = event.target.closest('button[data-rc-fiscal],button[data-rc-audit],button[data-rc-year-end],button[data-rc-correction],button[data-rc-payroll],button[data-rc-payment-export],button[data-rc-open],button[data-rc-load-closed],button[data-rc-closed-download],button[data-rc-work-history]');
    if (!button || button.disabled) return;

    const year = Number(byId('rcFiscalYear') && byId('rcFiscalYear').value) || currentFiscalYear();
    const payrollStatus = byId('rcPayrollStatus') ? byId('rcPayrollStatus').value : 'all';
    button.disabled = true;
    setStatus('กำลังเตรียมข้อมูลรายงาน กรุณารอสักครู่…', true);

    try {
      let ok = false;
      let customStatus = '';
      if (button.hasAttribute('data-rc-work-history')) {
        customStatus = await downloadWorkHistory(year);
        ok = true;
      } else if (button.hasAttribute('data-rc-fiscal')) {
        if (typeof window.exportFiscalReportFromCenter !== 'function') throw new Error('ยังไม่ได้ติดตั้งตัวส่งออกรายงานงบประมาณ');
        ok = await window.exportFiscalReportFromCenter(button.getAttribute('data-rc-fiscal'), year, button.getAttribute('data-rc-mode') || '');
      } else if (button.hasAttribute('data-rc-audit')) {
        if (typeof window.exportAuditReportFromCenter !== 'function') throw new Error('ยังไม่ได้ติดตั้งตัวส่งออกรายงานตรวจสอบ');
        ok = await window.exportAuditReportFromCenter(button.getAttribute('data-rc-audit'), year);
      } else if (button.hasAttribute('data-rc-correction')) {
        ok = await window.exportPaymentCorrectionHistoryFromCenter(year);
      } else if (button.hasAttribute('data-rc-year-end')) {
        if (typeof window.exportYearEndHistoryFromCenter !== 'function') throw new Error('ยังไม่ได้ติดตั้งตัวส่งออกข้อมูลย้อนหลัง');
        ok = await window.exportYearEndHistoryFromCenter();
      } else if (button.hasAttribute('data-rc-payroll')) {
        if (typeof window.exportPayrollReportFromCenter !== 'function') throw new Error('ยังไม่ได้ติดตั้งตัวส่งออกรายการเบิกจ่าย');
        ok = await window.exportPayrollReportFromCenter(year, payrollStatus);
      } else if (button.hasAttribute('data-rc-payment-export')) {
        if (typeof window.exportCurrentPaymentReportFromCenter !== 'function') throw new Error('ยังไม่ได้ติดตั้งตัวส่งออกรายงาน Excel');
        ok = window.exportCurrentPaymentReportFromCenter();
      } else if (button.hasAttribute('data-rc-load-closed')) {
        if (typeof window.loadClosedJobReportOptionsFromCenter !== 'function') throw new Error('ยังไม่ได้ติดตั้งตัวโหลดรายการงานที่ปิดบัญชีแล้ว');
        const jobs = await window.loadClosedJobReportOptionsFromCenter();
        const select = byId('rcClosedJobSelect');
        if (select) {
          select.replaceChildren(new Option('-- เลือกงานที่ปิดบัญชีแล้ว --',''));
          jobs.forEach(job => {
            const title = String(job.jobTitle || '').trim();
            if (title) select.add(new Option(title + ' • ' + String(job.jobAgency || ''), title));
          });
        }
        ok = jobs.length > 0;
        customStatus = ok ? 'โหลดรายการงานที่ปิดบัญชีแล้วเรียบร้อย กรุณาเลือกงานแล้วกดดาวน์โหลด CSV' : 'ไม่พบงานที่ปิดบัญชีแล้วในข้อมูลปัจจุบัน';
      } else if (button.hasAttribute('data-rc-closed-download')) {
        const select = byId('rcClosedJobSelect');
        const title = select ? select.value : '';
        if (!title) throw new Error('กรุณาโหลดรายการและเลือกงานที่ปิดบัญชีแล้วก่อน');
        if (typeof window.downloadClosedJobReportFromCenter !== 'function') throw new Error('ยังไม่ได้ติดตั้งตัวส่งออกรายงานงานที่ปิดบัญชีแล้ว');
        ok = window.downloadClosedJobReportFromCenter(title);
      } else if (button.hasAttribute('data-rc-open')) {
        const page = button.getAttribute('data-rc-open');
        if (page === 'applicants') ok = openExistingPage('navDownloadData', 'downloadDataSection');
        else if (page === 'payment') ok = openExistingPage('navAdminReport', 'adminReportSection');
        else if (page === 'payroll') ok = openExistingPage('navReportDisbursed', 'reportDisbursedSection');
        customStatus = ok ? 'เปิดหน้าที่เลือกแล้ว สามารถดำเนินการสร้างรายงานหรือเลือกข้อมูลเพิ่มเติมได้' : '';
      }
      if (customStatus) setStatus(customStatus, false);
      else if (ok) setStatus('ส่งคำสั่งดาวน์โหลดเรียบร้อยแล้ว หากเบราว์เซอร์ถาม ให้ยืนยันการดาวน์โหลดไฟล์', false);
      else setStatus('ไม่สามารถดาวน์โหลดรายงานได้ หรือยังไม่มีข้อมูลตามเงื่อนไขที่เลือก', false);
    } catch (error) {
      setStatus('ดาวน์โหลดไม่สำเร็จ: ' + (error && error.message || String(error)), false);
      if (typeof window.showAlert === 'function') window.showAlert((error && error.message) || 'ไม่สามารถดาวน์โหลดรายงานได้', 'error');
    } finally {
      button.disabled = false;
    }
  }

  function initReportCenter() {
    render();
    applyRoleVisibility();
    const status = byId('rcReportStatus');
    if (status && !status.textContent) status.textContent = 'พร้อมดาวน์โหลดรายงาน เลือกรายงานที่ต้องการได้เลย';
  }

  if (typeof window.setupNavClick === 'function') {
    window.setupNavClick('navReportCenter', 'reportCenterSection', initReportCenter);
  } else if (typeof setupNavClick === 'function') {
    setupNavClick('navReportCenter', 'reportCenterSection', initReportCenter);
  }
})();
