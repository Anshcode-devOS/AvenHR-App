(() => {
  'use strict';

  const STORAGE_KEY = 'avenhr_demo_data_v1';
  const today = () => {
    const date = new Date();
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const makeTime = (hour, minute) => {
    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  function initialData() {
    const date = today();
    const employees = [
      {
        id: 'EMP-1042',
        name: 'Arjun Rao',
        email: 'arjun.rao@example.test',
        personalEmail: '',
        phone: '+91 98765 43210',
        companyName: 'AvenHR Technologies',
        role: 'Senior Software Engineer',
        dept: 'Engineering',
        mode: 'Hybrid',
        status: 'Active',
        manager: 'Neha Joshi',
        joinDate: '2023-04-10',
        address: 'Bengaluru, Karnataka',
        photoDataUrl: '',
        baseMonthly: 85000,
        hra: 25000,
        allowance: 12000,
        pf: 8500,
        tax: 6500,
        leave: { Annual: 12, Sick: 7, Casual: 5 }
      },
      {
        id: 'EMP-1043',
        name: 'Neha Joshi',
        email: 'neha.joshi@example.test',
        personalEmail: '',
        phone: '+91 98765 12345',
        companyName: 'AvenHR Technologies',
        role: 'HR Generalist',
        dept: 'People Ops',
        mode: 'HQ Office',
        status: 'Active',
        manager: 'HR Admin',
        joinDate: '2022-08-15',
        address: 'Bengaluru, Karnataka',
        photoDataUrl: '',
        baseMonthly: 72000,
        hra: 21000,
        allowance: 9000,
        pf: 7200,
        tax: 5200,
        leave: { Annual: 14, Sick: 6, Casual: 4 }
      },
      {
        id: 'EMP-1044',
        name: 'Dev Patel',
        email: 'dev.patel@example.test',
        personalEmail: '',
        phone: '+91 98765 24680',
        companyName: 'AvenHR Technologies',
        role: 'Product Designer',
        dept: 'Design',
        mode: 'Remote',
        status: 'Active',
        manager: 'Neha Joshi',
        joinDate: '2024-01-08',
        address: 'Pune, Maharashtra',
        photoDataUrl: '',
        baseMonthly: 68000,
        hra: 20000,
        allowance: 8000,
        pf: 6800,
        tax: 4800,
        leave: { Annual: 10, Sick: 8, Casual: 6 }
      }
    ];

    return {
      employees,
      attendance: [
        {
          id: 'ATT-1042',
          employeeId: 'EMP-1042',
          employeeName: 'Arjun Rao',
          date,
          checkInAt: makeTime(9, 30),
          checkOutAt: null,
          status: 'Present',
          mode: 'Mobile App',
          note: 'Demo clock-in'
        },
        {
          id: 'ATT-1043',
          employeeId: 'EMP-1043',
          employeeName: 'Neha Joshi',
          date,
          checkInAt: makeTime(9, 15),
          checkOutAt: null,
          status: 'Present',
          mode: 'HQ Office',
          note: 'Demo attendance'
        },
        {
          id: 'ATT-1044',
          employeeId: 'EMP-1044',
          employeeName: 'Dev Patel',
          date,
          checkInAt: null,
          checkOutAt: null,
          status: 'Remote',
          mode: 'Remote',
          note: 'Demo attendance'
        }
      ],
      leaveRequests: [
        {
          id: 'LR-1',
          empId: 'EMP-1042',
          empName: 'Arjun Rao',
          dept: 'Engineering',
          type: 'Annual',
          from: date,
          to: date,
          days: 1,
          reason: 'Sample leave request for the demo',
          status: 'Pending',
          adminNote: ''
        }
      ],
      payslips: [],
      nextEmployeeNumber: 1045,
      nextLeaveNumber: 2,
      nextAttendanceNumber: 1
    };
  }

  function loadData() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return initialData();
    try {
      const data = JSON.parse(saved);
      if (!data || !Array.isArray(data.employees) || !Array.isArray(data.attendance) ||
          !Array.isArray(data.leaveRequests) || !Array.isArray(data.payslips)) {
        throw new Error('Saved demo data has an unexpected format.');
      }
      return data;
    } catch (error) {
      throw new Error(`Could not load local demo data: ${error.message}`);
    }
  }

  let data = loadData();
  let activeRole = 'employee';
  let activeEmployeeId = 'EMP-1042';

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function copy(value) {
    return structuredClone(value);
  }

  function employeeById(id) {
    return data.employees.find((employee) => employee.id === id);
  }

  function attendanceView(record) {
    const minutes = record.checkInAt && record.checkOutAt
      ? Math.max(0, Math.floor((Date.parse(record.checkOutAt) - Date.parse(record.checkInAt)) / 60000))
      : 0;
    return {
      ...record,
      inTime: record.checkInAt
        ? new Date(record.checkInAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : '--',
      outTime: record.checkOutAt
        ? new Date(record.checkOutAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : '--',
      hours: record.checkOutAt ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m` : ''
    };
  }

  function visibleEmployees() {
    return activeRole === 'admin'
      ? data.employees
      : data.employees.filter((employee) => employee.id === activeEmployeeId);
  }

  function visibleAttendance(params) {
    const from = params.get('date') || params.get('from') || '';
    const to = params.get('date') || params.get('to') || '';
    const employeeCode = params.get('employeeCode');
    return data.attendance
      .filter((record) => activeRole === 'admin' || record.employeeId === activeEmployeeId)
      .filter((record) => !from || record.date >= from)
      .filter((record) => !to || record.date <= to)
      .filter((record) => !employeeCode || record.employeeId === employeeCode)
      .map(attendanceView);
  }

  function visibleLeaves() {
    return data.leaveRequests.filter((request) =>
      activeRole === 'admin' || request.empId === activeEmployeeId
    );
  }

  function visiblePayslips() {
    return data.payslips.filter((slip) =>
      activeRole === 'admin' || slip.empId === activeEmployeeId
    );
  }

  function notFound(path) {
    throw new Error(`This action is not available in the local demo: ${path}`);
  }

  function employeeInput(employee, input) {
    const fields = {
      fullName: 'name',
      email: 'email',
      personalEmail: 'personalEmail',
      phone: 'phone',
      companyName: 'companyName',
      jobTitle: 'role',
      department: 'dept',
      workMode: 'mode',
      status: 'status',
      manager: 'manager',
      joinDate: 'joinDate',
      address: 'address',
      photoDataUrl: 'photoDataUrl',
      baseMonthly: 'baseMonthly',
      hra: 'hra',
      allowance: 'allowance',
      pf: 'pf',
      tax: 'tax'
    };
    Object.entries(fields).forEach(([key, target]) => {
      if (Object.prototype.hasOwnProperty.call(input, key)) employee[target] = input[key];
    });
    if (input.leave) employee.leave = { ...employee.leave, ...input.leave };
    return employee;
  }

  function createPayslip(employee, month, bonus = 0) {
    const period = /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})$/.exec(month);
    if (!period) throw new Error('Choose a valid payroll month, for example “December 2026”.');
    const net = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
    const basic = net(employee.baseMonthly);
    const hra = net(employee.hra);
    const allowance = net(employee.allowance);
    const pf = net(employee.pf);
    const tax = net(employee.tax);
    const safeBonus = net(bonus);
    const gross = net(basic + hra + allowance + safeBonus);
    const deductions = net(pf + tax);
    const digits = employee.id.replace(/\D/g, '').slice(-12) || '0';
    const monthCode = `${period[2]}${String(new Date(`${period[1]} 1, ${period[2]}`).getMonth() + 1).padStart(2, '0')}`;
    return {
      slipId: `SLIP-${monthCode}-${digits}`,
      empId: employee.id,
      empName: employee.name,
      role: employee.role,
      dept: employee.dept,
      month,
      basic,
      hra,
      allowance,
      bonus: safeBonus,
      pf,
      tax,
      gross,
      deductions,
      net: net(gross - deductions),
      paidOn: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    };
  }

  async function get(path) {
    const url = new URL(path, window.location.href);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    if (pathname === '/api/employees') return { employees: copy(visibleEmployees()) };
    if (pathname === '/api/employees/directory') {
      return {
        employees: copy(data.employees.filter((employee) => employee.status !== 'Inactive').map((employee) => ({
          id: employee.id,
          name: employee.name,
          email: employee.email,
          role: employee.role,
          dept: employee.dept,
          status: employee.status
        })))
      };
    }
    if (pathname === '/api/employees/registration-requests') return { registrationRequests: [] };
    if (pathname === '/api/attendance') return { attendance: copy(visibleAttendance(url.searchParams)) };
    if (pathname === '/api/leaves') return { requests: copy(visibleLeaves()) };
    if (pathname === '/api/payroll') return { payslips: copy(visiblePayslips()) };
    return notFound(path);
  }

  async function post(path, body = {}) {
    if (path === '/api/attendance/clock-in' || path === '/api/attendance/clock-out') {
      const employee = employeeById(activeEmployeeId);
      if (!employee || activeRole !== 'employee') throw new Error('Select the Employee demo portal to use the clock.');
      const workDate = body.workDate || today();
      let record = data.attendance.find((item) => item.employeeId === employee.id && item.date === workDate);
      const isClockIn = path.endsWith('clock-in');
      if (!record) {
        record = {
          id: `ATT-${data.nextAttendanceNumber++}`,
          employeeId: employee.id,
          employeeName: employee.name,
          date: workDate,
          checkInAt: null,
          checkOutAt: null,
          status: employee.mode === 'Remote' ? 'Remote' : 'Present',
          mode: employee.mode === 'Remote' ? 'Remote' : 'Mobile App',
          note: ''
        };
        data.attendance.push(record);
      }
      if (isClockIn) {
        if (record.checkInAt && !record.checkOutAt) throw new Error('You are already clocked in.');
        record.checkInAt = new Date().toISOString();
        record.checkOutAt = null;
        record.note = 'Demo clock-in';
      } else {
        if (!record.checkInAt || record.checkOutAt) throw new Error('There is no active clock-in to end.');
        record.checkOutAt = new Date().toISOString();
        record.note = 'Demo clock-out';
      }
      save();
      return { attendance: copy(attendanceView(record)), clockedIn: isClockIn };
    }

    if (path === '/api/leaves') {
      const employee = employeeById(activeEmployeeId);
      if (!employee || activeRole !== 'employee') throw new Error('Select the Employee demo portal to request leave.');
      const days = Math.floor((Date.parse(`${body.to}T00:00:00Z`) - Date.parse(`${body.from}T00:00:00Z`)) / 86400000) + 1;
      const request = {
        id: `LR-${data.nextLeaveNumber++}`,
        empId: employee.id,
        empName: employee.name,
        dept: employee.dept,
        type: body.type,
        from: body.from,
        to: body.to,
        days,
        reason: body.reason,
        status: 'Pending',
        adminNote: ''
      };
      data.leaveRequests.unshift(request);
      save();
      return { request: copy(request) };
    }

    if (path === '/api/employees') {
      if (activeRole !== 'admin') throw new Error('Open the HR Admin demo portal to add employees.');
      const employee = employeeInput({
        id: `EMP-${data.nextEmployeeNumber++}`,
        personalEmail: '',
        phone: '',
        companyName: 'AvenHR Technologies',
        mode: 'Hybrid',
        status: 'Active',
        manager: '',
        joinDate: today(),
        address: '',
        photoDataUrl: '',
        leave: { Annual: 0, Sick: 0, Casual: 0 }
      }, body);
      data.employees.push(employee);
      save();
      return { employee: copy(employee) };
    }

    if (path === '/api/leaves/grants') {
      if (activeRole !== 'admin') throw new Error('Open the HR Admin demo portal to adjust leave balances.');
      const employee = employeeById(body.employeeCode);
      if (!employee) throw new Error('Employee not found.');
      const amount = Number(body.days);
      const current = Number(employee.leave[body.type] || 0);
      if (body.action === 'deduct' && current < amount) throw new Error('The employee does not have enough remaining leave.');
      employee.leave[body.type] = body.action === 'grant' ? current + amount : current - amount;
      if (body.action === 'deduct') {
        data.leaveRequests.unshift({
          id: `LR-${data.nextLeaveNumber++}`,
          empId: employee.id,
          empName: employee.name,
          dept: employee.dept,
          type: body.type,
          from: body.date,
          to: body.date,
          days: amount,
          reason: body.note,
          status: 'Approved',
          adminNote: 'Granted directly by HR'
        });
      }
      save();
      return { message: 'Local demo leave balance updated.' };
    }

    if (path === '/api/payroll/issue') {
      if (activeRole !== 'admin') throw new Error('Open the HR Admin demo portal to issue payslips.');
      const employee = employeeById(body.employeeCode);
      if (!employee || employee.status === 'Inactive') throw new Error('Active employee not found.');
      if (data.payslips.some((slip) => slip.empId === employee.id && slip.month === body.periodLabel)) {
        throw new Error('A demo payslip already exists for this employee and month.');
      }
      const payslip = createPayslip(employee, body.periodLabel, body.bonus);
      data.payslips.push(payslip);
      save();
      return { payslip: copy(payslip) };
    }

    if (path === '/api/payroll/issue-bulk') {
      if (activeRole !== 'admin') throw new Error('Open the HR Admin demo portal to issue payslips.');
      let issued = 0;
      const employees = data.employees.filter((employee) => employee.status !== 'Inactive');
      employees.forEach((employee) => {
        if (data.payslips.some((slip) => slip.empId === employee.id && slip.month === body.periodLabel)) return;
        data.payslips.push(createPayslip(employee, body.periodLabel));
        issued += 1;
      });
      save();
      return { issued, total: employees.length };
    }

    const rejection = /^\/api\/employees\/registration-requests\/[^/]+\/reject$/.test(path);
    if (rejection) return null;
    return notFound(path);
  }

  async function put(path, body = {}) {
    const attendanceMatch = /^\/api\/attendance\/([^/]+)\/([^/]+)$/.exec(path);
    if (attendanceMatch) {
      if (activeRole !== 'admin') throw new Error('Open the HR Admin demo portal to edit attendance.');
      const employeeId = decodeURIComponent(attendanceMatch[1]);
      const date = decodeURIComponent(attendanceMatch[2]);
      const employee = employeeById(employeeId);
      if (!employee) throw new Error('Employee not found.');
      let record = data.attendance.find((item) => item.employeeId === employeeId && item.date === date);
      if (!record) {
        record = {
          id: `ATT-${data.nextAttendanceNumber++}`,
          employeeId,
          employeeName: employee.name,
          date,
          checkInAt: null,
          checkOutAt: null,
          mode: 'HR Admin',
          note: ''
        };
        data.attendance.push(record);
      }
      record.status = body.status;
      record.mode = 'HR Admin';
      record.note = body.note || `Marked ${body.status} by HR`;
      save();
      return { attendance: copy(attendanceView(record)) };
    }

    const employeeMatch = /^\/api\/employees\/([^/]+)$/.exec(path);
    if (employeeMatch) {
      const employeeId = decodeURIComponent(employeeMatch[1]);
      const employee = employeeById(employeeId);
      if (!employee) throw new Error('Employee not found.');
      if (activeRole !== 'admin' && employeeId !== activeEmployeeId) {
        throw new Error('You can only update your demo profile.');
      }
      const updated = employeeInput(employee, body);
      data.attendance.forEach((record) => {
        if (record.employeeId === employeeId) record.employeeName = updated.name;
      });
      data.leaveRequests.forEach((request) => {
        if (request.empId === employeeId) {
          request.empName = updated.name;
          request.dept = updated.dept;
        }
      });
      save();
      return { employee: copy(updated) };
    }

    return notFound(path);
  }

  async function patch(path, body = {}) {
    const leaveMatch = /^\/api\/leaves\/([^/]+)\/decision$/.exec(path);
    if (!leaveMatch) return notFound(path);
    if (activeRole !== 'admin') throw new Error('Open the HR Admin demo portal to review leave requests.');
    const requestId = decodeURIComponent(leaveMatch[1]);
    const request = data.leaveRequests.find((item) => item.id === requestId);
    if (!request) throw new Error('Leave request not found.');
    if (request.status !== 'Pending') throw new Error('This leave request has already been decided.');
    if (body.status === 'Approved') {
      const employee = employeeById(request.empId);
      const remaining = Number(employee?.leave?.[request.type] || 0);
      if (remaining < request.days) throw new Error('The employee does not have enough leave balance.');
      employee.leave[request.type] = remaining - request.days;
    }
    request.status = body.status;
    request.adminNote = body.adminNote || '';
    save();
    return { request: copy(request) };
  }

  async function remove(path) {
    const leaveMatch = /^\/api\/leaves\/([^/]+)$/.exec(path);
    if (!leaveMatch) return notFound(path);
    const requestId = decodeURIComponent(leaveMatch[1]);
    const request = data.leaveRequests.find((item) => item.id === requestId);
    if (!request || request.empId !== activeEmployeeId || request.status !== 'Pending') {
      throw new Error('Pending demo leave request not found.');
    }
    request.status = 'Cancelled';
    save();
    return null;
  }

  window.AvenHRApi = {
    get,
    post,
    put,
    patch,
    delete: remove,
    setDemoRole(role, employeeId = 'EMP-1042') {
      if (!['employee', 'admin'].includes(role)) throw new Error('Choose an Employee or HR Admin demo portal.');
      activeRole = role;
      activeEmployeeId = employeeId;
    },
    resetDemoData() {
      data = initialData();
      save();
    }
  };
})();
