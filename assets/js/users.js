    let allUsersCache = [];
    let currentUserPage = 1;
    const usersPerPage = 10;
    let currentRoleFilter = 'all'; 
    let currentUserSearchQuery = ''; 

function loadUsersForAdmin() {
    const anchor=document.getElementById('addUserBtn');
    if(anchor&&!document.getElementById('jobSignupInviteBtn')&&currentUser&&String(currentUser.role).toLowerCase()==='admin'){
      const btn=document.createElement('button');btn.type='button';btn.id='jobSignupInviteBtn';btn.className=anchor.className;btn.textContent='ออกรหัสลงทะเบียน';
      anchor.insertAdjacentElement('afterend',btn);
      btn.onclick=()=>{
        if(!currentUser||String(currentUser.role).toLowerCase()!=='admin')return;
        const id=window.prompt('รหัสนักศึกษา (ตรวจสอบตัวตนกับเจ้าหน้าที่ก่อนออกรหัส)');if(!id||!confirm('ยืนยันว่าได้ตรวจสอบตัวตนของนักศึกษาแล้ว?'))return;
        btn.disabled=true;showLoading();
        google.script.run.withSuccessHandler(r=>{btn.disabled=false;hideLoading();if(r&&r.success){window.prompt('รหัสใช้ครั้งเดียว หมดอายุ 30 นาที ส่งให้นักศึกษาผ่านช่องทางที่ปลอดภัย',r.inviteCode);}else showAlert(r&&r.message||'ออกรหัสไม่สำเร็จ','error');}).withFailureHandler(()=>{btn.disabled=false;hideLoading();showAlert('ออกรหัสไม่สำเร็จ','error');}).issueSignupInvite(sessionStorage.getItem('sessionToken'),id.trim());
      };
    }
    if(document.getElementById('jobSignupInviteBtn'))document.getElementById('jobSignupInviteBtn').hidden=!(currentUser&&String(currentUser.role).toLowerCase()==='admin');

        showLoading();
        const token = sessionStorage.getItem('sessionToken'); 

        google.script.run.withSuccessHandler(users => {
            hideLoading();
            allUsersCache = users;
            updateUserBadges();
            switchUserTab('all');
        }).getAllUsers(token); 
    }

    const searchUserInput = document.getElementById('searchUserInput');
    if(searchUserInput) {
        searchUserInput.addEventListener('input', (e) => {
            currentUserSearchQuery = e.target.value.toLowerCase().trim();
            currentUserPage = 1; 
            renderUserTable(); 
        });
    }

    function updateUserBadges() {
    if (!allUsersCache) return;
    
    const countAll = allUsersCache.length;
    const countUser = allUsersCache.filter(u => u.role === 'user' || !u.role).length; 
    const countStaff = allUsersCache.filter(u => u.role === 'staff').length;
    const countAdmin = allUsersCache.filter(u => u.role === 'admin').length;
    
    const countExec = allUsersCache.filter(u => u.role === 'executive').length;

    const elAll = document.getElementById('countAllUsers'); if(elAll) elAll.textContent = countAll;
    const elUser = document.getElementById('countStudentUsers'); if(elUser) elUser.textContent = countUser;
    const elStaff = document.getElementById('countStaffUsers'); if(elStaff) elStaff.textContent = countStaff;
    const elAdmin = document.getElementById('countAdminUsers'); if(elAdmin) elAdmin.textContent = countAdmin;
    const elExec = document.getElementById('countExecUsers'); if(elExec) elExec.textContent = countExec;
}

    function switchUserTab(role) {
    currentRoleFilter = role;
    currentUserPage = 1; 

    const tabs = document.querySelectorAll('#manageUsersSection .reg-tab-btn');
    tabs.forEach(btn => btn.classList.remove('active'));

    if(role === 'all' && tabs[0]) tabs[0].classList.add('active');
    if(role === 'user' && tabs[1]) tabs[1].classList.add('active');
    if(role === 'staff' && tabs[2]) tabs[2].classList.add('active');
    if(role === 'admin' && tabs[3]) tabs[3].classList.add('active');
    if(role === 'executive' && tabs[4]) tabs[4].classList.add('active');

    renderUserTable();
}

    function renderUserTable() {
        const tbody = document.querySelector('#usersTable tbody');
        const noDataMsg = document.getElementById('noUsers');
        const pagination = document.getElementById('userPagination');
        
        tbody.innerHTML = '';

        let filteredUsers = allUsersCache;
        
        if (currentRoleFilter !== 'all') {
            if (currentRoleFilter === 'user') {
                filteredUsers = allUsersCache.filter(u => u.role === 'user' || !u.role);
            } else {
                filteredUsers = allUsersCache.filter(u => u.role === currentRoleFilter);
            }
        }

        if (currentUserSearchQuery) {
            filteredUsers = filteredUsers.filter(u => {
                const searchText = `${u.studentId} ${u.prefix}${u.firstName} ${u.lastName} ${u.faculty}`.toLowerCase();
                return searchText.includes(currentUserSearchQuery);
            });
        }

        if (filteredUsers.length === 0) {
            noDataMsg.style.display = 'block';
            if(currentUserSearchQuery) noDataMsg.textContent = `ไม่พบข้อมูลที่ตรงกับ "${currentUserSearchQuery}"`; 
            else noDataMsg.textContent = 'ไม่พบข้อมูลผู้ใช้งานในกลุ่มนี้';
            
            pagination.style.display = 'none';
            return;
        }

        noDataMsg.style.display = 'none';
        pagination.style.display = 'flex';

        const start = (currentUserPage - 1) * usersPerPage;
        const end = start + usersPerPage;
        const displayedUsers = filteredUsers.slice(start, end);

        displayedUsers.forEach(u => {
            const row = tbody.insertRow();
            
            const idText=String(u.studentId||''),idStrong=document.createElement('strong');
            idStrong.textContent=idText;
            if(currentUserSearchQuery&&idText.toLowerCase().includes(currentUserSearchQuery))idStrong.style.backgroundColor='#fff3cd';
            row.insertCell().appendChild(idStrong);
            row.insertCell().textContent=`${u.prefix||''}${u.firstName||''} ${u.lastName||''}`;
            const faculty=document.createElement('small');faculty.style.color='#666';faculty.textContent=String(u.faculty||'');row.insertCell().appendChild(faculty);

let roleBadge = '<span style="background:#f0f2f5; color:#333; padding:4px 8px; border-radius:12px; font-size:12px; border:1px solid #ccc;">นักศึกษา</span>';
const userRole = (u.role || 'user').toLowerCase();

if(userRole === 'admin') {
    roleBadge = '<span style="background:#343a40; color:#fff; padding:4px 8px; border-radius:12px; font-size:12px;">ผู้ตรวจสอบรายการ</span>';
} else if(userRole === 'staff') {
    roleBadge = '<span style="background:#1976D2; color:#fff; padding:4px 8px; border-radius:12px; font-size:12px;">ผู้ทำรายการ (หน่วยงาน)</span>';
} else if(userRole === 'executive') {
    roleBadge = '<span style="background:#7b1fa2; color:#fff; padding:4px 8px; border-radius:12px; font-size:12px;">ผู้บริหาร</span>';
}
            
            row.insertCell().innerHTML = roleBadge;
            
            const ac = row.insertCell();
            ac.style.textAlign = 'center';
            const btn = document.createElement('button'); 
            btn.className = 'btn btn-info'; 
            btn.innerHTML = '<i class="material-icons" style="font-size:16px;">edit</i>'; 
            btn.style.padding='6px 10px';
            btn.onclick = () => { editUser(u); };
            ac.appendChild(btn);
        });

        renderUserPaginationButtons(filteredUsers.length);
    }

    function renderUserPaginationButtons(totalItems) {
        const totalPages = Math.ceil(totalItems / usersPerPage);
        const container = document.getElementById('userPageButtons');
        const info = document.getElementById('userPageInfo');
        
        container.innerHTML = '';
        info.textContent = `หน้า ${currentUserPage} / ${totalPages} (รวม ${totalItems} คน)`;

        const prevBtn = document.createElement('button');
        prevBtn.className = 'page-btn';
        prevBtn.innerHTML = '<i class="material-icons" style="font-size:14px; vertical-align:middle;">chevron_left</i>';
        prevBtn.disabled = currentUserPage === 1;
        prevBtn.onclick = () => { currentUserPage--; renderUserTable(); };
        container.appendChild(prevBtn);

        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= currentUserPage - 1 && i <= currentUserPage + 1)) {
                const btn = document.createElement('button');
                btn.className = `page-btn ${i === currentUserPage ? 'active' : ''}`;
                btn.textContent = i;
                btn.onclick = () => { currentUserPage = i; renderUserTable(); };
                container.appendChild(btn);
            } else if (i === currentUserPage - 2 || i === currentUserPage + 2) {
                const dots = document.createElement('span');
                dots.textContent = '...';
                dots.style.padding = '0 5px';
                dots.style.color = '#999';
                container.appendChild(dots);
            }
        }

        const nextBtn = document.createElement('button');
        nextBtn.className = 'page-btn';
        nextBtn.innerHTML = '<i class="material-icons" style="font-size:14px; vertical-align:middle;">chevron_right</i>';
        nextBtn.disabled = currentUserPage === totalPages || totalPages === 0;
        nextBtn.onclick = () => { currentUserPage++; renderUserTable(); };
        container.appendChild(nextBtn);
    }

    const deleteUserBtnInModal = document.getElementById('deleteUserBtnInModal');
    
