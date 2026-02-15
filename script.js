/* ======================================================
   1. CONFIGURATION & CLIENT INIT
   ====================================================== */
if (typeof window._HYGIE_URL === 'undefined') {
    window._HYGIE_URL = 'https://tfnvgsjfegrpsyuzthpn.supabase.co';
    window._HYGIE_KEY = 'sb_publishable_W6IMM3hM_0UK69ZMgaRrfA_PWJfL9j8';
    window._client = window.supabase.createClient(window._HYGIE_URL, window._HYGIE_KEY);
}

const db = {
    currentUser: null,
    currentRole: null,

    init: async function() {
        console.log("HygieGo System Initializing...");
        const storedUser = localStorage.getItem('hygieUser');
        const storedRole = localStorage.getItem('hygieRole');

        if (storedUser) {
            this.currentUser = JSON.parse(storedUser);
            this.currentRole = storedRole;
            this.updateNav();
        }

        // --- Logic ป้องกันการเข้า Dashboard ---
        if (window.location.pathname.includes("dashboard.html")) {
            if (!this.currentUser) {
                // 1. ไม่ได้ล็อกอิน -> เด้งไปหน้าแรกทันที
                window.location.href = 'index.html';
            } else if (this.currentRole === 'user' && this.currentUser.payment_status !== 'paid') {
                // 2. ล็อกอินแล้วแต่ยังไม่จ่ายเงิน -> แจ้งเตือนสวยๆ ก่อนเด้งไปหน้า Pricing
                Swal.fire({
                    icon: 'warning',
                    title: 'ยังไม่พบการชำระเงิน',
                    text: 'กรุณาเลือกซื้อแพ็คเกจเพื่อเปิดใช้งานระบบจัดการครับ',
                    confirmButtonColor: '#00C3AA',
                    confirmButtonText: 'ดูแพ็คเกจราคา',
                    allowOutsideClick: false
                }).then(() => {
                    window.location.href = 'pricing.html';
                });
            } else {
                // 3. ผ่านทุกเงื่อนไข -> โหลด Dashboard ตามปกติ
                await this.renderDashboard();
            }
        }
    },

    /* ======================================================
       2. AUTHENTICATION (LOGIN & REGISTER)
       ====================================================== */
    login: async function(email, password) {
        console.log("Attempting login for:", email);
        try {
            // 1. เช็ค Users
            let { data: user } = await window._client.from('Users').select('*').eq('email', email).single();
            if (user) {
                if (user.password_hash === password) {
                    this.saveSession(user, 'user');
                    return;
                }
            }

            // 2. เช็ค Admin
            let { data: admin } = await window._client.from('Admin').select('*').eq('email', email).single();
            if (admin) {
                if (admin.password_hash === password) {
                    this.saveSession(admin, 'admin');
                    return;
                }
            }

            Swal.fire({
                icon: 'error',
                title: 'เข้าสู่ระบบไม่สำเร็จ',
                text: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง ❌',
                confirmButtonColor: '#00C3AA'
            });

        } catch (err) {
            console.error("Login Error:", err);
            // แทนที่ alert("เกิดข้อผิดพลาดในการเชื่อมต่อระบบ");
            Swal.fire({
                icon: 'warning',
                title: 'การเชื่อมต่อผิดพลาด',
                text: 'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้ในขณะนี้ กรุณาลองใหม่ครับ',
                confirmButtonColor: '#00C3AA'
            });
        }
    },

    register: async function(userData) {
        try {
            const btn = document.getElementById("auth-btn-submit");
            if (btn) {
                btn.innerText = "กำลังบันทึก...";
                btn.disabled = true;
            }

            // Insert ลง Supabase
            const { data, error } = await window._client
                .from('Users')
                .insert([userData])
                .select();

            if (error) {
                console.error("Register Error:", error);
                if (error.message.includes("duplicate")) {
                    // แทนที่ alert("❌ อีเมลนี้ถูกใช้งานแล้ว");
                    Swal.fire({
                        icon: 'info',
                        title: 'อีเมลนี้มีเจ้าของแล้ว',
                        text: 'ดูเหมือนคุณจะมีบัญชีอยู่แล้ว ลองเข้าสู่ระบบดูไหมครับ?',
                        confirmButtonColor: '#00C3AA'
                    });
                } else {
                    // แทนที่ alert("เกิดข้อผิดพลาด: " + error.message);
                    Swal.fire({
                        icon: 'error',
                        title: 'สมัครสมาชิกไม่สำเร็จ',
                        text: 'ข้อผิดพลาด: ' + error.message,
                        confirmButtonColor: '#00C3AA'
                    });
                }
                return;
            }

            // แทนที่ alert("✅ สมัครสมาชิกสำเร็จ! ยินดีต้อนรับสู่ครอบครัว HygieGo");
            await Swal.fire({
                icon: 'success',
                title: 'สมัครสมาชิกสำเร็จ!',
                text: 'ยินดีต้อนรับสู่ครอบครัว HygieGo ✅',
                timer: 2000,
                showConfirmButton: false
            });

            // Auto Login หลังสมัครเสร็จ
            await this.login(userData.email, userData.password_hash);

        } catch (err) {
            console.error("System Error:", err);
            // แทนที่ alert("เกิดข้อผิดพลาดที่ไม่คาดคิด");
            Swal.fire({
                icon: 'warning',
                title: 'ระบบขัดข้อง',
                text: 'เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่อีกครั้ง',
                confirmButtonColor: '#00C3AA'
            });
        } finally {
            const btn = document.getElementById("auth-btn-submit");
            if (btn) {
                btn.innerText = "ลงทะเบียน";
                btn.disabled = false;
            }
        }
    },

    saveSession: function(data, role) {
        this.currentUser = data;
        this.currentRole = role;
        localStorage.setItem('hygieUser', JSON.stringify(data));
        localStorage.setItem('hygieRole', role);

        // 1. เช็คว่ามีลิงก์จ่ายเงินค้างไว้ไหม (กรณีเลือกแพ็คเกจมาก่อน Login)
        const pendingUrl = localStorage.getItem('pendingPaymentUrl');
        if (pendingUrl && role === 'user') {
            localStorage.removeItem('pendingPaymentUrl');
            window.location.href = pendingUrl;
            return;
        }

        // 2. เช็คว่าเป็น Admin หรือไม่ (Admin เข้าได้เลย)
        if (role === 'admin') {
            window.location.href = "dashboard.html";
            return;
        }

        // 3. เช็คสถานะการจ่ายเงิน (สำหรับ User ทั่วไป)
        if (data.payment_status === 'paid') {
            window.location.href = "dashboard.html";
        } else {
            // ถ้ายังไม่จ่าย พาไปเลือกแพ็คเกจ
            window.location.href = "pricing.html";
        }
    },

    logout: function() {
        localStorage.clear();
        window.location.href = "index.html";
    },

    updateNav: function() {
        const navAuth = document.getElementById("nav-auth-section");
        if (!navAuth) return;

        if (this.currentUser) {
            const name = this.currentRole === 'user' ? this.currentUser.restaurant_name : this.currentUser.first_name;
            navAuth.innerHTML = `
                <div class="user-nav-group">
                    <a href="dashboard.html" class="btn-nav-dash" title="ไปที่หน้าจัดการ">
                        <i class="fas fa-chart-line"></i> <span>Dashboard</span>
                    </a>
                    <div class="user-profile-display">
                        <span class="user-text">${name}</span>
                    </div>
                    <button onclick="db.logout()" class="btn-nav-logout" title="ออกจากระบบ">
                        <i class="fas fa-power-off"></i>
                    </button>
                </div>
            `;
        } else {
            navAuth.innerHTML = `<button class="btn-login" onclick="openModal('auth-modal')">เข้าสู่ระบบ</button>`;
        }
    },

    renderDashboard: async function() {
        const user = this.currentUser;
        const uName = document.getElementById("u-name");
        if (uName) uName.textContent = this.currentRole === 'user' ? user.restaurant_name : user.first_name;

        const rBadge = document.getElementById("role-badge");
        if (rBadge) rBadge.textContent = this.currentRole.toUpperCase();

        if (this.currentRole === 'admin') {
            const adminMenu = document.getElementById("menu-admin");
            if (adminMenu) adminMenu.classList.remove('hidden');
            window.showView('view-admin');
            await this.renderAdminTable();
        } else {
            const customerMenu = document.getElementById("menu-customer");
            if (customerMenu) customerMenu.classList.remove('hidden');
            window.showView('view-customer');
            await this.renderCustomerStats();
        }
    },

    // --- ส่วนของ Admin ---
    renderAdminTable: async function() {
        const { data: list, error } = await window._client
            .from('Inspection')
            .select(`*, Booking ( Packagetransaction ( Users ( restaurant_name ) ) )`)
            .order('created_at', { ascending: false });

        if (error) { console.error("Admin Fetch Error:", error); return; }

        const tbody = document.getElementById("admin-task-table");
        if (tbody && list) {
            document.getElementById("stat-total").textContent = list.length;
            document.getElementById("stat-done").textContent = list.filter(i => i.status === 'completed').length;
            document.getElementById("stat-doing").textContent = list.filter(i => i.status !== 'completed').length;

            tbody.innerHTML = list.map(i => {
                // 1. ดึงชื่อร้านค้าแบบปลอดภัย (เช็คทีละชั้น)
                let restaurantName = 'ไม่ระบุร้านค้า';
                if (i.Booking && i.Booking.Packagetransaction && i.Booking.Packagetransaction.Users) {
                    restaurantName = i.Booking.Packagetransaction.Users.restaurant_name || 'ไม่ระบุร้านค้า';
                }

                // 2. เช็คว่ามีรูปภาพหรือไม่ (ใช้ if แทน ?)
                let hasImage = '';
                if (i.image_url) {
                    hasImage = '<i class="fas fa-image" style="color:#00C3AA;" title="มีรูปภาพแนบ"></i>';
                }

                // 3. กำหนดค่าพื้นฐานอื่นๆ
                const inspectionDate = i.inspection_date || 'รอระบุ';
                const statusClass = i.status === 'completed' ? 'status-done' : 'status-doing';

                return `
        <tr>
            <td>
                <strong>${restaurantName}</strong> ${hasImage}
                <br>
                <small style="color:#888;">ID: ${i.inspection_id}</small>
            </td>
            <td>
                <span class="badge ${statusClass}">${i.status}</span>
            </td>
            <td>${inspectionDate}</td>
            <td style="text-align:right;">
                <button class="action-btn" onclick="window.openTaskModal('${i.inspection_id}')">
                    <i class="fas fa-edit"></i>
                </button>
            </td>
        </tr>
    `;
            }).join('');
        }
    },

    // --- ส่วนของ User (Customer) ---
    renderCustomerStats: async function() {
        document.getElementById("user-name-display").textContent = this.currentUser.restaurant_name;

        // --- ส่วนดึงข้อมูลแพ็คเกจ ---
        try {
            const { data: tx } = await window._client.from('Packagetransaction')
                .select('*, Packages(package_name)')
                .eq('user_id', this.currentUser.user_id)
                .order('created_at', { ascending: false })
                .limit(1)
                .single();

            // แก้ไข: ใช้ if เช็คแทน ?.
            if (tx && tx.Packages) {
                const activePkg = document.getElementById("active-package");
                if (activePkg) {
                    activePkg.textContent = tx.Packages.package_name || "Smart Plan";
                }
            }
        } catch (e) {
            console.log("Package check skipped or not found");
        }

        // --- ส่วนดึงรายการงาน (Tasks) ---
        const { data: myTasks } = await window._client.from('Inspection')
            .select(`*, Booking!inner ( Packagetransaction!inner ( user_id ) )`)
            .eq('Booking.Packagetransaction.user_id', this.currentUser.user_id)
            .order('created_at', { ascending: false });

        const docList = document.getElementById("document-list");
        const placeholder = document.getElementById("no-doc-placeholder");

        // แก้ไข: เช็ค myTasks และซ่อน placeholder
        if (docList && myTasks && myTasks.length > 0) {
            if (placeholder) {
                placeholder.classList.add("hidden");
            }

            docList.innerHTML = `<h3 style="margin-bottom:15px;">รายการตรวจของคุณ</h3>` + myTasks.map(task => {
                // เตรียมข้อมูลก่อน Return string
                const inspectionDate = task.inspection_date || 'รอเจ้าหน้าที่ระบุ';
                const hasImgStatus = task.image_url ? '<div style="font-size:12px; color:#00C3AA;"><i class="fas fa-check-circle"></i> ส่งรูปแล้ว</div>' : '';
                const viewBtn = task.image_url ? `<button onclick="window.openFullImage('${task.image_url}')" style="margin-right:5px; cursor:pointer; background:none; border:none; color:#00C3AA;">ดูรูป</button>` : '';
                const btnBg = task.image_url ? '#f0f0f0' : '#00C3AA';
                const btnColor = task.image_url ? '#333' : 'white';
                const btnText = task.image_url ? 'เปลี่ยนรูป' : 'แนบรูป';

                return `
            <div style="background:white; padding:15px; border-radius:8px; margin-bottom:10px; border:1px solid #eee; display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <div style="font-weight:bold;">วันที่นัดหมาย: ${inspectionDate}</div>
                    <div style="font-size:12px; color:#666;">สถานะ: ${task.status}</div>
                    ${hasImgStatus}
                </div>
                <div>
                    ${viewBtn}
                    <button onclick="window.triggerUpload('${task.inspection_id}')" style="background:${btnBg}; color:${btnColor}; border:none; padding:8px 15px; border-radius:5px; cursor:pointer;">
                        <i class="fas fa-camera"></i> ${btnText}
                    </button>
                </div>
            </div>
        `;
            }).join('');
        }
    }
};

