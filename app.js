(() => {
  'use strict';

  const STORAGE_KEY = 'avenhr_ui_state_v3';

  const DEFAULT_STATE = {
    loggedIn: false,
    activeRole: 'employee', // 'employee' | 'admin'
    activeEmpId: null,
    darkMode: false,
    notifsEnabled: true,
    hideSalary: false,
    unreadNotifs: 0,
    supportTickets: [],
    tasks: [
      { id: 'TASK-001', empId: 'EMP-1042', title: 'Complete quarterly project report', description: 'Prepare the Engineering quarterly progress report and submit it to your manager.', dueDate: '2026-12-24', priority: 'High', status: 'In Progress', assignedBy: 'HR Admin', createdAt: '2026-12-20', isNew: true },
      { id: 'TASK-002', empId: 'EMP-1042', title: 'Update compliance training', description: 'Complete the annual workplace compliance training module.', dueDate: '2026-12-29', priority: 'Medium', status: 'Pending', assignedBy: 'HR Admin', createdAt: '2026-12-21', isNew: true }
    ],
    user: {
      name: '',
      email: '',
      role: '',
      dept: '',
      empId: null
    },
    adminUser: {
      name: '',
      email: '',
      role: 'HR Administrator'
    },
    appRating: 0,
    clockedIn: false,
    clockInAt: null,
    employees: [],
    directoryEmployees: [],
    candidates: [
      { id: 'CND-201', name: 'Aisha Khan', role: 'Mobile Engineer', dept: 'Engineering', exp: '4 yrs', email: 'aisha.khan@mail.com', expectedNet: 72000, stage: 'Offer', source: 'LinkedIn', appliedOn: '2026-12-08' },
      { id: 'CND-202', name: 'Dev Patel', role: 'Product Designer', dept: 'Design', exp: '3 yrs', email: 'dev.patel@mail.com', expectedNet: 64000, stage: 'Interview', source: 'Referral', appliedOn: '2026-12-12' },
      { id: 'CND-203', name: 'Neha Joshi', role: 'HR Generalist', dept: 'People Ops', exp: '5 yrs', email: 'neha.joshi@mail.com', expectedNet: 58000, stage: 'Screening', source: 'Portal', appliedOn: '2026-12-16' },
      { id: 'CND-204', name: 'Arjun Rao', role: 'QA Automation Lead', dept: 'Engineering', exp: '6 yrs', email: 'arjun.rao@mail.com', expectedNet: 76000, stage: 'Applied', source: 'Careers', appliedOn: '2026-12-19' }
    ],
    leaveRequests: [],
    attendanceLogs: [],
    muster: {},
    issuedPayslips: [],
    announcements: [
      { id: 'AN-1', title: 'Year-End Town Hall', body: 'Join the live all-hands on Dec 22 at 4:00 PM IST for 2027 roadmap updates.', date: '2h ago', tag: 'Company' },
      { id: 'AN-2', title: 'Health Insurance Renewal', body: 'Verify dependents inside HR portal before Dec 30 to avoid gaps.', date: '1d ago', tag: 'Benefits' },
      { id: 'AN-3', title: 'Hybrid Office Policy', body: 'Employees may work remotely on Dec 29–31 with manager sign-off.', date: '3d ago', tag: 'Policy' }
    ],
    holidays: [
      { id: 'HL-1', name: 'Christmas Day', date: 'Fri, 25 Dec 2026', type: 'Public' },
      { id: 'HL-2', name: 'New Year’s Day', date: 'Fri, 01 Jan 2027', type: 'Public' },
      { id: 'HL-3', name: 'Republic Day', date: 'Tue, 26 Jan 2027', type: 'National' }
    ],
    notifications: [],
    auditLog: [
      { action: 'Candidate Shortlisted', detail: 'Aisha Khan moved to Offer stage', time: 'Yesterday, 04:30 PM', actor: 'HR Admin' }
    ]
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved) return structuredClone(DEFAULT_STATE);
      const loaded = {
        ...structuredClone(DEFAULT_STATE),
        ...saved,
        user: { ...DEFAULT_STATE.user, ...(saved.user || {}) },
        adminUser: { ...DEFAULT_STATE.adminUser, ...(saved.adminUser || {}) },
        tasks: Array.isArray(saved.tasks) ? saved.tasks : structuredClone(DEFAULT_STATE.tasks)
      };
      loaded.loggedIn = false;
      loaded.activeRole = 'employee';
      loaded.activeEmpId = null;
      loaded.user = structuredClone(DEFAULT_STATE.user);
      loaded.adminUser = structuredClone(DEFAULT_STATE.adminUser);
      loaded.employees = [];
      loaded.directoryEmployees = [];
      loaded.leaveRequests = [];
      loaded.attendanceLogs = [];
      loaded.muster = {};
      loaded.issuedPayslips = [];
      loaded.clockedIn = false;
      loaded.clockInAt = null;
      loaded.tasks.forEach((task) => {
        if (typeof task.isNew !== 'boolean') task.isNew = false;
      });
      (loaded.notifications || []).forEach((notification) => {
        if (typeof notification.unread !== 'boolean') notification.unread = false;
        if (!notification.type) notification.type = 'update';
      });
      (loaded.attendanceLogs || []).forEach((record) => {
        if (record.status === 'WFH') record.status = 'Remote';
      });
      Object.values(loaded.muster || {}).forEach((day) => {
        Object.values(day || {}).forEach((record) => {
          if (record.status === 'WFH') record.status = 'Remote';
        });
      });
      return loaded;
    } catch (error) {
      console.error('Could not load saved AvenHR preferences:', error);
      return structuredClone(DEFAULT_STATE);
    }
  }

  const state = loadState();
  const API = window.AvenHRApi;
  let timerInterval = null;
    let liveDateKey = '';
  let deferredInstallPrompt = null;
    let previousContentScrollTop = 0;

  const $ = (id) => document.getElementById(id);

  function saveState() {
    const saved = structuredClone(state);
    delete saved.employees;
    delete saved.directoryEmployees;
    delete saved.leaveRequests;
    delete saved.attendanceLogs;
    delete saved.muster;
    delete saved.issuedPayslips;
    saved.loggedIn = false;
    saved.activeRole = 'employee';
    saved.activeEmpId = null;
    saved.user = structuredClone(DEFAULT_STATE.user);
    saved.adminUser = structuredClone(DEFAULT_STATE.adminUser);
    saved.clockedIn = false;
    saved.clockInAt = null;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch (error) {
      console.error('Could not save AvenHR preferences in this browser:', error);
    }
  }

  function initials(name) {
    return (name || 'AH').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('');
  }

  function formatINR(num) {
    return '₹' + Math.round(Number(num || 0)).toLocaleString('en-IN');
  }

  function formatCompactINR(num) {
    const n = Number(num || 0);
    if (n >= 100000) return '₹' + (n / 100000).toFixed(2) + 'L';
    return formatINR(n);
  }

  function formatDuration(ms) {
    const sTot = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(sTot / 3600)).padStart(2, '0');
    const m = String(Math.floor((sTot % 3600) / 60)).padStart(2, '0');
    const s = String(sTot % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function nowTimeLabel() {
    return 'Today, ' + new Date().toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }

  function getLocalDateKey(date = new Date()) {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 10);
  }

  function updateEmployeeDateContext(now = new Date()) {
    const first = (state.user.name || 'User').split(' ')[0];
    const hour = now.getHours();
    const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    $('greetingName').textContent = `${part}, ${first}`;
    $('todayDateLabel').textContent = now.toLocaleDateString([], {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  function updateHeaderCurrentTime() {
    const now = new Date();
    const time = $('headerCurrentTime');
    time.dateTime = now.toISOString();
    time.textContent = now.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
    updateEmployeeDateContext(now);

    const dateKey = getLocalDateKey(now);
    if (dateKey !== liveDateKey) {
      liveDateKey = dateKey;
      if (state.loggedIn) {
        renderAttendance();
        if (window.AvenHRAdmin && window.AvenHRAdmin.updateLiveDateContext) {
          window.AvenHRAdmin.updateLiveDateContext(now);
        }
      }
    }
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 2450);
  }

  function downloadFile(filename, content, mime = 'text/plain') {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }

  function addAudit(action, detail) {
    state.auditLog.unshift({
      action,
      detail,
      time: nowTimeLabel(),
      actor: 'HR Admin'
    });
    if (state.auditLog.length > 40) state.auditLog.pop();
  }

  function pushNotification(title, text) {
    const lowerTitle = title.toLowerCase();
    const type = lowerTitle.includes('leave')
      ? 'leave'
      : lowerTitle.includes('pay') || lowerTitle.includes('slip')
        ? 'payroll'
        : lowerTitle.includes('task')
          ? 'task'
          : 'update';
    state.notifications.unshift({ title, text, time: nowTimeLabel(), unread: true, type });
    state.unreadNotifs += 1;
    $('notifBadge').classList.remove('hidden');
  }
  
  function getActiveEmployee() {
    return state.employees.find((e) => e.id === state.activeEmpId);
  }

  function setAuthenticatedUser(user) {
    state.loggedIn = true;
    state.activeRole = user.role;
    state.activeEmpId = user.employeeId;
    state.user = {
      name: user.name,
      email: user.email,
      role: user.jobTitle,
      dept: user.department,
      empId: user.employeeId
    };
    state.adminUser = {
      name: user.name,
      email: user.email,
      role: user.jobTitle
    };
  }

  async function refreshCoreData() {
    const today = getLocalDateKey();
    const monthStart = `${today.slice(0, 7)}-01`;
    const [employeeResult, directoryResult, attendanceResult, leaveResult, payrollResult] = await Promise.all([
      API.get('/api/employees'),
      API.get('/api/employees/directory'),
      API.get(`/api/attendance?from=${encodeURIComponent(monthStart)}&to=${encodeURIComponent(today)}`),
      API.get('/api/leaves'),
      API.get('/api/payroll')
    ]);
    state.employees = employeeResult.employees;
    state.directoryEmployees = directoryResult.employees;
    state.leaveRequests = leaveResult.requests;
    state.issuedPayslips = payrollResult.payslips;
    state.attendanceLogs = attendanceResult.attendance;
    state.muster = {};
    state.attendanceLogs.forEach((record) => {
      state.muster[record.date] = state.muster[record.date] || {};
      state.muster[record.date][record.employeeId] = {
        id: record.id,
        status: record.status,
        inTime: record.inTime,
        outTime: record.outTime,
        checkInAt: record.checkInAt,
        checkOutAt: record.checkOutAt,
        hours: record.hours,
        mode: record.mode,
        note: record.note
      };
    });
    const employee = getActiveEmployee();
    if (state.activeRole === 'employee' && !employee) {
      throw new Error('The sample employee profile could not be loaded. Reset the demo data and try again.');
    }
    const todayRecord = state.muster[today]?.[state.activeEmpId];
    state.clockedIn = Boolean(todayRecord?.checkInAt && !todayRecord.checkOutAt);
    state.clockInAt = state.clockedIn ? Date.parse(todayRecord.checkInAt) : null;
  }

  async function activateSession(user) {
    setAuthenticatedUser(user);
    try {
      await refreshCoreData();
    } catch (error) {
      state.loggedIn = false;
      state.activeEmpId = null;
      state.employees = [];
      state.directoryEmployees = [];
      state.leaveRequests = [];
      state.attendanceLogs = [];
      state.muster = {};
      state.issuedPayslips = [];
      throw error;
    }
    showAppState();
  }

  function getLeaveBalanceSummary(emp, type) {
    const leave = emp.leave || {};
    const requests = state.leaveRequests.filter((request) =>
      request.empId === emp.id && request.type === type
    );
    const taken = requests
      .filter((request) => request.status === 'Approved')
      .reduce((days, request) => days + Number(request.days || 0), 0);
    const pending = requests
      .filter((request) => request.status === 'Pending')
      .reduce((days, request) => days + Number(request.days || 0), 0);
    const balance = Number(leave[type]);
    const remaining = Number.isFinite(balance) ? Math.max(0, balance) : 0;
    return { remaining, taken, pending, requestable: Math.max(0, remaining - pending) };
  }

  function calcNetForEmp(emp, bonus = 0) {
    const gross = Number(emp.baseMonthly) + Number(emp.hra) + Number(emp.allowance) + Number(bonus || 0);
    const deductions = Number(emp.pf) + Number(emp.tax);
    return { gross, deductions, net: gross - deductions };
  }

  /* Formal Printable HTML Payslip Generator */
  function generatePrintablePayslipHtml(slip) {
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>${escapeHtml(slip.slipId)} — AvenHR Payslip</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet">
<style>
  body{font-family:"Inter",-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f3ee;color:#11211b;padding:32px;margin:0;-webkit-font-smoothing:antialiased;}
  .sheet{position:relative;isolation:isolate;overflow:hidden;max-width:680px;margin:0 auto;background:#fff;border:1px solid rgba(17,33,27,.1);border-radius:18px;padding:34px;box-shadow:0 12px 32px rgba(10,28,21,.06);}
  .watermark{position:absolute;z-index:0;left:50%;top:52%;width:310px;height:310px;transform:translate(-50%,-50%);opacity:.075;pointer-events:none;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  .sheet>*:not(.watermark){position:relative;z-index:1;}
  .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2.5px solid #103528;padding-bottom:16px;margin-bottom:20px;}
  .brand{font-family:"Plus Jakarta Sans",sans-serif;font-size:25px;font-weight:800;letter-spacing:-.03em;color:#103528;} .sub{font-size:12px;color:#64736c;margin-top:3px;}
  .mono{font-family:"JetBrains Mono",monospace;font-size:11.5px;color:#394b43;}
  .meta{display:grid;grid-template-columns:1fr 1fr;gap:10px;background:#f5f3ee;padding:14px 16px;border-radius:12px;font-size:13px;margin-bottom:20px;}
  table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;}
  th{background:#103528;color:#fff;text-align:left;padding:10px 12px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;}
  td{padding:10px 12px;border-bottom:1px solid #eeece5;} .num{text-align:right;font-variant-numeric:tabular-nums;}
  .net{background:#e4f4eb;border:1px solid #b5dec7;border-radius:12px;padding:15px 18px;display:flex;justify-content:space-between;align-items:center;font-family:"Plus Jakarta Sans",sans-serif;font-size:19px;font-weight:700;color:#103528;}
  .foot{margin-top:24px;font-size:11px;color:#64736c;display:flex;justify-content:space-between;}
  @page{size:A4;margin:14mm;}
  @media print{body{background:#fff;padding:0;}.sheet{border:none;box-shadow:none;max-width:none;padding:0;}.watermark{position:fixed;top:50%;}}
</style></head><body><div class="sheet">
  <svg class="watermark" viewBox="0 0 512 512" aria-hidden="true">
    <defs>
      <linearGradient id="watermark-bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0f3427"/>
        <stop offset="55%" stop-color="#194a38"/>
        <stop offset="100%" stop-color="#225b45"/>
      </linearGradient>
      <clipPath id="watermark-clip"><rect width="512" height="512" rx="108" ry="108"/></clipPath>
    </defs>
    <g clip-path="url(#watermark-clip)">
      <rect width="512" height="512" fill="url(#watermark-bg)"/>
      <circle cx="418" cy="96" r="170" fill="#6b8f6e" fill-opacity="0.32"/>
      <circle cx="256" cy="256" r="190" fill="#fff" fill-opacity="0.14"/>
      <circle cx="256" cy="256" r="218" fill="none" stroke="#fff" stroke-opacity="0.3" stroke-width="2.5"/>
      <path d="M164 358 L256 138 L348 358" fill="none" stroke="#f7f5f0" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="205" y1="286" x2="307" y2="286" stroke="#b9dc8d" stroke-width="28" stroke-linecap="round"/>
    </g>
  </svg>
  <div class="top">
    <div><div class="brand">AvenHR</div><div class="sub">Official Salary Statement • Confidential</div></div>
    <div style="text-align:right;font-size:12px;"><strong>${escapeHtml(slip.month)}</strong><br><span class="mono">${escapeHtml(slip.slipId)}</span><br>Issued: ${escapeHtml(slip.paidOn)}</div>
  </div>
  <div class="meta">
    <div><strong>Employee:</strong> ${escapeHtml(slip.empName)}</div>
    <div><strong>Employee ID:</strong> <span class="mono">${escapeHtml(slip.empId)}</span></div>
    <div><strong>Designation:</strong> ${escapeHtml(slip.role)}</div>
    <div><strong>Department:</strong> ${escapeHtml(slip.dept)}</div>
  </div>
  <table>
    <tr><th>Earnings</th><th class="num">Amount</th><th>Deductions</th><th class="num">Amount</th></tr>
    <tr><td>Basic Salary</td><td class="num">${formatINR(slip.basic)}</td><td>Provident Fund (PF)</td><td class="num">${formatINR(slip.pf)}</td></tr>
    <tr><td>House Rent Allowance</td><td class="num">${formatINR(slip.hra)}</td><td>Income Tax (TDS)</td><td class="num">${formatINR(slip.tax)}</td></tr>
    <tr><td>Special Allowance</td><td class="num">${formatINR(slip.allowance)}</td><td>Other Deductions</td><td class="num">₹0</td></tr>
    <tr><td>Performance Bonus</td><td class="num">${formatINR(slip.bonus || 0)}</td><td></td><td></td></tr>
    <tr><td><strong>Gross Earnings</strong></td><td class="num"><strong>${formatINR(slip.gross)}</strong></td><td><strong>Total Deductions</strong></td><td class="num"><strong>${formatINR(slip.deductions)}</strong></td></tr>
  </table>
  <div class="net"><span>Net Payable</span><span>${formatINR(slip.net)}</span></div>
  <div class="foot">
    <span>This is a computer-generated payslip from AvenHR Suite.<br>© ${new Date().getFullYear()} AvenHR Technologies. All rights reserved.</span>
    <span>Authorised Signatory • HR Dept</span>
  </div>
</div></body></html>`;
  }

  /* Modal Helpers */
  function openModal(title, html, onMount, fullScreen = false) {
    $('modalOverlay').classList.remove('notification-fullscreen', 'profile-fullscreen');
    $('modalTitle').textContent = title;
    $('btnCloseModal').setAttribute('aria-label', fullScreen ? 'Back' : 'Close');
    $('btnCloseModal').innerHTML = fullScreen
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/><path d="M20 12H9"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    $('btnModalMenu').classList.toggle('hidden', !fullScreen);
    $('modalBody').innerHTML = html;
    $('modalOverlay').classList.toggle('profile-fullscreen', fullScreen);
    $('modalOverlay').classList.remove('hidden');
    if (typeof onMount === 'function') onMount($('modalBody'));
  }
  function closeModal() {
    $('modalOverlay').classList.add('hidden');
    $('modalOverlay').classList.remove('notification-fullscreen', 'profile-fullscreen');
  }

  /* Theme */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.darkMode ? 'dark' : 'light');
    if ($('toggleDarkMode')) $('toggleDarkMode').checked = !!state.darkMode;
    if ($('admToggleDark')) $('admToggleDark').checked = !!state.darkMode;
  }

  /* Role & Tab Navigation */
  const TAB_META = {
    home: { title: 'AvenHR', sub: 'Employee Portal' },
    attendance: { title: 'Attendance', sub: 'Track hours & shifts' },
    leave: { title: 'Leave', sub: 'Balances & requests' },
    payroll: { title: 'Payroll', sub: 'Earnings & payslips' },
    tasks: { title: 'Tasks', sub: 'Assignments & duties' },
    profile: { title: 'Profile', sub: 'Account & settings' },
    'admin-home': { title: 'AvenHR', sub: 'HR Command Center' },
    'admin-recruit': { title: 'Recruitment', sub: 'Hiring pipeline & roster' },
    'admin-profiles': { title: 'Employee Profiles', sub: 'View and manage employee details' },
    'admin-tasks': { title: 'Task Management', sub: 'Assign duties & track progress' },
    'admin-leaves': { title: 'Leave Grants', sub: 'Approvals & balances' },
    'admin-attendance': { title: 'Muster Roll', sub: 'Live attendance check' },
    'admin-payroll': { title: 'Payroll Run', sub: 'Issue payslips & reports' }
  };

  function switchTab(tab) {
    if (tab === 'tasks' && state.activeRole === 'employee') {
      state.tasks.forEach((task) => {
        if (task.empId === state.activeEmpId) task.isNew = false;
      });
      saveState();
    }
    document.querySelectorAll('.tab-view').forEach((v) => v.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
    const view = $(`view-${tab}`);
    const navBtn = document.querySelector(`.nav-item[data-tab="${tab}"]`);
    if (view) view.classList.add('active');
    if (navBtn) navBtn.classList.add('active');
    const isOverview = tab === 'home' || tab === 'admin-home';
    $('btnDashboardBack').classList.toggle('hidden', isOverview);
    $('appHeader').classList.toggle('section-header-hidden', !isOverview);
    const meta = TAB_META[tab] || TAB_META.home;
    $('headerTitle').textContent = meta.title;
    $('headerSub').textContent = meta.sub;
    $('appHeader').classList.remove('header-auto-hidden');
    previousContentScrollTop = 0;
    $('appContent').scrollTop = 0;

    if (tab.startsWith('admin-') && window.AvenHRAdmin) {
      window.AvenHRAdmin.renderAll();
    } else if (!tab.startsWith('admin-')) {
      renderEmployeeAll();
    }
  }

  /* Live Clock (Employee) */
  function updateClockUI() {
    const pill = $('clockStatusPill');
    const btn = $('btnClockToggle');
    const label = $('clockBtnLabel');
    const timer = $('liveTimer');
    const meta = $('clockMeta');

    if (state.clockedIn && state.clockInAt) {
      pill.textContent = 'Clocked In';
      pill.classList.add('active');
      btn.classList.add('clocked-in');
      label.textContent = 'Clock Out';
      const inTime = new Date(state.clockInAt).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
      meta.textContent = `Started at ${inTime} • Shift ends 06:30 PM`;
      timer.textContent = formatDuration(Date.now() - state.clockInAt);
      if (!timerInterval) {
        timerInterval = setInterval(() => {
          if (state.clockedIn && state.clockInAt) {
            $('liveTimer').textContent = formatDuration(Date.now() - state.clockInAt);
          }
        }, 1000);
      }
    } else {
      pill.textContent = 'Not Clocked In';
      pill.classList.remove('active');
      btn.classList.remove('clocked-in');
      label.textContent = 'Clock In';
      meta.textContent = 'Shift: 09:30 AM – 06:30 PM';
      timer.textContent = '00:00:00';
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  async function handleClockToggle() {
    const wasClockedIn = state.clockedIn;
    const result = await API.post(
      wasClockedIn ? '/api/attendance/clock-out' : '/api/attendance/clock-in',
      { workDate: getLocalDateKey() }
    );
    await refreshCoreData();
    updateClockUI();
    renderAttendance();
    if (!wasClockedIn && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          $('locationText').querySelector('span').textContent =
            `GPS ${position.coords.latitude.toFixed(2)}, ${position.coords.longitude.toFixed(2)}`;
        },
        () => { $('locationText').querySelector('span').textContent = 'HQ Office • Verified'; },
        { timeout: 3000 }
      );
    }
    showToast(wasClockedIn
      ? `Clocked out • ${result.attendance.hours} logged`
      : 'Clocked in & synced to HR Muster Roll');
  }

  /* Employee Renderers */
  function renderUser() {
    const emp = getActiveEmployee();
    if (emp) {
      state.user.name = emp.name;
      state.user.email = emp.email;
      state.user.role = emp.role;
      state.user.dept = emp.dept;
      state.user.empId = emp.id;
    }
    const { name, email, role, dept, empId } = state.user;
    updateEmployeeDateContext();
    const avatarImage = $('profileAvatarImage');
    const avatarInitials = $('profileAvatarInitials');
    if (emp?.photoDataUrl) {
      avatarImage.src = emp.photoDataUrl;
      avatarImage.classList.remove('hidden');
      avatarInitials.classList.add('hidden');
    } else {
      avatarImage.removeAttribute('src');
      avatarImage.classList.add('hidden');
      avatarInitials.textContent = initials(name);
      avatarInitials.classList.remove('hidden');
    }
    const isHrAdmin = state.activeRole === 'admin';
    $('btnEditProfile').classList.toggle('hidden', !isHrAdmin || !emp);
    $('btnChangeProfilePhoto').classList.toggle('hidden', !isHrAdmin || !emp);
    $('btnRemoveProfilePhoto').classList.toggle('hidden', !isHrAdmin || !emp?.photoDataUrl);
    $('profileName').textContent = name;
    $('profileRole').textContent = dept ? `${role} • ${dept}` : role;
    $('profileEmail').textContent = email;
    $('profileDept').textContent = dept;
    $('profileEmpId').textContent = empId || 'HR ADMIN';
    $('profileCompany').textContent = emp?.companyName || 'AvenHR Technologies';
    $('profilePersonalEmail').textContent = emp?.personalEmail || 'Not provided';
    $('profilePhone').textContent = emp?.phone || 'Not provided';
    $('profileAddress').textContent = emp?.address || 'Not provided';
    $('profileManager').textContent = emp?.manager || 'Not assigned';
    $('profileLocation').textContent = emp?.mode ? `Bengaluru HQ (${emp.mode})` : 'Not provided';
    $('notifBadge').textContent = state.unreadNotifs > 9 ? '9+' : String(state.unreadNotifs);
    $('notifBadge').classList.toggle('hidden', state.unreadNotifs <= 0);
  }

  function renderHome() {
    const emp = getActiveEmployee();
    const firstName = (state.user.name || '').trim().split(/\s+/)[0] || 'there';
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    $('greetingName').textContent = `${greeting}, ${firstName}`;
    $('kpiLeave').textContent = `${emp?.leave?.Annual ?? 0} days`;
    const presentDays = state.attendanceLogs.filter((record) =>
      ['Present', 'Remote', 'Late'].includes(record.status)
    ).length;
    $('kpiPresent').textContent = `${presentDays}/${state.attendanceLogs.length}`;
    const completedLogs = state.attendanceLogs.filter((record) => record.hours);
    const totalMinutes = completedLogs.reduce((total, record) => {
      const match = /^(\d+)h\s+(\d+)m$/.exec(record.hours);
      return total + (match ? Number(match[1]) * 60 + Number(match[2]) : 0);
    }, 0);
    $('kpiAvgHrs').textContent = completedLogs.length
      ? `${(totalMinutes / completedLogs.length / 60).toFixed(1)}h`
      : '0.0h';
    $('announcementsList').innerHTML = state.announcements.map((a) => `
      <article class="list-card">
        <div class="list-card-main">
          <div class="list-card-title">${escapeHtml(a.title)}</div>
          <div class="list-card-sub">${escapeHtml(a.body)}</div>
          <div class="list-card-meta">${escapeHtml(a.date)}</div>
        </div>
        <span class="chip chip-green">${escapeHtml(a.tag)}</span>
      </article>
    `).join('');
  }

  function renderCalendar() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstWeekdayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthLogs = new Map(state.attendanceLogs.map((log) => [log.date, log.status]));
    const statusDots = {
      Present: 'present',
      Remote: 'remote',
      Late: 'late',
      'On Leave': 'leave',
      Absent: 'absent'
    };
    const weekdays = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(2021, 0, 4 + index);
      return {
        short: date.toLocaleDateString([], { weekday: 'short' }),
        full: date.toLocaleDateString([], { weekday: 'long' })
      };
    });
    $('attendanceCalendarMonth').textContent = now.toLocaleDateString([], { month: 'long', year: 'numeric' });
    $('attendanceCalendarWeekdays').innerHTML = weekdays.map(({ short, full }) =>
      `<span title="${escapeHtml(full)}" aria-label="${escapeHtml(full)}">${escapeHtml(short)}</span>`
    ).join('');

    let html = '<div class="cal-day empty"></div>'.repeat(firstWeekdayOffset);
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dateKey = getLocalDateKey(date);
      const musterStatus = state.muster[dateKey]?.[state.activeEmpId]?.status;
      const leaveApproved = state.leaveRequests.some((request) =>
        request.empId === state.activeEmpId &&
        request.status === 'Approved' &&
        request.from <= dateKey &&
        request.to >= dateKey
      );
      const status = musterStatus || monthLogs.get(dateKey) || (leaveApproved ? 'On Leave' : '');
      const isWeekend = date.getDay() === 0 || date.getDay() === 6;
      const dot = statusDots[status] || (isWeekend ? 'off' : '');
      const statusLabel = status || (isWeekend ? 'Off' : 'No record');
      const label = date.toLocaleDateString([], {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      html += `<div class="cal-day ${day === now.getDate() ? 'today' : ''}" title="${escapeHtml(`${label} • ${statusLabel}`)}" aria-label="${escapeHtml(`${label}, ${statusLabel}`)}"><span>${day}</span>${dot ? `<i class="dot ${dot}" aria-hidden="true"></i>` : '<i class="dot" style="opacity:0" aria-hidden="true"></i>'}</div>`;
    }
    $('attendanceCalendar').innerHTML = html;
  }

  function renderAttendance() {
    const monthKey = getLocalDateKey().slice(0, 7);
    const monthLogs = state.attendanceLogs.filter((log) => log.date.startsWith(monthKey));
    const attendanceStatuses = [
      { label: 'Present', color: 'var(--green)' },
      { label: 'Remote', color: 'var(--blue)' },
      { label: 'Late', color: 'var(--amber)' },
      { label: 'Absent', color: 'var(--red)' },
      { label: 'On Leave', color: 'var(--purple)' }
    ];
    const statusCounts = attendanceStatuses.map((status) => ({
      ...status,
      count: monthLogs.filter((log) => log.status === status.label).length
    }));
    const total = monthLogs.length;
    const categorizedTotal = statusCounts.reduce((sum, status) => sum + status.count, 0);
    if (total > categorizedTotal) {
      statusCounts.push({ label: 'Other', color: 'var(--muted)', count: total - categorizedTotal });
    }
    const presentCount = statusCounts.find((status) => status.label === 'Present').count;
    const presentPct = total ? Math.round((presentCount / total) * 100) : 0;
    let runningCount = 0;
    const chartStops = total
      ? statusCounts.filter((status) => status.count > 0).map((status) => {
        const start = (runningCount / total) * 100;
        runningCount += status.count;
        const end = (runningCount / total) * 100;
        return `${status.color} ${start}% ${end}%`;
      }).join(', ')
      : 'var(--surface-alt) 0% 100%';

    $('attendanceMonthLabel').textContent = new Date().toLocaleDateString([], {
      month: 'long',
      year: 'numeric'
    });
    $('attRateChip').textContent = total ? `${presentPct}% Present` : 'No records';
    $('attRateChip').className = `chip ${total ? 'chip-green' : 'chip-blue'}`;
    $('attTrackedDays').textContent = String(total);
    $('attendanceDonut').style.background = `conic-gradient(${chartStops})`;
    $('attendanceDonut').setAttribute(
      'aria-label',
      total
        ? `Attendance breakdown this month: ${statusCounts.filter((status) => status.count > 0).map((status) => `${status.label} ${status.count}`).join(', ')}`
        : 'No attendance records this month'
    );
    $('attendanceSummaryLegend').innerHTML = statusCounts.map((status) => `
      <div class="attendance-summary-item">
        <span class="attendance-summary-label">
          <i class="attendance-summary-dot" style="background:${status.color}"></i>
          ${escapeHtml(status.label)}
        </span>
        <strong>${status.count}</strong>
      </div>
    `).join('');

    renderCalendar();
    const filter = $('attFilter').value;
    const logs = state.attendanceLogs.filter((l) => filter === 'all' || l.status === filter);
    $('attendanceList').innerHTML = logs.length ? logs.map((l) => {
      const cls = l.status === 'Present' ? 'chip-green' : l.status === 'Late' ? 'chip-amber' : 'chip-blue';
      return `<article class="list-card">
        <div class="list-card-main">
          <div class="list-card-title">${escapeHtml(l.date)}</div>
          <div class="list-card-sub">${escapeHtml(l.inTime)} – ${escapeHtml(l.outTime)} • ${escapeHtml(l.mode)}</div>
          <div class="list-card-meta">Worked ${escapeHtml(l.hours)}</div>
        </div>
        <span class="chip ${cls}">${escapeHtml(l.status)}</span>
      </article>`;
    }).join('') : '<div class="card"><p class="card-sub">No matching check-ins.</p></div>';
  }

  function renderLeave() {
    const emp = getActiveEmployee();
    $('leaveBalanceGrid').innerHTML = ['Annual', 'Sick', 'Casual'].map((k) => {
      const { remaining, taken, pending } = getLeaveBalanceSummary(emp, k);
      const total = remaining + taken + pending;
      const pct = total ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0;
      return `<div class="balance-card">
        <strong>${remaining}</strong>
        <span>${k} remaining</span>
        <small>Taken ${taken} • Pending ${pending}</small>
        <div class="balance-bar"><i style="width:${pct}%"></i></div>
      </div>`;
    }).join('');
    const hasRequestableLeave = ['Annual', 'Sick', 'Casual'].some((type) =>
      getLeaveBalanceSummary(emp, type).requestable > 0
    );
    const requestButton = $('btnOpenLeaveModal');
    requestButton.disabled = !hasRequestableLeave;
    requestButton.title = hasRequestableLeave ? '' : 'No leave balance available';

    const myReqs = state.leaveRequests.filter((r) => r.empId === state.activeEmpId);
    $('leaveReqCount').textContent = `${myReqs.length} request${myReqs.length === 1 ? '' : 's'}`;
    $('leaveRequestsList').innerHTML = myReqs.length ? myReqs.map((r) => {
      const cls = r.status === 'Approved' ? 'chip-green' : r.status === 'Pending' ? 'chip-amber' : 'chip-red';
      const dates = r.from === r.to ? r.from : `${r.from} → ${r.to}`;
      return `<article class="list-card">
        <div class="list-card-main">
          <div class="list-card-title">${escapeHtml(r.type)} Leave (${r.days}d)</div>
          <div class="list-card-sub">${escapeHtml(dates)} • ${escapeHtml(r.reason)}</div>
          ${r.adminNote ? `<div class="list-card-meta"><strong>HR Note:</strong> ${escapeHtml(r.adminNote)}</div>` : ''}
          ${r.status === 'Pending' ? `<button class="cancel-link" data-cancel="${escapeHtml(r.id)}">Cancel request</button>` : ''}
        </div>
        <span class="chip ${cls}">${escapeHtml(r.status)}</span>
      </article>`;
    }).join('') : '<div class="card"><p class="card-sub">No leave requests yet.</p></div>';

    $('holidaysList').innerHTML = state.holidays.map((h) => `
      <article class="list-card">
        <div class="list-card-main">
          <div class="list-card-title">${escapeHtml(h.name)}</div>
          <div class="list-card-sub">${escapeHtml(h.date)}</div>
        </div>
        <span class="chip chip-blue">${escapeHtml(h.type)}</span>
      </article>
    `).join('');
  }

  function renderPayroll() {
    const emp = getActiveEmployee();
    const mySlips = state.issuedPayslips.filter((s) => s.empId === state.activeEmpId);
    const calc = calcNetForEmp(emp);
    const latest = mySlips[0] || {
      month: 'Current Structure', gross: calc.gross, deductions: calc.deductions,
      net: calc.net, paidOn: 'Pending HR Issue', basic: emp.baseMonthly, hra: emp.hra,
      allowance: emp.allowance, pf: emp.pf, tax: emp.tax, bonus: 0
    };
    const mask = (v) => state.hideSalary ? '₹••,•••' : formatINR(v);

    $('empPayrollLabel').textContent = `Net Pay • ${latest.month}`;
    $('payrollNetAmount').textContent = mask(latest.net);
    $('empPayrollMeta').textContent = mySlips[0] ? `Issued on ${latest.paidOn} • ${latest.slipId}` : 'Awaiting next HR payroll issue';
    $('payrollGross').textContent = mask(latest.gross);
    $('payrollDeductions').textContent = mask(latest.deductions);

    const items = [
      { label: 'Basic Salary', val: latest.basic, type: 'pos' },
      { label: 'House Rent Allowance', val: latest.hra, type: 'pos' },
      { label: 'Special Allowance', val: latest.allowance, type: 'pos' },
      ...(latest.bonus ? [{ label: 'Bonus', val: latest.bonus, type: 'pos' }] : []),
      { label: 'Provident Fund (PF)', val: -latest.pf, type: 'neg' },
      { label: 'Income Tax (TDS)', val: -latest.tax, type: 'neg' }
    ];
    $('salaryBreakdown').innerHTML = items.map((i) => `
      <div class="breakdown-row">
        <span>${escapeHtml(i.label)}</span>
        <span class="${i.type}">${state.hideSalary ? '•••' : (i.val < 0 ? '− ' : '+ ') + formatINR(Math.abs(i.val))}</span>
      </div>
    `).join('');

    $('empSlipCount').textContent = `${mySlips.length} slip${mySlips.length === 1 ? '' : 's'}`;
    $('payslipList').innerHTML = mySlips.length ? mySlips.map((p) => `
      <article class="list-card">
        <div class="list-card-main">
          <div class="list-card-title">${escapeHtml(p.month)}</div>
          <div class="list-card-sub"><span class="mono">${escapeHtml(p.slipId)}</span> • Net ${mask(p.net)}</div>
          <div class="list-card-meta">Issued ${escapeHtml(p.paidOn)}</div>
        </div>
        <button class="chip chip-green" style="border:none;cursor:pointer;" data-open-slip="${escapeHtml(p.slipId)}">View</button>
      </article>
    `).join('') : '<div class="card"><p class="card-sub">No issued payslips yet. Sign out, then log in as HR Admin to issue one.</p></div>';
  }

  function renderEmployeeTasks() {
    const myTasks = state.tasks.filter((task) => task.empId === state.activeEmpId);
    const pending = myTasks.filter((task) => task.status === 'Pending').length;
    const inProgress = myTasks.filter((task) => task.status === 'In Progress').length;
    const completed = myTasks.filter((task) => task.status === 'Completed').length;
    $('employeeTaskKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Pending</span><strong class="kpi-value">${pending}</strong><span class="kpi-note">Not started</span></div>
      <div class="kpi-card"><span class="kpi-label">In Progress</span><strong class="kpi-value">${inProgress}</strong><span class="kpi-note">Active duties</span></div>
      <div class="kpi-card"><span class="kpi-label">Completed</span><strong class="kpi-value">${completed}</strong><span class="kpi-note">Finished</span></div>
    `;
    const filter = $('employeeTaskFilter')?.value || 'all';
    const tasks = myTasks.filter((task) => filter === 'all' || task.status === filter);
    $('employeeTaskList').innerHTML = tasks.length ? tasks.map((task) => {
      const statusClass = task.status === 'Completed' ? 'chip-green' : task.status === 'In Progress' ? 'chip-gold' : 'chip-amber';
      const priorityClass = task.priority === 'High' ? 'chip-red' : task.priority === 'Medium' ? 'chip-gold' : 'chip-green';
      return `<article class="list-card col-card">
        <div class="list-card-top">
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(task.title)}</div>
            <div class="list-card-sub">${escapeHtml(task.description)}</div>
            <div class="list-card-meta">Due ${escapeHtml(task.dueDate)} • Assigned by ${escapeHtml(task.assignedBy || 'HR Admin')}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;">
            <span class="chip ${statusClass}">${escapeHtml(task.status)}</span>
            <span class="chip ${priorityClass}">${escapeHtml(task.priority)}</span>
          </div>
        </div>
        ${task.status !== 'Completed' ? `<div class="btn-row">
          ${task.status !== 'In Progress' ? `<button class="btn btn-gold-soft btn-sm" style="flex:1;" data-task-status="${escapeHtml(task.id)}" data-status="In Progress">Start Task</button>` : ''}
          <button class="btn btn-success btn-sm" style="flex:1;" data-task-status="${escapeHtml(task.id)}" data-status="Completed">Mark Completed</button>
        </div>` : ''}
      </article>`;
    }).join('') : '<div class="card"><p class="card-sub">No tasks match this filter.</p></div>';
  }

  function renderEmployeeAll() {
    applyTheme();
    renderUser();
    renderHome();
    renderAttendance();
    renderLeave();
    renderPayroll();
    renderEmployeeTasks();
    updateEmployeeTaskBadge();
    updateClockUI();
    if ($('toggleNotifs')) $('toggleNotifs').checked = !!state.notifsEnabled;
    updateAdminBadges();
  }

  function updateEmployeeTaskBadge() {
    const badge = $('employeeTaskNotifyDot');
    if (!badge) return;
    const hasNewTasks = state.activeRole === 'employee' &&
      state.tasks.some((task) => task.empId === state.activeEmpId && task.isNew);
    badge.classList.toggle('hidden', !hasNewTasks);
  }

  function updateAdminBadges() {
    const pendingCount = state.leaveRequests.filter((r) => r.status === 'Pending').length;
    const badge = $('admLeaveNavBadge');
    if (badge) {
      badge.textContent = pendingCount;
      badge.classList.toggle('hidden', pendingCount === 0);
    }
  }

  /* Employee Modals */
  function openLeaveModal() {
    const today = getLocalDateKey();
    openModal('Apply for Leave', `
      <form id="leaveForm">
        <div class="field">
          <label for="lvType">Leave Type</label>
          <select id="lvType">
            <option value="Annual">Annual Leave</option>
            <option value="Sick">Sick Leave</option>
            <option value="Casual">Casual Leave</option>
          </select>
          <div class="card-sub" id="leaveAvailable"></div>
        </div>
        <div class="field-grid">
          <div class="field"><label for="lvFrom">Start Date</label><input type="date" id="lvFrom" value="${today}" required></div>
          <div class="field"><label for="lvTo">End Date</label><input type="date" id="lvTo" value="${today}" required></div>
        </div>
        <div class="field"><label for="lvReason">Reason</label><textarea id="lvReason" rows="2" placeholder="Briefly explain your request..." required></textarea></div>
        <button type="submit" class="btn btn-primary btn-block" id="submitLeaveRequest">Submit for HR Approval</button>
      </form>
    `, (body) => {
      body.querySelector('#leaveForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const emp = getActiveEmployee();
        const type = body.querySelector('#lvType').value;
        const from = body.querySelector('#lvFrom').value;
        const to = body.querySelector('#lvTo').value;
        const reason = body.querySelector('#lvReason').value.trim();
        const d1 = new Date(from), d2 = new Date(to);
        if (d2 < d1) { showToast('End date must be on or after start date'); return; }
        const days = Math.round((d2 - d1) / 86400000) + 1;
        if (!Number.isInteger(days) || days < 1) {
          showToast('Select a valid leave date range');
          return;
        }
        const balance = getLeaveBalanceSummary(emp, type);
        if (balance.requestable < days) {
          showToast(`Only ${balance.requestable} ${type} day(s) are available to request`);
          return;
        }
        const submitButton = body.querySelector('#submitLeaveRequest');
        submitButton.disabled = true;
        try {
          await API.post('/api/leaves', { type, from, to, reason });
          addAudit('Leave Requested', `${emp.name} • ${type} (${days}d)`);
          saveState();
          await refreshCoreData();
          renderEmployeeAll();
          closeModal();
          showToast('Sent to HR Admin Approvals queue');
        } catch (error) {
          showToast(error.message);
        } finally {
          submitButton.disabled = false;
        }
      });
      const updateAvailableDays = () => {
        const type = body.querySelector('#lvType').value;
        const balance = getLeaveBalanceSummary(getActiveEmployee(), type);
        body.querySelector('#leaveAvailable').textContent =
          `${balance.requestable} day(s) available to request • ${balance.remaining} remaining • ${balance.pending} pending`;
        body.querySelector('#submitLeaveRequest').disabled = balance.requestable <= 0;
      };
      body.querySelector('#lvType').addEventListener('change', updateAvailableDays);
      updateAvailableDays();
    });
  }

  function openPayslipViewer(slip) {
    if (!slip) { showToast('No payslip issued yet'); return; }
    openModal(`Payslip • ${slip.month}`, `
      <div class="payslip-box">
        <h4>${escapeHtml(slip.empName)} <span class="mono" style="color:var(--muted);font-weight:500;">(${escapeHtml(slip.empId)})</span></h4>
        <div class="payslip-line"><span>Slip ID</span><strong class="mono">${escapeHtml(slip.slipId)}</strong></div>
        <div class="payslip-line"><span>Designation</span><strong>${escapeHtml(slip.role)}</strong></div>
        <div class="payslip-line"><span>Department</span><strong>${escapeHtml(slip.dept)}</strong></div>
        <div class="payslip-line"><span>Issued On</span><strong>${escapeHtml(slip.paidOn)}</strong></div>
      </div>
      <div class="payslip-box">
        <h4>Earnings &amp; Deductions</h4>
        <div class="payslip-line"><span>Basic Salary</span><span>${formatINR(slip.basic)}</span></div>
        <div class="payslip-line"><span>HRA</span><span>${formatINR(slip.hra)}</span></div>
        <div class="payslip-line"><span>Special Allowance</span><span>${formatINR(slip.allowance)}</span></div>
        ${slip.bonus ? `<div class="payslip-line"><span>Bonus</span><span>${formatINR(slip.bonus)}</span></div>` : ''}
        <div class="payslip-line"><span>PF Deduction</span><span>− ${formatINR(slip.pf)}</span></div>
        <div class="payslip-line"><span>Income Tax (TDS)</span><span>− ${formatINR(slip.tax)}</span></div>
        <div class="payslip-line payslip-total"><span>Net Pay</span><span>${formatINR(slip.net)}</span></div>
      </div>
      <button class="btn btn-primary btn-block" id="btnDownloadPdfSlip">Save Payslip as PDF</button>
    `, (body) => {
      body.querySelector('#btnDownloadPdfSlip').addEventListener('click', () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
          showToast('Allow pop-ups to save the payslip as PDF');
          return;
        }
        printWindow.addEventListener('load', () => {
          printWindow.focus();
          printWindow.print();
        }, { once: true });
        printWindow.document.open();
        printWindow.document.write(generatePrintablePayslipHtml(slip));
        printWindow.document.close();
        showToast('In the print dialog, choose Save as PDF');
      });
    });
  }

   function openDirectoryModal() {
    const renderRows = (q = '') => {
      const s = q.trim().toLowerCase();
      return state.directoryEmployees.filter((m) => !s || m.name.toLowerCase().includes(s) || m.role.toLowerCase().includes(s) || m.dept.toLowerCase().includes(s))
        .map((m) => {
          const cls = m.status === 'Active' ? 'chip-green' : m.status === 'Probation' ? 'chip-gold' : 'chip-purple';
          return `<div class="member-row">
            <div class="member-avatar">${initials(m.name)}</div>
            <div class="member-info">
              <strong>${escapeHtml(m.name)}</strong>
              <span>${escapeHtml(m.role)} • ${escapeHtml(m.dept)}</span>
              <span>${escapeHtml(m.email || '')}</span>
            </div>
            <span class="chip ${cls}">${escapeHtml(m.status)}</span>
          </div>`;
        }).join('') || '<p class="card-sub">No matching teammates.</p>';
    };
    openModal(`Team Directory (${state.directoryEmployees.length})`, `
      <input type="search" class="dir-search" id="dirSearchInput" placeholder="Search name, role, or dept...">
      <div id="dirRows">${renderRows()}</div>
    `, (body) => {
      body.querySelector('#dirSearchInput').addEventListener('input', (e) => {
        body.querySelector('#dirRows').innerHTML = renderRows(e.target.value);
      });
    }, true);
  }

    function openNotificationsModal() {
    let activeFilter = 'all';
    const roleLabel = state.activeRole === 'admin' ? 'HR Administrator' : 'Employee';

    const renderNotifications = () => {
      const visible = state.notifications.filter((notification) =>
        activeFilter === 'all' || notification.unread
      );
      const unreadCount = state.notifications.filter((notification) => notification.unread).length;

      return `
        <div class="notification-center">
          <div class="notification-summary ${state.activeRole === 'admin' ? 'admin-notification-summary' : ''}">
            <div class="notification-summary-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            </div>
            <div>
              <div class="notification-summary-title">${roleLabel} Notifications</div>
              <div class="notification-summary-sub">${unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'You are all caught up'}</div>
            </div>
          </div>

          <div class="notification-toolbar">
            <div class="notification-filter">
              <button type="button" class="${activeFilter === 'all' ? 'active' : ''}" data-notif-filter="all">All <span>${state.notifications.length}</span></button>
              <button type="button" class="${activeFilter === 'unread' ? 'active' : ''}" data-notif-filter="unread">Unread <span>${unreadCount}</span></button>
            </div>
            <button type="button" class="notification-mark-read" id="markAllNotificationsRead" ${unreadCount ? '' : 'disabled'}>Mark all read</button>
          </div>

          <div class="notification-list">
            ${visible.length ? visible.map((notification, index) => {
              const type = notification.type || 'update';
              const icon = type === 'leave'
                ? '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'
                : type === 'payroll'
                  ? '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>'
                  : type === 'task'
                    ? '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'
                    : '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>';
              return `
                <article class="notification-card ${notification.unread ? 'unread' : ''}" data-notification-index="${state.notifications.indexOf(notification)}">
                  <div class="notification-icon ${type}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>
                  </div>
                  <div class="notification-content">
                    <div class="notification-title-row">
                      <div class="notification-title">${escapeHtml(notification.title)}</div>
                      ${notification.unread ? '<span class="notification-unread-dot" aria-label="Unread"></span>' : ''}
                    </div>
                    <div class="notification-text">${escapeHtml(notification.text)}</div>
                    <div class="notification-time">${escapeHtml(notification.time)}</div>
                  </div>
                </article>`;
            }).join('') : `
              <div class="notification-empty">
                <div class="notification-empty-icon">✓</div>
                <strong>No ${activeFilter === 'unread' ? 'unread ' : ''}notifications</strong>
                <span>New updates will appear here.</span>
              </div>`}
          </div>
        </div>`;
    };

    openModal('Notifications', renderNotifications(), (body) => {
      const rerender = () => {
        body.innerHTML = renderNotifications();
        bindNotificationActions();
      };
      const bindNotificationActions = () => {
        body.querySelectorAll('[data-notif-filter]').forEach((button) => {
          button.addEventListener('click', () => {
            activeFilter = button.dataset.notifFilter;
            rerender();
          });
        });
        const markRead = body.querySelector('#markAllNotificationsRead');
        if (markRead) {
          markRead.addEventListener('click', () => {
            state.notifications.forEach((notification) => { notification.unread = false; });
            state.unreadNotifs = 0;
            saveState();
            $('notifBadge').classList.add('hidden');
            rerender();
          });
        }
      };
      bindNotificationActions();
    });
    $('modalOverlay').classList.add('notification-fullscreen');
    $('btnModalMenu').classList.remove('hidden');
    $('btnCloseModal').setAttribute('aria-label', 'Back');
    $('btnCloseModal').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/><path d="M20 12H9"/></svg>';
  }

  function openEditProfileModal() {
    if (state.activeRole !== 'admin') {
      showToast('Only HR Admin can edit profile details');
      return;
    }
    const emp = getActiveEmployee();
    if (!emp) {
      showToast('This HR Admin account is not linked to an employee profile.');
      return;
    }
    openModal('Edit Profile', `
      <form id="editProfileForm">
        <div class="field"><label>Full Name</label><input id="epName" value="${escapeHtml(emp.name)}" required></div>
        <div class="field-grid">
          <div class="field"><label>Work Email</label><input type="email" id="epEmail" value="${escapeHtml(emp.email)}" required></div>
          <div class="field"><label>Personal Email</label><input type="email" id="epPersonalEmail" value="${escapeHtml(emp.personalEmail || '')}" placeholder="name@example.com"></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Contact Number</label><input type="tel" id="epPhone" value="${escapeHtml(emp.phone || '')}" placeholder="+91 98765 43210"></div>
          <div class="field"><label>Company Name</label><input id="epCompany" value="${escapeHtml(emp.companyName || 'AvenHR Technologies')}" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Designation</label><input id="epRole" value="${escapeHtml(emp.role)}" required></div>
          <div class="field"><label>Department</label><input id="epDept" value="${escapeHtml(emp.dept)}" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Reporting Manager</label><input id="epManager" value="${escapeHtml(emp.manager || '')}" placeholder="Manager name"></div>
          <div class="field"><label>Work Mode</label>
            <select id="epMode">
              <option value="Hybrid"${emp.mode === 'Hybrid' ? ' selected' : ''}>Hybrid</option>
              <option value="HQ Office"${emp.mode === 'HQ Office' ? ' selected' : ''}>HQ Office</option>
              <option value="Remote"${emp.mode === 'Remote' ? ' selected' : ''}>Remote</option>
            </select>
          </div>
        </div>
        <div class="field"><label>Contact Address</label><textarea id="epAddress" rows="3" placeholder="House, street, city, state">${escapeHtml(emp.address || '')}</textarea></div>
        <button type="submit" class="btn btn-primary btn-block">Save Changes</button>
      </form>
    `, (body) => {
      body.querySelector('#editProfileForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (state.activeRole !== 'admin') {
          closeModal();
          showToast('Only HR Admin can edit profile details');
          return;
        }
        const submitButton = body.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        try {
          await API.put(`/api/employees/${encodeURIComponent(emp.id)}`, {
            fullName: body.querySelector('#epName').value.trim(),
            email: body.querySelector('#epEmail').value.trim(),
            personalEmail: body.querySelector('#epPersonalEmail').value.trim(),
            phone: body.querySelector('#epPhone').value.trim(),
            companyName: body.querySelector('#epCompany').value.trim(),
            jobTitle: body.querySelector('#epRole').value.trim(),
            department: body.querySelector('#epDept').value.trim(),
            manager: body.querySelector('#epManager').value.trim(),
            workMode: body.querySelector('#epMode').value,
            address: body.querySelector('#epAddress').value.trim()
          });
          await refreshCoreData();
          if (window.AvenHRAdmin) window.AvenHRAdmin.renderAll();
          closeModal();
          showToast('Profile updated');
        } catch (error) {
          showToast(error.message);
        } finally {
          submitButton.disabled = false;
        }
      });
    }, true);
  }

  function openProfileSettingsModal() {
    openModal('Settings', `
      <div class="setting-row">
        <span>Dark Mode</span>
        <label class="switch">
          <input type="checkbox" id="modalToggleDarkMode">
          <span class="slider"></span>
        </label>
      </div>
      <div class="setting-row">
        <span>Push Notifications</span>
        <label class="switch">
          <input type="checkbox" id="modalToggleNotifs">
          <span class="slider"></span>
        </label>
      </div>
      <button type="button" class="setting-row" id="modalInstallApp">
        <span>Install on Phone (PWA)</span>
        <span class="chev">›</span>
      </button>
    `, (body) => {
      const darkToggle = body.querySelector('#modalToggleDarkMode');
      const notifToggle = body.querySelector('#modalToggleNotifs');
      darkToggle.checked = !!state.darkMode;
      notifToggle.checked = !!state.notifsEnabled;

      darkToggle.addEventListener('change', (e) => {
        state.darkMode = e.target.checked;
        saveState();
        applyTheme();
      });
      notifToggle.addEventListener('change', (e) => {
        state.notifsEnabled = e.target.checked;
        saveState();
        showToast(state.notifsEnabled ? 'Notifications enabled' : 'Notifications muted');
      });
      body.querySelector('#modalInstallApp').addEventListener('click', () => {
        closeModal();
        $('btnInstallApp').click();
      });
    }, true);
  }

  function openHelpDeskModal() {
    openModal('Help Desk', `
      <form id="helpDeskForm">
        <div class="field">
          <label for="helpCategory">Category</label>
          <select id="helpCategory">
            <option>Technical Issue</option>
            <option>Payroll</option>
            <option>Leave & Attendance</option>
            <option>Account</option>
            <option>Other</option>
          </select>
        </div>
        <div class="field">
          <label for="helpSubject">Subject</label>
          <input id="helpSubject" maxlength="80" placeholder="Brief summary" required>
        </div>
        <div class="field">
          <label for="helpMessage">Message</label>
          <textarea id="helpMessage" rows="4" maxlength="500" placeholder="Describe what you need help with" required></textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Submit Request</button>
      </form>
    `, (body) => {
      body.querySelector('#helpDeskForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const emp = getActiveEmployee();
        const ticket = {
          id: `HD-${Date.now().toString().slice(-6)}`,
          empId: emp.id,
          category: body.querySelector('#helpCategory').value,
          subject: body.querySelector('#helpSubject').value.trim(),
          message: body.querySelector('#helpMessage').value.trim(),
          status: 'Open',
          time: nowTimeLabel()
        };
        state.supportTickets.unshift(ticket);
        pushNotification('Help Desk Request Submitted', `${ticket.id} • ${ticket.subject}`);
        saveState();
        closeModal();
        showToast(`Request ${ticket.id} submitted`);
      });
    }, true);
  }

  function openAboutModal() {
    openModal('About AvenHR', `
      <div class="payslip-box">
        <h4>AvenHR Workforce Suite</h4>
        <p class="card-sub">Enterprise Edition • v2.0</p>
      </div>
      <div class="payslip-box">
        <h4>Workspace</h4>
        <p class="card-sub">Employee self-service and HR administration for attendance, leave, payroll, recruitment, and company operations.</p>
      </div>
      <div class="payslip-box">
        <h4>Support</h4>
        <p class="card-sub">Use the Help Desk option in your Profile to submit a support request.</p>
      </div>
    `, null, true);
  }

  function openRateUsModal() {
    const savedRating = Math.min(5, Math.max(0, Number(state.appRating) || 0));
    openModal('Rate AvenHR', `
      <div class="rate-us-panel">
        <div class="rate-us-mark" aria-hidden="true">A</div>
        <h4>Enjoying AvenHR?</h4>
        <p>Choose a star rating to share your feedback.</p>
        <div class="rate-us-stars" role="group" aria-label="Rate AvenHR from one to five stars">
          ${[1, 2, 3, 4, 5].map((rating) => `
            <button type="button" class="rate-us-star${rating <= savedRating ? ' selected' : ''}" data-app-rating="${rating}" aria-label="${rating} star${rating === 1 ? '' : 's'}" aria-pressed="${rating === savedRating}">★</button>
          `).join('')}
        </div>
        <p class="rate-us-note">Your rating is saved on this device.</p>
        <button type="button" class="btn btn-primary btn-block" id="btnSaveAppRating" ${savedRating ? '' : 'disabled'}>
          ${savedRating ? 'Update Rating' : 'Submit Rating'}
        </button>
      </div>
    `, (body) => {
      let selectedRating = savedRating;
      const saveButton = body.querySelector('#btnSaveAppRating');
      body.querySelectorAll('[data-app-rating]').forEach((button) => {
        button.addEventListener('click', () => {
          selectedRating = Number(button.dataset.appRating);
          body.querySelectorAll('[data-app-rating]').forEach((star) => {
            const isSelected = Number(star.dataset.appRating) <= selectedRating;
            star.classList.toggle('selected', isSelected);
            star.setAttribute('aria-pressed', String(Number(star.dataset.appRating) === selectedRating));
          });
          saveButton.disabled = false;
          saveButton.textContent = savedRating ? 'Update Rating' : 'Submit Rating';
        });
      });
      saveButton.addEventListener('click', () => {
        if (!selectedRating) return;
        state.appRating = selectedRating;
        saveState();
        closeModal();
        showToast('Thanks for rating AvenHR!');
      });
    }, true);
  }

  function resizeProfilePhoto(file) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        reject(new Error('Please select an image file'));
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        reject(new Error('Photo must be smaller than 5 MB'));
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const image = new Image();
        image.onload = () => {
          const maxSize = 512;
          const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
          const width = Math.round(image.width * scale);
          const height = Math.round(image.height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        };
        image.onerror = () => reject(new Error('Could not read this image'));
        image.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Could not read this file'));
      reader.readAsDataURL(file);
    });
  }

   /* Demo Portal Picker */
  let pickedRole = 'employee';
  async function getFirebaseAuth() {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (window.AvenHRFirebaseAuth) return window.AvenHRFirebaseAuth;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('Firebase Authentication could not be loaded. Check the network and try again.');
  }

   function selectLoginRole(role) {
     pickedRole = role;
     document.querySelectorAll('#loginRolePicker [data-demo-role]').forEach((button) => {
       button.classList.toggle('active', button.dataset.demoRole === role);
     });
   }

  function initLoginRolePicker() {
    document.querySelectorAll('#loginRolePicker [data-demo-role]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const role = btn.dataset.demoRole;
        selectLoginRole(role);
        btn.disabled = true;
        try {
          API.setDemoRole(role);
          await activateSession(role === 'admin'
            ? {
                name: 'Demo HR Admin',
                email: 'hr-admin@example.test',
                role: 'admin',
                employeeId: null,
                jobTitle: 'HR Administrator',
                department: 'People Ops'
              }
            : {
                name: 'Arjun Rao',
                email: 'arjun.rao@example.test',
                role: 'employee',
                employeeId: 'EMP-1042',
                jobTitle: 'Senior Software Engineer',
                department: 'Engineering'
              });
          showToast('Local demo opened. Changes are saved only in this browser.');
        } catch (error) {
          showToast(error.message);
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

   function openPasswordRequestModal(action) {
     const isSetup = action === 'setup';
     const title = isSetup ? 'Create Password' : 'Forgot Password';
     const email = $('loginEmail').value.trim();
     openModal(title, `
       <form id="passwordRequestForm">
         <p class="card-sub">Enter your registered work email. If the account is eligible, we’ll send a secure link.</p>
         <div class="field">
           <label for="passwordRequestEmail">Work Email</label>
           <input type="email" id="passwordRequestEmail" autocomplete="email" value="${escapeHtml(email)}" required>
         </div>
         <p class="auth-note" id="passwordRequestMessage" aria-live="polite"></p>
         <button type="submit" class="btn btn-primary btn-block" id="passwordRequestSubmit">Email me a secure link</button>
       </form>
     `, (body) => {
       body.querySelector('#passwordRequestForm').addEventListener('submit', async (event) => {
         event.preventDefault();
         const submitButton = body.querySelector('#passwordRequestSubmit');
         const message = body.querySelector('#passwordRequestMessage');
         submitButton.disabled = true;
         message.textContent = '';
         try {
           const emailAddress = body.querySelector('#passwordRequestEmail').value.trim();
           const result = isSetup
             ? await API.requestPasswordSetup(emailAddress, pickedRole)
             : await API.requestPasswordReset(emailAddress, pickedRole);
           message.textContent = result.message;
         } catch (error) {
           showToast(error.message);
         } finally {
           submitButton.disabled = false;
         }
       });
     });
   }

   function openEmployeeRegistrationModal() {
     const email = $('loginEmail').value.trim();
     openModal('Create Employee Account', `
       <form id="employeeRegistrationForm">
         <p class="card-sub">Register with your email and password. Verify your email; new employee requests need HR approval. If HR already created your employee profile, verification activates that account. HR Admin accounts cannot self-register.</p>
         <div class="field">
           <label for="registrationFullName">Full Name</label>
           <input type="text" id="registrationFullName" autocomplete="name" maxlength="160" required>
         </div>
         <div class="field">
           <label for="registrationEmail">Email</label>
           <input type="email" id="registrationEmail" autocomplete="email" maxlength="254" value="${escapeHtml(email)}" required>
         </div>
         <div class="field">
           <label for="registrationPassword">Password</label>
           <input type="password" id="registrationPassword" autocomplete="new-password" minlength="12" maxlength="128" required>
         </div>
         <div class="field">
           <label for="registrationPasswordConfirm">Confirm Password</label>
           <input type="password" id="registrationPasswordConfirm" autocomplete="new-password" minlength="12" maxlength="128" required>
         </div>
         <p class="auth-note" id="registrationMessage" aria-live="polite"></p>
         <button type="submit" class="btn btn-primary btn-block" id="registrationSubmit">Create Account</button>
       </form>
     `, (body) => {
       const form = body.querySelector('#employeeRegistrationForm');
       const submitButton = body.querySelector('#registrationSubmit');
       const message = body.querySelector('#registrationMessage');
       form.addEventListener('submit', async (event) => {
         event.preventDefault();
         const fullName = body.querySelector('#registrationFullName').value.trim();
         const emailAddress = body.querySelector('#registrationEmail').value.trim();
         const password = body.querySelector('#registrationPassword').value;
         const confirmPassword = body.querySelector('#registrationPasswordConfirm').value;
         if (password !== confirmPassword) {
           message.textContent = 'The passwords do not match.';
           return;
         }

         submitButton.disabled = true;
         message.textContent = '';
         try {
           const firebaseAuth = await getFirebaseAuth();
           const firebaseUser = await firebaseAuth.registerWithEmail(emailAddress, password);
           const result = await API.registerEmployee(await firebaseUser.getIdToken(), fullName);
           body.querySelector('#registrationPassword').value = '';
           body.querySelector('#registrationPasswordConfirm').value = '';
           closeModal();
           showToast(result.message);
         } catch (error) {
           message.textContent = error.message;
         } finally {
           submitButton.disabled = false;
         }
       });
     });
   }

   function openPasswordCompletionModal(oobCode, email, action) {
     const isSetup = action === 'password-setup';
     openModal(isSetup ? 'Create Password' : 'Reset Password', `
       <form id="passwordCompletionForm">
         <p class="card-sub">Choose a password with at least 12 characters.</p>
         <div class="field">
           <label for="newAccountPassword">New Password</label>
           <input type="password" id="newAccountPassword" minlength="12" maxlength="128" autocomplete="new-password" required>
         </div>
         <div class="field">
           <label for="confirmAccountPassword">Confirm Password</label>
           <input type="password" id="confirmAccountPassword" minlength="12" maxlength="128" autocomplete="new-password" required>
         </div>
         <button type="submit" class="btn btn-primary btn-block" id="passwordCompletionSubmit">Save Password</button>
       </form>
     `, (body) => {
       body.querySelector('#passwordCompletionForm').addEventListener('submit', async (event) => {
         event.preventDefault();
         const password = body.querySelector('#newAccountPassword').value;
         if (password !== body.querySelector('#confirmAccountPassword').value) {
           showToast('The passwords do not match.');
           return;
         }
         const submitButton = body.querySelector('#passwordCompletionSubmit');
         submitButton.disabled = true;
         try {
           const firebaseAuth = await getFirebaseAuth();
           await firebaseAuth.confirmPasswordReset(oobCode, password);
           body.querySelector('#newAccountPassword').value = '';
           body.querySelector('#confirmAccountPassword').value = '';
           if (isSetup) {
             const credential = await firebaseAuth.signIn(email, password);
             const result = await API.completePasswordSetup(await credential.user.getIdToken(), pickedRole);
             await activateSession(result.user);
             closeModal();
             showToast('Password created. You are signed in.');
             return;
           }
           closeModal();
           showToast('Password reset. Sign in with your new password.');
         } catch (error) {
           showToast(error.message);
           try {
             await (await getFirebaseAuth()).signOut();
           } catch (signOutError) {
             console.error('Could not clear Firebase sign-in after password setup:', signOutError.code || 'FIREBASE_ERROR');
           }
         } finally {
           submitButton.disabled = false;
         }
       });
     });
   }

   async function handlePasswordActionLink() {
     const match = window.location.hash.match(/^#(password-setup|password-reset)\?(.*)$/);
     if (!match) return;
     const params = new URLSearchParams(match[2]);
     const oobCode = params.get('oobCode');
     const role = params.get('role');
     window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
     if (!oobCode || !['employee', 'admin'].includes(role)) {
       showToast('This password link is invalid. Request a new one.');
       return;
     }
     selectLoginRole(role);
     try {
       const firebaseAuth = await getFirebaseAuth();
       const email = await firebaseAuth.verifyPasswordResetCode(oobCode);
       openPasswordCompletionModal(oobCode, email, match[1]);
     } catch (error) {
       showToast(error.message);
     }
   }

  async function handleEmailVerificationLink() {
    const match = window.location.hash.match(/^#verify-email\?(.*)$/);
    if (!match) return;
    const oobCode = new URLSearchParams(match[1]).get('oobCode');
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    if (!oobCode) {
      showToast('This email verification link is invalid.');
      return;
    }
    try {
      const firebaseAuth = await getFirebaseAuth();
      await firebaseAuth.verifyEmail(oobCode);
      showToast('Email verified. You can now sign in.');
    } catch (error) {
      showToast(error.message);
    }
  }

  async function completeFirebaseGoogleLogin(firebaseUser, role, firebaseAuth) {
    let result;
    try {
      result = await API.loginWithFirebaseGoogle(await firebaseUser.getIdToken(), role);
    } catch (error) {
      await firebaseAuth.signOut();
      throw error;
    }
    await activateSession(result.user);
    showToast(role === 'admin'
      ? 'Signed in as HR Administrator'
      : `Welcome, ${result.user.name.split(' ')[0]}!`);
  }

  function openGoogleAccountLinkModal(pendingCredential, email) {
    const accountEmail = email || '';
    if (!accountEmail) {
      showToast('Google could not identify the existing account email. Sign in with your AvenHR password first.');
      return;
    }
    openModal('Link Google sign-in', `
      <form id="googleAccountLinkForm">
        <p class="card-sub">Enter this account’s password to link Google. If you have not created a password yet, close this dialog and choose Create Password first.</p>
        <div class="field">
          <label for="googleLinkEmail">Work Email</label>
          <input type="email" id="googleLinkEmail" value="${escapeHtml(accountEmail)}" readonly>
        </div>
        <div class="field">
          <label for="googleLinkPassword">AvenHR Password</label>
          <input type="password" id="googleLinkPassword" autocomplete="current-password" required>
        </div>
        <button type="submit" class="btn btn-primary btn-block" id="googleAccountLinkSubmit">Link Google and continue</button>
      </form>
    `, (body) => {
      const form = body.querySelector('#googleAccountLinkForm');
      const passwordInput = body.querySelector('#googleLinkPassword');
      const submitButton = body.querySelector('#googleAccountLinkSubmit');
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        submitButton.disabled = true;
        let firebaseAuth;
        try {
          firebaseAuth = await getFirebaseAuth();
          await firebaseAuth.linkGoogleAccount(
            accountEmail,
            passwordInput.value,
            pendingCredential
          );
          passwordInput.value = '';
          await firebaseAuth.signOut();
          closeModal();
          showToast('Google linked. Select Continue with Google again to finish signing in.');
        } catch (error) {
          passwordInput.value = '';
          showToast(error.message);
          if (firebaseAuth) {
            try {
              await firebaseAuth.signOut();
            } catch (signOutError) {
              console.error('Could not clear Firebase sign-in after Google account linking:', signOutError.code || 'FIREBASE_ERROR');
            }
          }
        } finally {
          submitButton.disabled = false;
        }
      });
    });
  }

  function initGoogleSignIn() {
    const button = $('googleSignInButton');
    button.disabled = true;
    getFirebaseAuth().then((firebaseAuth) => {
      button.disabled = false;
      button.addEventListener('click', async () => {
        if (button.disabled) return;
        button.disabled = true;
        const role = pickedRole;
        try {
          const signIn = firebaseAuth.signInWithGoogle();
          try {
            const credential = await signIn;
            await completeFirebaseGoogleLogin(credential.user, role, firebaseAuth);
          } catch (error) {
            if (error.code === 'auth/account-exists-with-different-credential' && error.pendingCredential) {
              await firebaseAuth.signOut();
              openGoogleAccountLinkModal(error.pendingCredential, error.email);
              return;
            }
            throw error;
          }
        } catch (error) {
          showToast(error.message);
        } finally {
          button.disabled = false;
        }
      });
    }).catch((error) => {
      button.disabled = true;
      button.title = error.message;
      showToast(error.message);
    });
  }

  /* Boot & Core Events */
  function showAppState() {
    if (state.loggedIn) {
      $('authScreen').classList.add('hidden');
      $('mainApp').classList.remove('hidden');
      applyTheme();
      $('appShell').setAttribute('data-role', state.activeRole);
      const isAdmin = state.activeRole === 'admin';
      $('empBottomNav').classList.toggle('hidden', isAdmin);
      $('adminBottomNav').classList.toggle('hidden', !isAdmin);
      $('adminHeaderTag').classList.toggle('hidden', !isAdmin);
      if (isAdmin) {
        if (window.AvenHRAdmin) window.AvenHRAdmin.renderAll();
      } else {
        renderEmployeeAll();
      }
      switchTab(isAdmin ? 'admin-home' : 'home');
    } else {
      $('mainApp').classList.add('hidden');
      $('authScreen').classList.remove('hidden');
    }
  }

      function bindCoreEvents() {
    initLoginRolePicker();

    const adminDrawer = $('adminDrawerOverlay');
    $('appContent').addEventListener('scroll', () => {
      const currentScrollTop = $('appContent').scrollTop;
      const header = $('appHeader');
      if (!header.classList.contains('section-header-hidden')) {
        if (currentScrollTop <= 12 || currentScrollTop < previousContentScrollTop - 2) {
          header.classList.remove('header-auto-hidden');
        } else if (currentScrollTop > 48 && currentScrollTop > previousContentScrollTop + 3) {
          header.classList.add('header-auto-hidden');
        }
      }
      previousContentScrollTop = currentScrollTop;
    }, { passive: true });
    const closeAdminDrawer = () => adminDrawer.classList.add('hidden');
    const handleLogout = async () => {
      closeAdminDrawer();
      closeModal();
      API.setDemoRole('employee');
      state.loggedIn = false;
      state.activeEmpId = null;
      state.clockedIn = false;
      state.clockInAt = null;
      state.employees = [];
      state.directoryEmployees = [];
      state.leaveRequests = [];
      state.attendanceLogs = [];
      state.muster = {};
      state.issuedPayslips = [];
      clearInterval(timerInterval);
      timerInterval = null;
      saveState();
      showAppState();
    };
    const adminDrawerActions = {
      helpdesk: openHelpDeskModal,
      settings: openProfileSettingsModal,
      notifications: openNotificationsModal,
      audit: () => $('btnAdmFullAudit').click(),
      rate: openRateUsModal,
      about: openAboutModal,
      logout: handleLogout
    };
    const openNavigationDrawer = () => {
      const isAdmin = state.activeRole === 'admin';
      $('adminDrawerTitle').textContent = isAdmin ? 'HR Admin' : 'Employee';
      $('adminDrawerName').textContent = isAdmin ? (state.adminUser.name || 'HR Admin') : (state.user.name || 'Employee');
      $('adminDrawerRole').textContent = isAdmin ? (state.adminUser.role || 'Administrator') : (state.user.role || 'Employee');
      $('adminDrawerLinks').classList.toggle('hidden', !isAdmin);
      $('employeeDrawerLinks').classList.toggle('hidden', isAdmin);
      adminDrawer.classList.remove('hidden');
    };
    $('btnNavigationMenu').addEventListener('click', openNavigationDrawer);
    $('btnModalMenu').addEventListener('click', openNavigationDrawer);
    $('btnCloseAdminDrawer').addEventListener('click', closeAdminDrawer);
    adminDrawer.addEventListener('click', (e) => {
      if (e.target === adminDrawer) closeAdminDrawer();
    });
    adminDrawer.querySelectorAll('[data-admin-tab], [data-employee-tab]').forEach((button) => {
      button.addEventListener('click', () => {
        closeAdminDrawer();
        closeModal();
        switchTab(button.dataset.adminTab || button.dataset.employeeTab);
      });
    });
    adminDrawer.querySelectorAll('[data-admin-action]').forEach((button) => {
      button.addEventListener('click', () => {
        closeAdminDrawer();
        const action = adminDrawerActions[button.dataset.adminAction];
        if (action) action();
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !adminDrawer.classList.contains('hidden')) closeAdminDrawer();
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    $('btnDashboardBack').addEventListener('click', () => {
      switchTab(state.activeRole === 'admin' ? 'admin-home' : 'home');
    });

    $('btnClockToggle').addEventListener('click', () => {
      handleClockToggle().catch((error) => showToast(error.message));
    });
    $('btnNotifications').addEventListener('click', openNotificationsModal);
    $('btnOpenLeaveModal').addEventListener('click', openLeaveModal);
    $('btnProfileDirectory').addEventListener('click', openDirectoryModal);
    $('btnEditProfile').addEventListener('click', openEditProfileModal);
    $('btnProfileSettings').addEventListener('click', openProfileSettingsModal);
    $('btnProfileHelpDesk').addEventListener('click', openHelpDeskModal);
    $('btnProfileRateUs').addEventListener('click', openRateUsModal);
    $('btnProfileAbout').addEventListener('click', openAboutModal);
    $('btnChangeProfilePhoto').addEventListener('click', () => {
      if (state.activeRole !== 'admin') {
        showToast('Only HR Admin can change profile photo');
        return;
      }
      $('profilePhotoInput').click();
    });
    $('profilePhotoInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (state.activeRole !== 'admin') {
        showToast('Only HR Admin can change profile photo');
        e.target.value = '';
        return;
      }
      try {
        const photoDataUrl = await resizeProfilePhoto(file);
        const emp = getActiveEmployee();
        if (!emp) throw new Error('No employee profile is selected.');
        await API.put(`/api/employees/${encodeURIComponent(emp.id)}`, { photoDataUrl });
        await refreshCoreData();
        renderEmployeeAll();
        showToast('Profile photo updated');
      } catch (error) {
        showToast(error.message || 'Could not update profile photo');
      } finally {
        e.target.value = '';
      }
    });
    $('btnRemoveProfilePhoto').addEventListener('click', async () => {
      if (state.activeRole !== 'admin') {
        showToast('Only HR Admin can remove profile photo');
        return;
      }
      const emp = getActiveEmployee();
      if (!emp) {
        showToast('No employee profile is selected.');
        return;
      }
      try {
        await API.put(`/api/employees/${encodeURIComponent(emp.id)}`, { photoDataUrl: null });
        await refreshCoreData();
        renderEmployeeAll();
        showToast('Profile photo removed');
      } catch (error) {
        showToast(error.message);
      }
    });
    $('btnCloseModal').addEventListener('click', closeModal);
    $('modalOverlay').addEventListener('click', (e) => { if (e.target === $('modalOverlay')) closeModal(); });
    $('attFilter').addEventListener('change', renderAttendance);
    $('employeeTaskFilter').addEventListener('change', renderEmployeeTasks);

    $('btnToggleSalary').addEventListener('click', () => {
      state.hideSalary = !state.hideSalary;
      saveState();
      renderPayroll();
    });

     const onDarkToggle = (e) => {
      state.darkMode = e.target.checked;
      saveState();
      applyTheme();
    };
    $('toggleDarkMode').addEventListener('change', onDarkToggle);
    $('admToggleDark').addEventListener('change', onDarkToggle);

    $('toggleNotifs').addEventListener('change', (e) => {
      state.notifsEnabled = e.target.checked;
      saveState();
      showToast(state.notifsEnabled ? 'Notifications enabled' : 'Notifications muted');
    });

    $('btnInstallApp').addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') showToast('AvenHR installed!');
        deferredInstallPrompt = null;
      } else {
        openModal('Install AvenHR on Phone', `
          <div class="payslip-box"><h4>Android (Chrome)</h4><p class="card-sub">Tap Menu ⋮ → <strong>Install app</strong> / <strong>Add to Home screen</strong>.</p></div>
          <div class="payslip-box"><h4>iPhone (Safari)</h4><p class="card-sub">Tap Share → <strong>Add to Home Screen</strong>.</p></div>
          <div class="payslip-box"><h4>Native APK / Play Store (.aab)</h4><p class="card-sub">Push this folder to GitHub or open with Capacitor (<code>npx cap add android</code>).</p></div>
        `);
      }
    });

    $('btnLogout').addEventListener('click', handleLogout);

    document.querySelectorAll('.quick-tile[data-action]').forEach((tile) => {
      tile.addEventListener('click', () => {
        const act = tile.dataset.action;
        if (act === 'apply-leave') openLeaveModal();
        if (act === 'view-payslip') openPayslipViewer(state.issuedPayslips.find((s) => s.empId === state.activeEmpId));
        if (act === 'open-directory') openDirectoryModal();
        if (act === 'open-tasks') switchTab('tasks');
      });
    });

    document.addEventListener('click', (e) => {
      const taskStatusBtn = e.target.closest('[data-task-status]');
      if (taskStatusBtn) {
        const task = state.tasks.find((item) => item.id === taskStatusBtn.dataset.taskStatus);
        if (task) {
          task.status = taskStatusBtn.dataset.status;
          saveState();
          renderEmployeeTasks();
          pushNotification('Task Status Updated', `${task.title} marked ${task.status}.`);
          showToast(`Task marked ${task.status}`);
        }
      }
      const cancelBtn = e.target.closest('[data-cancel]');
      if (cancelBtn) {
        API.delete(`/api/leaves/${encodeURIComponent(cancelBtn.dataset.cancel)}`)
          .then(async () => {
            await refreshCoreData();
            renderEmployeeAll();
            showToast('Leave request cancelled');
          })
          .catch((error) => showToast(error.message));
      }
      const slipBtn = e.target.closest('[data-open-slip]');
      if (slipBtn) {
        const slip = state.issuedPayslips.find((s) => s.slipId === slipBtn.dataset.openSlip);
        openPayslipViewer(slip);
      }
    });

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
    });
  }

   /* Public Shared API for admin.js */
  window.AvenHR = {
    state,
    $,
    saveState,
    initials,
    formatINR,
    formatCompactINR,
    escapeHtml,
    showToast,
    downloadFile,
    addAudit,
    pushNotification,
    getLeaveBalanceSummary,
    getLocalDateKey,
    calcNetForEmp,
    generatePrintablePayslipHtml,
    openModal,
    closeModal,
    openPayslipViewer,
    openNotificationsModal,
    openProfileSettingsModal,
    openHelpDeskModal,
    openAboutModal,
    resizeProfilePhoto,
    switchTab,
    renderEmployeeAll,
    updateAdminBadges,
    refreshCoreData
  };

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  bindCoreEvents();
  updateHeaderCurrentTime();
  setInterval(updateHeaderCurrentTime, 1000);
  showAppState();
  setTimeout(() => $('splashScreen').classList.add('fade-out'), 950);
})();