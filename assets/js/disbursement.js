// --- Setup Navigation for New Menus ---
    setupNavClick('navReportDisbursed', 'reportDisbursedSection', () => loadDisbursedReport());
    setupNavClick('navStudentFinance', 'studentFinanceSection', () => loadStudentFinance());

// --- Helper: Download CSV (แก้ไขภาษาต่างดาว) ---
function exportTableToCSV(tableId, filename) {
    let csv = [];
    const rows = document.querySelectorAll(`#${tableId} tr`);
    
    for (let i = 0; i < rows.length; i++) {
        let row = [], cols = rows[i].querySelectorAll("td, th");
        
        for (let j = 0; j < cols.length; j++) {
            // ดึงข้อความและตัดช่องว่างหัวท้าย พร้อมใส่เครื่องหมายคำพูดครอบเพื่อป้องกัน error กรณีมี comma ในข้อความ
            let data = cols[j].innerText.replace(/(\r\n|\n|\r)/gm, "").trim();
            row.push('"' + data.replace(/"/g, '""') + '"'); 
        }
        csv.push(row.join(","));
    }

    // *** จุดสำคัญที่แก้: เพิ่ม \uFEFF เพื่อบอกว่าเป็น UTF-8 (แก้ภาษาไทยเพี้ยน) ***
    const csvFile = new Blob(["\uFEFF" + csv.join("\n")], { type: "text/csv;charset=utf-8;" });
    
    const downloadLink = document.createElement("a");
    downloadLink.download = filename;
    
    // สร้าง Link สำหรับดาวน์โหลด
    if (window.navigator.msSaveOrOpenBlob) {
        // สำหรับ IE
        window.navigator.msSaveOrOpenBlob(csvFile, filename);
    } else {
        // สำหรับ Browser ทั่วไป
        downloadLink.href = window.URL.createObjectURL(csvFile);
        downloadLink.style.display = "none";
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink); // ลบ Link ทิ้งเมื่อกดแล้ว
    }
}

// Payroll Approval Workflow V20: scoped to #reportDisbursedSection; retained legacy interface styling.
var paState_={year:'',years:[],items:[],canApprove:false,tab:'pending',dept:'',search:'',group:null,selected:new Set(),request:0};
var PA_LABELS_={pending:'รอตรวจสอบข้อมูล',approved:'อนุมัติรอกองคลังโอนเงิน',transferred:'โอนเงินสำเร็จ',all:'ทุกรายการ'};
function paText_(value){return value==null?'':String(value);}
function paMoney_(value){return (Number(value)||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});}
function paEl_(id){return document.getElementById(id);}
function paClear_(el){if(el)el.replaceChildren();}
// V21: repair the payroll approval section when HTML is from an older deployment.
// This template contains only the trusted markup used by the V20 module, never sheet data.
var PA_APPROVAL_TEMPLATE_V21_ = "\n<style>\n#reportDisbursedSection .pa-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}\n#reportDisbursedSection .pa-filters{display:grid;grid-template-columns:150px minmax(140px,1fr) minmax(180px,1.3fr);gap:10px;margin:18px 0}\n#reportDisbursedSection .pa-filters label{display:block;font-size:12px;color:#526072;margin-bottom:5px;font-weight:600}\n#reportDisbursedSection .pa-filters select,#reportDisbursedSection .pa-filters input{box-sizing:border-box;width:100%;height:38px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#1f2937;font:inherit}\n#reportDisbursedSection .pa-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0 15px}\n#reportDisbursedSection .pa-summary>div{padding:14px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:7px}\n#reportDisbursedSection .pa-summary strong{display:block;font-size:22px;color:#0d47a1;margin-top:6px}\n#reportDisbursedSection .pa-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}\n#reportDisbursedSection .pa-tabs button{border-radius:6px;padding:9px 12px;border:1px solid #d1d5db;background:#fff;color:#334155;cursor:pointer;font:inherit}\n#reportDisbursedSection .pa-tabs button[aria-selected=\"true\"]{background:#0d47a1;color:#fff;border-color:#0d47a1}\n#reportDisbursedSection .pa-toolbar{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}\n#reportDisbursedSection .pa-subtle{font-size:12px;color:#64748b}\n#reportDisbursedSection .pa-cell-name{font-weight:600}\n#reportDisbursedSection .pa-cell-sub{display:block;color:#64748b;font-size:12px;margin-top:3px}\n#reportDisbursedSection .pa-status{font-size:12px;border-radius:5px;padding:4px 7px;display:inline-block;white-space:nowrap;background:#e2e8f0;color:#334155}\n#reportDisbursedSection .pa-status.pending{background:#fff3d6;color:#854d0e}\n#reportDisbursedSection .pa-status.approved{background:#dcfce7;color:#166534}\n#reportDisbursedSection .pa-status.transferred{background:#dbeafe;color:#1d4ed8}\n#reportDisbursedSection .pa-actions button{white-space:nowrap}\n#reportDisbursedSection #disbursedMasterTable th,#reportDisbursedSection #disbursedDetailTable th{white-space:nowrap}\n@media(max-width:720px){#reportDisbursedSection .pa-filters{grid-template-columns:1fr}#reportDisbursedSection .pa-summary{grid-template-columns:1fr}#reportDisbursedSection .pa-summary>div{padding:9px}#reportDisbursedSection .pa-summary strong{font-size:18px}}\n</style>\n<div id=\"disbursedMasterView\" class=\"card\">\n  <div class=\"pa-bar\">\n    <div><h2><i class=\"material-icons\" style=\"vertical-align:bottom\">fact_check</i> อนุมัติการเบิกจ่ายค่าตอบแทนการจ้างงานระหว่างเรียน</h2><div class=\"pa-subtle\">ตรวจสอบรายการจาก Payroll ตามปีงบประมาณ แยกรายหน่วยงานและงาน ก่อนอนุมัติ</div></div>\n    <div class=\"pa-bar\"><button class=\"btn btn-secondary\" type=\"button\" onclick=\"loadDisbursedReport()\"><i class=\"material-icons\" style=\"font-size:17px;vertical-align:middle\">refresh</i> รีเฟรช</button><button class=\"btn btn-success\" id=\"downloadAllDisbursedBtn\" type=\"button\" onclick=\"paExportSummary()\"><i class=\"material-icons\" style=\"font-size:17px;vertical-align:middle\">download</i> CSV</button></div>\n  </div>\n  <div class=\"pa-filters\">\n    <div><label for=\"paFiscalYear\">ปีงบประมาณ</label><select id=\"paFiscalYear\" onchange=\"paChangeFiscalYear(this.value)\" aria-label=\"เลือกปีงบประมาณ\"></select></div>\n    <div><label for=\"paDepartment\">หน่วยงาน</label><select id=\"paDepartment\" onchange=\"paChangeDepartment(this.value)\"><option value=\"\">ทุกหน่วยงาน</option></select></div>\n    <div><label for=\"paSearch\">ค้นหาชื่องาน / ชื่อนักศึกษา / รหัส</label><input id=\"paSearch\" type=\"search\" autocomplete=\"off\" placeholder=\"ค้นหาภายในปีงบประมาณนี้\" oninput=\"paChangeSearch(this.value)\"></div>\n  </div>\n  <div class=\"pa-summary\" aria-label=\"สรุปสถานะรายการเบิกจ่าย\">\n    <div>รอตรวจสอบและอนุมัติ <strong id=\"paPendingCount\">0 รายการ</strong><span class=\"pa-subtle\" id=\"paPendingAmount\">0.00 บาท</span></div>\n    <div>อนุมัติรอกองคลังโอน <strong id=\"paApprovedCount\">0 รายการ</strong><span class=\"pa-subtle\" id=\"paApprovedAmount\">0.00 บาท</span></div>\n    <div>โอนเงินสำเร็จ <strong id=\"paTransferredCount\">0 รายการ</strong><span class=\"pa-subtle\" id=\"paTransferredAmount\">0.00 บาท</span></div>\n  </div>\n  <div class=\"pa-tabs\" role=\"tablist\" aria-label=\"แยกสถานะรายการเบิกจ่าย\">\n    <button type=\"button\" role=\"tab\" aria-selected=\"true\" data-pa-tab=\"pending\" onclick=\"paSetStatus('pending')\">1. รอตรวจสอบ</button>\n    <button type=\"button\" role=\"tab\" aria-selected=\"false\" data-pa-tab=\"approved\" onclick=\"paSetStatus('approved')\">2. อนุมัติแล้ว / รอโอน</button>\n    <button type=\"button\" role=\"tab\" aria-selected=\"false\" data-pa-tab=\"transferred\" onclick=\"paSetStatus('transferred')\">3. โอนสำเร็จ</button>\n    <button type=\"button\" role=\"tab\" aria-selected=\"false\" data-pa-tab=\"all\" onclick=\"paSetStatus('all')\">ทุกรายการ</button>\n  </div>\n  <div class=\"pa-toolbar\"><strong id=\"paMasterHeading\">งานที่รอตรวจสอบ</strong><span class=\"pa-subtle\" id=\"paMasterCount\"></span></div>\n  <div class=\"table-container\"><table class=\"clean-table\" id=\"disbursedMasterTable\"><thead><tr><th>หน่วยงาน / งาน</th><th style=\"text-align:center\">จำนวนรายการ</th><th style=\"text-align:center\">รอตรวจสอบ</th><th style=\"text-align:center\">อนุมัติรอโอน</th><th style=\"text-align:right\">ยอดเงิน (บาท)</th><th style=\"text-align:center\">รายละเอียด</th></tr></thead><tbody></tbody></table></div>\n  <p id=\"noDisbursedMasterData\" style=\"text-align:center;color:#64748b;display:none;margin:24px 0\">ไม่พบรายการในปีงบประมาณและสถานะที่เลือก</p>\n  <p class=\"pa-subtle\">จำนวนรายการเป็นจำนวนแถวการเบิกจ่าย ไม่ใช่จำนวนนักศึกษาไม่ซ้ำ • ยอดเงินมาจากคอลัมน์ Amount ใน Payroll</p>\n</div>\n<div id=\"disbursedDetailView\" class=\"card\" style=\"display:none\">\n  <div class=\"pa-bar\"><div class=\"pa-bar\"><button type=\"button\" class=\"btn btn-secondary\" onclick=\"backToDisbursedMaster()\"><i class=\"material-icons\" style=\"font-size:17px;vertical-align:middle\">arrow_back</i> กลับไปเลือกงาน</button><div><h3 id=\"detailDisbursedTitle\" style=\"margin:0\">รายละเอียดรายการเบิกจ่าย</h3><small id=\"detailDisbursedAgency\" class=\"pa-subtle\"></small></div></div><button class=\"btn btn-success\" type=\"button\" onclick=\"paExportDetail()\"><i class=\"material-icons\" style=\"font-size:17px;vertical-align:middle\">download</i> CSV</button></div>\n  <div class=\"pa-toolbar\"><div class=\"pa-subtle\" id=\"paDetailSummary\"></div><div class=\"pa-bar\"><label for=\"searchDisbursedInput\" class=\"pa-subtle\">ค้นหาในงาน</label><input id=\"searchDisbursedInput\" type=\"search\" placeholder=\"ชื่อ / รหัส / วันที่ / ช่วงเวลา\" oninput=\"paRenderDetail()\" style=\"border:1px solid #cbd5e1;border-radius:6px;padding:8px;min-width:195px\"></div></div>\n  <div class=\"table-container\"><table class=\"clean-table\" id=\"disbursedDetailTable\"><thead><tr><th style=\"width:35px\" id=\"paCheckboxHeader\"><input type=\"checkbox\" id=\"paCheckAll\" aria-label=\"เลือกทุกรายการที่รออนุมัติ\" onchange=\"paToggleAll(this.checked)\"></th><th>นักศึกษา</th><th>วันที่ / ช่วงเวลา</th><th>จำนวนเงิน</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody></tbody></table></div>\n  <p id=\"noDisbursedDetailData\" style=\"text-align:center;color:#64748b;display:none;margin:24px\">ไม่พบรายการที่ตรงกับการค้นหา</p>\n  <div class=\"pa-toolbar\"><span class=\"pa-subtle\" id=\"paSelectedCount\">เลือก 0 รายการ</span><button class=\"btn btn-primary\" id=\"paApproveSelected\" type=\"button\" onclick=\"paApproveSelection()\"><i class=\"material-icons\" style=\"font-size:17px;vertical-align:middle\">check_circle</i> อนุมัติรายการที่เลือก</button></div>\n  <p class=\"pa-subtle\">การอนุมัติเปลี่ยนสถานะจาก “รอตรวจสอบข้อมูล” เป็น “อนุมัติรอกองคลังโอนเงิน” เท่านั้น ไม่ใช่การยืนยันโอนเงินสำเร็จ</p>\n</div>\n";
var PA_REQUIRED_IDS_V21_ = ["paFiscalYear", "paDepartment", "paSearch", "paPendingCount", "paPendingAmount", "paApprovedCount", "paApprovedAmount", "paTransferredCount", "paTransferredAmount", "paMasterHeading", "paMasterCount", "disbursedMasterTable", "noDisbursedMasterData", "disbursedDetailView", "detailDisbursedTitle", "detailDisbursedAgency", "paDetailSummary", "searchDisbursedInput", "paCheckboxHeader", "paCheckAll", "disbursedDetailTable", "noDisbursedDetailData", "paSelectedCount", "paApproveSelected"];
function paEnsureLayout_(){
  var root=paEl_('reportDisbursedSection');
  if(!root)return false;
  var missing=PA_REQUIRED_IDS_V21_.filter(function(id){return !root.querySelector('[id="'+id+'"]');});
  if(!missing.length)return true;
  console.warn('[Payroll approval] Incompatible page markup; restoring approval panel:',missing);
  root.innerHTML=PA_APPROVAL_TEMPLATE_V21_;
  var remaining=PA_REQUIRED_IDS_V21_.filter(function(id){return !root.querySelector('[id="'+id+'"]');});
  if(remaining.length){
    showAlert('ไม่สามารถแสดงหน้ารายการเบิกจ่ายได้ กรุณาติดตั้งหน้า AppShell/Body และไฟล์ JavaScript เป็นเวอร์ชันเดียวกัน (ขาด: '+remaining.join(', ')+')','error');
    return false;
  }
  return true;
}