/* ======================================================
   3. HELPER FUNCTIONS (Upload, Payment, Modal)
   ====================================================== */
let currentUploadTaskId = null;
window.triggerUpload = (taskId) => {
    currentUploadTaskId = taskId;
    let uploader = document.getElementById('hidden-uploader');
    if (!uploader) {
        uploader = document.createElement('input');
        uploader.type = 'file';
        uploader.id = 'hidden-uploader';
        uploader.style.display = 'none';
        uploader.accept = 'image/*';
        uploader.onchange = window.handleImageUpload;
        document.body.appendChild(uploader);
    }
    uploader.click();
};

window.handleImageUpload = async(event) => {
    const file = event.target.files[0];
    if (!file) return;

    // ตรวจสอบชนิดไฟล์ด้วย Swal
    if (!file.type.startsWith('image/')) {
        Swal.fire({
            icon: 'error',
            title: 'ไฟล์ไม่ถูกต้อง',
            text: 'กรุณาเลือกไฟล์รูปภาพเท่านั้นครับ',
            confirmButtonColor: '#00C3AA'
        });
        event.target.value = '';
        return;
    }

    try {
        // เปลี่ยนจาก confirm เป็น Swal.fire
        const result = await Swal.fire({
            title: 'ยืนยันการส่งรูปภาพ?',
            text: "คุณต้องการอัปโหลดรูปภาพนี้เข้าสู่ระบบใช่หรือไม่",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#00C3AA',
            cancelButtonColor: '#aaa',
            confirmButtonText: 'ใช่, อัปโหลดเลย',
            cancelButtonText: 'ยกเลิก'
        });

        if (!result.isConfirmed) {
            event.target.value = '';
            return;
        }

        // แสดง Loading ระหว่างอัปโหลด (ทางเลือก: เพื่อให้ User รู้ว่าระบบกำลังทำงาน)
        Swal.fire({
            title: 'กำลังอัปโหลด...',
            allowOutsideClick: false,
            didOpen: () => { Swal.showLoading(); }
        });

        const fileName = `${Date.now()}_${file.name.replace(/\s/g, '')}`;

        // อัปโหลดไปที่ Supabase Storage
        const { error: uploadError } = await window._client.storage.from('task-images').upload(fileName, file);
        if (uploadError) throw uploadError;

        // ดึง URL ของรูป
        const { data: { publicUrl } } = window._client.storage.from('task-images').getPublicUrl(fileName);

        // อัปเดตลงฐานข้อมูล (ตรวจสอบว่ามี currentUploadTaskId ประกาศไว้ใน scope ที่เข้าถึงได้)
        const { error: dbError } = await window._client.from('Inspection')
            .update({ image_url: publicUrl })
            .eq('inspection_id', window.currentUploadTaskId); // ใช้ window. เพื่อความชัวร์ถ้าประกาศแบบ Global

        if (dbError) throw dbError;

        // แจ้งสำเร็จ
        await Swal.fire({
            icon: 'success',
            title: 'อัปโหลดเรียบร้อย! ✅',
            timer: 1500,
            showConfirmButton: false
        });

        // รีเฟรชหน้าจอ
        if (typeof db.renderDashboard === 'function') {
            db.renderDashboard();
        }

    } catch (err) {
        console.error("Upload Failed:", err);
        Swal.fire({
            icon: 'error',
            title: 'เกิดข้อผิดพลาด',
            text: err.message,
            confirmButtonColor: '#00C3AA'
        });
    } finally {
        event.target.value = '';
    }
};

