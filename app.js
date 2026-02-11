// ═══════════════════════════════════════════════
// AUTHENTICATION & ACCESS CONTROL
// ═══════════════════════════════════════════════

const ADMIN_PASSWORDS = {
  "2024": { name: "نعمه فائع عسيري", role: "معلمة اللغة الإنجليزية" },
  "1448": { name: "عيشة عواجي", role: "وكيلة شؤون الطالبات" },
  "0000": { name: "هبه صم", role: "مديرة المدرسة" },
  "1111": { name: "سارة أحمد القحطاني", role: "معلمة" },
  "2222": { name: "نورا خالد العتيبي", role: "معلمة" },
  "3333": { name: "ريم محمد الدوسري", role: "معلمة" },
  "4444": { name: "منى سالم الشهراني", role: "معلمة" }
};

let currentUser = null;
let isViewOnly = false;

// ═══════════════════════════════════════════════
// DATA
// ═══════════════════════════════════════════════

const ACADEMIC_DAYS = [
  { date: "29/7", day: "الأحد", hijri: "29 رجب", week: 1 },
  { date: "30/7", day: "الإثنين", hijri: "30 رجب", week: 1 },
  { date: "1/8", day: "الثلاثاء", hijri: "1 شعبان", week: 1 },
  { date: "2/8", day: "الأربعاء", hijri: "2 شعبان", week: 1 },
  { date: "3/8", day: "الخميس", hijri: "3 شعبان", week: 1 },

  { date: "7/8", day: "الأحد", hijri: "7 شعبان", week: 2 },
  { date: "8/8", day: "الإثنين", hijri: "8 شعبان", week: 2 },
  { date: "9/8", day: "الثلاثاء", hijri: "9 شعبان", week: 2 },
  { date: "10/8", day: "الأربعاء", hijri: "10 شعبان", week: 2 },
  { date: "11/8", day: "الخميس", hijri: "11 شعبان", week: 2 },

  // ... تقدري تكملي باقي التقويم (نفس بياناتك)
];

let attendanceData = {}; // { "S001-29/7": "P" }
let STUDENTS = [];
let studentIdCounter = 1;

const COLORS = [
  "#1e5ef3","#16a34a","#d97706","#7c3aed","#dc2626","#0d9488",
  "#db2777","#0284c7","#9333ea","#b45309","#0f766e","#be185d",
  "#2563eb","#059669","#c026d3","#ea580c","#0891b2","#7c2d12"
];

// ═══════════════════════════════════════════════
// LOGIN
// ═══════════════════════════════════════════════

function attemptLogin() {
  const password = document.getElementById("passwordInput").value.trim();

  if (!password) return showLoginError("⚠️ الرجاء إدخال الرقم السري");

  if (ADMIN_PASSWORDS[password]) {
    currentUser = ADMIN_PASSWORDS[password];
    isViewOnly = false;

    document.getElementById("loginModal").style.display = "none";
    document.getElementById("viewModeOverlay").style.display = "none";

    const initials = currentUser.name.split(" ").slice(0,2).map(w => w[0]).join("");
    document.querySelector(".user-avatar").textContent = initials;
    document.querySelector(".user-name").textContent = currentUser.name;
    document.querySelector(".user-role").textContent = currentUser.role;

    showToast(`✅ مرحباً ${currentUser.name}`);
    enableEditMode();
    renderAdminDashboard();
  } else {
    showLoginError("❌ الرقم السري غير صحيح");
    document.getElementById("passwordInput").value = "";
    document.getElementById("passwordInput").focus();
  }
}

function enterViewMode() {
  isViewOnly = true;
  currentUser = { name: "زائر", role: "قراءة فقط" };

  document.getElementById("loginModal").style.display = "none";
  document.getElementById("viewModeOverlay").style.display = "block";

  showToast("👁️ دخلتِ في وضع القراءة فقط");
  disableEditMode();
}