function paCell_(row,text,cls){var c=row.insertCell();c.textContent=paText_(text);if(cls)c.className=cls;return c;}
function paButton_(label,kind,onclick){var b=document.createElement('button');b.type='button';b.className='btn '+(kind||'btn-info');b.textContent=label;b.addEventListener('click',onclick);return b;}
function paStatus_(value){if(value===PA_LABELS_.pending)return 'pending';if(value===PA_LABELS_.approved)return 'approved';if(value===PA_LABELS_.transferred)return 'transferred';return 'other';}
function paCurrentYear_(){var d=new Date(),pieces=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit'}).formatToParts(d);var y=Number(pieces.find(x=>x.type==='year').value),m=Number(pieces.find(x=>x.type==='month').value);return String(y+543+(m>=10?1:0));}
function paYearChanged_(value){paState_.year=value;paState_.dept='';paState_.search='';paState_.group=null;paState_.selected.clear();loadDisbursedReport();}
function paChangeFiscalYear(value){paYearChanged_(value);}
function paChangeDepartment(value){paState_.dept=value;paState_.group=null;paState_.selected.clear();paRenderMaster();}
function paChangeSearch(value){paState_.search=paText_(value).trim().toLowerCase();paRenderMaster();}
function paSetStatus(tab){if(!PA_LABELS_[tab])return;paState_.tab=tab;paState_.group=null;paState_.selected.clear();paRenderMaster();}
function paMatchStatus_(item){return paState_.tab==='all'||paStatus_(item.status)===paState_.tab;}
function paVisible_(){return paState_.items.filter(function(item){
  if(!paMatchStatus_(item))return false;
  if(paState_.dept&&item.department!==paState_.dept)return false;
  var q=paState_.search;if(!q)return true;
  return [item.department,item.jobTitle,item.studentName,item.studentId,item.workDate,item.session].join(' ').toLowerCase().includes(q);
});}
function paTotals_(items,kind){return items.filter(x=>paStatus_(x.status)===kind).reduce((a,x)=>({count:a.count+1,amount:a.amount+(Number(x.amount)||0)}),{count:0,amount:0});}
function paRenderToolbar_(){
  ['pending','approved','transferred','all'].forEach(function(v){var b=document.querySelector('[data-pa-tab="'+v+'"]');if(b)b.setAttribute('aria-selected',String(v===paState_.tab));});
  var fy=paEl_('paFiscalYear');if(fy){paClear_(fy);paState_.years.forEach(function(y){var o=new Option(y==='unknown'?'ไม่ระบุปีงบประมาณ':y,y);fy.add(o);});fy.value=paState_.year;}
  var dep=paEl_('paDepartment');if(dep){paClear_(dep);dep.add(new Option('ทุกหน่วยงาน',''));[...new Set(["กองพัฒนานักศึกษา",...paState_.items.map(x=>x.department||'ไม่ระบุหน่วยงาน')])].sort((a,b)=>a.localeCompare(b,'th')).forEach(function(d){dep.add(new Option(d,d));});dep.value=paState_.dept;}
  var search=paEl_('paSearch');if(search&&search.value!==paState_.search)search.value=paState_.search;
  var filtered=paState_.items.filter(x=>!paState_.dept||x.department===paState_.dept);
  ['pending','approved','transferred'].forEach(function(k){var t=paTotals_(filtered,k);paEl_('pa'+k[0].toUpperCase()+k.slice(1)+'Count').textContent=t.count.toLocaleString('th-TH')+' รายการ';paEl_('pa'+k[0].toUpperCase()+k.slice(1)+'Amount').textContent=paMoney_(t.amount)+' บาท';});
  var display=document.querySelector('#reportDisbursedSection #disbursedMasterView'),detail=paEl_('disbursedDetailView');if(display)display.style.display=paState_.group?'none':'block';if(detail)detail.style.display=paState_.group?'block':'none';
}
function loadDisbursedReport(){
  if(!paEl_('reportDisbursedSection'))return Promise.resolve(false);
  if(!paEnsureLayout_())return Promise.resolve(false);
  var token=sessionStorage.getItem('sessionToken');
  if(!token){showAlert('กรุณาเข้าสู่ระบบใหม่','error');return Promise.resolve(false);}
  if(!paState_.year)paState_.year=paCurrentYear_();
  var request=++paState_.request;
  showLoading();
  return new Promise(function(resolve){
    google.script.run.withSuccessHandler(function(res){
      if(request!==paState_.request){resolve(false);return;}
      hideLoading();
      if(!res||!res.success){showAlert(res&&res.message||'ไม่สามารถดึงรายการ Payroll ได้','error');resolve(false);return;}
      paState_.items=Array.isArray(res.items)?res.items:[];paState_.years=Array.isArray(res.years)?res.years:[paState_.year];paState_.canApprove=!!res.canApprove;
      paState_.group=null;paState_.selected.clear();paRenderMaster();
      resolve(true);
    }).withFailureHandler(function(err){
      if(request!==paState_.request){resolve(false);return;}
      hideLoading();showAlert('โหลดรายการเบิกจ่ายไม่สำเร็จ: '+(err&&err.message||err),'error');resolve(false);
    }).getPayrollApprovalQueue(token,paState_.year);
  });
}
function paRenderMaster(){
  if(!paEnsureLayout_())return;
  paRenderToolbar_();
  var list=paVisible_(),tbody=paEl_('disbursedMasterTable')?.tBodies[0];paClear_(tbody);
  var groups=new Map();list.forEach(function(item){var dept=item.department||'ไม่ระบุหน่วยงาน',job=item.jobTitle||'ไม่ระบุชื่องาน',key=JSON.stringify([dept,job]);if(!groups.has(key))groups.set(key,{key,dept,job,items:[],amount:0,pending:0,approved:0});var g=groups.get(key);g.items.push(item);g.amount+=(Number(item.amount)||0);if(paStatus_(item.status)==='pending')g.pending++;if(paStatus_(item.status)==='approved')g.approved++;});
  paEl_('paMasterHeading').textContent=paState_.tab==='all'?'รายการเบิกจ่ายทุกสถานะ':'รายการ: '+PA_LABELS_[paState_.tab];
  paEl_('paMasterCount').textContent=groups.size+' งาน • '+list.length+' รายการ';
  [...groups.values()].sort((a,b)=>a.dept.localeCompare(b.dept,'th')||a.job.localeCompare(b.job,'th')).forEach(function(group){
    var r=tbody.insertRow(),first=r.insertCell(),name=document.createElement('div');name.className='pa-cell-name';name.textContent=group.dept;first.appendChild(name);
    var sub=document.createElement('span');sub.className='pa-cell-sub';sub.textContent=group.job;first.appendChild(sub);
    paCell_(r,group.items.length,'text-center');paCell_(r,group.pending,'text-center');paCell_(r,group.approved,'text-center');paCell_(r,paMoney_(group.amount),'text-right');
    var action=r.insertCell();action.className='pa-actions text-center';action.appendChild(paButton_('ดูรายการ','btn-info',function(){openDisbursedDetail(group.key,group.dept,group.items);}));
  });
  paEl_('noDisbursedMasterData').style.display=groups.size?'none':'block';
}
function openDisbursedDetail(groupKey,agency,items){
  var decoded;try{decoded=JSON.parse(groupKey);}catch(_){decoded=[agency,'ไม่ระบุชื่องาน'];}
  paState_.group={key:groupKey,items:items,department:decoded[0],jobTitle:decoded[1]};paState_.selected.clear();
  paEl_('detailDisbursedTitle').textContent=decoded[1];paEl_('detailDisbursedAgency').textContent=decoded[0]+' • ปีงบประมาณ '+(paState_.year==='unknown'?'ไม่ระบุ':paState_.year);
  paEl_('searchDisbursedInput').value='';paRenderToolbar_();paRenderDetail();
}
function paDetailVisible_(){var g=paState_.group;if(!g)return [];var query=paText_(paEl_('searchDisbursedInput')?.value).trim().toLowerCase();return g.items.filter(x=>!query||[x.studentName,x.studentId,x.workDate,x.session,x.registrationId].join(' ').toLowerCase().includes(query));}
function paRenderDetail(){
  if(!paState_.group||!paEnsureLayout_())return;
  var list=paDetailVisible_(),tbody=paEl_('disbursedDetailTable')?.tBodies[0];paClear_(tbody);
  var pending=list.filter(x=>paStatus_(x.status)==='pending'),showApprove=paState_.canApprove&&pending.length>0;
  paEl_('paCheckboxHeader').style.display=paState_.canApprove?'':'none';
  var approveBtn=paEl_('paApproveSelected');approveBtn.style.display=paState_.canApprove?'':'none';
  paEl_('paDetailSummary').textContent=list.length+' รายการ • รวม '+paMoney_(list.reduce((s,x)=>s+(Number(x.amount)||0),0))+' บาท';
  list.forEach(function(item){
    var r=tbody.insertRow();var cell=r.insertCell();if(!paState_.canApprove)cell.style.display='none';
    if(paStatus_(item.status)==='pending'&&paState_.canApprove){var check=document.createElement('input');check.type='checkbox';check.checked=paState_.selected.has(item.rowKey);check.setAttribute('aria-label','เลือกรายการ '+item.studentName+' '+item.workDate);check.addEventListener('change',function(){if(check.checked)paState_.selected.add(item.rowKey);else paState_.selected.delete(item.rowKey);paRenderSelection_();});cell.appendChild(check);}
    var s=r.insertCell(),name=document.createElement('div');name.className='pa-cell-name';name.textContent=item.studentName||'–';s.appendChild(name);var code=document.createElement('span');code.className='pa-cell-sub';code.textContent=item.studentId||'-';s.appendChild(code);
    var when=r.insertCell();when.textContent=item.workDate||'-';var sess=document.createElement('span');sess.className='pa-cell-sub';sess.textContent=item.session||'ไม่ระบุช่วงเวลา';when.appendChild(sess);
    paCell_(r,paMoney_(item.amount),'text-right');var state=r.insertCell(),tag=document.createElement('span');tag.className='pa-status '+paStatus_(item.status);tag.textContent=item.status||'ไม่ระบุสถานะ';state.appendChild(tag);
    var act=r.insertCell();if(paState_.canApprove&&paStatus_(item.status)==='pending')act.appendChild(paButton_('อนุมัติ','btn-primary',function(){paConfirmApproval_([item]);}));else act.textContent='—';
  });
  paEl_('noDisbursedDetailData').style.display=list.length?'none':'block';
  var checkAll=paEl_('paCheckAll');checkAll.disabled=!showApprove;checkAll.style.display=paState_.canApprove?'':'none';
  paRenderSelection_();
}
function paRenderSelection_(){
  var list=paDetailVisible_().filter(x=>paStatus_(x.status)==='pending');
  var selected=list.filter(x=>paState_.selected.has(x.rowKey));
  paEl_('paSelectedCount').textContent='เลือก '+selected.length+' จาก '+list.length+' รายการที่รอตรวจสอบ';
  var approve=paEl_('paApproveSelected');approve.disabled=!paState_.canApprove||!selected.length;
  var all=paEl_('paCheckAll');if(all){all.checked=list.length>0&&selected.length===list.length;all.indeterminate=selected.length>0&&selected.length<list.length;}
}
function paToggleAll(checked){paDetailVisible_().filter(x=>paStatus_(x.status)==='pending').forEach(function(x){if(checked)paState_.selected.add(x.rowKey);else paState_.selected.delete(x.rowKey);});paRenderDetail();}
function paApproveSelection(){paConfirmApproval_(paDetailVisible_().filter(x=>paState_.selected.has(x.rowKey)&&paStatus_(x.status)==='pending'));}
function paConfirmApproval_(rows){
  if(!paState_.canApprove||!rows.length)return;
  if(rows.length>50){showAlert('อนุมัติได้ครั้งละไม่เกิน 50 รายการ','warning');return;}
  var total=rows.reduce((s,x)=>s+(Number(x.amount)||0),0);
  Swal.fire({title:'ยืนยันการอนุมัติรายการเบิกจ่าย',text:'อนุมัติ '+rows.length+' รายการ ยอดรวม '+paMoney_(total)+' บาท เป็นสถานะ “อนุมัติรอกองคลังโอนเงิน” (ไม่ใช่โอนเงินสำเร็จ)',icon:'question',showCancelButton:true,confirmButtonText:'ยืนยันอนุมัติ',cancelButtonText:'ยกเลิก',reverseButtons:true}).then(function(result){
    if(!result.isConfirmed)return;
    var token=sessionStorage.getItem('sessionToken');showLoading();
    google.script.run.withSuccessHandler(function(res){hideLoading();if(!res||!res.success){showAlert(res&&res.message||'ไม่สามารถอนุมัติรายการได้','error');return;}
      if(res.auditWarning){showAlert('อนุมัติสำเร็จ แต่บันทึกประวัติการอนุมัติไม่สมบูรณ์ กรุณาติดต่อผู้ดูแลระบบ','warning');}else showAlert(res.message||'อนุมัติสำเร็จ','success');
      paState_.selected.clear();loadDisbursedReport();
    }).withFailureHandler(function(err){hideLoading();showAlert('ไม่ทราบผลการอนุมัติ กรุณารีเฟรชตรวจสอบรายการก่อนกดซ้ำ: '+(err&&err.message||err),'error');}).setPayrollApprovalStatus(token,{items:rows.map(x=>({rowKey:x.rowKey}))});
  });
}
function backToDisbursedMaster(){paState_.group=null;paState_.selected.clear();paRenderMaster();}
function paExport_(items,name){
  var header=['ปีงบประมาณ','หน่วยงาน','ชื่องาน','รหัสนักศึกษา','ชื่อนักศึกษา','วันที่ปฏิบัติงาน','ช่วงเวลา','จำนวนเงิน','สถานะ'],rows=[header];
  items.forEach(function(x){rows.push([paState_.year,x.department,x.jobTitle,x.studentId,x.studentName,x.workDate,x.session,x.amount,x.status]);});
  var csv='\uFEFF'+rows.map(x=>x.map(y=>'"'+paText_(y).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  var blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function paExportSummary(){paExport_(paVisible_(),'Payroll_'+paState_.year+'_'+paState_.tab+'.csv');}
function paExportDetail(){paExport_(paDetailVisible_(),'Payroll_Job_'+paState_.year+'.csv');}
window.exportPayrollReportFromCenter = async function(year, status) {
  if(!paEnsureLayout_())return false;
  paState_.year=String(Number(year)||paCurrentYear_());
  paState_.tab=PA_LABELS_[status]?status:'all';
  paState_.dept='';paState_.search='';paState_.group=null;paState_.selected.clear();
  var loaded=await loadDisbursedReport();
  if(!loaded)return false;
  var rows=paVisible_();
  if(!rows.length){showAlert('ไม่พบรายการเบิกจ่ายในปีงบประมาณและสถานะที่เลือก','warning');return false;}
  paExport_(rows,'Payroll_Report_FY'+paState_.year+'_'+paState_.tab+'.csv');
  return true;
};

// Student payment center (read-only). Keep the confirmed-claim reprint API and original printer.
const spcState_={request:0,data:null,tab:'claims',year:'all',month:'all',status:'all',agency:'all'};
const spcLabels_={draft:'ยังไม่ส่งเบิก / รอแก้ไข',submitted:'ส่งเบิกแล้ว รอตรวจสอบ',approved:'อนุมัติแล้ว รอกำหนดวันโอน',scheduled:'กำหนดวันโอนแล้ว',paid:'โอนเงินสำเร็จ',review:'ต้องตรวจสอบข้อมูล',cancelled:'ยกเลิก / เพิกถอน',other:'สถานะอื่น'};
const spcBuckets_=['draft','submitted','approved','scheduled','paid'];
const spcColors_={draft:'#64748b',submitted:'#b45309',approved:'#1d4ed8',scheduled:'#6d28d9',paid:'#15803d',review:'#b91c1c',cancelled:'#64748b',other:'#64748b'};
function spcEsc_(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function spcMoney_(v){return v==null?'ไม่ระบุ':Number(v).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});}
function spcDateText_(v){const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?`${m[3]}/${m[2]}/${Number(m[1])+543}`:'ไม่ระบุ';}
function spcMonthText_(v){const m=String(v||'').match(/^(\d{4})-(\d{2})$/);return m?['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'][Number(m[2])-1]+' '+(Number(m[1])+543):'ไม่ระบุเดือน';}
function spcSum_(rows){return rows.reduce((a,r)=>a+(r.amount==null?0:Number(r.amount)||0),0);}
function spcEl_(id){return document.getElementById(id);}
function spcMount_(){
    const section=spcEl_('studentFinanceSection');if(!section)return false;
    // Preserve the protected AppShell's original three cards, two tabs and monthly layout.
    const ids=['stPendingTotal','stDisbursedTotal','stGrandTotal','stPendingCount','financeClaimTabButton','financePayrollTabButton','financeClaimTabPanel','financePayrollTabPanel','studentPayContainer','studentClaimHistoryContainer','noStudentClaimHistory','noStudentPayHistory'];
    if(ids.some(id=>!spcEl_(id))){showAlert('ไม่พบองค์ประกอบหน้าประวัติเดิม กรุณาโหลดหน้าใหม่','error');return false;}
    if(!spcEl_('spcRoot')){
        const extra=document.createElement('div');extra.id='spcRoot';extra.className='card';extra.style.cssText='margin-bottom:16px;padding:14px;';
        extra.innerHTML=`<style>
        #studentFinanceSection .spc-muted{color:#64748b;font-size:13px}#studentFinanceSection .spc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}#studentFinanceSection .spc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#studentFinanceSection .spc-bar{height:8px;display:flex;overflow:hidden;border-radius:4px;background:#e2e8f0}#studentFinanceSection .spc-notice{background:#fff8e1;border-left:3px solid #f57c00;padding:10px;margin:8px 0;overflow-wrap:anywhere}#studentFinanceSection .spc-month{border:1px solid #e0e0e0;padding:10px;margin:8px 0;border-radius:6px}#studentFinanceSection .spc-status{font-weight:600;color:var(--accent);font-size:13px}#studentFinanceSection .spc-subtotal{font-size:12px;line-height:1.65;margin-top:8px;border-top:1px solid rgba(255,255,255,.4);padding-top:7px}#studentFinanceSection .spc-extra{margin:9px 0;border-top:1px solid #eee;padding-top:9px}#studentFinanceSection .spc-extra summary{cursor:pointer;color:var(--secondary-color,#16477e);font-weight:600}#studentFinanceSection .spc-extra label{display:block;font-size:13px;margin-bottom:4px}#studentFinanceSection .spc-extra select{width:100%;min-height:36px;border:1px solid #ccc;border-radius:4px;padding:5px;background:#fff;font:inherit;font-size:13px}#studentFinanceSection .finance-details{overflow-x:auto}#studentFinanceSection .finance-details table{min-width:540px}#studentFinanceSection .finance-month-total{text-align:right}#studentFinanceSection .spc-row-detail{padding:3px 8px;font-size:12px;margin-top:5px}#studentFinanceSection [hidden]{display:none!important}@media(max-width:600px){#studentFinanceSection .spc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#studentFinanceSection .finance-month-header{padding:12px;gap:8px}#studentFinanceSection .finance-month-title{font-size:16px}}

        #studentFinanceSection .spc-stat-area{margin:14px 0 4px;color:#24364b;font-size:14px;line-height:1.5}
        #studentFinanceSection .spc-stat-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0}
        #studentFinanceSection .spc-stat-kpi{border:1px solid #dbe4ee;border-top:3px solid #1976d2;background:#fff;border-radius:8px;padding:12px;min-width:0;overflow-wrap:anywhere}
        #studentFinanceSection .spc-stat-kpi span{display:block;color:#52657a;font-size:12px}#studentFinanceSection .spc-stat-kpi b{display:block;font-size:clamp(16px,2vw,23px);font-weight:700;color:#16477e;margin:5px 0;font-variant-numeric:tabular-nums}#studentFinanceSection .spc-stat-kpi small{font-size:11px;color:#52657a}
        #studentFinanceSection .spc-stat-months{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:12px;margin:12px 0}
        #studentFinanceSection .spc-stat-month{border:1px solid #dbe4ee;border-radius:9px;background:#fff;overflow:hidden;min-width:0}#studentFinanceSection .spc-stat-month-head{padding:12px 14px;background:#edf5fc;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;color:#16477e}#studentFinanceSection .spc-stat-month-body{padding:13px}#studentFinanceSection .spc-stat-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding-bottom:12px;border-bottom:1px solid #e5eaf0;margin-bottom:10px}#studentFinanceSection .spc-stat-metrics span{display:block;font-size:12px;color:#52657a}#studentFinanceSection .spc-stat-metrics b{display:block;font-size:16px;color:#24364b}#studentFinanceSection .spc-stat-money{display:flex;justify-content:space-between;gap:8px;align-items:baseline;margin:7px 0;font-size:13px}#studentFinanceSection .spc-stat-money b{white-space:nowrap;font-variant-numeric:tabular-nums}#studentFinanceSection .spc-stat-track{height:7px;border-radius:6px;background:#eef2f6;overflow:hidden}#studentFinanceSection .spc-stat-fill{height:100%;border-radius:6px}#studentFinanceSection .spc-stat-total{border-top:1px solid #e5eaf0;padding-top:9px;margin-top:12px}
        .spc-detail-popup{font-family:inherit!important;max-width:calc(100vw - 24px)!important;border-radius:14px!important}.spc-detail-popup .swal2-title{font-size:21px;color:#16477e}.spc-detail-popup .swal2-html-container{margin:14px 18px 8px!important;text-align:left!important;overflow-x:hidden!important}.spc-detail-body{font-size:14px;line-height:1.55;color:#24364b;text-align:left;overflow-wrap:anywhere}.spc-detail-hero{background:#edf5fc;border:1px solid #d9e7f5;border-radius:10px;padding:15px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center}.spc-detail-hero h3{font-size:16px;margin:0 0 5px;color:#16477e}.spc-detail-hero p{margin:3px 0;color:#52657a;font-size:13px}.spc-detail-amount{text-align:right}.spc-detail-amount b{display:block;color:#16477e;font-size:24px;font-variant-numeric:tabular-nums}.spc-detail-label{font-size:12px;color:#52657a;display:block}.spc-detail-status{display:inline-block;border:1px solid currentColor;border-radius:5px;padding:3px 8px;margin-top:7px;font-size:12px;font-weight:700}.spc-detail-section{border:1px solid #dbe4ee;border-radius:9px;margin-top:12px;overflow:hidden}.spc-detail-section h4{margin:0;background:#f4f7fa;padding:9px 13px;font-size:14px;color:#16477e;border-bottom:1px solid #e4eaf0}.spc-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0;padding:3px 13px}.spc-detail-field{padding:10px 4px;border-bottom:1px solid #e9eef3;min-width:0}.spc-detail-field strong{display:block;font-weight:600;margin-top:3px}.spc-detail-grid .spc-detail-field:nth-last-child(-n+2){border-bottom:0}.spc-detail-steps{padding:12px 14px}.spc-detail-step{display:grid;grid-template-columns:27px minmax(0,1fr);gap:10px;position:relative;padding-bottom:15px}.spc-detail-step:last-child{padding-bottom:0}.spc-detail-step:not(:last-child):before{content:'';position:absolute;left:13px;top:27px;bottom:0;width:1px;background:#dbe4ee}.spc-detail-dot{width:27px;height:27px;border-radius:50%;display:grid;place-items:center;background:#f1f5f9;border:1px solid #cbd5e1;color:#64748b;font-size:13px;font-weight:700;z-index:1}.spc-detail-step.done .spc-detail-dot{background:#e6f4ea;color:#15803d;border-color:#a7d6b1}.spc-detail-step.current .spc-detail-dot{background:#e8f1ff;color:#1d4ed8;border-color:#93b6ef}.spc-detail-step small{display:block;color:#52657a;margin-top:2px;font-size:12px}.spc-detail-note{padding:12px 14px;background:#fff8e7;color:#78530d;font-size:13px}.spc-detail-audit{padding:10px 13px;border-bottom:1px solid #e9eef3;font-size:13px}.spc-detail-audit:last-child{border-bottom:0}
        @media(max-width:700px){#studentFinanceSection .spc-stat-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:480px){.spc-detail-popup .swal2-html-container{margin:10px 10px 4px!important}.spc-detail-hero{grid-template-columns:1fr}.spc-detail-amount{text-align:left;border-top:1px solid #d9e7f5;padding-top:9px}.spc-detail-grid{grid-template-columns:1fr}.spc-detail-grid .spc-detail-field:nth-last-child(2){border-bottom:1px solid #e9eef3}.spc-detail-popup .swal2-title{font-size:18px}}
        </style><div class="spc-head"><div id="spcMessage" class="spc-muted" role="status">กำลังโหลดข้อมูล</div><button type="button" class="btn btn-secondary" id="spcRefresh">โหลดข้อมูลใหม่</button></div>
        <details class="spc-extra" id="spcFilterPanel"><summary>ค้นหาและกรองประวัติ</summary><div class="spc-grid" style="margin-top:10px"><div><label for="spcYear">ปีงบประมาณ (วันทำงาน)</label><select id="spcYear"></select></div><div><label for="spcMonth">เดือนปฏิบัติงาน</label><select id="spcMonth"></select></div><div><label for="spcAgency">หน่วยงาน</label><select id="spcAgency"></select></div><div><label for="spcStatus">สถานะรายการ</label><select id="spcStatus"></select></div></div><p class="spc-muted">แบบเบิกจากงานที่สมัครกรองเฉพาะปีและเดือน</p></details>
        <details class="spc-extra"><summary>สถิติการทำงานและค่าตอบแทนรายเดือน</summary><div id="spcOverview"></div></details>
        <details class="spc-extra"><summary>ข้อมูลบัญชีรับเงินและดาวน์โหลดรายงาน</summary><p id="spcBankInfo" class="spc-muted">ยังไม่ได้ตรวจสอบข้อมูลพร้อมเพย์</p><div class="spc-head"><button type="button" class="btn btn-secondary" id="spcBankOpen">ข้อมูลบัญชีพร้อมเพย์</button><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-secondary" id="spcCsv">ดาวน์โหลด CSV</button><button type="button" class="btn btn-primary" id="spcPrint">พิมพ์ / บันทึก PDF</button></div></div><p class="spc-muted">สรุปตามตัวกรอง ไม่ใช่หนังสือรับรองรายได้อย่างเป็นทางการ</p></details>`;
        const tabs=spcEl_('financeClaimTabButton').closest('.card');
        if(tabs&&tabs.parentNode===section)section.insertBefore(extra,tabs);else section.insertBefore(extra,spcEl_('financeClaimTabPanel'));
        const cards=[['stPendingTotal','spcPendingBreakdown'],['stDisbursedTotal','spcApprovedBreakdown'],['stGrandTotal','spcPaidBreakdown']];
        cards.forEach(([id,sub])=>{const card=spcEl_(id).parentElement.parentElement;const div=document.createElement('div');div.id=sub;div.className='spc-subtotal';card.appendChild(div);});
        spcEl_('stDisbursedTotal').parentElement.previousElementSibling.textContent='อนุมัติแล้ว ยังไม่ได้รับเงิน';
        spcEl_('stGrandTotal').parentElement.previousElementSibling.textContent='เบิกจ่ายรายได้สะสมทั้งหมด (โอนสำเร็จ)';
        const countTail=spcEl_('stPendingCount').nextSibling;if(countTail&&countTail.nodeType===3)countTail.textContent=' รายการ';
        const greenFooter=spcEl_('stDisbursedTotal').parentElement.nextElementSibling;if(greenFooter&&greenFooter.lastChild&&greenFooter.lastChild.nodeType===3)greenFooter.lastChild.textContent=' รอการโอนเงินสำเร็จ';
    }
    spcEl_('spcRefresh').onclick=loadStudentFinance;
    ['Year','Month','Agency','Status'].forEach(k=>spcEl_('spc'+k).onchange=()=>{spcState_[k.toLowerCase()]=spcEl_('spc'+k).value;if(k==='Year'){spcState_.month='all';spcState_.agency='all';spcFilters_();}spcRender_();});
    spcEl_('spcCsv').onclick=spcDownload_;spcEl_('spcPrint').onclick=spcPrint_;
    spcEl_('spcBankOpen').onclick=()=>{const nav=spcEl_('navPaymentInfo');if(nav)nav.click();else showAlert('กรุณาเปิดเมนูข้อมูลบัญชีพร้อมเพย์','info');};
    switchStudentFinanceTab(spcState_.tab);return true;
}
function switchStudentFinanceTab(tab){
    const claims=tab!=='payroll';spcState_.tab=claims?'claims':'payroll';
    const claimPanel=spcEl_('financeClaimTabPanel'),payrollPanel=spcEl_('financePayrollTabPanel'),claimButton=spcEl_('financeClaimTabButton'),payrollButton=spcEl_('financePayrollTabButton');
    if(claimPanel)claimPanel.style.display=claims?'block':'none';if(payrollPanel)payrollPanel.style.display=claims?'none':'block';
    if(claimButton){claimButton.className='btn '+(claims?'btn-primary':'btn-secondary');claimButton.setAttribute('aria-selected',String(claims));}
    if(payrollButton){payrollButton.className='btn '+(claims?'btn-secondary':'btn-primary');payrollButton.setAttribute('aria-selected',String(!claims));}
}
function spcOptions_(id,opts,value){const el=spcEl_(id);el.replaceChildren();opts.forEach(([v,l])=>{const o=document.createElement('option');o.value=v;o.textContent=l;el.appendChild(o);});el.value=opts.some(o=>String(o[0])===String(value))?String(value):String(opts[0][0]);return el.value;}
function spcYearRows_(){return (spcState_.data?.history||[]).filter(r=>spcState_.year==='all'||String(r.year)===spcState_.year);}
function spcFilters_(){const d=spcState_.data;if(!d)return;const years=new Set([d.year]);d.history.forEach(r=>years.add(r.year));(d.claimHistory||[]).forEach(r=>{const m=r.month.split('-');years.add(Number(m[0])+543+(Number(m[1])>=10?1:0));});
    spcState_.year=spcOptions_('spcYear',[['all','ทุกปีงบประมาณ'],...Array.from(years).sort((a,b)=>b-a).map(y=>[String(y),y?String(y):'ไม่ระบุปี'])],spcState_.year||String(d.year));
    const rows=spcYearRows_();const months=new Set(rows.map(r=>r.date?r.date.slice(0,7):'unknown'));(d.claimHistory||[]).forEach(r=>{const p=r.month.split('-'),y=Number(p[0])+543+(Number(p[1])>=10?1:0);if(spcState_.year==='all'||String(y)===spcState_.year)months.add(r.month);});
    spcState_.month=spcOptions_('spcMonth',[['all','ทุกเดือน'],...Array.from(months).sort().reverse().map(m=>[m,spcMonthText_(m)])],spcState_.month);
    spcState_.agency=spcOptions_('spcAgency',[['all','ทุกหน่วยงาน'],...Array.from(new Set(rows.map(r=>r.agency||'ไม่ระบุ'))).sort().map(a=>[a,a])],spcState_.agency);
    spcState_.status=spcOptions_('spcStatus',[['all','ทุกสถานะ'],...Object.entries(spcLabels_)],spcState_.status);
}
function spcFiltered_(){return spcYearRows_().filter(r=>(spcState_.month==='all'||(r.date?r.date.slice(0,7):'unknown')===spcState_.month)&&(spcState_.agency==='all'||(r.agency||'ไม่ระบุ')===spcState_.agency)&&(spcState_.status==='all'||r.bucket===spcState_.status));}
function spcStatus_(r){return '<span class="spc-status" style="--accent:'+ (spcColors_[r.bucket]||'#64748b')+'">'+spcEsc_(spcLabels_[r.bucket]||r.status||'ไม่ระบุ')+'</span>';}
function spcTable_(rows,details=true){if(!rows.length)return '<p class="spc-muted">ไม่พบรายการตามเงื่อนไข</p>';return '<div class="spc-table-wrap"><table><thead><tr><th>วันที่ทำงาน</th><th>งาน / หน่วยงาน</th><th>ช่วงเวลา / ชม.</th><th class="spc-money">ยอดเงิน (บาท)</th><th>สถานะ</th><th>วันโอนตามระบบ</th>'+(details?'<th>จัดการ</th>':'')+'</tr></thead><tbody>'+rows.map(r=>'<tr><td>'+spcEsc_(r.date?spcDateText_(r.date):r.workDate||'ไม่ระบุ')+'</td><td><strong>'+spcEsc_(r.title||'ไม่ระบุงาน')+'</strong><br><span class="spc-muted">'+spcEsc_(r.agency||'ไม่ระบุหน่วยงาน')+'</span></td><td>'+spcEsc_(r.session||'ไม่ระบุ')+'<br><span class="spc-muted">'+(r.hours==null?'ไม่ระบุชั่วโมง':spcEsc_(r.hours)+' ชม.')+'</span></td><td class="spc-money">'+spcMoney_(r.amount)+'</td><td>'+spcStatus_(r)+(r.note?'<div class="spc-muted">'+spcEsc_(r.note)+'</div>':'')+'</td><td>'+spcEsc_(r.transferDate?spcDateText_(r.transferDate):r.transferRecorded?'ข้อมูลวันที่ไม่ชัดเจน':'—')+(r.transferRecorded?'<br><span class="spc-muted">'+(r.bucket==='paid'?'โอนสำเร็จตามระบบ':'กำหนดการ / ยังไม่ยืนยันโอน')+'</span>':'')+'</td>'+(details?'<td><button type="button" class="spc-btn" data-spc-detail="'+spcState_.data.history.indexOf(r)+'">รายละเอียด</button></td>':'')+'</tr>').join('')+'</tbody></table></div>';}
function spcGroups_(rows){const groups=new Map();rows.forEach(r=>{const key=r.date?r.date.slice(0,7):'unknown';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);});return Array.from(groups.entries()).sort((a,b)=>b[0].localeCompare(a[0]));}
function spcLegacyMonthly_(rows){
    const container=spcEl_('studentPayContainer');container.replaceChildren();
    spcEl_('noStudentPayHistory').style.display=rows.length?'none':'block';
    spcGroups_(rows).forEach(([month,items])=>{
        const paid=spcSum_(items.filter(r=>r.bucket==='paid')), approved=spcSum_(items.filter(r=>['approved','scheduled'].includes(r.bucket)));
        const card=document.createElement('div');card.className='finance-month-card';
        const rowsHtml=items.map(r=>{const dateNote=r.transferRecorded?(r.transferDate?'<br><small style="color:#0d47a1;font-weight:bold">'+(r.bucket==='paid'?'วันที่โอนตามระบบ: ':'กำหนดวันโอน: ')+spcDateText_(r.transferDate)+'</small>':'<br><small>ข้อมูลวันที่โอนไม่ชัดเจน</small>'):'';
            return '<tr><td>'+spcEsc_(r.date?spcDateText_(r.date):r.workDate||'ไม่ระบุ')+'</td><td><div style="font-weight:600;color:#333">'+spcEsc_(r.title||'ไม่ระบุงาน')+'</div><small class="spc-muted">'+spcEsc_(r.agency||'ไม่ระบุหน่วยงาน')+'</small></td><td style="text-align:right;font-weight:700;color:#1a237e">'+spcMoney_(r.amount)+'</td><td style="text-align:center">'+spcStatus_(r)+dateNote+(r.note?'<div class="spc-muted">'+spcEsc_(r.note)+'</div>':'')+'<br><button type="button" class="btn btn-secondary spc-row-detail" data-spc-detail="'+spcState_.data.history.indexOf(r)+'">รายละเอียด</button></td></tr>';}).join('');
        card.innerHTML='<div class="finance-month-header" role="button" tabindex="0" aria-expanded="false"><div class="month-info-group"><div class="finance-month-title">'+spcMonthText_(month)+'</div><div class="item-count-badge">'+items.length+' รายการ</div></div><div class="finance-month-total"><b>฿'+spcMoney_(paid+approved)+'</b> <i class="material-icons expand-icon">expand_more</i><div style="font-size:12px">โอนแล้ว '+spcMoney_(paid)+' · รอโอน '+spcMoney_(approved)+'</div></div></div><div class="finance-details" style="display:none"><table><thead><tr><th style="width:20%">วันที่ทำงาน</th><th style="width:40%">ชื่องาน</th><th style="width:15%;text-align:right">จำนวนเงิน</th><th style="width:25%;text-align:center">สถานะ</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div>';
        const header=card.querySelector('.finance-month-header'),details=card.querySelector('.finance-details'),icon=card.querySelector('.expand-icon');
        const toggle=()=>{const open=details.style.display==='none';details.style.display=open?'block':'none';header.setAttribute('aria-expanded',String(open));icon.textContent=open?'expand_less':'expand_more';};
        header.addEventListener('click',toggle);header.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}});
        card.querySelectorAll('[data-spc-detail]').forEach(b=>b.onclick=()=>spcDetail_(Number(b.dataset.spcDetail)));container.appendChild(card);
    });
}
function spcRender_(){
    const d=spcState_.data;if(!d)return;const rows=spcFiltered_(), valid=rows.filter(r=>spcBuckets_.includes(r.bucket)), worked=valid.filter(r=>r.bucket!=='draft'), totals=Object.fromEntries(spcBuckets_.map(k=>[k,spcSum_(rows.filter(r=>r.bucket===k))]));
    spcEl_('stPendingTotal').textContent=spcMoney_(totals.draft+totals.submitted);spcEl_('stDisbursedTotal').textContent=spcMoney_(totals.approved+totals.scheduled);spcEl_('stGrandTotal').textContent=spcMoney_(totals.paid);spcEl_('stPendingCount').textContent=rows.filter(r=>['draft','submitted'].includes(r.bucket)).length;
    spcEl_('spcPendingBreakdown').textContent='ยังไม่ส่งเบิก / รอแก้ไข '+spcMoney_(totals.draft)+' บาท | ส่งเบิกแล้ว '+spcMoney_(totals.submitted)+' บาท';
    spcEl_('spcApprovedBreakdown').textContent='รอกำหนดวันโอน '+spcMoney_(totals.approved)+' บาท | กำหนดวันโอนแล้ว '+spcMoney_(totals.scheduled)+' บาท';
    spcEl_('spcPaidBreakdown').textContent='เฉพาะยอดโอนสำเร็จตามระบบ (ไม่ใช่การยืนยันจากธนาคาร)';
    spcLegacyMonthly_(rows);
    spcRenderOverview_(rows,valid,worked);
    spcEl_('spcCsv').disabled=!rows.length;spcEl_('spcPrint').disabled=!rows.length;
    // Confirmed claims have no authoritative agency/status at summary level; filter by fiscal year and month only.
    const claimRoot=spcEl_('studentClaimHistoryContainer');let n=0;claimRoot.querySelectorAll('[data-spc-claim-month]').forEach(card=>{const month=card.dataset.spcClaimMonth, p=month.split('-'), y=Number(p[0])+543+(Number(p[1])>=10?1:0);card.hidden=!(spcState_.year==='all'||String(y)===spcState_.year)||!(spcState_.month==='all'||month===spcState_.month);if(!card.hidden)n++;});spcEl_('noStudentClaimHistory').style.display=n?'none':'block';
}
function spcWorkMetrics_(rows){return {days:new Set(rows.map(r=>r.date).filter(Boolean)).size,hours:rows.reduce((a,r)=>a+(r.hours==null?0:Number(r.hours)||0),0),unknown:rows.filter(r=>r.hours==null).length,agencies:new Set(rows.map(r=>r.agency).filter(Boolean)).size};}
function spcRenderOverview_(rows,valid,worked){
    const m=spcWorkMetrics_(worked), fmt=v=>Number(v).toLocaleString('th-TH',{maximumFractionDigits:2}), paid=spcSum_(worked.filter(r=>r.bucket==='paid'));
    const invalid=rows.filter(r=>r.amount==null||!r.date||r.bucket==='review'||r.bucket==='other').length;
    const months=spcGroups_(valid).filter(([month])=>month!=='unknown');
    const max=Math.max(1,...months.map(([,rs])=>spcSum_(rs)));
    const kpi=(label,value,note)=>'<div class="spc-stat-kpi"><span>'+label+'</span><b>'+value+'</b><small>'+note+'</small></div>';
    const moneyLine=(label,amount,color)=>'<div class="spc-stat-money"><span>'+label+'</span><b style="color:'+color+'">'+spcMoney_(amount)+' บาท</b></div><div class="spc-stat-track" aria-hidden="true"><div class="spc-stat-fill" style="width:'+Math.max(0,Math.min(100,amount/max*100))+'%;background:'+color+'"></div></div>';
    const cards=months.map(([month,rs])=>{const w=spcWorkMetrics_(rs.filter(r=>r.bucket!=='draft')),a=spcSum_(rs.filter(r=>r.bucket==='paid')),b=spcSum_(rs.filter(r=>['submitted','approved','scheduled'].includes(r.bucket))),c=spcSum_(rs.filter(r=>r.bucket==='draft'));return '<article class="spc-stat-month"><div class="spc-stat-month-head"><strong>'+spcEsc_(spcMonthText_(month))+'</strong><span>'+rs.length+' รายการ</span></div><div class="spc-stat-month-body"><div class="spc-stat-metrics"><div><span>วันทำงาน</span><b>'+fmt(w.days)+' วัน</b></div><div><span>ชั่วโมงที่ระบุ</span><b>'+fmt(w.hours)+' ชม.</b></div><div><span>หน่วยงาน</span><b>'+w.agencies+' แห่ง</b></div></div>'+moneyLine('โอนสำเร็จ',a,'#15803d')+moneyLine('ส่งเบิกแล้ว / รอรับเงิน',b,'#1976d2')+moneyLine('ยังไม่ส่งเบิก / รอแก้ไข',c,'#b45309')+'<div class="spc-stat-money spc-stat-total"><strong>รวมยอดที่ระบุได้</strong><b>'+spcMoney_(a+b+c)+' บาท</b></div>'+(w.unknown?'<div class="spc-muted">ไม่ระบุชั่วโมง '+w.unknown+' รายการ</div>':'')+'</div></article>';}).join('');
    spcEl_('spcOverview').innerHTML='<div class="spc-stat-area"><div class="spc-head"><strong>ภาพรวมการปฏิบัติงาน</strong><span class="spc-muted">ตามตัวกรองที่เลือก</span></div><div class="spc-stat-kpis">'+kpi('วันปฏิบัติงาน',fmt(m.days)+' วัน','นับวันไม่ซ้ำ')+kpi('ชั่วโมงทำงาน',fmt(m.hours)+' ชม.',m.unknown?'ไม่ระบุ '+m.unknown+' รายการ':'เฉพาะชั่วโมงที่ระบุ')+kpi('หน่วยงาน',m.agencies+' แห่ง','ไม่ซ้ำกัน')+kpi('โอนเงินสำเร็จ',spcMoney_(paid),'บาท · ตามสถานะในระบบ')+'</div><p class="spc-muted">วัน ชั่วโมง และหน่วยงานนับเฉพาะรายการที่ส่งเบิกขึ้นไป · จัดกลุ่มตามเดือนปฏิบัติงาน ไม่ใช่เดือนที่เงินเข้าบัญชี</p>'+(invalid?'<div class="spc-notice">'+invalid+' รายการมีข้อมูลไม่ครบหรือรอตรวจสอบ ยอดที่ไม่ทราบหรืออาจซ้ำไม่ถูกนำมารวม</div>':'')+'<div class="spc-head"><strong>เปรียบเทียบค่าตอบแทนแต่ละเดือน</strong><span class="spc-muted">หน่วย: บาท · แถบใช้สเกลเดียวกัน</span></div>'+(cards?'<div class="spc-stat-months">'+cards+'</div>':'<p class="spc-muted">ไม่พบข้อมูลรายเดือนตามตัวกรอง</p>')+'</div>';
}
function spcDetail_(i){
    const r=spcState_.data?.history[i];if(!r)return;
    const completed=['approved','scheduled','paid'].includes(r.bucket), submitted=r.bucket==='submitted'||completed, paid=r.bucket==='paid';
    const status=spcLabels_[r.bucket]||r.status||'ไม่ระบุสถานะ',color=spcColors_[r.bucket]||'#64748b';
    const date=r.date?spcDateText_(r.date):r.workDate||'ไม่ระบุ',transfer=r.transferDate?spcDateText_(r.transferDate):r.transferRecorded?'ข้อมูลวันที่ไม่ชัดเจน':paid?'ไม่ระบุ':'รอกองคลังตั้งวันโอนเงิน';
    const field=(label,value)=>'<div class="spc-detail-field"><span class="spc-detail-label">'+spcEsc_(label)+'</span><strong>'+spcEsc_(value)+'</strong></div>';
    const section=(title,body)=>'<section class="spc-detail-section"><h4>'+title+'</h4>'+body+'</section>';
    const grid=fields=>'<div class="spc-detail-grid">'+fields.join('')+'</div>';
    const steps=[['ส่งเบิกแล้ว',submitted,'ไม่ระบุวันที่ส่งเบิกในข้อมูลต้นทาง'],['อนุมัติรายการ',completed,r.approvalDate?spcDateText_(r.approvalDate):'ไม่ระบุวันที่อนุมัติ'],['กำหนดวันโอน',completed&&!!r.transferRecorded,transfer],['โอนเงินสำเร็จ',paid,paid?(r.transferDate?'วันที่โอนที่บันทึก '+transfer:'ไม่ระบุวันที่โอน'):'ยังไม่ยืนยันโอนสำเร็จ']];
    let html='<div class="spc-detail-body"><div class="spc-detail-hero"><div><h3>'+spcEsc_(r.title||'รายการค่าตอบแทน')+'</h3><p>'+spcEsc_(r.agency||'ไม่ระบุหน่วยงาน')+'</p><span class="spc-detail-status" style="color:'+color+'">'+spcEsc_(status)+'</span></div><div class="spc-detail-amount"><span class="spc-detail-label">ยอดค่าตอบแทน (บาท)</span><b>'+spcMoney_(r.amount)+'</b></div></div>';
    html+=section('1. ข้อมูลการปฏิบัติงาน',grid([field('วันที่ปฏิบัติงาน',date),field('ช่วงเวลาปฏิบัติงาน',r.session||'ไม่ระบุ'),field('จำนวนชั่วโมง',r.hours==null?'ไม่ระบุ':r.hours+' ชม.'),field('ปีงบประมาณ',r.year||'ไม่ระบุ')]));
    html+=section('2. ข้อมูลการเบิกจ่าย',grid([field('สถานะปัจจุบัน',status),field('วันที่อนุมัติ',r.approvalDate?spcDateText_(r.approvalDate):'ไม่ระบุ'),field(paid?'วันที่โอนตามระบบ':'วันที่กำหนดโอน',transfer),field('การยืนยันโอนเงิน',paid?'โอนเงินสำเร็จตามระบบ':'ยังไม่ยืนยันการโอนสำเร็จ')]));
    if(spcBuckets_.includes(r.bucket)){const next=paid?-1:steps.findIndex(x=>!x[1]);html+=section('3. ขั้นตอนการเบิกจ่าย','<div class="spc-detail-steps">'+steps.map(([label,done,note],idx)=>'<div class="spc-detail-step '+(done?'done':idx===next?'current':'')+'"><span class="spc-detail-dot" aria-hidden="true">'+(done?'✓':idx+1)+'</span><div><strong>'+label+'</strong><small>'+spcEsc_(done?note:idx===2?(paid?'ไม่ระบุวันที่โอน':transfer):'ยังไม่ยืนยันขั้นตอนนี้')+'</small></div></div>').join('')+'</div>');}
    else html+=section('3. ผลการตรวจสอบ','<div class="spc-detail-note">'+spcEsc_(status)+' — ไม่แสดงขั้นตอนที่ยังยืนยันไม่ได้</div>');
    const history=(spcState_.data.alerts||[]).filter(a=>r.id&&a.id===r.id&&a.source===r.source&&a.date===r.date&&a.agency===r.agency);
    if(r.note||history.length||r.bucket==='draft'){html+=section('4. หมายเหตุและประวัติรายการ',(r.note?'<div class="spc-detail-note">'+spcEsc_(r.note)+'</div>':'')+history.map(a=>'<div class="spc-detail-audit"><strong>'+spcEsc_(({return:'ส่งคืน',cancel:'ยกเลิก',revoke:'เพิกถอน'})[a.action]||'แก้ไขรายการ')+'</strong> · '+spcEsc_(a.time||'ไม่ระบุเวลา')+'<div>เหตุผล: '+spcEsc_(a.reason||'ไม่ระบุ')+'</div></div>').join('')+(r.bucket==='draft'?'<div class="spc-detail-audit">ตรวจสอบรายการในเมนูลงเวลาปฏิบัติงานก่อนส่งเบิกหรือส่งเบิกใหม่</div>':'')+(history.length?'<div class="spc-detail-audit spc-detail-label">ประวัติที่ผ่านมาอาจไม่ใช่สถานะปัจจุบัน</div>':''));}
    html+='</div>';if(typeof Swal!=='undefined')Swal.fire({title:'รายละเอียดรายการและสถานะ',html,width:760,customClass:{popup:'spc-detail-popup'},confirmButtonText:'ปิดรายละเอียด',confirmButtonColor:'#16477e'});else showAlert(status+' · '+spcMoney_(r.amount)+' บาท','info');
}
function spcDownload_(){const rows=spcFiltered_();if(!rows.length)return;const clean=v=>{let s=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const data=[['วันที่ทำงาน','หน่วยงาน','ชื่องาน','ช่วงเวลา','ชั่วโมง','ยอดเงิน','สถานะ','วันที่อนุมัติ','วันที่โอนตามระบบ','หมายเหตุ'],...rows.map(r=>[r.date,r.agency,r.title,r.session,r.hours,r.amount,spcLabels_[r.bucket]||r.status,r.approvalDate,r.transferDate,r.note])];const url=URL.createObjectURL(new Blob(['\uFEFF'+data.map(r=>r.map(clean).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='student-payment-'+spcState_.year+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function spcPrint_(){const rows=spcFiltered_();if(!rows.length)return;const w=window.open('','_blank');if(!w)return showAlert('กรุณาอนุญาตหน้าต่างป๊อปอัปเพื่อพิมพ์','warning');const user=typeof currentUser!=='undefined'?currentUser:{};const totals=spcBuckets_.map(k=>spcLabels_[k]+': '+spcMoney_(spcSum_(rows.filter(r=>r.bucket===k)))+' บาท').join(' | ');w.document.write('<!doctype html><html lang="th"><meta charset="utf-8"><title>สรุปค่าตอบแทน</title><style>body{font:14px sans-serif;color:#172b44;margin:24px}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #cbd5e1;padding:6px;vertical-align:top}th{background:#f1f5f9}.spc-muted{color:#64748b}.spc-money{text-align:right}@page{size:A4 landscape;margin:12mm}</style><body><h2>มหาวิทยาลัยอุบลราชธานี — สรุปค่าตอบแทนจ้างงานระหว่างเรียน</h2><p>รหัสนักศึกษา '+spcEsc_(user.studentId||'')+' · ปีงบประมาณ '+spcEsc_(spcState_.year==='all'?'ทุกปี':spcState_.year)+' · เดือน '+spcEsc_(spcState_.month==='all'?'ทุกเดือน':spcMonthText_(spcState_.month))+' · หน่วยงาน '+spcEsc_(spcState_.agency==='all'?'ทั้งหมด':spcState_.agency)+'</p><p>'+spcEsc_(totals)+'</p>'+spcTable_(rows,false)+'<p>ข้อมูลจากระบบ ไม่ใช่หนังสือรับรองรายได้อย่างเป็นทางการ และไม่ใช่หลักฐานยืนยันยอดจากธนาคาร</p></body></html>');w.document.close();jobPrintDocument_(w,'รายงานสรุปค่าตอบแทนจ้างงานระหว่างเรียน',w.document.body);}
function spcBank_(request,token){spcEl_('spcBankInfo').textContent='กำลังตรวจสอบข้อมูลบัญชีที่บันทึกไว้...';google.script.run.withSuccessHandler(r=>{if(request!==spcState_.request)return;spcEl_('spcBankInfo').textContent=r&&r.success?(r.saved?'บันทึกข้อมูลแล้ว · '+(r.BankName||'')+' · พร้อมเพย์ '+(r.MaskedPromptPay||'')+' (ยังไม่ใช่การยืนยันจากธนาคาร)':'ข้อมูลพร้อมเพย์หรือธนาคารยังไม่ครบ กรุณาตรวจสอบข้อมูลบัญชี'):'ไม่สามารถตรวจสอบข้อมูลบัญชีได้';}).withFailureHandler(()=>{if(request===spcState_.request)spcEl_('spcBankInfo').textContent='ไม่สามารถตรวจสอบข้อมูลบัญชีได้';}).getMyPromptPayInfo(token);}
function loadStudentFinance(){
    if(!spcMount_())return;const request=++spcState_.request,token=sessionStorage.getItem('sessionToken');spcState_.data=null;
    ['stPendingTotal','stDisbursedTotal','stGrandTotal','stPendingCount'].forEach(id=>spcEl_(id).textContent='—');
    ['spcPendingBreakdown','spcApprovedBreakdown','spcPaidBreakdown','spcOverview','studentClaimHistoryContainer','studentPayContainer'].forEach(id=>spcEl_(id).replaceChildren());
    spcEl_('noStudentClaimHistory').style.display='none';spcEl_('noStudentPayHistory').style.display='none';spcEl_('spcBankInfo').textContent='ยังไม่ได้ตรวจสอบข้อมูลพร้อมเพย์';spcEl_('spcMessage').textContent='กำลังโหลดข้อมูลล่าสุด...';spcEl_('spcCsv').disabled=true;spcEl_('spcPrint').disabled=true;
    google.script.run.withSuccessHandler(res=>{if(request!==spcState_.request)return;if(!res||!res.success||res.schemaVersion!=='SPC-20261204-v1'||!Array.isArray(res.history)){spcEl_('spcMessage').textContent='โหลดข้อมูลไม่สำเร็จ: '+(res&&res.message||'กรุณาอัปเดต Backend ชุด Student Payment Center และ Deploy เวอร์ชันล่าสุด');return;}spcState_.data=res;spcEl_('spcMessage').textContent='ข้อมูลล่าสุดจากระบบ · ปีงบประมาณนับตามวันปฏิบัติงาน';spcFilters_();spcRenderClaims_(res);spcRender_();spcBank_(request,token);}).withFailureHandler(err=>{if(request===spcState_.request)spcEl_('spcMessage').textContent='โหลดข้อมูลไม่สำเร็จ: '+(err&&err.message||'กรุณาลองใหม่');}).getStudentFinancialStats(token,currentUser.id);
}
function spcRenderClaims_(res){
        // แบบเบิกจากงานที่สมัคร: รายละเอียดจริงอ่านจาก API ที่ตรวจสอบเจ้าของแบบเบิก
        const claimItems = Array.isArray(res.claimHistory) ? res.claimHistory : [];
        const claimContainer = document.getElementById('studentClaimHistoryContainer');
        const noClaims = document.getElementById('noStudentClaimHistory');
        if (claimContainer) claimContainer.innerHTML = '';
        const escapeClaimText = value => String(value == null ? '' : value)
            .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
        const monthsThai = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
            'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
        const validClaims = claimItems.filter(item => Number(item.count) > 0);
        if (noClaims) noClaims.style.display = validClaims.length ? 'none' : 'block';
        validClaims.forEach(item => {
            if (!claimContainer) return;
            const month = String(item.month || '');
            const parts = month.split('-');
            const year = Number(parts[0]);
            const mi = Number(parts[1]) - 1;
            const monthText = mi >= 0 && mi < 12 && year > 1900
                ? monthsThai[mi] + ' ' + (year > 2400 ? year : year + 543) : month;
            const card = document.createElement('details');
            card.className = 'finance-month-card student-claim-detail-card';
            card.dataset.spcClaimMonth=month;
            card.style.cssText = 'border:1px solid #dbe4ee;border-radius:12px;margin-bottom:12px;padding:16px;background:#fff';
            card.innerHTML = '<summary style="cursor:pointer;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">' +
                '<strong>' + escapeClaimText(monthText) + ' — ' + Number(item.count) + ' รายการ</strong>' +
                '<span style="color:#15803d;font-weight:600">✓ ยืนยันแบบเบิกแล้ว</span></summary>' +
                '<div class="claim-month-content" style="margin-top:12px;color:#64748b">กดเปิดเพื่อดูรายละเอียดงาน...</div>';
            claimContainer.appendChild(card);
            let loaded = false;
            card.addEventListener('toggle', () => {
                if (!card.open || loaded) return;
                loaded = true;
                const content = card.querySelector('.claim-month-content');
                content.textContent = 'กำลังโหลดวันที่และช่วงเวลาที่เคยยืนยัน...';
                const token = sessionStorage.getItem('sessionToken') || localStorage.getItem('sessionToken');
                google.script.run.withSuccessHandler(result => {
                    if (!result || !result.success) {
                        content.textContent = (result && result.message) || 'ไม่สามารถโหลดรายละเอียดแบบเบิกได้';
                        loaded = false;
                        return;
                    }
                    if(item.claimId && String(result.claimId||'')!==String(item.claimId)){content.textContent='แบบเบิกมีการเปลี่ยนแปลง กรุณาโหลดข้อมูลใหม่ก่อนพิมพ์';loaded=false;return;}
                    const items = Array.isArray(result.items) ? result.items : [];
                    if (!items.length) { content.textContent = 'ไม่พบรายการที่ยืนยัน'; return; }
                    const slotMap = {morning:['08.30','12.00',3.5],afternoon:['13.00','16.30',3.5],evening:['16.30','20.00',3.5],multi:['08.30','16.30',7],full:['08.30','16.30',7]};
                    const days = new Map();
                    let totalHours = 0, totalAmount = 0;
                    let tableRows = '';
                    items.forEach(r => {
                        const day = String(r.date || '').slice(0,10);
                        const slot = String(r.slot || '').toLowerCase().trim();
                        const times = slotMap[slot] || ['', '', 0];
                        const arr = days.get(day) || [];
                        arr.push({row:r, times}); days.set(day, arr);
                    });
                    days.forEach((dayItems, date) => {
                        const hours = dayItems.reduce((sum,x)=>sum+x.times[2],0);
                        const amount = hours >= 7 ? 300 : hours >= 3.5 ? 150 : 0;
                        totalHours += hours; totalAmount += amount;
                        dayItems.forEach((entry,i)=>{
                            const r=entry.row,t=entry.times;
                            tableRows += '<tr><td style="padding:9px;border-bottom:1px solid #e5e7eb">'+escapeClaimText(i ? '' : date)+'</td>'+
                                '<td style="padding:9px;border-bottom:1px solid #e5e7eb">'+escapeClaimText(r.title || '-')+'</td>'+
                                '<td style="padding:9px;border-bottom:1px solid #e5e7eb">'+escapeClaimText(r.agency || '-')+'</td>'+
                                '<td style="padding:9px;border-bottom:1px solid #e5e7eb">'+escapeClaimText(t[0] && t[1] ? t[0]+'–'+t[1]+' น.' : r.slot || 'ไม่ระบุ')+'</td>'+
                                '<td style="padding:9px;border-bottom:1px solid #e5e7eb;text-align:right">'+(i ? '' : hours)+'</td>'+
                                '<td style="padding:9px;border-bottom:1px solid #e5e7eb;text-align:right">'+(i ? '' : amount.toLocaleString('th-TH'))+'</td></tr>';
                        });
                    });
                    content.innerHTML = '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">' +
                        '<thead><tr style="background:#f1f5f9"><th>วันที่</th><th>ชื่องาน</th><th>หน่วยงาน</th><th>ช่วงเวลาที่สมัคร</th><th>ชม.</th><th>ค่าตอบแทน (บาท)</th></tr></thead>' +
                        '<tbody>'+tableRows+'</tbody></table></div>' +
                        '<div style="text-align:right;margin:12px 0;color:#0f172a;font-weight:700">รวม '+totalHours+' ชั่วโมง · ยอดประมาณการตามช่วงเวลา (ไม่ใช่ยอดโอน) '+totalAmount.toLocaleString('th-TH')+' บาท</div>' +
                        '<button type="button" class="btn btn-primary claim-history-reprint"><i class="material-icons" style="vertical-align:middle;font-size:18px">print</i> พิมพ์แบบเบิกที่ยืนยันแล้ว</button>';
                    const btn = content.querySelector('.claim-history-reprint');
                    btn.addEventListener('click', () => {
                        if (typeof printStudentJobMonth !== 'function') return showAlert('ไม่พบฟังก์ชันพิมพ์แบบเบิก กรุณาตรวจสอบ core.js', 'error');
                        const monthItems = items.map(r=>({...r,dateKey:String(r.date || '').slice(0,10)}));
                        if (typeof studentMonthlyJobCache !== 'undefined') studentMonthlyJobCache[month] = monthItems;
                        printStudentJobMonth(month, null, monthItems.map(r=>r.id));
                    });
                }).withFailureHandler(err => { content.textContent = 'โหลดข้อมูลไม่สำเร็จ: ' + (err.message || err); loaded=false; })
                  .getMyConfirmedClaimPrintItems(token, month);
            });
        });

}

// PromptPay: always resolve the persisted record from Users, never from login cache.
const paymentInfoState_ = {
    requestId: 0,
    loading: false,
    failed: false,
    editing: false,
    saved: false,
    hasPromptPay: false,
    bankName: '',
    maskedPromptPay: '',
    error: ''
};

function paymentInfoSetBank_(value) {
    const input = document.getElementById('userBankName');
    if (!input) return;
    const name = String(value || '').trim();
    if (name && !Array.from(input.options).some(opt => opt.value === name)) {
        input.add(new Option(name, name));
    }
    input.value = name;
}

function paymentInfoMasked_(response) {
    const masked = String(response.MaskedPromptPay || response.maskedPromptPay || '').trim();
    if (masked) return masked;
    // Compatibility for older deployed PromptPayStatus.gs returning the full value.
    const digits = String(response.PromptPay || '').replace(/^'+/, '').replace(/\s+/g, '');
    return /^\d{10}$|^\d{13}$/.test(digits)
        ? '•'.repeat(digits.length - 4) + digits.slice(-4)
        : '';
}

function paymentInfoUpdateFromServer_(res) {
    paymentInfoState_.bankName = String(res.BankName || '').trim();
    paymentInfoState_.maskedPromptPay = paymentInfoMasked_(res);
    paymentInfoState_.hasPromptPay = (typeof res.hasPromptPay === 'boolean')
        ? res.hasPromptPay : Boolean(paymentInfoState_.maskedPromptPay);
    paymentInfoState_.saved = (typeof res.saved === 'boolean')
        ? res.saved : Boolean(paymentInfoState_.bankName && paymentInfoState_.maskedPromptPay);
    paymentInfoState_.failed = false;
    paymentInfoState_.error = '';
}

function paymentInfoStatus_(message, kind) {
    const status = document.getElementById('paymentStatusAlert');
    if (!status) return;
    status.style.display = 'block';
    status.style.backgroundColor = kind === 'success' ? '#d4edda' : (kind === 'warning' ? '#fff3cd' : '#edf2f7');
    status.style.color = kind === 'success' ? '#155724' : (kind === 'warning' ? '#664d03' : '#334155');
    status.style.borderColor = kind === 'success' ? '#c3e6cb' : (kind === 'warning' ? '#ffecb5' : '#cbd5e1');
    status.textContent = message; // Never interpolate PromptPay into HTML.
}

function updatePaymentUIState() {
    const s = paymentInfoState_;
    const bank = document.getElementById('userBankName');
    const pp = document.getElementById('userPromptPay');
    const save = document.getElementById('btnSavePayment');
    const edit = document.getElementById('btnEditPayment');
    if (!bank || !pp || !save || !edit) return;

    if (s.loading) {
        bank.disabled = true;
        pp.disabled = true;
        save.style.display = 'none';
        edit.style.display = 'none';
        paymentInfoStatus_('กำลังตรวจสอบข้อมูลพร้อมเพย์ที่บันทึกไว้ในระบบ…', 'neutral');
        return;
    }
    if (s.failed) {
        bank.disabled = true;
        pp.disabled = true;
        save.style.display = 'none';
        edit.style.display = 'none';
        paymentInfoStatus_('ไม่สามารถตรวจสอบข้อมูลที่บันทึกไว้ได้ กรุณาเปิดเมนูนี้ใหม่อีกครั้ง (' + s.error + ')', 'warning');
        return; // A network failure must not be mistaken for an unsaved record.
    }

    if (s.editing) {
        paymentInfoSetBank_(s.bankName);
        pp.value = '';
        pp.type = 'text';
        pp.placeholder = 'กรอกเลขบัตรประชาชน 13 หลักเพื่อยืนยันการแก้ไข';
        bank.disabled = false;
        pp.disabled = false;
        bank.style.backgroundColor = '#fff';
        pp.style.backgroundColor = '#fff';
        save.disabled = false;
        save.style.display = 'inline-block';
        edit.style.display = 'none';
        paymentInfoStatus_('แก้ไขข้อมูล: กรุณากรอกเลขพร้อมเพย์ 13 หลักอีกครั้งก่อนบันทึก', 'warning');
        return;
    }

    paymentInfoSetBank_(s.bankName);
    pp.type = 'text';
    pp.value = s.maskedPromptPay;
    pp.placeholder = 'ระบุเลขบัตรประชาชน 13 หลัก';
    if (s.saved || s.hasPromptPay) {
        bank.disabled = true;
        pp.disabled = true;
        bank.style.backgroundColor = '#e9ecef';
        pp.style.backgroundColor = '#e9ecef';
        save.style.display = 'none';
        edit.style.display = 'inline-block';
        paymentInfoStatus_(s.saved
            ? 'บันทึกข้อมูลพร้อมเพย์แล้ว • เลขพร้อมเพย์ ' + s.maskedPromptPay + ' • ' + s.bankName
            : 'พบข้อมูลพร้อมเพย์เดิม แต่ข้อมูลยังไม่ครบ กรุณากดแก้ไขและบันทึกให้ครบถ้วน',
            s.saved ? 'success' : 'warning');
    } else {
        bank.disabled = false;
        pp.disabled = false;
        bank.style.backgroundColor = '#fff';
        pp.style.backgroundColor = '#fff';
        pp.value = '';
        save.disabled = false;
        save.style.display = 'inline-block';
        edit.style.display = 'none';
        paymentInfoStatus_('ยังไม่พบข้อมูลพร้อมเพย์ที่บันทึกไว้ในระบบ', 'neutral');
    }
}

function loadSavedPaymentInfo_() {
    const token = sessionStorage.getItem('sessionToken');
    if (!token || !currentUser) {
        paymentInfoState_.failed = true;
        paymentInfoState_.error = 'กรุณาเข้าสู่ระบบอีกครั้ง';
        paymentInfoState_.loading = false;
        updatePaymentUIState();
        return;
    }
    const requestId = ++paymentInfoState_.requestId;
    paymentInfoState_.loading = true;
    paymentInfoState_.editing = false;
    updatePaymentUIState();
    google.script.run
        .withSuccessHandler(res => {
            if (requestId !== paymentInfoState_.requestId) return;
            paymentInfoState_.loading = false;
            if (res && res.success === true) {
                paymentInfoUpdateFromServer_(res);
            } else {
                paymentInfoState_.failed = true;
                paymentInfoState_.error = String((res && res.message) || 'ไม่สามารถโหลดข้อมูลได้');
            }
            updatePaymentUIState();
        })
        .withFailureHandler(err => {
            if (requestId !== paymentInfoState_.requestId) return;
            paymentInfoState_.loading = false;
            paymentInfoState_.failed = true;
            paymentInfoState_.error = String((err && err.message) || 'การเชื่อมต่อขัดข้อง');
            updatePaymentUIState();
        })
        .getMyPromptPayInfo(token);
}

setupNavClick('navPaymentInfo', 'paymentInfoSection', () => loadSavedPaymentInfo_());

document.getElementById('paymentInfoForm').addEventListener('submit', e => {
    e.preventDefault();
    if (paymentInfoState_.loading || paymentInfoState_.failed) return;
    const bankName = String(document.getElementById('userBankName').value || '').trim();
    const promptPay = String(document.getElementById('userPromptPay').value || '').replace(/\s+/g, '');
    if (!bankName) { showAlert('กรุณาเลือกธนาคาร', 'error'); return; }
    if (!/^\d{13}$/.test(promptPay)) {
        showAlert('กรุณาระบุเลขพร้อมเพย์ที่เป็นเลขบัตรประชาชน 13 หลัก', 'error');
        return;
    }
    const token = sessionStorage.getItem('sessionToken');
    if (!token || !currentUser || !currentUser.id) {
        showAlert('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่', 'error');
        return;
    }
    // Invalidate any older read that could race with this save.
    const requestId = ++paymentInfoState_.requestId;
    paymentInfoState_.loading = true;
    updatePaymentUIState();
    showLoading();
    google.script.run
        .withSuccessHandler(res => {
            hideLoading();
            if (requestId !== paymentInfoState_.requestId) return;
            paymentInfoState_.loading = false;
            if (res && res.success === true) {
                // The server verifies the persisted row before returning success.
                paymentInfoUpdateFromServer_(res);
                paymentInfoState_.editing = false;
                updatePaymentUIState();
                showAlert('บันทึกข้อมูลพร้อมเพย์สำเร็จ', 'success');
                loadSavedPaymentInfo_(); // Confirm the saved record on each successful update.
            } else {
                paymentInfoState_.editing = true;
                updatePaymentUIState();
                showAlert((res && res.message) || 'บันทึกข้อมูลไม่สำเร็จ', 'error');
            }
        })
        .withFailureHandler(err => {
            hideLoading();
            if (requestId !== paymentInfoState_.requestId) return;
            paymentInfoState_.loading = false;
            paymentInfoState_.failed = true;
            paymentInfoState_.error = 'ไม่ทราบผลการบันทึก กรุณาเปิดเมนูใหม่เพื่อตรวจสอบก่อนกดซ้ำ';
            updatePaymentUIState();
            showAlert('ไม่ทราบผลการบันทึก กรุณาตรวจสอบข้อมูลก่อนบันทึกซ้ำ: ' + String((err && err.message) || err), 'error');
        })
        .saveUserFinancialInfo(token, {userId: currentUser.id, BankName: bankName, PromptPay: promptPay});
});

document.getElementById('btnEditPayment').addEventListener('click', () => {
    ++paymentInfoState_.requestId;
    paymentInfoState_.editing = true;
    updatePaymentUIState();
});

    

    setupNavClick('navAdminReport', 'adminReportSection', () => {
        const selector = document.getElementById('reportJobSelector');
        if(selector) selector.value = ""; 

        document.getElementById('reportPreviewArea').style.display = 'none';
        document.getElementById('noReportData').style.display = 'none';
        document.getElementById('reportTableBody').innerHTML = '';
        document.getElementById('repGrandTotal').textContent = '0.00';
        loadReportJobOptions();
    });

let reportDataCache = []; 
let currentReportJobInfo = {}; 
let reportMonthDeptKey = '';

// ============================================================
// เดือนรายงานใช้ WorkDate / monthKey ส่วนตัวกรองวันที่อนุมัติใช้ Payroll Timestamp
// ============================================================
function getReportMonthMeta(item) {
    if (!item) return null;



    const backendMonthKey = String(item.monthKey || '').trim();
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(backendMonthKey)) {
        return { key: backendMonthKey, label: formatReportMonthLabel(backendMonthKey) };
    }
    const raw = item.workDate;
    if (!raw || raw === '-') return null;

    let year, month;
    const s = String(raw).trim();

    // dd/MM/yyyy
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
        month = Number(m[2]);
        year = Number(m[3]);
        if (year > 2400) year -= 543;
    } else {
        // yyyy-MM-dd
        m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (m) {
            year = Number(m[1]);
            month = Number(m[2]);
            if (year > 2400) year -= 543;
        } else {
            const d = new Date(raw);
            if (isNaN(d.getTime())) return null;
            year = d.getFullYear();
            month = d.getMonth() + 1;
        }
    }

    if (!year || !month || month < 1 || month > 12) return null;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    return { key, label: formatReportMonthLabel(key) };
}

function formatReportMonthLabel(monthKey) {
    const months = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
    const parts = String(monthKey || '').split('-');
    if (parts.length !== 2) return '-';
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    if (!year || month < 1 || month > 12) return '-';
    return `${months[month - 1]} ${year + 543}`;
}

function reportApprovalDateKey(item) {
    const raw = String(item && item.approvalDate || '').trim();
    if (!raw) return '';
    let m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
        let year = Number(m[1]);
        if (year > 2400) year -= 543;
        return `${year}-${m[2]}-${m[3]}`;
    }
    m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
        let year = Number(m[3]);
        if (year > 2400) year -= 543;
        return `${year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    return '';
}

function matchesReportApprovalDate(item) {
    const from = document.getElementById('reportApprovalDateFrom')?.value || '';
    const to = document.getElementById('reportApprovalDateTo')?.value || '';
    if (!from && !to) return true;
    const approved = reportApprovalDateKey(item);
    if (!approved) return false; // ไม่มีวันอนุมัติ ห้ามเดาจาก WorkDate
    return (!from || approved >= from) && (!to || approved <= to);
}

// A row with TransferDate already assigned is waiting for transfer/settlement,
// so it must not be offered for a new payment report.
function isReportTransferDateEmpty_(item) {
    return !item || item.transferDate == null || String(item.transferDate).trim() === '';
}



// เลือกช่วงวันที่อนุมัติด้วยตัวเอง (ค่า input type=date เป็น YYYY-MM-DD)
// ยังไม่ดึงรายการงานจนกดปุ่ม "ดึงข้อมูล" และเปลี่ยนตัวกรองจะล้างผลเดิม
function updateReportApprovalFetchButton_() {
    const btn = document.getElementById('reportApprovalCheckBtn');
    const dept = document.getElementById('reportDeptSelector')?.value || '';
    const from = document.getElementById('reportApprovalDateFrom')?.value || '';
    const to = document.getElementById('reportApprovalDateTo')?.value || '';
    if (btn) btn.disabled = !(dept && from && to && from <= to);
}
function onReportAgencyChanged_() {
    ensureReportMonthSelector();
    const from = document.getElementById('reportApprovalDateFrom');
    const to = document.getElementById('reportApprovalDateTo');
    if (from) from.value = '';
    if (to) to.value = '';
    invalidateReportApprovalCheck();
    const hint = document.getElementById('reportApprovalCheckHint');
    if (hint) hint.textContent = 'เลือกวันที่เริ่มต้นและวันที่สิ้นสุดที่ต้องการ แล้วกด “ดึงข้อมูล”';
}
function onReportApprovalRangeChanged_() {
    invalidateReportApprovalCheck();
    const from = document.getElementById('reportApprovalDateFrom')?.value || '';
    const to = document.getElementById('reportApprovalDateTo')?.value || '';
    const hint = document.getElementById('reportApprovalCheckHint');
    if (!hint) return;
    if (from && to && from > to) {
        hint.textContent = 'ช่วงวันที่ไม่ถูกต้อง: วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด';
    } else if (from && to) {
        hint.textContent = 'ระบุช่วงวันที่แล้ว กด “ดึงข้อมูล” เพื่อค้นหารายการ Payroll ที่อนุมัติภายในช่วงนี้';
    } else {
        hint.textContent = 'กรุณาระบุวันที่เริ่มต้นและวันที่สิ้นสุดให้ครบ';
    }
}

function isReportAgencyMatch(item, selectedDept) {
    const itemAgency = item.jobAgency || item.department;
    return selectedDept === '__ALL_AGENCIES__' || (selectedDept === WELFARE_GROUP_NAME ? WELFARE_SUB_UNITS_LIST.includes(itemAgency) : itemAgency === selectedDept);
}

function ensureReportMonthSelector() {
    const deptSelect = document.getElementById('reportDeptSelector');
    const deptWrap = deptSelect && (deptSelect.closest('.clean-input-group') || deptSelect.parentElement);
    const jobArea = document.getElementById('jobSelectionArea');
    let box = document.getElementById('reportMonthAutoBox');
    let select = document.getElementById('reportMonthSelector');

    // Legacy HTML may not include the panel. Create it next to the agency selector,
    // NEVER inside jobSelectionArea (hidden until the user clicks Fetch).
    if (!box && deptWrap && deptWrap.parentNode) {
        box = document.createElement('div');
        box.id = 'reportMonthAutoBox';
        box.style.cssText = 'margin-bottom:16px;padding:14px 16px;background:#fff8e1;border:1px solid #ffe082;border-radius:8px;';
        box.innerHTML = `
        <div style="font-weight:600;color:#5d4037;margin-bottom:8px">2. เลือกช่วงวันที่เจ้าหน้าที่อนุมัติเบิกจ่ายเข้า Payroll</div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:end">
          <label for="reportApprovalDateFrom" style="flex:1;min-width:190px;font-weight:600">วันที่เริ่มต้น
            <input id="reportApprovalDateFrom" type="date" lang="th-TH" class="form-control" style="display:block;width:100%;min-height:42px;box-sizing:border-box;margin-top:5px;background:#fff;color:#0f172a" oninput="onReportApprovalRangeChanged_()" onchange="onReportApprovalRangeChanged_()">
          </label>
          <label for="reportApprovalDateTo" style="flex:1;min-width:190px;font-weight:600">วันที่สิ้นสุด
            <input id="reportApprovalDateTo" type="date" lang="th-TH" class="form-control" style="display:block;width:100%;min-height:42px;box-sizing:border-box;margin-top:5px;background:#fff;color:#0f172a" oninput="onReportApprovalRangeChanged_()" onchange="onReportApprovalRangeChanged_()">
          </label>
          <button type="button" id="reportApprovalCheckBtn" class="btn btn-primary" onclick="refreshReportByApprovalDate()" disabled>ดึงข้อมูล</button>
        </div>
        <div id="reportApprovalCheckHint" style="font-size:12px;color:#795548;margin-top:8px">เลือกหน่วยงานและระบุช่วงวันที่ เช่น 1–5 ต.ค. 2569 แล้วกด “ดึงข้อมูล”</div>
        <div id="reportMonthControls" style="display:none;margin-top:14px;padding-top:12px;border-top:1px solid #e9d49a">
          <label for="reportMonthSelector" style="display:block;font-weight:600;margin-bottom:7px;color:#5d4037">เดือนปฏิบัติงานที่พบ</label>
          <select id="reportMonthSelector" class="form-control" style="width:100%;max-width:360px" onchange="renderJobCheckboxes()"><option value="">-- เลือกประจำเดือน --</option></select>
        </div>`;
        deptWrap.parentNode.insertBefore(box, deptWrap.nextSibling);
        // If a legacy month selector already existed in a hidden panel, reuse it
        // instead of leaving duplicate IDs behind.
        if (select && !box.contains(select)) {
            const replacement = box.querySelector('#reportMonthSelector');
            if (replacement) replacement.replaceWith(select);
        }
    }

    // Repair an old layout where the whole date panel is inside a hidden jobs area.
    if (box && deptWrap && deptWrap.parentNode &&
        (box.parentNode !== deptWrap.parentNode || box.previousElementSibling !== deptWrap)) {
        deptWrap.parentNode.insertBefore(box, deptWrap.nextSibling);
    }
    if (box) {
        box.hidden = false;
        box.removeAttribute('aria-hidden');
        box.style.setProperty('display', 'block', 'important');
        box.style.visibility = 'visible';
        box.style.opacity = '1';
        ['reportApprovalDateFrom', 'reportApprovalDateTo'].forEach(id => {
            const input = box.querySelector('#' + id);
            if (input) {
                input.hidden = false;
                input.style.setProperty('display', 'block', 'important');
                input.style.minHeight = '42px';
                input.style.backgroundColor = '#fff';
                input.style.color = '#0f172a';
            }
        });
        if (jobArea && jobArea.contains(box)) {
            // Fail closed: never expose jobs merely to reveal the date fields.
            jobArea.style.display = 'none';
        }
    }
    return document.getElementById('reportMonthSelector');
}

// Never show old results for another agency or date range.
let reportApprovalRefreshRequestId = 0;
let reportApprovalVerifiedKey = '';
let reportDuplicateCheckRequestId_ = 0;
let reportDuplicateCheckBusy_ = false;
function reportApprovalSelectionKey_() {
    const dept = document.getElementById('reportDeptSelector')?.value || '';
    const from = document.getElementById('reportApprovalDateFrom')?.value || '';
    const to = document.getElementById('reportApprovalDateTo')?.value || '';
    return [dept, from, to].join('|');
}
function showReportCheckedResults_(visible) {
    const container = document.getElementById('jobCheckboxContainer');
    const month = document.getElementById('reportMonthControls');
    if (month) month.style.display = visible ? 'block' : 'none';
    const area = document.getElementById('jobSelectionArea');
    if (area) area.style.display = visible ? 'block' : 'none';
    if (container) {
        container.style.display = visible ? 'block' : 'none';
        if (container.previousElementSibling) container.previousElementSibling.style.display = visible ? 'block' : 'none';
        if (container.nextElementSibling) container.nextElementSibling.style.display = visible ? 'block' : 'none';
    }
    if (!visible) {
        if (container) container.innerHTML = '';
        const preview = document.getElementById('reportPreviewArea');
        if (preview) preview.style.display = 'none';
        const noData = document.getElementById('noReportData');
        if (noData) noData.style.display = 'none';
    }
}
function invalidatePaymentReportPreview_() {
    reportDuplicateCheckRequestId_++;
    reportDuplicateCheckBusy_ = false;
    const generateButton = document.querySelector('button[onclick="generateFinancialReport()"]');
    if (generateButton) generateButton.disabled = false;
    window.paymentReportBudgetStatusReady = false;
    currentReportJobInfo = {};
    const preview = document.getElementById('reportPreviewArea');
    if (preview) preview.style.display = 'none';
    const cutButton = document.querySelector('button[onclick="confirmCutBudget()"]');
    if (cutButton) cutButton.disabled = true;
}
function invalidateReportApprovalCheck() {
    reportApprovalRefreshRequestId++;
    reportDuplicateCheckRequestId_++;
    reportDuplicateCheckBusy_ = false;
    const generateButton = document.querySelector('button[onclick="generateFinancialReport()"]');
    if (generateButton) generateButton.disabled = false;
    invalidatePaymentReportPreview_();
    reportApprovalVerifiedKey = '';
    reportMonthDeptKey = '';
    const checkBtn = document.getElementById('reportApprovalCheckBtn');
    if (checkBtn) checkBtn.disabled = false;
    showReportCheckedResults_(false);
    const hint = document.getElementById('reportApprovalCheckHint');
    if (hint) hint.textContent = 'ข้อมูลเปลี่ยนแล้ว กรุณากด “ดึงข้อมูล” เพื่อโหลดรายการใหม่';
    updateReportApprovalFetchButton_();
}
function refreshReportByApprovalDate() {
    const from = document.getElementById('reportApprovalDateFrom')?.value || '';
    const to = document.getElementById('reportApprovalDateTo')?.value || '';
    const dept = document.getElementById('reportDeptSelector')?.value || '';
    invalidateReportApprovalCheck();
    if (!dept) return showAlert('กรุณาเลือกหน่วยงานก่อนตรวจสอบ', 'warning');
    if (!from || !to) return showAlert('กรุณาเลือกวันที่เริ่มต้นและวันที่สิ้นสุดให้ครบ', 'warning');
    if (from && to && from > to) return showAlert('วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด', 'warning');
    const token = sessionStorage.getItem('sessionToken');
    if (!token) return showAlert('กรุณาเข้าสู่ระบบใหม่', 'error');
    const requestId = ++reportApprovalRefreshRequestId;
    const checkedKey = reportApprovalSelectionKey_();
    const btn = document.getElementById('reportApprovalCheckBtn');
    if (btn) btn.disabled = true;
    showLoading();
    google.script.run
        .withSuccessHandler(list => {
            hideLoading();
            if (requestId !== reportApprovalRefreshRequestId || checkedKey !== reportApprovalSelectionKey_()) return;
            if (btn) btn.disabled = false;
            if (!Array.isArray(list)) return showAlert('ข้อมูล Payroll ที่ได้รับไม่ถูกต้อง', 'error');
            reportDataCache = list;
            reportApprovalVerifiedKey = checkedKey;
            reportMonthDeptKey = dept;
            populateReportMonthOptions(dept);
            const monthSelect = document.getElementById('reportMonthSelector');
            const hint = document.getElementById('reportApprovalCheckHint');
            if (hint) hint.textContent = monthSelect && monthSelect.options.length > 1 ? 'ดึงข้อมูลสำเร็จ เลือกเดือนและรายการงานที่ต้องการออกรายงาน' : 'ตรวจสอบแล้ว ไม่พบรายการที่อนุมัติในช่วงวันที่เลือก';
            showReportCheckedResults_(true);
            renderJobCheckboxes();
        })
        .withFailureHandler(err => {
            hideLoading();
            if (requestId !== reportApprovalRefreshRequestId) return;
            if (btn) btn.disabled = false;
            showAlert('ตรวจสอบข้อมูลไม่สำเร็จ: ' + ((err && err.message) || String(err)), 'error');
        })
        .getDisbursedHistory(token, currentUser.id, {mode:'range', from, to,
            departments: dept === '__ALL_AGENCIES__' ? null : dept === WELFARE_GROUP_NAME ? WELFARE_SUB_UNITS_LIST : [dept]});
}

function populateReportMonthOptions(selectedDept) {
    const select = ensureReportMonthSelector();
    if (!select) return '';

    const monthMap = new Map();
    reportDataCache.forEach(item => {
        if (item.status !== 'อนุมัติรอกองคลังโอนเงิน' || !isReportTransferDateEmpty_(item)) return;
        if (!isReportAgencyMatch(item, selectedDept)) return;
        if (!matchesReportApprovalDate(item)) return;
        const meta = getReportMonthMeta(item);
        if (meta) monthMap.set(meta.key, meta.label);
    });

    const monthOptions = Array.from(monthMap.entries())
        .map(([key, label]) => ({ key, label }))
        .sort((a, b) => b.key.localeCompare(a.key));

    select.innerHTML = '<option value="">-- เลือกประจำเดือน --</option>';
    monthOptions.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.key;
        opt.textContent = m.label;
        select.appendChild(opt);
    });

    // เมื่อกรองวันที่อนุมัติ เลือกเดือนปฏิบัติงานที่ตรงเงื่อนไขให้ทันที
    const hasDateFilter = !!(document.getElementById('reportApprovalDateFrom')?.value || document.getElementById('reportApprovalDateTo')?.value);
    if (monthOptions.length === 1 || (hasDateFilter && monthOptions.length > 0)) {
        select.value = monthOptions[0].key;
    }

    return select.value;
}

function loadReportJobOptions() {
    ensureReportMonthSelector();
    invalidatePaymentReportPreview_();
    showLoading();
    
    const deptSelect = document.getElementById('reportDeptSelector');
    // Support older AppShell markup as well: the agency event always updates available dates.
    deptSelect.onchange = onReportAgencyChanged_;
    deptSelect.innerHTML = '<option value="">-- กรุณาเลือกหน่วยงาน --</option>';
    document.getElementById('jobSelectionArea').style.display = 'none';
    document.getElementById('reportPreviewArea').style.display = 'none';
    document.getElementById('noReportData').style.display = 'none';
    reportMonthDeptKey = '';
    reportApprovalVerifiedKey = '';
    reportApprovalRefreshRequestId++;
    const from = document.getElementById('reportApprovalDateFrom');
    const to = document.getElementById('reportApprovalDateTo');
    if (from) from.value = '';
    if (to) to.value = '';
    updateReportApprovalFetchButton_();
    // The date filter is always visible; jobs remain hidden until Fetch is clicked.
    document.getElementById('jobSelectionArea').style.display = 'none';
    ensureReportMonthSelector();
    showReportCheckedResults_(false);

    const token = sessionStorage.getItem('sessionToken');

    google.script.run.withSuccessHandler(list => {
        hideLoading();
        
        if (!Array.isArray(list) || list.length === 0) {
            reportDataCache = [];
            const hint = document.getElementById('reportApprovalCheckHint');
            if (hint) hint.textContent = 'ไม่พบรายการ Payroll หรือ Backend ไม่สามารถส่งข้อมูลมาได้ กรุณาตรวจข้อมูลและ Deployment';
            return;
        }

        reportDataCache = list; 
        const activeList = list.filter(item => item.status === 'อนุมัติรอกองคลังโอนเงิน' && isReportTransferDateEmpty_(item));
        const rawDepts = [...new Set(activeList.map(item => item.jobAgency || item.department))].sort();
        const finalOptions = new Set(["กองพัฒนานักศึกษา"]);
        let hasWelfare = false;

        rawDepts.forEach(dept => {
            if (WELFARE_SUB_UNITS_LIST.includes(dept)) {
                hasWelfare = true; 
            } else if(dept) {
                finalOptions.add(dept);
            }
        });


        const select = document.getElementById('reportDeptSelector');
        const allOpt = document.createElement('option');
        allOpt.value = '__ALL_AGENCIES__';
        allOpt.textContent = 'รวมทุกหน่วยงาน (รายการอนุมัติทั้งหมด)';
        select.appendChild(allOpt);
        if (hasWelfare) {
            const opt = document.createElement('option');
            opt.value = WELFARE_GROUP_NAME;
            opt.textContent = WELFARE_GROUP_NAME;
            opt.style.fontWeight = "bold";
            opt.style.color = "var(--secondary-color)";
            select.appendChild(opt);
        }

        // เพิ่มหน่วยงานอื่นๆ
        finalOptions.forEach(dept => {
            const opt = document.createElement('option');
            opt.value = dept;
            opt.textContent = dept;
            select.appendChild(opt);
        });

    }).withFailureHandler(err => {
        hideLoading();
        showAlert('เกิดข้อผิดพลาดในการโหลดข้อมูล: ' + err.message, 'error');
    }).getDisbursedHistory(token, currentUser.id, {mode:'options'}); // 🛡️ แนบ Token ตรงนี้
}

// --- 2. แสดง Checkbox งานตามหน่วยงาน + เดือน (รองรับเบิกย้อนหลัง) ---
function renderJobCheckboxes() {
    invalidatePaymentReportPreview_();
    const selectedDept = document.getElementById('reportDeptSelector').value;
    const container = document.getElementById('jobCheckboxContainer');
    const selectionArea = document.getElementById('jobSelectionArea');

    container.innerHTML = '';
    document.getElementById('reportPreviewArea').style.display = 'none';

    const monthSelect = ensureReportMonthSelector();
    if (!monthSelect) return;
    if (!selectedDept || !reportApprovalVerifiedKey || reportApprovalVerifiedKey !== reportApprovalSelectionKey_()) {
        invalidateReportApprovalCheck();
        return;
    }
    showReportCheckedResults_(true);

    const selectedMonthKey = monthSelect.value;
    if (!selectedMonthKey) {
        container.innerHTML = '<div style="text-align:center;color:#8d6e63;padding:16px;">กรุณาเลือก <b>ประจำเดือน</b> ที่ต้องการสร้างรายงาน</div>';
        return;
    }

    // กรองตาม สถานะ + หน่วยงาน + เดือนของ WorkDate
    const jobsInDept = reportDataCache.filter(item => {
        if (item.status !== 'อนุมัติรอกองคลังโอนเงิน' || !isReportTransferDateEmpty_(item)) return false;
        if (!isReportAgencyMatch(item, selectedDept)) return false;
        if (!matchesReportApprovalDate(item)) return false;
        const meta = getReportMonthMeta(item);
        return meta && meta.key === selectedMonthKey;
    });

    const uniqueJobs = [...new Set(jobsInDept.map(item => {
        if (selectedDept === WELFARE_GROUP_NAME || selectedDept === '__ALL_AGENCIES__') {
            return `[${item.jobAgency}] ${item.jobTitle}`;
        }
        return item.jobTitle;
    }))].sort();

    if (uniqueJobs.length === 0) {
        container.innerHTML = '<div style="text-align:center; color:#999; padding:10px;">ไม่พบรายการที่ตรงกับหน่วยงาน เดือนปฏิบัติงาน และวันที่อนุมัติที่เลือก</div>';
    } else {
        container.innerHTML = `
            <div style="padding-bottom:10px; border-bottom:1px solid #eee; margin-bottom:10px;">
                <label style="display: flex; align-items: center; cursor: pointer; font-weight: bold; color:#0d47a1;">
                    <input type="checkbox" onchange="toggleAllJobs(this)" style="width: 18px; height: 18px; margin-right: 10px;">
                    เลือกทั้งหมด (${uniqueJobs.length} งาน)
                </label>
            </div>
        `;

        uniqueJobs.forEach(displayTitle => {
            let realValue = displayTitle;
            let showText = displayTitle;

            if ((selectedDept === WELFARE_GROUP_NAME || selectedDept === '__ALL_AGENCIES__') && displayTitle.startsWith('[')) {
                const parts = displayTitle.split('] ');
                if(parts.length > 1) realValue = parts[1];
            }

            const wrapper = document.createElement('div');
            wrapper.style.padding = '5px 0';
            wrapper.style.borderBottom = '1px solid #f0f0f0';
            wrapper.innerHTML = `
                <label style="display: flex; align-items: center; cursor: pointer; margin: 0; font-weight: normal;">
                    <input type="checkbox" class="job-checkbox" value="${realValue}" data-display="${showText}" onchange="invalidatePaymentReportPreview_()" style="width: 18px; height: 18px; margin-right: 10px;">
                    ${showText}
                </label>
            `;
            container.appendChild(wrapper);
        });
    }
}

function toggleAllJobs(source) {
    const checkboxes = document.querySelectorAll('.job-checkbox');
    checkboxes.forEach(cb => cb.checked = source.checked);
}

// --- Helper: เลือกทั้งหมด / ล้างเลือก ---
function toggleAllJobs() {
    const checkboxes = document.querySelectorAll('.job-checkbox');
    // เช็คว่ามีตัวไหนยังไม่ติ๊กไหม
    const hasUnchecked = Array.from(checkboxes).some(cb => !cb.checked);
    
    checkboxes.forEach(cb => cb.checked = hasUnchecked);
    invalidatePaymentReportPreview_();
}

// --- 3. สร้างรายงาน: บังคับเลือกเดือนก่อนสร้าง ---
function generateFinancialReport() {
    if (!reportApprovalVerifiedKey || reportApprovalVerifiedKey !== reportApprovalSelectionKey_()) {
        return showAlert('กรุณาเลือกวันที่และกดตรวจสอบรายการก่อนสร้างรายงาน', 'warning');
    }
    const selectedDept = document.getElementById('reportDeptSelector').value;
    const monthSelect = document.getElementById('reportMonthSelector');
    const selectedMonthKey = monthSelect ? monthSelect.value : '';
    const dateFrom = document.getElementById('reportApprovalDateFrom')?.value || '';
    const dateTo = document.getElementById('reportApprovalDateTo')?.value || '';
    if (dateFrom && dateTo && dateFrom > dateTo) {
        showAlert('ช่วงวันที่อนุมัติไม่ถูกต้อง: วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด', 'warning');
        return;
    }

    if (!selectedDept) {
        showAlert('กรุณาเลือกหน่วยงาน', 'warning');
        return;
    }
    if (!selectedMonthKey) {
        showAlert('กรุณาเลือกประจำเดือนที่ต้องการสร้างรายงาน', 'warning');
        return;
    }

    const checkedBoxes = document.querySelectorAll('.job-checkbox:checked');
    const selectedJobs = Array.from(checkedBoxes).map(cb => cb.value);

    if (selectedJobs.length === 0) {
        showAlert('กรุณาเลือกงานอย่างน้อย 1 งาน', 'warning');
        return;
    }

    const uniqueNames = [...new Set(selectedJobs)];
    if (selectedDept === '__ALL_AGENCIES__') {
        requestReportDuplicateCheck_(selectedDept, selectedJobs, 'มหาวิทยาลัยอุบลราชธานี', selectedMonthKey);
        return;
    }

    if (uniqueNames.length === 1) {
        requestReportDuplicateCheck_(selectedDept, selectedJobs, uniqueNames[0], selectedMonthKey);
    } else {
        const options = {};
        uniqueNames.forEach(name => { options[name] = name; });

        Swal.fire({
            title: 'เลือกชื่องานสำหรับหัวรายงาน',
            text: 'คุณเลือกงานที่มีชื่อต่างกัน กรุณาระบุชื่อที่จะแสดงบนหัวรายงาน',
            input: 'select',
            inputOptions: options,
            inputValue: uniqueNames[0],
            showCancelButton: true,
            confirmButtonText: 'สร้างรายงาน',
            cancelButtonText: 'ยกเลิก',
            inputValidator: (value) => {
                if (!value) return 'กรุณาเลือกชื่องาน';
            }
        }).then((result) => {
            if (result.isConfirmed) {
                requestReportDuplicateCheck_(selectedDept, selectedJobs, result.value, selectedMonthKey);
            }
        });
    }
}
/* --- ฟังก์ชันคำนวณยอดเงินและอัปเดตหน้าจอ (หัวใจสำคัญของการตัดงบ) --- */
function updatePrintPreview() {
    // Keep the printed heading consistent with the selected reporting scope.
    const reportAgencySelect = document.getElementById('reportDeptSelector');
    const reportUnitName = document.getElementById('repUnitName');
    if (reportAgencySelect && reportUnitName && reportAgencySelect.value === '__ALL_AGENCIES__') {
        reportUnitName.textContent = 'มหาวิทยาลัยอุบลราชธานี';
    }

    // Helper: ฟังก์ชันจัดรูปแบบตัวเลข (ไม่มีทศนิยม)
    const fmt = (num) => Number(num).toLocaleString('en-US', { maximumFractionDigits: 0 });

    // 1. ดึงค่าจากช่อง Input (แผงควบคุมสีเหลือง)
    const runNo = document.getElementById('inputRunNo').value;
    const month = document.getElementById('inputMonth').value;
    
    // แปลงค่าเงินเป็นตัวเลข (ถ้าช่องว่างให้เป็น 0)
    const allocated = parseFloat(document.getElementById('inputAllocated').value) || 0;
    const prevBalance = parseFloat(document.getElementById('inputPrevBalance').value) || 0;
    
    // ดึงรหัสแหล่งเงิน
    const sourceCode = document.getElementById('inputSourceCode').value; 

    // 2. ดึงยอดเบิกจ่ายครั้งนี้จากตาราง (ลบลูกน้ำออกก่อนคำนวณ)
    const currentText = document.getElementById('repGrandTotal').innerText.replace(/,/g, '');
    const currentWithdrawal = parseFloat(currentText) || 0;

    // 3. คำนวณยอดคงเหลือสุทธิ
    const alreadyWithdrawn = Number(document.getElementById('inputAlreadyWithdrawn')?.value || 0);
    const newBalance = prevBalance - currentWithdrawal;
    const year = Number(document.getElementById('inputFiscalYear')?.value || 2570);

    // 4. แสดงผลลงในกระดาษพิมพ์ (ใช้ fmt เพื่อตัดทศนิยม)
    // ส่วนบนขวา
    if(document.getElementById('printRunNo')) document.getElementById('printRunNo').innerText = runNo;
    if(document.getElementById('printYear')) document.getElementById('printYear').innerText = year;
    if(document.getElementById('printAlreadyWithdrawn')) document.getElementById('printAlreadyWithdrawn').innerText = fmt(alreadyWithdrawn);
    
    // ส่วนหัวกระดาษ
    if(document.getElementById('printMonthLabel')) document.getElementById('printMonthLabel').innerText = month;
    
    // ส่วนสรุปยอดเงินด้านล่าง
    if(document.getElementById('printAllocated')) document.getElementById('printAllocated').innerText = fmt(allocated);
    if(document.getElementById('printPrevBalance')) document.getElementById('printPrevBalance').innerText = fmt(prevBalance);
    if(document.getElementById('printCurrentWithdrawal')) document.getElementById('printCurrentWithdrawal').innerText = fmt(currentWithdrawal);
    
    // ยอดคงเหลือสุทธิ (แสดงค่าติดลบได้ถ้ามี)
    if(document.getElementById('printNewBalance')) document.getElementById('printNewBalance').innerText = fmt(newBalance);

    // รหัสแหล่งเงิน
    if(document.getElementById('printSourceCodeDisplay')) document.getElementById('printSourceCodeDisplay').innerText = sourceCode;
}

function reportDuplicateEscape_(value) {
    return String(value == null ? '-' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showReportDuplicateConflicts_(conflicts, totalCount) {
    const rows = (conflicts || []).slice(0, 60).map((item, index) => {
        const kind = item.kind === 'review' ? 'ต้องตรวจสอบช่วงเวลา' : 'ช่วงเวลาทับซ้อน';
        return `<tr>
          <td style="padding:7px;border:1px solid #e2e8f0">${index + 1}</td>
          <td style="padding:7px;border:1px solid #e2e8f0;white-space:nowrap">${reportDuplicateEscape_(item.studentId)}</td>
          <td style="padding:7px;border:1px solid #e2e8f0;white-space:nowrap">#${reportDuplicateEscape_(item.candidateRowNo)}${item.otherRowNo ? ' ↔ #' + reportDuplicateEscape_(item.otherRowNo) : ''}</td>
          <td style="padding:7px;border:1px solid #e2e8f0;white-space:nowrap">${reportDuplicateEscape_(item.workDate)}</td>
          <td style="padding:7px;border:1px solid #e2e8f0">${reportDuplicateEscape_(item.candidateSession)}<br><small>${reportDuplicateEscape_(item.candidateJob)} · ${reportDuplicateEscape_(item.candidateStatus)}</small></td>
          <td style="padding:7px;border:1px solid #e2e8f0">${reportDuplicateEscape_(item.otherSession)}<br><small>${reportDuplicateEscape_(item.otherJob)} · ${reportDuplicateEscape_(item.otherStatus)}</small></td>
          <td style="padding:7px;border:1px solid #e2e8f0;color:${item.kind === 'review' ? '#92400e' : '#b91c1c'}">${kind}</td>
        </tr>`;
    }).join('');
    const more = Number(totalCount || (conflicts || []).length) > 60
        ? `<p style="margin-top:8px;color:#64748b">แสดง 60 รายการแรก จากทั้งหมด ${Number(totalCount || conflicts.length)} รายการ</p>` : '';
    Swal.fire({
        icon: 'error',
        title: 'พบรายการเบิกจ่ายซ้ำซ้อน',
        width: 1050,
        html: `<div style="text-align:left">
          <p>ระบบไม่อนุญาตให้สร้างรายงาน เนื่องจากพบนักศึกษาที่มีรายการวันและช่วงเวลาซ้ำกัน หรือมีข้อมูลช่วงเวลาเดิมไม่ชัดเจน</p>
          <div style="max-height:48vh;overflow:auto">
            <table style="width:100%;border-collapse:collapse;font-size:12px">
              <thead><tr style="background:#f1f5f9">
                <th style="padding:7px;border:1px solid #e2e8f0">#</th>
                <th style="padding:7px;border:1px solid #e2e8f0">รหัสนักศึกษา</th>
                <th style="padding:7px;border:1px solid #e2e8f0">แถว Payroll</th>
                <th style="padding:7px;border:1px solid #e2e8f0">วันที่ปฏิบัติงาน</th>
                <th style="padding:7px;border:1px solid #e2e8f0">รายการที่เลือก</th>
                <th style="padding:7px;border:1px solid #e2e8f0">รายการเดิม/รายการคู่กัน</th>
                <th style="padding:7px;border:1px solid #e2e8f0">ผลตรวจสอบ</th>
              </tr></thead><tbody>${rows}</tbody>
            </table>
          </div>${more}
          <p style="margin-top:10px;color:#475569">กรุณาตรวจสอบรายการใน Payroll และแก้ไข/ยกเลิกรายการที่ผิดก่อนสร้างรายงานใหม่</p>
        </div>`,
        confirmButtonText: 'รับทราบและกลับไปตรวจสอบ',
        showDenyButton: typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin' && typeof window.openPaymentCorrectionDuplicates === 'function',
        denyButtonText: 'ไปหน้าจัดการรายการซ้ำ'
    }).then(result => {
        if (result.isDenied && typeof window.openPaymentCorrectionDuplicates === 'function') {
            window.openPaymentCorrectionDuplicates();
        }
    });
}

function requestReportDuplicateCheck_(selectedDept, selectedJobs, finalJobTitle, selectedMonthKey) {
    if (reportDuplicateCheckBusy_) return;
    if (!reportApprovalVerifiedKey || reportApprovalVerifiedKey !== reportApprovalSelectionKey_()) {
        showAlert('ข้อมูลการตรวจสอบเปลี่ยนแปลงแล้ว กรุณากดดึงข้อมูลใหม่ก่อนสร้างรายงาน', 'warning');
        return;
    }
    const currentMonthKey = document.getElementById('reportMonthSelector')?.value || '';
    const currentSelectedJobs = Array.from(document.querySelectorAll('.job-checkbox:checked')).map(cb => cb.value);
    const selectedNow = [...currentSelectedJobs].sort().join('|');
    const selectedBefore = [...selectedJobs].sort().join('|');
    if (currentMonthKey !== selectedMonthKey || selectedNow !== selectedBefore) {
        showAlert('รายการที่เลือกมีการเปลี่ยนแปลง กรุณากดสร้างรายงานใหม่อีกครั้ง', 'warning');
        return;
    }

    const candidates = reportDataCache.filter(item => {
        const meta = getReportMonthMeta(item);
        return isReportAgencyMatch(item, selectedDept) &&
            selectedJobs.includes(item.jobTitle) &&
            item.status === 'อนุมัติรอกองคลังโอนเงิน' &&
            isReportTransferDateEmpty_(item) &&
            matchesReportApprovalDate(item) &&
            meta && meta.key === selectedMonthKey;
    });

    if (!candidates.length) {
        showAlert('ไม่พบรายการที่สามารถนำไปสร้างรายงานได้ กรุณาตรวจสอบตัวกรองอีกครั้ง', 'warning');
        return;
    }

    const itemIds = [...new Set(candidates.map(item => String(item.payrollRowKey || '').trim()).filter(Boolean))];
    if (itemIds.length !== candidates.length || itemIds.some(id => !/^PAYROW-[1-9]\d*$/.test(id))) {
        showAlert('ข้อมูลอ้างอิงแถว Payroll ไม่ครบหรือซ้ำกัน ระบบยกเลิกการสร้างรายงานเพื่อป้องกันการเบิกผิดรายการ', 'error');
        return;
    }

    const token = sessionStorage.getItem('sessionToken');
    if (!token) {
        showAlert('กรุณาเข้าสู่ระบบใหม่', 'error');
        return;
    }

    invalidatePaymentReportPreview_();
    const requestId = ++reportDuplicateCheckRequestId_;
    const checkedKey = reportApprovalSelectionKey_();
    const generateButton = document.querySelector('button[onclick="generateFinancialReport()"]');
    reportDuplicateCheckBusy_ = true;
    if (generateButton) generateButton.disabled = true;
    showLoading();

    google.script.run
        .withSuccessHandler(result => {
            hideLoading();
            if (requestId !== reportDuplicateCheckRequestId_ || checkedKey !== reportApprovalSelectionKey_() ||
                checkedKey !== reportApprovalVerifiedKey) return;
            reportDuplicateCheckBusy_ = false;
            if (generateButton) generateButton.disabled = false;

            if (!result || result.success !== true) {
                showAlert('ตรวจสอบรายการซ้ำไม่สำเร็จ: ' + (result && result.message ? result.message : 'Backend ไม่ตอบรับการตรวจสอบ'), 'error');
                return;
            }
            if (Array.isArray(result.conflicts) && result.conflicts.length) {
                showReportDuplicateConflicts_(result.conflicts, result.totalConflicts);
                return;
            }
            renderReportWithTitle(selectedDept, selectedJobs, finalJobTitle, selectedMonthKey, result.budgetStatus);
        })
        .withFailureHandler(error => {
            hideLoading();
            if (requestId !== reportDuplicateCheckRequestId_) return;
            reportDuplicateCheckBusy_ = false;
            if (generateButton) generateButton.disabled = false;
            showAlert('ระบบตรวจสอบรายการซ้ำขัดข้อง จึงยกเลิกการสร้างรายงานเพื่อความปลอดภัย: ' +
                ((error && error.message) || String(error)), 'error');
        })
        .checkPaymentReportDuplicates(token, itemIds, true);
}

// Optional, document-only signer overrides. Reset for every newly generated report.
function initPaymentReportSigners_() {
    const preview = document.getElementById('reportPreviewArea');
    const footer = document.querySelector('#printArea .report-footer');
    const source = document.getElementById('inputSourceCode');
    const settings = source && source.closest('.form-grid');
    if (!preview || !footer || !settings || !preview.contains(settings)) return;

    // Use the actual original names/positions in the existing printed template.
    // Identify each signature block by its fixed role label, not by personal names.
    const roles = ['ผู้บันทึกข้อมูล', 'ผู้รับรองข้อมูลถูกต้อง', 'ผู้อนุมัติ'];
    const blocks = roles.map(role => {
        const label = Array.from(footer.querySelectorAll('div')).find(node =>
            node.children.length === 0 && node.textContent.trim() === role);
        const line = label && label.parentElement;
        const block = line && line.parentElement;
        if (!block || block.children.length !== 3 || block.firstElementChild !== line) return null;
        const name = block.children[1], position = block.children[2];
        if (!name.hasAttribute('data-pr-signer-original')) {
            name.setAttribute('data-pr-signer-original', name.textContent.trim().replace(/^\((.*)\)$/, '$1').trim());
        }
        if (!position.hasAttribute('data-pr-signer-original')) {
            position.setAttribute('data-pr-signer-original', position.textContent.trim());
        }
        return {role, name, position,
            defaultName: name.getAttribute('data-pr-signer-original'),
            defaultPosition: position.getAttribute('data-pr-signer-original')};
    });
    if (blocks.some(block => !block)) return;

    const previous = document.getElementById('paymentReportSignerEditor');
    if (previous) previous.remove();
    const details = document.createElement('details');
    details.id = 'paymentReportSignerEditor';
    details.style.cssText = 'margin-top:16px;padding:12px 14px;border:1px solid #cbddeb;border-radius:10px;background:#fff;color:#174e79;';
    const summary = document.createElement('summary');
    summary.style.cssText = 'cursor:pointer;font-weight:600;line-height:1.6;';
    summary.textContent = 'ตั้งค่าผู้ลงนาม (กรณีปฏิบัติหน้าที่แทน)';
    details.appendChild(summary);
    const note = document.createElement('p');
    note.style.cssText = 'margin:8px 0 12px;font-size:13px;color:#526579;line-height:1.65;';
    note.textContent = 'หากใช้ผู้ลงนามตามปกติ ไม่ต้องแก้ไข ระบบใช้ชื่อและตำแหน่งเดิมโดยอัตโนมัติ การแก้ไขมีผลเฉพาะเอกสารฉบับนี้ ไม่ใช่การอนุมัติหรือมอบอำนาจในระบบ หากเว้นช่องว่างจะใช้ค่าเดิม';
    details.appendChild(note);
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px;';
    details.appendChild(grid);
    const editors = blocks.map((block, index) => {
        const card = document.createElement('div');
        card.style.cssText = 'min-width:0;background:#f5f8fc;border:1px solid #e0e9f2;border-radius:8px;padding:12px;';
        const heading = document.createElement('div');
        heading.style.cssText = 'font-weight:600;margin-bottom:8px;color:#174e79;';
        heading.textContent = (index + 1) + '. ' + block.role;
        card.appendChild(heading);
        const makeInput = (labelText, key, original, limit) => {
            const label = document.createElement('label');
            const id = 'paymentReportSigner' + (index + 1) + key;
            label.htmlFor = id;
            label.textContent = labelText;
            label.style.cssText = 'display:block;font-size:13px;font-weight:500;margin:8px 0 4px;color:#334155;';
            const input = document.createElement('input');
            input.id = id;
            input.type = 'text';
            input.value = original;
            input.placeholder = original;
            input.maxLength = limit;
            input.autocomplete = 'off';
            input.style.cssText = 'display:block;width:100%;min-width:0;box-sizing:border-box;padding:9px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#172b44;font:inherit;font-size:14px;';
            card.appendChild(label);
            card.appendChild(input);
            return input;
        };
        const nameInput = makeInput('ชื่อ–นามสกุล (พร้อมคำนำหน้า)', 'Name', block.defaultName, 180);
        const positionInput = makeInput('ตำแหน่ง', 'Position', block.defaultPosition, 240);
        const sync = () => {
            const name = nameInput.value.trim().replace(/^\((.*)\)$/, '$1').trim() || block.defaultName;
            const position = positionInput.value.trim() || block.defaultPosition;
            // Plain text only; do not interpret user-entered markup.
            block.name.textContent = '(' + name + ')';
            block.position.textContent = position;
            [block.name, block.position].forEach(node => {
                node.style.whiteSpace = 'normal';
                node.style.overflowWrap = 'anywhere';
                node.style.maxWidth = '100%';
                node.style.textAlign = 'center';
            });
        };
        nameInput.addEventListener('input', sync);
        positionInput.addEventListener('input', sync);
        grid.appendChild(card);
        sync();
        return {reset: () => {nameInput.value = block.defaultName; positionInput.value = block.defaultPosition; sync();}};
    });
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between;margin-top:12px;';
    const hint = document.createElement('span');
    hint.style.cssText = 'font-size:12px;color:#526579;';
    hint.textContent = 'แสดงผลในตัวอย่างรายงานทันที และใช้ค่าเดิมเมื่อสร้างรายงานใหม่';
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = 'คืนค่าผู้ลงนามเดิมทั้งหมด';
    reset.style.cssText = 'border:1px solid #b6cde1;background:#fff;color:#174e79;border-radius:6px;padding:8px 12px;font:inherit;font-size:13px;cursor:pointer;';
    reset.addEventListener('click', () => editors.forEach(editor => editor.reset()));
    actions.appendChild(hint);
    actions.appendChild(reset);
    details.appendChild(actions);
    // Existing print CSS hides the entire settings panel; printArea itself only contains text.
    settings.insertAdjacentElement('afterend', details);
}

// --- แก้ไขฟังก์ชัน renderReportWithTitle (ปรับสัดส่วนตามรูปภาพ และย่อชื่อคณะ) ---
function renderReportWithTitle(selectedDept, selectedJobs, finalJobTitle, selectedMonthKey, budgetStatus) {
    const isWelfareMode = (selectedDept === WELFARE_GROUP_NAME || selectedDept === '__ALL_AGENCIES__');

    // 1. กรองข้อมูลตาม หน่วยงาน + ชื่องาน + สถานะ + เดือนที่เลือก
    selectedMonthKey = selectedMonthKey || (document.getElementById('reportMonthSelector') ? document.getElementById('reportMonthSelector').value : '');
    const filtered = reportDataCache.filter(item => {
        const meta = getReportMonthMeta(item);
        return isReportAgencyMatch(item, selectedDept) &&
               selectedJobs.includes(item.jobTitle) &&
               item.status === 'อนุมัติรอกองคลังโอนเงิน' &&
               isReportTransferDateEmpty_(item) &&
               matchesReportApprovalDate(item) &&
               meta && meta.key === selectedMonthKey;
    });

    if(filtered.length === 0) {
        document.getElementById('reportPreviewArea').style.display = 'none';
        document.getElementById('noReportData').style.display = 'block';
        return;
    }

    document.getElementById('noReportData').style.display = 'none';
    document.getElementById('reportPreviewArea').style.display = 'block';
    initPaymentReportSigners_();

    // 2. รวมข้อมูลยอดเงิน (Aggregation)
    const studentMap = new Map();
    filtered.forEach(item => {
        const sid = String(item.studentId).trim();
        const key = isWelfareMode ? `${sid}_${item.jobAgency}` : sid;

        if(!studentMap.has(key)) {
            studentMap.set(key, {
                studentId: item.studentId,
                fullName: item.studentName || '-', 
                faculty: item.userFaculty || item.faculty || '-', 
                promptPay: item.promptPay || '-',
                email: item.email || '-',
                phone: item.phone || '-',
                totalAmount: 0,
                agency: item.jobAgency 
            });
        }
        const current = studentMap.get(key);
        if ((!current.email || current.email === '-') && item.email) current.email = item.email;
        if ((!current.phone || current.phone === '-') && item.phone) current.phone = item.phone;
        current.totalAmount += Number(item.amount || 0);
    });

// กำหนดลำดับคณะตามภาพที่คุณต้องการ
    const facultyOrder = [
        "วิทยาศาสตร์",
        "เกษตรศาสตร์",
        "วิศวกรรมศาสตร์",
        "ศิลปศาสตร์",
        "เภสัชศาสตร์",
        "บริหารศาสตร์",
        "พยาบาลศาสตร์",
        "วิทยาลัยแพทยศาสตร์และการสาธารณสุข",
        "ศิลปประยุกต์และสถาปัตยกรรมศาสตร์",
        "นิติศาสตร์",
        "รัฐศาสตร์",
        "ศึกษาศาสตร์" // เผื่อไว้กรณีมีคณะอื่น
    ];

    const aggregatedData = Array.from(studentMap.values()).sort((a,b) => {
        // 1. (สำหรับงานสวัสดิการ) ให้จัดกลุ่มตามหน่วยงานย่อยก่อน
        if (isWelfareMode) {
            const agencyCompare = String(a.agency).localeCompare(String(b.agency));
            if (agencyCompare !== 0) return agencyCompare;
        }

        // 2. จัดกลุ่มตามคณะ (ตามลำดับใน facultyOrder)
        let facA = String(a.faculty || '').replace(/^คณะ/, '').trim();
        let facB = String(b.faculty || '').replace(/^คณะ/, '').trim();

        let idxA = facultyOrder.indexOf(facA);
        let idxB = facultyOrder.indexOf(facB);

        // ถ้าหาชื่อคณะไม่เจอใน Array ให้เด้งไปอยู่ล่างสุด
        if (idxA === -1) idxA = 999;
        if (idxB === -1) idxB = 999;

        if (idxA !== idxB) {
            return idxA - idxB;
        }

        // 3. ภายในคณะเดียวกัน ให้เรียงตามรหัสนักศึกษา (จากน้อยไปมาก 65, 66, 67...)
        return String(a.studentId).localeCompare(String(b.studentId));
    });
    
    // 3. ตั้งค่าส่วนหัวรายงาน
    document.getElementById('repUnitName').textContent = selectedDept === '__ALL_AGENCIES__' ? 'มหาวิทยาลัยอุบลราชธานี' : (isWelfareMode ? 'งานสวัสดิการนักศึกษา' : getOfficialAgencyName(selectedDept));
    
    const selectedMonthLabel = formatReportMonthLabel(selectedMonthKey);
    document.getElementById('inputMonth').value = selectedMonthLabel;
    if(document.getElementById('printMonthLabel')) document.getElementById('printMonthLabel').textContent = selectedMonthLabel;

    const fmt = (num) => Number(num).toLocaleString('en-US', { maximumFractionDigits: 0 });

    let colWidths = {};
    
    if (isWelfareMode) {
        // งานสวัสดิการ: ให้พื้นที่ "หน่วยงาน" เยอะที่สุด
        colWidths = {
            no: "5%",       // ลำดับ
            agency: "23%",  // หน่วยงาน (เพิ่มเป็น 25% เพื่อรองรับชื่อยาวๆ)
            id: "13%",      // รหัสนักศึกษา (ปรับให้พอดีกับเลข 11 หลัก)
            name: "22%",    // ชื่อ-สกุล
            faculty: "13%", // คณะ (ลดลงนิดหน่อยเพื่อแบ่งให้หน่วยงาน)
            pp: "12%",      // พร้อมเพย์
            amt: "12%"      // เงิน
        };
    } else {
        // งานปกติ (ไม่มีคอลัมน์หน่วยงาน)
        colWidths = {
            no: "5%",
            id: "15%",
            name: "30%",   
            faculty: "20%",
            pp: "15%",
            amt: "15%"
        };
    }

    // 4. สร้าง Header ตาราง
    const thead = document.querySelector('#printArea thead tr');
    let headerHTML = `
        <th style="width: ${colWidths.no}; text-align: center; white-space: nowrap;">ลำดับ</th>
        ${isWelfareMode ? `<th style="width: ${colWidths.agency}; text-align: center;">หน่วยงาน</th>` : ''}
        <th style="width: ${colWidths.id}; text-align: center; white-space: nowrap;">รหัสนักศึกษา</th>
        <th style="width: ${colWidths.name}; text-align: center;">ชื่อผู้รับเงิน</th>
        <th style="width: ${colWidths.faculty}; text-align: center;">คณะ</th>
        <th style="width: ${colWidths.pp}; text-align: center;">เลขบัญชี (พร้อมเพย์)</th>
        <th style="width: ${colWidths.amt}; text-align: center; white-space: nowrap;">จำนวนเงิน (บาท)</th>
    `;
    thead.innerHTML = headerHTML;

    const tbody = document.getElementById('reportTableBody');
    tbody.innerHTML = '';
    let grandTotal = 0;

    aggregatedData.forEach((st, index) => {
        const tr = document.createElement('tr');
        grandTotal += st.totalAmount;

        const subUnitCell = isWelfareMode ? `<td style="text-align: left; vertical-align: top; padding-left:5px;">${st.agency}</td>` : '';

        // 🌟 --- ระบบจัดการย่อชื่อคณะ (กันตารางทะลุ/ตกบรรทัด) --- 🌟
        let displayFaculty = st.faculty;
        if (displayFaculty === 'วิทยาลัยแพทยศาสตร์และการสาธารณสุข') {
            displayFaculty = 'วิทยาลัยแพทยศาสตร์ฯ';
        }
        // -----------------------------------------------------

        tr.innerHTML = `
            <td style="text-align: center; vertical-align: top;">${index + 1}</td>
            ${subUnitCell}
            <td style="text-align: center; vertical-align: top;">${st.studentId}</td>
            <td style="text-align: left; vertical-align: top;">${st.fullName}</td>
            <td style="text-align: left; vertical-align: top;">${displayFaculty}</td>
            <td style="text-align: center; vertical-align: top;">${st.promptPay}</td>
            <td style="text-align: right; vertical-align: top;">${fmt(st.totalAmount)}</td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('repGrandTotal').textContent = fmt(grandTotal);
    if (typeof BAHTTEXT === 'function') {
        document.getElementById('printBahtText').innerText = BAHTTEXT(grandTotal);
    }
    
    const footerLabelCell = document.querySelector('#printArea tfoot tr td:first-child');
    if(footerLabelCell) {
        footerLabelCell.colSpan = isWelfareMode ? 5 : 4; 
    }

    currentReportJobInfo = {
        jobTitle: finalJobTitle,
        data: aggregatedData,
        isWelfareMode: isWelfareMode,
        department: selectedDept,
        monthKey: selectedMonthKey,
        monthLabel: selectedMonthLabel,
        itemIds: [...new Set(filtered.map(x => String(x.payrollRowKey || '').trim()))].filter(Boolean)
    };

    // No stale placeholders: status must come from authenticated Backend before printing or cutting budget.
    window.paymentReportBudgetStatusReady = false;
    document.getElementById('approvedBudgetSyncNote')?.remove();
    ['inputRunNo','inputAllocated','inputPrevBalance','inputAlreadyWithdrawn'].forEach(id => {
        const node = document.getElementById(id);
        if (node) node.value = '';
    });
    const cutButton = document.querySelector('button[onclick="confirmCutBudget()"]');
    if (cutButton) cutButton.disabled = true;
    const budgetPreviewId = reportDuplicateCheckRequestId_;
    const applyBudgetStatus = res => {
        if (budgetPreviewId !== reportDuplicateCheckRequestId_) return;
        if (!res || res.success !== true || !Number.isInteger(Number(res.runNo)) || Number(res.runNo) < 1 ||
            !Number.isFinite(Number(res.allocated)) || Number(res.allocated) <= 0 ||
            !Number.isFinite(Number(res.prevBalance)) || Number(res.prevBalance) < 0 ||
            !Number.isInteger(Number(res.year))) {
            showAlert('โหลดเลขครั้งที่และงบประมาณได้รับจัดสรรไม่สำเร็จ: ' +
                (res && res.message ? res.message : 'ข้อมูลจาก Backend ไม่ครบหรือไม่ถูกต้อง กรุณาตรวจสอบ Deployment'), 'error');
            return;
        }
        document.getElementById('inputRunNo').value = res.runNo;
        document.getElementById('inputPrevBalance').value = res.prevBalance;
        document.getElementById('inputAllocated').value = res.allocated;
        if (document.getElementById('inputFiscalYear')) document.getElementById('inputFiscalYear').value = res.year;
        if (document.getElementById('inputAlreadyWithdrawn')) document.getElementById('inputAlreadyWithdrawn').value = res.withdrawnBefore;
        // Keep document balances separate from the approved-payroll balance (no double deduction).
        let syncNote=document.getElementById('approvedBudgetSyncNote');
        if(!syncNote){syncNote=document.createElement('div');syncNote.id='approvedBudgetSyncNote';syncNote.style.cssText='font-size:13px;color:#0d47a1;margin:8px 0;line-height:1.6';document.getElementById('inputAllocated').closest('div').appendChild(syncNote);}
        const moneySync=v=>Number(v).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
        syncNote.textContent=Number.isFinite(res.approvedTotal)&&Number.isFinite(res.approvedBalance)?'อนุมัติสะสม '+moneySync(res.approvedTotal)+' บาท | คงเหลือตาม Dashboard '+moneySync(res.approvedBalance)+' บาท | ยอดในเอกสารอิงการตัดงบจริง':'';
        window.paymentReportBudgetStatusReady = true;
        if (cutButton) cutButton.disabled = false;
        updatePrintPreview();
    };
    if (budgetStatus !== undefined) {
        applyBudgetStatus(budgetStatus);
    } else {
        showLoading();
        google.script.run.withSuccessHandler(res => {
            hideLoading();
            applyBudgetStatus(res);
        }).withFailureHandler(err => {
            hideLoading();
            if (budgetPreviewId !== reportDuplicateCheckRequestId_) return;
            showAlert('ไม่สามารถโหลดงบประมาณประจำปีและเลขครั้งที่จาก Backend: ' + (err && err.message ? err.message : String(err)), 'error');
        }).getLatestBudgetStatus(sessionStorage.getItem('sessionToken'));
    }
}

// --- ฟังก์ชันดาวน์โหลดรายงานเบิกจ่าย ฉบับ Excel (.xls) แก้หน้าขาว 100% ---
// Real Office Open XML (.xlsx) export; no CDN or external library required.
// All personal identifiers are explicitly serialized as Excel text cells.
function paymentReportXlsxEscape_(value) {
    const normalized = String(value == null || value === '' ? '-' : value)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
    return normalized.replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function paymentReportXlsxCol_(columnIndex) {
    let n = columnIndex, result = '';
    while (n > 0) {
        n--;
        result = String.fromCharCode(65 + (n % 26)) + result;
        n = Math.floor(n / 26);
    }
    return result;
}

function paymentReportXlsxCell_(row, column, value, style, numeric) {
    const reference = paymentReportXlsxCol_(column) + row;
    const numberValue = Number(value);
    if (numeric && Number.isFinite(numberValue)) {
        return `<c r="${reference}" s="${style}" t="n"><v>${numberValue}</v></c>`;
    }
    // inlineStr prevents Excel from interpreting =, + and other user text as a formula.
    return `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${paymentReportXlsxEscape_(value)}</t></is></c>`;
}

function paymentReportXlsxZip_(entries) {
    const encoder = new TextEncoder();
    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let crc = n;
        for (let k = 0; k < 8; k++) crc = (crc & 1) ? (0xEDB88320 ^ (crc >>> 1)) : (crc >>> 1);
        crcTable[n] = crc >>> 0;
    }
    const chunks = [], centralEntries = [];
    const dosDate = 0x0021; // Valid ZIP date: 1980-01-01 (year=0, month=1, day=1)
    let offset = 0;
    Object.keys(entries).forEach(name => {
        const path = encoder.encode(name);
        const payload = encoder.encode(entries[name]);
        let crc = 0xFFFFFFFF;
        for (let j = 0; j < payload.length; j++) crc = crcTable[(crc ^ payload[j]) & 0xFF] ^ (crc >>> 8);
        crc = (crc ^ 0xFFFFFFFF) >>> 0;
        const local = new Uint8Array(30 + path.length);
        const l = new DataView(local.buffer);
        l.setUint32(0, 0x04034B50, true);
        l.setUint16(4, 20, true); // ZIP version needed
        l.setUint16(6, 0x0800, true); // UTF-8
        l.setUint16(8, 0, true); // STORED; no compression dependency
        l.setUint16(12, dosDate, true); // Local file header: ZIP DOS date (not zero)
        l.setUint32(14, crc, true);
        l.setUint32(18, payload.length, true);
        l.setUint32(22, payload.length, true);
        l.setUint16(26, path.length, true);
        local.set(path, 30);
        chunks.push(local, payload);
        const central = new Uint8Array(46 + path.length);
        const c = new DataView(central.buffer);
        c.setUint32(0, 0x02014B50, true);
        c.setUint16(4, 20, true);
        c.setUint16(6, 20, true);
        c.setUint16(8, 0x0800, true);
        c.setUint16(10, 0, true);
        c.setUint16(14, dosDate, true); // Central directory: same valid DOS date
        c.setUint32(16, crc, true);
        c.setUint32(20, payload.length, true);
        c.setUint32(24, payload.length, true);
        c.setUint16(28, path.length, true);
        c.setUint32(42, offset, true);
        central.set(path, 46);
        centralEntries.push(central);
        offset += local.length + payload.length;
    });
    const centralLength = centralEntries.reduce((total, item) => total + item.length, 0);
    const end = new Uint8Array(22);
    const e = new DataView(end.buffer);
    e.setUint32(0, 0x06054B50, true);
    e.setUint16(8, centralEntries.length, true);
    e.setUint16(10, centralEntries.length, true);
    e.setUint32(12, centralLength, true);
    e.setUint32(16, offset, true);
    return new Blob([...chunks, ...centralEntries, end], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
}

function paymentReportXlsxTextIdentifier_(value) {
    // Google Sheets can store a leading apostrophe to force text; do not export that marker.
    return String(value == null ? '' : value).replace(/^'+/, '').trim() || '-';
}

function paymentReportBuildXlsx_(report) {
    const students = report.data;
    if (!Array.isArray(students) || students.length === 0) {
        throw new Error('ไม่มีแถวนักศึกษาในรายงาน กรุณาสร้างรายงานใหม่');
    }
    if (students.some(st => !st || (!String(st.studentId ?? '').trim() && !String(st.fullName ?? '').trim()))) {
        throw new Error('พบแถวรายงานที่ไม่มีรหัสนักศึกษาและชื่อ กรุณาดึงข้อมูลและสร้างรายงานใหม่');
    }
    const welfare = !!report.isWelfareMode;
    const cols = welfare
        ? ['ลำดับ', 'หน่วยงาน', 'รหัสนักศึกษา', 'ชื่อ-สกุล', 'คณะ', 'อีเมล', 'เบอร์โทรศัพท์', 'เลขบัญชี (พร้อมเพย์)', 'จำนวนเงิน (บาท)']
        : ['ลำดับ', 'รหัสนักศึกษา', 'ชื่อ-สกุล', 'คณะ', 'อีเมล', 'เบอร์โทรศัพท์', 'เลขบัญชี (พร้อมเพย์)', 'จำนวนเงิน (บาท)'];
    const lastCol = paymentReportXlsxCol_(cols.length);
    const lastDataRow = students.length + 6;
    let total = 0;
    const rows = [];
    const titleRows = [
        'รายงานการเบิกจ่ายค่าตอบแทนนักศึกษา',
        'หน่วยงาน: ' + report.agencyName,
        'ประจำเดือน: ' + report.monthYear,
        'รวมยอดเงินเบิกจ่ายทั้งสิ้น: ' + students.reduce((sum, st) => sum + (Number(st.totalAmount) || 0), 0).toLocaleString('th-TH', {minimumFractionDigits:2}) + ' บาท'
    ];
    titleRows.forEach((label, idx) => rows.push(`<row r="${idx + 1}" ht="25" customHeight="1">${paymentReportXlsxCell_(idx + 1, 1, label, idx === 0 ? 1 : 5)}</row>`));
    rows.push('<row r="5"/>');
    rows.push(`<row r="6" ht="35" customHeight="1">${cols.map((name, i) => paymentReportXlsxCell_(6, i + 1, name, 2)).join('')}</row>`);
    students.forEach((student, index) => {
        const rowIndex = index + 7;
        const fields = [index + 1];
        if (welfare) fields.push(student.agency);
        fields.push(paymentReportXlsxTextIdentifier_(student.studentId), student.fullName, student.faculty,
            student.email, paymentReportXlsxTextIdentifier_(student.phone),
            paymentReportXlsxTextIdentifier_(student.promptPay), Number(student.totalAmount) || 0);
        total += Number(student.totalAmount) || 0;
        rows.push(`<row r="${rowIndex}" ht="21" customHeight="1">${fields.map((val, col) => {
            const moneyColumn = col === fields.length - 1;
            return paymentReportXlsxCell_(rowIndex, col + 1, val, moneyColumn ? 4 : 3, moneyColumn);
        }).join('')}</row>`);
    });
    const totalRow = lastDataRow + 1;
    rows.push(`<row r="${totalRow}" ht="25" customHeight="1">${paymentReportXlsxCell_(totalRow, 1, 'รวมทั้งสิ้น', 5)}${paymentReportXlsxCell_(totalRow, cols.length, total, 6, true)}</row>`);
    const widths = welfare ? [8, 34, 20, 32, 34, 39, 21, 26, 20] : [8, 20, 32, 34, 39, 21, 26, 20];
    const colWidths = widths.map((width, index) => `<col min="${index+1}" max="${index+1}" width="${width}" customWidth="1"/>`).join('');
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<dimension ref="A1:${lastCol}${totalRow}"/>` +
        `<sheetViews><sheetView workbookViewId="0"><pane ySplit="6" topLeftCell="A7" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
        `<sheetFormatPr defaultRowHeight="20"/>` +
        `<cols>${colWidths}</cols><sheetData>${rows.join('')}</sheetData>` +
        `<autoFilter ref="A6:${lastCol}${lastDataRow}"/>` +
        `<mergeCells count="4">${[1,2,3,4].map(n => `<mergeCell ref="A${n}:${lastCol}${n}"/>`).join('')}</mergeCells>` +
        `<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>` +
        `</worksheet>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>` +
        `<fonts count="3">` +
        `<font><sz val="12"/><name val="TH Sarabun New"/></font>` +
        `<font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="TH Sarabun New"/></font>` +
        `<font><b/><sz val="16"/><color rgb="FF17365D"/><name val="TH Sarabun New"/></font>` +
        `</fonts>` +
        `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
        `<fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill></fills>` +
        `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>` +
        `<border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right>` +
        `<top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border></borders>` +
        `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
        `<cellXfs count="7">` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
        `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
        `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="center"/></xf>` +
        `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>` +
        `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
        `<xf numFmtId="164" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyNumberFormat="1" applyBorder="1"/>` +
        `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
        `</styleSheet>`;
    return paymentReportXlsxZip_({
        '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
            '</Types>',
        '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
            '</Relationships>',
        'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8"?>' +
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
            '<sheets><sheet name="รายงานเบิกจ่าย" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
            '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
            '</Relationships>',
        'xl/worksheets/sheet1.xml': xml,
        'xl/styles.xml': styles
    });
}

function downloadFinancialReportXlsxV2() {
    try {
        if (!currentReportJobInfo || !Array.isArray(currentReportJobInfo.data) || !currentReportJobInfo.data.length) {
            Swal.fire('แจ้งเตือน', 'กรุณาสร้างรายงานก่อนดาวน์โหลด Excel', 'warning');
            return;
        }
        const reportBody = document.getElementById('reportTableBody');
        const countOnReport = reportBody ? reportBody.querySelectorAll('tr').length : 0;
        if (countOnReport !== currentReportJobInfo.data.length) {
            throw new Error('ข้อมูลในตารางรายงานไม่ตรงกับข้อมูลส่งออก กรุณาสร้างรายงานใหม่ก่อนดาวน์โหลด');
        }
        const agencyName = (document.getElementById('repUnitName')?.textContent || 'รายงานการเบิกจ่าย').trim();
        const monthYear = (document.getElementById('inputMonth')?.value || '-').trim();
        const workbook = paymentReportBuildXlsx_({
            data: currentReportJobInfo.data,
            isWelfareMode: currentReportJobInfo.isWelfareMode,
            agencyName, monthYear
        });
        if (!(workbook instanceof Blob) || workbook.size < 1500) {
            throw new Error('ไฟล์ Excel มีขนาดไม่ถูกต้อง ระบบยกเลิกการดาวน์โหลด');
        }
        const total = currentReportJobInfo.data.reduce((sum, row) => sum + (Number(row.totalAmount) || 0), 0);
        const filename = `${agencyName.replace(/[\\/:*?"<>|\u0000-\u001F]/g, '_').replace(/\s+/g,'_').slice(0,64)}_${currentReportJobInfo.data.length}ราย_${total}บาท.xlsx`;
        const href = URL.createObjectURL(workbook);
        const link = document.createElement('a');
        link.href = href;
        link.download = filename;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
            link.remove();
            URL.revokeObjectURL(href);
        }, 1500);
    } catch (err) {
        console.error('XLSX export error:', err);
        Swal.fire('ข้อผิดพลาด', 'ไม่สามารถสร้างไฟล์ Excel .xlsx ได้: ' + (err?.message || String(err)), 'error');
    }
}


function downloadFinancialReportCSV() { return downloadFinancialReportXlsxV2(); }
window.exportCurrentPaymentReportFromCenter = function() {
    if (!currentReportJobInfo || !Array.isArray(currentReportJobInfo.data) || !currentReportJobInfo.data.length) {
        showAlert('ยังไม่มีรายงานที่สร้างไว้ กรุณาเปิดหน้าสร้างรายงาน เลือกหน่วยงานและงาน แล้วกดสร้างรายงานก่อนดาวน์โหลด', 'warning');
        return false;
    }
    downloadFinancialReportXlsxV2();
    return true;
};

    setupNavClick('navRecordDisbursement', 'recordDisbursementSection', () => loadRecordDisbursementData());

let recordDisbursementCache = {pending:[],closed:[]};
let settlePreview=null,settleSeq=0,settleBusy=false,settleLoading=false;
let settlePage=1,settlePageSize=20,settlePageCount=1,settleTotal=0;
const settleChosen=new Map();
let settleSelectionLimit=200;
const settleEl=id=>document.getElementById(id);
function settleToday(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function settleMoney(n){return Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});}
function settleInvalidate(){
  ++settleSeq;settlePreview=null;settleLoading=false;
  settleChosen.clear();settlePage=1;settlePageCount=1;settleTotal=0;
  const search=settleEl('settleSearchBtn');if(search)search.disabled=settleBusy;
  const confirm=settleEl('settleConfirmBtn');if(confirm)confirm.disabled=true;
  const summary=settleEl('settleSummary');if(summary)summary.style.display='none';
  const results=settleEl('settleResults');if(results)results.style.display='none';
  const action=settleEl('settleAction');if(action)action.style.display='none';
  const pager=settleEl('settlePager');if(pager)pager.style.display='none';
  const table=settleEl('settleTable');if(table)table.tBodies[0].replaceChildren();
  const all=settleEl('settleSelectAll');if(all){all.checked=false;all.indeterminate=false;}
  const actual=settleEl('settleActualConfirmed');if(actual)actual.checked=false;
  const feedback=settleEl('settleFeedback');if(feedback)feedback.textContent='กรุณาดึงข้อมูลใหม่';
}
function loadRecordDisbursementData(){
  const roots=document.querySelectorAll('[id="recordDisbursementSection"]');
  if(!roots.length)return;
  const root=roots[0];
  for(let i=1;i<roots.length;i++)roots[i].remove();
  if(!root.dataset.settlementUnified){
    root.innerHTML=`<style>
#recordDisbursementSection .as-shell{--as-blue:#174e79;--as-ink:#16334c;--as-muted:#60758a;--as-line:#e0e8f0;display:grid;gap:14px;min-width:0;color:var(--as-ink);font-size:14px}
#recordDisbursementSection .as-shell *,#recordDisbursementSection .as-shell *::before,#recordDisbursementSection .as-shell *::after{box-sizing:border-box}
#recordDisbursementSection .as-hero{display:flex;align-items:center;gap:15px;padding:22px 24px;border-radius:16px;background:linear-gradient(120deg,#103654,#236795);color:#fff}
#recordDisbursementSection .as-hero-icon{display:grid;place-items:center;width:52px;height:52px;flex:none;border-radius:14px;background:#ffffff20;border:1px solid #ffffff32}
#recordDisbursementSection .as-hero-icon .material-icons{font-size:29px}
#recordDisbursementSection .as-kicker{font-size:11px;font-weight:700;letter-spacing:1.5px;color:#d4e8f7;margin-bottom:3px}
#recordDisbursementSection .as-hero h2{margin:0;color:white;font-size:clamp(19px,2.1vw,26px);line-height:1.35;font-weight:700}
#recordDisbursementSection .as-hero p{margin:5px 0 0;color:#e0edf7;font-size:13px}
#recordDisbursementSection .as-panel{background:#fff;border:1px solid var(--as-line);border-radius:14px;padding:18px;min-width:0;box-shadow:0 2px 8px #12344f08}
#recordDisbursementSection .as-heading{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:700;color:var(--as-blue);margin:0 0 12px}
#recordDisbursementSection .as-heading .material-icons{font-size:21px}
#recordDisbursementSection .as-filters{display:grid;grid-template-columns:minmax(175px,1.2fr) minmax(150px,1fr) minmax(150px,1fr) auto;align-items:end;gap:12px}
#recordDisbursementSection .as-filters .clean-input-group{min-width:0;margin:0}
#recordDisbursementSection .as-shell label{font-size:13px;font-weight:600;color:var(--as-ink)}
#recordDisbursementSection .as-shell .clean-input{border:1px solid #ccd9e5;border-radius:9px;background:#f9fbfd;color:var(--as-ink);height:43px;min-width:0;padding:8px 10px;font-family:inherit;font-size:14px}
#recordDisbursementSection .as-shell .clean-input:focus{outline:2px solid #82b6e4;outline-offset:1px;border-color:#4787b9}
#recordDisbursementSection .as-shell .btn{display:inline-flex;justify-content:center;align-items:center;gap:6px;min-height:40px;border-radius:9px;font-size:13px;padding:9px 13px;line-height:1.45;font-family:inherit;box-shadow:none;transform:none;white-space:normal}
#recordDisbursementSection .as-shell .btn-primary{background:#174e79;color:white}
#recordDisbursementSection .as-shell .btn-success{background:#16734e;color:white}
#recordDisbursementSection .as-shell .btn-secondary{background:#fff;color:#24577c;border:1px solid #d0deeb}
#recordDisbursementSection .as-shell .btn:hover:not(:disabled){filter:brightness(.95);transform:none}
#recordDisbursementSection .as-shell .btn:disabled{opacity:.45;cursor:not-allowed;transform:none}
#recordDisbursementSection .as-shell .btn:focus-visible{outline:2px solid #4285be;outline-offset:2px}
#recordDisbursementSection .as-shell .btn .material-icons{font-size:19px}
#recordDisbursementSection .as-help{font-size:12px;color:var(--as-muted);line-height:1.65;margin:12px 0 0;display:flex;align-items:flex-start;gap:7px}
#recordDisbursementSection .as-help .material-icons{font-size:17px;margin-top:2px;color:#3978a7}
#recordDisbursementSection #settleFeedback{margin:0;padding:11px 14px;background:#f0f6fb;border:1px solid #dbe7f1;border-radius:10px;color:#36566e;font-size:12px;line-height:1.7;overflow-wrap:anywhere}
#recordDisbursementSection .as-summary{gap:12px;flex-wrap:wrap}
#recordDisbursementSection .as-stat{flex:1 1 150px;min-width:0;border:1px solid var(--as-line);background:#fff;border-radius:13px;padding:15px 13px;display:flex;align-items:center;gap:11px}
#recordDisbursementSection .as-stat-icon{display:grid;place-items:center;width:42px;height:42px;flex:none;border-radius:11px;background:#e6f0fa;color:#256092}
#recordDisbursementSection .as-stat-green .as-stat-icon{background:#e3f5eb;color:#16734e}
#recordDisbursementSection .as-stat-purple .as-stat-icon{background:#eeeafa;color:#6352a5}
#recordDisbursementSection .as-stat-amber .as-stat-icon{background:#fff0d8;color:#92630e}
#recordDisbursementSection .as-stat-label{font-size:12px;color:var(--as-muted);line-height:1.4}
#recordDisbursementSection .as-stat-value{display:flex;align-items:baseline;gap:5px;flex-wrap:wrap;font-size:11px;color:var(--as-muted)}
#recordDisbursementSection .as-stat-value strong{font-size:clamp(19px,2vw,27px);font-weight:700;color:var(--as-ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#recordDisbursementSection .as-stat-green strong{color:#16734e}
#recordDisbursementSection .as-pager{display:none;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--as-line)}
#recordDisbursementSection .as-page-group{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
#recordDisbursementSection .as-page-label{display:flex;align-items:center;gap:7px;margin:0;white-space:nowrap}
#recordDisbursementSection .as-pager .clean-input{height:36px;width:69px;padding:4px 8px}
#recordDisbursementSection .as-pager .btn{min-height:36px;min-width:36px;padding:5px 8px}
#recordDisbursementSection #settlePageInfo{font-size:12px;color:var(--as-muted);font-variant-numeric:tabular-nums}
#recordDisbursementSection #settleResults{margin:12px 0 0;width:100%;overflow-x:auto;border:1px solid var(--as-line);border-radius:10px}
#recordDisbursementSection #settleTable{min-width:1020px;border:none;border-radius:0;font-size:13px;width:100%;border-collapse:separate;border-spacing:0}
#recordDisbursementSection #settleTable th{background:#edf3f9;color:#294f70;font-size:12px;white-space:nowrap;border-bottom:1px solid #d6e3ef;padding:12px 10px}
#recordDisbursementSection #settleTable td{padding:12px 10px;color:var(--as-ink);border-bottom:1px solid #e8eef4;vertical-align:middle;overflow-wrap:anywhere}
#recordDisbursementSection #settleTable tr:last-child td{border-bottom:0}
#recordDisbursementSection #settleTable tbody tr:nth-child(even){background:#fafcfe}
#recordDisbursementSection #settleTable tbody tr:hover{background:#f0f6fd}
#recordDisbursementSection #settleTable td:nth-child(2),#recordDisbursementSection #settleTable td:nth-child(3),#recordDisbursementSection #settleTable td:nth-child(7),#recordDisbursementSection #settleTable td:last-child{white-space:nowrap}
#recordDisbursementSection #settleTable td:last-child{font-weight:700;font-variant-numeric:tabular-nums}
#recordDisbursementSection .as-status{display:inline-flex;align-items:center;gap:5px;border-radius:20px;padding:5px 9px;white-space:nowrap;font-weight:600;font-size:12px;background:#e5f5ec;color:#176344}
#recordDisbursementSection .as-status-wait{background:#fff2de;color:#85560d}
#recordDisbursementSection .as-status .material-icons{font-size:15px}
#recordDisbursementSection .as-status-detail{display:block;font-size:11px;color:var(--as-muted);margin-top:4px;white-space:nowrap}
#recordDisbursementSection .as-shell input[type=checkbox]{width:17px;height:17px;accent-color:#174e79;flex:none;cursor:pointer}
#recordDisbursementSection .as-shell input[type=checkbox]:disabled{cursor:not-allowed}
#recordDisbursementSection .as-action{flex-wrap:wrap;gap:12px;align-items:center}
#recordDisbursementSection .as-action-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex:1 1 100%;flex-wrap:wrap;border-bottom:1px solid var(--as-line);padding-bottom:10px}
#recordDisbursementSection .as-action-top .as-heading{margin:0}
#recordDisbursementSection .as-action-note{font-size:12px;line-height:1.5;color:var(--as-muted);flex:1 1 100%}
#recordDisbursementSection .as-confirm-label{display:flex;align-items:flex-start;gap:9px;flex:1 1 300px;line-height:1.6;background:#f4f8fc;padding:10px;border-radius:9px}
#recordDisbursementSection .as-confirm-label input{margin:3px 0 0}
@media(max-width:1100px){#recordDisbursementSection .as-filters{grid-template-columns:repeat(2,minmax(0,1fr))}#recordDisbursementSection .as-filters .btn{width:100%}}
@media(max-width:600px){#recordDisbursementSection .as-shell{gap:10px}#recordDisbursementSection .as-panel{padding:12px;border-radius:12px}#recordDisbursementSection .as-hero{padding:16px 13px;gap:10px}#recordDisbursementSection .as-hero-icon{width:40px;height:40px}#recordDisbursementSection .as-hero-icon .material-icons{font-size:23px}#recordDisbursementSection .as-filters{grid-template-columns:minmax(0,1fr)}#recordDisbursementSection .as-summary{gap:8px}#recordDisbursementSection .as-stat{flex:1 1 calc(50% - 8px);padding:10px 8px;gap:7px}#recordDisbursementSection .as-stat-icon{width:30px;height:30px;border-radius:8px}#recordDisbursementSection .as-stat-icon .material-icons{font-size:18px}#recordDisbursementSection .as-stat-value strong{font-size:19px}#recordDisbursementSection .as-page-group{width:100%;justify-content:center}#recordDisbursementSection .as-pager{gap:9px}#recordDisbursementSection #settleConfirmBtn{width:100%}}
</style><div class="as-shell">
  <header class="as-hero"><div class="as-hero-icon"><i class="material-icons" aria-hidden="true">account_balance_wallet</i></div><div><div class="as-kicker">ACCOUNT SETTLEMENT</div><h2>ปิดบัญชีตามวันที่อนุมัติ</h2><p>ตรวจสอบรายการที่กำหนดวันโอนแล้ว และยืนยันการโอนเงินสำเร็จ</p></div></header>
  <div class="as-panel"><h3 class="as-heading"><i class="material-icons" aria-hidden="true">filter_list</i> ค้นหารายการปิดบัญชี</h3>
    <div class="as-filters">
      <div class="clean-input-group"><label for="settleDept">หน่วยงาน</label><select id="settleDept" class="clean-input"><option value="">รวมทุกหน่วยงาน</option><option value="กองพัฒนานักศึกษา">กองพัฒนานักศึกษา</option></select></div>
      <div class="clean-input-group"><label for="settleFrom">วันที่อนุมัติเริ่มต้น</label><input class="clean-input" type="date" id="settleFrom"></div>
      <div class="clean-input-group"><label for="settleTo">วันที่อนุมัติสิ้นสุด</label><input class="clean-input" type="date" id="settleTo"></div>
      <button type="button" id="settleSearchBtn" class="btn btn-primary" onclick="settleSearch()"><i class="material-icons" aria-hidden="true">search</i> ค้นหารายการ</button>
    </div><p class="as-help"><i class="material-icons" aria-hidden="true">info_outline</i><span>ค้นหาตาม Payroll.Timestamp เฉพาะรายการ “อนุมัติรอกองคลังโอนเงิน” ที่มี TransferDate แล้ว หากยังไม่กำหนดวันโอน ให้บันทึกที่เมนู “บันทึกวันที่กองคลังโอนเงินเข้าบัญชีนักศึกษา” ก่อน</span></p>
  </div>
  <p id="settleFeedback" role="status" aria-live="polite">กรุณากดค้นหารายการ</p>
  <div id="settleSummary" class="as-summary" style="display:none">
    <div class="as-stat"><span class="as-stat-icon"><i class="material-icons" aria-hidden="true">list_alt</i></span><div><div class="as-stat-label">รายการที่มีวันโอน</div><div class="as-stat-value"><strong id="settleFound">0</strong> รายการ</div></div></div>
    <div class="as-stat as-stat-green"><span class="as-stat-icon"><i class="material-icons" aria-hidden="true">check_circle</i></span><div><div class="as-stat-label">พร้อมปิดบัญชี</div><div class="as-stat-value"><strong id="settleReady">0</strong> รายการ</div></div></div>
    <div class="as-stat as-stat-purple"><span class="as-stat-icon"><i class="material-icons" aria-hidden="true">check_box</i></span><div><div class="as-stat-label">รายการที่เลือก</div><div class="as-stat-value"><strong id="settleSelected">0</strong> รายการ</div></div></div>
    <div class="as-stat as-stat-amber"><span class="as-stat-icon"><i class="material-icons" aria-hidden="true">payments</i></span><div><div class="as-stat-label">ยอดเงินที่เลือก</div><div class="as-stat-value"><strong id="settleAmount">0.00</strong> บาท</div></div></div>
  </div>
  <div class="as-panel"><h3 class="as-heading"><i class="material-icons" aria-hidden="true">receipt_long</i> รายการรอปิดบัญชี</h3>
    <div id="settlePager" class="as-pager" style="display:none">
      <label class="as-page-label">แสดง <select id="settlePageSize" class="clean-input" aria-label="จำนวนรายการต่อหน้า"><option value="20">20</option><option value="50">50</option><option value="100">100</option></select> รายการ/หน้า</label>
      <span id="settlePageInfo" role="status" aria-live="polite"></span>
      <div class="as-page-group"><button type="button" id="settleFirstPage" class="btn btn-secondary" aria-label="หน้าแรก" title="หน้าแรก"><i class="material-icons" aria-hidden="true">first_page</i></button><button type="button" id="settlePrevPage" class="btn btn-secondary" aria-label="ก่อนหน้า" title="ก่อนหน้า"><i class="material-icons" aria-hidden="true">chevron_left</i></button><label class="as-page-label">หน้า <input type="number" id="settlePageJump" class="clean-input" min="1" value="1" aria-label="เลขหน้า"> / <span id="settlePages">1</span></label><button type="button" id="settleNextPage" class="btn btn-secondary" aria-label="ถัดไป" title="ถัดไป"><i class="material-icons" aria-hidden="true">chevron_right</i></button><button type="button" id="settleLastPage" class="btn btn-secondary" aria-label="หน้าสุดท้าย" title="หน้าสุดท้าย"><i class="material-icons" aria-hidden="true">last_page</i></button></div>
    </div>
    <div id="settleResults" class="table-container" style="display:none" tabindex="0" aria-label="ตารางรายการปิดบัญชี เลื่อนแนวนอนเพื่อดูทุกคอลัมน์"><table class="clean-table" id="settleTable"><thead><tr><th><input type="checkbox" id="settleSelectAll" aria-label="เลือกรายการที่พร้อมปิดบัญชีในหน้านี้" title="เลือกเฉพาะหน้านี้"></th><th>วันที่อนุมัติ</th><th>รหัสนักศึกษา</th><th>ชื่อ-สกุล</th><th>ชื่องาน</th><th>หน่วยงาน</th><th>วันที่กำหนดโอน</th><th>สถานะ / ความพร้อม</th><th style="text-align:right">จำนวนเงิน (บาท)</th></tr></thead><tbody></tbody></table></div>
  </div>
  <div id="settleAction" class="as-panel as-action" style="display:none">
    <div class="as-action-top"><h3 class="as-heading"><i class="material-icons" aria-hidden="true">verified_user</i> ยืนยันการปิดบัญชี</h3><button type="button" id="settleClearSelection" class="btn btn-secondary"><i class="material-icons" aria-hidden="true">clear</i> ล้างรายการที่เลือก</button></div>
    <div class="as-action-note">เลือกข้ามหน้าได้สูงสุด 200 รายการต่อครั้ง • ช่องเลือกทั้งหมดเลือกเฉพาะหน้าปัจจุบัน</div>
    <label class="as-confirm-label"><input id="settleActualConfirmed" type="checkbox" onchange="settleUpdateSelection()"><span>ยืนยันว่าได้ตรวจสอบแล้วว่าเงินเข้าบัญชีนักศึกษาจริงตามวันที่กำหนดโอน</span></label>
    <button type="button" id="settleConfirmBtn" class="btn btn-success" disabled onclick="settleSave()"><i class="material-icons" aria-hidden="true">done_all</i> ยืนยันปิดบัญชีและเปลี่ยนสถานะเป็นโอนเงินสำเร็จ</button>
  </div>
</div>`;
    root.dataset.settlementUnified='1';
    const today=settleToday(),year=Number(today.slice(0,4)),month=Number(today.slice(5,7));
    settleEl('settleFrom').value=(month>=10?year:year-1)+'-10-01';
    settleEl('settleTo').value=today;
    ['settleFrom','settleTo','settleDept'].forEach(id=>settleEl(id).addEventListener('change',settleInvalidate));
    settleEl('settlePageSize').value=String(settlePageSize);
    settleEl('settlePageSize').addEventListener('change',()=>settleFetchPage(1,Number(settleEl('settlePageSize').value)));
    settleEl('settleFirstPage').addEventListener('click',()=>settleFetchPage(1));
    settleEl('settlePrevPage').addEventListener('click',()=>settleFetchPage(settlePage-1));
    settleEl('settleNextPage').addEventListener('click',()=>settleFetchPage(settlePage+1));
    settleEl('settleLastPage').addEventListener('click',()=>settleFetchPage(settlePageCount));
    settleEl('settlePageJump').addEventListener('change',()=>settleFetchPage(Number(settleEl('settlePageJump').value)));
    settleEl('settleClearSelection').addEventListener('click',()=>{
      if(settleBusy||settleLoading)return;
      settleChosen.clear();settleEl('settleActualConfirmed').checked=false;settleUpdateSelection();
    });
    settleEl('settleSelectAll').addEventListener('change',()=>{
      if(settleBusy||settleLoading||!settlePreview)return;
      const wanted=settleEl('settleSelectAll').checked;
      const eligible=settlePreview.items.filter(x=>x.canClose);
      if(wanted&&settleChosen.size+eligible.filter(x=>!settleChosen.has(x.rowKey)).length>settleSelectionLimit){
        showAlert('เลือกปิดบัญชีได้ไม่เกิน '+settleSelectionLimit+' รายการต่อครั้ง','warning');
      }else{
        eligible.forEach(x=>{if(wanted)settleChosen.set(x.rowKey,x);else settleChosen.delete(x.rowKey);});
        settleEl('settleActualConfirmed').checked=false;
      }
      settleUpdateSelection();
    });
    settleEl('settleActualConfirmed').addEventListener('change',settleUpdateSelection);
  }
  settleSearch();
}

function settleUpdateSelection(){
  const table=settleEl('settleTable');if(!table)return;
  const items=[...settleChosen.values()];
  const locked=settleBusy||settleLoading;
  const pageItems=settlePreview?settlePreview.items:[];
  const eligible=pageItems.filter(x=>x.canClose);
  const checkedOnPage=eligible.filter(x=>settleChosen.has(x.rowKey)).length;
  const eligibleKeys=new Set(eligible.map(x=>x.rowKey));
  table.querySelectorAll('tbody input[type="checkbox"]').forEach(c=>{
    c.checked=eligibleKeys.has(c.value)&&settleChosen.has(c.value);
    c.disabled=locked||!eligibleKeys.has(c.value);
  });
  settleEl('settleSelected').textContent=items.length;
  settleEl('settleAmount').textContent=settleMoney(items.reduce((sum,x)=>sum+Number(x.amount),0));
  const all=settleEl('settleSelectAll');all.checked=eligible.length>0&&checkedOnPage===eligible.length;
  all.indeterminate=checkedOnPage>0&&checkedOnPage<eligible.length;all.disabled=locked||!eligible.length;
  const confirmed=settleEl('settleActualConfirmed');confirmed.disabled=locked;
  settleEl('settleConfirmBtn').disabled=locked||!items.length||!confirmed.checked;
  settleEl('settleClearSelection').disabled=locked||!items.length;
  settleEl('settlePageSize').disabled=locked;
  settleEl('settlePageSize').value=String(settlePageSize);
  const jump=settleEl('settlePageJump');jump.disabled=locked||settlePageCount<=1;jump.max=settlePageCount;jump.value=settlePage;
  settleEl('settlePages').textContent=settlePageCount;
  ['settleFirstPage','settlePrevPage'].forEach(id=>settleEl(id).disabled=locked||settlePage<=1);
  ['settleNextPage','settleLastPage'].forEach(id=>settleEl(id).disabled=locked||settlePage>=settlePageCount);
  const first=settleTotal&&pageItems.length?(settlePage-1)*settlePageSize+1:0;
  settleEl('settlePageInfo').textContent='แสดง '+first+'–'+(first?first+pageItems.length-1:0)+' จาก '+settleTotal+' รายการ';
}
function settleSearch(){
  if(settleBusy)return;settleInvalidate();settleFetchPage(1,settlePageSize);
}
function settleFetchPage(page,size=settlePageSize){
  if(settleBusy||settleLoading)return;
  if(![20,50,100].includes(size))size=20;
  page=Math.max(1,Math.floor(Number(page)||1));
  if(settlePreview&&size===settlePageSize)page=Math.min(page,settlePageCount);
  const from=settleEl('settleFrom').value,to=settleEl('settleTo').value,department=settleEl('settleDept').value;
  const status=settleEl('settleFeedback');if(!from||!to||from>to){status.textContent='กรุณาระบุช่วงวันที่ Timestamp ให้ถูกต้อง';return;}
  const token=sessionStorage.getItem('sessionToken');if(!token){status.textContent='กรุณาเข้าสู่ระบบใหม่';return;}
  const seq=++settleSeq;settleLoading=true;
  settleEl('settleSearchBtn').disabled=true;status.textContent='กำลังค้นหารายการ หน้า '+page+'…';settleUpdateSelection();
  const fail=message=>{
    if(seq!==settleSeq)return;
    settleLoading=false;settleEl('settleSearchBtn').disabled=false;
    status.textContent=message;settleUpdateSelection();
  };
  google.script.run.withSuccessHandler(r=>{
    if(seq!==settleSeq)return;
    if(!r||!r.success||!Array.isArray(r.items)){fail(r?.message||'ข้อมูลจากระบบไม่ถูกต้อง');return;}
    if(r.pageSize!==size||!Number.isInteger(r.page)||!Number.isInteger(r.totalPages)){
      fail('กรุณาอัปเดต PayrollTransferByApprovalDate.gs และ Deploy เวอร์ชันใหม่ก่อนใช้งานแบ่งหน้า');return;
    }
    settleLoading=false;settleEl('settleSearchBtn').disabled=false;
    const select=settleEl('settleDept');if(Array.isArray(r.departments)){
      select.replaceChildren(new Option('รวมทุกหน่วยงาน',''));
      [...new Set(["กองพัฒนานักศึกษา",...r.departments,...(department?[department]:[])])].forEach(d=>select.add(new Option(d,d)));
      select.value=department;
    }
    settlePage=r.page;settlePageSize=r.pageSize;settlePageCount=r.totalPages;settleTotal=Number(r.count)||0;
    settleSelectionLimit=Number(r.limit)||200;
    // Preserve selection across pages; the server validates all selected row keys again before writing.
    // If a visible selection became ineligible or its fingerprint changed, discard that selection.
    const freshByRow=new Map(r.items.map(x=>[x.payrollRow,x]));
    let removed=false;
    for(const [key,old] of settleChosen){
      const fresh=freshByRow.get(old.payrollRow);
      if(fresh&&(!fresh.canClose||fresh.rowKey!==key)){settleChosen.delete(key);removed=true;}
      else if(fresh)settleChosen.set(key,fresh);
    }
    if(removed)settleEl('settleActualConfirmed').checked=false;
    settlePreview={from,to,department,items:r.items};
    const ready=Number(r.readyToClose??r.items.filter(x=>x.canClose).length);
    settleEl('settleFound').textContent=settleTotal;
    settleEl('settleReady').textContent=ready;
    settleEl('settleSummary').style.display='flex';
    const body=settleEl('settleTable').tBodies[0];body.replaceChildren();
    r.items.forEach(x=>{
      const row=body.insertRow(),cb=document.createElement('input');cb.type='checkbox';cb.value=x.rowKey;
      cb.disabled=!x.canClose;cb.checked=x.canClose&&settleChosen.has(x.rowKey);
      cb.title=x.canClose?'พร้อมปิดบัญชี':'ยังไม่ถึงวันที่กำหนดโอน '+(x.transferDate||'');
      cb.setAttribute('aria-label','เลือก '+x.studentName);cb.addEventListener('change',()=>{
        if(settleBusy||settleLoading||!x.canClose){settleUpdateSelection();return;}
        if(cb.checked&&!settleChosen.has(x.rowKey)&&settleChosen.size>=settleSelectionLimit){
          showAlert('เลือกปิดบัญชีได้ไม่เกิน '+settleSelectionLimit+' รายการต่อครั้ง','warning');
        }else{
          if(cb.checked)settleChosen.set(x.rowKey,x);else settleChosen.delete(x.rowKey);
          settleEl('settleActualConfirmed').checked=false;
        }
        settleUpdateSelection();
      });row.insertCell().append(cb);
      const values=[formatDate(x.timestampDate||x.approvalDate),x.studentId,x.studentName,x.jobTitle,x.department,formatDate(x.transferDate)];
      values.forEach(v=>{const c=row.insertCell();c.textContent=v??'';});
      const statusCell=row.insertCell(),pill=document.createElement('span'),icon=document.createElement('i'),detail=document.createElement('span');
      pill.className='as-status'+(x.canClose?'':' as-status-wait');
      icon.className='material-icons';icon.setAttribute('aria-hidden','true');icon.textContent=x.canClose?'check_circle':'schedule';
      pill.append(icon,document.createTextNode(x.canClose?'พร้อมปิดบัญชี':'รอถึงวันที่กำหนดโอน'));
      detail.className='as-status-detail';detail.textContent='อนุมัติรอกองคลังโอนเงิน';statusCell.append(pill,detail);
      const amountCell=row.insertCell();amountCell.textContent=settleMoney(x.amount);amountCell.style.textAlign='right';
    });
    settleEl('settlePager').style.display='flex';
    settleEl('settleResults').style.display=r.items.length?'':'none';
    settleEl('settleAction').style.display=ready||settleChosen.size?'flex':'none';
    const notes=[];
    notes.push(r.count?'พบรายการที่มี TransferDate แล้ว '+r.count+' รายการ':'ไม่พบรายการที่บันทึก TransferDate แล้วในช่วงวันที่เลือก');
    notes.push('พร้อมปิดบัญชี '+ready+' รายการ');
    if(r.futureTransferDate)notes.push('ยังไม่ถึงวันที่กำหนดโอน '+r.futureTransferDate+' รายการ');
    if(r.missingTransferDate)notes.push('ยังไม่มี TransferDate '+r.missingTransferDate+' รายการ (ไปบันทึกที่เมนูบันทึกวันที่กองคลังโอนเงิน)');
    if(r.invalidTransferDate)notes.push('TransferDate อ่านรูปแบบวันที่ไม่ได้ '+r.invalidTransferDate+' รายการ (ต้องตรวจสอบข้อมูล)');
    if(r.missingTimestamp)notes.push('Timestamp ว่างหรือไม่ถูกต้อง '+r.missingTimestamp+' รายการ');
    if(r.invalidRows)notes.push('ข้อมูลรายการไม่ครบ/ยอดเงินไม่ถูกต้อง '+r.invalidRows+' รายการ');
    if(removed)notes.push('ข้อมูลบางรายการที่เลือกเปลี่ยนแปลง จึงยกเลิกการเลือกรายการนั้น');
    status.textContent=notes.join(' • ');settleUpdateSelection();
  }).withFailureHandler(e=>fail('ดึงข้อมูลไม่สำเร็จ: '+(e.message||e))).getTransferApprovalRange(token,from,to,department,page,size);
}
async function settleSave(){
  if(settleBusy||settleLoading||!settlePreview)return;
  const p=settlePreview,rowKeys=[...settleChosen.keys()];
  if(!settleEl('settleActualConfirmed').checked||!rowKeys.length||settleEl('settleConfirmBtn').disabled)return;
  const amount=settleEl('settleAmount').textContent;
  const result=await Swal.fire({title:'ยืนยันการปิดบัญชี',text:'ยืนยันว่าได้ตรวจสอบการโอนเงินจริงแล้ว '+rowKeys.length+' รายการ รวม '+amount+' บาท ระบบจะเปลี่ยนสถานะเป็น “โอนเงินสำเร็จ” โดยคง TransferDate ที่บันทึกไว้',icon:'warning',showCancelButton:true,confirmButtonText:'ยืนยันปิดบัญชี',cancelButtonText:'ยกเลิก'});
  if(!result.isConfirmed||p!==settlePreview||settleBusy||settleLoading||!settleEl('settleActualConfirmed').checked||rowKeys.length!==settleChosen.size||rowKeys.some(k=>!settleChosen.has(k))){settleUpdateSelection();return;}
  settleBusy=true;settleUpdateSelection();
  ['settleFrom','settleTo','settleDept','settleSearchBtn','settleActualConfirmed'].forEach(id=>settleEl(id).disabled=true);
  google.script.run.withSuccessHandler(r=>{
    settleBusy=false;['settleFrom','settleTo','settleDept','settleSearchBtn','settleActualConfirmed'].forEach(id=>settleEl(id).disabled=false);
    settleInvalidate();showAlert(r.message+(r.auditWarning?' (บันทึก Audit ไม่สำเร็จ กรุณาตรวจสอบ)':''),r.success?'success':'error');
    settleSearch();
  }).withFailureHandler(e=>{
    settleBusy=false;['settleFrom','settleTo','settleDept','settleSearchBtn','settleActualConfirmed'].forEach(id=>settleEl(id).disabled=false);
    settleUpdateSelection();showAlert('ปิดบัญชีไม่สำเร็จ โปรดตรวจสอบ Payroll ก่อนทำซ้ำ: '+(e.message||e),'error');
  }).confirmTransferDateRange(sessionStorage.getItem('sessionToken'),{from:p.from,to:p.to,department:p.department,rowKeys:rowKeys,confirmActualTransfer:true});
}

function downloadClosedJobCSV(jobTitle) {
        showLoading();
        google.script.run.withSuccessHandler(res => {
            hideLoading();
            if(!res.success) {
                showAlert(res.message || 'ไม่พบข้อมูล', 'error');
                return;
            }

            // สร้าง CSV
            const list = res.data;
            if(list.length === 0) { showAlert('ไม่มีรายชื่อในงานนี้', 'warning'); return; }

            let csv = [];
            // Header
            csv.push(`"รายงานการเบิกจ่าย (ปิดบัญชี)","${jobTitle}"`);
            csv.push(`"ลำดับ","รหัสนักศึกษา","ชื่อ-สกุล","คณะ","เลขบัญชี(พร้อมเพย์)","จำนวนเงิน"`);

            // Rows (Aggregation รวมยอดเงินคนเดิมให้อัตโนมัติจาก Backend)
            list.forEach((st, index) => {
                csv.push(`"${index + 1}","'${st.studentId}","${st.studentName}","${st.userFaculty}","'${st.promptPay}","${st.amount}"`);
            });

            // Download Logic
            const csvFile = new Blob(["\uFEFF" + csv.join("\n")], { type: "text/csv;charset=utf-8;" });
            const downloadLink = document.createElement("a");
            downloadLink.download = `closed_report_${jobTitle}.csv`;
            downloadLink.href = window.URL.createObjectURL(csvFile);
            downloadLink.style.display = "none";
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);

        }).getReportForClosedJob(jobTitle); // เรียก Backend ตัวใหม่
    }

window.loadClosedJobReportOptionsFromCenter = function() {
    return new Promise(resolve => {
        google.script.run.withSuccessHandler(res => {
            if (res && res.success) {
                recordDisbursementCache = res.data || { pending: [], closed: [] };
                resolve(Array.isArray(recordDisbursementCache.closed) ? recordDisbursementCache.closed : []);
            } else {
                resolve([]);
            }
        }).withFailureHandler(() => resolve([])).getJobsForClosing();
    });
};
window.downloadClosedJobReportFromCenter = function(jobTitle) {
    if (!jobTitle) return false;
    downloadClosedJobCSV(jobTitle);
    return true;
};

    // --- Setup Navigation สำหรับเมนูใหม่ ---
    setupNavClick('navHistoryLog', 'historyLogSection', () => loadHistoryData());
    setupNavClick('navMonthlyReport', 'monthlyReportSection', () => loadMonthlyReportData());

    // --- Function: Load Disbursement History ---
    function loadHistoryData() {
        showLoading();
        const dept = document.getElementById('historyDeptFilter').value;
        const search = document.getElementById('historySearchInput').value;

        // **หมายเหตุ: คุณต้องสร้างฟังก์ชัน getDisbursementHistoryLog ใน Code.gs**
        google.script.run.withSuccessHandler(data => {
            hideLoading();
            const tbody = document.querySelector('#historyLogTable tbody');
            tbody.innerHTML = '';

            // กรองข้อมูลเบื้องต้นที่ฝั่ง Client (หรือจะทำที่ Server ก็ได้)
            let filtered = data;
            if (dept) filtered = filtered.filter(item => item.department === dept);
            if (search) filtered = filtered.filter(item => item.project.toLowerCase().includes(search.toLowerCase()));

            if (filtered.length === 0) {
                document.getElementById('noHistoryData').style.display = 'block';
                return;
            }
            document.getElementById('noHistoryData').style.display = 'none';

            filtered.forEach(item => {
                const row = tbody.insertRow();
                row.insertCell().textContent = formatDate(item.date); // ใช้วันที่เบิกจ่ายจริง
                row.insertCell().innerHTML = `<strong>${item.project}</strong>`;
                row.insertCell().textContent = item.department;
                
                // ยอดเบิก
                const amountCell = row.insertCell();
                amountCell.style.textAlign = 'right';
                amountCell.style.color = '#d32f2f'; // สีแดงเพราะเป็นยอดจ่าย
                amountCell.textContent = Number(item.amount).toLocaleString();

                // งบคงเหลือ (Backend ต้องคำนวณมาให้ หรือคำนวณสดที่นี่ถ้ารู้ยอดตั้งต้น)
                const balCell = row.insertCell();
                balCell.style.textAlign = 'right';
                balCell.style.fontWeight = 'bold';
                balCell.style.color = 'green';
                balCell.textContent = Number(item.balanceAfter).toLocaleString(); 
            });

        }).getDisbursementHistoryLog(); 
    }

    // --- Function: Load Monthly Report ---
    let currentReportData = []; // เก็บไว้สำหรับ Export

    function loadMonthlyReportData() {
        showLoading();
        const month = document.getElementById('reportMonth').value;
        const year = document.getElementById('reportYear').value;
        const dept = document.getElementById('reportDeptFilter').value;

        // **หมายเหตุ: คุณต้องสร้างฟังก์ชัน getMonthlyReport ใน Code.gs**
        google.script.run.withSuccessHandler(res => {
            hideLoading();
            const tbody = document.querySelector('#monthlyReportTable tbody');
            tbody.innerHTML = '';
            
            if (!res.data || res.data.length === 0) {
                document.getElementById('noReportResult').style.display = 'block';
                // Reset stats
                document.getElementById('repTotalCount').innerText = '0';
                document.getElementById('repTotalAmount').innerText = '0';
                document.getElementById('repActiveDept').innerText = '0';
                currentReportData = [];
                return;
            }
            document.getElementById('noReportResult').style.display = 'none';

            currentReportData = res.data; // เก็บข้อมูลเข้า Cache

            // Update Stats Cards
            document.getElementById('repTotalCount').innerText = res.summary.count.toLocaleString();
            document.getElementById('repTotalAmount').innerText = res.summary.totalAmount.toLocaleString();
            document.getElementById('repActiveDept').innerText = res.summary.activeDeptCount.toLocaleString();

            // Render Table
            res.data.forEach(item => {
                const row = tbody.insertRow();
                row.insertCell().textContent = formatDate(item.date);
                row.insertCell().textContent = item.department;
                row.insertCell().textContent = item.project;
                
                const amountCell = row.insertCell();
                amountCell.textContent = Number(item.amount).toLocaleString();
                amountCell.style.fontWeight = 'bold';

                // Status
                row.insertCell().innerHTML = `<span class="badge-status-paid">เบิกจ่ายแล้ว</span>`;
            });

        }).getMonthlyReport(month, year, dept);
    }

    // --- Function: Export Report to CSV ---
    function exportMonthlyReportCSV() {
        if (currentReportData.length === 0) {
            showAlert('ไม่มีข้อมูลให้ดาวน์โหลด', 'warning');
            return;
        }

        const monthName = document.getElementById('reportMonth').options[document.getElementById('reportMonth').selectedIndex].text;
        const year = document.getElementById('reportYear').value;

        let csv = [];
        // Header
        csv.push(`"รายงานประจำเดือน ${monthName} ${year}"`);
        csv.push(`"วันที่","หน่วยงาน","โครงการ","จำนวนเงิน","สถานะ"`);

        // Rows
        currentReportData.forEach(item => {
             // Clean strings to prevent CSV errors
             const cleanDept = item.department.replace(/"/g, '""');
             const cleanProj = item.project.replace(/"/g, '""');
             csv.push(`"${formatDate(item.date)}","${cleanDept}","${cleanProj}","${item.amount}","เบิกจ่ายแล้ว"`);
        });

        // Download
        const csvFile = new Blob(["\uFEFF" + csv.join("\n")], { type: "text/csv;charset=utf-8;" });
        const downloadLink = document.createElement("a");
        downloadLink.download = `Monthly_Report_${monthName}_${year}.csv`;
        downloadLink.href = window.URL.createObjectURL(csvFile);
        downloadLink.style.display = "none";
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
    }
    const SESSION_TIMEOUT_MS = 40 * 60 * 1000; 
    let sessionTimer;
    function startSessionTimer() {
        if (currentUser) {
            clearTimeout(sessionTimer);
            sessionTimer = setTimeout(() => {
                Swal.fire({
                    icon: 'warning',
                    title: 'หมดเวลาการเชื่อมต่อ',
                    text: 'เนื่องจากไม่มีการใช้งานต่อเนื่องเป็นเวลา 40 นาที ระบบจึงออกจากระบบโดยอัตโนมัติ',
                    confirmButtonText: 'ตกลง',
                    confirmButtonColor: '#d33'
                }).then(() => {
                    logout(); // 
                });
            }, SESSION_TIMEOUT_MS);
        }
    }
    
    function resetSessionTimer() {
        if(currentUser) {
            startSessionTimer();
        }
    }

    window.onload = resetSessionTimer;
    document.onmousemove = resetSessionTimer;
    document.onkeypress = resetSessionTimer;
    document.ontouchstart = resetSessionTimer; 
    document.onclick = resetSessionTimer;
    document.onscroll = resetSessionTimer;
    
function confirmLockJob(jobId, currentLockStatus) {
    const isCurrentlyLocked = String(currentLockStatus || '').trim().toUpperCase() === 'TRUE';
    const newLockStatus = isCurrentlyLocked ? 'FALSE' : 'TRUE';
    Swal.fire({
        title: isCurrentlyLocked ? 'ยืนยันการเปิดรับอีกครั้ง' : 'ยืนยันการปิดรับ',
        text: isCurrentlyLocked
            ? 'ประกาศเดิมจะกลับมาเปิดรับตามจำนวนโควตาคงเหลือ หากต้องการรับเพิ่มให้แก้ไขโควตาหรือกดเปิดรับเพิ่มเพื่อสร้างประกาศใหม่'
            : 'ประกาศยังแสดงในหน้าสมัครงานของนักศึกษา พร้อมสถานะ “หน่วยงานปิดรับแล้ว” และจะไม่สามารถสมัครเพิ่มได้',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: isCurrentlyLocked ? '#28a745' : '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: isCurrentlyLocked ? 'ใช่, เปิดรับอีกครั้ง' : 'ใช่, ปิดรับสมัคร',
        cancelButtonText: 'ยกเลิก'
    }).then((result) => {
        if (!result.isConfirmed) return;
        const token = sessionStorage.getItem('sessionToken');
        if (!token) {
            showAlert('เซสชั่นหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง', 'error');
            return;
        }
        showLoading();
        google.script.run
            .withSuccessHandler(res => {
                hideLoading();
                if (!res || res.success !== true) {
                    showAlert((res && res.message) || 'ไม่สามารถบันทึกสถานะประกาศได้', 'error');
                    return;
                }
                showAlert(isCurrentlyLocked ? 'เปิดรับสมัครอีกครั้งแล้ว' : 'ปิดรับสมัครแล้ว (ประกาศยังแสดงให้นักศึกษาเห็น)', 'success');
                loadJobsForAdmin();
            })
            .withFailureHandler(err => {
                hideLoading();
                showAlert('ไม่สามารถอัปเดตสถานะ: ' + (err && err.message ? err.message : String(err)), 'error');
            })
            .updateActivity(token, jobId, { isLocked: newLockStatus });
    });
}
