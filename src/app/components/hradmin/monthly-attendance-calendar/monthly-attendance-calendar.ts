import { ChangeDetectionStrategy, Component, OnInit, signal, ChangeDetectorRef } from '@angular/core';
import { CardModule } from 'primeng/card';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AppBreadcrumb } from '../../../shared/ui/breadcrumb/breadcrumb';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { AttendanceService } from '../../../shared/services/attendance.service';
import { LeaveService, LeaveRequest } from '../../../shared/services/leave.service';
import { MonthlyAttendanceService } from '../../../shared/services/monthly-attendance.service';
import { EmployeeManagementService } from '../../../shared/services/employee-management.service';
import {
  toLocalYmd,
  isApprovedStatus,
  isPendingStatus,
  isDateInLeaveRange,
  getLeaveBadgeCode
} from '../../../shared/utils/attendance-display.utils';
import { MessageService } from 'primeng/api';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Employee } from '../../../shared/services/models/employee.model';

@Component({
  selector: 'app-hr-monthly-attendance-calendar',
  standalone: true,
  imports: [CommonModule, FormsModule, CardModule, AppBreadcrumb, DialogModule, SelectModule, ButtonModule, InputTextModule, TextareaModule],
  providers: [MessageService],
  templateUrl: './monthly-attendance-calendar.html',
  styleUrl: './monthly-attendance-calendar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HRMonthlyAttendanceCalendar implements OnInit {
  breadcrumbItems: any[] = [
    { label: 'HR Administration', icon: 'pi pi-home', routerLink: '/hradmin' },
    { label: 'Manage Attendance Calendar', icon: 'pi pi-calendar', routerLink: '/hradmin/monthly-attendance-calendar' }
  ];
  daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  currentDate = new Date();
  monthYearString = signal<string>('');
  calendarDays = signal<any[]>([]);
  monthSummary = signal<any>({
    present: 0,
    regularized: 0,
    paidLeaves: 0,
    halfDays: 0,
    lop: 0,
    weeklyOffs: 0,
    absent: 0,
    paidDays: 0
  });
  
  employees = signal<Employee[]>([]);
  selectedEmployeeId = signal<string | null>(null);

  editDialogVisible = false;
  selectedDay = signal<any>(null);
  editForm = {
    attendance_status: 'PRESENT',
    swipe_in: '',
    swipe_out: '',
    notes: ''
  };

  statusOptions = [
    { label: 'Present', value: 'PRESENT' },
    { label: 'Half Day', value: 'HALF_DAY' },
    { label: 'Absent', value: 'ABSENT' },
    { label: 'On Leave', value: 'ON_LEAVE' },
    { label: 'Weekly Off (WO)', value: 'WO' }
  ];

  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly leaveService: LeaveService,
    private readonly monthlyService: MonthlyAttendanceService,
    private readonly employeeService: EmployeeManagementService,
    private readonly messageService: MessageService,
    private readonly cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    this.generateCalendar();
    this.loadEmployees();
  }

  loadEmployees() {
    this.employeeService.getEmployees().subscribe({
      next: (res) => {
        this.employees.set(res || []);
        this.cdr.detectChanges();
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load employees' });
      }
    });
  }

  onEmployeeChange() {
    this.loadData();
  }

  onStatusChange(newStatus: string) {
    const day = this.selectedDay();
    const dateStr = day?.dateString || new Date().toISOString().split('T')[0];

    if (newStatus === 'PRESENT') {
      this.editForm.swipe_in = `${dateStr}T10:00`;
      this.editForm.swipe_out = `${dateStr}T19:00`;
    } else if (newStatus === 'HALF_DAY') {
      this.editForm.swipe_in = `${dateStr}T10:00`;
      this.editForm.swipe_out = `${dateStr}T14:30`;
    } else if (newStatus === 'ABSENT' || newStatus === 'ON_LEAVE' || newStatus === 'WO' || newStatus === 'WEEKLY_OFF') {
      this.editForm.swipe_in = '';
      this.editForm.swipe_out = '';
    }
  }

  private formatTime(dateStr: string | null): string {
    if (!dateStr) return '-';
    const parsed = new Date(dateStr.replace(' ', 'T'));
    const d = isNaN(parsed.getTime()) ? new Date(dateStr) : parsed;
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  private formatTimeForInput(dateStr: string | null): string {
    if (!dateStr) return '';
    const parsed = new Date(dateStr.replace(' ', 'T'));
    const d = isNaN(parsed.getTime()) ? new Date(dateStr) : parsed;
    if (isNaN(d.getTime())) return '';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  }

  generateCalendar() {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();
    this.monthYearString.set(this.currentDate.toLocaleDateString('default', { month: 'long', year: 'numeric' }));

    const firstDayIndex = new Date(year, month, 1).getDay();
    const startDay = firstDayIndex === 0 ? 6 : firstDayIndex - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const daysArray = [];

    for (let i = 0; i < startDay; i++) {
      daysArray.push({ dayNum: null });
    }

    for (let i = 1; i <= daysInMonth; i++) {
      const date = new Date(year, month, i);
      const isSunday = date.getDay() === 0;

      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const dateString = `${yyyy}-${mm}-${dd}`;

      let type = '';
      let colorClass = '';

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (date <= today) {
        if (isSunday) {
          type = 'WO';
          colorClass = 'bg-slate-400 text-white';
        }
      }

      daysArray.push({
        dayNum: i,
        dateString: dateString,
        type: type,
        colorClass: colorClass,
        records: [],
        primaryRecordId: null
      });
    }
    this.calendarDays.set(daysArray);
  }

  loadData() {
    const empId = this.selectedEmployeeId();
    if (!empId) {
      this.generateCalendar();
      return;
    }

    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth() + 1;
    const now = new Date();
    const isFutureMonth = year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth() + 1);

    forkJoin({
      attendance: this.attendanceService.getEmployeeHistory(empId).pipe(catchError(() => of({ success: true, data: [] }))),
      leaves: this.leaveService.getLeaves().pipe(catchError(() => of({ success: true, data: [] }))),
      regularizations: this.attendanceService.getCompanyRegularizations(1, 500, 'All').pipe(catchError(() => of({ success: true, data: [] }))),
      shortLeaves: this.leaveService.getShortLeaves(empId).pipe(catchError(() => of({ success: true, data: [] }))),
      holidays: this.attendanceService.getHolidays(1, 100).pipe(catchError(() => of({ success: true, data: [] }))),
      monthly: !isFutureMonth
        ? this.monthlyService.createMonthlyAttendance(month, year, Number(empId)).pipe(catchError(() => of(null)))
        : of(null)
    }).subscribe({
      next: ({ attendance, leaves, regularizations, shortLeaves, holidays, monthly }: any) => {
        const records: any[] = attendance?.success && Array.isArray(attendance.data) ? attendance.data : [];
        const leaveRecords: LeaveRequest[] = leaves?.success && Array.isArray(leaves.data)
          ? leaves.data.filter((l: any) => String(l.employee_id) === String(empId))
          : [];
        const regRecords: any[] = regularizations?.success && Array.isArray(regularizations.data)
          ? regularizations.data.filter((r: any) => String(r.employee_id) === String(empId))
          : [];
        const shortLeaveRecords: any[] = shortLeaves?.success && Array.isArray(shortLeaves.data) ? shortLeaves.data : [];
        const holidayList: any[] = Array.isArray(holidays?.data) ? holidays.data : (Array.isArray(holidays) ? holidays : []);

        const updatedDays = this.calendarDays().map(day => {
          if (!day.dayNum) return day;

          const dayReg = regRecords.find((reg: any) => {
            if (!isApprovedStatus(reg.status) && !isPendingStatus(reg.status)) return false;
            const dStr = toLocalYmd(reg.attendance_date || reg.attendanceDate);
            return dStr === day.dateString;
          }) || null;

          const dayLeave = leaveRecords.find((lr: LeaveRequest) =>
            isApprovedStatus(lr.status) && isDateInLeaveRange(day.dateString, lr.start_date, lr.end_date)
          ) || null;

          const dayShortLeave = shortLeaveRecords.find((sl: any) =>
            isApprovedStatus(sl.status || sl.Status) && toLocalYmd(sl.leave_date || sl.date || sl.LeaveDate) === day.dateString
          ) || null;

          const dayHoliday = holidayList.find((h: any) =>
            toLocalYmd(h.date || h.holiday_date || h.holidayDate) === day.dateString
          ) || null;

          const dayRecords = records.filter((r: any) => toLocalYmd(r.attendance_date) === day.dateString);

          day.records = dayRecords;
          day.primaryRecordId = dayRecords.length > 0 ? dayRecords[dayRecords.length - 1].id : null;
          day.approvalBadge = '';
          day.shortLeaveBadge = dayShortLeave ? `2h SL (${dayShortLeave.session})` : '';

          if (dayRecords.length > 0) {
            const firstRecord = dayRecords[dayRecords.length - 1];
            const lastRecord = dayRecords[0];
            const status = String(firstRecord.attendance_status || 'PRESENT').toUpperCase();

            day.swipeIn = this.formatTime(firstRecord.swipe_in);
            day.swipeOut = this.formatTime(lastRecord.swipe_out);
            day.rawStatus = status;
            day.rawSwipeIn = firstRecord.swipe_in;
            day.rawSwipeOut = lastRecord.swipe_out;
            day.notes = firstRecord.notes;

            const totalMins = dayRecords.reduce((sum: number, r: any) => sum + (Number(r.total_work_minutes) || 0), 0);
            day.totalTime = totalMins > 0 ? `${Math.floor(totalMins / 60)}h ${totalMins % 60}m` : '-';

            if (isApprovedStatus(dayReg?.status) || status === 'REGULARIZED' || status === 'RG' || firstRecord.is_regularized) {
              day.type = 'RG';
              day.colorClass = 'bg-teal-600 text-white';
              day.rawStatus = 'PRESENT';
              day.approvalBadge = dayReg?.correction_type || firstRecord.correction_type || 'Regularized';
            } else if (dayLeave || status === 'ON_LEAVE' || status === 'LEAVE') {
              const code = dayLeave
                ? getLeaveBadgeCode(dayLeave.leave_type, dayLeave.session, dayLeave.start_date, dayLeave.end_date)
                : (firstRecord.leave_code || getLeaveBadgeCode(firstRecord.leave_type, firstRecord.leave_session) || 'L');
              day.type = code;
              day.colorClass = code === 'LOP' ? 'bg-orange-500 text-white' : 'bg-indigo-500 text-white';
              day.rawStatus = status === 'HALF_DAY' ? 'HALF_DAY' : 'ON_LEAVE';
              day.approvalBadge = dayLeave?.leave_type || firstRecord.leave_type || 'Approved Leave';
            } else if (status === 'HALF_DAY' || status === 'HALF DAY') {
              day.type = 'HD';
              day.colorClass = 'bg-amber-500 text-white';
            } else if (status === 'PRESENT') {
              day.type = 'P';
              day.colorClass = 'bg-emerald-500 text-white';
            } else if (status === 'ABSENT') {
              day.type = 'A';
              day.colorClass = 'bg-rose-500 text-white';
            } else if (status === 'HOLIDAY') {
              day.type = 'H';
              day.colorClass = 'bg-sky-500 text-white';
            } else if (status === 'WO' || status === 'WEEKLY_OFF') {
              day.type = 'WO';
              day.colorClass = 'bg-slate-400 text-white';
            } else {
              day.type = status.substring(0, 2).toUpperCase();
              day.colorClass = 'bg-blue-500 text-white';
            }
          } else {
            const dayDate = new Date(`${day.dateString}T00:00:00`);
            const todayZero = new Date();
            todayZero.setHours(0, 0, 0, 0);
            const isSunday = dayDate.getDay() === 0;

            if (isApprovedStatus(dayReg?.status)) {
              day.type = 'RG';
              day.colorClass = 'bg-teal-600 text-white';
              day.rawStatus = 'PRESENT';
              day.approvalBadge = dayReg.correction_type || 'Regularized';
              day.swipeIn = this.formatTime(dayReg.checkIn || dayReg.check_in);
              day.swipeOut = this.formatTime(dayReg.checkOut || dayReg.check_out);
            } else if (dayLeave) {
              const code = getLeaveBadgeCode(dayLeave.leave_type, dayLeave.session, dayLeave.start_date, dayLeave.end_date);
              day.type = code;
              day.colorClass = code === 'LOP' ? 'bg-orange-500 text-white' : 'bg-indigo-500 text-white';
              day.rawStatus = 'ON_LEAVE';
              day.approvalBadge = dayLeave.leave_type;
            } else if (dayHoliday) {
              day.type = 'H';
              day.colorClass = 'bg-sky-500 text-white';
              day.rawStatus = 'HOLIDAY';
              day.approvalBadge = dayHoliday.holiday_name || dayHoliday.title || 'Holiday';
            } else if (isSunday) {
              day.type = 'WO';
              day.colorClass = 'bg-slate-400 text-white';
              day.rawStatus = 'WO';
            } else if (dayReg && isPendingStatus(dayReg.status)) {
              day.type = 'RG*';
              day.colorClass = 'bg-amber-500 text-white';
              day.rawStatus = 'ABSENT';
              day.approvalBadge = 'Reg Pending';
            } else if (dayDate <= todayZero) {
              day.type = 'A';
              day.colorClass = 'bg-rose-500 text-white';
              day.rawStatus = 'ABSENT';
            } else {
              day.rawStatus = 'PRESENT';
            }
          }
          return day;
        });

        this.calendarDays.set(updatedDays);
        this.computeMonthSummary(updatedDays, monthly?.data?.summary);
        this.cdr.detectChanges();
      }
    });
  }

  private computeMonthSummary(days: any[], backendSummary?: any): void {
    const valid = days.filter(d => d.dayNum);
    const regularized = valid.filter(d => d.type === 'RG').length;
    const present = valid.filter(d => d.type === 'P').length + regularized;
    const paidLeaveTypes = ['CL', 'EL', 'SL', 'ML', 'PTL', 'PL', 'L'];
    const halfPaidTypes = ['CL/2', 'EL/2', 'SL/2'];
    const paidLeaves =
      valid.filter(d => paidLeaveTypes.includes(d.type)).length +
      valid.filter(d => halfPaidTypes.includes(d.type)).length * 0.5;
    const halfDays = valid.filter(d => ['HD', 'CL/2', 'EL/2', 'SL/2'].includes(d.type)).length;
    const lop = valid.filter(d => d.type === 'LOP').length;
    const weeklyOffs = valid.filter(d => d.type === 'WO').length;
    const holidays = valid.filter(d => d.type === 'H').length;
    const absent = valid.filter(d => d.type === 'A').length;
    const paidDays =
      backendSummary?.['Paid Days'] !== undefined
        ? backendSummary['Paid Days']
        : present + paidLeaves + weeklyOffs + holidays + valid.filter(d => d.type === 'HD').length * 0.5;

    this.monthSummary.set({
      present,
      regularized,
      paidLeaves,
      halfDays,
      lop,
      weeklyOffs,
      holidays,
      absent,
      paidDays
    });
  }


  openEditDialog(day: any) {
    if (!day.dayNum || !this.selectedEmployeeId()) return;
    
    // Disallow future date edits
    const currentDay = new Date();
    currentDay.setHours(0, 0, 0, 0);
    if (new Date(day.dateString) > currentDay) {
       this.messageService.add({ severity: 'warn', summary: 'Warning', detail: 'Cannot edit future dates.' });
       return;
    }

    this.selectedDay.set(day);
    
    const status = day.rawStatus || 'PRESENT';
    const isTimeHidden = status === 'ABSENT' || status === 'ON_LEAVE' || status === 'WO' || status === 'WEEKLY_OFF';

    let swipeIn = isTimeHidden ? '' : this.formatTimeForInput(day.rawSwipeIn);
    let swipeOut = isTimeHidden ? '' : this.formatTimeForInput(day.rawSwipeOut);

    if (status === 'PRESENT') {
      if (!swipeIn) swipeIn = `${day.dateString}T10:00`;
      if (!swipeOut) swipeOut = `${day.dateString}T19:00`;
    } else if (status === 'HALF_DAY') {
      if (!swipeIn) swipeIn = `${day.dateString}T10:00`;
      if (!swipeOut) swipeOut = `${day.dateString}T14:30`;
    }

    // Prepare form
    this.editForm = {
      attendance_status: status,
      swipe_in: swipeIn,
      swipe_out: swipeOut,
      notes: day.notes || ''
    };
    
    this.editDialogVisible = true;
  }

  saveAttendance() {
    const day = this.selectedDay();
    const empId = this.selectedEmployeeId();
    if (!day || !empId) return;

    const isTimeHidden = this.editForm.attendance_status === 'ABSENT' || this.editForm.attendance_status === 'ON_LEAVE' || this.editForm.attendance_status === 'WO' || this.editForm.attendance_status === 'WEEKLY_OFF';


    let swipeInISO = (!isTimeHidden && this.editForm.swipe_in) ? new Date(this.editForm.swipe_in).toISOString() : null;
    let swipeOutISO = (!isTimeHidden && this.editForm.swipe_out) ? new Date(this.editForm.swipe_out).toISOString() : null;

    const payload = {
      id: day.primaryRecordId,
      employee_id: empId,
      attendance_date: day.dateString,
      swipe_in: swipeInISO,
      swipe_out: swipeOutISO,
      attendance_status: this.editForm.attendance_status,
      notes: this.editForm.notes
    };

    this.attendanceService.updateDailyAttendance(payload).subscribe({
      next: (res) => {
        if (res.success) {
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Attendance updated' });
          this.editDialogVisible = false;
          this.loadData();
        } else {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: res.message });
        }
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to update attendance' });
      }
    });
  }

  prevMonth() {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() - 1, 1);
    this.generateCalendar();
    this.loadData();
  }

  nextMonth() {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + 1, 1);
    this.generateCalendar();
    this.loadData();
  }

  today() {
    this.currentDate = new Date();
    this.generateCalendar();
    this.loadData();
  }
}