window.openFullImage = (src) => {
    const modal = document.getElementById('image-modal');
    const img = document.getElementById('full-image-preview');
    if (modal && img) {
        img.src = src;
        modal.classList.remove('hidden');
    } else { window.open(src, '_blank'); }
};

window.saveTask = async function() {
    const id = document.getElementById("task-id").value;
    const status = document.getElementById("task-status").value;
    const date = document.getElementById("task-due").value;
    try {
        // อัปเดตข้อมูลไปยัง Supabase
        await window._client.from('Inspection')
            .update({ status: status, inspection_date: date })
            .eq('inspection_id', id);

        // แสดงแจ้งเตือนสำเร็จแบบ Toast (มุมขวาบน)
        const Toast = Swal.mixin({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2000,
            timerProgressBar: true
        });

        Toast.fire({
            icon: 'success',
            title: 'บันทึกข้อมูลเรียบร้อย'
        });

        // ปิด Modal และรีเฟรชตาราง
        window.closeModal('task-modal');
        await db.renderAdminTable();

    } catch (e) {
        console.error("Update Task Error:", e);

        // แสดงแจ้งเตือนกรณี Error
        Swal.fire({
            icon: 'error',
            title: 'เกิดข้อผิดพลาด',
            text: 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง',
            confirmButtonColor: '#00C3AA'
        });
    }
};

