// แปลงชื่อหน่วยงานเพื่อแสดงในเอกสารใบลงเวลาเท่านั้น ไม่แก้ข้อมูลในฐานข้อมูล
function getTimesheetAgencyName(agency) {
    const name = String(agency == null ? '' : agency).trim();
    if (!name) return '-';
    // หากเป็นชื่อที่จัดกลุ่มแล้ว ให้แสดงตามข้อมูลเดิม ไม่ใส่วงเล็บซ้ำ
    if (/^.+\s*\(.+\)$/.test(name)) return name;

    const normalizeAgency = value => String(value || '')
        .normalize('NFC')
        .replace(/[\s\u200B-\u200D\uFEFF]/g, '')
        .replace(/ำ/g, 'ํา');
    const groups = {
        'กลุ่มงานสวัสดิการนักศึกษา': [
            'ทุนการศึกษา',
            'แนะแนวและให้คำปรึกษาสุขภาพจิต',
            'จัดหางานและจ้างงานระหว่างเรียน',
            'กองทุนเงินให้กู้ยืมเพื่อการศึกษา',
            'งานวินัยและสวัสดิภาพนักศึกษา'
        ],
        'กองพัฒนานักศึกษา': [
            'ผู้อำนวยการกอง'
        ],
        'กลุ่มงานพัฒนานักศึกษา': [
            'งานพัฒนานักศึกษา',
            'งานกีฬาและนันทนาการ'
        ],
        'กลุ่มงานศิษย์เก่าสัมพันธ์': [
            'งานอำนวยการ',
            'งานศิษย์เก่าสัมพันธ์'
        ]
    };
    for (const [groupName, subDepartments] of Object.entries(groups)) {
        const matched = subDepartments.find(sub => normalizeAgency(sub) === normalizeAgency(name));
        if (matched) return `${groupName} (${matched})`;
    }
    // ชื่อหน่วยงานระดับกอง/กลุ่มที่ไม่มีงานย่อย หรือชื่อที่ไม่อยู่ในโครงสร้าง
    return name;
}

// --- 1. ตั้งค่าเมนู ---
setupNavClick('navSpecialPayroll', 'specialPayrollSection', () => {
    resetSpecialForm();
    // เรียกฟังก์ชันเติมรายชื่อหน่วยงานลง Dropdown (ใช้ฟังก์ชันเดิมที่มีอยู่แล้ว)
    populateDepartments('spTargetDept'); 
});

// --- 2. ฟังก์ชันค้นหานักศึกษา ---
function searchStudentForSpecialPay() {
    const id = document.getElementById('specialSearchId').value.trim();
    if (!id) {
        showAlert('กรุณาระบุรหัสนักศึกษา', 'error');
        return;
    }

    showLoading();
    // เรียก Backend ให้ค้นหา (ต้องสร้างฟังก์ชัน findStudentByCode ใน Google Apps Script)
    google.script.run.withSuccessHandler(res => {
        hideLoading();
        if (res.success) {
const st = res.data;
    // Update UI Elements (ID ใหม่)
    document.getElementById('spShowName').textContent = `${st.prefix}${st.firstName} ${st.lastName}`;
    document.getElementById('spShowId').textContent = st.studentId; // เพิ่มตัวนี้
    document.getElementById('spShowFaculty').textContent = st.faculty;
    
    // Update Hidden Values
    document.getElementById('spStudentIdVal').value = st.studentId;
    document.getElementById('spStudentNameVal').value = `${st.prefix}${st.firstName} ${st.lastName}`;
    document.getElementById('spStudentFacultyVal').value = st.faculty;

    // Show Form
    document.getElementById('specialPayFormArea').style.display = 'block';
    if(document.querySelectorAll('.work-row').length === 0) {
        addWorkRow();
            }
        } else {
            showAlert('ไม่พบข้อมูลนักศึกษารหัสนี้', 'error');
            document.getElementById('specialPayFormArea').style.display = 'none';
        }
    }).findStudentByCode(id);
}

function addWorkRow() {
    const tbody = document.getElementById('spWorkTableBody');
    const rowId = 'row_' + new Date().getTime() + Math.random();
    
    const tr = document.createElement('tr');
    tr.className = 'work-row';
    tr.id = rowId;
    
    // --- แก้ไขตรง HTML ด้านล่างนี้ (เพิ่ม option evening) ---
    tr.innerHTML = `
        <td>
            <input type="date" class="sp-input-date sp-date" required>
        </td>
        <td>
            <select class="sp-select-session sp-session" onchange="calcSpecialTotal()" required>
                <option value="morning">เช้า (08:30-12:00)</option>
                <option value="afternoon">บ่าย (13:00-16:30)</option>
                <option value="evening">เย็น (16:30-20:00)</option> <option value="full">เต็มวัน (7 ชั่วโมง)</option>
            </select>
        </td>
        <td style="text-align: right;">
            <span class="sp-price-tag"><span class="sp-amount">150</span> บ.</span>
        </td>
        <td style="text-align: center;">
            <i class="material-icons" onclick="removeWorkRow('${rowId}')" style="color: #dc3545; cursor: pointer; font-size: 20px; transition: 0.2s;" onmouseover="this.style.transform='scale(1.2)'" onmouseout="this.style.transform='scale(1)'">delete_outline</i>
        </td>
    `;
    
    tbody.appendChild(tr);
    calcSpecialTotal();
}

function removeWorkRow(rowId) {
    const row = document.getElementById(rowId);
    if(row) row.remove();
    calcSpecialTotal();
}

function calcSpecialTotal() {
    let total = 0;
    const rows = document.querySelectorAll('.work-row');
    
    rows.forEach(row => {
        const session = row.querySelector('.sp-session').value;
        const amountSpan = row.querySelector('.sp-amount');
        let amount = 0;
        
        // กำหนดราคา: ถ้าเป็นเต็มวัน 300, ถ้าเป็นอย่างอื่น (เช้า/บ่าย/เย็น) 150
        if(session === 'full') {
            amount = 300;
        } else {
            amount = 150; // เช้า, บ่าย, เย็น เข้าเงื่อนไขนี้หมด
        }
        
        amountSpan.textContent = amount;
        total += amount;
    });
    
    document.getElementById('spGrandTotal').textContent = total.toLocaleString();
}

function resetSpecialForm() {
    document.getElementById('specialSearchId').value = '';
    document.getElementById('specialPayFormArea').style.display = 'none';
    document.getElementById('specialPayrollForm').reset();
    document.getElementById('spWorkTableBody').innerHTML = '';
    document.getElementById('spGrandTotal').textContent = '0';
}

document.getElementById('specialPayrollForm').addEventListener('submit', (e) => {
    e.preventDefault();
    
    // 1. ตรวจสอบว่าเลือกหน่วยงานหรือยัง (สำหรับ Admin)
    const targetDept = document.getElementById('spTargetDept').value;
    if(!targetDept) {
        showAlert('กรุณาเลือกหน่วยงานเจ้าของงบประมาณ', 'error');
        return;
    }

    const rows = document.querySelectorAll('.work-row');
    if(rows.length === 0) {
        showAlert('กรุณาเพิ่มวันปฏิบัติงานอย่างน้อย 1 วัน', 'error');
        return;
    }

    // รวบรวมข้อมูล Work List
    let workList = [];
    rows.forEach(row => {
        const date = row.querySelector('.sp-date').value;
        const session = row.querySelector('.sp-session').value;
        const amount = parseInt(row.querySelector('.sp-amount').textContent);
        
        if(date) {
            workList.push({ date, session, amount });
        }
    });

    const data = {
        userId: currentUser.id, // ผู้ทำรายการคือ Admin
        studentId: document.getElementById('spStudentIdVal').value,
        studentName: document.getElementById('spStudentNameVal').value,
        studentFaculty: document.getElementById('spStudentFacultyVal').value,
        jobTitle: document.getElementById('spJobTitle').value,
        
        // *** จุดที่แก้ไข: ใช้ค่าจาก Dropdown ที่ Admin เลือก ***
        department: targetDept, 
        
        items: workList
    };

    Swal.fire({
        title: 'ยืนยันการเบิกจ่ายด้วยวิธีพิเศษ',
        html: `
            <div style="text-align:left; font-size:14px;">
                <b>ให้หน่วยงาน:</b> <span style="color:#0d47a1;">${targetDept}</span><br>
                <b>นักศึกษา:</b> ${data.studentName}<br>
                <b>จำนวน:</b> ${workList.length} รายการ<br>
                <b>ยอดรวม:</b> <span style="color:#2e7d32; font-weight:bold; font-size:16px;">${document.getElementById('spGrandTotal').textContent}</span> บาท
            </div>
        `,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'ยืนยัน',
        cancelButtonText: 'ยกเลิก'
    }).then((result) => {
        if (result.isConfirmed) {
            showLoading();
            google.script.run.withSuccessHandler(res => {
                hideLoading();
                if(res.success) {
                    Swal.fire('ทำรายการสำเร็จ', 'ระบบบันทึกการเบิกจ่ายเรียบร้อย', 'success');
                    resetSpecialForm();
                    // รีเซ็ต Dropdown ด้วย
                    document.getElementById('spTargetDept').value = "";
                } else {
                    showAlert(res.message, 'error');
                }
            }).saveBatchPayroll(data);
        }
    });
});

// --- Setup Navigation สำหรับเมนูใหม่ ---

// Verification fiscal-year selector: isolate 2569/2570 and discard prior results on switching.
function selectVerifyFiscalYear(year) {
  var y=Number(year),field=document.getElementById('verifyFiscalYear');
  if(!field||![2569,2570].includes(y))return;
  field.value=String(y);
  window.__verifyFiscalRequestId=(window.__verifyFiscalRequestId||0)+1;
  document.querySelectorAll('#verifyStudentSection .vf-year-option').forEach(function(btn){
    var active=Number(btn.getAttribute('data-year'))===y;
    btn.setAttribute('aria-pressed',String(active));
    btn.style.borderColor=active?'#2358a6':'#dde5f0';
    btn.style.background=active?'#ebf3ff':'#fff';
    btn.style.boxShadow=active?'0 0 0 2px rgba(35,88,166,.11)':'none';
  });
  var msg=document.getElementById('vfFiscalNotice');
  if(msg)msg.textContent='กำลังตรวจสอบเฉพาะรายชื่อปีงบประมาณ '+y+' (1 ต.ค. '+(y-1)+' ถึง 30 ก.ย. '+y+')';
  var input=document.getElementById('verifyInputId');if(input)input.value='';
  var area=document.getElementById('verifyResultArea');if(area)area.style.display='none';
  var missing=document.getElementById('vfNotFound');if(missing)missing.style.display='none';
  if(typeof currentVerifyDataCache!=='undefined')currentVerifyDataCache=null;
}
function loadVerifyFiscalSummary(){
  var token=sessionStorage.getItem('sessionToken');
  if(!token)return;
  google.script.run.withSuccessHandler(function(res){
    if(!res||!res.success){var info=document.getElementById('vfFiscalNotice');if(info)info.textContent=(res&&res.message)||'ไม่สามารถตรวจสอบการแยกปีงบประมาณได้';return;}
    [2569,2570].forEach(function(y){var el=document.getElementById('vfYearCount'+y);if(el)el.textContent='รายชื่อ '+Number((res.years||{})[y]||0).toLocaleString('th-TH')+' คน · ลงทะเบียน '+Number((res.registered||{})[y]||0).toLocaleString('th-TH')+' คน';});
    var info=document.getElementById('vfFiscalNotice');
    if(info&&Number(res.untagged)>0)info.textContent='มีรายชื่อ '+res.untagged+' แถวที่ยังไม่ระบุ FiscalYear — รายการเหล่านี้ไม่ถูกรวมในปี 2569/2570';
  }).withFailureHandler(function(e){var info=document.getElementById('vfFiscalNotice');if(info)info.textContent='อ่านสรุปปีงบประมาณไม่สำเร็จ: '+(e&&e.message||e);}).getStudentVerificationYearSummary(token);
}

setupNavClick('navVerifyStudent', 'verifyStudentSection', () => {
    // เคลียร์ค่าเมื่อเข้าเมนูใหม่
    document.getElementById('verifyInputId').value = '';
    document.getElementById('verifyResultArea').style.display = 'none';
    document.getElementById('vfNotFound').style.display = 'none';
    if (typeof loadVerifyFiscalSummary === 'function') loadVerifyFiscalSummary();
});

// --- ฟังก์ชันค้นหาข้อมูล (Updated for Modern UI) ---
function doVerifySearch() {
    const verifySelectedYear = Number((document.getElementById('verifyFiscalYear') || {}).value || 0);
    if (![2569,2570].includes(verifySelectedYear)) { showAlert('กรุณาเลือกปีงบประมาณ 2569 หรือ 2570 ก่อนค้นหา', 'warning'); return; }

    const id = document.getElementById('verifyInputId').value.trim();
    if(!id) {
        showAlert('กรุณาระบุรหัสนักศึกษา', 'warning');
        return;
    }

    const verifyRequestSerial = (window.__verifyFiscalRequestId = (window.__verifyFiscalRequestId || 0) + 1);
    showLoading();
    
    // 🛡️ ดึง Token จากระบบ
    const token = sessionStorage.getItem('sessionToken');
    
    // เรียกฟังก์ชัน Google Apps Script
    google.script.run.withSuccessHandler(res => {
        if (verifyRequestSerial !== window.__verifyFiscalRequestId || Number((document.getElementById('verifyFiscalYear') || {}).value) !== verifySelectedYear) { hideLoading(); return; }
        hideLoading();
        
        const resultArea = document.getElementById('verifyResultArea');
        const notFoundMsg = document.getElementById('vfNotFound');

        if (res.success && res.data) {
            const d = res.data;
            currentVerifyDataCache = d;
            const vyLabel = document.getElementById('vfSelectedYearLabel'); if (vyLabel) vyLabel.textContent = 'ข้อมูลรายชื่อประจำปีงบประมาณ พ.ศ. ' + verifySelectedYear; // เก็บข้อมูลไว้ใช้พิมพ์
            
            // Show Result
            if(notFoundMsg) notFoundMsg.style.display = 'none';
            resultArea.style.display = 'block';

            // 1. Header Info
            document.getElementById('vfName').textContent = d.fullName;
            document.getElementById('vfStudentId').textContent = d.studentId;
            document.getElementById('vfFaculty').textContent = d.faculty;

            // 2. Education Info
            document.getElementById('vfMajor').textContent = d.major || '-';
            document.getElementById('vfGpax').textContent = d.gpax || '-';
            document.getElementById('vfLoan').textContent = d.loan || 'ไม่ระบุ';
            document.getElementById('vfScholar').textContent = d.scholarship || '-';

            // 3. Contact Info
            document.getElementById('vfMobileLink').textContent = d.mobile || '-';
            document.getElementById('vfMobileLink').href = d.mobile ? `tel:${d.mobile}` : '#';
            document.getElementById('vfLine').textContent = d.line || '-';
            document.getElementById('vfFb').textContent = d.facebook || '-';
            document.getElementById('vfEmail').textContent = d.email || '-';

            // 4. Application Info
            document.getElementById('vfAgency').textContent = d.agency || 'ยังไม่ระบุ';
            document.getElementById('vfJobType').textContent = d.jobType || '-';
            document.getElementById('vfSkills').textContent = d.skills || '-';
            document.getElementById('vfReason').textContent = d.reason || '-';

        } else {
            // Not Found
            currentVerifyDataCache = null;
            resultArea.style.display = 'none';
            if(notFoundMsg) notFoundMsg.style.display = 'block';
            showAlert((res && res.message) || 'ไม่พบรายชื่อในปีงบประมาณที่เลือก', 'error');
        }
    }).getStudentDetailsBySheet(token, id, verifySelectedYear); // 🛡️ แนบ Token เป็นตัวแปรแรก
}

// --- 1. การจัดการสิทธิ์ (Staff Side) ---
setupNavClick('navManageRegular', 'manageRegularSection', () => loadRegularEmployees());

function addRegularEmployee() {
    const studentIdInput = document.getElementById('regEmpStudentId');
    const studentId = studentIdInput.value.trim();

    if(!studentId || studentId.length < 10) { 
        showAlert('กรุณาระบุรหัสนักศึกษาที่ถูกต้อง', 'error'); 
        return; 
    }
    
    showLoading();

    // ขั้นตอนที่ 1: ค้นหาข้อมูลนักศึกษาก่อน (ใช้ฟังก์ชัน findStudentByCode ที่มีอยู่แล้ว)
    google.script.run.withSuccessHandler(res => {
        hideLoading();
        
        if (res.success) {
            const st = res.data;
            // แสดง Popup ยืนยันพร้อมข้อมูล
            Swal.fire({
                title: 'ยืนยันการเพิ่มสิทธิ์',
                html: `
                    <div style="text-align: left; font-size: 16px;">
                        <div style="margin-bottom: 5px;"><b>รหัสนักศึกษา:</b> ${st.studentId}</div>
                        <div style="margin-bottom: 5px;"><b>ชื่อ-สกุล:</b> ${st.prefix}${st.firstName} ${st.lastName}</div>
                        <div style="margin-bottom: 15px;"><b>คณะ:</b> ${st.faculty}</div>
                        <hr>
                        <p style="color: #0d47a1; font-size: 14px;">
                            จะทำการเพิ่มสิทธิ์ให้นักศึกษาท่านนี้ ลงเวลาทำงานในหน่วยงาน<br>
                            <b>"${currentUser.faculty}"</b> ใช่หรือไม่
                        </p>
                    </div>
                `,
                icon: 'info',
                showCancelButton: true,
                confirmButtonColor: '#28a745',
                cancelButtonColor: '#d33',
                confirmButtonText: 'ยืนยัน / เพิ่มสิทธิ์',
                cancelButtonText: 'ยกเลิก'
            }).then((result) => {
                // ขั้นตอนที่ 2: หากกดยืนยัน ค่อยสั่งบันทึก
                if (result.isConfirmed) {
                    performAddRegular(st.studentId);
                }
            });

        } else {
            // กรณีไม่พบข้อมูลในฐานข้อมูล Users
            Swal.fire({
                title: 'ไม่พบข้อมูล',
                text: 'ไม่พบรหัสนักศึกษานี้ในระบบฐานข้อมูล',
                icon: 'error',
                confirmButtonText: 'ตกลง'
            });
        }
    }).withFailureHandler(err => {
        hideLoading();
        showAlert('เกิดข้อผิดพลาด: ' + err.message, 'error');
    }).findStudentByCode(studentId); 
}