function toggleUserRoleFields() {
    const role = document.getElementById('modalUserRole').value;
    const idLabel = document.getElementById('lblUserStudentId');
    const divFacultyText = document.getElementById('divUserFacultyText');
    const divDepartmentSelect = document.getElementById('divUserDepartmentSelect');
    const modalStudentId = document.getElementById('modalUserStudentId');

    divFacultyText.style.display = 'none';
    divDepartmentSelect.style.display = 'none';

    if (role === 'user') {
        idLabel.textContent = 'รหัสนักศึกษา';
        divFacultyText.style.display = 'block'; 
        modalStudentId.placeholder = 'ระบุรหัสนักศึกษา 11 หลัก';
    } 
    else if (role === 'staff') {
        idLabel.textContent = 'เลขประจำตัวประชาชน / User ID';
        divDepartmentSelect.style.display = 'block'; 
        modalStudentId.placeholder = 'เลขประจำตัวประชาชน หรือ รหัสผู้ใช้งาน';
    } 
    else {
        idLabel.textContent = 'เลขประจำตัวประชาชน / User ID';
        modalStudentId.placeholder = 'เลขประจำตัวประชาชน หรือ รหัสผู้ใช้งาน';
    }
}


    function editUser(user) {
        document.getElementById('modalUserStudentId').readOnly=true;
        document.getElementById('modalUserRole').disabled=true;
        document.getElementById('userModalTitle').textContent = 'แก้ไขข้อมูลผู้ใช้งาน';
        document.getElementById('userId').value = user.id;
        document.getElementById('modalUserGmail').value = user.gmail;
        document.getElementById('modalUserPrefix').value = user.prefix;
        document.getElementById('modalUserFirstName').value = user.firstName;
        document.getElementById('modalUserLastName').value = user.lastName;
        document.getElementById('modalUserStudentId').value = user.studentId;
        document.getElementById('modalUserPhone').value = user.phone;
        document.getElementById('modalUserRole').value = user.role || 'user';
        
        toggleUserRoleFields();

        if(user.role === 'staff') {
             document.getElementById('modalUserDepartment').value = user.faculty;
        } else {
             document.getElementById('modalUserFaculty').value = user.faculty;
        }

        document.getElementById('modalUserPassword').value = ''; 
        
        deleteUserBtnInModal.style.display = 'block';
        deleteUserBtnInModal.onclick = () => {
            if(confirm('ยืนยันลบบัญชีนี้?')) {
               document.getElementById('userModal').style.display = 'none';
               confirmDeleteUser(user.id);
            }
        };
        document.getElementById('userModal').style.display = 'flex';
    }
    
    document.getElementById('addUserBtn').onclick = () => {
        document.getElementById('userForm').reset();
        document.getElementById('modalUserStudentId').readOnly=false;
        document.getElementById('modalUserRole').disabled=false;
        document.getElementById('userId').value = '';
        document.getElementById('userModalTitle').textContent = 'เพิ่มผู้ใช้งานใหม่ (นักศึกษา)';
        document.getElementById('modalUserRole').value = 'user'; 
        toggleUserRoleFields();
        
        deleteUserBtnInModal.style.display = 'none';
        document.getElementById('userModal').style.display = 'flex';
    };

document.getElementById('addAdminBtn').onclick = () => {
    document.getElementById('userForm').reset();
        document.getElementById('modalUserStudentId').readOnly=false;
        document.getElementById('modalUserRole').disabled=false;
    document.getElementById('userId').value = '';
    document.getElementById('userModalTitle').textContent = 'เพิ่มผู้ตรวจสอบรายการ (Checker)';
    document.getElementById('modalUserRole').value = 'admin'; 
    
    toggleUserRoleFields();

    deleteUserBtnInModal.style.display = 'none';
    document.getElementById('userModal').style.display = 'flex';
};

    document.getElementById('addStaffBtn').onclick = () => {
        document.getElementById('userForm').reset();
        document.getElementById('modalUserStudentId').readOnly=false;
        document.getElementById('modalUserRole').disabled=false;
        document.getElementById('userId').value = '';
        document.getElementById('userModalTitle').textContent = 'เพิ่มผู้ใช้ระดับหน่วยงาน';
        document.getElementById('modalUserRole').value = 'staff'; 
        toggleUserRoleFields();

        deleteUserBtnInModal.style.display = 'none';
        document.getElementById('userModal').style.display = 'flex';
    };

document.getElementById('addExecBtn').onclick = () => {
    document.getElementById('userForm').reset();
        document.getElementById('modalUserStudentId').readOnly=false;
        document.getElementById('modalUserRole').disabled=false;
    document.getElementById('userId').value = '';
    document.getElementById('userModalTitle').textContent = 'เพิ่มผู้บริหาร (Executive View)';
    document.getElementById('modalUserRole').value = 'executive'; 
    
    toggleUserRoleFields();

    const deleteBtn = document.getElementById('deleteUserBtnInModal');
    if(deleteBtn) deleteBtn.style.display = 'none';
    
    document.getElementById('userModal').style.display = 'flex';
};