window.openTaskModal = async(id = null) => {
    window.openModal('task-modal');
    document.getElementById("task-id").value = id || "";
    const imgEl = document.getElementById("admin-task-img");
    const placeholder = document.getElementById("img-placeholder");

    if (imgEl) imgEl.classList.add("hidden");
    if (placeholder) {
        placeholder.classList.remove("hidden");
        placeholder.innerText = "กำลังโหลดข้อมูล...";
    }

    if (id) {
        let { data: task } = await window._client.from('Inspection').select('*').eq('inspection_id', id).single();
        if (task) {
            document.getElementById("task-status").value = task.status;
            document.getElementById("task-due").value = task.inspection_date;
            if (task.image_url) {
                if (imgEl) {
                    imgEl.src = task.image_url;
                    imgEl.classList.remove("hidden");
                }
                if (placeholder) placeholder.classList.add("hidden");
            } else {
                if (placeholder) placeholder.innerText = "ร้านค้านี้ยังไม่ได้แนบรูปภาพ";
            }
        }
    }
};

window.submitInspectionRequest = async function(event) {
    if (!db.currentUser || !db.currentUser.user_id) {
        Swal.fire({
            icon: 'error',
            title: 'เซสชั่นหมดอายุ',
            text: 'กรุณาเข้าสู่ระบบใหม่เพื่อดำเนินการครับ',
            confirmButtonColor: '#00C3AA'
        });
        return;
    }

    try {
        // 1. ถามเพื่อความแน่ใจก่อนส่ง (ป้องกันการกดผิด)
        const confirmResult = await Swal.fire({
            title: 'ยืนยันการส่งคำขอ?',
            text: "คุณต้องการบันทึกและส่งคำขอตรวจสภาพร้านในตอนนี้ใช่หรือไม่",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#00C3AA',
            cancelButtonColor: '#aaa',
            confirmButtonText: 'ใช่, ส่งคำขอเลย',
            cancelButtonText: 'ยกเลิก'
        });

        if (!confirmResult.isConfirmed) return;

        // 2. เริ่มกระบวนการบันทึก
        const btn = event.target.closest('button');
        const originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerText = "กำลังบันทึก...";

        const { data: latestTask } = await window._client.from('Inspection')
            .select(`inspection_id, status, Booking!inner ( Packagetransaction!inner ( user_id ) )`)
            .eq('Booking.Packagetransaction.user_id', db.currentUser.user_id)
            .neq('status', 'completed')
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

        if (!latestTask) {
            Swal.fire({
                icon: 'warning',
                title: 'ไม่พบรายการ',
                text: 'ไม่พบรายการตรวจที่ต้องการบันทึกในขณะนี้',
                confirmButtonColor: '#00C3AA'
            });
            btn.disabled = false;
            btn.innerHTML = originalText;
            return;
        }

        await window._client.from('Inspection')
            .update({
                status: 'pending',
                updated_at: new Date().toISOString()
            })
            .eq('inspection_id', latestTask.inspection_id);

        // 3. แจ้งเตือนสำเร็จสวยๆ
        await Swal.fire({
            icon: 'success',
            title: 'ส่งคำขอสำเร็จ!',
            text: 'บันทึกและส่งคำขอตรวจเรียบร้อยแล้ว เจ้าหน้าที่จะดำเนินการในลำดับถัดไป ✅',
            confirmButtonColor: '#00C3AA'
        });

        await db.renderCustomerStats();

    } catch (err) {
        console.error("Submit Error:", err);
        Swal.fire({
            icon: 'error',
            title: 'เกิดข้อผิดพลาด',
            text: 'ไม่สามารถบันทึกข้อมูลได้ในขณะนี้ กรุณาลองใหม่ภายหลัง',
            confirmButtonColor: '#00C3AA'
        });
    } finally {
        const btn = document.querySelector('button[onclick*="submitInspectionRequest"]');
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-save"></i> บันทึกและส่งคำขอตรวจ';
        }
    }
};