// ฟังก์ชันย่อยสำหรับสั่งบันทึกจริง (แยกออกมาเพื่อให้โค้ดอ่านง่าย)
function performAddRegular(validStudentId) {
    showLoading();
    google.script.run.withSuccessHandler(res => {
        hideLoading();
        if(res.success) { 
            Swal.fire('เพิ่มสิทธิ์เรียบร้อย', 'นักศึกษาท่านนี้สามารถลงเวลาทำงานได้แล้ว', 'success');
            document.getElementById('regEmpStudentId').value = ''; // ล้างช่องค้นหา
            loadRegularEmployees(); // รีโหลดตารางรายชื่อ
        } else { 
            Swal.fire('บันทึกไม่สำเร็จ', res.message, 'error');
        }
    }).withFailureHandler(err => {
        hideLoading();
        showAlert('เกิดข้อผิดพลาด: ' + err.message, 'error');
    }).addRegularEmployeePermission(validStudentId, currentUser.faculty);
}


// Import regular permissions in bulk; parsing happens in the browser, checking happens on the server.
let regularBulkFailures = [];
function regularBulkLoadXlsx_() {
  if (window.XLSX) return Promise.resolve();
  if (window.regularXlsxPromise_) return window.regularXlsxPromise_;
  window.regularXlsxPromise_ = new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    tag.onload=()=>window.XLSX?resolve():reject(new Error('โหลดตัวอ่าน Excel ไม่สำเร็จ'));
    tag.onerror=()=>reject(new Error('ไม่สามารถโหลดตัวอ่าน Excel กรุณาตรวจสอบอินเทอร์เน็ต'));
    document.head.appendChild(tag);
  }).catch(err=>{window.regularXlsxPromise_=null;throw err;});
  return window.regularXlsxPromise_;
}
async function importRegularExcel() {
  const input=document.getElementById('regularBulkExcel');
  const button=document.getElementById('regularBulkImportBtn');
  const view=document.getElementById('regularBulkResult');
  const download=document.getElementById('regularBulkFailedDownload');
  if (!input || !input.files || !input.files.length) return showAlert('กรุณาเลือกไฟล์ Excel', 'error');
  if (!/\.xlsx?$/i.test(input.files[0].name)) return showAlert('รองรับเฉพาะ .xlsx และ .xls', 'error');
  if (!currentUser || currentUser.role!=='staff' || !currentUser.faculty) return showAlert('เฉพาะเจ้าหน้าที่ที่มีหน่วยงานเท่านั้น', 'error');
  regularBulkFailures=[]; download.style.display='none';view.textContent='';button.disabled=true;
  try {
    await regularBulkLoadXlsx_();
    const buffer=await input.files[0].arrayBuffer();
    const book=XLSX.read(buffer,{type:'array'});
    const sheet=book.Sheets[book.SheetNames[0]];
    if (!sheet) throw new Error('ไม่พบแผ่นงานในไฟล์');
    const rows=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
    if (!rows.length) throw new Error('ไฟล์ไม่มีข้อมูล');
    // First row may be a heading; skip recognized heading only.
    const first=String((rows[0]||[])[0]||'').trim().toLowerCase();
    const start=/^(student\s*id|studentid|รหัสนักศึกษา|รหัสนิสิต)$/i.test(first)?1:0;
    const ids=rows.slice(start).map(r=>String((r||[])[0]??'').replace(/^'/,'').trim()).filter(Boolean);
    if(!ids.length) throw new Error('ไม่พบรหัสนักศึกษาในคอลัมน์ A');
    if(ids.length>1000) throw new Error('นำเข้าได้ไม่เกิน 1,000 รายการต่อครั้ง กรุณาแบ่งไฟล์');
    const confirmed=await Swal.fire({title:'ยืนยันนำเข้า '+ids.length+' รายการ',
      text:'เพิ่มสิทธิ์ให้หน่วยงาน '+currentUser.faculty,icon:'question',showCancelButton:true,
      confirmButtonText:'นำเข้า',cancelButtonText:'ยกเลิก'});
    if (!confirmed.isConfirmed) return;
    showLoading();
    const response=await new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)
      .importRegularEmployeePermissions(sessionStorage.getItem('sessionToken'),ids));
    if(!response || !response.success) throw new Error((response&&response.message)||'บันทึกไม่สำเร็จ');
    regularBulkFailures=Array.isArray(response.failures)?response.failures:[];
    view.textContent='ทั้งหมด '+response.total+' รายการ | สำเร็จ '+response.imported+' รายการ | ไม่สำเร็จ '+response.failed+' รายการ';
    if(regularBulkFailures.length) download.style.display='inline-block';
    loadRegularEmployees();
  } catch(err) {showAlert('นำเข้าไม่สำเร็จ: '+(err.message||String(err)),'error');}
  finally {hideLoading();button.disabled=false;}
}
function downloadRegularFailed() {
  if(!regularBulkFailures.length) return;
  const csvSafe=v=>{
    let s=String(v==null?'':v);
    if(/^[=+@-]/.test(s)) s="'"+s; // prevent spreadsheet formula injection
    return '"'+s.replace(/"/g,'""')+'"';
  };
  const lines=[['ลำดับในไฟล์','รหัสนักศึกษา','สาเหตุ'].map(csvSafe).join(',')];
  regularBulkFailures.forEach(f=>lines.push([f.row,f.studentId,f.reason].map(csvSafe).join(',')));
  const blob=new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='regular_permission_failed.csv';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// --- ฟังก์ชันโหลดรายชื่อพนักงานประจำ (แก้ไขใหม่) ---
function loadRegularEmployees() {
    console.log("Loading regular employees...");

    // 1. ตรวจสอบว่า Login หรือยัง
    if (!currentUser) {
        console.error("User not logged in.");
        return;
    }

    // ใช้ faculty เป็นตัวกรอง (หรือ agency ถ้ามี key นี้)
    const myAgency = currentUser.faculty; 
    console.log("My Agency:", myAgency);

    if (!myAgency) {
        // กรณี Admin หรือ User ที่ไม่มีสังกัดชัดเจน
        if(currentUser.role !== 'admin') {
             showAlert('ไม่พบข้อมูลหน่วยงานของคุณ', 'error');
             return;
        }
    }

    showLoading();

    // เรียก Backend
    google.script.run.withSuccessHandler(list => {
        hideLoading();

        const tbody = document.querySelector('#regularEmpTable tbody');
        tbody.innerHTML = ''; // ล้างข้อมูลเก่า

        if (!list || list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#999; padding:20px;">ยังไม่มีรายชื่อในหน่วยงานนี้</td></tr>';
            return;
        }

        list.forEach(emp => {
            // สร้างปุ่มถอนสิทธิ์
            const revokeBtn = `<button class="btn btn-danger" style="padding:5px 10px; font-size:12px;" onclick="confirmRevoke('${emp.studentId}')">
                                <i class="material-icons" style="font-size:14px; vertical-align:middle;">delete</i> ถอนสิทธิ์
                               </button>`;
            
            // จัดรูปแบบวันที่ (ตัดเวลาออกถ้ามี)
            let dateShow = emp.dateAdded;
            if(dateShow.includes('T')) dateShow = dateShow.split('T')[0];

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${emp.studentId}</td>
                <td>${emp.name}</td>
                <td>${dateShow}</td> 
                <td><span class="vf-badge vf-badge-green" style="background:#e8f5e9; color:#2e7d32;">จ้างงานต่อเนื่อง</span></td>
                <td style="text-align:center;">${revokeBtn}</td>
            `;
            tbody.appendChild(tr);
        });
    }).withFailureHandler(err => {
        hideLoading();
        console.error("Error:", err);
        showAlert("เกิดข้อผิดพลาด: " + err.message, 'error');
    }).getAgencyRegularEmployees(myAgency); // เรียกฟังก์ชันที่เราเพิ่งเพิ่มใน Code.gs
}

// --- ฟังก์ชันยืนยันการถอนสิทธิ์ ---
function confirmRevoke(studentId) {
    Swal.fire({
        title: 'ยืนยันการถอนสิทธิ์',
        text: `ต้องการลบสิทธิ์นักศึกษารหัส ${studentId} ออกจากหน่วยงานใช่หรือไม่`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'ใช่ ถอนสิทธิ์',
        cancelButtonText: 'ยกเลิก'
    }).then((result) => {
        if (result.isConfirmed) {
            showLoading();
            google.script.run.withSuccessHandler(res => {
                hideLoading();
                if(res.success) {
                    showAlert('ถอนสิทธิ์เรียบร้อย', 'success');
                    loadRegularEmployees(); // โหลดตารางใหม่
                } else {
                    showAlert(res.message, 'error');
                }
            }).revokeRegularPermission(studentId);
        }
    });
}

setupNavClick('navRegularJob', 'regularTimeSection', () => {
    initManualTimeForm(); // สร้าง Dropdown เวลา
    loadTimeLogData();    // โหลดตารางประวัติ
});

let allowCustomTimeEntry = false; 

function initManualTimeForm() {
    // ตั้งค่าวันที่เป็นวันนี้
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    document.getElementById('manualLogDate').value = `${yyyy}-${mm}-${dd}`;

    let specVal = String(currentUser && currentUser.isSpecialTimeUser ? currentUser.isSpecialTimeUser : '').toUpperCase().trim();
    
    allowCustomTimeEntry = (specVal === 'TRUE' || specVal === 'YES' || specVal === '1' || specVal === '/' || currentUser.isSpecialTimeUser === true);

    renderTimeInputUI(); 
}

function renderTimeInputUI() {
    const container = document.getElementById('timeInputContainer');
    container.innerHTML = '';

    if (allowCustomTimeEntry) {
        // --- แบบที่ 2: เห็นปกติตามเดิม (เลือกเวลาเริ่ม-เลิกเอง) ---
        let timeOptions = '';
        for (let h = 5; h <= 22; h++) { // ขยายเวลาให้ครอบคลุม
            let hour = String(h).padStart(2, '0');
            timeOptions += `<option value="${hour}:00">${hour}:00</option>`;
            timeOptions += `<option value="${hour}:30">${hour}:30</option>`;
        }

        container.innerHTML = `
            <div style="background: #fff3e0; padding: 10px; border-radius: 6px; margin-bottom: 10px; color: #e65100; font-size: 13px;">
                <i class="material-icons" style="font-size:14px; vertical-align:bottom;">info</i> ท่านได้รับสิทธิ์กำหนดเวลาเอง (Approved)
            </div>
            <div class="regular-time-fields">
                <div class="clean-input-group">
                    <label for="manualStartTime">เวลาเริ่มงาน</label>
                    <select id="manualStartTime" class="clean-input">${timeOptions}</select>
                </div>
                <div class="clean-input-group">
                    <label for="manualEndTime">เวลาเลิกงาน</label>
                    <select id="manualEndTime" class="clean-input">${timeOptions}</select>
                </div>
            </div>
        `;
        // Set Default
        document.getElementById('manualStartTime').value = "08:30";
        document.getElementById('manualEndTime').value = "16:30";

    } else {
        // --- แบบที่ 1: กำหนดช่วงเวลา (Standard) ---
        container.innerHTML = `
            <div class="clean-input-group full-width">
                <label for="fixedTimeSlot">เลือกช่วงเวลาปฏิบัติงาน</label>
                <select id="fixedTimeSlot" class="clean-input" style="padding: 12px; font-size: 15px;">
                    <option value="" disabled selected>-- กรุณาเลือกช่วงเวลา --</option>
                    <option value="08:30-12:00|3.5">08.30 น. - 12.00 น. (3.5 ชั่วโมง)</option>
                    <option value="13:00-16:30|3.5">13.00 น. - 16.30 น. (3.5 ชั่วโมง)</option>
                    <option value="16:00-19:30|3.5">16.00 น. - 19.30 น. (3.5 ชั่วโมง)</option>
                    <option value="16:30-20:00|3.5">16.30 น. - 20.00 น. (3.5 ชั่วโมง)</option>
                    <option value="08:30-16:30|7">08.30 น. - 16.30 น. (7 ชั่วโมง) พักเที่ยง 1 ชม.</option>
                    <option value="13:00-20:00|7">13.00 น. - 20.00 น. (7 ชั่วโมง)</option>
                </select>
            </div>
        `;
    }
}

function saveManualLog() {
    // --- 1. ตรวจสอบเดือนข้ามกัน ---
    const inputDateVal = document.getElementById('manualLogDate').value; // ค่าจากช่องวันที่ (YYYY-MM-DD)
    
    if (inputDateVal && window.currentDraftMonth) {
        // แปลงวันที่ที่เลือกเป็น YYYY-MM
        const d = new Date(inputDateVal);
        const inputMonthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        
        // ถ้ามีข้อมูลเก่าอยู่แล้ว และเดือนไม่ตรงกัน -> ห้ามบันทึก!
        if (inputMonthKey !== window.currentDraftMonth) {
            // แปลงเดือนเป็นไทยสวยๆ เพื่อแจ้งเตือน
            const [y, m] = window.currentDraftMonth.split('-');
            const thMonth = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
            const monthName = thMonth[parseInt(m) - 1];
            const yearTh = parseInt(y) + 543;
            
            Swal.fire({
                icon: 'error',
                title: 'ไม่สามารถบันทึกข้ามเดือนได้',
                html: `ในระบบมีรายการของเดือน <b>${monthName} ${yearTh}</b> ค้างอยู่<br><br>กรุณากดปุ่ม <b>"ส่งเบิกเงิน"</b> (รายการเดือนเก่า) ให้เรียบร้อยก่อน<br>จึงจะสามารถเริ่มบันทึกเดือนใหม่ได้`,
                confirmButtonText: 'รับทราบ',
                confirmButtonColor: '#d33'
            });
            return; // จบการทำงานทันที ไม่บันทึก
        }
    }
    
    const editId = document.getElementById('editLogId').value;
    const date = document.getElementById('manualLogDate').value;
    const detail = document.getElementById('manualLogDetail').value.trim();

    if (!date || !detail) {
        showAlert('กรุณากรอกวันที่และรายละเอียดงาน', 'warning');
        return;
    }
    const analysis = analyzeJobDetail(detail);
    
    if (!analysis.isValid) {
        // หากไม่ผ่านเกณฑ์ ให้เด้งแจ้งเตือนพร้อมสอนวิธีการเขียนที่ถูกต้อง
        Swal.fire({
            icon: 'warning',
            title: 'รายละเอียดงานไม่ชัดเจน',
            html: `
                <div style="text-align:left; font-size:14px; line-height:1.6;">
                    <span style="color:#d32f2f; font-weight:bold;">ปัญหาที่พบ</span> ${analysis.message}<br><br>
                </div>
            `,
            confirmButtonText: 'กลับไปแก้ไข',
            confirmButtonColor: '#f57c00'
        });
        
        // ไฮไลต์ให้ช่องกรอกข้อมูลเด่นขึ้น และโฟกัสเคอร์เซอร์ไปที่ช่องนั้น
        document.getElementById('manualLogDetail').style.borderColor = '#f57c00';
        document.getElementById('manualLogDetail').focus();
        return; // หยุดการบันทึกทันที
    } else {
        // ถ้าผ่าน ให้คืนสีขอบกลับเป็นปกติ
        document.getElementById('manualLogDetail').style.borderColor = '#ccc';
    }
    // =====================================================================

    let start = '';
    let end = '';
    let hours = 0;

    // --- 3. คำนวณเวลาตามรูปแบบสิทธิ์ ---
    if (allowCustomTimeEntry) {
        // แบบที่ 2: กำหนดเอง (Approved User)
        start = document.getElementById('manualStartTime').value;
        end = document.getElementById('manualEndTime').value;

        if (start >= end) {
            showAlert('เวลาเลิกงานต้องหลังเวลาเริ่มงาน', 'error');
            return;
        }

        // คำนวณชั่วโมงจริง
        const s = new Date(`2000-01-01T${start}:00`);
        const e = new Date(`2000-01-01T${end}:00`);
        const diffMs = e - s;
        let diffHrs = diffMs / (1000 * 60 * 60);

        // หักพักเที่ยงอัตโนมัติ 1 ชม. (ถ้าคร่อมช่วง 12.00-13.00)
        // เพื่อให้ยอดเวลาแสดงผลถูกต้อง (เช่น 08.30-16.30 จะเหลือ 7 ชม.)
        if (start <= "12:00" && end >= "13:00") { 
            diffHrs -= 1; 
        }

        hours = diffHrs;

    } else {
        // แบบที่ 1: เลือก Slot (User ทั่วไป)
        const slotSelect = document.getElementById('fixedTimeSlot');
        if (!slotSelect.value) {
            showAlert('กรุณาเลือกช่วงเวลา', 'warning');
            return;
        }
        
        const parts = slotSelect.value.split('|'); // ex: "08:30-16:30|7"
        const timeRange = parts[0].split('-');
        start = timeRange[0];
        end = timeRange[1];
        hours = parseFloat(parts[1]);
    }

    // --- เงื่อนไขป้องกันเกิน 7 ชั่วโมง ---
    // ตรวจสอบเฉพาะ User ทั่วไป (!allowCustomTimeEntry)
    if (!allowCustomTimeEntry && hours > 7) {
        Swal.fire({
            icon: 'error',
            title: 'บันทึกไม่ได้',
            text: `ระบบไม่อนุญาตให้บันทึกเวลาทำงานเกิน 7 ชั่วโมงต่อครั้ง (คุณระบุ ${hours} ชม.)`,
            confirmButtonColor: '#d33'
        });
        return;
    }

    const data = {
        logId: editId,
        studentId: currentUser.studentId, // ฝั่งเซิร์ฟจะใช้ Token ทับอีกรอบเพื่อความชัวร์
        agency: currentUser.regularAgency,
        date: date,
        startTime: start,
        endTime: end,
        details: detail,
        hours: hours 
    };

    showLoading();
    // 🛡️ ดึง Token 
    const token = sessionStorage.getItem('sessionToken');
    
    if (editId) {
        google.script.run.withSuccessHandler(res => {
            hideLoading();
            if (res.success) {
                showAlert('แก้ไขข้อมูลเรียบร้อย', 'success');
                resetManualLogForm();
                loadTimeLogData();
            } else {
                showAlert(res.message, 'error');
            }
        }).updateManualTimeLog(token, data); // 🛡️ แนบ Token
    } else {
        google.script.run.withSuccessHandler(res => {
            hideLoading();
            if (res.success) {
                showAlert('บันทึกเวลาเรียบร้อย', 'success');
                resetManualLogForm();
                loadTimeLogData();
            } else {
                showAlert(res.message, 'error');
            }
        }).saveManualTimeLog(token, data); // 🛡️ แนบ Token
    }
}

// เพิ่มฟังก์ชันสำหรับล้างฟอร์มและปุ่ม
function resetManualLogForm() {
    document.getElementById('editLogId').value = '';
    document.getElementById('manualLogDetail').value = '';
    // คืนค่าปุ่มบันทึกให้เป็นสีเขียวเหมือนเดิม (กรณีเปลี่ยนสีตอนกดแก้ไข)
    const btn = document.querySelector('#attendanceBox button');
    btn.className = 'btn btn-success';
    btn.innerHTML = '<i class="material-icons" style="vertical-align:middle;">save</i> บันทึกเวลา';
}

// ตัวแปร Global สำหรับเก็บเดือนปัจจุบันที่กำลังทำงาน (ห้ามลบ)
window.currentDraftMonth = null;

// ฟังก์ชันโหลดข้อมูลตารางลงเวลา
function loadTimeLogData() {
    regularPdfReset_();
    const serial = regularPdfSerial_;
    const token = sessionStorage.getItem('sessionToken');
    const studentId = currentUser && currentUser.studentId;
    if (!regularPdfSession_(token,studentId)) return;
    regularPdfSetStatus_('กำลังโหลดข้อมูลใบลงเวลา…');
    showLoading();
    document.getElementById('currentMonthLabel').textContent = "...";
    window.currentDraftMonth = null;
    const submit = document.getElementById('regularTimeSubmitBtn');
    if(submit) submit.disabled=true;
    const isCurrent = () => serial===regularPdfSerial_ && regularPdfSession_(token,studentId);
    const fail = () => {
        hideLoading();
        if(!isCurrent()) return;
        regularPdfSetStatus_('โหลดใบลงเวลาไม่สำเร็จ กรุณาเข้าเมนูนี้ใหม่เพื่อลองอีกครั้ง');
        showAlert('ไม่สามารถโหลดข้อมูลใบลงเวลาได้ กรุณาลองใหม่','error');
    };
    google.script.run.withFailureHandler(fail).withSuccessHandler(res => {
        hideLoading();
        if(!isCurrent()) return;
        if(!res || res.message || !Array.isArray(res.logs)) {fail();return;}
        let labelMonth = "";
        if(res.logs.length > 0) {
            const dateObj = parseDateString(res.logs[0].date);
            if(dateObj) {
                labelMonth = dateObj.toLocaleDateString('th-TH', {month:'long',year:'numeric'});
                window.currentDraftMonth = dateObj.getFullYear()+'-'+String(dateObj.getMonth()+1).padStart(2,'0');
            }
        }
        if(!labelMonth) labelMonth=new Date().toLocaleDateString('th-TH',{month:'long',year:'numeric'});
        document.getElementById('currentMonthLabel').textContent=labelMonth;
        document.getElementById('printMonth').textContent=labelMonth;
        renderTimeTable(res.logs);
        regularPdfSnapshot_ = regularPdfSnapshotFromLogs_(res.logs,currentUser,labelMonth,token);
        regularPdfRefreshButton_();
        regularPdfSetStatus_('เอกสาร PDF ขนาด A4 จัดหน้าให้อัตโนมัติ');
        if(submit) submit.disabled=false;
    }).getStudentMonthlyLogs(token,studentId);
}

// --- ฟังก์ชันช่วยแปลง Text เป็น Date Object ---
// (วางไว้ต่อท้ายฟังก์ชันข้างบน หรือท้ายไฟล์ script ก็ได้ครับ)
function parseDateString(dateStr) {
    if (!dateStr) return null;
    let d = null;
    
    // กรณี YYYY-MM-DD (2025-10-02)
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const p = dateStr.split('-');
        d = new Date(p[0], p[1] - 1, p[2]);
    } 
    // กรณี DD/MM/YYYY (02/10/2568) <-- เคสของท่านน่าจะเป็นอันนี้
    else if (dateStr.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
        const p = dateStr.split('/');
        let dNum = parseInt(p[0]);
        let mNum = parseInt(p[1]) - 1; // เดือน JS เริ่มที่ 0
        let yNum = parseInt(p[2]);

        // ถ้าปีมากกว่า 2400 แสดงว่าเป็น พ.ศ. (เช่น 2568) 
        // ต้องลบ 543 เพื่อให้ระบบคอมพิวเตอร์เข้าใจว่าเป็นปี 2025 ก่อน
        // (เวลาสั่ง toLocaleString มันจะบวกกลับเป็น 2568 ให้เอง)
        if (yNum > 2400) yNum -= 543; 
        
        d = new Date(yNum, mNum, dNum);
    }
    // กรณีเป็น Date Object อยู่แล้ว
    else {
        d = new Date(dateStr);
    }
    
    return (d && !isNaN(d.getTime())) ? d : null;
}

// ฟังก์ชันช่วยแปลง Text เป็น Date (วางไว้ต่อท้ายฟังก์ชันข้างบน หรือท้ายไฟล์ script)
function parseDateString(dateStr) {
    if (!dateStr) return null;
    let d = null;
    
    // กรณี YYYY-MM-DD (2025-10-02)
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const p = dateStr.split('-');
        d = new Date(p[0], p[1] - 1, p[2]);
    } 
    // กรณี DD/MM/YYYY (02/10/2568)
    else if (dateStr.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
        const p = dateStr.split('/');
        let y = parseInt(p[2]);
        // ถ้าปีมากกว่า 2400 แสดงว่าเป็น พ.ศ. ให้ลบ 543 เพื่อให้ระบบอ่านเป็น ค.ศ.
        if (y > 2400) y -= 543; 
        d = new Date(y, parseInt(p[1]) - 1, parseInt(p[0]));
    }
    // กรณีเป็น Date Object อยู่แล้ว
    else {
        d = new Date(dateStr);
    }
    
    return (d && !isNaN(d.getTime())) ? d : null;
}

// ฟังก์ชันช่วยแปลง Text เป็น Date Object (วางไว้ใกล้ๆ กัน หรือท้ายไฟล์ script)
function parseDateString(dateStr) {
    if (!dateStr) return null;
    let d = null;
    // กรณี YYYY-MM-DD
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const p = dateStr.split('-');
        d = new Date(p[0], p[1] - 1, p[2]);
    } 
    // กรณี DD/MM/YYYY
    else if (dateStr.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
        const p = dateStr.split('/');
        let y = parseInt(p[2]);
        // ถ้าปีมากกว่า 2400 แสดงว่าเป็น พ.ศ. ให้ลบ 543 เพื่อให้ JS เข้าใจ
        if (y > 2400) y -= 543; 
        d = new Date(y, p[1] - 1, p[0]);
    }
    // กรณีเป็น Date Object อยู่แล้ว หรือ Text อื่นๆ
    else {
        d = new Date(dateStr);
    }
    
    return (d && !isNaN(d.getTime())) ? d : null;
}

function checkRegularJobAccess() {
    if (!currentUser || currentUser.role !== 'user') {
        const navItem = document.getElementById('navRegularJob');
        if (navItem) navItem.style.display = 'none';
        return; 
    }

    google.script.run.withSuccessHandler(res => {
        const navItem = document.getElementById('navRegularJob');
        if (navItem) {
            if (res.hasAccess) {
                navItem.style.display = 'block'; 
                navItem.classList.add('show');
                currentUser.regularAgency = res.agency;
                
                // 🌟 อัปเดตสิทธิ์พิเศษแบบเรียลไทม์
                currentUser.isSpecialTimeUser = res.isSpecial; 
                
            } else {
                navItem.style.display = 'none';
                navItem.classList.remove('show');
            }
        }
    }).checkStudentRegularAccess(currentUser.studentId);
}

// นาฬิกาเดิน
function initClock() {
    const updateTime = () => {
        const now = new Date();
        document.getElementById('clockDisplay').textContent = now.toLocaleTimeString('th-TH');
        document.getElementById('currentDateDisplay').textContent = now.toLocaleDateString('th-TH', {weekday:'long', day:'numeric', month:'long', year:'numeric'});
    };
    setInterval(updateTime, 1000);
    updateTime();
}

// ฟังก์ชันวาดตารางลงเวลา (ฉบับแก้ไข: หัวกระดาษตรงกับข้อมูลจริง)
function renderTimeTable(logs) {
    try {
        const tbody = document.querySelector('#timeLogTable tbody');
        const timeLogTable = document.getElementById('timeLogTable');
        const printBody = document.getElementById('printTableBody');
        const printFoot = document.querySelector('#printTimeSheetArea tfoot');

        // Mobile: สร้างพื้นที่รายการแบบ Card อัตโนมัติ
        // เดิม CSS ซ่อน #timeLogTable บนมือถือ แต่ไม่มี .mobile-time-list ใน HTML
        let mobileList = document.getElementById('mobileTimeLogList');
        if (!mobileList && timeLogTable) {
            mobileList = document.createElement('div');
            mobileList.id = 'mobileTimeLogList';
            mobileList.className = 'mobile-time-list';

            const tableContainer = timeLogTable.closest('.table-container');
            if (tableContainer && tableContainer.parentNode) {
                tableContainer.insertAdjacentElement('afterend', mobileList);
            } else {
                timeLogTable.insertAdjacentElement('afterend', mobileList);
            }
        }

        if (mobileList) mobileList.innerHTML = '';

        // --- [ส่วนที่ 1] คำนวณเดือนจากข้อมูลจริง ---
        let labelMonth = "";
        if (logs && logs.length > 0) {
            const firstLogDate = logs[0].date;
            const dateObj = parseDateString(firstLogDate);
            if (dateObj) {
                labelMonth = dateObj.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
            }
        }
        if (labelMonth === "") {
            const now = new Date();
            labelMonth = now.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
        }

        if (document.getElementById('currentMonthLabel')) document.getElementById('currentMonthLabel').textContent = labelMonth;
        if (document.getElementById('printMonth')) document.getElementById('printMonth').textContent = labelMonth;

        // --- [ส่วนที่ 2] แสดงข้อมูลส่วนตัวสำหรับใบพิมพ์ ---
        if (typeof currentUser !== 'undefined' && currentUser) {
            if (document.getElementById('printName')) document.getElementById('printName').textContent = `${currentUser.prefix || ''}${currentUser.firstName} ${currentUser.lastName}`;
            if (document.getElementById('printId')) document.getElementById('printId').textContent = currentUser.studentId;
            if (document.getElementById('printFaculty')) document.getElementById('printFaculty').textContent = currentUser.faculty;
            if (document.getElementById('printSignName')) {
                document.getElementById('printSignName').textContent = `${currentUser.prefix || ''}${currentUser.firstName} ${currentUser.lastName}`;
            }
            if (document.getElementById('printAgency')) {
                document.getElementById('printAgency').textContent = getTimesheetAgencyName(currentUser.regularAgency);
            }
        }

        if (tbody) tbody.innerHTML = '';
        if (printBody) printBody.innerHTML = '';

        let grandTotalHours = 0;
        let grandTotalAmt = 0;

        // กรณีไม่มีข้อมูล
        if (!logs || logs.length === 0) {
            const noDataHtml = '<tr><td colspan="7" style="text-align:center; color:#999; padding:20px;">ไม่พบประวัติการทำงาน</td></tr>';
            if (tbody) tbody.innerHTML = noDataHtml;
            if (printBody) printBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:20px; border:1px solid #000;">- ไม่มีข้อมูล -</td></tr>';

            if (mobileList) {
                const empty = document.createElement('div');
                empty.style.cssText = 'text-align:center;color:#999;padding:28px 16px;background:#fff;border:1px dashed #ddd;border-radius:10px;margin-top:10px;';
                empty.textContent = 'ไม่พบประวัติการทำงานเดือนนี้';
                mobileList.appendChild(empty);
            }

            if (document.getElementById('sumHours')) document.getElementById('sumHours').textContent = "0";
            if (document.getElementById('sumAmount')) document.getElementById('sumAmount').textContent = "0";
            if (printFoot) printFoot.innerHTML = `
                <tr style="height: 30px;">
                    <td colspan="5" style="text-align:center !important; font-weight:bold; border:1px solid #000; vertical-align: middle;">รวมเป็นเงินทั้งสิ้น</td>
                    <td style="text-align:center; font-weight:bold; border:1px solid #000; vertical-align: middle;">0</td>
                    <td colspan="2" style="text-align:center; border:1px solid #000; vertical-align: middle;">(ศูนย์บาทถ้วน)</td>
                </tr>`;
            return;
        }

        // จัดกลุ่มข้อมูลตามวันที่
        const groupedLogs = {};
        logs.forEach(log => {
            if (!groupedLogs[log.date]) groupedLogs[log.date] = [];
            groupedLogs[log.date].push(log);
        });

        let printIndex = 1;

        for (const [dateStr, dayLogs] of Object.entries(groupedLogs)) {
            let displayDate = dateStr;
            const dateObjForRow = parseDateString(dateStr);
            if (dateObjForRow) {
                const d = dateObjForRow.getDate();
                const m = dateObjForRow.getMonth() + 1;
                let y = dateObjForRow.getFullYear();
                if (y < 2400) y += 543;
                displayDate = `${d}/${m}/${y}`;
            }

            let dailyHours = 0;
            dayLogs.forEach(log => dailyHours += parseFloat(log.hours || 0));

            let dailyAmount = 0;
            if (dailyHours >= 7) dailyAmount = 300;
            else if (dailyHours >= 3.5) dailyAmount = 150;
            else dailyAmount = dayLogs.reduce((sum, log) => sum + (parseInt(log.amount) || 0), 0);

            grandTotalHours += dailyHours;
            grandTotalAmt += dailyAmount;

            const rowSpan = dayLogs.length;

            // ===== Mobile Card: Header ของวันที่ =====
            if (mobileList) {
                const dateHeader = document.createElement('div');
                dateHeader.className = 'mobile-date-header';

                const dateText = document.createElement('span');
                dateText.textContent = displayDate;

                const daySummary = document.createElement('span');
                daySummary.style.cssText = 'font-size:12px;font-weight:600;white-space:nowrap;';
                daySummary.textContent = `${dailyHours.toFixed(1)} ชม. • ${dailyAmount.toLocaleString()} บาท`;

                dateHeader.appendChild(dateText);
                dateHeader.appendChild(daySummary);
                mobileList.appendChild(dateHeader);
            }

            dayLogs.forEach((log, index) => {
                let inTime = String(log.checkIn || '-');
                let outTime = String(log.checkOut || '-');

                if (inTime.includes('T')) inTime = inTime.slice(11, 16);
                if (outTime.includes('T')) outTime = outTime.slice(11, 16);

                // A. Desktop Table — display data as text, never as HTML.
                if (tbody) {
                    const tr = document.createElement('tr');
                    const addCell = (value, span, emphasis) => {
                        const td=document.createElement('td');td.textContent=value;
                        if(span){td.rowSpan=span;td.style.verticalAlign='middle';}
                        if(emphasis)td.style.fontWeight='bold';
                        tr.appendChild(td);return td;
                    };
                    if(index===0)addCell(displayDate,rowSpan,false);
                    addCell(inTime);addCell(outTime);addCell(log.details || '-');
                    if(index===0){
                        addCell(dailyHours,rowSpan,true);
                        addCell(dailyAmount.toLocaleString(),rowSpan,true);
                    }
                    const actions=addCell('');actions.style.textAlign='center';
                    const edit=document.createElement('button');
                    edit.type='button';edit.className='btn btn-info';edit.title='แก้ไข';edit.setAttribute('aria-label','แก้ไข');
                    edit.style.cssText='padding:2px 6px;margin-right:2px;';
                    edit.innerHTML='<i class="material-icons" style="font-size:14px;">edit</i>';
                    edit.addEventListener('click',()=>onEditTimeLog(log));
                    const del=document.createElement('button');
                    del.type='button';del.className='btn btn-danger';del.title='ลบ';del.setAttribute('aria-label','ลบ');
                    del.style.cssText='padding:2px 6px;';
                    del.innerHTML='<i class="material-icons" style="font-size:14px;">delete</i>';
                    del.addEventListener('click',()=>onDeleteTimeLog(log.id));
                    actions.append(edit,del);tbody.appendChild(tr);
                }

                // B. Mobile Card
                if (mobileList) {
                    const card = document.createElement('div');
                    card.className = 'mobile-time-card';

                    const timeRow = document.createElement('div');
                    timeRow.className = 'mt-row';

                    const time = document.createElement('div');
                    time.className = 'mt-time';
                    time.textContent = `${inTime} - ${outTime}`;

                    const hours = document.createElement('div');
                    hours.style.cssText = 'font-size:13px;font-weight:600;color:#555;';
                    const logHours = parseFloat(log.hours || 0);
                    hours.textContent = `${Number.isFinite(logHours) ? logHours : 0} ชม.`;

                    timeRow.appendChild(time);
                    timeRow.appendChild(hours);

                    const detail = document.createElement('div');
                    detail.className = 'mt-detail';
                    detail.textContent = log.details || '-';

                    const footer = document.createElement('div');
                    footer.className = 'mt-footer';

                    const status = document.createElement('div');
                    status.style.cssText = 'font-size:12px;color:#777;';
                    status.textContent = log.status ? `สถานะ: ${log.status}` : 'รายการลงเวลา';

                    const actions = document.createElement('div');
                    actions.className = 'mt-actions';

                    const editBtn = document.createElement('button');
                    editBtn.type = 'button';
                    editBtn.className = 'btn btn-info';
                    editBtn.title = 'แก้ไข';
                    editBtn.innerHTML = '<i class="material-icons" style="font-size:16px;vertical-align:middle;">edit</i> แก้ไข';
                    editBtn.addEventListener('click', () => onEditTimeLog(log));

                    const deleteBtn = document.createElement('button');
                    deleteBtn.type = 'button';
                    deleteBtn.className = 'btn btn-danger';
                    deleteBtn.title = 'ลบ';
                    deleteBtn.innerHTML = '<i class="material-icons" style="font-size:16px;vertical-align:middle;">delete</i> ลบ';
                    deleteBtn.addEventListener('click', () => onDeleteTimeLog(log.id));

                    actions.appendChild(editBtn);
                    actions.appendChild(deleteBtn);
                    footer.appendChild(status);
                    footer.appendChild(actions);

                    card.appendChild(timeRow);
                    card.appendChild(detail);
                    card.appendChild(footer);
                    mobileList.appendChild(card);
                }

                // C. Legacy print table: retained for compatibility, text-only.
                if (printBody) {
                    const ptr=document.createElement('tr');
                    const addPrintCell=(value,span,left)=>{
                        const td=document.createElement('td');td.textContent=value;
                        td.style.cssText='border:1px solid #000;vertical-align:middle;text-align:'+(left?'left':'center');
                        if(span)td.rowSpan=span;
                        ptr.appendChild(td);
                    };
                    addPrintCell(printIndex++);
                    if(index===0)addPrintCell(displayDate,rowSpan);
                    addPrintCell(inTime);addPrintCell(outTime);
                    if(index===0){addPrintCell(dailyHours,rowSpan);addPrintCell(dailyAmount.toLocaleString(),rowSpan);}
                    addPrintCell(log.details || '-',0,true);addPrintCell('');
                    printBody.appendChild(ptr);
                }
            });
        }

        if (document.getElementById('sumHours')) document.getElementById('sumHours').textContent = grandTotalHours.toFixed(1);
        if (document.getElementById('sumAmount')) document.getElementById('sumAmount').textContent = grandTotalAmt.toLocaleString();

        // Mobile: ยอดรวมทั้งเดือน
        if (mobileList) {
            const totalBox = document.createElement('div');
            totalBox.style.cssText = 'display:flex;justify-content:space-between;align-items:center;background:#f1f3f5;border-radius:10px;padding:14px 15px;margin:16px 0 6px;font-weight:700;';

            const totalLabel = document.createElement('span');
            totalLabel.textContent = 'รวมเดือนนี้';

            const totalValue = document.createElement('span');
            totalValue.style.color = 'var(--secondary-color)';
            totalValue.textContent = `${grandTotalHours.toFixed(1)} ชม. • ${grandTotalAmt.toLocaleString()} บาท`;

            totalBox.appendChild(totalLabel);
            totalBox.appendChild(totalValue);
            mobileList.appendChild(totalBox);
        }

        if (printFoot) {
            const bahtText = (typeof BAHTTEXT === 'function') ? BAHTTEXT(grandTotalAmt) : "";
            printFoot.innerHTML = `
                <tr style="height: 30px;">
                    <td colspan="5" style="text-align:center !important; font-weight:bold; border:1px solid #000; vertical-align: middle;">
                        รวมเป็นเงินทั้งสิ้น
                    </td>
                    <td style="text-align:center; font-weight:bold; border:1px solid #000; vertical-align: middle;">
                        ${grandTotalAmt.toLocaleString()}
                    </td>
                    <td colspan="2" style="text-align:center; border:1px solid #000; vertical-align: middle;">
                        ${bahtText}
                    </td>
                </tr>
            `;
        }

    } catch (e) {
        console.error("Error renderTimeTable:", e);
    }
}

// --- ฟังก์ชันช่วยแปลงวันที่ (สำคัญมาก ต้องมีไว้ใน script) ---
function parseDateString(dateStr) {
    if (!dateStr) return null;
    let d = null;
    
    // กรณี YYYY-MM-DD
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const p = dateStr.split('-');
        d = new Date(p[0], p[1] - 1, p[2]);
    } 
    // กรณี DD/MM/YYYY
    else if (dateStr.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
        const p = dateStr.split('/');
        let y = parseInt(p[2]);
        if (y > 2400) y -= 543; // แปลง พ.ศ. เป็น ค.ศ.
        d = new Date(y, p[1] - 1, p[0]);
    }
    // กรณีอื่นๆ
    else {
        d = new Date(dateStr);
    }
    
    return (d && !isNaN(d.getTime())) ? d : null;
}

function onEditTimeLog(log) {
    document.getElementById('editLogId').value = log.id;
    
    // แปลงวันที่
    let parts = log.date.split('/');
    if(parts.length === 3) {
        let y = parseInt(parts[2]);
        if(y > 2500) y -= 543; 
        let m = parts[1].padStart(2, '0');
        let d = parts[0].padStart(2, '0');
        document.getElementById('manualLogDate').value = `${y}-${m}-${d}`;
    }

    document.getElementById('manualLogDetail').value = log.details;

    // ตรวจสอบว่าจะเอาค่าไปใส่ Input ไหนดี
    if (allowCustomTimeEntry) {
        document.getElementById('manualStartTime').value = log.checkIn;
        document.getElementById('manualEndTime').value = log.checkOut;
    } else {
        // พยายาม Map เวลาเข้ากับ Slot ที่มี
        const slotValue = findSlotValue(log.checkIn, log.checkOut);
        if (slotValue) {
            document.getElementById('fixedTimeSlot').value = slotValue;
        } else {
            // ถ้าเวลาไม่ตรงกับ Slot มาตรฐาน (อาจจะเป็นข้อมูลเก่า หรือแก้ไขมา)
            // อาจจะต้องแจ้งเตือน หรือ Force ให้เลือกใหม่
            document.getElementById('fixedTimeSlot').value = ""; 
        }
    }

    // เปลี่ยนปุ่มเป็นแก้ไข
    const btn = document.querySelector('#attendanceBox button');
    btn.className = 'btn btn-warning';
    btn.innerHTML = '<i class="material-icons" style="vertical-align:middle;">edit</i> บันทึกการแก้ไข';
    btn.style.color = '#fff';

    document.getElementById('attendanceBox').scrollIntoView({ behavior: 'smooth' });
}

// Helper function เพื่อหา value ของ option
function findSlotValue(start, end) {
    const target = `${start}-${end}`;
    const options = document.querySelectorAll('#fixedTimeSlot option');
    for (let opt of options) {
        if (opt.value.startsWith(target)) {
            return opt.value;
        }
    }
    return null;
}

// Helper function เพื่อหา value ของ option
function findSlotValue(start, end) {
    const target = `${start}-${end}`;
    const options = document.querySelectorAll('#fixedTimeSlot option');
    for (let opt of options) {
        if (opt.value.startsWith(target)) {
            return opt.value;
        }
    }
    return null;
}

function onDeleteTimeLog(logId) {
    Swal.fire({
        title: 'ยืนยันการลบ',
        text: "คุณต้องการลบรายการนี้ใช่หรือไม่",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'ลบรายการ',
        cancelButtonText: 'ยกเลิก'
    }).then((result) => {
        if (result.isConfirmed) {
            showLoading();
            
            // 🛡️ ดึง Token จากระบบ
            const token = sessionStorage.getItem('sessionToken');
            
            google.script.run.withSuccessHandler(res => {
                hideLoading();
                if (res.success) {
                    showAlert('ลบรายการเรียบร้อย');
                    loadTimeLogData();
                } else {
                    showAlert(res.message, 'error');
                }
            }).deleteTimeLog(token, logId); // 🛡️ แนบ Token เป็นตัวแปรแรก
        }
    });
}

// Fixed A4 PDF for regular-work timesheets. This does not use the browser print DOM.
// Use the same Sarabun webfont and PDFLib already loaded by both application shells.
const regularPdfSpec_ = Object.freeze({
    width: 595.2756, height: 841.8898, margin: 19.8425, // A4 portrait, 7 mm
    scale: 1, raster: 3
});
let regularPdfSerial_ = 0;
let regularPdfSnapshot_ = null;
let regularPdfBusy_ = false;
let regularPdfUrl_ = null;
let regularPdfBlob_ = null;
let regularPdfFilename_ = '';

function regularPdfSession_(token, studentId) {
    return !!token && sessionStorage.getItem('sessionToken') === token &&
        !!currentUser && String(currentUser.studentId) === String(studentId);
}
function regularPdfRefreshButton_() {
    const btn = document.getElementById('regularTimePdfBtn');
    if (btn) btn.disabled = regularPdfBusy_ || !regularPdfSnapshot_ ||
        !regularPdfSession_(regularPdfSnapshot_.token, regularPdfSnapshot_.studentId);
}
function regularPdfClearFile_() {
    const panel = document.getElementById('regularTimePdfReady');
    if (panel) panel.hidden = true;
    ['regularTimePdfOpen','regularTimePdfDownload'].forEach(id => {
        const a = document.getElementById(id);
        if (a) a.removeAttribute('href');
    });
    if (regularPdfUrl_) URL.revokeObjectURL(regularPdfUrl_);
    regularPdfUrl_ = null;
    regularPdfBlob_ = null;
    regularPdfFilename_ = '';
}
function regularPdfReset_() {
    regularPdfSerial_++;
    regularPdfSnapshot_ = null;
    regularPdfClearFile_();
    regularPdfRefreshButton_();
}
function regularPdfSetStatus_(message) {
    const el = document.getElementById('regularTimePdfStatus');
    if (el) el.textContent = message;
}
function regularPdfSnapshotFromLogs_(logs, profile, month, token) {
    return {
        token: token, studentId: String(profile.studentId || ''), month: month,
        name: (String(profile.prefix || '') + String(profile.firstName || '') + ' ' + String(profile.lastName || '')).trim(),
        faculty: String(profile.faculty || '-'),
        agency: getTimesheetAgencyName(profile.regularAgency),
        logs: logs.map(log => ({
            date: String(log.date || '-'), inTime: String(log.checkIn || '-'),
            outTime: String(log.checkOut || '-'), details: String(log.details || '-'),
            hours: log.hours, amount: log.amount
        }))
    };
}

// Shared document pipeline: all timesheet sources use one PDF renderer.
// Source-specific daily hours/amounts are provided by the calling menu (no database writes).
function ubuTimesheetContext_() {
    const token = sessionStorage.getItem('sessionToken');
    if (!token || !currentUser) throw new Error('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่');
    return {token, actor: String(currentUser.id || currentUser.studentId || ''), role: String(currentUser.role || '').toLowerCase()};
}
function ubuTimesheetContextValid_(ctx) {
    return !!ctx && !!ctx.token && sessionStorage.getItem('sessionToken') === ctx.token &&
        !!currentUser && ctx.actor === String(currentUser.id || currentUser.studentId || '') &&
        ctx.role === String(currentUser.role || '').toLowerCase();
}
function ubuTimesheetMonthLabel_(month) {
    const m = String(month || '').match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    const months = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
    return m ? months[Number(m[2])-1]+' '+(Number(m[1])<2400?Number(m[1])+543:Number(m[1])) : '-';
}
function ubuTimesheetGroups_(logs, summarize) {
    const grouped = new Map();
    logs.forEach(row => {
        const date = String(row.date == null ? '-' : row.date);
        if (!grouped.has(date)) grouped.set(date, []);
        grouped.get(date).push(row);
    });
    return Array.from(grouped, ([date, rows]) => {
        const daily = summarize(rows);
        return {date, hours: daily.hours, amount: daily.amount, rows};
    });
}
function ubuTimesheetRegularGroups_(logs) {
    return ubuTimesheetGroups_(logs, rows => {
        // Keep the existing regular-time calculation and rounding unchanged.
        const hours = rows.reduce((sum, log) => sum + (parseFloat(log.hours || 0) || 0), 0);
        const amount = hours >= 7 ? 300 : hours >= 3.5 ? 150 : rows.reduce((sum, log) => sum + (parseInt(log.amount) || 0), 0);
        return {hours, amount};
    });
}
function ubuTimesheetAdminSnapshot_(payload) {
    if (!payload || payload.success !== true || !Array.isArray(payload.logs) || !payload.logs.length)
        throw new Error('ไม่พบข้อมูลใบลงเวลาสำหรับพิมพ์');
    const logs = payload.logs.map(log => ({date: String(log.date || '-'), inTime: String(log.checkIn || '-'),
        outTime: String(log.checkOut || '-'), details: String(log.details || '-'), hours: log.hours, amount: log.amount}));
    return {studentId: String(payload.studentId || ''), name: String(payload.studentName || '-'),
        faculty: String(payload.faculty || '-'), agency: String(payload.agency || '-'),
        month: ubuTimesheetMonthLabel_(payload.monthKey), monthKey: payload.monthKey,
        groups: ubuTimesheetGroups_(logs, rows => {
            // Admin's original submitted TimeLogs rule, including numeric fallback amounts.
            const hours=rows.reduce((n,r)=>n+(Number(r.hours)||0),0);
            const raw=rows.reduce((n,r)=>n+(Number(r.amount)||0),0);
            return {hours,amount:hours>=7?300:hours>=3.5?150:raw};
        })};
}
let ubuTimesheetOutputSerial_ = 0;
let ubuTimesheetOutputFile_ = null;
let ubuTimesheetOutputBusy_ = false;
function ubuTimesheetClearOutput_() {
    const file=ubuTimesheetOutputFile_;
    if(file){URL.revokeObjectURL(file.url);ubuTimesheetOutputFile_=null;}
}
function ubuTimesheetCancelOutput_() {
    ubuTimesheetOutputSerial_++;
    const file=ubuTimesheetOutputFile_;
    if(file && file.root && window.Swal && Swal.getHtmlContainer()?.contains(file.root))Swal.close();
    ubuTimesheetClearOutput_();
}
window.addEventListener('pagehide', ubuTimesheetCancelOutput_);
async function ubuTimesheetPresentPdf_(snapshot, context) {
    if(!ubuTimesheetContextValid_(context)) throw new Error('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่');
    if(ubuTimesheetOutputBusy_) throw new Error('ระบบกำลังสร้างใบลงเวลา กรุณารอสักครู่');
    const serial=++ubuTimesheetOutputSerial_;
    ubuTimesheetClearOutput_();
    ubuTimesheetOutputBusy_=true;
    showLoading();
    try {
        const bytes = await regularPdfBuild_(snapshot);
        if (serial!==ubuTimesheetOutputSerial_ || !ubuTimesheetContextValid_(context)) return false;
        const id=String(snapshot.studentId || '').replace(/[^0-9A-Za-z_-]/g,'');
        const month=String(snapshot.monthKey || '').replace(/[^0-9-]/g,'');
        const filename='Timesheet-'+(id||'student')+(month?'-'+month:'')+'.pdf';
        const blob=new Blob([bytes],{type:'application/pdf'});
        const url=URL.createObjectURL(blob);
        const file={url,blob,filename};
        ubuTimesheetOutputFile_=file;
        const root=document.createElement('div');file.root=root;
        root.style.cssText='text-align:center;font-family:Sarabun,sans-serif;line-height:1.6';
        const msg=document.createElement('p');msg.textContent='เอกสาร PDF ขนาด A4 พร้อมใช้งาน';root.appendChild(msg);
        const links=document.createElement('div');links.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;gap:10px';root.appendChild(links);
        const allowed=()=>ubuTimesheetOutputFile_===file && ubuTimesheetContextValid_(context);
        function link(text,download) {
            const a=document.createElement('a');
            a.textContent=text;a.className='btn '+(download?'btn-info':'btn-primary');
            a.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:44px;text-decoration:none;padding:10px 14px';
            a.href=url;a.target='_blank';a.rel='noopener noreferrer';
            if(download)a.download=filename;
            a.addEventListener('click',e=>{if(!allowed()){e.preventDefault();showAlert('Session หมดอายุ กรุณาสร้างเอกสารใหม่','warning');}});
            links.appendChild(a);return a;
        }
        link('เปิด PDF / พิมพ์',false);link('บันทึก PDF',true);
        try {
            if(typeof File==='function' && navigator.share && navigator.canShare){
                const shareFile=new File([blob],filename,{type:'application/pdf'});
                if(navigator.canShare({files:[shareFile]})){
                    const btn=document.createElement('button');btn.type='button';btn.className='btn btn-secondary';btn.textContent='แชร์ / บันทึกในไฟล์';
                    btn.addEventListener('click',async()=>{
                        if(!allowed())return showAlert('Session หมดอายุ กรุณาสร้างเอกสารใหม่','warning');
                        try{await navigator.share({files:[shareFile],title:'ใบลงเวลาปฏิบัติงาน'});}catch(e){if(e.name!=='AbortError')showAlert('ไม่สามารถแชร์ไฟล์ได้ กรุณาเปิดหรือบันทึก PDF','warning');}
                    });links.appendChild(btn);
                }
            }
        }catch(_){}
        const hint=document.createElement('p');hint.style.cssText='font-size:13px;color:#475569;margin:14px 0 0';
        hint.textContent='พิมพ์ A4 ขนาดจริง 100% • iPhone/iPad เปิด PDF แล้วเลือก แชร์ > พิมพ์ หรือบันทึกในไฟล์';root.appendChild(hint);
        // Hide the app loader before showing a user-activated download/preview link.
        hideLoading();
        // Closing the dialog releases the file after a short grace period for new PDF tabs.
        // A new print, logout, or pagehide revokes the previous file immediately.
        await Swal.fire({title:'ใบลงเวลาทำงานระหว่างเรียน',html:root,confirmButtonText:'ปิด',width:560,
            didClose:()=>{setTimeout(()=>{if(ubuTimesheetOutputFile_===file)ubuTimesheetClearOutput_();},60000);}});
        return true;
    } finally {ubuTimesheetOutputBusy_=false;hideLoading();}
}

// Fixed document coordinates (PDF points); independent of screen size or devicePixelRatio.
async function regularPdfBuild_(snapshot) {
    if (!window.PDFLib || !window.PDFLib.PDFDocument) {
        if (typeof window.ensureUbuLibrary === 'function') await window.ensureUbuLibrary('pdfLib');
    }
    if (!window.PDFLib || !window.PDFLib.PDFDocument) throw new Error('โหลดตัวสร้าง PDF ไม่สำเร็จ กรุณาโหลดหน้าใหม่');
    if (!document.fonts || !document.fonts.load) throw new Error('เบราว์เซอร์ไม่รองรับการเตรียมฟอนต์ PDF กรุณาอัปเดตเบราว์เซอร์');
    let fontTimer;
    try {
        const thaiSample = 'แบบลงเวลาทำงานระหว่างเรียน มหาวิทยาลัยอุบลราชธานี 0123456789';
        const fonts = await Promise.race([
            Promise.all([document.fonts.load('400 14px Sarabun', thaiSample), document.fonts.load('700 14px Sarabun', thaiSample)]),
            new Promise((_, reject) => { fontTimer = setTimeout(() => reject(new Error('ดาวน์โหลดฟอนต์ใช้เวลานาน กรุณาลองใหม่')), 15000); })
        ]);
        if (fonts.some(list => !list.length || list.some(font => font.status !== 'loaded'))) {
            throw new Error('ไม่สามารถโหลดฟอนต์ Sarabun ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
        }
    } finally { clearTimeout(fontTimer); }

    const s = regularPdfSpec_;
    const contentW = s.width - 2 * s.margin;
    const regular = 9.8, bold = 9.8, heading = 12, line = 12.5;
    // Measure a readable standard layout first; only compact the table when
    // needed to fit a normal monthly document on one A4 page.
    const tableProfiles = [
        {cols:[29,61,43,43,54,76,180,69],detail:9.8,body:9.8,pitch:12.5,pad:4,minRow:16},
        {cols:[28,59,42,42,52,73,194,65],detail:9.8,body:9.8,pitch:11.8,pad:2.2,minRow:15},
        {cols:[27,58,41,41,51,71,201,65],detail:9.5,body:9.8,pitch:11.2,pad:1.8,minRow:14},
        {cols:[26,58,40,40,50,70,206,65],detail:9.2,body:9.6,pitch:10.8,pad:1.4,minRow:14},
        {cols:[26,58,40,40,50,70,206,65],detail:9.0,body:9.5,pitch:10.5,pad:1.5,minRow:14}
    ];
    const columnWidths = profile => profile.cols.map(n => n * contentW / 555);
    let widths, xs, selectedProfile;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(s.width * s.raster);
    canvas.height = Math.round(s.height * s.raster);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('ไม่สามารถจัดหน้ากระดาษ PDF ได้');
    const textFont = (weight, size) => { ctx.font = weight + ' ' + size + 'px Sarabun, sans-serif'; };
    const normalText = value => String(value == null ? '' : value).replace(/[\r\n\t]+/g, ' ').trim() || '-';
    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('th', {granularity:'word'}) : null;
    const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('th', {granularity:'grapheme'}) : null;
    function splitGraphemes(value) {
        if (graphemes) return Array.from(graphemes.segment(value), part => part.segment);
        // Keep Thai combining marks attached even in older Safari.
        const result = [];
        Array.from(value).forEach(ch => {
            if (result.length && /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0300-\u036F\uFE00-\uFE0F]/.test(ch)) result[result.length - 1] += ch;
            else result.push(ch);
        });
        return result;
    }
    function wrap(value, maxWidth, weight = 400, size = regular) {
        textFont(weight, size);
        const str = normalText(value);
        const words = segmenter ? Array.from(segmenter.segment(str), part => part.segment) : str.split(/(\s+)/);
        let cur = '';
        const lines = [];
        function push() { if (cur.trim()) lines.push(cur.trim()); cur = ''; }
        words.forEach(word => {
            if (ctx.measureText(cur + word).width <= maxWidth) {cur += word; return;}
            push();
            if (ctx.measureText(word.trim()).width <= maxWidth) {cur = word.trimStart(); return;}
            splitGraphemes(word.trim()).forEach(ch => {
                if (cur && ctx.measureText(cur + ch).width > maxWidth) push();
                cur += ch;
            });
        });
        push();
        return lines.length ? lines : ['-'];
    }
    function drawLines(lines, x, y, width, height, align='left', weight=400, size=regular, pitch=line, padX=4) {
        textFont(weight, size);
        ctx.textBaseline = 'middle'; ctx.textAlign = align;
        const left = align === 'center' ? x + width / 2 : align === 'right' ? x + width - padX : x + padX;
        const start = y + (height - lines.length * pitch) / 2 + pitch / 2;
        lines.forEach((str, i) => {
            const fit = Math.min(size, size * Math.max(1,width - 2*padX) / Math.max(1, ctx.measureText(str).width));
            textFont(weight, fit);
            ctx.fillText(str, left, start + i * pitch);
            textFont(weight, size);
        });
    }
    function cell(x, y, w, h, lines, align='center', weight=400, size=regular, pitch=line, padX=4) {
        ctx.strokeRect(x, y, w, h);
        drawLines(lines, x, y, w, h, align, weight, size, pitch, padX);
    }
    // All blank signature fields have identical outside edges; parentheses
    // and dots stay centered on the same line and no text can run off the field.
    function signatureBlank(x,y,w,h,leftLabel,rightLabel='') {
        const fieldW=Math.min(w-16,160), left=x+(w-fieldW)/2, right=left+fieldW;
        textFont(400,regular);ctx.textBaseline='middle';ctx.textAlign='left';
        const cy=y+h/2, isParen=leftLabel==='(';
        ctx.fillText(leftLabel,left,cy);
        const start=left+ctx.measureText(leftLabel).width+(isParen?1:4);
        const end=right-ctx.measureText(rightLabel).width-(rightLabel?1:0);
        if(rightLabel){ctx.textAlign='right';ctx.fillText(rightLabel,right,cy);}
        ctx.textAlign='center';
        const dotWidth=ctx.measureText('.').width, count=Math.max(1,Math.floor((end-start)/Math.max(2.2,dotWidth)));
        for(let i=0;i<count;i++)ctx.fillText('.',start+(i+.5)*(end-start)/count,cy);
    }
    const headerLabels = ['ลำดับ','วัน/เดือน/ปี','เวลามา','เวลากลับ','จำนวน (ชม.)','ค่าตอบแทน (บาท)','รายละเอียด','ลายมือชื่อ'];
    const headerLines = headerLabels.map(v => [v]);
    const tableHeadH = line + 5;
    // Code 39: local rendering, no external service or student ID transmission.
    const barcodeId = String(snapshot.studentId || '').trim();
    const barcodePatterns = ['nnnwwnwnn','wnnwnnnnw','nnwwnnnnw','wnwwnnnnn','nnnwwnnnw','wnnwwnnnn','nnwwwnnnn','nnnwnnwnw','wnnwnnwnn','nnwwnnwnn'];
    const barcodeValid = /^[0-9]{1,20}$/.test(barcodeId);
    const barcodeW = 112, barcodeH = 22;
    function drawStudentBarcode(page) {
        if (!barcodeValid) return;
        const patterns = ['nwnnwnwnn', ...Array.from(barcodeId, d => barcodePatterns[Number(d)]), 'nwnnwnwnn'];
        const modules = patterns.reduce((n, pat) => n + Array.from(pat).reduce((a,c)=>a+(c==='w'?3:1),0), 20) + patterns.length-1;
        const unit = barcodeW/modules;
        let x = s.width-s.margin-barcodeW+10*unit;
        const y = s.height-s.margin-1-barcodeH;
        patterns.forEach((pat,i)=>{
            Array.from(pat).forEach((c,j)=>{const w=unit*(c==='w'?3:1);if(j%2===0)page.drawRectangle({x,y,width:w,height:barcodeH,color:PDFLib.rgb(0,0,0)});x+=w;});
            if(i<patterns.length-1)x+=unit;
        });
    }
    const titleLines = ['แบบลงเวลาทำงานระหว่างเรียน มหาวิทยาลัยอุบลราชธานี'];
    const info = [
        [{v:'หน่วยงาน : '+snapshot.agency,w:contentW*0.65,a:'left'}, {v:'ประจำเดือน : '+snapshot.month,w:contentW*0.35,a:'right'}],
        [{v:'ชื่อ-สกุล : '+snapshot.name,w:contentW*0.40,a:'left'}, {v:'รหัสนักศึกษา : '+snapshot.studentId,w:contentW*0.33,a:'center'}, {v:'คณะ : '+snapshot.faculty,w:contentW*0.27,a:'right'}]
    ].map(row=>row.map(c=>({...c,lines:[c.v]})));
    const infoHeight = row=>Math.max(...row.map(c=>c.lines.length))*line+3;
    // A permanently reserved, symmetrical header zone keeps the title at
    // the actual page center and the barcode in the same top-right position.
    const titleBandH=barcodeH+2, titleReserve=barcodeW+6;
    const tableY = s.margin + titleBandH + 3 + info.reduce((sum,row)=>sum+infoHeight(row),0)+5;
    const bodyStart = tableY + tableHeadH;
    const bottomLimit = s.height - s.margin - 17;

    const sourceGroups = Array.isArray(snapshot.groups) ? snapshot.groups : ubuTimesheetRegularGroups_(snapshot.logs || []);
    let total = 0, ordinal = 1;
    // Normalize once. Layout passes never change row content, dates or totals.
    const rawGroups = [];
    sourceGroups.forEach(group => {
        const date = String(group.date || '-');
        const dateObj = parseDateString(date);
        const dateLabel = dateObj ? dateObj.getDate() + '/' + (dateObj.getMonth()+1) + '/' + (dateObj.getFullYear()<2400?dateObj.getFullYear()+543:dateObj.getFullYear()) : date;
        const hours=Number(group.hours), amount=Number(group.amount);
        if(!Number.isFinite(hours)||!Number.isFinite(amount)||!Array.isArray(group.rows)||!group.rows.length)
            throw new Error('ข้อมูลวัน ชั่วโมง หรือค่าตอบแทนไม่ถูกต้อง กรุณาตรวจสอบรายการ');
        total += amount;
        const fmtTime = value => {const str=String(value == null || value === '' ? '-' : value);return str.includes('T')?str.slice(11,16):str;};
        const rows = group.rows.map(log => {
            const cells = [String(ordinal++), dateLabel, fmtTime(log.inTime), fmtTime(log.outTime), String(hours), amount.toLocaleString('en-US'), log.details, ''];
            return cells;
        });
        rawGroups.push({rows});
    });
    const notes=['อัตราค่าตอบแทน','1) ปฏิบัติงาน 3.5 ชม. ค่าตอบแทน 150 บาท','2) ปฏิบัติงาน 7 ชม. ค่าตอบแทน 300 บาท (โดยไม่นับรวมเวลาหยุดพัก 12.00-13.00 น.)'];
    const footerLine=11.8, signatureGap=21, afterTotalGap=8;
    const noteLines=notes.map((str,i)=>wrap(str,contentW-8,i===0?700:400));
    const nameLines=wrap('('+snapshot.name+')',contentW/2-8);
    const nh=Math.max(line,nameLines.length*line);
    const bodyCapacity=bottomLimit-bodyStart;
    function measureLayout(profile) {
        const cols=columnWidths(profile);
        const groups=rawGroups.map(group=>{
            const rows=group.rows.map(cells=>{
                const lines=cells.map((val,i)=>i===7?[]:i===6?wrap(val,cols[i]-6,400,profile.detail):[val]);
                return {lines,height:Math.max(profile.minRow,...lines.map(a=>a.length*profile.pitch+profile.pad))};
            });
            return {rows,height:rows.reduce((sum,row)=>sum+row.height,0)};
        });
        const bahtLines=wrap(BAHTTEXT(total),cols[6]+cols[7]-8);
        const totalH=Math.max(23,bahtLines.length*line+6);
        const footerH=totalH+afterTotalGap+noteLines.reduce((n,rows)=>n+rows.length*footerLine,0)+
            signatureGap+line+4+nh+3+line+3+line+4;
        const lastCapacity=bodyCapacity-footerH;
        return {profile,cols,groups,bahtLines,totalH,footerH,lastCapacity,bodyHeight:groups.reduce((n,g)=>n+g.height,0)};
    }
    // Never force a whole month onto a sheet by scaling the complete page down.
    // Try the densest still-readable table only if it can actually avoid a page.
    let layout=measureLayout(tableProfiles[0]);
    const rowCount=rawGroups.reduce((n,g)=>n+g.rows.length,0);
    if(rowCount && rowCount<=40 && layout.bodyHeight>layout.lastCapacity){
        for(const profile of tableProfiles.slice(1)){
            const candidate=measureLayout(profile);
            if(candidate.bodyHeight<=candidate.lastCapacity){layout=candidate;break;}
        }
    }
    const {groups,bahtLines,totalH,footerH,lastCapacity}=layout;
    selectedProfile=layout.profile;widths=layout.cols;
    xs=[s.margin];widths.forEach(w=>xs.push(xs[xs.length-1]+w));
    if(bodyStart+Math.max(28,16)+footerH>bottomLimit)throw new Error('ข้อมูลเอกสารยาวเกินพื้นที่กระดาษ กรุณาติดต่อเจ้าหน้าที่');
    const chunks=[];
    groups.forEach(group=>{
        let rows=[],height=0,continued=false;
        group.rows.forEach(row=>{
            if(row.height>bodyCapacity)throw new Error('มีรายละเอียดงานยาวเกินพื้นที่ PDF กรุณาตรวจสอบข้อมูล');
            if(rows.length && height+row.height>bodyCapacity){chunks.push({rows,height,continued});rows=[];height=0;continued=true;}
            rows.push(row);height+=row.height;
        });
        if(rows.length)chunks.push({rows,height,continued});
    });
    // If the last day cannot fit with signatures, split it once where necessary.
    // Keep daily totals on its first chunk only.
    if(chunks.length && chunks[chunks.length-1].height>lastCapacity){
        const g=chunks.pop(), tail=[];let h=0;
        while(g.rows.length>1 && h+g.rows[g.rows.length-1].height<=lastCapacity){
            const row=g.rows.pop();tail.unshift(row);h+=row.height;g.height-=row.height;
        }
        chunks.push(g);if(tail.length)chunks.push({rows:tail,height:h,continued:true});
    }
    // Minimize page count; on a tie, avoid totals-only pages, then pack
    // each earlier page as full as possible (no artificial 50/50 split).
    const n=chunks.length, prefix=[0];
    chunks.forEach(g=>prefix.push(prefix[prefix.length-1]+g.height));
    const best=Array(n+1).fill(null), next=Array(n+1).fill(-1);
    best[n]={pages:1,emptyLast:1}; // totals-only fallback
    for(let i=n-1;i>=0;i--){
        for(let j=i+1;j<=n;j++){
            const used=prefix[j]-prefix[i];
            if(used>bodyCapacity+1e-6)break;
            let candidate, terminal=false;
            if(j===n && used<=lastCapacity+1e-6){candidate={pages:1,emptyLast:0};terminal=true;}
            else if(best[j])candidate={pages:1+best[j].pages,emptyLast:best[j].emptyLast};
            if(candidate&&(!best[i]||candidate.pages<best[i].pages||
                (candidate.pages===best[i].pages&&(candidate.emptyLast<best[i].emptyLast||
                    (candidate.emptyLast===best[i].emptyLast&&j>next[i]))))){
                best[i]=candidate;next[i]=terminal?n+1:j;
            }
        }
    }
    const pages=[];
    if(!n)pages.push([]);
    else{
        for(let i=0;i<n;){
            const j=next[i];if(j<0)throw new Error('ไม่สามารถแบ่งหน้าเอกสารได้');
            pages.push(chunks.slice(i,Math.min(j,n)));
            if(j===n){pages.push([]);break;}
            i=j;
        }
    }
    const doc = await PDFLib.PDFDocument.create();
    doc.setTitle('แบบลงเวลาทำงานระหว่างเรียน');
    doc.setCreator('JobStudent A1');
    try {
        for (let p=0;p<pages.length;p++) {
            ctx.setTransform(canvas.width/s.width,0,0,canvas.height/s.height,0,0);
            ctx.fillStyle='#fff';ctx.fillRect(0,0,s.width,s.height);
            ctx.fillStyle='#000';ctx.strokeStyle='#000';ctx.lineWidth=0.55;
            drawLines(titleLines,s.margin+titleReserve,s.margin,contentW-2*titleReserve,titleBandH,'center',700,heading);
            let y = s.margin+titleBandH+3;
            info.forEach(row=>{const h=infoHeight(row);let x=s.margin;row.forEach(c=>{drawLines(c.lines,x,y,c.w,h,c.a);x+=c.w;});y+=h;});
            headerLines.forEach((lines,i) => cell(xs[i],tableY,widths[i],tableHeadH,lines,'center',700,regular));
            y=bodyStart;
            if (!groups.length) {cell(s.margin,y,contentW,28,['- ไม่มีข้อมูล -']);y+=28;}
            pages[p].forEach(group => {
                const first=group.rows[0];
                [1,4,5].forEach(i => cell(xs[i],y,widths[i],group.height,
                    group.continued && i!==1 ? ['-'] : first.lines[i],'center',400,selectedProfile.body,selectedProfile.pitch,3));
                group.rows.forEach(row => {
                    [0,2,3,6,7].forEach(i => cell(xs[i],y,widths[i],row.height,row.lines[i],i===6?'left':'center',400,
                        i===6?selectedProfile.detail:selectedProfile.body,selectedProfile.pitch,3));
                    y+=row.height;
                });
            });
            if(p===pages.length-1) {

                cell(xs[0],y,xs[5]-xs[0],totalH,['รวมเป็นเงินทั้งสิ้น'],'center',700,bold);
                cell(xs[5],y,widths[5],totalH,wrap(total.toLocaleString('en-US'),widths[5]-8,700,bold),'center',700,bold);
                cell(xs[6],y,widths[6]+widths[7],totalH,bahtLines);y+=totalH+afterTotalGap;
                noteLines.forEach((rows,i)=>{const h=rows.length*footerLine;drawLines(rows,s.margin,y,contentW,h,'left',i===0?700:400,regular,footerLine);y+=h;});
                y+=signatureGap;
                const half=contentW/2;
                signatureBlank(s.margin,y,half,line,'ลงชื่อ');
                signatureBlank(s.margin+half,y,half,line,'ลงชื่อ');y+=line+4;
                drawLines(nameLines,s.margin,y,half,nh,'center');
                signatureBlank(s.margin+half,y,half,nh,'(',')');y+=nh+3;
                drawLines(['ผู้ปฏิบัติงาน'],s.margin,y,half,line,'center');
                signatureBlank(s.margin+half,y,half,line,'ตำแหน่ง');y+=line+3;
                drawLines(['ผู้รับรองการปฏิบัติงาน'],s.margin+half,y,half,line,'center');
                if(y+line>bottomLimit) throw new Error('พื้นที่ลงลายมือชื่อไม่เพียงพอ กรุณาติดต่อเจ้าหน้าที่');
            }
            drawLines(['หน้า '+(p+1)+' / '+pages.length],s.margin,s.height-s.margin-18,contentW,18,'right',400,regular);
            const image=await doc.embedPng(canvas.toDataURL('image/png'));
            const page=doc.addPage([s.width,s.height]);
            page.drawImage(image,{x:0,y:0,width:s.width,height:s.height});
            drawStudentBarcode(page);
        }
        return await doc.save();
    } finally {canvas.width=1;canvas.height=1;}
}

async function printTimeSheet() {
    if (regularPdfBusy_) return;
    const snapshot=regularPdfSnapshot_, serial=regularPdfSerial_;
    if (!snapshot || !regularPdfSession_(snapshot.token,snapshot.studentId)) {
        showAlert('กรุณารอให้ระบบโหลดข้อมูลใบลงเวลาให้เรียบร้อย','warning');return;
    }
    regularPdfClearFile_();
    regularPdfBusy_=true;regularPdfRefreshButton_();
    regularPdfSetStatus_('กำลังจัดทำเอกสาร PDF กรุณารอสักครู่…');
    try {
        const bytes=await regularPdfBuild_(snapshot);
        if (serial!==regularPdfSerial_ || !regularPdfSession_(snapshot.token,snapshot.studentId)) return;
        const month = String(window.currentDraftMonth || '').replace(/[^0-9-]/g,'');
        regularPdfFilename_='Timesheet-'+snapshot.studentId.replace(/[^0-9A-Za-z_-]/g,'')+(month?'-'+month:'')+'.pdf';
        regularPdfBlob_=new Blob([bytes],{type:'application/pdf'});
        regularPdfUrl_=URL.createObjectURL(regularPdfBlob_);
        const open=document.getElementById('regularTimePdfOpen'), download=document.getElementById('regularTimePdfDownload');
        open.href=regularPdfUrl_;download.href=regularPdfUrl_;download.download=regularPdfFilename_;
        const share=document.getElementById('regularTimePdfShare');
        share.hidden=true;
        try {
            if(typeof File==='function' && navigator.canShare && navigator.share) {
                share.hidden=!navigator.canShare({files:[new File([regularPdfBlob_],regularPdfFilename_,{type:'application/pdf'})]});
            }
        } catch (_) {}
        document.getElementById('regularTimePdfReady').hidden=false;
        regularPdfSetStatus_('PDF พร้อมใช้งาน • เปิดไฟล์เพื่อพิมพ์ หรือบันทึกลงอุปกรณ์');
    } catch (error) {
        if(serial===regularPdfSerial_ && regularPdfSession_(snapshot.token,snapshot.studentId)) {
            regularPdfClearFile_();
            regularPdfSetStatus_('สร้าง PDF ไม่สำเร็จ กรุณาลองใหม่');
            showAlert(error.message || 'ไม่สามารถสร้าง PDF ได้','error');
        }
    } finally {regularPdfBusy_=false;regularPdfRefreshButton_();}
}
async function shareRegularTimePdf_() {
    if(!regularPdfBlob_ || !regularPdfSnapshot_ || !regularPdfSession_(regularPdfSnapshot_.token,regularPdfSnapshot_.studentId)) return;
    try {
        await navigator.share({files:[new File([regularPdfBlob_],regularPdfFilename_,{type:'application/pdf'})],title:'ใบลงเวลาปฏิบัติงาน'});
    } catch(error) {
        if(error.name!=='AbortError') showAlert('แชร์ไฟล์ไม่ได้ กรุณาใช้ปุ่มเปิดหรือบันทึก PDF','warning');
    }
}
function closeRegularTimePdf_() {
    regularPdfClearFile_();
    regularPdfSetStatus_('เอกสาร PDF ขนาด A4 จัดหน้าให้อัตโนมัติ');
}
// On GAS, logout/navigation can hide the UI without a full reload.
(function observeRegularPdfSection_(){
    const section=document.getElementById('regularTimeSection');
    if(section && typeof MutationObserver==='function') new MutationObserver(()=>{
        if(!section.classList.contains('active')) {regularPdfReset_();regularPdfSetStatus_('เอกสาร PDF ขนาด A4 จัดหน้าให้อัตโนมัติ');}
    }).observe(section,{attributes:true,attributeFilter:['class']});
    window.addEventListener('pagehide',()=>{regularPdfClearFile_();regularPdfSetStatus_('เอกสาร PDF ขนาด A4 จัดหน้าให้อัตโนมัติ');});
})();


function printReportArea() {
    var printContent = document.getElementById('printArea');
    var placeholder = document.createElement("div");
    printContent.parentNode.insertBefore(placeholder, printContent);
    document.body.appendChild(printContent);

    // [FIX] เปลี่ยนชื่อ Class เป็น print-mode-finance
    document.body.classList.add('print-mode-finance'); 
    
    window.print();
    
    // [FIX] เอา Class ออก
    document.body.classList.remove('print-mode-finance');
    
    placeholder.parentNode.insertBefore(printContent, placeholder);
    placeholder.remove();
}

function submitMonthlyTimesheet() {
    // คำนวณยอดเงินรวมก่อนส่ง
    const totalAmt = document.getElementById('sumAmount').innerText;
    
    if(totalAmt === "0" || totalAmt === "0.00") {
        showAlert('ไม่พบยอดเงินที่สามารถเบิกจ่ายได้ในเดือนนี้', 'warning');
        return;
    }

    Swal.fire({
        title: 'ยืนยันการส่งขอเบิกจ่ายค่าตอบแทน',
        html: `
            <div style="text-align: left; font-family: 'Sarabun', sans-serif; font-size: 16px; color: #333;">
                <p style="margin-bottom: 15px;">
                    ยอดเงินที่ขอเบิกจ่ายสุทธิ: <b style="color:var(--secondary-color); font-size:20px;">${totalAmt}</b> บาท
                </p>
                
                <div style="background-color: #fff3cd; border: 1px solid #ffeeba; padding: 15px; border-radius: 6px;">
                    <strong style="color: #856404; display: block; font-size: 16px; margin-bottom: 8px; border-bottom: 1px dashed #856404; padding-bottom: 5px;">
                        <i class="material-icons" style="vertical-align:bottom; font-size:18px;">warning</i> ข้อควรระวังและถือปฏิบัติ
                    </strong>
                    <ul style="margin: 0; padding-left: 20px; color: #856404; font-size: 15px; line-height: 1.6;">
                        <li>กรุณา <b>พิมพ์แบบบันทึกเวลาปฏิบัติงาน</b> และนำเสนอหัวหน้าหน่วยงานลงนามรับรองความถูกต้องให้ครบถ้วน <u>ก่อน</u> ทำรายการส่งข้อมูลในระบบ</li>
                        <li style="color: #dc3545; font-weight: bold; margin-top: 8px;">
                            เมื่อยืนยันการส่งข้อมูลแล้ว ระบบจะสามารถพิมพ์เอกสารย้อนหลังได้
                        </li>
                    </ul>
                </div>
            </div>
        `,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#28a745', // สีเขียว
        cancelButtonColor: '#6c757d', // สีเทา
        confirmButtonText: 'พิมพ์เอกสารแล้ว / ยืนยันการส่ง',
        cancelButtonText: 'ยกเลิก (กลับไปพิมพ์เอกสาร)',
        reverseButtons: true, 
        allowOutsideClick: false 
    }).then((res) => {
        if(res.isConfirmed) {
            showLoading();
            // 🛡️ ดึง Token จากระบบ
            const token = sessionStorage.getItem('sessionToken');

            // เรียกฟังก์ชันหลังบ้านเพื่อเปลี่ยนสถานะเป็น Submitted
            google.script.run.withSuccessHandler(response => {
                hideLoading();
                if(response.success) {
                    Swal.fire({
                        icon: 'success',
                        title: 'บันทึกรายการสำเร็จ',
                        text: 'ระบบได้ส่งข้อมูลไปยังหน่วยงานเพื่อรอการตรวจสอบเรียบร้อยแล้ว',
                        showConfirmButton: true, 
                        confirmButtonText: 'ตกลง', 
                        confirmButtonColor: '#28a745',
                        allowOutsideClick: false
                    }).then(() => {
                        // เมื่อกดตกลง ให้รีโหลดตาราง
                        loadTimeLogData();
                    });
                } else {
                    showAlert(response.message, 'error');
                }
            }).submitTimeSheetForApproval(token, currentUser.studentId, currentUser.id); // 🛡️ แนบ Token เป็นตัวแปรแรก
        }
    });
}

/* --- ฟังก์ชันแปลงตัวเลขเป็นภาษาไทย (BAHTTEXT) --- */
function BAHTTEXT(num) {
    num = parseFloat(num);
    if (isNaN(num)) return "";
    if (num === 0) return "(ศูนย์บาทถ้วน)";

    var suffix = "บาทถ้วน";
    if (String(num).indexOf('.') > -1) {
       var parts = String(num).split('.');
       if(parseInt(parts[1]) > 0) {
           suffix = "บาท" +  ReadNumber(parts[1]) + "สตางค์";
       }
    }

    function ReadNumber(number) {
        var t = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
        var u = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน", "ล้าน"];
        var s = String(Math.floor(number));
        var text = "";
        
        for (var i = 0; i < s.length; i++) {
            var digit = s.charAt(i);
            var pos = s.length - i - 1;
            
            if (digit != '0') {
                if (digit == '1' && pos == 0 && s.length > 1) text += "เอ็ด";
                else if (digit == '2' && pos == 1) text += "ยี่";
                else if (digit == '1' && pos == 1) text += "";
                else text += t[parseInt(digit)];
                text += u[pos % 6];
            } else if (pos == 6 && s.length > 7) { 
                 text += "ล้าน";
            }
        }
        return text;
    }

    return "(" + ReadNumber(num) + suffix + ")";
}
/* --- Function: Toggle Password Visibility (เพิ่มใหม่) --- */
function togglePassword(inputId, iconElement) {
    const input = document.getElementById(inputId);
    
    if (input.type === "password") {
        input.type = "text";
        iconElement.innerText = "visibility"; // เปลี่ยนไอคอนเป็นตาเปิด
        iconElement.style.color = "var(--secondary-color)";
    } else {
        input.type = "password";
        iconElement.innerText = "visibility_off"; // เปลี่ยนไอคอนเป็นตาปิด
        iconElement.style.color = "#adb5bd";
    }
}
function printBudgetOfficialReport() {
    const fiscalLabel = document.getElementById("budgetPrintFiscalYear");
    if (!window.budgetReportFiscalYear) { showAlert("กรุณาโหลดข้อมูลงบประมาณใหม่", "warning"); return; }
    const nowFY = Number(trTodayV30().slice(0,4))+543+(Number(trTodayV30().slice(5,7))>=10?1:0);
    if(Number(window.budgetReportFiscalYear)!==nowFY){showAlert("ยังไม่ได้เปิดงบปี "+nowFY+" กรุณาตรวจสอบการปิดปีเดิมก่อนพิมพ์", "warning");return;}
    if (fiscalLabel) fiscalLabel.textContent = window.budgetReportFiscalYear;
    // 1. ตรวจสอบข้อมูล
    if (!budgetDataCache || budgetDataCache.length === 0) {
        showAlert('กรุณารอโหลดข้อมูลสักครู่ หรือไม่มีข้อมูล', 'warning');
        return;
    }

    // ถามเรื่องหมายเหตุ (Note)
    Swal.fire({
        title: 'เตรียมพิมพ์รายงาน',
        text: 'คุณต้องการระบุหมายเหตุ (Note) เพิ่มเติมในรายงานหรือไม่',
        input: 'textarea',
        inputPlaceholder: 'ระบุข้อความที่นี่... (เช่น ข้อมูล ณ วันที่..., หมายเหตุเพิ่มเติม)',
        showCancelButton: true,
        confirmButtonText: 'พิมพ์ (พร้อมหมายเหตุ)',
        cancelButtonText: 'พิมพ์แบบปกติ',
        confirmButtonColor: '#1976D2',
        cancelButtonColor: '#757575'
    }).then((result) => {
        if (result.dismiss === Swal.DismissReason.backdrop || result.dismiss === Swal.DismissReason.esc) {
            return; 
        }

        const noteText = result.value || ''; 
        
        // --- ตั้งค่าวันที่และหัวกระดาษ ---
        const months = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
        const d = new Date();
        document.getElementById('budgetRepDate').textContent = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear() + 543}`;
        
        // แสดงยอดผู้มีสิทธิ์ทั้งหมด
        if(document.getElementById('printTotalHeadCount') && window.globalEligibleCount) {
             document.getElementById('printTotalHeadCount').textContent = window.globalEligibleCount.toLocaleString();
        }

        // จัดการส่วนหมายเหตุ
        const noteContainer = document.getElementById('printNoteContainer');
        const noteContent = document.getElementById('printNoteText');
        if (noteContainer && noteContent) {
            if (noteText && result.isConfirmed) {
                noteContent.textContent = noteText;
                noteContainer.style.display = 'block';
            } else {
                noteContent.textContent = '';
                noteContainer.style.display = 'none';
            }
        }

        // 3. เตรียมตาราง (Internal / External)
        const tbodyInt = document.getElementById('budgetRepInternalBody');
        const tbodyExt = document.getElementById('budgetRepExternalBody');
        tbodyInt.innerHTML = '';
        tbodyExt.innerHTML = '';

        const welfareSubUnits = [
            "ทุนการศึกษา", "กองทุนเงินให้กู้ยืมเพื่อการศึกษา",
            "แนะแนวและให้คําปรึกษาสุขภาพจิต", "จัดหางานและจ้างงานระหว่างเรียน"
        ];

        let reportData = [];
        let welfareAgg = { department: "งานสวัสดิการนักศึกษา", allocated: 0, used: 0, studentCount: 0, source: 'internal' };
        let hasWelfareData = false;

        // รวมกลุ่มงานสวัสดิการ
        budgetDataCache.forEach(item => {
            const count = Number(item.studentCount || 0);
            if (item.source === 'internal' && welfareSubUnits.includes(item.department)) {
                welfareAgg.allocated += Number(item.allocated || 0);
                welfareAgg.used += Number(item.used || 0);
                welfareAgg.studentCount += count; 
                hasWelfareData = true;
            } else {
                reportData.push(item);
            }
        });

        if (hasWelfareData) reportData.push(welfareAgg);

        // เรียงลำดับหน่วยงาน
        const customOrder = ["กองพัฒนานักศึกษา", "งานอำนวยการ", "งานศิษย์เก่าสัมพันธ์", "งานพัฒนานักศึกษา", "งานกีฬาและนันทนาการ", "งานสวัสดิการนักศึกษา", "งานวินัยและสวัสดิภาพนักศึกษา", "งบสำรอง"];
        reportData.sort((a, b) => {
            let idxA = customOrder.indexOf(a.department);
            let idxB = customOrder.indexOf(b.department);
            if (idxA === -1) idxA = 999;
            if (idxB === -1) idxB = 999;
            return idxA - idxB;
        });

        // ตัวแปรสำหรับเก็บผลรวมยอดเงิน 
        let sumIntAlloc = 0, sumIntUsed = 0; 
        let sumExtAlloc = 0, sumExtUsed = 0;
        
        // --- [เพิ่ม] ตัวแปรสำหรับเก็บผลรวมจำนวนคน (ตามหน้าตาราง) ---
        let sumIntCount = 0; 
        let sumExtCount = 0;
        // ---------------------------------------------------
        
        let iInt = 1, iExt = 1;
        const fmt = (num) => Number(num).toLocaleString('en-US', { maximumFractionDigits: 0 });

        // วนลูปสร้างแถวในตาราง
        reportData.forEach(item => {
            const allocated = Number(item.allocated) || 0;
            const used = Number(item.used) || 0;
            const count = Number(item.studentCount || 0);
            const balance = allocated - used;
            const source = item.source || 'internal';

            const rowHTML = `
                <tr>
                    <td style="text-align: center; border: 1px solid #000;">${source === 'internal' ? iInt++ : iExt++}</td>
                    <td style="border: 1px solid #000;">${item.budgetName && source === 'external' ? item.budgetName : item.department}</td>
                    <td style="text-align: right; border: 1px solid #000;">${fmt(allocated)}</td>
                    <td style="text-align: center; border: 1px solid #000;">${fmt(count)}</td>
                    <td style="text-align: right; border: 1px solid #000;">${fmt(used)}</td>
                    <td style="text-align: right; border: 1px solid #000;">${fmt(balance)}</td>
                </tr>
            `;

            if (source === 'internal') {
                tbodyInt.innerHTML += rowHTML;
                sumIntAlloc += allocated;
                sumIntUsed += used;
                sumIntCount += count; // [แก้ไข] บวกจำนวนคนสะสมตรงนี้เลย
            } else {
                tbodyExt.innerHTML += rowHTML;
                sumExtAlloc += allocated;
                sumExtUsed += used;
                sumExtCount += count; // [แก้ไข] บวกจำนวนคนสะสมตรงนี้เลย
            }
        });

        // 4. Update Footer Totals (ท้ายตาราง)
        document.getElementById('budgetRepIntAlloc').textContent = fmt(sumIntAlloc);
        document.getElementById('budgetRepIntUsed').textContent = fmt(sumIntUsed);
        document.getElementById('budgetRepIntBal').textContent = fmt(sumIntAlloc - sumIntUsed);
        
        // [แก้ไข] ใช้ยอด Sum ที่บวกจากลูป (เพื่อให้ตรงกับหน้าตารางเป๊ะๆ)
        document.getElementById('budgetRepIntCount').textContent = fmt(sumIntCount);

        // Update External Section
        const extSection = document.getElementById('budgetRepExternalSection');
        if (iExt > 1) {
            extSection.style.display = 'block';
            document.getElementById('budgetRepExtAlloc').textContent = fmt(sumExtAlloc);
            document.getElementById('budgetRepExtUsed').textContent = fmt(sumExtUsed);
            document.getElementById('budgetRepExtBal').textContent = fmt(sumExtAlloc - sumExtUsed);
            
            // [แก้ไข] ใช้ยอด Sum ที่บวกจากลูป
            document.getElementById('budgetRepExtCount').textContent = fmt(sumExtCount);
        } else {
            extSection.style.display = 'none';
        }

        // 5. สั่งพิมพ์
        const printContent = document.getElementById('printBudgetReportArea');
        const placeholder = document.createElement("div");
        printContent.parentNode.insertBefore(placeholder, printContent);
        document.body.appendChild(printContent);
        
        document.body.classList.add('print-mode-budget');
        printContent.style.display = 'block';

        setTimeout(async () => {
            await jobPrintDocument_(window,'รายงานสรุปการจ้างงานระหว่างเรียน',document.getElementById('printBudgetReportArea'));
            printContent.style.display = 'none';
            document.body.classList.remove('print-mode-budget');
            placeholder.parentNode.insertBefore(printContent, placeholder);
            placeholder.remove();
        }, 500);
    });
}

/* V31: filter approved Payroll by Timestamp, preview totals and save as one batch. */
var trBatchPreviewV30=null;
var trBatchBusyV30=false;
var trBatchSavingV30=false;
var trBatchSeqV30=0;
function trTodayV30() {
    var parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    var p={};parts.forEach(function(x){p[x.type]=x.value;});return p.year+'-'+p.month+'-'+p.day;
}
function trAmountV30(x){return Number(x||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});}
function trSetBatchStatusV30(msg,level){
    var e=document.getElementById('trTransferFeedback');if(!e)return;
    e.textContent=String(msg||'');e.style.color=level==='error'?'#b91c1c':level==='success'?'#166534':'#475569';
}
function trFilterValuesV30(){
    function val(id){var e=document.getElementById(id);return e?String(e.value||''):'';}
    return {from:val('trTransferFrom'),to:val('trTransferTo'),department:val('trTransferDepartment')};
}
function trPreviewValidV30(){var p=trBatchPreviewV30,q=trFilterValuesV30();return !!(p&&p.from===q.from&&p.to===q.to&&p.department===q.department);}
function trUpdateBatchButtonV30(){
    var p=trBatchPreviewV30,date=document.getElementById('trTransferDate'),confirmed=document.getElementById('trTransferConfirmed');
    var button=document.getElementById('trTransferSave');
    if(date)date.min=p?(p.maxTimestampDate||p.from):'';
    if(button)button.disabled=trBatchBusyV30||!trPreviewValidV30()||!p||!p.count||p.tooMany||!date||!date.value||date.value<(p.maxTimestampDate||p.from)||!confirmed||!confirmed.checked;
    var search=document.getElementById('trTransferSearch');if(search)search.disabled=trBatchBusyV30;
    ['trTransferFrom','trTransferTo','trTransferDepartment','trTransferDate','trTransferConfirmed'].forEach(function(id){var el=document.getElementById(id);if(el)el.disabled=trBatchSavingV30;});
}
function trInvalidateBatchV30(){
    trBatchPreviewV30=null;trBatchSeqV30++;
    var count=document.getElementById('trBatchCountV30'),amount=document.getElementById('trBatchAmountV30');
    if(count)count.textContent='0';if(amount)amount.textContent='0.00';
    var checked=document.getElementById('trTransferConfirmed');if(checked)checked.checked=false;
    trUpdateBatchButtonV30();
}
function trOnBatchFilterChangeV30(){
    if(trBatchSavingV30)return;
    trBatchBusyV30=false;trInvalidateBatchV30();
    trSetBatchStatusV30('เปลี่ยนตัวกรองแล้ว กรุณาค้นหาและตรวจยอดรวมใหม่');
}
function trUpdateDepartmentsV30(names){
    var el=document.getElementById('trTransferDepartment');if(!el)return;
    var previous=el.value;el.textContent='';
    var first=document.createElement('option');first.value='';first.textContent='ทุกหน่วยงาน';el.appendChild(first);
    Array.from(new Set(["กองพัฒนานักศึกษา"].concat(Array.isArray(names)?names:[]))).forEach(function(name){var o=document.createElement('option');o.value=name;o.textContent=name;el.appendChild(o);});
    if(previous&&!Array.from(el.options).some(function(o){return o.value===previous;})){
      var fallback=document.createElement('option');fallback.value=previous;fallback.textContent=previous;el.appendChild(fallback);
    }
    el.value=previous;
}
function loadJobsForTransferRecord(){
    if(trBatchBusyV30)return;
    var q=trFilterValuesV30(),today=trTodayV30();
    if(!q.to){document.getElementById('trTransferTo').value=today;q.to=today;}
    if(!q.from){document.getElementById('trTransferFrom').value=today.slice(0,8)+'01';q.from=today.slice(0,8)+'01';}
    var transfer=document.getElementById('trTransferDate');if(transfer&&!transfer.value)transfer.value=today;
    if(q.from>q.to){trSetBatchStatusV30('กรุณาเลือกช่วงวันที่ Timestamp ให้ถูกต้อง','error');return;}
    var token=sessionStorage.getItem('sessionToken');if(!token){trSetBatchStatusV30('กรุณาเข้าสู่ระบบใหม่','error');return;}
    trInvalidateBatchV30();var seq=++trBatchSeqV30;trBatchBusyV30=true;trUpdateBatchButtonV30();
    trSetBatchStatusV30('กำลังค้นหาจาก Payroll.Timestamp และรวมยอดรายการรอโอน…');
    google.script.run.withSuccessHandler(function(res){
        if(seq!==trBatchSeqV30)return;trBatchBusyV30=false;
        if(!res||!res.success){trSetBatchStatusV30((res&&res.message)||'ค้นหารายการไม่สำเร็จ','error');trUpdateBatchButtonV30();return;}
        if(res.dateBasis!=='Timestamp'){
            trSetBatchStatusV30('ระบบฝั่งเซิร์ฟเวอร์ยังเป็นเวอร์ชันเก่า กรุณา Deploy GAS รุ่น Timestamp V31 ก่อนใช้งาน','error');
            trUpdateBatchButtonV30();return;
        }
        trBatchPreviewV30=Object.assign({},q,{count:Number(res.count||0),totalAmount:Number(res.totalAmount||0),
          missingTimestamp:Number(res.missingTimestamp||0),invalidRows:Number(res.invalidRows||0),invalidTransferDate:Number(res.invalidTransferDate||0),
          tooMany:!!res.tooMany,max:Number(res.max||200),maxTimestampDate:res.maxTimestampDate||'',previewHash:res.previewHash});
        trUpdateDepartmentsV30(res.departments);
        var count=document.getElementById('trBatchCountV30'),amount=document.getElementById('trBatchAmountV30');
        if(count)count.textContent=String(trBatchPreviewV30.count);
        if(amount)amount.textContent=trAmountV30(trBatchPreviewV30.totalAmount);
        var msg='พบรายการสถานะอนุมัติรอโอนที่ยังไม่มี TransferDate '+res.count+' รายการ • รวม '+trAmountV30(res.totalAmount)+' บาท';
        if(res.missingTimestamp)msg+=' • Timestamp ไม่ถูกต้อง/ว่าง '+res.missingTimestamp+' รายการ (ไม่รวม)';
        if(res.invalidRows)msg+=' • ข้อมูลรายการไม่ครบ '+res.invalidRows+' รายการ (ไม่รวม)';
        if(res.invalidTransferDate)msg+=' • มีค่า TransferDate เดิมที่อ่านวันที่ไม่ได้ '+res.invalidTransferDate+' รายการ (ต้องตรวจสอบแยก)';
        if(res.tooMany)msg+=' • เกิน '+res.max+' รายการ กรุณาลดช่วงวันที่หรือเลือกหน่วยงาน';
        trSetBatchStatusV30(msg,res.tooMany?'error':'default');trUpdateBatchButtonV30();
    }).withFailureHandler(function(error){
        if(seq!==trBatchSeqV30)return;trBatchBusyV30=false;
        trSetBatchStatusV30('ค้นหาไม่สำเร็จ: '+(error&&error.message||error),'error');trUpdateBatchButtonV30();
    }).getTransferBatchSummaryV30(token,q);
}
function submitTransferDate(){
    if(trBatchBusyV30||!trPreviewValidV30()||!trBatchPreviewV30)return;
    trUpdateBatchButtonV30();var button=document.getElementById('trTransferSave');if(!button||button.disabled)return;
    var q=trFilterValuesV30(),p=trBatchPreviewV30;
    var date=document.getElementById('trTransferDate').value;
    var confirmSchedule=!!document.getElementById('trTransferConfirmed')?.checked;
    if(!window.confirm('ยืนยันบันทึกวันที่กำหนดให้เงินเข้าบัญชีนักศึกษา '+date+'\nช่วงวันที่บันทึก Payroll (Timestamp) '+q.from+' ถึง '+q.to+'\n'+
        'รวม '+p.count+' รายการ • '+trAmountV30(p.totalAmount)+' บาท\nระบบจะบันทึกเฉพาะ TransferDate โดยสถานะยังคงเป็น “อนุมัติรอกองคลังโอนเงิน” เพื่อรอปิดบัญชีใน Account Settlement'))return;
    var token=sessionStorage.getItem('sessionToken');if(!token){trSetBatchStatusV30('กรุณาเข้าสู่ระบบใหม่','error');return;}
    trBatchBusyV30=true;trBatchSavingV30=true;trUpdateBatchButtonV30();
    trSetBatchStatusV30('กำลังตรวจสอบและบันทึกกำหนดวันโอน กรุณาอย่ากดซ้ำ…');
    google.script.run.withSuccessHandler(function(res){
        trBatchBusyV30=false;trBatchSavingV30=false;trInvalidateBatchV30();
        if(res&&res.success){
          trSetBatchStatusV30(res.message+' • เลขชุด '+res.batchId+(res.auditWarning?' • โปรดตรวจสอบประวัติการบันทึก':''),'success');
          if(typeof showAlert==='function')showAlert('บันทึกกำหนดวันโอนสำเร็จ '+res.updated+' รายการ (ยังไม่ปิดบัญชี)','success');
        }else trSetBatchStatusV30((res&&res.message)||'ผลการบันทึกไม่ชัดเจน กรุณาตรวจ Payroll ก่อนทำซ้ำ','error');
    }).withFailureHandler(function(error){
        trBatchBusyV30=false;trBatchSavingV30=false;trInvalidateBatchV30();
        trSetBatchStatusV30('ผลการบันทึกไม่ชัดเจน โปรดตรวจชีต Payroll และ PayrollTransferTimestampBatchAudit ก่อนกดซ้ำ: '+
          (error&&error.message||error),'error');
    }).saveTransferBatchV30(token,Object.assign({},q,{previewHash:p.previewHash,transferDate:date,confirmScheduledTransfer:confirmSchedule}));
}

// --- Setup Menu ---
setupNavClick('navCheckStudentPay', 'checkStudentPaySection', () => {
    // รีเซ็ตหน้าจอเมื่อกดเข้ามา
    document.getElementById('checkPayStudentId').value = '';
    const legacyResultArea = document.getElementById('checkPayResultArea');
    if (legacyResultArea) legacyResultArea.style.display = 'none';
    document.getElementById('cpNotFound').style.display = 'none';
    document.getElementById('checkPayMainContent').style.display = 'none';
    document.getElementById('checkPaySearchBox').style.display = 'block';
    onIndividualFiscalYearChange();
});

// BLOCK 2: ตัวแปรและการค้นหา
let studentPayHistoryCache = [];
let groupedPayHistory = {};

let individualFySearchSeq = 0;
function selectedIndividualFiscalYear() {
    const selector = document.getElementById('checkPayFiscalYear');
    return selector ? Number(selector.value) : 2570;
}
function onIndividualFiscalYearChange() {
    individualFySearchSeq++;
    studentPayHistoryCache = [];
    groupedPayHistory = {};
    const fiscalYear = selectedIndividualFiscalYear();
    const hint = document.getElementById('checkPayFiscalYearRange');
    if (hint) hint.textContent = fiscalYear === 2569 ? '1 ต.ค. 2568 – 30 ก.ย. 2569' : '1 ต.ค. 2569 – 30 ก.ย. 2570';
    const main = document.getElementById('checkPayMainContent');
    const notFound = document.getElementById('cpNotFound');
    const search = document.getElementById('checkPaySearchBox');
    if (main) main.style.display = 'none';
    if (notFound) notFound.style.display = 'none';
    if (search) search.style.display = 'block';
    const summary = document.getElementById('checkPaySummaryGrid');
    if (summary) summary.innerHTML = '';
}



function doSearchStudentPay() {
    const id = document.getElementById('checkPayStudentId').value.trim();
    const selectedYear = selectedIndividualFiscalYear();
    const requestSeq = ++individualFySearchSeq;
    if (!id) { showAlert('กรุณากรอกรหัสนักศึกษา', 'warning'); return; }
    
    showLoading();
    
    // 🛡️ ดึง Token จากระบบ
    const token = sessionStorage.getItem('sessionToken');
    
    google.script.run.withSuccessHandler(res => {
        if (requestSeq !== individualFySearchSeq || selectedYear !== selectedIndividualFiscalYear()) return;
        hideLoading();
        const notFoundMsg = document.getElementById('cpNotFound');
        const mainContent = document.getElementById('checkPayMainContent');
        const searchBox = document.getElementById('checkPaySearchBox');
        
        if (res.success) {
            const d = res.data;
            document.getElementById('cpName').textContent = d.name || '-';
            document.getElementById('cpId').textContent = d.studentId || id;
            document.getElementById('cpFaculty').textContent = d.faculty || '-';
            document.getElementById('cpTotalAmount').textContent = Number(d.totalAmount).toLocaleString();
            
            if (d.history && d.history.length > 0) {
                notFoundMsg.style.display = 'none';
                mainContent.style.display = 'block';
                searchBox.style.display = 'none';
                studentPayHistoryCache = d.history;
                groupDataByMonthAndAgency(d.history);
                backToCheckPaySummary();
            } else {
                mainContent.style.display = 'none';
                notFoundMsg.style.display = 'block';
                notFoundMsg.textContent = 'นักศึกษา ' + (d.name || id) + ' ยังไม่มีประวัติการเบิกจ่ายในปีงบประมาณ ' + selectedYear;
            }
        } else {
            // 🛠️ กรณี Error จาก Server (ไม่มีในระบบ หรือโดนเตะเรื่อง Token)
            mainContent.style.display = 'none';
            notFoundMsg.style.display = 'block';
            notFoundMsg.textContent = (res && res.message) || 'ไม่สามารถดึงข้อมูลได้';
        }
    }).withFailureHandler(err => {
        if (requestSeq !== individualFySearchSeq) return;
        hideLoading();
        showAlert(err.message, 'error');
    }).getStudentPaymentHistoryByFiscalYear(token, id, selectedYear); // 🛡️ แนบ Token
}
// --- แก้ไขใน <script> index.html ---

// 2. ฟังก์ชันจัดกลุ่มข้อมูล (Group Data) - ใช้ getVal แล้ว
function groupDataByMonthAndAgency(history) {
    groupedPayHistory = {}; 

    history.forEach(item => {
        // ใช้ getVal ดึงวันที่
        const dateRaw = getVal(item, ['WorkDate', 'workDate', 'date']);
        let dateObj = parseDateString(dateRaw);
        if (!dateObj) dateObj = new Date(); 

        const monthNames = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
        
        let y = dateObj.getFullYear();
        if (y < 2400) y += 543; // แปลง ค.ศ. -> พ.ศ.

        const monthKey = `${monthNames[dateObj.getMonth()]} ${y}`;
        const sortKey = (y * 100) + (dateObj.getMonth() + 1);

        // ใช้ getVal ดึงหน่วยงาน
        const agency = getVal(item, ['Department', 'department', 'jobAgency', 'Agency']) || 'ไม่ระบุหน่วยงาน';
        
        const key = `${monthKey}|${agency}`; 

        if (!groupedPayHistory[key]) {
            groupedPayHistory[key] = {
                month: monthKey,
                agency: agency,
                sortKey: sortKey,
                count: 0,
                total: 0,
                items: []
            };
        }

        groupedPayHistory[key].count++;
        
        // ใช้ getVal ดึงเงิน
        let amountVal = parseFloat(String(getVal(item, ['Amount', 'amount'])).replace(/,/g, '')) || 0;
        if (amountVal === 0) amountVal = 150;

        groupedPayHistory[key].total += amountVal;
        groupedPayHistory[key].items.push(item);
    });

    renderSummaryGrid();
}

// --- แก้ไขฟังก์ชันแสดงผล (เพิ่มการเรียงลำดับ) ---

function renderSummaryGrid() {
    const container = document.getElementById('checkPaySummaryGrid');
    container.innerHTML = '';

    // แปลง Object เป็น Array แล้วเรียงลำดับตาม SortKey (เดือนล่าสุดขึ้นก่อน)
    const sortedGroups = Object.keys(groupedPayHistory)
        .map(key => ({ key, ...groupedPayHistory[key] }))
        .sort((a, b) => b.sortKey - a.sortKey); // เรียงมากไปน้อย (ล่าสุดขึ้นก่อน)

    if (sortedGroups.length === 0) {
        container.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:#999;">ไม่พบประวัติการเบิกจ่าย</div>';
        return;
    }

    sortedGroups.forEach(group => {
        const card = document.createElement('div');
        card.style.cssText = "background: #fff; border: 1px solid #ddd; border-radius: 8px; padding: 15px; cursor: pointer; transition: all 0.2s; position: relative; overflow: hidden;";
        card.innerHTML = `
            <div style="position: absolute; top: 0; left: 0; width: 5px; height: 100%; background: #fb8c00;"></div>
            <div style="margin-left: 10px;">
                <div style="font-size: 14px; color: #888; font-weight: 500;">ประจำเดือน</div>
                <div style="font-size: 18px; font-weight: bold; color: #333;">${group.month}</div>
                <div style="border-top: 1px dashed #eee; margin: 10px 0; padding-top: 10px;">
                    <div style="font-size: 14px; color: #555;">
                        <i class="material-icons" style="font-size: 14px; vertical-align: middle;">business</i> ${group.agency}
                    </div>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 5px;">
                    <div style="font-size: 12px; background: #fff3e0; color: #e65100; padding: 2px 8px; border-radius: 10px;">${group.count} รายการ</div>
                    <div style="font-size: 16px; font-weight: bold; color: #2e7d32;">฿${group.total.toLocaleString()}</div>
                </div>
            </div>
        `;
        
        card.onmouseover = () => { card.style.transform = 'translateY(-3px)'; card.style.boxShadow = '0 5px 15px rgba(0,0,0,0.1)'; };
        card.onmouseout = () => { card.style.transform = 'translateY(0)'; card.style.boxShadow = 'none'; };
        card.onclick = () => showDetailView(group.key); // ใช้ key เดิมในการอ้างอิง

        container.appendChild(card);
    });
}

function renderSummaryGrid() {
    const container = document.getElementById('checkPaySummaryGrid');
    container.innerHTML = '';

    Object.keys(groupedPayHistory).forEach(key => {
        const group = groupedPayHistory[key];
        
        const card = document.createElement('div');
        card.style.cssText = "background: #fff; border: 1px solid #ddd; border-radius: 8px; padding: 15px; cursor: pointer; transition: all 0.2s; position: relative; overflow: hidden;";
        card.innerHTML = `
            <div style="position: absolute; top: 0; left: 0; width: 5px; height: 100%; background: #fb8c00;"></div>
            <div style="margin-left: 10px;">
                <div style="font-size: 14px; color: #888; font-weight: 500;">ประจำเดือน</div>
                <div style="font-size: 18px; font-weight: bold; color: #333;">${group.month}</div>
                <div style="border-top: 1px dashed #eee; margin: 10px 0; padding-top: 10px;">
                    <div style="font-size: 14px; color: #555;">
                        <i class="material-icons" style="font-size: 14px; vertical-align: middle;">business</i> ${group.agency}
                    </div>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 5px;">
                    <div style="font-size: 12px; background: #fff3e0; color: #e65100; padding: 2px 8px; border-radius: 10px;">${group.count} รายการ</div>
                    <div style="font-size: 16px; font-weight: bold; color: #2e7d32;">฿${group.total.toLocaleString()}</div>
                </div>
            </div>
        `;
        
        card.onmouseover = () => { card.style.transform = 'translateY(-3px)'; card.style.boxShadow = '0 5px 15px rgba(0,0,0,0.1)'; };
        card.onmouseout = () => { card.style.transform = 'translateY(0)'; card.style.boxShadow = 'none'; };
        card.onclick = () => showDetailView(key);

        container.appendChild(card);
    });
}
// 4. ฟังก์ชันแสดงรายละเอียดในตาราง (Detail Table)
function showDetailView(groupKey) {
    const group = groupedPayHistory[groupKey];
    if (!group) return;

    document.getElementById('checkPaySummaryView').style.display = 'none';
    document.getElementById('checkPayDetailView').style.display = 'block';

    document.getElementById('detailHeaderTitle').textContent = `${group.month} - ${group.agency}`;
    document.getElementById('detailHeaderSubtitle').textContent = `รวมทั้งหมด ${group.count} รายการ | ยอดสุทธิ ${group.total.toLocaleString()} บาท`;

    // --- สร้างหัวตารางใหม่ (เพิ่มคอลัมน์ช่วงเวลา) ---
    const tableContainer = document.querySelector('#checkPayDetailView .table-container table thead');
    if(tableContainer) {
        tableContainer.innerHTML = `
            <tr style="background: #fff8e1;">
                <th style="width: 20%;">วันที่ทำงาน</th>
                <th style="width: 15%; text-align: center;">ช่วงเวลา</th> 
                <th>ชื่องาน / รายการ</th>
                <th style="width: 20%; text-align: right;">จำนวนเงิน</th>
                <th style="width: 20%; text-align: center;">สถานะ</th>
            </tr>
        `;
    }

    const tbody = document.getElementById('checkPayTableBody');
    tbody.innerHTML = '';

    // เรียงตามวันที่ (ล่าสุดขึ้นก่อน)
    group.items.sort((a, b) => {
        const da = parseDateString(getVal(a, ['WorkDate', 'date']));
        const db = parseDateString(getVal(b, ['WorkDate', 'date']));
        return db - da; 
    });

    group.items.forEach(item => {
        const tr = document.createElement('tr');
        
        // ดึงค่าต่างๆ อย่างปลอดภัย
        const workDate = getVal(item, ['WorkDate', 'workDate', 'date']);
        
        // ** ดึงช่วงเวลา (Session) **
        let session = getVal(item, ['Session', 'session', 'timeSlot']) || '-';
        
        // แปลงคำให้อ่านง่าย (ถ้าข้อมูลในฐานข้อมูลเป็นภาษาอังกฤษ)
        const sLower = String(session).toLowerCase();
        if(sLower === 'morning') session = 'เช้า';
        else if(sLower === 'afternoon') session = 'บ่าย';
        else if(sLower === 'evening') session = 'เย็น';
        else if(sLower === 'full' || sLower === 'เต็มวัน') session = 'เต็มวัน';

        const jobTitle = getVal(item, ['JobTitle', 'jobTitle', 'title', 'details']) || '-';
        const statusRaw = getVal(item, ['Status', 'status']);
        
        // คำนวณเงินรายบรรทัด (0=150)
        let amount = parseFloat(String(getVal(item, ['Amount', 'amount'])).replace(/,/g, '')) || 0;
        if (amount === 0) amount = 150;

        // แปลงสถานะเป็นภาษาไทยและใส่สี
        let statusText = statusRaw;
        let badgeStyle = "background:#eee; color:#555;";

        if (statusText === 'Approved' || statusText.includes('อนุมัติ')) {
            statusText = 'อนุมัติแล้ว';
            badgeStyle = "background:#e8f5e9; color:#2e7d32;"; 
        } else if (statusText === 'Pending' || statusText.includes('รอ')) {
            statusText = 'รอตรวจสอบ';
            badgeStyle = "background:#fff3e0; color:#ef6c00;";
        } else if (statusText === 'Submitted') {
            statusText = 'รอหน่วยงานตรวจสอบ';
            badgeStyle = "background:#e3f2fd; color:#1976D2;";
        } else if (statusText.includes('โอนเงินสำเร็จ') || statusText.includes('Paid')) {
            statusText = 'โอนเงินสำเร็จ';
            badgeStyle = "background:#e8f5e9; color:#0d47a1; border:1px solid #0d47a1;";
        }

        let statusBadge = `<span class="vf-badge" style="${badgeStyle}">${statusText}</span>`;

        tr.innerHTML = `
            <td>${workDate}</td>
            <td style="text-align: center; color: #555;">${session}</td> <td>${jobTitle}</td>
            <td style="text-align: right; font-weight: bold;">${amount.toLocaleString()}</td>
            <td style="text-align: center;">${statusBadge}</td>
        `;
        tbody.appendChild(tr);
    });
}

function backToCheckPaySummary() {
    document.getElementById('checkPayDetailView').style.display = 'none';
    document.getElementById('checkPaySummaryView').style.display = 'block';
}

function resetCheckPaySearch() {
    document.getElementById('checkPayStudentId').value = '';
    document.getElementById('checkPaySearchBox').style.display = 'block';
    document.getElementById('checkPayMainContent').style.display = 'none';
    document.getElementById('cpNotFound').style.display = 'none';
}

// Fiscal enrollment report: isolated state; no calls until admin opens this menu.
(function(){
  'use strict';
  const byId = id => document.getElementById(id);
  const section = byId('fiscalUnregisteredSection');
  if (!section || section.dataset.fuReady) return;
  section.dataset.fuReady = '1';
  const year = byId('fuYear'), faculty = byId('fuFaculty'), search = byId('fuSearch');
  const tbody = byId('fuRows'), status = byId('fuStatus'), warning = byId('fuWarning');
  const refresh = byId('fuRefresh'), prev = byId('fuPrev'), next = byId('fuNext');
  const countIds = ['fuEligible','fuRegistered','fuUnregistered'];
  let serial = 0, items = [], page = 0, ready = false;
  const pageSize = 50;
  const token = () => sessionStorage.getItem('sessionToken') || '';
  const allowed = () => typeof currentUser !== 'undefined' && currentUser && String(currentUser.role).toLowerCase()==='admin' && !!token() && section.classList.contains('active');
  const number = n => Number(n).toLocaleString('th-TH');
  function option(select,value,label){const el=document.createElement('option');el.value=String(value);el.textContent=label;select.appendChild(el);}
  function clearData(){items=[];page=0;ready=false;tbody.textContent='';warning.textContent='';countIds.forEach(id=>byId(id).textContent='–');faculty.textContent='';option(faculty,'','ทุกคณะ');search.value='';faculty.disabled=search.disabled=prev.disabled=next.disabled=true;byId('fuPageInfo').textContent='–';}
  function render(){
    tbody.textContent='';
    if(!ready || !allowed())return;
    const query=search.value.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
    const filtered=items.filter(x=>(!faculty.value||x.faculty===faculty.value)&&(!query||(x.studentId+' '+x.fullName).normalize('NFKC').toLowerCase().replace(/\s+/g,'').includes(query)));
    const pages=Math.max(1,Math.ceil(filtered.length/pageSize));page=Math.max(0,Math.min(page,pages-1));
    const fragment=document.createDocumentFragment();
    filtered.slice(page*pageSize,(page+1)*pageSize).forEach((x,i)=>{
      const row=document.createElement('tr');
      [number(page*pageSize+i+1),x.studentId,x.fullName,x.faculty,x.agency,'ยังไม่ลงทะเบียน'].forEach((v,j)=>{const cell=document.createElement('td');cell.textContent=v;if(j===5){cell.style.color='#9a4b12';cell.style.whiteSpace='nowrap';}row.appendChild(cell);});
      fragment.appendChild(row);
    });
    if(!filtered.length){const row=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=6;cell.textContent='ไม่พบรายการที่ตรงกับเงื่อนไข';cell.style.textAlign='center';row.appendChild(cell);fragment.appendChild(row);}
    tbody.appendChild(fragment);
    byId('fuPageInfo').textContent='พบ '+number(filtered.length)+' รายการ • หน้า '+number(page+1)+' / '+number(pages);
    prev.disabled=page===0;next.disabled=page>=pages-1;
  }
  function load(){
    const request=++serial, session=token(), selected=year.value;clearData();
    if(!allowed()){status.textContent='เมนูนี้สำหรับผู้ดูแลระบบเท่านั้น';return;}
    refresh.disabled=true;year.disabled=true;status.textContent='กำลังตรวจสอบข้อมูลการลงทะเบียน…';
    const valid=()=>request===serial&&token()===session&&allowed();
    const fail=e=>{if(!valid())return;refresh.disabled=false;year.disabled=!year.value;status.textContent='ไม่สามารถโหลดข้อมูล: '+String(e&&e.message||e||'กรุณาลองใหม่');};
    google.script.run.withSuccessHandler(res=>{
      if(!valid())return;
      if(!res||res.success!==true||!Array.isArray(res.items)){fail(res&&res.message||'ข้อมูลตอบกลับไม่ถูกต้อง');return;}
      year.textContent='';res.years.forEach(y=>option(year,y,'พ.ศ. '+y+(y===res.activeYear?' (ปีปัจจุบัน)':'')));year.value=String(res.year);
      year.disabled=refresh.disabled=false;
      countIds.forEach((id,i)=>byId(id).textContent=res.rosterCount?number([res.eligible,res.registered,res.unregistered][i]):'–');
      const notices=[];
      if(!res.rosterCount)notices.push('ไม่พบรายชื่อที่ระบุปีนี้ในฐานข้อมูล จึงสรุปสถานะไม่ได้');
      if(res.excludedStatus)notices.push('ไม่นับผู้ไม่มีสิทธิ์ '+number(res.excludedStatus)+' คน');
      if(res.duplicateIds)notices.push('แยกรหัสซ้ำในรายชื่อ '+number(res.duplicateIds)+' รหัสไว้ตรวจสอบ');
      if(res.missingId)notices.push('มีแถวไม่ระบุรหัสในปีนี้ '+number(res.missingId)+' แถว');
      if(res.untagged)notices.push('ทั้งฐานข้อมูลมี '+number(res.untagged)+' แถวที่ไม่ระบุปีถูกต้อง (ไม่นำมานับ)');
      warning.textContent=notices.join(' • ');
      status.textContent='ปีงบประมาณ '+res.year+' • '+(res.rosterCount?'ตรวจสอบข้อมูลเรียบร้อย':'ไม่พบฐานรายชื่อของปีที่เลือก');
      items=res.items;ready=true;
      Array.from(new Set(items.map(x=>x.faculty))).sort((a,b)=>a.localeCompare(b,'th')).forEach(x=>option(faculty,x,x));
      faculty.disabled=search.disabled=false;render();
    }).withFailureHandler(fail).getFiscalUnregisteredStudents(session,selected||null);
  }
  setupNavClick('navFiscalUnregistered','fiscalUnregisteredSection',load);
  year.addEventListener('change',load);refresh.addEventListener('click',load);
  faculty.addEventListener('change',()=>{page=0;render();});search.addEventListener('input',()=>{page=0;render();});
  prev.addEventListener('click',()=>{page--;render();});next.addEventListener('click',()=>{page++;render();});
  // Purge report data on navigation away, including logout on GAS without reload.
  new MutationObserver(()=>{if(!section.classList.contains('active')){serial++;clearData();year.textContent='';option(year,'','ปีปัจจุบัน');year.disabled=true;refresh.disabled=false;status.textContent='กรุณาเลือกเมนูเพื่อโหลดข้อมูล';}}).observe(section,{attributes:true,attributeFilter:['class']});
})();