document.getElementById('userForm').onsubmit = (e) => {
    e.preventDefault();
    
    const id = document.getElementById('userId').value;
    const role = document.getElementById('modalUserRole').value;
    
    let facultyValue = 'ส่วนกลาง'; 
    
    if (role === 'user') {
         facultyValue = document.getElementById('modalUserFaculty').value;
    } 
    else if (role === 'staff') {
         facultyValue = document.getElementById('modalUserDepartment').value;
         if(!facultyValue) { 
             showAlert('กรุณาเลือกหน่วยงาน', 'warning'); 
             return; 
         }
    }

    const data = {
         gmail: document.getElementById('modalUserGmail').value, 
         prefix: document.getElementById('modalUserPrefix').value,
         firstName: document.getElementById('modalUserFirstName').value, 
         lastName: document.getElementById('modalUserLastName').value,
         studentId: document.getElementById('modalUserStudentId').value, 
         
         faculty: facultyValue, 
         
         phone: document.getElementById('modalUserPhone').value, 
         role: role
    };

    const pw = document.getElementById('modalUserPassword').value.trim();
    if(pw !== '') data.password = pw;

    showLoading();
    
    const token = sessionStorage.getItem('sessionToken');

    const handler = google.script.run.withSuccessHandler(res => {
        hideLoading();
        if(res.success) { 
            document.getElementById('userModal').style.display = 'none'; 
            showAlert('บันทึกข้อมูลเรียบร้อย', 'success'); 
            loadUsersForAdmin(); 
        } else {
            showAlert(res.message, 'error');
        }
    }).withFailureHandler(err => {
        hideLoading();
        showAlert('เกิดข้อผิดพลาด: ' + err.message, 'error');
    });

    if(id) handler.updateUser(token, id, data); 
    else handler.createUser(token, data);
};

function confirmDeleteUser(id) {
        showLoading();
        const token = sessionStorage.getItem('sessionToken');

        google.script.run.withSuccessHandler(res => {
            hideLoading();
            if(res.success) { showAlert('ลบเรียบร้อย'); loadUsersForAdmin(); } 
            else showAlert(res.message, 'error');
        }).deleteUser(token, id); 
    }

    let allRegistrationsCache = []; 
    let currentSelectedJobId = null;

function loadRegistrationsForAdmin() {
    showLoading();
    // Reset View
    document.getElementById('regMasterView').style.display = 'block';
    document.getElementById('regDetailView').style.display = 'none';

    google.script.run.withSuccessHandler(regs => {
        hideLoading();

        allRegistrationsCache = regs; 
        renderRegMasterTable(regs);
    })
   .withFailureHandler(err => { // เพิ่มตัวดัก Error ด้วย
        hideLoading();
        console.error("Server Error:", err);
        showAlert("เกิดข้อผิดพลาดในการดึงข้อมูล: " + err.message, 'error');
    })
    .getAllRegistrations(sessionStorage.getItem('sessionToken')); // 🛡️ แนบ Token
}

function renderRegMasterTable(regs) {
    const tbody = document.querySelector('#regMasterTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!regs || !Array.isArray(regs) || regs.length === 0) {
        document.getElementById('noRegMaster').style.display = 'block';
        document.getElementById('noRegMaster').innerText = "ไม่พบข้อมูลใบสมัครในระบบ";
        return;
    }

    document.getElementById('noRegMaster').style.display = 'none';
    let filteredRegs = regs;

    // กรองตามหน่วยงาน (Staff)
    if (currentUser && currentUser.role === 'staff') {
        const myAgency = String(currentUser.faculty || '').trim();
        filteredRegs = regs.filter(r => {
            const jobAgency = String(r.jobAgency || '').trim();
            return jobAgency === myAgency;
        });
    }

    if (filteredRegs.length === 0) {
        document.getElementById('noRegMaster').style.display = 'block';
        document.getElementById('noRegMaster').innerText = "ไม่พบรายการสมัครงานของหน่วยงานท่าน";
        return;
    }

    // จัดกลุ่มตามรหัสงาน
    const grouped = filteredRegs.reduce((acc, r) => {
        const actId = r.activityId || 'unknown'; 
        if (!acc[actId]) acc[actId] = [];
        acc[actId].push(r);
        return acc;
    }, {});

    // --- กรองตาม Tab อดีต/อนาคต ---
    const now = new Date();
    const todayTime = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(); // เที่ยงคืนวันนี้
    
    let displayGroups = [];

    Object.keys(grouped).forEach(activityId => {
        const group = grouped[activityId];
        const first = group[0];
        let jobDateObj = null;
        
        let dateStr = first.activityDate;
        if (dateStr) {
            // ถ้าเป็นงานเหมา (มี |) ให้เอาวันสุดท้ายมาเป็นเกณฑ์
            if (dateStr.includes('|')) dateStr = dateStr.split('|')[1]; 
            jobDateObj = parseDateString(dateStr); 
        }
        
        let includeGroup = true;
        if (currentRegJobFilter !== 'all' && jobDateObj) {
            const jobTime = new Date(jobDateObj.getFullYear(), jobDateObj.getMonth(), jobDateObj.getDate()).getTime();
            
            if (currentRegJobFilter === 'upcoming') {
                includeGroup = jobTime >= todayTime; // งานวันนี้ หรือ อนาคต
            } else if (currentRegJobFilter === 'past') {
                includeGroup = jobTime < todayTime;  // งานที่ผ่านไปแล้ว
            }
        }
        
        if(includeGroup) {
            displayGroups.push({ activityId, group, first, jobDateObj });
        }
    });

    // เรียงลำดับวันที่
    displayGroups.sort((a, b) => {
        const timeA = a.jobDateObj ? a.jobDateObj.getTime() : 0;
        const timeB = b.jobDateObj ? b.jobDateObj.getTime() : 0;
        // หากดูงานในอดีต ให้เอาอดีตที่เพิ่งผ่านไปขึ้นก่อน (มากไปน้อย)
        if (currentRegJobFilter === 'past') return timeB - timeA; 
        // หากดูงานอนาคต ให้เอางานใกล้สุดขึ้นก่อน (น้อยไปมาก)
        return timeA - timeB; 
    });

    if (displayGroups.length === 0) {
        document.getElementById('noRegMaster').style.display = 'block';
        document.getElementById('noRegMaster').innerText = "ไม่พบรายการในหมวดหมู่นี้";
        return;
    }

    displayGroups.forEach(item => {
        const { activityId, group, first } = item;
        const totalApplicants = group.length;
        const pendingCount = group.filter(r => r.status === 'pending').length; // คนที่ยังไม่ได้ตรวจ
        const row = tbody.insertRow();
        
        row.insertCell().innerHTML = `
            <strong>${first.jobTitle || 'ไม่ระบุชื่องาน'}</strong><br>
            <small style="color:gray">หน่วยงาน: ${first.jobAgency || '-'}</small>
        `;
        
        // จัดการวันที่แสดงผล (รองรับแบบเหมา)
        let dateDisplay = first.activityDate || '-';
        if (dateDisplay.includes('|')) {
            const parts = dateDisplay.split('|');
            dateDisplay = `${formatDate(parts[0])} - ${formatDate(parts[1])}`;
        } else {
            dateDisplay = formatDate(dateDisplay);
        }
        row.insertCell().innerHTML = `<div style="white-space: nowrap;">${dateDisplay}</div>`;
        
        // แจ้งเตือนถ้ายอดรอยืนยันมีเหลืออยู่
        let badgeHtml = `<span class="badge-count">${totalApplicants} คน</span>`;
        if(pendingCount > 0) {
            badgeHtml += `<div style="font-size:11px; color:#ff9800; margin-top:3px; font-weight:bold;">
                            <i class="material-icons" style="font-size:12px; vertical-align:middle;">error_outline</i> รอตรวจ ${pendingCount}
                          </div>`;
        }

        row.insertCell().innerHTML = `<div style="text-align:center;">${badgeHtml}</div>`;

        const actionCell = row.insertCell();
        actionCell.style.textAlign = 'center';

        const btn = document.createElement('button');
        btn.className = 'btn btn-primary';
        btn.innerHTML = '<i class="material-icons" style="vertical-align:middle; font-size:18px;">visibility</i> ดูผู้สมัคร';
        
        btn.onclick = () => openRegDetail(activityId, first.jobTitle, first.activityDate);

        actionCell.appendChild(btn);
    });
}