function logout() {
  if (!confirm("هل أنتِ متأكدة من تسجيل الخروج؟")) return;

  currentUser = null;
  isViewOnly = false;

  document.getElementById("loginModal").style.display = "flex";
  document.getElementById("viewModeOverlay").style.display = "none";
  document.getElementById("passwordInput").value = "";

  showToast("🚪 تم تسجيل الخروج بنجاح");
}

function showLoginError(message) {
  const errorDiv = document.getElementById("loginError");
  errorDiv.textContent = message;
  errorDiv.style.display = "block";
  setTimeout(() => (errorDiv.style.display = "none"), 3000);
}

function enableEditMode() {
  document.removeEventListener("click", preventEditInViewMode, true);
}

function disableEditMode() {
  document.addEventListener("click", preventEditInViewMode, true);
}

function preventEditInViewMode(e) {
  if (!isViewOnly) return;

  const blocked =
    e.target.closest(".btn-primary") ||
    e.target.closest(".btn-success") ||
    e.target.closest(".btn-danger") ||
    e.target.closest(".btn-icon") ||
    e.target.tagName === "INPUT" ||
    e.target.tagName === "SELECT" ||
    e.target.tagName === "TEXTAREA";

  if (blocked) {
    e.preventDefault();
    e.stopPropagation();
    showToast("⚠️ وضع القراءة فقط - لا يمكنك التعديل");
    return false;
  }
}

// ═══════════════════════════════════════════════
// TAB NAVIGATION (مهم: event يجي كـ parameter)
// ═══════════════════════════════════════════════

function showTab(tabName, ev) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));

  document.getElementById("tab-" + tabName).classList.add("active");
  if (ev?.currentTarget) ev.currentTarget.classList.add("active");

  if (tabName === "register") updateAttendanceTable();
  if (tabName === "admin") renderAdminDashboard();
  if (tabName === "certificates") generateCertificates();
}

// ═══════════════════════════════════════════════
// STUDENT MANAGEMENT
// ═══════════════════════════════════════════════

function addStudent() {
  if (isViewOnly) return showToast("⚠️ وضع القراءة فقط - لا يمكنك إضافة طالبات");

  const name = document.getElementById("studentName").value.trim();
  const grade = document.getElementById("studentGrade").value;
  const section = document.getElementById("studentSection").value;

  if (!name) return showToast("⚠️ الرجاء إدخال اسم الطالبة");

  const student = {
    id: `S${String(studentIdCounter).padStart(3, "0")}`,
    name,
    grade,
    section,
    color: COLORS[(studentIdCounter - 1) % COLORS.length]
  };

  STUDENTS.push(student);
  studentIdCounter++;

  clearForm();
  renderStudents();
  showToast("✅ تمت إضافة الطالبة بنجاح");
}

function importBulk() {
  if (isViewOnly) return showToast("⚠️ وضع القراءة فقط - لا يمكنك استيراد طالبات");

  const text = document.getElementById("bulkImport").value.trim();
  const grade = document.getElementById("bulkGrade").value;
  const section = document.getElementById("bulkSection").value;

  if (!text) return showToast("⚠️ الرجاء لصق أسماء الطالبات");

  const names = text.split("\n").map(x => x.trim()).filter(Boolean);
  let count = 0;

  names.forEach(n => {
    STUDENTS.push({
      id: `S${String(studentIdCounter).padStart(3, "0")}`,
      name: n,
      grade,
      section,
      color: COLORS[(studentIdCounter - 1) % COLORS.length]
    });
    studentIdCounter++;
    count++;
  });

  document.getElementById("bulkImport").value = "";
  renderStudents();
  showToast(`✅ تمت إضافة ${count} طالبة بنجاح`);
}

function deleteStudent(index) {
  if (isViewOnly) return showToast("⚠️ وضع القراءة فقط - لا يمكنك حذف طالبات");
  if (!confirm("هل أنتِ متأكدة من حذف هذه الطالبة؟")) return;

  STUDENTS.splice(index, 1);
  renderStudents();
  showToast("🗑️ تم حذف الطالبة");
}

