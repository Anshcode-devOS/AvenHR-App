(() => {
  'use strict';

  const HR = window.AvenHR;
  if (!HR) return;

  const {
    state, $, saveState, initials, formatINR, formatCompactINR, escapeHtml,
    showToast, downloadFile, addAudit, pushNotification, calcNetForEmp,
    getLeaveBalanceSummary, getLocalDateKey, openModal, closeModal, openPayslipViewer,
    resizeProfilePhoto, switchTab, updateAdminBadges, refreshCoreData
  } = HR;
  const API = window.AvenHRApi;

  const STAGES = ['Applied', 'Screening', 'Interview', 'Offer'];
  let activeLeaveFilter = 'Pending';
  let employeeRegistrationRequests = [];

  function updateLiveDateContext(now = new Date()) {
    const formattedDate = now.toLocaleDateString([], {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    $('adminOverviewDate').textContent = `HR Command Center • ${formattedDate}`;
    $('admAttendanceSubtitle').textContent = `Status for ${formattedDate}`;
  }

  function ensureMusterDate(dateKey) {
    return state.muster[dateKey] || {};
  }

   function getMusterCounts(dateKey) {
    const rec = ensureMusterDate(dateKey);
    const counts = { Present: 0, Remote: 0, Late: 0, 'On Leave': 0, Absent: 0 };
    state.employees.filter((employee) => employee.status !== 'Inactive').forEach((e) => {
       const st = rec[e.id]?.status === 'WFH'
         ? 'Remote'
         : (rec[e.id]?.status || 'Absent');
      counts[st] = (counts[st] || 0) + 1;
    });
    return counts;
  }

  function getMonthlyPayrollStats(monthLabel) {
    let totalNet = 0, issued = 0;
    const payrollEmployees = state.employees.filter((employee) => employee.status !== 'Inactive');
    payrollEmployees.forEach((e) => {
      const slip = state.issuedPayslips.find((s) => s.empId === e.id && s.month === monthLabel);
      if (slip) { issued += 1; totalNet += Number(slip.net); }
      else { totalNet += calcNetForEmp(e).net; }
    });
    return { totalNet, issued, total: payrollEmployees.length, pending: payrollEmployees.length - issued };
  }

  /* ========================================== */
  /* 1. EXECUTIVE OVERVIEW                      */
  /* ========================================== */
  function renderOverview() {
    const now = new Date();
    const todayKey = getLocalDateKey(now);
    const counts = getMusterCounts(todayKey);
    const total = state.employees.filter((employee) => employee.status !== 'Inactive').length;
    const activeToday = counts.Present + counts.Remote + counts.Late;
    const pct = total ? Math.round((activeToday / total) * 100) : 0;
    const payStats = getMonthlyPayrollStats('December 2026');
    const pendingLeaves = state.leaveRequests.filter((r) => r.status === 'Pending').length;

    updateLiveDateContext(now);
    $('admHeroHeadcount').textContent = `${total} Staff`;
    $('admHeroSub').textContent = `${counts.Present} Present • ${counts.Remote} Remote • ${counts.Late} Late • ${counts['On Leave']} Leave`;
    $('admHeroPayroll').textContent = `Monthly Payroll: ${formatCompactINR(payStats.totalNet)}`;
    $('admRingPct').textContent = `${pct}%`;
    const circumference = 220;
    $('admRingArc').style.strokeDashoffset = String(circumference - (circumference * pct) / 100);

    $('admActionGrid').innerHTML = `
      <button class="action-card" data-goto-tab="admin-profiles">
        <strong>${state.employees.length}</strong>
        <span>Employee Profiles</span>
        <small>View &amp; manage</small>
      </button>
      <button class="action-card warn" data-goto-tab="admin-leaves">
        <strong>${pendingLeaves}</strong>
        <span>Leave Grants</span>
        <small>Awaiting review</small>
      </button>
      <button class="action-card blue" data-goto-tab="admin-recruit">
        <strong>${state.candidates.length}</strong>
        <span>Open Candidates</span>
        <small>In hiring pipeline</small>
      </button>
      <button class="action-card" data-goto-tab="admin-payroll">
        <strong>${payStats.pending}</strong>
        <span>Pending Slips</span>
        <small>December 2026 run</small>
      </button>
      <button class="action-card green" data-goto-tab="admin-attendance">
        <strong>${counts.Late + counts.Absent}</strong>
        <span>Exceptions</span>
        <small>Late or absent today</small>
      </button>
    `;

    const attendanceStatus = [
      { label: 'Present', count: counts.Present || 0, tone: 'present' },
      { label: 'Remote', count: counts.Remote || 0, tone: 'remote' },
      { label: 'Late', count: counts.Late || 0, tone: 'late' },
      { label: 'On Leave', count: counts['On Leave'] || 0, tone: 'leave' },
      { label: 'Absent', count: counts.Absent || 0, tone: 'absent' }
    ];
    $('admAttendanceActiveChip').textContent = `${pct}% active`;
    $('admAttendanceStack').innerHTML = attendanceStatus.map((status) => {
      const share = total ? (status.count / total) * 100 : 0;
      return `<span class="analytics-segment tone-${status.tone}" style="width:${share}%" title="${status.label}: ${status.count} (${Math.round(share)}%)"></span>`;
    }).join('');
    $('admAttendanceLegend').innerHTML = attendanceStatus.map((status) => {
      const share = total ? Math.round((status.count / total) * 100) : 0;
      return `<div class="analytics-legend-item">
        <span class="analytics-legend-label"><i class="analytics-dot tone-${status.tone}"></i>${status.label}</span>
        <strong>${status.count}<small>${share}%</small></strong>
      </div>`;
    }).join('');

    const departments = new Map();
    state.employees.filter((employee) => employee.status !== 'Inactive').forEach((employee) => {
      const name = employee.dept?.trim() || 'Unassigned';
      const department = departments.get(name) || { name, employees: 0, payroll: 0 };
      const slip = state.issuedPayslips.find((item) => item.empId === employee.id && item.month === 'December 2026');
      const netPay = slip ? Number(slip.net) || 0 : Number(calcNetForEmp(employee).net) || 0;
      department.employees += 1;
      department.payroll += netPay;
      departments.set(name, department);
    });
    const departmentStats = [...departments.values()].sort((a, b) => a.name.localeCompare(b.name));
    const totalPayroll = departmentStats.reduce((sum, department) => sum + department.payroll, 0);
    $('admPayrollChartTotal').textContent = formatCompactINR(totalPayroll);
    $('admPayrollByDept').innerHTML = departmentStats.length ? departmentStats.map((department, index) => {
      const share = totalPayroll ? (department.payroll / totalPayroll) * 100 : 0;
      const tone = `department-${index % 5}`;
      return `<div class="analytics-bar-row">
        <div class="analytics-bar-heading">
          <span>${escapeHtml(department.name)}</span>
          <strong>${formatCompactINR(department.payroll)} <small>${Math.round(share)}%</small></strong>
        </div>
        <div class="analytics-track"><span class="analytics-bar-fill ${tone}" style="width:${share}%"></span></div>
      </div>`;
    }).join('') : '<p class="card-sub analytics-empty">No payroll data available.</p>';

    $('admDepartmentTotal').textContent = `${total} staff`;
    $('admDepartmentStack').innerHTML = departmentStats.map((department, index) => {
      const share = total ? (department.employees / total) * 100 : 0;
      return `<span class="analytics-segment department-${index % 5}" style="width:${share}%" title="${escapeHtml(department.name)}: ${department.employees} (${Math.round(share)}%)"></span>`;
    }).join('');
    $('admDepartmentLegend').innerHTML = departmentStats.length ? departmentStats.map((department, index) => {
      const share = total ? Math.round((department.employees / total) * 100) : 0;
      return `<div class="analytics-legend-item">
        <span class="analytics-legend-label"><i class="analytics-dot department-${index % 5}"></i>${escapeHtml(department.name)}</span>
        <strong>${department.employees}<small>${share}%</small></strong>
      </div>`;
    }).join('') : '<p class="card-sub analytics-empty">No employee data available.</p>';

    $('admAuditPreview').innerHTML = state.auditLog.slice(0, 4).map((a) => `
      <article class="list-card">
        <div class="audit-dot"></div>
        <div class="list-card-main">
          <div class="list-card-title">${escapeHtml(a.action)}</div>
          <div class="list-card-sub">${escapeHtml(a.detail)}</div>
          <div class="list-card-meta">${escapeHtml(a.time)} • ${escapeHtml(a.actor)}</div>
        </div>
      </article>
    `).join('');
  }

  /* ========================================== */
  /* 2. RECRUITMENT & ROSTER                    */
  /* ========================================== */
  function renderRegistrationRequests() {
    const count = $('registrationRequestCount');
    const list = $('admRegistrationRequestList');
    count.textContent = String(employeeRegistrationRequests.length);
    list.innerHTML = employeeRegistrationRequests.length ? employeeRegistrationRequests.map((request) => `
      <article class="list-card col-card">
        <div class="list-card-top">
          <div class="member-avatar">${initials(request.name)}</div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(request.name)}</div>
            <div class="list-card-sub">${escapeHtml(request.email)}</div>
            <div class="list-card-meta">Email verified • Requested ${escapeHtml(new Date(request.createdAt).toLocaleDateString())}</div>
          </div>
          <span class="chip chip-gold">Awaiting HR</span>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-onboard-registration="${escapeHtml(request.id)}">Review &amp; Onboard</button>
          <button type="button" class="btn btn-danger-soft btn-sm" data-reject-registration="${escapeHtml(request.id)}">Decline</button>
        </div>
      </article>
    `).join('') : '<div class="card"><p class="card-sub">No verified employee registrations are awaiting review.</p></div>';
  }

  async function refreshRegistrationRequests() {
    const result = await API.get('/api/employees/registration-requests');
    employeeRegistrationRequests = result.registrationRequests;
    renderRegistrationRequests();
  }

  function renderRecruit() {
    const offers = state.candidates.filter((c) => c.stage === 'Offer').length;
    const interviews = state.candidates.filter((c) => c.stage === 'Interview').length;
    $('admRecruitKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Pipeline</span><strong class="kpi-value">${state.candidates.length}</strong><span class="kpi-note">Active</span></div>
      <div class="kpi-card"><span class="kpi-label">Interviews</span><strong class="kpi-value">${interviews}</strong><span class="kpi-note">Scheduled</span></div>
      <div class="kpi-card"><span class="kpi-label">Offers</span><strong class="kpi-value">${offers}</strong><span class="kpi-note">Ready to hire</span></div>
    `;

    const stFilter = $('candStageFilter').value;
    const cands = state.candidates.filter((c) => stFilter === 'all' || c.stage === stFilter);
    $('admCandidateList').innerHTML = cands.length ? cands.map((c) => {
      const stageIdx = Math.max(0, STAGES.indexOf(c.stage));
      const pips = STAGES.map((st, idx) => `<span class="stage-pip ${idx < stageIdx ? 'done' : idx === stageIdx ? 'curr' : ''}"></span>`).join('');
      const isOffer = c.stage === 'Offer';
      return `<article class="list-card col-card">
        <div class="list-card-top">
          <div class="member-avatar gold-av">${initials(c.name)}</div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(c.name)}</div>
            <div class="list-card-sub">${escapeHtml(c.role)} • ${escapeHtml(c.dept)} • ${escapeHtml(c.exp)}</div>
            <div class="list-card-meta">${escapeHtml(c.source)} • Exp. ${formatINR(c.expectedNet)}/mo</div>
          </div>
          <span class="chip chip-gold">${escapeHtml(c.stage)}</span>
        </div>
        <div class="stage-bar" title="Stage progress">${pips}</div>
        <div class="btn-row">
          ${isOffer
            ? `<button class="btn btn-primary btn-sm" style="flex:1;" data-hire-cand="${escapeHtml(c.id)}">Hire &amp; Onboard</button>`
            : `<button class="btn btn-gold-soft btn-sm" style="flex:1;" data-adv-cand="${escapeHtml(c.id)}">Move → ${STAGES[stageIdx + 1]}</button>`}
          <button class="btn btn-danger-soft btn-sm" data-rej-cand="${escapeHtml(c.id)}">Drop</button>
        </div>
      </article>`;
    }).join('') : '<div class="card"><p class="card-sub">No candidates in this stage. Click "+ Add Candidate" to recruit!</p></div>';

    // Department filter options
    const deptSelect = $('rosterDeptFilter');
    const prevDept = deptSelect.value;
    const depts = [...new Set(state.employees.map((e) => e.dept))].sort();
    deptSelect.innerHTML = '<option value="all">All Depts</option>' + depts.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
    if (depts.includes(prevDept)) deptSelect.value = prevDept;

    const q = ($('rosterSearch').value || '').trim().toLowerCase();
    const df = deptSelect.value;
    const roster = state.employees.filter((e) =>
      (df === 'all' || e.dept === df) &&
      (!q || e.name.toLowerCase().includes(q) || e.id.toLowerCase().includes(q) || e.role.toLowerCase().includes(q))
    );
    $('rosterCount').textContent = `${roster.length} staff`;
    $('admRosterList').innerHTML = roster.map((e) => {
      const calc = calcNetForEmp(e);
      const cls = e.status === 'Active' ? 'chip-green' : e.status === 'Probation' ? 'chip-gold' : e.status === 'On Leave' ? 'chip-purple' : 'chip-red';
      return `<article class="list-card col-card">
        <div class="list-card-top">
          <div class="member-avatar">${initials(e.name)}</div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(e.name)} <span class="mono" style="color:var(--muted);font-weight:500;font-size:10.5px;">${escapeHtml(e.id)}</span></div>
            <div class="list-card-sub">${escapeHtml(e.role)} • ${escapeHtml(e.dept)}</div>
            <div class="list-card-meta">${escapeHtml(e.mode)} • Net ${formatINR(calc.net)}/mo • Joined ${escapeHtml(e.joinDate)}</div>
          </div>
           <span class="chip ${cls}">${escapeHtml(e.status)}</span>
        </div>
        <div class="btn-row">
          <button class="btn btn-gold-soft btn-sm" style="flex:1;" data-edit-emp="${escapeHtml(e.id)}">Manage / Pay</button>
          <button class="btn btn-success btn-sm" style="flex:1;" data-quick-slip="${escapeHtml(e.id)}">Issue Slip</button>
        </div>
      </article>`;
    }).join('');
  }

  function renderProfiles() {
    const deptSelect = $('profileDeptFilter');
    if (!deptSelect) return;
    const previousDept = deptSelect.value || 'all';
    const departments = [...new Set(state.employees.map((e) => e.dept))].sort();
    deptSelect.innerHTML = '<option value="all">All Depts</option>' + departments.map((dept) =>
      `<option value="${escapeHtml(dept)}">${escapeHtml(dept)}</option>`
    ).join('');
    if (departments.includes(previousDept)) deptSelect.value = previousDept;

    const query = ($('profileSearch').value || '').trim().toLowerCase();
    const department = deptSelect.value;
    const employees = state.employees.filter((employee) =>
      (department === 'all' || employee.dept === department) &&
      (!query ||
        employee.name.toLowerCase().includes(query) ||
        employee.id.toLowerCase().includes(query) ||
        employee.role.toLowerCase().includes(query) ||
        (employee.email || '').toLowerCase().includes(query))
    );

    $('profileCount').textContent = `${employees.length} staff`;
    $('admProfileList').innerHTML = employees.length ? employees.map((employee) => {
      const statusClass = employee.status === 'Active'
        ? 'chip-green'
        : employee.status === 'Probation'
          ? 'chip-gold'
          : employee.status === 'On Leave'
            ? 'chip-purple'
            : 'chip-red';
      return `<article class="list-card col-card">
        <div class="list-card-top">
          <div class="member-avatar">${employee.photoDataUrl
            ? `<img src="${escapeHtml(employee.photoDataUrl)}" alt="${escapeHtml(employee.name)}">`
            : initials(employee.name)}</div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(employee.name)} <span class="mono" style="color:var(--muted);font-size:10.5px;">${escapeHtml(employee.id)}</span></div>
            <div class="list-card-sub">${escapeHtml(employee.role)} • ${escapeHtml(employee.dept)}</div>
            <div class="list-card-meta">${escapeHtml(employee.email || 'No work email')}</div>
            <div class="list-card-meta">${escapeHtml(employee.phone || 'No contact number')} • ${escapeHtml(employee.mode || 'Mode not set')}</div>
          </div>
          <span class="chip ${statusClass}">${escapeHtml(employee.status)}</span>
        </div>
        <div class="btn-row">
          <button class="btn btn-gold-soft btn-sm" style="flex:1;" data-edit-emp="${escapeHtml(employee.id)}">View / Manage Profile</button>
          <button class="btn btn-success btn-sm" style="flex:1;" data-quick-slip="${escapeHtml(employee.id)}">Issue Slip</button>
        </div>
      </article>`;
    }).join('') : '<div class="card"><p class="card-sub">No employees match this filter.</p></div>';
  }

  function renderTasks() {
    const tasks = state.tasks || [];
    const pending = tasks.filter((task) => task.status === 'Pending').length;
    const inProgress = tasks.filter((task) => task.status === 'In Progress').length;
    const completed = tasks.filter((task) => task.status === 'Completed').length;
    $('admTaskKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Pending</span><strong class="kpi-value">${pending}</strong><span class="kpi-note">Not started</span></div>
      <div class="kpi-card"><span class="kpi-label">In Progress</span><strong class="kpi-value">${inProgress}</strong><span class="kpi-note">Active duties</span></div>
      <div class="kpi-card"><span class="kpi-label">Completed</span><strong class="kpi-value">${completed}</strong><span class="kpi-note">Finished</span></div>
    `;
    const filter = $('adminTaskFilter')?.value || 'all';
    const visibleTasks = tasks.filter((task) => filter === 'all' || task.status === filter);
    $('admTaskList').innerHTML = visibleTasks.length ? visibleTasks.map((task) => {
      const emp = state.employees.find((employee) => employee.id === task.empId);
      const statusClass = task.status === 'Completed' ? 'chip-green'
        : task.status === 'In Progress' ? 'chip-gold' : 'chip-amber';
      const priorityClass = task.priority === 'High' ? 'chip-red'
        : task.priority === 'Medium' ? 'chip-gold' : 'chip-green';
      return `<article class="list-card col-card">
        <div class="list-card-top">
          <div class="member-avatar">${emp ? initials(emp.name) : 'TK'}</div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(task.title)}</div>
            <div class="list-card-sub">${escapeHtml(emp?.name || 'Unknown employee')} • ${escapeHtml(emp?.dept || 'Department')}</div>
            <div class="list-card-meta">${escapeHtml(task.description)}</div>
            <div class="list-card-meta">Due ${escapeHtml(task.dueDate)} • ${escapeHtml(task.assignedBy || 'HR Admin')}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;">
            <span class="chip ${statusClass}">${escapeHtml(task.status)}</span>
            <span class="chip ${priorityClass}">${escapeHtml(task.priority)}</span>
          </div>
        </div>
        <div class="btn-row">
          <button class="btn btn-gold-soft btn-sm" style="flex:1;" data-edit-task="${escapeHtml(task.id)}">Edit / Reassign</button>
          <button class="btn btn-danger-soft btn-sm" data-delete-task="${escapeHtml(task.id)}">Delete</button>
        </div>
      </article>`;
    }).join('') : '<div class="card"><p class="card-sub">No tasks match this filter.</p></div>';
  }

  function openAssignTaskModal(task = null) {
    const today = getLocalDateKey();
    openModal(task ? `Edit Task • ${task.title}` : 'Assign New Task', `
      <form id="taskForm">
        <div class="field"><label>Task Title</label><input id="taskTitle" value="${escapeHtml(task?.title || '')}" placeholder="e.g. Submit weekly report" required></div>
        <div class="field"><label>Description / Duty</label><textarea id="taskDescription" rows="3" placeholder="Describe the work required" required>${escapeHtml(task?.description || '')}</textarea></div>
        <div class="field-grid">
          <div class="field"><label>Assign to Employee</label>
            <select id="taskEmployee">${state.employees.map((employee) => `<option value="${escapeHtml(employee.id)}" ${(task?.empId || state.activeEmpId) === employee.id ? 'selected' : ''}>${escapeHtml(employee.name)} (${escapeHtml(employee.id)})</option>`).join('')}</select>
          </div>
          <div class="field"><label>Due Date</label><input type="date" id="taskDueDate" value="${escapeHtml(task?.dueDate || today)}" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Priority</label><select id="taskPriority">
            ${['Low', 'Medium', 'High'].map((priority) => `<option ${task?.priority === priority ? 'selected' : ''}>${priority}</option>`).join('')}
          </select></div>
          <div class="field"><label>Status</label><select id="taskStatus">
            ${['Pending', 'In Progress', 'Completed'].map((status) => `<option ${task?.status === status ? 'selected' : ''}>${status}</option>`).join('')}
          </select></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${task ? 'Save Task Changes' : 'Assign Task'}</button>
      </form>
    `, (body) => {
      body.querySelector('#taskForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (state.activeRole !== 'admin') {
          closeModal();
          showToast('Only HR Admin can assign tasks');
          return;
        }
        const empId = body.querySelector('#taskEmployee').value;
        const emp = state.employees.find((employee) => employee.id === empId);
        if (task) {
          const assigneeChanged = task.empId !== body.querySelector('#taskEmployee').value;
          task.empId = empId;
          task.title = body.querySelector('#taskTitle').value.trim();
          task.description = body.querySelector('#taskDescription').value.trim();
          task.dueDate = body.querySelector('#taskDueDate').value;
          task.priority = body.querySelector('#taskPriority').value;
          task.status = body.querySelector('#taskStatus').value;
          if (assigneeChanged) task.isNew = true;
          addAudit('Task Updated', `${task.title} • ${emp?.name || empId}`);
          showToast('Task updated');
        } else {
          state.tasks.unshift({
            id: 'TASK-' + String(Date.now()).slice(-6),
            empId,
            title: body.querySelector('#taskTitle').value.trim(),
            description: body.querySelector('#taskDescription').value.trim(),
            dueDate: body.querySelector('#taskDueDate').value,
            priority: body.querySelector('#taskPriority').value,
            status: body.querySelector('#taskStatus').value,
            assignedBy: 'HR Admin',
            createdAt: new Date().toISOString().slice(0, 10),
            isNew: true
          });
          pushNotification('New Task Assigned', `${emp?.name || 'Employee'} has a new duty: ${body.querySelector('#taskTitle').value.trim()}`);
          addAudit('Task Assigned', `${body.querySelector('#taskTitle').value.trim()} • ${emp?.name || empId}`);
          showToast('Task assigned');
        }
        saveState();
        renderTasks();
        closeModal();
      });
    });
  }

  /* ========================================== */
  /* 3. LEAVE GRANT & APPROVALS                 */
  /* ========================================== */
  function renderLeaves() {
    const pending = state.leaveRequests.filter((r) => r.status === 'Pending').length;
    const approved = state.leaveRequests.filter((r) => r.status === 'Approved').length;
    const rejected = state.leaveRequests.filter((r) => r.status === 'Rejected').length;
    $('admLeaveKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Pending</span><strong class="kpi-value">${pending}</strong><span class="kpi-note">Action needed</span></div>
      <div class="kpi-card"><span class="kpi-label">Granted</span><strong class="kpi-value">${approved}</strong><span class="kpi-note">Approved</span></div>
      <div class="kpi-card"><span class="kpi-label">Declined</span><strong class="kpi-value">${rejected}</strong><span class="kpi-note">Rejected</span></div>
    `;

    const list = state.leaveRequests.filter((r) => activeLeaveFilter === 'all' || r.status === activeLeaveFilter);
    $('admLeaveQueue').innerHTML = list.length ? list.map((r) => {
      const emp = state.employees.find((e) => e.id === r.empId);
      const bal = emp ? getLeaveBalanceSummary(emp, r.type) : { remaining: 0, taken: 0, pending: 0 };
      const cls = r.status === 'Approved' ? 'chip-green' : r.status === 'Pending' ? 'chip-amber' : 'chip-red';
      const dates = r.from === r.to ? r.from : `${r.from} → ${r.to}`;
      return `<article class="list-card col-card">
        <div class="list-card-top">
          <div class="member-avatar">${initials(r.empName)}</div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(r.empName)} • ${escapeHtml(r.type)} (${r.days}d)</div>
            <div class="list-card-sub">${escapeHtml(dates)} • ${escapeHtml(r.dept)}</div>
            <div class="list-card-meta">${escapeHtml(r.reason)}</div>
            <div class="list-card-meta">${escapeHtml(r.type)} balance: <strong>${bal.remaining} remaining</strong> • ${bal.taken} taken • ${bal.pending} pending</div>
            ${r.adminNote ? `<div class="list-card-meta"><strong>HR Remark:</strong> ${escapeHtml(r.adminNote)}</div>` : ''}
          </div>
          <span class="chip ${cls}">${escapeHtml(r.status)}</span>
        </div>
        ${r.status === 'Pending' ? `
          <div class="btn-row">
            <button class="btn btn-success btn-sm" style="flex:1;" data-lv-approve="${escapeHtml(r.id)}">✓ Grant Leave</button>
            <button class="btn btn-danger-soft btn-sm" style="flex:1;" data-lv-reject="${escapeHtml(r.id)}">✕ Decline</button>
          </div>` : ''}
      </article>`;
    }).join('') : '<div class="card"><p class="card-sub">No leave requests match this filter.</p></div>';
  }

  /* ========================================== */
  /* 4. ATTENDANCE CHECK & MUSTER ROLL          */
  /* ========================================== */
  function renderAttendanceMuster() {
    const dateKey = $('admAttDate').value || getLocalDateKey();
    $('admAttDate').value = dateKey;
    const muster = ensureMusterDate(dateKey);
    const counts = getMusterCounts(dateKey);
    const attendanceEmployees = state.employees.filter((employee) => employee.status !== 'Inactive');
    const tot = Math.max(1, attendanceEmployees.length);

    $('admAttStackedBar').innerHTML = [
      { key: 'Present', cls: 'sb-present' },
      { key: 'Remote', cls: 'sb-wfh' },
      { key: 'Late', cls: 'sb-late' },
      { key: 'On Leave', cls: 'sb-leave' },
      { key: 'Absent', cls: 'sb-absent' }
    ].filter((s) => counts[s.key] > 0)
      .map((s) => `<div class="sb-seg ${s.cls}" style="width:${(counts[s.key] / tot) * 100}%"></div>`).join('');

       $('admAttSummaryText').innerHTML = `
      <span><i class="dot" style="background:var(--green)"></i> Present ${counts.Present}</span>
      <span><i class="dot" style="background:var(--blue)"></i> Remote ${counts.Remote}</span>
      <span><i class="dot" style="background:#d98218"></i> Late ${counts.Late}</span>
      <span><i class="dot" style="background:#7c5cc4"></i> Leave ${counts['On Leave']}</span>
      <span><i class="dot" style="background:var(--red)"></i> Absent ${counts.Absent}</span>
    `;

    const sf = $('admAttStatusFilter').value;
    const rows = attendanceEmployees.filter((e) => sf === 'all' || (muster[e.id]?.status || 'Absent') === sf);
    const statusOpts = [
      { label: 'Present', cls: 'present' },
      { label: 'Remote', cls: 'remote' },
      { label: 'Late', cls: 'late' },
      { label: 'On Leave', cls: 'leave' },
      { label: 'Absent', cls: 'absent' }
    ];

    $('admAttendanceRoster').innerHTML = rows.length ? rows.map((e) => {
      const rec = muster[e.id] || { status: 'Absent', inTime: '--', note: 'No attendance recorded' };
      return `<article class="list-card col-card">
        <div class="list-card-top">
          <div class="member-avatar">${initials(e.name)}</div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(e.name)}</div>
            <div class="list-card-sub">${escapeHtml(e.dept)} • Punch: ${escapeHtml(rec.inTime)}</div>
            <div class="list-card-meta">${escapeHtml(rec.note || '')}</div>
          </div>
          <span class="chip chip-gold">${escapeHtml(rec.status)}</span>
        </div>
        <div class="inline-status-pills">
          ${statusOpts.map((o) => `<button class="st-mini-btn ${o.cls} ${rec.status === o.label ? 'active' : ''}" data-set-att="${escapeHtml(e.id)}" data-att-val="${o.label}">${o.label}</button>`).join('')}
        </div>
      </article>`;
    }).join('') : '<div class="card"><p class="card-sub">No staff with this status on selected date.</p></div>';
  }

   /* ========================================== */
  /* 5. PAYROLL & PAYSLIP ISSUE ENGINE          */
  /* ========================================== */
  function renderPayrollAdmin() {
    const monthLabel = $('admPayMonth').value || 'December 2026';
    const stats = getMonthlyPayrollStats(monthLabel);
    const pct = stats.total ? Math.round((stats.issued / stats.total) * 100) : 0;

    $('admPayTotalNet').textContent = formatINR(stats.totalNet);
    $('admPayProgressMeta').textContent = `${stats.issued} of ${stats.total} payslips issued (${pct}%)`;
    $('admPayProgressBar').style.width = `${pct}%`;
    const payrollEmployees = state.employees.filter((employee) => employee.status !== 'Inactive');
    $('admPayCount').textContent = `${payrollEmployees.length} staff`;

    $('admPayrollList').innerHTML = payrollEmployees.map((e) => {
      const slip = state.issuedPayslips.find((s) => s.empId === e.id && s.month === monthLabel);
      const calc = calcNetForEmp(e);
      const net = slip ? slip.net : calc.net;
      return `<article class="list-card col-card">
        <div class="list-card-top">
          <div class="member-avatar">${initials(e.name)}</div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(e.name)}</div>
            <div class="list-card-sub">${escapeHtml(e.role)} • <span class="mono" style="font-size:10.5px;">${escapeHtml(e.id)}</span></div>
            <div class="list-card-meta">${slip ? `<span class="mono">${escapeHtml(slip.slipId)}</span> • Issued ${escapeHtml(slip.paidOn)}` : `Gross ${formatINR(calc.gross)} − Ded ${formatINR(calc.deductions)}`}</div>
          </div>
          <div style="text-align:right;">
            <strong style="font-size:14px;display:block;font-variant-numeric:tabular-nums;">${formatINR(net)}</strong>
            <span class="chip ${slip ? 'chip-green' : 'chip-amber'}" style="margin-top:4px;">${slip ? 'Issued' : 'Pending'}</span>
          </div>
        </div>
        <div class="btn-row">
          ${slip
            ? `<button class="btn btn-success btn-sm" style="flex:1;" data-open-slip="${escapeHtml(slip.slipId)}">View / Print Slip</button>`
            : `<button class="btn btn-primary btn-sm" style="flex:1;" data-issue-emp="${escapeHtml(e.id)}">Issue Payslip</button>`}
          <button class="btn btn-gold-soft btn-sm" data-edit-emp="${escapeHtml(e.id)}">Adjust Pay</button>
        </div>
      </article>`;
    }).join('');
  }

  async function issuePayslipForEmployee(empId, monthLabel, bonus = 0) {
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) throw new Error('Employee not found.');
    const existing = state.issuedPayslips.find((s) => s.empId === empId && s.month === monthLabel);
    if (existing) return existing;
    const { payslip } = await API.post('/api/payroll/issue', {
      employeeCode: empId,
      periodLabel: monthLabel,
      bonus: Number(bonus || 0)
    });
    await refreshCoreData();
    addAudit('Payslip Issued', `${emp.name} • ${monthLabel} (${formatINR(payslip.net)})`);
    saveState();
    renderAll();
    showToast(`Issued ${payslip.slipId} for ${emp.name}`);
    return payslip;
  }

  /* ========================================== */
  /* ADMIN MODALS                               */
  /* ========================================== */
  function openAddCandidateModal() {
    openModal('Add Hiring Candidate', `
      <form id="candForm">
        <div class="field"><label>Candidate Name</label><input id="cnName" placeholder="e.g. Riya Verma" required></div>
        <div class="field-grid">
          <div class="field"><label>Target Role</label><input id="cnRole" placeholder="e.g. Frontend Dev" required></div>
          <div class="field"><label>Department</label>
            <select id="cnDept"><option>Engineering</option><option>Design</option><option>People Ops</option><option>Finance</option><option>Sales</option></select>
          </div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Experience</label><input id="cnExp" value="3 yrs" required></div>
          <div class="field"><label>Expected Net (₹/mo)</label><input type="number" id="cnPay" value="60000" min="10000" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Email</label><input type="email" id="cnEmail" placeholder="candidate@mail.com" required></div>
          <div class="field"><label>Source</label><select id="cnSource"><option>LinkedIn</option><option>Referral</option><option>Careers</option><option>Portal</option></select></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Add to Pipeline</button>
      </form>
    `, (body) => {
      body.querySelector('#candForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const c = {
          id: 'CND-' + String(Date.now()).slice(-3),
          name: body.querySelector('#cnName').value.trim(),
          role: body.querySelector('#cnRole').value.trim(),
          dept: body.querySelector('#cnDept').value,
          exp: body.querySelector('#cnExp').value.trim(),
          expectedNet: Number(body.querySelector('#cnPay').value),
          email: body.querySelector('#cnEmail').value.trim(),
          source: body.querySelector('#cnSource').value,
          stage: 'Applied',
          appliedOn: new Date().toISOString().slice(0, 10)
        };
        state.candidates.unshift(c);
        addAudit('Candidate Added', `${c.name} applied for ${c.role}`);
        saveState();
        renderRecruit();
        renderOverview();
        closeModal();
        showToast(`${c.name} added to pipeline`);
      });
    });
  }

  function openRecruitEmployeeModal(prefill = null, registrationRequestId = null) {
    const isRegistrationRequest = registrationRequestId !== null;
    const expectedNet = Number(prefill?.expectedNet) || 0;
    openModal(isRegistrationRequest ? 'Approve Employee Registration' : prefill ? `Onboard ${prefill.name}` : 'Recruit New Employee', `
      <form id="empRecruitForm">
        <div class="field"><label>Full Name</label><input id="reName" value="${escapeHtml(prefill?.name || '')}" placeholder="Full name" required></div>
        <div class="field"><label>Work Email</label><input type="email" id="reEmail" value="${escapeHtml(prefill?.email || '')}" placeholder="name@avenhr.app" ${isRegistrationRequest ? 'readonly' : ''} required></div>
        <div class="field-grid">
          <div class="field"><label>Designation</label><input id="reRole" value="${escapeHtml(prefill?.role || '')}" placeholder="Role" required></div>
          <div class="field"><label>Department</label>
            <select id="reDept">
              ${isRegistrationRequest ? '<option value="" disabled selected>Select department</option>' : ''}
              ${['Engineering', 'Design', 'People Ops', 'Finance', 'Sales'].map((d) => `<option value="${escapeHtml(d)}" ${!isRegistrationRequest && prefill?.dept === d ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Work Mode</label><select id="reMode"><option>Hybrid</option><option>HQ Office</option><option>Remote</option></select></div>
          <div class="field"><label>Status</label><select id="reStatus"><option>Active</option><option>Probation</option></select></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Basic Monthly (₹)</label><input type="number" id="reBase" value="${isRegistrationRequest ? 0 : prefill ? Math.round(expectedNet * 0.56) : 38000}" required></div>
          <div class="field"><label>HRA (₹)</label><input type="number" id="reHra" value="${isRegistrationRequest ? 0 : prefill ? Math.round(expectedNet * 0.28) : 17000}" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Allowance (₹)</label><input type="number" id="reAllow" value="${isRegistrationRequest ? 0 : prefill ? Math.round(expectedNet * 0.20) : 11000}" required></div>
          <div class="field"><label>PF + Tax Ded. (₹)</label><input type="number" id="reDed" value="${isRegistrationRequest ? 0 : prefill ? Math.round(expectedNet * 0.14) : 7500}" required></div>
        </div>
        <p class="card-sub">${isRegistrationRequest
          ? 'Review the employee profile and compensation. This employee has verified their email and will receive access after approval.'
          : 'The employee will receive a secure email link to create their password.'}</p>
        <button type="submit" class="btn btn-primary btn-block">${isRegistrationRequest ? 'Approve & Onboard' : prefill ? 'Complete Hire & Onboard' : 'Recruit & Add to Payroll'}</button>
      </form>
      `, (body) => {
      body.querySelector('#empRecruitForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const ded = Number(body.querySelector('#reDed').value);
        const employeeInput = {
          fullName: body.querySelector('#reName').value.trim(),
          email: body.querySelector('#reEmail').value.trim(),
          jobTitle: body.querySelector('#reRole').value.trim(),
          department: body.querySelector('#reDept').value,
          workMode: body.querySelector('#reMode').value,
          status: body.querySelector('#reStatus').value,
          manager: '',
          joinDate: new Date().toISOString().slice(0, 10),
          baseMonthly: Number(body.querySelector('#reBase').value),
          hra: Number(body.querySelector('#reHra').value),
          allowance: Number(body.querySelector('#reAllow').value),
          pf: Math.round(ded * 0.45),
          tax: Math.round(ded * 0.55),
          leave: { Annual: 18, Sick: 8, Casual: 6 },
          ...(isRegistrationRequest ? { registrationRequestId } : {})
        };
        const submitButton = body.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        try {
          const { employee } = await API.post('/api/employees', employeeInput);
          if (prefill) state.candidates = state.candidates.filter((candidate) => candidate.id !== prefill.id);
          addAudit(
            isRegistrationRequest ? 'Employee Registration Approved' : 'Employee Onboarded',
            `${employee.name} (${employee.id}) • ${employee.role}`
          );
          saveState();
          await refreshCoreData();
          renderAll();
          closeModal();
          showToast(`${employee.name} onboarded as ${employee.id}`);
          if (isRegistrationRequest) {
            refreshRegistrationRequests().catch((error) => showToast(error.message));
          }
        } catch (error) {
          if (error.code === 'EMPLOYEE_CREATED_EMAIL_FAILED') {
            if (prefill) state.candidates = state.candidates.filter((candidate) => candidate.id !== prefill.id);
            saveState();
            try {
              await refreshCoreData();
              renderAll();
              closeModal();
            } catch (refreshError) {
              showToast(`${error.message} ${refreshError.message}`);
              return;
            }
          }
          showToast(error.message);
        } finally {
          submitButton.disabled = false;
        }
      });
    });
  }

  function openEditEmployeeModal(empId) {
    if (state.activeRole !== 'admin') {
      showToast('Only HR Admin can edit employee profiles');
      return;
    }
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) return;
    const annualBalance = getLeaveBalanceSummary(emp, 'Annual');
    const sickBalance = getLeaveBalanceSummary(emp, 'Sick');
    const casualBalance = getLeaveBalanceSummary(emp, 'Casual');
    openModal(`Manage • ${emp.name}`, `
      <form id="editEmpForm">
        <div class="field-grid">
          <div class="field"><label>Employee ID</label><input value="${escapeHtml(emp.id)}" readonly></div>
          <div class="field"><label>Full Name</label><input id="eeName" value="${escapeHtml(emp.name)}" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Work Email</label><input type="email" id="eeEmail" value="${escapeHtml(emp.email)}" required></div>
          <div class="field"><label>Personal Email</label><input type="email" id="eePersonalEmail" value="${escapeHtml(emp.personalEmail || '')}" placeholder="name@example.com"></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Contact Number</label><input type="tel" id="eePhone" value="${escapeHtml(emp.phone || '')}" placeholder="+91 98765 43210"></div>
          <div class="field"><label>Company Name</label><input id="eeCompany" value="${escapeHtml(emp.companyName || 'AvenHR Technologies')}" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Role</label><input id="eeRole" value="${escapeHtml(emp.role)}" required></div>
          <div class="field"><label>Department</label><input id="eeDept" value="${escapeHtml(emp.dept)}" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Reporting Manager</label><input id="eeManager" value="${escapeHtml(emp.manager || '')}" placeholder="Manager name"></div>
          <div class="field"><label>Work Mode</label>
            <select id="eeMode">
              <option ${emp.mode === 'Hybrid' ? 'selected' : ''}>Hybrid</option>
              <option ${emp.mode === 'HQ Office' ? 'selected' : ''}>HQ Office</option>
              <option ${emp.mode === 'Remote' ? 'selected' : ''}>Remote</option>
            </select>
          </div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Status</label>
            <select id="eeStatus">
              ${['Active', 'Probation', 'On Leave', 'Inactive'].map((s) => `<option ${emp.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Join Date</label><input type="date" id="eeJoinDate" value="${escapeHtml(emp.joinDate || '')}"></div>
        </div>
        <div class="field"><label>Contact Address</label><textarea id="eeAddress" rows="3" placeholder="House, street, city, state">${escapeHtml(emp.address || '')}</textarea></div>
        <div class="section-head"><h3>Payroll Details</h3></div>
        <div class="field-grid">
          <div class="field"><label>Basic Pay (₹)</label><input type="number" id="eeBase" value="${emp.baseMonthly}" required></div>
          <div class="field"><label>HRA (₹)</label><input type="number" id="eeHra" value="${emp.hra}" required></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Allowance (₹)</label><input type="number" id="eeAllow" value="${emp.allowance}" required></div>
          <div class="field"><label>PF (₹)</label><input type="number" id="eePf" value="${emp.pf ?? 0}" required></div>
        </div>
        <div class="field"><label>Income Tax (₹)</label><input type="number" id="eeTax" value="${emp.tax}" required></div>
        <div class="section-head"><h3>Leave Balances</h3></div>
        <div class="field-grid">
          <div class="field"><label>Annual Leave Remaining</label><input type="number" id="eeAnnualLeave" value="${emp.leave?.Annual ?? 0}" min="0" step="1" required><p class="card-sub">Taken ${annualBalance.taken} • Pending ${annualBalance.pending}</p></div>
          <div class="field"><label>Sick Leave Remaining</label><input type="number" id="eeSickLeave" value="${emp.leave?.Sick ?? 0}" min="0" step="1" required><p class="card-sub">Taken ${sickBalance.taken} • Pending ${sickBalance.pending}</p></div>
        </div>
        <div class="field"><label>Casual Leave Remaining</label><input type="number" id="eeCasualLeave" value="${emp.leave?.Casual ?? 0}" min="0" step="1" required><p class="card-sub">Taken ${casualBalance.taken} • Pending ${casualBalance.pending}</p></div>
        <p class="card-sub">HR can directly edit remaining balances here or use Direct Leave Grant to add/subtract days. Pending requests reduce how many days employees can request.</p>
        <div class="section-head"><h3>Profile Photo</h3></div>
        <div class="field">
          <label for="eePhoto">Replace photo</label>
          <input type="file" id="eePhoto" accept="image/png,image/jpeg,image/webp">
          ${emp.photoDataUrl ? '<p class="card-sub">A profile photo is currently stored. HR can replace or remove it.</p>' : '<p class="card-sub">No profile photo is stored.</p>'}
        </div>
        ${emp.photoDataUrl ? '<button type="button" class="btn btn-danger-outline btn-block" id="eeRemovePhoto">Remove Profile Photo</button>' : ''}
        <button type="submit" class="btn btn-primary btn-block">Save Employee Record</button>
      </form>
    `, (body) => {
      const removePhotoBtn = body.querySelector('#eeRemovePhoto');
      if (removePhotoBtn) {
        removePhotoBtn.addEventListener('click', async () => {
          removePhotoBtn.disabled = true;
          try {
            await API.put(`/api/employees/${encodeURIComponent(emp.id)}`, { photoDataUrl: null });
            await refreshCoreData();
            renderAll();
            closeModal();
            showToast(`Profile photo removed for ${emp.name}`);
          } catch (error) {
            showToast(error.message);
          } finally {
            removePhotoBtn.disabled = false;
          }
        });
      }

      body.querySelector('#editEmpForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (state.activeRole !== 'admin') {
          closeModal();
          showToast('Only HR Admin can edit employee profiles');
          return;
        }
        const employeeInput = {
          fullName: body.querySelector('#eeName').value.trim(),
          email: body.querySelector('#eeEmail').value.trim(),
          personalEmail: body.querySelector('#eePersonalEmail').value.trim(),
          phone: body.querySelector('#eePhone').value.trim(),
          companyName: body.querySelector('#eeCompany').value.trim(),
          jobTitle: body.querySelector('#eeRole').value.trim(),
          department: body.querySelector('#eeDept').value.trim(),
          manager: body.querySelector('#eeManager').value.trim(),
          workMode: body.querySelector('#eeMode').value,
          status: body.querySelector('#eeStatus').value,
          joinDate: body.querySelector('#eeJoinDate').value || null,
          address: body.querySelector('#eeAddress').value.trim(),
          baseMonthly: Number(body.querySelector('#eeBase').value),
          hra: Number(body.querySelector('#eeHra').value),
          allowance: Number(body.querySelector('#eeAllow').value),
          pf: Number(body.querySelector('#eePf').value),
          tax: Number(body.querySelector('#eeTax').value),
          leave: {
            Annual: Number(body.querySelector('#eeAnnualLeave').value),
            Sick: Number(body.querySelector('#eeSickLeave').value),
            Casual: Number(body.querySelector('#eeCasualLeave').value)
          }
        };
        const photoFile = body.querySelector('#eePhoto')?.files?.[0];
        if (photoFile) {
          try {
            employeeInput.photoDataUrl = await resizeProfilePhoto(photoFile);
          } catch (error) {
            showToast(error.message || 'Could not update profile photo');
            return;
          }
        }
        const submitButton = body.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        try {
          const { employee } = await API.put(`/api/employees/${encodeURIComponent(emp.id)}`, employeeInput);
          addAudit('Employee Updated', `${employee.name} (${employee.id}) • Status: ${employee.status}`);
          saveState();
          await refreshCoreData();
          renderAll();
          closeModal();
          showToast(`${employee.name} record saved`);
        } catch (error) {
          if (error.code === 'EMPLOYEE_FIREBASE_EMAIL_SYNC_FAILED') {
            try {
              await refreshCoreData();
              renderAll();
              closeModal();
            } catch (refreshError) {
              showToast(`${error.message} ${refreshError.message}`);
              return;
            }
          }
          showToast(error.message);
        } finally {
          submitButton.disabled = false;
        }
      });
    });
  }

  function openDirectGrantLeaveModal() {
    const today = getLocalDateKey();
    openModal('Direct Leave Grant', `
      <form id="directLeaveForm">
        <div class="field"><label>Employee</label>
          <select id="dgEmp">${state.employees.map((e) => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name)} (${escapeHtml(e.id)})</option>`).join('')}</select>
        </div>
        <div class="field-grid">
          <div class="field"><label>Action</label><select id="dgAction"><option value="grant">Grant Leave Days (+)</option><option value="approve">Auto-Approve Absence (−)</option></select></div>
          <div class="field"><label>Leave Type</label><select id="dgType"><option>Annual</option><option>Sick</option><option>Casual</option></select></div>
        </div>
        <div class="field-grid">
          <div class="field"><label>Days</label><input type="number" id="dgDays" value="2" min="1" max="30" required></div>
          <div class="field"><label>Date</label><input type="date" id="dgDate" value="${today}" required></div>
        </div>
        <div class="field"><label>HR Reason / Remark</label><input id="dgNote" placeholder="e.g. Comp-off reward / Special grant" required></div>
        <button type="submit" class="btn btn-primary btn-block">Apply Leave Grant</button>
      </form>
    `, (body) => {
      body.querySelector('#directLeaveForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const empId = body.querySelector('#dgEmp').value;
        const emp = state.employees.find((x) => x.id === empId);
        const action = body.querySelector('#dgAction').value;
        const type = body.querySelector('#dgType').value;
        const days = Number(body.querySelector('#dgDays').value);
        const date = body.querySelector('#dgDate').value;
        const note = body.querySelector('#dgNote').value.trim();
        if (!Number.isInteger(days) || days < 1) {
          showToast('Enter a valid number of leave days');
          return;
        }
        const submitButton = body.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        try {
          await API.post('/api/leaves/grants', {
            employeeCode: empId,
            action: action === 'grant' ? 'grant' : 'deduct',
            type,
            days,
            date,
            note
          });
          if (action === 'grant') {
            addAudit('Leave Credited', `${emp.name} +${days} ${type} (${note})`);
            showToast(`Granted +${days} ${type} days to ${emp.name}`);
          } else {
            addAudit('Direct Leave Approved', `${emp.name} • ${type} (${days}d)`);
            showToast(`Approved ${days}d ${type} leave for ${emp.name}`);
          }
          saveState();
          await refreshCoreData();
          renderAll();
          closeModal();
        } catch (error) {
          showToast(error.message);
        } finally {
          submitButton.disabled = false;
        }
      });
    });
  }

  function openLeaveDecisionModal(reqId, decision) {
    const req = state.leaveRequests.find((r) => r.id === reqId);
    if (!req) return;
    openModal(decision === 'Approved' ? 'Grant Leave Request' : 'Decline Leave Request', `
      <div class="payslip-box">
        <h4>${escapeHtml(req.empName)} • ${escapeHtml(req.type)} (${req.days}d)</h4>
        <div class="payslip-line"><span>Dates</span><strong>${escapeHtml(req.from)} → ${escapeHtml(req.to)}</strong></div>
        <div class="payslip-line"><span>Reason</span><span>${escapeHtml(req.reason)}</span></div>
      </div>
      <form id="lvDecideForm">
        <div class="field"><label>HR Remark (shown to employee)</label><input id="ldNote" value="${decision === 'Approved' ? 'Approved. Handover confirmed.' : 'Conflict with project milestone.'}" required></div>
        <button type="submit" class="btn ${decision === 'Approved' ? 'btn-primary' : 'btn-danger-outline'} btn-block">
          ${decision === 'Approved' ? 'Confirm Grant Leave' : 'Confirm Decline'}
        </button>
      </form>
    `, (body) => {
      body.querySelector('#lvDecideForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const note = body.querySelector('#ldNote').value.trim();
        const emp = state.employees.find((x) => x.id === req.empId);
        const submitButton = body.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        try {
          await API.patch(`/api/leaves/${encodeURIComponent(req.id)}/decision`, {
            status: decision,
            adminNote: note
          });
          addAudit(`Leave ${decision}`, `${req.empName} • ${req.type} (${req.days}d)`);
          saveState();
          await refreshCoreData();
          renderAll();
          closeModal();
          showToast(`${req.empName}'s leave ${decision.toLowerCase()}`);
        } catch (error) {
          showToast(error.message);
        } finally {
          submitButton.disabled = false;
        }
      });
    });
  }

  function openBroadcastModal() {
    openModal('Publish Announcement', `
      <form id="annForm">
        <div class="field"><label>Title</label><input id="anTitle" placeholder="e.g. Q1 Kickoff & Bonus Update" required></div>
        <div class="field"><label>Category</label><select id="anTag"><option>Company</option><option>Policy</option><option>Benefits</option><option>Urgent</option></select></div>
        <div class="field"><label>Message</label><textarea id="anBody" rows="3" placeholder="Message visible to all employees..." required></textarea></div>
        <button type="submit" class="btn btn-primary btn-block">Broadcast to Employee Portal</button>
      </form>
    `, (body) => {
      body.querySelector('#annForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const a = {
          id: 'AN-' + Date.now(),
          title: body.querySelector('#anTitle').value.trim(),
          tag: body.querySelector('#anTag').value,
          body: body.querySelector('#anBody').value.trim(),
          date: 'Just now'
        };
        state.announcements.unshift(a);
        pushNotification(`Announcement: ${a.title}`, a.body);
        addAudit('Announcement Published', `${a.title} [${a.tag}]`);
        saveState();
        renderOverview();
        closeModal();
        showToast('Live on Employee Home feed');
      });
    });
  }

   function openHolidayManagerModal() {
    const draw = () => `
      <div class="card-list" style="margin-bottom:14px;">
        ${state.holidays.map((h) => `
          <div class="payslip-box" style="margin-bottom:0;display:flex;justify-content:space-between;align-items:center;">
            <div><strong>${escapeHtml(h.name)}</strong><div class="card-sub">${escapeHtml(h.date)} • ${escapeHtml(h.type)}</div></div>
            <button class="cancel-link" data-del-hol="${escapeHtml(h.id)}">Remove</button>
          </div>
        `).join('')}
      </div>
      <form id="holForm">
        <div class="field"><label>Holiday Name</label><input id="hlName" placeholder="e.g. Holi Festival" required></div>
        <div class="field-grid">
          <div class="field"><label>Date Text</label><input id="hlDate" placeholder="Tue, 10 Mar 2027" required></div>
          <div class="field"><label>Type</label><select id="hlType"><option>Public</option><option>National</option><option>Optional</option></select></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Add Holiday</button>
      </form>
    `;
    const mount = (body) => {
      body.querySelector('#holForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const h = {
          id: 'HL-' + Date.now(),
          name: body.querySelector('#hlName').value.trim(),
          date: body.querySelector('#hlDate').value.trim(),
          type: body.querySelector('#hlType').value
        };
        state.holidays.push(h);
        addAudit('Holiday Added', `${h.name} (${h.date})`);
        saveState();
        body.innerHTML = draw();
        mount(body);
        showToast('Holiday added');
      });
      body.querySelectorAll('[data-del-hol]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.holidays = state.holidays.filter((x) => x.id !== btn.dataset.delHol);
          saveState();
          body.innerHTML = draw();
          mount(body);
          showToast('Holiday removed');
        });
      });
    };
       openModal('Holiday Calendar Manager', draw(), mount);
  }

  function openQuickIssueSlipModal() {
    const monthLabel = $('admPayMonth').value || 'December 2026';
    openModal('Issue Employee Payslip', `
      <form id="qSlipForm">
        <div class="field"><label>Employee</label>
          <select id="qsEmp">${state.employees.map((e) => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name)} (${escapeHtml(e.id)})</option>`).join('')}</select>
        </div>
        <div class="field-grid">
          <div class="field"><label>Payroll Month</label>
            <select id="qsMonth">
              <option ${monthLabel === 'December 2026' ? 'selected' : ''}>December 2026</option>
              <option ${monthLabel === 'November 2026' ? 'selected' : ''}>November 2026</option>
              <option ${monthLabel === 'October 2026' ? 'selected' : ''}>October 2026</option>
            </select>
          </div>
          <div class="field"><label>One-time Bonus (₹)</label><input type="number" id="qsBonus" value="0" min="0"></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Generate &amp; Issue Slip</button>
      </form>
    `, (body) => {
      body.querySelector('#qSlipForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitButton = body.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        try {
          const slip = await issuePayslipForEmployee(
            body.querySelector('#qsEmp').value,
            body.querySelector('#qsMonth').value,
            Number(body.querySelector('#qsBonus').value || 0)
          );
          closeModal();
          if (slip) setTimeout(() => openPayslipViewer(slip), 160);
        } catch (error) {
          showToast(error.message);
        } finally {
          submitButton.disabled = false;
        }
      });
    });
  }

   function renderAll() {
    renderOverview();
    renderRecruit();
     renderProfiles();
    renderTasks();
    renderLeaves();
    renderAttendanceMuster();
    renderPayrollAdmin();
    updateAdminBadges();
  }

  /* ========================================== */
  /* EVENTS                                     */
  /* ========================================== */
  function bindEvents() {
    // Segmented control: Pipeline vs Roster
    document.querySelectorAll('#recruitSegControl .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#recruitSegControl .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const isPipe = btn.dataset.seg === 'pipeline';
        $('pane-pipeline').classList.toggle('hidden', !isPipe);
        $('pane-roster').classList.toggle('hidden', isPipe);
      });
    });

    // Quick Admin Tool tiles
    document.querySelectorAll('.quick-tile[data-admin-action]').forEach((tile) => {
      tile.addEventListener('click', () => {
        const a = tile.dataset.adminAction;
        if (a === 'manage-tasks') switchTab('admin-tasks');
        if (a === 'manage-profiles') switchTab('admin-profiles');
        if (a === 'recruit-emp') openRecruitEmployeeModal();
        if (a === 'grant-leave') openDirectGrantLeaveModal();
        if (a === 'issue-slip') openQuickIssueSlipModal();
        if (a === 'broadcast') openBroadcastModal();
      });
    });

    $('btnAddCandidate').addEventListener('click', openAddCandidateModal);
    $('btnDirectRecruit').addEventListener('click', () => openRecruitEmployeeModal());
    $('btnRosterAddStaff').addEventListener('click', () => openRecruitEmployeeModal());
    $('btnProfileRecruitStaff').addEventListener('click', () => openRecruitEmployeeModal());
    $('btnRefreshRegistrationRequests').addEventListener('click', () => {
      refreshRegistrationRequests().catch((error) => showToast(error.message));
    });
    $('btnAssignTask').addEventListener('click', () => openAssignTaskModal());
    $('btnAdminDirectGrant').addEventListener('click', openDirectGrantLeaveModal);
    $('btnAdmManageHolidays').addEventListener('click', openHolidayManagerModal);

    $('btnAdmFullAudit').addEventListener('click', () => {
      openModal('Full HR Audit Trail', state.auditLog.map((a) => `
        <div class="list-card" style="margin-bottom:8px;">
          <div class="audit-dot"></div>
          <div class="list-card-main">
            <div class="list-card-title">${escapeHtml(a.action)}</div>
            <div class="list-card-sub">${escapeHtml(a.detail)}</div>
            <div class="list-card-meta">${escapeHtml(a.time)} • ${escapeHtml(a.actor)}</div>
          </div>
        </div>
      `).join(''));
    });

    $('btnAdmExportPack').addEventListener('click', () => {
      downloadFile('AvenHR-snapshot.json', JSON.stringify({
        exportedAt: new Date().toISOString(),
        employees: state.employees,
        candidates: state.candidates,
        leaveRequests: state.leaveRequests,
        tasks: state.tasks,
        issuedPayslips: state.issuedPayslips,
        auditLog: state.auditLog
      }, null, 2), 'application/json');
      showToast('HR Snapshot JSON exported');
    });

        $('btnExportAttCsv').addEventListener('click', () => {
      const dateKey = $('admAttDate').value || getLocalDateKey();
      const muster = ensureMusterDate(dateKey);
      const rows = ['Employee ID,Name,Department,Date,Status,Check-In,Note'];
      state.employees.forEach((e) => {
        const r = muster[e.id] || {};
        rows.push(`${e.id},"${e.name}","${e.dept}",${dateKey},${r.status || 'Absent'},"${r.inTime || '--'}","${r.note || ''}"`);
      });
      downloadFile(`AvenHR-Muster-${dateKey}.csv`, rows.join('\n'), 'text/csv');
      showToast('Attendance CSV exported');
    });

    $('btnExportPayCsv').addEventListener('click', () => {
      const monthLabel = $('admPayMonth').value || 'December 2026';
      const rows = ['Employee ID,Name,Department,Month,Status,Gross,Deductions,Net Payable'];
      state.employees.filter((employee) => employee.status !== 'Inactive').forEach((e) => {
        const slip = state.issuedPayslips.find((s) => s.empId === e.id && s.month === monthLabel);
        const calc = slip || calcNetForEmp(e);
        rows.push(`${e.id},"${e.name}","${e.dept}","${monthLabel}",${slip ? 'Issued' : 'Pending'},${calc.gross},${calc.deductions},${calc.net}`);
      });
      downloadFile(`AvenHR-Payroll-${monthLabel.replace(/\s+/g, '-')}.csv`, rows.join('\n'), 'text/csv');
      showToast('Payroll CSV exported');
    });

    $('btnIssueAllSlips').addEventListener('click', async () => {
      const monthLabel = $('admPayMonth').value || 'December 2026';
      const button = $('btnIssueAllSlips');
      button.disabled = true;
      try {
        const result = await API.post('/api/payroll/issue-bulk', { periodLabel: monthLabel });
        if (result.issued > 0) {
          addAudit('Bulk Payroll Issued', `${result.issued} payslip(s) issued for ${monthLabel}`);
          saveState();
        }
        await refreshCoreData();
        renderAll();
        showToast(result.issued > 0
          ? `Issued ${result.issued} payslip${result.issued > 1 ? 's' : ''} for ${monthLabel}`
          : `All ${monthLabel} slips already issued`);
      } catch (error) {
        showToast(error.message);
      } finally {
        button.disabled = false;
      }
    });

    $('candStageFilter').addEventListener('change', renderRecruit);
    $('rosterSearch').addEventListener('input', renderRecruit);
    $('rosterDeptFilter').addEventListener('change', renderRecruit);
    $('profileSearch').addEventListener('input', renderProfiles);
    $('profileDeptFilter').addEventListener('change', renderProfiles);
    $('adminTaskFilter').addEventListener('change', renderTasks);
    $('admAttDate').addEventListener('change', async () => {
      const dateKey = $('admAttDate').value;
      try {
        const { attendance } = await API.get(`/api/attendance?date=${encodeURIComponent(dateKey)}`);
        state.muster[dateKey] = {};
        attendance.forEach((record) => {
          state.muster[dateKey][record.employeeId] = {
            id: record.id,
            status: record.status,
            inTime: record.inTime,
            note: record.note
          };
        });
        renderAttendanceMuster();
      } catch (error) {
        showToast(error.message);
      }
    });
    $('admAttStatusFilter').addEventListener('change', renderAttendanceMuster);
    $('admPayMonth').addEventListener('change', renderPayrollAdmin);

    document.querySelectorAll('#admLeaveFilterPills .fpill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('#admLeaveFilterPills .fpill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        activeLeaveFilter = pill.dataset.lf;
        renderLeaves();
      });
    });

    // Delegated admin actions
    document.addEventListener('click', async (e) => {
      const gotoBtn = e.target.closest('[data-goto-tab]');
      if (gotoBtn) switchTab(gotoBtn.dataset.gotoTab);
      const recruitmentTab = e.target.closest(
        '[data-tab="admin-recruit"], [data-admin-tab="admin-recruit"], [data-goto-tab="admin-recruit"]'
      );
      if (recruitmentTab) refreshRegistrationRequests().catch((error) => showToast(error.message));

      const registrationApproval = e.target.closest('[data-onboard-registration]');
      if (registrationApproval) {
        const request = employeeRegistrationRequests.find(
          (item) => String(item.id) === registrationApproval.dataset.onboardRegistration
        );
        if (request) openRecruitEmployeeModal(request, request.id);
      }

      const registrationRejection = e.target.closest('[data-reject-registration]');
      if (registrationRejection) {
        if (!window.confirm('Decline this employee registration request?')) return;
        registrationRejection.disabled = true;
        try {
          await API.post(
            `/api/employees/registration-requests/${encodeURIComponent(registrationRejection.dataset.rejectRegistration)}/reject`,
            {}
          );
          const request = employeeRegistrationRequests.find(
            (item) => String(item.id) === registrationRejection.dataset.rejectRegistration
          );
          if (request) {
            addAudit('Employee Registration Declined', `${request.name} • ${request.email}`);
            saveState();
          }
          await refreshRegistrationRequests();
          showToast('Employee registration declined');
        } catch (error) {
          showToast(error.message);
        } finally {
          registrationRejection.disabled = false;
        }
      }

      const advBtn = e.target.closest('[data-adv-cand]');
      if (advBtn) {
        const c = state.candidates.find((x) => x.id === advBtn.dataset.advCand);
        if (c) {
            const idx = STAGES.indexOf(c.stage);
          if (idx >= 0 && idx < STAGES.length - 1) {
            c.stage = STAGES[idx + 1];
            addAudit('Stage Advanced', `${c.name} → ${c.stage}`);
            saveState();
            renderRecruit();
            renderOverview();
            showToast(`${c.name} moved to ${c.stage}`);
          }
        }
      }

      const hireBtn = e.target.closest('[data-hire-cand]');
      if (hireBtn) {
        const c = state.candidates.find((x) => x.id === hireBtn.dataset.hireCand);
        if (c) openRecruitEmployeeModal(c);
      }

      const rejCandBtn = e.target.closest('[data-rej-cand]');
      if (rejCandBtn) {
        const c = state.candidates.find((x) => x.id === rejCandBtn.dataset.rejCand);
        if (c) {
          state.candidates = state.candidates.filter((x) => x.id !== c.id);
          addAudit('Candidate Dropped', `${c.name} removed from pipeline`);
          saveState();
          renderRecruit();
          renderOverview();
          showToast(`${c.name} dropped`);
        }
      }

      const editEmpBtn = e.target.closest('[data-edit-emp]');
      if (editEmpBtn) openEditEmployeeModal(editEmpBtn.dataset.editEmp);

      const editTaskBtn = e.target.closest('[data-edit-task]');
      if (editTaskBtn) {
        const task = state.tasks.find((item) => item.id === editTaskBtn.dataset.editTask);
        if (task) openAssignTaskModal(task);
      }

      const deleteTaskBtn = e.target.closest('[data-delete-task]');
      if (deleteTaskBtn) {
        const task = state.tasks.find((item) => item.id === deleteTaskBtn.dataset.deleteTask);
        if (task) {
          state.tasks = state.tasks.filter((item) => item.id !== task.id);
          addAudit('Task Deleted', `${task.title} • ${task.empId}`);
          saveState();
          renderTasks();
          showToast('Task deleted');
        }
      }

      const quickSlipBtn = e.target.closest('[data-quick-slip]');
      if (quickSlipBtn) {
        try {
          const slip = await issuePayslipForEmployee(quickSlipBtn.dataset.quickSlip, 'December 2026');
          if (slip) openPayslipViewer(slip);
        } catch (error) {
          showToast(error.message);
        }
      }

      const issueBtn = e.target.closest('[data-issue-emp]');
      if (issueBtn) {
        const monthLabel = $('admPayMonth').value || 'December 2026';
        try {
          const slip = await issuePayslipForEmployee(issueBtn.dataset.issueEmp, monthLabel);
          if (slip) openPayslipViewer(slip);
        } catch (error) {
          showToast(error.message);
        }
      }

      const lvApp = e.target.closest('[data-lv-approve]');
      if (lvApp) openLeaveDecisionModal(lvApp.dataset.lvApprove, 'Approved');

      const lvRej = e.target.closest('[data-lv-reject]');
      if (lvRej) openLeaveDecisionModal(lvRej.dataset.lvReject, 'Rejected');

      const attSet = e.target.closest('[data-set-att]');
      if (attSet) {
        const dateKey = $('admAttDate').value || getLocalDateKey();
        const empId = attSet.dataset.setAtt;
        const val = attSet.dataset.attVal;
        const emp = state.employees.find((x) => x.id === empId);
        try {
          await API.put(`/api/attendance/${encodeURIComponent(empId)}/${encodeURIComponent(dateKey)}`, {
            status: val,
            note: `Marked ${val} by HR`
          });
          addAudit('Attendance Updated', `${emp?.name || empId} → ${val} (${dateKey})`);
          saveState();
          await refreshCoreData();
          renderAll();
          showToast(`${emp?.name || empId} marked ${val}`);
        } catch (error) {
          showToast(error.message);
        }
      }
    });
  }

  window.AvenHRAdmin = { renderAll, updateLiveDateContext };
  bindEvents();
  if (state.loggedIn && state.activeRole === 'admin') {
    renderAll();
  }
})();