function openRegDetail(activityId, jobTitle, jobDate) {
    currentSelectedJobId = activityId;
    
    document.getElementById('detailJobTitle').textContent = jobTitle || 'ไม่ระบุชื่องาน';
    let dateDisplay = jobDate || '-';
    if (dateDisplay.includes('|')) {
        const parts = dateDisplay.split('|');
        dateDisplay = `${formatDate(parts[0])} - ${formatDate(parts[1])}`;
    } else {
        dateDisplay = formatDate(jobDate);
    }
    document.getElementById('detailJobDate').textContent = dateDisplay;

    const jobRegs = allRegistrationsCache.filter(r => String(r.activityId) === String(activityId));
    
    document.getElementById('countPending').textContent = jobRegs.filter(r => r.status === 'pending').length;
    document.getElementById('countConfirmed').textContent = jobRegs.filter(r => r.status === 'confirmed').length;
    document.getElementById('countCancelled').textContent = jobRegs.filter(r => r.status === 'cancelled').length;
    document.getElementById('regMasterView').style.display = 'none';
    document.getElementById('regDetailView').style.display = 'block';

    switchRegTab('pending'); 
}

function switchRegTab(status) {
    // จัดการปุ่ม Active
    document.querySelectorAll('#regDetailView .reg-tab-btn').forEach(btn => btn.classList.remove('active'));
    const btns = document.querySelectorAll('#regDetailView .reg-tab-btn');
    if(status === 'pending') btns[0].classList.add('active');
    if(status === 'confirmed') btns[1].classList.add('active');
    if(status === 'cancelled') btns[2].classList.add('active');

    // กรองข้อมูล
    const filteredData = allRegistrationsCache.filter(r => 
        String(r.activityId) === String(currentSelectedJobId) && r.status === status
    );

    const tbody = document.querySelector('#regDetailTable tbody');
    tbody.innerHTML = '';

    if (filteredData.length === 0) {
        document.getElementById('noRegDetail').style.display = 'block';
    } else {
        document.getElementById('noRegDetail').style.display = 'none';
        filteredData.forEach(r => {
            const row = tbody.insertRow();                  
            const displayName = r.studentName || r.userName || 'ไม่ระบุชื่อ';
            const displayId = r.studentId || r.userStudentId || '-';
            const displayPhone = r.phone || r.userPhone || '-';
            const displayFaculty = r.faculty || r.userFaculty || '-';

            row.insertCell().innerHTML = `<strong>${displayName}</strong><br><small style="color:#666">${displayId}</small>`;
            row.insertCell().textContent = r.timeSlot === 'morning' ? 'เช้า' : (r.timeSlot === 'afternoon' ? 'บ่าย' : 'เย็น');
            row.insertCell().innerHTML = `${displayPhone}<br><small>${displayFaculty}</small>`;
            
            let statusHtml = '';
            if(r.status === 'pending') statusHtml = '<span style="color:#ffc107; font-weight:bold;">รอพิจารณา</span>';
            if(r.status === 'confirmed') statusHtml = '<span style="color:#28a745; font-weight:bold;">รับแล้ว</span>';
            if(r.status === 'cancelled') statusHtml = '<span style="color:#dc3545; font-weight:bold;">ไม่ผ่าน</span>';
            row.insertCell().innerHTML = statusHtml;

            const actionCell = row.insertCell();
            actionCell.style.textAlign = 'center';
            const editBtn = document.createElement('button');
            editBtn.className = 'btn btn-info';
            editBtn.innerHTML = '<i class="material-icons" style="font-size:16px;">edit</i>';
            editBtn.style.padding = '5px 10px';
            editBtn.onclick = () => {
                document.getElementById('editRegId').value = r.id;
                document.getElementById('editRegUserName').value = displayName;
                document.getElementById('editRegJobInfo').value = `${r.jobTitle} (${r.timeSlot})`;
                document.getElementById('editRegStatus').value = r.status;
                document.getElementById('editRegistrationModal').style.display = 'flex';
            };
            actionCell.appendChild(editBtn);
        });
    }
}
function backToRegMaster() {
    document.getElementById('regDetailView').style.display = 'none';
    document.getElementById('regMasterView').style.display = 'block';
    currentSelectedJobId = null;
}


document.getElementById('editRegistrationForm').onsubmit = (e) => {
    e.preventDefault(); 
    
    const regId = document.getElementById('editRegId').value;
    const newStatus = document.getElementById('editRegStatus').value;

    showLoading();
    // 🛡️ ดึง Token ก่อนส่ง
    const token = sessionStorage.getItem('sessionToken');

    google.script.run.withSuccessHandler(res => {
        hideLoading(); 
        if(res.success) { 
            document.getElementById('editRegistrationModal').style.display = 'none'; 
            showAlert('อัปเดตสถานะเรียบร้อย');
            
            const regIndex = allRegistrationsCache.findIndex(r => r.id == regId);
            if(regIndex !== -1) {
                allRegistrationsCache[regIndex].status = newStatus;
            }

            const currentJobTitle = document.getElementById('detailJobTitle').textContent;
            const currentJobDate = document.getElementById('detailJobDate').textContent;
            
            openRegDetail(currentSelectedJobId, currentJobTitle, currentJobDate);
            switchRegTab(newStatus);

        } else {
            showAlert(res.message, 'error');
        }
    }).updateRegistration(token, regId, {status: newStatus}); // 🛡️ แนบ Token ตรงนี้
};