function clearForm() {
  document.getElementById("studentName").value = "";
}

function clearAll() {
  if (isViewOnly) return showToast("⚠️ وضع القراءة فقط - لا يمكنك الحذف");
  if (!confirm("هل أنتِ متأكدة من حذف جميع الطالبات؟")) return;

  STUDENTS = [];
  studentIdCounter = 1;
  attendanceData = {};
  renderStudents();
  updateAttendanceTable();
  showToast("🗑️ تم مسح جميع الطالبات");
}

function renderStudents() {
  const list = document.getElementById("studentsList");
  document.getElementById("studentCount").textContent = STUDENTS.length;

  if (STUDENTS.length === 0) {
    list.innerHTML = '<div style="text-align:center;padding:40px;color:var(--gray-600)">لم يتم إضافة طالبات بعد</div>';
    return;
  }

  let html = "";
  STUDENTS.forEach((s, i) => {
    const initials = s.name.split(" ").slice(0,2).map(w => w[0]).join("");
    const gradeName = { first:"الأول", second:"الثاني", third:"الثالث" }[s.grade] || s.grade;

    html += `
      <div class="student-item">
        <div class="student-avatar" style="background:${s.color}">${initials}</div>
        <div class="student-info">
          <div class="student-name">${s.name}</div>
          <div class="student-meta">${s.id} • ${gradeName} ثانوي • شعبة ${s.section}</div>
        </div>
        <div class="student-actions">
          <button class="btn-icon btn-delete" onclick="deleteStudent(${i})">🗑️</button>
        </div>
      </div>
    `;
  });

  list.innerHTML = html;

  // تحديث إحصاءات الهيدر
  updateHeaderStats();
}

function applyToSystem() {
  if (STUDENTS.length === 0) return showToast("⚠️ الرجاء إضافة طالبات أولاً");
  showToast("✅ تم تطبيق بيانات الطالبات على النظام");
  updateAttendanceTable();
}

function updateHeaderStats() {
  const el = document.getElementById("headerStats");
  if (!el) return;

  el.innerHTML = `
    <div class="header-stat"><div class="sv">${STUDENTS.length}</div><div class="sl">الطالبات</div></div>
    <div class="header-stat"><div class="sv">13</div><div class="sl">أسابيع</div></div>
    <div class="header-stat"><div class="sv">29/7</div><div class="sl">بداية الفصل</div></div>
  `;
}

// ═══════════════════════════════════════════════
// ATTENDANCE
// ═══════════════════════════════════════════════

