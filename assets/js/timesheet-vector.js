// Native Google Docs PDF download (server-generated). No embedded client font or PDF background.
(function(){
'use strict';
const month=v=>{const [y,m]=String(v).split('-').map(Number);return ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'][m-1]+' '+(y+543);};
const fmt=n=>Number(n).toLocaleString('th-TH',{maximumFractionDigits:2});
function rpc(name,...args){const token=sessionStorage.getItem('sessionToken');if(!token)return Promise.reject(Error('กรุณาเข้าสู่ระบบผ่าน S-MIS PORTAL'));return new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[name](token,...args)).then(r=>{if(sessionStorage.getItem('sessionToken')!==token)throw Error('เซสชันเปลี่ยน กรุณาลองใหม่');return r;});}

async function download(result){
 const token=sessionStorage.getItem('sessionToken');
 if(!token||!result?.success||!/^\d{10}$/.test(result.documentNo)||typeof result.base64!=='string')throw Error('ไม่ได้รับไฟล์ PDF ที่ถูกต้อง');
 const bytes=Uint8Array.from(atob(result.base64),x=>x.charCodeAt(0));
 if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('ไฟล์ PDF ไม่สมบูรณ์');
 const blob=new Blob([bytes],{type:'application/pdf'}),href=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=href;a.download='Timesheet-'+result.documentNo+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),60000);
}
let busy=false;
window.jobDownloadTimesheetPdf=async(kind,params)=>{
 if(busy)return false;busy=true;
 try{if(typeof showLoading==='function')showLoading();await download(await rpc('downloadTimesheetDocsPdf',kind,params));return true;}
 catch(e){showAlert('ดาวน์โหลดใบลงเวลาไม่สำเร็จ: '+(e.message||e),'error');return false;}
 finally{busy=false;if(typeof hideLoading==='function')hideLoading();}
};
window.jobVerifyTimesheetPdf=async()=>{
 try{
  const mode=await Swal.fire({title:'ตรวจสอบใบลงเวลา',input:'radio',inputOptions:{student:'สแกน Barcode / รหัสนักศึกษา',document:'เลขเอกสาร 10 หลัก'},inputValue:'student',showCancelButton:true,confirmButtonText:'ถัดไป',cancelButtonText:'ยกเลิก',inputValidator:v=>!v?'กรุณาเลือกวิธีตรวจสอบ':undefined});
  if(!mode.isConfirmed)return;
  const student=mode.value==='student',r=await Swal.fire({title:student?'สแกน Barcode / รหัสนักศึกษา':'เลขรหัสใบลงเวลา',input:'text',inputLabel:student?'สแกนด้วยเครื่องอ่านบาร์โค้ด หรือกรอกรหัสนักศึกษา':'กรอกเลขเอกสาร 10 หลัก',inputPlaceholder:student?'รหัสนักศึกษา':'0000000001',showCancelButton:true,confirmButtonText:'ตรวจสอบ',cancelButtonText:'ยกเลิก',inputValidator:v=>!(student?/^\d{1,20}$/:/^\d{10}(#\d+)?$/).test(v.trim())?'ข้อมูลไม่ถูกต้อง':undefined});
  if(!r.isConfirmed)return;
  let no=r.value.trim();
  if(student){
   const list=await rpc('findTimesheetPdfByStudent',no);
   if(!list||!list.documents||!list.documents.length)throw Error('ไม่พบเอกสารหรือไม่มีสิทธิ์ตรวจสอบ');
   const opts=Object.create(null);
   for(const doc of list.documents)opts[doc.documentNo]=doc.documentNo+' · '+month(doc.month)+' · '+doc.issuedAt;
   const pick=await Swal.fire({title:'เลือกใบลงเวลาที่ต้องการตรวจสอบ',text:list.truncated?'แสดงเอกสารล่าสุด 100 รายการเท่านั้น หากต้องการรายการเก่ากว่าให้ค้นด้วยเลขเอกสาร':'เลือกรายการจากทะเบียนเอกสาร',input:'select',inputOptions:opts,inputPlaceholder:'เลือกเลขเอกสาร',showCancelButton:true,confirmButtonText:'ตรวจสอบ',cancelButtonText:'ยกเลิก',inputValidator:v=>!v?'กรุณาเลือกเอกสาร':undefined});
   if(!pick.isConfirmed)return;no=pick.value;
  }
  const result=await rpc('verifyTimesheetPdf',no),d=result.snapshot;
  const info='เลขเอกสาร '+result.documentNo+'\n'+d.studentName+' · '+d.studentId+'\n'+d.agencies.join(' / ')+'\n'+month(d.month)+'\n'+d.groups.length+' วัน · '+fmt(d.total)+' บาท\nออกเอกสาร '+result.issuedAt+'\nข้อมูล ณ วันที่ออกเอกสาร ไม่ใช่การยืนยันสถานะการจ่ายเงิน';
  const ok=await Swal.fire({icon:'success',title:'พบเอกสารในทะเบียน',text:info,showCancelButton:true,confirmButtonText:'ดาวน์โหลด PDF',cancelButtonText:'ปิด'});
  if(ok.isConfirmed){if(typeof showLoading==='function')showLoading();try{await download(await rpc('reprintTimesheetDocsPdf',result.documentNo));}finally{if(typeof hideLoading==='function')hideLoading();}}
 }catch(e){showAlert(e.message||String(e),'error');}
};
window.jobTimesheetDocsReady=true;
function mount(){const nav=document.querySelector('#sidebar .sidebar-menu');if(!nav||document.getElementById('navVerifyTimesheetPdf'))return;
 const li=document.createElement('li');li.className='nav-item user-nav admin-nav staff-nav';li.id='navVerifyTimesheetPdf';const a=document.createElement('a');a.href='#';a.className='nav-link';a.innerHTML='<i class="material-icons">qr_code_scanner</i><span>ตรวจสอบใบลงเวลา</span>';a.addEventListener('click',e=>{e.preventDefault();window.jobVerifyTimesheetPdf();});li.append(a);nav.append(li);
}
mount();document.addEventListener('DOMContentLoaded',mount,{once:true});
})();