window.handlePackageSelection = function(planName, price) {
    const user = localStorage.getItem('hygieUser');

    if (user) {
        // ถ้าล็อกอินอยู่แล้ว -> ไปหน้าชำระเงินได้เลย
        window.location.href = `payment.html?plan=${encodeURIComponent(planName)}&price=${price}`;
    } else {
        // ถ้ายังไม่ได้ล็อกอิน -> เก็บ URL ไว้แล้วบอกให้เข้าสู่ระบบด้วย Swal
        localStorage.setItem('pendingPaymentUrl', `payment.html?plan=${encodeURIComponent(planName)}&price=${price}`);

        Swal.fire({
            title: 'ก้าวเดียวสู่การจัดการที่ดีขึ้น!',
            text: 'กรุณาเข้าสู่ระบบเพื่อดำเนินการสั่งซื้อแพ็คเกจ ' + planName,
            icon: 'info',
            confirmButtonColor: '#00C3AA',
            confirmButtonText: 'เข้าสู่ระบบ / ลงทะเบียน',
            allowOutsideClick: false
        }).then((result) => {
            if (result.isConfirmed) {
                window.openModal('auth-modal');
            }
        });
    }
};

/* ======================================================
   4. MODAL & AUTH UI LOGIC (แก้ไขใหม่)
   ====================================================== */