function updateAttendanceTable() {
  const grade = document.getElementById("registerGrade")?.value || "all";
  const section = document.getElementById("registerSection")?.value || "all";

  let filtered = STUDENTS.slice();

  if (grade !== "all") filtered = filtered.filter(s => s.grade === grade);
  if (section !== "all") filtered = filtered.filter(s => s.section === section);

  const container = document.getElementById("attendanceTableContainer");
  if (!container) return;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">👥</div>
        <div class="empty-title">لا توجد طالبات</div>
        <div class="empty-sub">اذهبي لتبويب "إدارة الطالبات" لإضافة طالبات جديدة</div>
        <button class="btn btn-primary" onclick="showTab('students', {currentTarget: document.querySelectorAll('.tab-btn')[1]})">➕ إضافة طالبات</button>
      </div>
    `;
    return;
  }

  // إن لم يوجد قيمة، خليه فاضي بدل بيانات عشوائية (أفضل للواقع)
  // لو تبين الديمو العشوائي رجعيه

  let table = `
    <div style="background:#fff;border-radius:12px;border:1px solid var(--gray-200);overflow:hidden">
      <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;min-width:1400px">
          <thead>
            <tr style="background:linear-gradient(135deg,var(--blue-xs),var(--blue-lt))">
              <th rowspan="2" style="padding:12px;text-align:right;font-size:11px;font-weight:700;color:var(--teal);position:sticky;right:0;background:var(--teal-lt);z-index:10;border-left:2px solid var(--teal)">اسم الطالبة</th>
              ${renderWeekHeaders()}
              <th rowspan="2" style="padding:12px;text-align:center;font-size:11px;font-weight:700;color:var(--present);background:var(--present-lt)">ح</th>
              <th rowspan="2" style="padding:12px;text-align:center;font-size:11px;font-weight:700;color:var(--absent);background:var(--absent-lt)">غ</th>
              <th rowspan="2" style="padding:12px;text-align:center;font-size:11px;font-weight:700;color:var(--excused);background:var(--excused-lt)">ع</th>
              <th rowspan="2" style="padding:12px;text-align:center;font-size:11px;font-weight:700;color:var(--late);background:var(--late-lt)">ت</th>
            </tr>
            <tr style="background:var(--teal-lt);border-bottom:2px solid var(--teal)">
              ${ACADEMIC_DAYS.map((d, i) => {
                const isWeekEnd = i === ACADEMIC_DAYS.length - 1 || ACADEMIC_DAYS[i+1]?.week !== d.week;
                return `<th style="padding:10px;text-align:center;font-size:10px;font-weight:700;color:var(--teal);${isWeekEnd ? 'border-left:2px solid var(--blue);' : ''}">
                  ${d.day}<br><span style="font-size:9px">${d.hijri}</span>
                </th>`;
              }).join("")}
            </tr>
          </thead>
          <tbody>
  `;

  filtered.forEach(student => {
    let P=0, A=0, E=0, L=0;
    const initials = student.name.split(" ").slice(0,2).map(w=>w[0]).join("");

    table += `
      <tr style="border-bottom:1px solid var(--gray-100)">
        <td style="padding:12px;position:sticky;right:0;background:#fff;z-index:5;border-left:2px solid var(--gray-100)">
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:32px;height:32px;border-radius:50%;background:${student.color};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;color:#fff">${initials}</div>
            <div>
              <div style="font-size:13px;font-weight:700;color:var(--navy)">${student.name}</div>
              <div style="font-size:10px;color:var(--gray-600)">${student.id}</div>
            </div>
          </div>
        </td>
    `;

    ACADEMIC_DAYS.forEach((d, idx) => {
      const key = `${student.id}-${d.date}`;
      const status = attendanceData[key] || "";
      const icon = {P:"ح",A:"غ",E:"ع",L:"ت"}[status] || "—";
      const c = {P:"var(--present)",A:"var(--absent)",E:"var(--excused)",L:"var(--late)"}[status] || "var(--gray-400)";
      const bg = {P:"var(--present-lt)",A:"var(--absent-lt)",E:"var(--excused-lt)",L:"var(--late-lt)"}[status] || "var(--gray-100)";
      const isWeekEnd = idx === ACADEMIC_DAYS.length - 1 || ACADEMIC_DAYS[idx+1]?.week !== d.week;

      if(status==="P")P++; else if(status==="A")A++; else if(status==="E")E++; else if(status==="L")L++;

      table += `
        <td style="padding:8px;text-align:center;${isWeekEnd ? 'border-left:2px solid var(--blue);' : ''}">
          <button
            onclick="toggleAttendance('${key}')"
            style="width:32px;height:28px;background:${bg};color:${c};border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;transition:all .2s"
            title="اضغطي للتغيير"
          >${icon}</button>
        </td>
      `;
    });

    table += `
        <td style="padding:12px;text-align:center;font-size:14px;font-weight:800;color:var(--present)">${P}</td>
        <td style="padding:12px;text-align:center;font-size:14px;font-weight:800;color:var(--absent)">${A}</td>
        <td style="padding:12px;text-align:center;font-size:14px;font-weight:800;color:var(--excused)">${E}</td>
        <td style="padding:12px;text-align:center;font-size:14px;font-weight:800;color:var(--late)">${L}</td>
      </tr>
    `;
  });

  table += `</tbody></table></div></div>`;
  container.innerHTML = table;
}

function renderWeekHeaders() {
  let weekHeaders = "";
  let currentWeek = ACADEMIC_DAYS[0]?.week || 1;
  let count = 0;

  ACADEMIC_DAYS.forEach((d, i) => {
    if (d.week !== currentWeek) {
      weekHeaders += `<th colspan="${count}" style="padding:10px;text-align:center;font-size:11px;font-weight:800;color:var(--blue);border-left:2px solid var(--blue)">الأسبوع ${currentWeek}</th>`;
      currentWeek = d.week;
      count = 1;
    } else {
      count++;
    }

    if (i === ACADEMIC_DAYS.length - 1) {
      weekHeaders += `<th colspan="${count}" style="padding:10px;text-align:center;font-size:11px;font-weight:800;color:var(--blue);border-left:2px solid var(--blue)">الأسبوع ${currentWeek}</th>`;
    }
  });

  return weekHeaders;
}

function toggleAttendance(key) {
  if (isViewOnly) return showToast("⚠️ وضع القراءة فقط - لا يمكنك التعديل");

  const current = attendanceData[key] || "";
  const cycle = {"":"P","P":"A","A":"E","E":"L","L":"P"};
  attendanceData[key] = cycle[current];
  updateAttendanceTable();
}

function exportAttendanceExcel() {
  showToast("📥 تصدير Excel (قريباً)");
}

// ═══════════════════════════════════════════════
// REPORTS (مبسطة)
// ═══════════════════════════════════════════════

function generateDailyReport(){
  document.getElementById("reportsEmptyState").style.display = "none";
  document.getElementById("reportContent").style.display = "block";

  const today = new Date().toLocaleDateString("ar-SA");
  document.getElementById("reportTitle").textContent = "تقرير الحضور اليومي";
  document.getElementById("reportDate").textContent = `التاريخ: ${today}`;

  generateReportStats();
  generateReportTable();
  showToast("✅ تم إنشاء التقرير اليومي");
}

function generateWeeklyReport(){
  document.getElementById("reportsEmptyState").style.display = "none";
  document.getElementById("reportContent").style.display = "block";

  document.getElementById("reportTitle").textContent = "تقرير الحضور الأسبوعي";
  document.getElementById("reportDate").textContent = "الأسبوع الحالي";

  generateReportStats();
  generateReportTable();
  showToast("✅ تم إنشاء التقرير الأسبوعي");
}

function generateMonthlyReport(){
  document.getElementById("reportsEmptyState").style.display = "none";
  document.getElementById("reportContent").style.display = "block";

  document.getElementById("reportTitle").textContent = "تقرير الحضور الشهري";
  document.getElementById("reportDate").textContent = "الشهر الحالي";

  generateReportStats();
  generateReportTable();
  showToast("✅ تم إنشاء التقرير الشهري");
}

function generateReportStats(){
  const totalCells = STUDENTS.length * ACADEMIC_DAYS.length;
  let P=0,A=0,E=0,L=0;

  // نحسب من attendanceData (بدون أرقام عشوائية)
  Object.values(attendanceData).forEach(s=>{
    if(s==="P")P++; else if(s==="A")A++; else if(s==="E")E++; else if(s==="L")L++;
  });

  // في البداية قد يكون 0 إذا ما تم إدخال شيء
  document.getElementById("reportStats").innerHTML = `
    <div style="background:var(--blue-xs);padding:16px;border-radius:10px;text-align:center">
      <div style="font-size:28px;font-weight:900;color:var(--blue)">${STUDENTS.length}</div>
      <div style="font-size:11px;color:var(--gray-600)">إجمالي الطالبات</div>
    </div>
    <div style="background:var(--present-lt);padding:16px;border-radius:10px;text-align:center">
      <div style="font-size:28px;font-weight:900;color:var(--present)">${P}</div>
      <div style="font-size:11px;color:var(--gray-600)">حضور</div>
    </div>
    <div style="background:var(--absent-lt);padding:16px;border-radius:10px;text-align:center">
      <div style="font-size:28px;font-weight:900;color:var(--absent)">${A}</div>
      <div style="font-size:11px;color:var(--gray-600)">غياب بدون عذر</div>
    </div>
    <div style="background:var(--excused-lt);padding:16px;border-radius:10px;text-align:center">
      <div style="font-size:28px;font-weight:900;color:var(--excused)">${E}</div>
      <div style="font-size:11px;color:var(--gray-600)">غياب بعذر</div>
    </div>
    <div style="background:var(--late-lt);padding:16px;border-radius:10px;text-align:center">
      <div style="font-size:28px;font-weight:900;color:var(--late)">${L}</div>
      <div style="font-size:11px;color:var(--gray-600)">تأخير</div>
    </div>
  `;
}

function generateReportTable(){
  const box = document.getElementById("reportTable");
  if(!box) return;

  if(STUDENTS.length === 0){
    box.innerHTML = `<div style="padding:16px;color:var(--gray-600)">لا توجد طالبات</div>`;
    return;
  }

  const totalDays = ACADEMIC_DAYS.length;

  let html = `
    <table style="width:100%;border-collapse:collapse">
      <thead>
        <tr style="background:var(--gray-50)">
          <th style="padding:10px;text-align:right;border-bottom:2px solid var(--gray-200);font-size:12px">الطالبة</th>
          <th style="padding:10px;text-align:center;border-bottom:2px solid var(--gray-200);font-size:12px">حضور</th>
          <th style="padding:10px;text-align:center;border-bottom:2px solid var(--gray-200);font-size:12px">غياب</th>
          <th style="padding:10px;text-align:center;border-bottom:2px solid var(--gray-200);font-size:12px">عذر</th>
          <th style="padding:10px;text-align:center;border-bottom:2px solid var(--gray-200);font-size:12px">تأخير</th>
          <th style="padding:10px;text-align:center;border-bottom:2px solid var(--gray-200);font-size:12px">نسبة الحضور</th>
        </tr>
      </thead>
      <tbody>
  `;

  STUDENTS.forEach(s=>{
    let P=0,A=0,E=0,L=0,filled=0;
    ACADEMIC_DAYS.forEach(d=>{
      const st = attendanceData[`${s.id}-${d.date}`];
      if(!st) return;
      filled++;
      if(st==="P")P++; else if(st==="A")A++; else if(st==="E")E++; else if(st==="L")L++;
    });

    const denom = filled || totalDays; // إذا ما فيه إدخال، يعتمد على totalDays
    const pct = denom ? Math.round((P/denom)*100) : 0;

    html += `
      <tr style="border-bottom:1px solid var(--gray-100)">
        <td style="padding:10px;font-size:12px;font-weight:600">${s.name}</td>
        <td style="padding:10px;text-align:center;color:var(--present);font-weight:700">${P}</td>
        <td style="padding:10px;text-align:center;color:var(--absent);font-weight:700">${A}</td>
        <td style="padding:10px;text-align:center;color:var(--excused);font-weight:700">${E}</td>
        <td style="padding:10px;text-align:center;color:var(--late);font-weight:700">${L}</td>
        <td style="padding:10px;text-align:center;font-weight:800;color:${pct>=90?'var(--present)':'var(--absent)'}">${pct}%</td>
      </tr>
    `;
  });

  html += `</tbody></table>`;
  box.innerHTML = html;

  document.getElementById("pieChart").innerHTML = `<div style="text-align:center;padding:40px">📊 (تطوير لاحق)</div>`;
  document.getElementById("barChart").innerHTML = `<div style="text-align:center;padding:40px">📈 (تطوير لاحق)</div>`;
}

function printReport(){ window.print(); }
function exportReportPDF(){ showToast("📄 تصدير PDF (قريباً)"); }
function exportReportExcel(){ showToast("📊 تصدير Excel (قريباً)"); }

// ═══════════════════════════════════════════════
// CERTIFICATES + ADMIN (مبسط)
// ═══════════════════════════════════════════════

function generateCertificates(){
  const grid = document.getElementById("certificatesGrid");
  if(!grid) return;

  if (STUDENTS.length === 0) {
    showToast("⚠️ لا توجد طالبات في النظام");
    grid.innerHTML = "";
    return;
  }

  // تبسيط: عرض بطاقات فقط (تطوير الشهادات نفسها ممكن نضيفه بعد)
  document.getElementById("perfectAttendanceCount").textContent = "0";
  document.getElementById("excellentAttendanceCount").textContent = "0";
  document.getElementById("goodAttendanceCount").textContent = "0";

  grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--gray-600)">
    سيتم ربط الشهادات بسجل الحضور لاحقًا.
  </div>`;
}