// Hybrid dashboard: retain budget cards and replace only student statistic cards.
let dashboardFiscalSelection=null, dashboardFiscalActive=null, dashboardFiscalRequest=0;
function dashboardFiscalToken_(){return sessionStorage.getItem('sessionToken')||'';}
function dashboardFiscalNumber_(value){if(value===null||value===undefined||value==='')return '—';const n=Number(value);return Number.isFinite(n)?n.toLocaleString('th-TH'):'—';}
function dashboardFiscalSet_(id,value){const el=document.getElementById(id);if(el)el.textContent=value;}
function dashboardFiscalSelector_(){
    let host=document.getElementById('dashboardFiscalControl');if(host)return host;
    const title=document.getElementById('dashTitle');if(!title||!title.parentNode)return null;
    host=document.createElement('div');host.id='dashboardFiscalControl';
    const css=document.createElement('style');css.textContent=`
#adminDashboardSection #dashboardFiscalControl{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px 16px;box-sizing:border-box;margin:14px 0 8px;padding:11px 14px;border:1px solid #dce6f1;border-radius:10px;background:#f5f8fc;color:var(--secondary-color,#0d47a1);font-family:inherit}
#dashboardFiscalControl .dfc-field{display:flex;align-items:center;flex-wrap:wrap;gap:10px 12px;min-width:0;flex:1 1 auto}
#dashboardFiscalControl .dfc-label{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;margin:0;line-height:1.5;white-space:nowrap;color:var(--secondary-color,#0d47a1)}
#dashboardFiscalControl .dfc-label .material-icons{font-size:20px;flex:none}
#dashboardFiscalControl .dfc-select-wrap{display:flex;align-items:center;position:relative;min-width:0;max-width:100%;flex:0 1 236px}
#adminDashboardSection #dashboardFiscalYear{appearance:none;-webkit-appearance:none;display:block;box-sizing:border-box;width:100%;min-width:0;max-width:100%;height:40px;margin:0;padding:7px 36px 7px 12px;border:1px solid #bdcfe2;border-radius:8px;background:#fff;color:#183c61;font:inherit;font-size:14px;font-weight:600;line-height:1.4;cursor:pointer;box-shadow:0 1px 2px #143b6510}
#dashboardFiscalControl .dfc-chevron{position:absolute;right:14px;width:8px;height:8px;border-right:2px solid #426b98;border-bottom:2px solid #426b98;transform:translateY(-2px) rotate(45deg);pointer-events:none}
#adminDashboardSection #dashboardFiscalYear:focus{border-color:var(--secondary-color,#0d47a1);outline:2px solid #c2d9f5;outline-offset:1px}
#adminDashboardSection #dashboardFiscalYear:disabled{opacity:.65;cursor:wait}
#dashboardFiscalControl #dashboardFiscalMode{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;line-height:1.5;color:#47627d;border:1px solid #d6e2ef;background:#fff;border-radius:20px;padding:5px 10px;max-width:100%;overflow-wrap:anywhere;box-sizing:border-box}
#dashboardFiscalControl #dashboardFiscalMode:empty{display:none}
#dashboardFiscalControl #dashboardFiscalMode::before{content:'';width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:#688bb0}
#adminDashboardSection #dashSubtitle{display:block;font-size:12px;line-height:1.5;margin:0;color:#64748b!important}
@media(max-width:600px){#adminDashboardSection #dashboardFiscalControl{padding:10px 12px;gap:8px 12px}#dashboardFiscalControl .dfc-field{flex:1 1 100%;gap:6px 10px}#dashboardFiscalControl .dfc-select-wrap{flex:1 1 190px}}
@media(max-width:420px){#dashboardFiscalControl .dfc-label{width:100%}#dashboardFiscalControl .dfc-select-wrap{flex:1 1 100%}#dashboardFiscalControl #dashboardFiscalMode{font-size:11px}}
`;
    host.appendChild(css);
    const field=document.createElement('div');field.className='dfc-field';
    const label=document.createElement('label');label.className='dfc-label';label.htmlFor='dashboardFiscalYear';
    const icon=document.createElement('i');icon.className='material-icons';icon.textContent='date_range';icon.setAttribute('aria-hidden','true');label.append(icon,document.createTextNode('ปีงบประมาณ'));
    const wrap=document.createElement('div');wrap.className='dfc-select-wrap';
    const select=document.createElement('select');select.id='dashboardFiscalYear';select.className='clean-input';select.setAttribute('aria-describedby','dashboardFiscalMode');select.addEventListener('change',()=>{dashboardFiscalSelection=Number(select.value);dashboardFiscalLoadYear_(dashboardFiscalSelection);});
    const arrow=document.createElement('span');arrow.className='dfc-chevron';arrow.setAttribute('aria-hidden','true');wrap.append(select,arrow);
    const note=document.createElement('span');note.id='dashboardFiscalMode';note.setAttribute('role','status');
    field.append(label,wrap);host.append(field,note);title.parentNode.insertBefore(host,title.nextSibling);return host;
}
function dashboardStudentTable_(){
    let table=document.getElementById('dashboardStudentSummary');if(table)return table;
    const root=document.getElementById('adminDashboardSection'),grid=root&&root.querySelector('.admin-stat-grid');if(!grid)return null;
    // Do not replace Body/AppShell. Retain the budget card elements exactly as they are.
    ['cardHiredGlobalContainer','cardHiredLocalContainer','cardNotHiredContainer','cardEligibleContainer','cardRegisteredGlobalContainer'].forEach(id=>{const card=document.getElementById(id);if(card)card.remove();});
    table=document.createElement('section');table.id='dashboardStudentSummary';
    table.innerHTML=`<style>
#adminDashboardSection .admin-stat-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,350px),1fr))}
#dashboardStudentSummary{margin-top:22px;border:1px solid #e2e8f0;border-radius:9px;background:#fff;min-width:0;overflow:hidden}
#dashboardStudentSummary .ds-heading{display:flex;align-items:center;gap:9px;padding:14px 16px;color:var(--secondary-color,#0d47a1);font-weight:700;font-size:16px;line-height:1.45}
#dashboardStudentSummary .ds-scope{font-size:12px;color:#64748b;font-weight:400;margin-top:3px}
#dashboardStudentSummary .clean-table{border:0;border-radius:0;table-layout:fixed;margin:0}
#dashboardStudentSummary .clean-table th{background:var(--secondary-color,#0d47a1);color:#fff;padding:10px 14px;border:0;font-size:13px}
#dashboardStudentSummary .clean-table td{padding:12px 14px;vertical-align:middle;white-space:normal;overflow-wrap:anywhere}
#dashboardStudentSummary tr[hidden],#dashboardStudentSummary [hidden]{display:none!important}
#dashboardStudentSummary .ds-label{display:flex;gap:10px;align-items:center;line-height:1.5;font-size:14px;font-weight:600}
#dashboardStudentSummary .ds-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:8px;flex:0 0 36px;background:#edf3fb;color:var(--secondary-color,#0d47a1)}
#dashboardStudentSummary .ds-number{text-align:right;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--secondary-color,#0d47a1);width:28%}
#dashboardStudentSummary .ds-hired .ds-icon{background:#e7f5eb;color:#177245}#dashboardStudentSummary .ds-hired .ds-number{color:#177245}
#dashboardStudentSummary .ds-unhired .ds-icon{background:#fff3e1;color:#aa5c0c}#dashboardStudentSummary .ds-unhired .ds-number{color:#aa5c0c}
#dashboardStudentSummary .ds-eligible .ds-icon{background:#f1eafa;color:#7043a7}#dashboardStudentSummary .ds-eligible .ds-number{color:#7043a7}
#dashboardStudentSummary .ds-footer{padding:12px 14px;border-top:1px solid #e2e8f0;font-size:13px;color:#475569}
#dashboardStudentSummary .ds-progress-label{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:7px}
#dashboardStudentSummary .ds-track{height:7px;background:#e6edf5;border-radius:9px;overflow:hidden}#dashboardStudentSummary .ds-fill{height:100%;background:var(--secondary-color,#0d47a1);width:0}
#dashboardStudentSummary .ds-warning{padding:8px 14px;color:#92550d;font-size:12px;overflow-wrap:anywhere}
@media(max-width:480px){#dashboardStudentSummary .ds-heading{padding:12px;font-size:15px}#dashboardStudentSummary .clean-table th,#dashboardStudentSummary .clean-table td{padding:10px 8px}#dashboardStudentSummary .ds-label{font-size:12px;gap:7px}#dashboardStudentSummary .ds-icon{width:27px;height:27px;flex-basis:27px}#dashboardStudentSummary .ds-icon i{font-size:18px}#dashboardStudentSummary .ds-number{font-size:17px}}
</style><div class="ds-heading"><i class="material-icons" aria-hidden="true">groups</i><div>สถิตินักศึกษาจ้างงานระหว่างเรียน<div id="dsScope" class="ds-scope"></div></div></div>
<table class="clean-table" aria-label="สถิตินักศึกษาจ้างงานระหว่างเรียน"><thead><tr><th scope="col">รายการสถิติ</th><th scope="col" style="width:28%;text-align:right">จำนวน (คน)</th></tr></thead><tbody>
<tr class="ds-hired"><td><div class="ds-label"><span class="ds-icon"><i class="material-icons" aria-hidden="true">person_pin</i></span><span>นักศึกษาที่มีประวัติการทำงาน<span id="dsWorkScope" class="ds-scope" style="display:block"></span></span></div></td><td id="dsHired" class="ds-number">—</td></tr>
<tr class="ds-unhired"><td><div class="ds-label"><span class="ds-icon"><i class="material-icons" aria-hidden="true">person_off</i></span><span>นักศึกษาที่ยังไม่มีประวัติการทำงาน<span id="dsNoWorkScope" class="ds-scope" style="display:block"></span></span></div></td><td id="dsNotHired" class="ds-number">—</td></tr>
<tr class="ds-eligible"><td><div class="ds-label"><span class="ds-icon"><i class="material-icons" aria-hidden="true">groups</i></span><span>ผู้มีสิทธิ์ลงทะเบียนใช้งานระบบ<span class="ds-scope" style="display:block">ภาพรวมมหาวิทยาลัย</span></span></div></td><td id="dsEligible" class="ds-number">—</td></tr>
<tr id="dsRegisteredRow" hidden><td><div class="ds-label"><span class="ds-icon"><i class="material-icons" aria-hidden="true">how_to_reg</i></span><span>นักศึกษาที่ลงทะเบียนขอใช้งานระบบแล้ว<span class="ds-scope" style="display:block">ภาพรวมมหาวิทยาลัย</span></span></div></td><td id="dsRegistered" class="ds-number">—</td></tr>
</tbody></table><div id="dsProgress" class="ds-footer" hidden><div class="ds-progress-label"><span>อัตราการลงทะเบียนใช้งานระบบ</span><strong id="dsRate"></strong></div><div id="dsProgressBar" class="ds-track" role="progressbar" aria-label="อัตราการลงทะเบียน" aria-valuemin="0" aria-valuemax="100"><div id="dsFill" class="ds-fill"></div></div></div><div id="dsWarning" class="ds-warning" role="status" hidden></div>`;
    grid.insertAdjacentElement('afterend',table);return table;
}
function dashboardFiscalRender_(stats,year,archived,agency,warning){
    if(!dashboardStudentTable_())return;
    const adminView=['admin','executive'].includes(String(currentUser.role||'').toLowerCase());
    ['statTotalAllocated','statTotalUsed','statTotalBalance'].forEach((id,i)=>dashboardFiscalSet_(id,dashboardFiscalNumber_([stats.allocated,stats.used,stats.balance][i])));
    dashboardFiscalSet_('dsHired',dashboardFiscalNumber_(adminView?stats.hiredCountGlobal:stats.hiredCountLocal));
    dashboardFiscalSet_('dsNotHired',dashboardFiscalNumber_(stats.notHiredCount));dashboardFiscalSet_('dsEligible',dashboardFiscalNumber_(stats.eligibleCount));
    dashboardFiscalSet_('dsRegistered',adminView?dashboardFiscalNumber_(stats.totalRegisteredGlobal):'—');document.getElementById('dsRegisteredRow').hidden=!adminView;
    const scope=adminView?'ภาพรวมมหาวิทยาลัย':'เฉพาะหน่วยงาน';dashboardFiscalSet_('dsWorkScope',scope);dashboardFiscalSet_('dsNoWorkScope',scope);dashboardFiscalSet_('dsScope','ปีงบประมาณ '+(year||'—')+' • '+(adminView?'ภาพรวมมหาวิทยาลัย':agency||'หน่วยงาน'));
    const eligible=stats.eligibleCount,registered=stats.totalRegisteredGlobal;
    const ratio=adminView&&eligible!=null&&registered!=null&&Number(eligible)>0&&Number(registered)>=0&&Number(registered)<=Number(eligible)?Math.round(Number(registered)/Number(eligible)*1000)/10:null;
    document.getElementById('dsProgress').hidden=ratio===null;document.getElementById('dsFill').style.width=(ratio||0)+'%';document.getElementById('dsProgressBar').setAttribute('aria-valuenow',String(ratio||0));dashboardFiscalSet_('dsRate',ratio===null?'':ratio.toLocaleString('th-TH')+'%');
    const warn=document.getElementById('dsWarning');warn.textContent=warning||'';warn.hidden=!warning;
    const title=document.getElementById('dashTitle');if(title){title.replaceChildren();const i=document.createElement('i');i.className='material-icons';i.style.verticalAlign='bottom';i.textContent='analytics';title.append(i,document.createTextNode(' ภาพรวมงบประมาณ ('+(adminView?'มหาวิทยาลัยอุบลราชธานี':agency||'หน่วยงาน')+')'));}
    dashboardFiscalSet_('dashSubtitle',archived?'ข้อมูลย้อนหลัง (อ่านอย่างเดียว)':'ข้อมูลสรุปปีงบประมาณ '+(year||'—'));
}
function dashboardFiscalRequest_(name,...args){return new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[name].apply(null,args));}
function dashboardFiscalContext_(){return {token:dashboardFiscalToken_(),role:String(currentUser&&currentUser.role||'').toLowerCase(),agency:String(currentUser&&currentUser.faculty||'').trim()};}
function dashboardFiscalValid_(id,ctx){const now=dashboardFiscalContext_();return id===dashboardFiscalRequest&&now.token===ctx.token&&now.role===ctx.role&&now.agency===ctx.agency;}
async function dashboardFiscalLoadYear_(year,loadedBundle){
    const id=++dashboardFiscalRequest,ctx=dashboardFiscalContext_(),requested=Number(year),staff=ctx.role==='staff';
    if(!ctx.token||!['admin','executive','staff'].includes(ctx.role))return;
    dashboardFiscalRender_({},requested,requested!==dashboardFiscalActive,ctx.agency,'');dashboardFiscalSet_('dashboardFiscalMode','กำลังโหลดข้อมูล…');
    // Single authenticated request for both independent results.
    let bundle;
    try{bundle=loadedBundle||await dashboardFiscalRequest_('getFiscalDashboardBundle',ctx.token,requested);}
    catch(e){if(dashboardFiscalValid_(id,ctx)){dashboardFiscalSet_('dashboardFiscalMode','โหลดข้อมูลไม่สำเร็จ');showAlert(String(e.message||e),'error');}return;}
    if(!bundle||!bundle.success||Number(bundle.year)!==requested||!bundle.budget||!bundle.students){
      if(dashboardFiscalValid_(id,ctx))dashboardFiscalSet_('dashboardFiscalMode','โหลดข้อมูลไม่สำเร็จ');return;
    }
    const b=bundle.budget,s=bundle.students;
    if(!dashboardFiscalValid_(id,ctx))return;
    let stats={},notes=[];const budget=b.status==='fulfilled'?b.value:null,students=s.status==='fulfilled'?s.value:null;
    if(budget&&budget.success&&Number(budget.year)===requested&&Array.isArray(budget.stats)){
      const lines=budget.stats.filter(x=>!staff||String(x.department||'').trim()===ctx.agency);const allocated=lines.reduce((sum,x)=>sum+(Number(x.allocated)||0),0),used=lines.reduce((sum,x)=>sum+(Number(x.used)||0),0);stats={allocated,used,balance:allocated-used};
      if(Array.isArray(budget.warnings))notes.push(...budget.warnings);
    }else notes.push('โหลดงบประมาณไม่สำเร็จ: '+String(b.status==='rejected'?(b.reason&&b.reason.message||b.reason):budget&&budget.message||'กรุณาตรวจสอบข้อมูล'));
    if(students&&students.success&&students.stats&&Number(students.fiscalYear)===requested&&students.scope===(staff?'agency':'global')&&(!staff||String(students.agency||'').trim()===ctx.agency)){
      Object.assign(stats,students.stats);if(students.warning)notes.push(students.warning);
    }else notes.push('โหลดสถิตินักศึกษาไม่สำเร็จ กรุณาตรวจสอบเวอร์ชัน GAS');
    dashboardFiscalRender_(stats,requested,requested!==dashboardFiscalActive,ctx.agency,notes.join(' • '));dashboardFiscalSet_('dashboardFiscalMode',requested!==dashboardFiscalActive?'ข้อมูลย้อนหลัง':'ปีปัจจุบัน');
}
async function loadDashboardOverview(){
    if(!dashboardFiscalSelector_()||!dashboardStudentTable_())return;
    const id=++dashboardFiscalRequest,ctx=dashboardFiscalContext_();if(!ctx.token||!['admin','executive','staff'].includes(ctx.role))return;
    dashboardFiscalRender_({},null,false,ctx.agency,'');dashboardFiscalSet_('dashboardFiscalMode','กำลังโหลดข้อมูล…');
    const select=document.getElementById('dashboardFiscalYear');select.disabled=true;
    try{const bundle=await dashboardFiscalRequest_('getFiscalDashboardBundle',ctx.token,dashboardFiscalSelection);if(!dashboardFiscalValid_(id,ctx))return;
      const res=bundle&&bundle.years;
      if(!res||!res.success||!Number.isInteger(Number(res.activeYear)))throw Error('โหลดปีงบประมาณไม่สำเร็จ');
      const active=Number(res.activeYear),years=[...new Set([active,...(res.years||[]).map(Number).filter(Number.isInteger)])].sort((a,b)=>b-a);dashboardFiscalActive=active;
      select.replaceChildren();years.forEach(y=>{const opt=document.createElement('option');opt.value=String(y);opt.textContent='ปีงบประมาณ '+y+(y===active?' (ปัจจุบัน)':' (ย้อนหลัง)');select.appendChild(opt);});
      if(!years.includes(Number(dashboardFiscalSelection)))dashboardFiscalSelection=active;select.value=String(dashboardFiscalSelection);select.disabled=false;await dashboardFiscalLoadYear_(dashboardFiscalSelection,bundle);
    }catch(e){if(dashboardFiscalValid_(id,ctx)){select.disabled=false;dashboardFiscalSet_('dashboardFiscalMode','โหลดข้อมูลไม่สำเร็จ');showAlert(String(e.message||e),'error');}}
}

    function base64ToBlob(base64, mimeType) {
        const byteString = atob(base64); const arrayBuffer = new ArrayBuffer(byteString.length); const uint8Array = new Uint8Array(arrayBuffer);
        for (let i = 0; i < byteString.length; i++) uint8Array[i] = byteString.charCodeAt(i);
        return new Blob([arrayBuffer], { type: mimeType });
    }
    const handleDownload = (filterType) => {
        showLoading();
        const start = document.getElementById('downloadStartDate').value; const end = document.getElementById('downloadEndDate').value;
        google.script.run.withSuccessHandler(res => {
            hideLoading();
            if(res.success) {
                const blob = base64ToBlob(res.data, 'text/csv;charset=utf-8;');
                const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = res.filename; link.click();
            } else showAlert(res.message, 'error');
        }).downloadFilteredRegistrations(filterType, start, end, 'csv');
    };

    document.querySelectorAll('.close-button, .close-modal-btn').forEach(b => b.addEventListener('click', function() { this.closest('.modal').style.display='none';}));

    function populateAllocDept() {
        populateDepartments('allocDepartment');
    }