let isRegisterMode = false;

window.toggleAuthMode = () => {
    isRegisterMode = !isRegisterMode;
    const title = document.getElementById("auth-title");
    const btn = document.getElementById("auth-btn-submit");
    const regFields = document.getElementById("register-fields");
    const toggleText = document.getElementById("auth-toggle-text");
    const toggleLink = document.getElementById("auth-toggle-link");

    // Safety Check: ถ้า HTML ยังเป็นตัวเก่า (ไม่มี register-fields) จะไม่ Error
    if (!regFields) {
        console.warn("Register fields missing in HTML");
        return;
    }

    if (isRegisterMode) {
        title.innerText = "สมัครสมาชิกใหม่";
        btn.innerText = "ลงทะเบียน";
        btn.style.background = "#2563eb";
        regFields.classList.remove("hidden");
        toggleText.innerText = "มีบัญชีอยู่แล้ว?";
        toggleLink.innerText = "เข้าสู่ระบบ";
    } else {
        title.innerText = "เข้าสู่ระบบ";
        btn.innerText = "เข้าสู่ระบบ";
        btn.style.background = "#00C3AA";
        regFields.classList.add("hidden");
        toggleText.innerText = "ยังไม่มีบัญชี?";
        toggleLink.innerText = "สมัครสมาชิก";
    }
};