function printAllCertificates(){
  showToast("🖨️ طباعة الكل (قريباً)");
}

function closeCertificate(){
  document.getElementById("certificateModal").style.display = "none";
}

function renderAdminDashboard(){
  const list = document.getElementById("teamMembersList");
  if(!list) return;

  const teamColors = {
    "مديرة المدرسة":"#ec4899",
    "وكيلة شؤون الطالبات":"#8b5cf6",
    "معلمة اللغة الإنجليزية":"#1e5ef3",
    "معلمة":"#16a34a"
  };

  const members = Object.entries(ADMIN_PASSWORDS).map(([pass, user]) => ({
    ...user,
    password: pass,
    color: teamColors[user.role] || "#0d9488",
    online: currentUser && currentUser.name === user.name
  }));

  list.innerHTML = members.map(m=>{
    const initials = m.name.split(" ").slice(0,2).map(w=>w[0]).join("");
    const onlineText = m.online ? "● متصل الآن" : "○ غير متصل";
    const onlineColor = m.online ? "var(--present)" : "var(--gray-400)";
    const onlineBg = m.online ? "var(--present-lt)" : "var(--gray-100)";

    return `
      <div style="display:flex;align-items:center;gap:14px;padding:14px;background:var(--gray-50);border-radius:12px;border:2px solid ${m.online ? "var(--present)" : "transparent"}">
        <div style="width:48px;height:48px;border-radius:50%;background:${m.color};display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#fff">${initials}</div>
        <div style="flex:1">
          <div style="font-size:14px;font-weight:700;color:var(--navy);margin-bottom:2px">${m.name}</div>
          <div style="font-size:11px;color:var(--gray-600)">${m.role}</div>
        </div>
        <div style="text-align:left;min-width:140px">
          <div style="display:inline-block;padding:6px 12px;background:${onlineBg};border-radius:8px;font-size:11px;font-weight:700;color:${onlineColor};margin-bottom:4px">${onlineText}</div>
          <div style="font-size:10px;color:var(--gray-400)">رقم سري: ${m.password}</div>
        </div>
      </div>
    `;
  }).join("");

  document.getElementById("onlineCount").textContent = members.filter(x=>x.online).length;
}

// ═══════════════════════════════════════════════
// TOAST
// ═══════════════════════════════════════════════

function showToast(msg){
  const toast = document.createElement("div");
  toast.style.cssText =
    "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#0a2463;color:#fff;padding:12px 24px;border-radius:12px;font-family:Cairo,sans-serif;font-size:13px;font-weight:700;z-index:9999;box-shadow:0 8px 24px rgba(0,0,0,.3)";
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(()=>toast.remove(), 2500);
}

// ═══════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════
window.addEventListener("load", () => {
  // loginModal ظاهر افتراضياً
  renderStudents();
  updateAttendanceTable();
  updateHeaderStats();
});