// Staff expenditure review: scope and fiscal year are validated again by GAS.
(function(){
  'use strict';
  const el=id=>document.getElementById(id),root=el('staffDisbursementReviewSection');
  if(!root||root.dataset.srBound)return;root.dataset.srBound='1';
  let report=null,requestId=0,reportToken='',selectedYear='';
  const token=()=>sessionStorage.getItem('sessionToken')||'';
  const staff=()=>typeof currentUser!=='undefined'&&currentUser&&String(currentUser.role).toLowerCase()==='staff'&&!!token();
  const active=()=>staff()&&root.classList.contains('active');
  const agency=()=>String(currentUser&&currentUser.faculty||'').trim();
  const money=v=>v==null?'—':Number(v).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
  const count=v=>v==null?'—':Number(v).toLocaleString('th-TH');
  const note='คงเหลือคำนวณจากงบจัดสรรทั้งปีหักยอดอนุมัติเบิกจ่ายสะสม ไม่ใช่ยอดจัดสรร ณ สิ้นเดือน; สรุปงบแสดงผู้สมัครไม่ซ้ำจากฐานรายชื่อของหน่วยงาน; รายเดือนและรวมทั้งปีแสดงนักศึกษาไม่ซ้ำจากรายการอนุมัติรอกองคลังโอนเงินและโอนเงินสำเร็จ';
  const headers=['เดือนปฏิบัติงาน','นักศึกษา (คน)','ยอดอนุมัติเบิกจ่าย (บาท)','โอนสำเร็จ (บาท)','อนุมัติรอโอน (บาท)','ยอดใช้สะสม (บาท)','คงเหลือ (บาท)'];
  const overviewHeaders=['หน่วยงาน','จัดสรร (บาท)','อนุมัติเบิกจ่าย (บาท)','นักศึกษา (คน)','โอนสำเร็จ (บาท)','คงเหลือ (บาท)'];
  const outstanding=r=>Math.round((r.used-r.paid)*100)/100;
  const overview=r=>[r.agency,money(r.allocated),money(r.summary.used),count(r.summary.applicants),money(r.summary.paid),money(r.summary.balance)];
  const values=r=>[r.label,count(r.students),money(r.used),money(r.paid),money(outstanding(r)),money(r.cumulative),money(r.balance)];
  function showMonthStudents(m){
    if(!currentReport())return;
    const list=Array.isArray(m.studentDetails)?m.studentDetails:null;
    if(!list){Swal.fire({icon:'warning',text:'กรุณาอัปเดต Backend รายงานก่อนเปิดรายชื่อ'});return;}
    const wrap=document.createElement('div');
    wrap.style.cssText='text-align:left;max-height:58vh;overflow:auto;';
    const caption=document.createElement('p');caption.textContent='หน่วยงาน '+report.agency+' • '+count(list.length)+' คน (นับไม่ซ้ำ)';wrap.append(caption);
    if(!list.length){const p=document.createElement('p');p.textContent='ไม่มีรายชื่อนักศึกษาที่มีรายการเบิกจ่ายในเดือนนี้';wrap.append(p);}
    else{
      const t=document.createElement('table');t.className='clean-table';t.style.cssText='width:100%;min-width:480px;border-collapse:collapse;';
      const head=t.createTHead().insertRow();['ลำดับ','รหัสนักศึกษา','ชื่อ–นามสกุล','ยอดอนุมัติ (บาท)','โอนสำเร็จ (บาท)'].forEach(v=>{const th=document.createElement('th');th.textContent=v;head.append(th);});
      const body=t.createTBody();
      list.forEach((p,i)=>{const tr=body.insertRow();[i+1,p.studentId,p.studentName,money(p.used),money(p.paid)].forEach(v=>tr.insertCell().textContent=v);});
      wrap.append(t);
    }
    Swal.fire({title:'รายชื่อนักศึกษา — '+m.label,html:wrap,width:'min(900px,96vw)',confirmButtonText:'ปิด'});
  }
  function row(parent,cells,negative,month){const tr=document.createElement('tr');cells.forEach((v,i)=>{const td=document.createElement('td');
    if(month&&i===1){const b=document.createElement('button');b.type='button';b.textContent=v;b.title='ดูรายชื่อนักศึกษา '+month.label;b.setAttribute('aria-label',b.title+' '+v+' คน');b.style.cssText='border:none;background:none;color:#0d47a1;text-decoration:underline;cursor:pointer;font:inherit;font-weight:700;padding:6px 10px;';b.addEventListener('click',()=>showMonthStudents(month));td.appendChild(b);}
    else td.textContent=v;
    if(i===cells.length-1&&negative)td.className='sr-negative';tr.appendChild(td);});parent.appendChild(tr);}
  function clear(){report=null;reportToken='';el('srData').hidden=true;el('srWarnings').hidden=true;el('srWarnings').textContent='';['srOverview','srMonths','srTotal'].forEach(id=>el(id).replaceChildren());['srAllocated','srUsed','srPaid','srBalance'].forEach(id=>el(id).textContent='—');el('srPrint').disabled=el('srExport').disabled=true;}
  function render(r){
    el('srYear').replaceChildren();r.years.forEach(y=>{const o=document.createElement('option');o.value=y;o.textContent='พ.ศ. '+y+(y===r.activeYear?' (ปัจจุบัน)':'');el('srYear').append(o);});el('srYear').value=String(r.year);selectedYear=String(r.year);
    el('srAgency').textContent=r.agency+' • ปีงบประมาณ '+r.year+' • งบทำงานระหว่างเรียนภายใน';
    el('srAllocated').textContent=money(r.allocated);el('srUsed').textContent=money(r.summary.used);el('srPaid').textContent=money(r.summary.paid);el('srBalance').textContent=money(r.summary.balance);el('srBalance').classList.toggle('sr-negative',r.summary.balance!==null&&r.summary.balance<0);
    row(el('srOverview'),overview(r),r.summary.balance!==null&&r.summary.balance<0);r.months.forEach(m=>row(el('srMonths'),values(m),m.balance!==null&&m.balance<0,m));row(el('srTotal'),values(r.summary),r.summary.balance!==null&&r.summary.balance<0);
    el('srWarnings').textContent=(r.notes||[]).join('\n');el('srWarnings').hidden=!(r.notes||[]).length;el('srData').hidden=false;el('srStatus').textContent='ข้อมูล ณ '+r.asOf+(r.archived?' • ปีงบประมาณย้อนหลัง':'');el('srPrint').disabled=el('srExport').disabled=false;
  }
  function load(year){
    const id=++requestId,t=token();clear();if(!active()){el('srStatus').textContent='เมนูสำหรับสิทธิ์หน่วยงานเท่านั้น';return;}
    el('srAgency').textContent=agency();el('srStatus').textContent='กำลังโหลดข้อมูล…';el('srYear').disabled=el('srRefresh').disabled=true;
    const valid=()=>id===requestId&&active()&&token()===t;
    const fail=e=>{if(!valid())return;el('srStatus').textContent='โหลดไม่สำเร็จ: '+String(e&&e.message||e||'กรุณาลองใหม่');el('srRefresh').disabled=false;el('srYear').disabled=el('srYear').options.length<=1;};
    google.script.run.withSuccessHandler(r=>{
      if(!valid())return;
      if(!r||r.success!==true||r.agency!==agency()||!Array.isArray(r.months)||!r.summary||!Array.isArray(r.years)||!r.years.includes(r.year)){fail('ข้อมูลตอบกลับไม่ถูกต้อง');return;}
      report=r;reportToken=t;render(r);el('srYear').disabled=el('srRefresh').disabled=false;
    }).withFailureHandler(fail).getStaffDisbursementReview(t,year||null);
  }
  function currentReport(){return active()&&report&&reportToken===token()&&report.agency===agency()?report:null;}
  const safeCsv=v=>{let s=v==null?'':String(v);if(typeof v==='string'&&/^[\s\uFEFF]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  function exportCsv(){const r=currentReport();if(!r)return;const raw=m=>[m.label,m.students,m.used,m.paid,outstanding(m),m.cumulative,m.balance];const rows=[['รายงานตรวจสอบการเบิกจ่าย'],['หน่วยงาน',r.agency],['ปีงบประมาณ',r.year],['ข้อมูล ณ',r.asOf],['งบจัดสรรภายใน (บาท)',r.allocated],['ผู้สมัครทั้งหมด (คน)',r.summary.applicants],[],headers,...r.months.map(raw),raw(r.summary),[],[note],...(r.notes||[]).map(x=>[x])];const blob=new Blob(['\uFEFF'+rows.map(x=>x.map(safeCsv).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Staff_Disbursement_'+r.year+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function printReport(){const r=currentReport();if(!r)return;const w=window.open('','_blank');if(!w){el('srStatus').textContent='กรุณาอนุญาตป๊อปอัปเพื่อพิมพ์รายงาน';return;}try{w.opener=null;}catch(_){}const d=w.document;d.open();d.write('<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงานตรวจสอบการเบิกจ่าย</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:Sarabun,Tahoma,Arial,sans-serif;color:#172b43;font-size:12px;margin:20px}h1,h2,p{margin:0 0 7px}h1{font-size:20px}h2{font-size:15px;margin-top:14px}table{width:100%;border-collapse:collapse;margin:8px 0 12px}th,td{border:1px solid #aab8c6;padding:6px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#eaf0f6}tfoot{font-weight:bold}tr{break-inside:avoid}button{padding:8px 14px;cursor:pointer;margin-bottom:12px}@media print{button{display:none}body{margin:0}}</style></head><body></body></html>');d.close();const add=(tag,text)=>{const e=d.createElement(tag);e.textContent=text;d.body.append(e);return e;};const button=add('button','พิมพ์ / บันทึก PDF');button.onclick=()=>jobPrintDocument_(w,'รายงานตรวจสอบการเบิกจ่าย',d.body);add('p','หน่วยงาน: '+r.agency+' | ปีงบประมาณ '+r.year+' | ข้อมูล ณ '+r.asOf);add('p','เฉพาะงบทำงานระหว่างเรียนภายใน');const table=(head,rows,total)=>{const t=d.createElement('table'),thead=t.createTHead(),tr=thead.insertRow();head.forEach(v=>{const c=d.createElement('th');c.textContent=v;tr.append(c);});const body=t.createTBody();rows.forEach(a=>{const rr=body.insertRow();a.forEach(v=>rr.insertCell().textContent=v);});if(total){const rr=t.createTFoot().insertRow();total.forEach(v=>rr.insertCell().textContent=v);}d.body.append(t);};add('h2','สรุปงบประมาณหน่วยงาน');table(overviewHeaders,[overview(r)]);add('h2','การเบิกจ่ายรายเดือน');table(headers,r.months.map(values),values(r.summary));add('p',note);(r.notes||[]).forEach(x=>add('p',x));jobPreparePrint_(w,'รายงานตรวจสอบการเบิกจ่าย',d.body);w.focus();}
  setupNavClick('navStaffDisbursementReview','staffDisbursementReviewSection',()=>load(selectedYear));
  el('srYear').addEventListener('change',()=>load(el('srYear').value));el('srRefresh').addEventListener('click',()=>load(el('srYear').value));el('srPrint').addEventListener('click',printReport);el('srExport').addEventListener('click',exportCsv);
  // Never leave report data in a hidden section after navigating to a different page.
  new MutationObserver(()=>{if(!active()){++requestId;clear();selectedYear='';el('srAgency').textContent='หน่วยงานของท่าน';el('srRefresh').disabled=false;el('srYear').replaceChildren(new Option('ปีปัจจุบัน',''));el('srYear').disabled=true;}}).observe(root,{attributes:true,attributeFilter:['class']});
})();