window.handleAuthSubmit = async(e) => {
    e.preventDefault();

    // 1. ดึงปุ่มมาเตรียมทำ Loading
    const btn = document.getElementById("auth-btn-submit");
    const originalText = btn ? btn.innerHTML : (isRegisterMode ? "ลงทะเบียน" : "เข้าสู่ระบบ");

    // ดึงค่าพื้นฐาน
    const emailEl = document.getElementById("auth-email");
    const passEl = document.getElementById("auth-pass");

    if (!emailEl || !passEl) {
        const oldUser = document.getElementById("auth-user");
        if (oldUser && passEl) {
            db.login(oldUser.value, passEl.value);
            return;
        }

        Swal.fire({
            icon: 'error',
            title: 'ระบบขัดข้อง',
            text: 'ไม่พบช่องกรอกข้อมูลในหน้านี้',
            confirmButtonColor: '#00C3AA'
        });
        return;
    }

    const email = emailEl.value.trim();
    const pass = passEl.value.trim();

    if (!email || !pass) {
        Swal.fire({
            icon: 'warning',
            title: 'ข้อมูลไม่ครบ',
            text: 'กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วนครับ',
            confirmButtonColor: '#00C3AA'
        });
        return;
    }

    const getVal = (id) => {
        const el = document.getElementById(id);
        return el ? el.value.trim() : "";
    };

    try {
        // --- เริ่มแสดงสถานะกำลังโหลดที่ปุ่ม ---
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> กำลังดำเนินการ...';
        }

        if (isRegisterMode) {
            // --- สมัครสมาชิก ---
            const confirmPass = getVal("auth-confirm-pass");

            if (pass !== confirmPass) {
                Swal.fire({
                    icon: 'error',
                    title: 'รหัสผ่านไม่ตรงกัน',
                    text: 'กรุณาตรวจสอบการยืนยันรหัสผ่านอีกครั้ง ❌',
                    confirmButtonColor: '#00C3AA'
                });
                return;
            }

            const formData = {
                email: email,
                password_hash: pass,
                first_name: getVal("reg-fname"),
                last_name: getVal("reg-lname"),
                phone: getVal("reg-phone"),
                restaurant_name: getVal("reg-shop-name"),
                restaurant_address: getVal("reg-address"),
                subdistrict: getVal("reg-subdistrict"),
                district: getVal("reg-district"),
                province: getVal("reg-province"),
                postal_code: getVal("reg-zip"),
                role: 'user',
                status: 'active',
                created_at: new Date().toISOString()
            };

            if (!formData.first_name || !formData.restaurant_name || !formData.phone) {
                Swal.fire({
                    icon: 'warning',
                    title: 'ข้อมูลไม่ครบถ้วน',
                    text: 'กรุณากรอกชื่อจริง, เบอร์โทร และชื่อร้านให้ครบถ้วนนะครับ',
                    confirmButtonColor: '#00C3AA'
                });
                return;
            }

            await db.register(formData);

        } else {
            // --- ล็อกอิน ---
            await db.login(email, pass);
        }

    } catch (err) {
        console.error("Auth Error:", err);
        Swal.fire({
            icon: 'error',
            title: 'เกิดข้อผิดพลาด',
            text: 'ระบบไม่สามารถดำเนินการได้ในขณะนี้',
            confirmButtonColor: '#00C3AA'
        });
    } finally {
        // --- คืนค่าสถานะปุ่ม ---
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    }
};

/* ======================================================
   8. USER PROFILE EDIT SYSTEM
   ====================================================== */

// เปิด Modal และดึงข้อมูลปัจจุบันมาใส่ในช่อง
window.openProfileModal = function() {
    if (!db.currentUser) {
        Swal.fire({
            icon: 'error',
            title: 'เซสชั่นหมดอายุ',
            text: 'กรุณาเข้าสู่ระบบใหม่อีกครั้งเพื่อดูข้อมูลส่วนตัวครับ',
            confirmButtonColor: '#00C3AA',
            confirmButtonText: 'ไปที่หน้าล็อกอิน'
        }).then((result) => {
            if (result.isConfirmed) {
                window.openModal('auth-modal');
            }
        });
        return;
    }

    const user = db.currentUser;

    // ฟังก์ชันช่วยเติมข้อมูล (ตรวจสอบ ID ให้ตรงกับ HTML)
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
    };

    // เติมข้อมูลตาม key ที่ได้มาจากฐานข้อมูล
    setVal('edit-email', user.email);
    setVal('edit-fname', user.first_name);
    setVal('edit-lname', user.last_name);
    setVal('edit-phone', user.phone);
    setVal('edit-shop-name', user.restaurant_name);
    setVal('edit-address', user.restaurant_address);
    setVal('edit-subdistrict', user.subdistrict);
    setVal('edit-district', user.district);
    setVal('edit-province', user.province);
    setVal('edit-zip', user.postal_code);

    window.openModal('profile-modal');
};

// บันทึกข้อมูลลง Database
window.saveProfile = async function() {
    const btn = document.querySelector('#profile-modal .btn-full-green');
    const originalText = btn.innerText;
    btn.innerText = "กำลังบันทึก...";
    btn.disabled = true;

    try {
        // 1. เตรียมข้อมูลที่จะอัปเดต
        const updates = {
            first_name: document.getElementById('edit-fname').value,
            last_name: document.getElementById('edit-lname').value,
            phone: document.getElementById('edit-phone').value,
            restaurant_name: document.getElementById('edit-shop-name').value,
            restaurant_address: document.getElementById('edit-address').value,
            subdistrict: document.getElementById('edit-subdistrict').value,
            district: document.getElementById('edit-district').value,
            province: document.getElementById('edit-province').value,
            postal_code: document.getElementById('edit-zip').value,
            updated_at: new Date().toISOString()
        };

        // 2. ส่งไปอัปเดตที่ Supabase (ใช้ user_id เป็นตัวระบุ)
        const { data, error } = await window._client
            .from('Users')
            .update(updates)
            .eq('user_id', db.currentUser.user_id)
            .select()
            .single();

        if (error) throw error;

        // 3. อัปเดตข้อมูลใน LocalStorage และหน้าเว็บทันที
        const newUserData = {...db.currentUser, ...updates };

        // บันทึกลงเครื่องใหม่
        localStorage.setItem('hygieUser', JSON.stringify(newUserData));
        db.currentUser = newUserData; // อัปเดตตัวแปรใน memory

        // แทนที่ alert("✅ แก้ไขข้อมูลเรียบร้อยแล้ว!");
        Swal.fire({
            icon: 'success',
            title: 'อัปเดตข้อมูลสำเร็จ!',
            text: 'ข้อมูลโปรไฟล์ของคุณถูกบันทึกเรียบร้อยแล้ว ✅',
            timer: 2000,
            showConfirmButton: false
        });

        window.closeModal('profile-modal');

        // รีเฟรชหน้า Dashboard เพื่อแสดงชื่อใหม่
        await db.renderDashboard();
        // รีเฟรช Navbar
        db.updateNav();

    } catch (err) {
        console.error("Update Failed:", err);
        // แทนที่ alert("เกิดข้อผิดพลาดในการบันทึก: " + err.message);
        Swal.fire({
            icon: 'error',
            title: 'บันทึกไม่สำเร็จ',
            text: 'เกิดข้อผิดพลาด: ' + err.message,
            confirmButtonColor: '#00C3AA'
        });
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
};

/* ======================================================
   9. DELETE ACCOUNT SYSTEM
   ====================================================== */
window.deleteAccount = async function() {
    if (!db.currentUser) return;

    // ยืนยันครั้งที่ 1
    const confirm1 = confirm("❗ คุณแน่ใจหรือไม่ว่าต้องการลบบัญชี?\nข้อมูลทุกอย่างของคุณจะหายไปถาวร!");
    if (!confirm1) return;

    // ยืนยันครั้งที่ 2
    const confirm2 = confirm("⚠️ ยืนยันการลบครั้งสุดท้าย? (ไม่สามารถยกเลิกได้)");
    if (!confirm2) return;

    try {
        const userId = db.currentUser.user_id;

        // ลบจากตาราง Users ใน Supabase
        const { error } = await window._client
            .from('Users')
            .delete()
            .eq('user_id', userId);

        if (error) throw error;

        // แทนที่ alert("ลบบัญชีเรียบร้อยแล้ว หวังว่าจะได้พบกันใหม่ครับ");
        await Swal.fire({
            icon: 'success',
            title: 'ลบบัญชีเรียบร้อยแล้ว',
            text: 'หวังว่าจะได้พบกันใหม่ในโอกาสหน้านะครับ บ๊ายบาย... 👋',
            timer: 3000,
            showConfirmButton: false
        });

        // เคลียร์ session และกลับหน้าหลัก
        db.logout();

    } catch (err) {
        console.error("Delete Error:", err);
        // แทนที่ alert("เกิดข้อผิดพลาด: " + err.message);
        Swal.fire({
            icon: 'error',
            title: 'เกิดข้อผิดพลาด',
            text: 'ไม่สามารถลบบัญชีได้ในขณะนี้: ' + err.message,
            confirmButtonColor: '#00C3AA'
        });
    }
};

// เพิ่มฟังก์ชันเปิด Modal ให้เรียกใช้ได้จาก Dashboard
window.openProfileModal = function() {
    const user = db.currentUser;
    if (!user) return;

    document.getElementById('edit-email').value = user.email || '';
    document.getElementById('edit-fname').value = user.first_name || '';
    document.getElementById('edit-lname').value = user.last_name || '';
    document.getElementById('edit-shop-name').value = user.restaurant_name || '';

    window.openModal('profile-modal');
};

// Global Helpers (ประกาศไว้ตรงนี้ทีเดียว ไม่ทับซ้อน)
window.openModal = (id) => {
    const m = document.getElementById(id);
    if (m) {
        m.classList.remove("hidden");
        if (id === 'auth-modal' && isRegisterMode) toggleAuthMode(); // Reset to login
    }
};
window.closeModal = (id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
};
window.showView = (id) => {
    // 1. ซ่อนทุก Section ก่อน
    const sections = document.querySelectorAll('.view-section');
    sections.forEach(v => {
        v.classList.add('hidden');
    });

    // 2. แสดงเฉพาะ Section ที่เลือก (เช็คแบบปลอดภัย ไม่ใช้ ?.)
    const targetView = document.getElementById(id);
    if (targetView) {
        targetView.classList.remove('hidden');
    }
};

document.addEventListener('DOMContentLoaded', () => db.init());